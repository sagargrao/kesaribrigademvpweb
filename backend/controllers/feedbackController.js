const Feedback = require('../models/Feedback');
const AuditLog = require('../models/AuditLog');
const { isMongoConnected, fallbackFeedback, submitMockFeedback, getMockFeedback } = require('../utils/mockStore');

const logAction = async (userId, action, details, req) => {
  try {
    const ipAddress = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';
    await AuditLog.create({ userId, action, details, ipAddress });
  } catch (err) {
    console.error(err);
  }
};

// @desc    Submit feedback (Public)
// @route   POST /api/feedback
// @access  Public
exports.submitFeedback = async (req, res) => {
  try {
    const { name, type, rating, content, isAnonymous } = req.body;

    if (!isMongoConnected()) {
      const feedback = submitMockFeedback({ name, type, rating, content, isAnonymous });
      return res.status(201).json({ success: true, message: 'Feedback submitted successfully', data: feedback });
    }

    const feedback = new Feedback({
      name: isAnonymous ? 'Anonymous' : (name || 'Anonymous'),
      type,
      rating,
      content,
      isAnonymous: isAnonymous || false,
      status: 'Pending'
    });

    await feedback.save();
    res.status(201).json({ success: true, message: 'Feedback submitted successfully', data: feedback });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get public testimonial feedback (Approved)
// @route   GET /api/feedback
// @access  Public
exports.getApprovedFeedback = async (req, res) => {
  try {
    if (!isMongoConnected()) {
      const testimonials = getMockFeedback();
      return res.json({ success: true, count: testimonials.length, data: testimonials });
    }

    const testimonials = await Feedback.find({ status: 'Approved' }).sort({ createdAt: -1 });
    res.json({ success: true, count: testimonials.length, data: testimonials });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get all feedback for administration
// @route   GET /api/feedback/admin
// @access  Private (Admins)
exports.getFeedbackAdmin = async (req, res) => {
  try {
    // Mock fallback when MongoDB is not connected
    if (!isMongoConnected()) {
      return res.json({ success: true, count: fallbackFeedback.length, data: fallbackFeedback });
    }

    const feedback = await Feedback.find().sort({ createdAt: -1 });
    res.json({ success: true, count: feedback.length, data: feedback });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Approve/moderate feedback
// @route   PUT /api/feedback/:id/status
// @access  Private (Admins)
exports.updateFeedbackStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const feedback = await Feedback.findById(req.params.id);
    if (!feedback) {
      return res.status(404).json({ success: false, message: 'Feedback not found' });
    }

    feedback.status = status;
    await feedback.save();
    await logAction(req.user._id, 'Moderate Feedback', `Set status to ${status} for feedback ${feedback._id}`, req);

    res.json({ success: true, message: `Feedback status updated to ${status}`, data: feedback });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
