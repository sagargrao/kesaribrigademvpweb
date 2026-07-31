const User = require('../models/User');
const Festival = require('../models/Festival');
const Volunteer = require('../models/Volunteer');
const Donation = require('../models/Donation');
const Feedback = require('../models/Feedback');
const AuditLog = require('../models/AuditLog');
const { isMongoConnected } = require('../utils/mockStore');

// @desc    Get dashboard metrics summary
// @route   GET /api/analytics/dashboard
// @access  Private (Admins / Committee)
exports.getDashboardSummary = async (req, res) => {
  try {
    // Mock fallback when MongoDB is offline
    if (!isMongoConnected()) {
      return res.json({
        success: true,
        data: {
          metrics: {
            memberCount: 0,
            volunteerCount: 0,
            pendingMembers: 0,
            totalDonations: 0,
            todayDonations: 0,
            festivalCount: 0,
            feedbackCount: 0,
            pendingFeedback: 0
          },
          recentMembers: [],
          recentDonations: [],
          areaBreakdown: [],
          collectorBreakdown: []
        }
      });
    }

    // MongoDB path
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Counts
    const memberCount = await User.countDocuments({ role: 'Member', status: 'Approved' });
    const volunteerCount = await Volunteer.countDocuments({ status: 'Approved' });
    const pendingMembers = await User.countDocuments({ status: 'Pending' });
    
    // Donation Analytics
    const approvedDonations = await Donation.find({ status: 'Approved' });
    const totalDonations = approvedDonations.reduce((sum, d) => sum + d.amount, 0);
    
    const todayDonations = approvedDonations
      .filter(d => d.date >= today)
      .reduce((sum, d) => sum + d.amount, 0);

    // Festival stats
    const festivalCount = await Festival.countDocuments();

    // Feedback summary
    const feedbackCount = await Feedback.countDocuments();
    const pendingFeedback = await Feedback.countDocuments({ status: 'Pending' });

    // Recent registrations and activities
    const recentMembers = await User.find({ status: 'Pending' })
      .select('name phone bloodGroup createdAt')
      .sort({ createdAt: -1 })
      .limit(5);

    const recentDonations = await Donation.find({ status: 'Approved' })
      .select('donorName amount paymentMode date')
      .sort({ date: -1 })
      .limit(5);

    // Area-wise donations breakdown
    const areaBreakdown = await Donation.aggregate([
      { $match: { status: 'Approved', paymentMode: 'Cash' } },
      { $group: { _id: '$village', total: { $sum: '$amount' } } },
      { $sort: { total: -1 } }
    ]);

    // Collector-wise donations breakdown
    const collectorBreakdown = await Donation.aggregate([
      { $match: { status: 'Approved', paymentMode: 'Cash' } },
      { 
        $group: { 
          _id: '$collectorId', 
          total: { $sum: '$amount' }, 
          count: { $sum: 1 } 
        } 
      },
      { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'collector' } },
      { $unwind: '$collector' },
      { 
        $project: { 
          name: '$collector.name', 
          total: 1, 
          count: 1 
        } 
      },
      { $sort: { total: -1 } }
    ]);

    res.json({
      success: true,
      data: {
        metrics: {
          memberCount,
          volunteerCount,
          pendingMembers,
          totalDonations,
          todayDonations,
          festivalCount,
          feedbackCount,
          pendingFeedback
        },
        recentMembers,
        recentDonations,
        areaBreakdown,
        collectorBreakdown
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get system audit logs
// @route   GET /api/analytics/audit-logs
// @access  Private (Super Admin only)
exports.getAuditLogs = async (req, res) => {
  try {
    if (!isMongoConnected()) {
      return res.json({ success: true, count: 0, data: [] });
    }
    const logs = await AuditLog.find()
      .populate('userId', 'name phone role')
      .sort({ timestamp: -1 })
      .limit(100);
    res.json({ success: true, count: logs.length, data: logs });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
