const Event = require('../models/Event');
const AuditLog = require('../models/AuditLog');

// Log action helper
const logAction = async (userId, action, details, req) => {
  try {
    const ipAddress = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';
    await AuditLog.create({ userId, action, details, ipAddress });
  } catch (err) {
    console.error('Failed to write audit log:', err);
  }
};

// @desc    Create a new event
// @route   POST /api/events
// @access  Private (Admins)
exports.createEvent = async (req, res) => {
  try {
    const eventData = {
      ...req.body,
      createdBy: req.user.id
    };

    const event = await Event.create(eventData);
    await logAction(req.user.id, 'Create Event', `Created event: ${event.title}`, req);

    res.status(201).json({
      success: true,
      message: 'Event created successfully',
      data: event
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get all events with filters
// @route   GET /api/events
// @access  Public
exports.getEvents = async (req, res) => {
  try {
    const { 
      search, 
      type, 
      status, 
      festivalId, 
      startDate, 
      endDate, 
      isFeatured,
      page = 1,
      limit = 10
    } = req.query;

    const query = {};

    // Search by title, description, or location
    if (search) {
      query.$text = { $search: search };
    }

    // Filter by type
    if (type) {
      query.type = type;
    }

    // Filter by status (only show published events for public)
    if (status) {
      query.status = status;
    } else {
      // Default to showing only published events for non-admin users
      if (!req.user || !['Super Admin', 'Festival Admin', 'Media Admin', 'Committee'].includes(req.user.role)) {
        query.status = 'Published';
      }
    }

    // Filter by festival
    if (festivalId) {
      query.festivalId = festivalId;
    }

    // Filter by date range
    if (startDate) {
      query.startDate = { $gte: new Date(startDate) };
    }
    if (endDate) {
      query.startDate = { ...query.startDate, $lte: new Date(endDate) };
    }

    // Filter featured events
    if (isFeatured === 'true') {
      query.isFeatured = true;
    }

    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    const events = await Event.find(query)
      .populate('festivalId', 'title slug bannerUrl')
      .populate('organizers.userId', 'name photo phone')
      .populate('createdBy', 'name')
      .sort({ startDate: 1, createdAt: -1 })
      .skip(skip)
      .limit(limitNum);

    const total = await Event.countDocuments(query);

    res.json({
      success: true,
      count: events.length,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
      data: events
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get single event by ID
// @route   GET /api/events/:id
// @access  Public
exports.getEventById = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id)
      .populate('festivalId', 'title slug bannerUrl startDate endDate')
      .populate('organizers.userId', 'name photo phone')
      .populate('attendees.userId', 'name photo phone')
      .populate('createdBy', 'name');

    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }

    // Check if event is published or user is admin
    if (event.status !== 'Published' && 
        (!req.user || !['Super Admin', 'Festival Admin', 'Media Admin', 'Committee'].includes(req.user.role))) {
      return res.status(403).json({ success: false, message: 'Event is not published' });
    }

    res.json({ success: true, data: event });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update event
// @route   PUT /api/events/:id
// @access  Private (Admins)
exports.updateEvent = async (req, res) => {
  try {
    let event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }

    // Update event fields
    Object.keys(req.body).forEach(key => {
      event[key] = req.body[key];
    });

    await event.save();
    await logAction(req.user.id, 'Update Event', `Updated event: ${event.title}`, req);

    res.json({
      success: true,
      message: 'Event updated successfully',
      data: event
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete event
// @route   DELETE /api/events/:id
// @access  Private (Super Admin, Festival Admin)
exports.deleteEvent = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }

    await event.deleteOne();
    await logAction(req.user.id, 'Delete Event', `Deleted event: ${event.title}`, req);

    res.json({
      success: true,
      message: 'Event deleted successfully'
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Register for an event
// @route   POST /api/events/:id/register
// @access  Private
exports.registerForEvent = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }

    if (event.status !== 'Published') {
      return res.status(400).json({ success: false, message: 'Event is not open for registration' });
    }

    if (!event.registrationRequired) {
      return res.status(400).json({ success: false, message: 'This event does not require registration' });
    }

    if (event.registrationDeadline && new Date() > new Date(event.registrationDeadline)) {
      return res.status(400).json({ success: false, message: 'Registration deadline has passed' });
    }

    // Check if user is already registered
    const alreadyRegistered = event.attendees.some(
      attendee => attendee.userId.toString() === req.user.id
    );

    if (alreadyRegistered) {
      return res.status(400).json({ success: false, message: 'You are already registered for this event' });
    }

    // Check max attendees limit
    if (event.maxAttendees > 0 && event.currentAttendees >= event.maxAttendees) {
      return res.status(400).json({ success: false, message: 'Event is fully booked' });
    }

    // Add user to attendees
    event.attendees.push({
      userId: req.user.id,
      registeredAt: new Date(),
      attended: false
    });

    event.currentAttendees = event.attendees.length;
    await event.save();
    await logAction(req.user.id, 'Event Registration', `Registered for event: ${event.title}`, req);

    res.json({
      success: true,
      message: 'Successfully registered for the event',
      data: event
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Cancel event registration
// @route   DELETE /api/events/:id/register
// @access  Private
exports.cancelRegistration = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }

    const attendeeIndex = event.attendees.findIndex(
      attendee => attendee.userId.toString() === req.user.id
    );

    if (attendeeIndex === -1) {
      return res.status(400).json({ success: false, message: 'You are not registered for this event' });
    }

    event.attendees.splice(attendeeIndex, 1);
    event.currentAttendees = event.attendees.length;
    await event.save();
    await logAction(req.user.id, 'Cancel Registration', `Cancelled registration for event: ${event.title}`, req);

    res.json({
      success: true,
      message: 'Registration cancelled successfully',
      data: event
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Mark attendee as attended
// @route   PUT /api/events/:id/attendees/:userId
// @access  Private (Admins)
exports.markAttendance = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({ success: false, message: 'Event not found' });
    }

    const attendee = event.attendees.find(
      attendee => attendee.userId.toString() === req.params.userId
    );

    if (!attendee) {
      return res.status(404).json({ success: false, message: 'Attendee not found' });
    }

    attendee.attended = true;
    await event.save();
    await logAction(req.user.id, 'Mark Attendance', `Marked attendance for user in event: ${event.title}`, req);

    res.json({
      success: true,
      message: 'Attendance marked successfully',
      data: event
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get upcoming events
// @route   GET /api/events/upcoming
// @access  Public
exports.getUpcomingEvents = async (req, res) => {
  try {
    const { limit = 5 } = req.query;

    const events = await Event.find({
      status: 'Published',
      startDate: { $gte: new Date() }
    })
      .populate('festivalId', 'title slug bannerUrl')
      .sort({ startDate: 1 })
      .limit(parseInt(limit));

    res.json({
      success: true,
      count: events.length,
      data: events
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get user's registered events
// @route   GET /api/events/my-registrations
// @access  Private
exports.getMyRegistrations = async (req, res) => {
  try {
    const events = await Event.find({
      'attendees.userId': req.user.id
    })
      .populate('festivalId', 'title slug bannerUrl')
      .sort({ startDate: 1 });

    res.json({
      success: true,
      count: events.length,
      data: events
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
