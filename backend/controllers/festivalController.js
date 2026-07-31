const Festival = require('../models/Festival');
const Donation = require('../models/Donation');
const Volunteer = require('../models/Volunteer');
const AuditLog = require('../models/AuditLog');
const { clearCache } = require('../middleware/cache');
const connectDB = require('../config/db');
const { isMongoConnected, fallbackFestivals, getMockFestivalBySlug } = require('../utils/mockStore');

const logAction = async (userId, action, details, req) => {
  try {
    const ipAddress = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';
    await AuditLog.create({ userId, action, details, ipAddress });
  } catch (err) {
    console.error(err);
  }
};

// Generate unique slug
const slugify = (text) => {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w\-]+/g, '')
    .replace(/\-\-+/g, '-');
};

// @desc    Get all festivals
// @route   GET /api/festivals
// @access  Public
exports.getFestivals = async (req, res) => {
  try {
    if (!isMongoConnected()) {
      return res.json({ success: true, count: fallbackFestivals.length, data: fallbackFestivals });
    }

    const festivals = await Festival.find().sort({ startDate: 1 });
    res.json({ success: true, count: festivals.length, data: festivals });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get single festival details by slug
// @route   GET /api/festivals/:slug
// @access  Public
exports.getFestivalBySlug = async (req, res) => {
  try {
    if (!isMongoConnected()) {
      const festival = getMockFestivalBySlug(req.params.slug);
      if (!festival) {
        return res.status(404).json({ success: false, message: 'Festival not found' });
      }

      return res.json({
        success: true,
        data: festival,
        volunteers: [],
        donations: [],
        analytics: {
          target: festival.targetDonation,
          collected: festival.collectedDonation || 0,
          progressPercent: festival.targetDonation > 0 ? Math.min(100, Math.round(((festival.collectedDonation || 0) / festival.targetDonation) * 100)) : 0
        }
      });
    }

    const festival = await Festival.findOne({ slug: req.params.slug });
    if (!festival) {
      return res.status(404).json({ success: false, message: 'Festival not found' });
    }

    // Fetch approved volunteers
    const volunteers = await Volunteer.find({ festivalId: festival._id, status: 'Approved' })
      .populate('userId', 'name phone bloodGroup photo');

    // Fetch donation summary
    const donations = await Donation.find({ festivalId: festival._id, status: 'Approved' })
      .select('donorName amount paymentMode date consentPublish')
      .sort({ date: -1 });

    const totalCollected = donations.reduce((sum, d) => sum + d.amount, 0);

    res.json({
      success: true,
      data: festival,
      volunteers,
      donations: donations.filter(d => d.consentPublish),
      analytics: {
        target: festival.targetDonation,
        collected: totalCollected,
        progressPercent: festival.targetDonation > 0 ? Math.min(100, Math.round((totalCollected / festival.targetDonation) * 100)) : 0
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Create a festival
// @route   POST /api/festivals
// @access  Private (Admins)
exports.createFestival = async (req, res) => {
  try {
    const { title, bannerUrl, history, importance, startDate, endDate, targetDonation } = req.body;

    const slug = slugify(title);

    if (!isMongoConnected()) {
      const festival = {
        _id: `festival-${Date.now()}`,
        title,
        slug,
        bannerUrl: bannerUrl || '/assets/image.png',
        history,
        importance,
        startDate,
        endDate,
        targetDonation: Number(targetDonation || 0),
        collectedDonation: 0,
        schedule: [],
        liveUpdates: [],
        sponsors: [],
        videos: []
      };
      fallbackFestivals.push(festival);
      return res.status(201).json({ success: true, data: festival });
    }

    const slugExists = await Festival.findOne({ slug });
    if (slugExists) {
      return res.status(400).json({ success: false, message: 'A festival with a similar title already exists' });
    }

    const festival = new Festival({
      title,
      slug,
      bannerUrl,
      history,
      importance,
      startDate,
      endDate,
      targetDonation
    });

    await festival.save();
    await logAction(req.user._id, 'Create Festival', `Created festival ${festival.title}`, req);

    // Clear festival cache
    clearCache('festivals');

    res.status(201).json({ success: true, data: festival });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update a festival
// @route   PUT /api/festivals/:id
// @access  Private (Admins)
exports.updateFestival = async (req, res) => {
  try {
    if (!isMongoConnected()) {
      const festival = fallbackFestivals.find(f => f._id === req.params.id);
      if (!festival) {
        return res.status(404).json({ success: false, message: 'Festival not found' });
      }
      const updateableFields = ['title', 'bannerUrl', 'history', 'importance', 'startDate', 'endDate', 'targetDonation', 'videos'];
      updateableFields.forEach(field => {
        if (req.body[field] !== undefined) {
          festival[field] = req.body[field];
        }
      });
      if (req.body.title) {
        festival.slug = slugify(req.body.title);
      }
      return res.json({ success: true, data: festival });
    }

    const festival = await Festival.findById(req.params.id);
    if (!festival) {
      return res.status(404).json({ success: false, message: 'Festival not found' });
    }

    const updateableFields = ['title', 'bannerUrl', 'history', 'importance', 'startDate', 'endDate', 'targetDonation', 'videos'];
    updateableFields.forEach(field => {
      if (req.body[field] !== undefined) {
        festival[field] = req.body[field];
      }
    });

    if (req.body.title) {
      festival.slug = slugify(req.body.title);
    }

    await festival.save();
    await logAction(req.user._id, 'Update Festival', `Updated festival ${festival.title}`, req);

    // Clear festival cache
    clearCache('festivals');

    res.json({ success: true, data: festival });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete festival
// @route   DELETE /api/festivals/:id
// @access  Private (Admins)
exports.deleteFestival = async (req, res) => {
  try {
    if (!isMongoConnected()) {
      const idx = fallbackFestivals.findIndex(f => f._id === req.params.id);
      if (idx === -1) {
        return res.status(404).json({ success: false, message: 'Festival not found' });
      }
      fallbackFestivals.splice(idx, 1);
      return res.json({ success: true, message: 'Festival removed successfully' });
    }

    const festival = await Festival.findById(req.params.id);
    if (!festival) {
      return res.status(404).json({ success: false, message: 'Festival not found' });
    }

    await festival.deleteOne();
    await logAction(req.user._id, 'Delete Festival', `Deleted festival ${festival.title}`, req);

    // Clear festival cache
    clearCache('festivals');

    res.json({ success: true, message: 'Festival removed successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Post a live update for a festival
// @route   POST /api/festivals/:id/updates
// @access  Private (Admins)
exports.addLiveUpdate = async (req, res) => {
  try {
    const { content, isPinned } = req.body;

    if (!isMongoConnected()) {
      const festival = fallbackFestivals.find(f => f._id === req.params.id);
      if (!festival) {
        return res.status(404).json({ success: false, message: 'Festival not found' });
      }
      festival.liveUpdates.unshift({ content, isPinned: !!isPinned, time: new Date().toISOString() });
      return res.json({ success: true, data: festival.liveUpdates });
    }

    const festival = await Festival.findById(req.params.id);
    if (!festival) {
      return res.status(404).json({ success: false, message: 'Festival not found' });
    }

    festival.liveUpdates.unshift({ content, isPinned });
    await festival.save();

    res.json({ success: true, data: festival.liveUpdates });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Add a schedule item
// @route   POST /api/festivals/:id/schedule
// @access  Private (Admins)
exports.addScheduleItem = async (req, res) => {
  try {
    const { time, title, description, location } = req.body;

    if (!isMongoConnected()) {
      const festival = fallbackFestivals.find(f => f._id === req.params.id);
      if (!festival) {
        return res.status(404).json({ success: false, message: 'Festival not found' });
      }
      festival.schedule.push({ time, title, description, location });
      return res.json({ success: true, data: festival.schedule });
    }

    const festival = await Festival.findById(req.params.id);
    if (!festival) {
      return res.status(404).json({ success: false, message: 'Festival not found' });
    }

    festival.schedule.push({ time, title, description, location });
    await festival.save();

    res.json({ success: true, data: festival.schedule });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Add a sponsor to festival
// @route   POST /api/festivals/:id/sponsors
// @access  Private (Admins)
exports.addSponsor = async (req, res) => {
  try {
    const { name, logoUrl } = req.body;

    if (!isMongoConnected()) {
      const festival = fallbackFestivals.find(f => f._id === req.params.id);
      if (!festival) {
        return res.status(404).json({ success: false, message: 'Festival not found' });
      }
      festival.sponsors.push({ name, logoUrl });
      return res.json({ success: true, data: festival.sponsors });
    }

    const festival = await Festival.findById(req.params.id);
    if (!festival) {
      return res.status(404).json({ success: false, message: 'Festival not found' });
    }

    festival.sponsors.push({ name, logoUrl });
    await festival.save();

    res.json({ success: true, data: festival.sponsors });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
