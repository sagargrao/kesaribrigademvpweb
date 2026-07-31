const Volunteer = require('../models/Volunteer');
const Festival = require('../models/Festival');
const AuditLog = require('../models/AuditLog');
const { isMongoConnected, getMockVolunteerRegistrations, createMockVolunteer } = require('../utils/mockStore');

const logAction = async (userId, action, details, req) => {
  try {
    const ipAddress = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';
    await AuditLog.create({ userId, action, details, ipAddress });
  } catch (err) {
    console.error(err);
  }
};

// @desc    Register as a volunteer for a festival
// @route   POST /api/volunteers/register
// @access  Private (Approved Members)
exports.registerVolunteer = async (req, res) => {
  try {
    const { festivalId, category } = req.body;

    if (!isMongoConnected()) {
      const volunteer = createMockVolunteer({ userId: req.user._id || req.user.id, festivalId, category });
      return res.status(201).json({ success: true, message: 'Volunteer registration submitted successfully', data: volunteer });
    }

    const festival = await Festival.findById(festivalId);
    if (!festival) {
      return res.status(404).json({ success: false, message: 'Festival not found' });
    }

    // Check if already registered for this festival
    const alreadyRegistered = await Volunteer.findOne({ userId: req.user._id, festivalId });
    if (alreadyRegistered) {
      return res.status(400).json({ success: false, message: 'You have already applied to volunteer for this festival' });
    }

    const volunteer = new Volunteer({
      userId: req.user._id,
      festivalId,
      category,
      status: 'Pending'
    });

    await volunteer.save();
    await logAction(req.user._id, 'Volunteer Register', `Applied as volunteer for festival ${festival.title} in category ${category}`, req);

    res.status(201).json({ success: true, message: 'Volunteer registration submitted successfully', data: volunteer });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get volunteer status / dashboard for logged-in user
// @route   GET /api/volunteers/my-registrations
// @access  Private
exports.getMyRegistrations = async (req, res) => {
  try {
    if (!isMongoConnected()) {
      const registrations = getMockVolunteerRegistrations(req.user._id || req.user.id);
      return res.json({ success: true, data: registrations });
    }

    const registrations = await Volunteer.find({ userId: req.user._id })
      .populate('festivalId', 'title startDate endDate bannerUrl');
    res.json({ success: true, data: registrations });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get all volunteer registrations for a festival
// @route   GET /api/volunteers/festival/:festivalId
// @access  Private (Admins / Volunteer Coordinators)
exports.getFestivalVolunteers = async (req, res) => {
  try {
    const volunteers = await Volunteer.find({ festivalId: req.params.festivalId })
      .populate('userId', 'name phone email bloodGroup emergencyContact status');
    res.json({ success: true, count: volunteers.length, data: volunteers });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update volunteer details (Approve/Reject, assign work, check-in, issue certs)
// @route   PUT /api/volunteers/:id
// @access  Private (Admins / Volunteer Coordinators)
exports.updateVolunteer = async (req, res) => {
  try {
    const { status, assignedWork, reportingTime, markAttendance, certificateIssued } = req.body;
    const volunteer = await Volunteer.findById(req.params.id);

    if (!volunteer) {
      return res.status(404).json({ success: false, message: 'Volunteer entry not found' });
    }

    if (status) volunteer.status = status;
    if (assignedWork !== undefined) volunteer.assignedWork = assignedWork;
    if (reportingTime !== undefined) volunteer.reportingTime = reportingTime;
    if (certificateIssued !== undefined) volunteer.certificateIssued = certificateIssued;

    if (markAttendance) {
      const today = new Date();
      // Ensure we don't log multiple attendances for the exact same day
      const alreadyLogged = volunteer.attendance.some(
        date => date.toDateString() === today.toDateString()
      );
      if (!alreadyLogged) {
        volunteer.attendance.push(today);
      }
    }

    await volunteer.save();
    await logAction(req.user._id, 'Update Volunteer', `Modified volunteer record ${volunteer._id}`, req);

    res.json({ success: true, message: 'Volunteer updated successfully', data: volunteer });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
