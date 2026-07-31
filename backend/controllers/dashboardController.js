const User = require('../models/User');
const Donation = require('../models/Donation');
const Volunteer = require('../models/Volunteer');
const Event = require('../models/Event');
const Festival = require('../models/Festival');
const News = require('../models/News');
const Feedback = require('../models/Feedback');
const { GalleryItem } = require('../models/Gallery');
const AuditLog = require('../models/AuditLog');
const { isMongoConnected } = require('../utils/mockStore');

/* ── Quick empty response for when MongoDB is offline ── */
const offlineResponse = (res) => res.json({ success: true, data: {}, count: 0 });

// @desc    Get admin dashboard overview
// @route   GET /api/dashboard/overview
// @access  Private (Admins)
exports.getDashboardOverview = async (req, res) => {
  if (!isMongoConnected()) return offlineResponse(res);
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const thisMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const nextMonth = new Date(today.getFullYear(), today.getMonth() + 1, 1);

    // Get counts based on user role
    let memberQuery = {};
    let donationQuery = {};
    let volunteerQuery = {};
    let eventQuery = {};

    // Filter based on role
    if (req.user.role === 'Volunteer Coordinator') {
      // Volunteer coordinators see volunteer-related data
    } else if (req.user.role === 'Finance Admin') {
      // Finance admins see donation-related data
    } else if (req.user.role === 'Media Admin') {
      // Media admins see gallery and news data
    }

    // Total members
    const totalMembers = await User.countDocuments({ role: 'Member', status: 'Approved' });
    const pendingMembers = await User.countDocuments({ status: 'Pending' });

    // Today's donations
    const todayDonations = await Donation.find({
      ...donationQuery,
      date: { $gte: today }
    });
    const todayDonationAmount = todayDonations.reduce((sum, d) => sum + d.amount, 0);

    // This month's donations
    const monthDonations = await Donation.find({
      ...donationQuery,
      date: { $gte: thisMonth, $lt: nextMonth }
    });
    const monthDonationAmount = monthDonations.reduce((sum, d) => sum + d.amount, 0);

    // Total donations
    const totalDonationAmount = await Donation.aggregate([
      { $match: donationQuery },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);

    // Pending donations
    const pendingDonations = await Donation.countDocuments({ status: 'Pending' });

    // Total volunteers
    const totalVolunteers = await Volunteer.countDocuments(volunteerQuery);
    const pendingVolunteers = await Volunteer.countDocuments({ ...volunteerQuery, status: 'Pending' });

    // Active festivals
    const activeFestivals = await Festival.countDocuments({
      startDate: { $lte: new Date() },
      endDate: { $gte: new Date() }
    });

    // Upcoming events
    const upcomingEvents = await Event.countDocuments({
      ...eventQuery,
      status: 'Published',
      startDate: { $gte: today }
    });

    // Total gallery items
    const totalGalleryItems = await GalleryItem.countDocuments({ status: 'Published' });

    // Recent activities (from audit logs)
    const recentActivities = await AuditLog.find()
      .populate('userId', 'name role')
      .sort({ createdAt: -1 })
      .limit(10);

    // Pending requests (members + volunteers + donations)
    const pendingRequests = {
      members: pendingMembers,
      volunteers: pendingVolunteers,
      donations: pendingDonations,
      total: pendingMembers + pendingVolunteers + pendingDonations
    };

    res.json({
      success: true,
      data: {
        members: {
          total: totalMembers,
          pending: pendingMembers
        },
        donations: {
          today: {
            count: todayDonations.length,
            amount: todayDonationAmount
          },
          month: {
            count: monthDonations.length,
            amount: monthDonationAmount
          },
          total: totalDonationAmount[0]?.total || 0,
          pending: pendingDonations
        },
        volunteers: {
          total: totalVolunteers,
          pending: pendingVolunteers
        },
        festivals: {
          active: activeFestivals
        },
        events: {
          upcoming: upcomingEvents
        },
        gallery: {
          totalItems: totalGalleryItems
        },
        pendingRequests,
        recentActivities
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get festival statistics
// @route   GET /api/dashboard/festival-stats
// @access  Private (Admins)
exports.getFestivalStats = async (req, res) => {
  if (!isMongoConnected()) return offlineResponse(res);
  try {
    const festivals = await Festival.find()
      .populate('committee.userId', 'name photo')
      .sort({ startDate: -1 });

    const festivalStats = await Promise.all(
      festivals.map(async (festival) => {
        // Get donations for this festival
        const donations = await Donation.find({ festivalId: festival._id });
        const totalDonation = donations.reduce((sum, d) => sum + d.amount, 0);

        // Get volunteers for this festival
        const volunteers = await Volunteer.find({ festivalId: festival._id });
        const approvedVolunteers = volunteers.filter(v => v.status === 'Approved').length;

        // Get events for this festival
        const events = await Event.find({ festivalId: festival._id });

        return {
          id: festival._id,
          title: festival.title,
          slug: festival.slug,
          bannerUrl: festival.bannerUrl,
          startDate: festival.startDate,
          endDate: festival.endDate,
          targetDonation: festival.targetDonation,
          collectedDonation: totalDonation,
          donationProgress: festival.targetDonation > 0 
            ? (totalDonation / festival.targetDonation) * 100 
            : 0,
          volunteerCount: approvedVolunteers,
          eventCount: events.length,
          committee: festival.committee,
          liveUpdates: festival.liveUpdates.length
        };
      })
    );

    res.json({
      success: true,
      count: festivalStats.length,
      data: festivalStats
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get member statistics
// @route   GET /api/dashboard/member-stats
// @access  Private (Admins)
exports.getMemberStats = async (req, res) => {
  if (!isMongoConnected()) return offlineResponse(res);
  try {
    const { period } = req.query;
    let startDate;

    if (period === 'week') {
      startDate = new Date();
      startDate.setDate(startDate.getDate() - 7);
    } else if (period === 'month') {
      startDate = new Date();
      startDate.setMonth(startDate.getMonth() - 1);
    } else if (period === 'year') {
      startDate = new Date();
      startDate.setFullYear(startDate.getFullYear() - 1);
    } else {
      startDate = new Date(0); // All time
    }

    // Member registration trend
    const membersByDate = await User.aggregate([
      {
        $match: {
          role: 'Member',
          createdAt: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' },
            day: { $dayOfMonth: '$createdAt' }
          },
          count: { $sum: 1 }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1 } }
    ]);

    // Members by role
    const membersByRole = await User.aggregate([
      {
        $group: {
          _id: '$role',
          count: { $sum: 1 }
        }
      }
    ]);

    // Members by status
    const membersByStatus = await User.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    // Members by blood group
    const membersByBloodGroup = await User.aggregate([
      {
        $group: {
          _id: '$bloodGroup',
          count: { $sum: 1 }
        }
      }
    ]);

    // Recent members
    const recentMembers = await User.find({ role: 'Member' })
      .select('name phone memberId status createdAt')
      .sort({ createdAt: -1 })
      .limit(10);

    res.json({
      success: true,
      data: {
        registrationTrend: membersByDate,
        byRole: membersByRole,
        byStatus: membersByStatus,
        byBloodGroup: membersByBloodGroup,
        recentMembers
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get donation statistics
// @route   GET /api/dashboard/donation-stats
// @access  Private (Admins)
exports.getDonationStats = async (req, res) => {
  if (!isMongoConnected()) return offlineResponse(res);
  try {
    const { period } = req.query;
    let startDate;

    if (period === 'week') {
      startDate = new Date();
      startDate.setDate(startDate.getDate() - 7);
    } else if (period === 'month') {
      startDate = new Date();
      startDate.setMonth(startDate.getMonth() - 1);
    } else if (period === 'year') {
      startDate = new Date();
      startDate.setFullYear(startDate.getFullYear() - 1);
    } else {
      startDate = new Date(0); // All time
    }

    // Donation trend
    const donationsByDate = await Donation.aggregate([
      {
        $match: {
          date: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: {
            year: { $year: '$date' },
            month: { $month: '$date' },
            day: { $dayOfMonth: '$date' }
          },
          total: { $sum: '$amount' },
          count: { $sum: 1 }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1 } }
    ]);

    // Donations by payment mode
    const donationsByMode = await Donation.aggregate([
      {
        $group: {
          _id: '$paymentMode',
          total: { $sum: '$amount' },
          count: { $sum: 1 }
        }
      }
    ]);

    // Donations by status
    const donationsByStatus = await Donation.aggregate([
      {
        $group: {
          _id: '$status',
          total: { $sum: '$amount' },
          count: { $sum: 1 }
        }
      }
    ]);

    // Top donors
    const topDonors = await Donation.aggregate([
      {
        $group: {
          _id: '$donorName',
          total: { $sum: '$amount' },
          count: { $sum: 1 }
        }
      },
      { $sort: { total: -1 } },
      { $limit: 10 }
    ]);

    // Recent donations
    const recentDonations = await Donation.find()
      .sort({ date: -1 })
      .limit(10);

    res.json({
      success: true,
      data: {
        trend: donationsByDate,
        byMode: donationsByMode,
        byStatus: donationsByStatus,
        topDonors,
        recentDonations
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get volunteer statistics
// @route   GET /api/dashboard/volunteer-stats
// @access  Private (Admins)
exports.getVolunteerStats = async (req, res) => {
  if (!isMongoConnected()) return offlineResponse(res);
  try {
    // Volunteers by category
    const volunteersByCategory = await Volunteer.aggregate([
      {
        $group: {
          _id: '$category',
          count: { $sum: 1 }
        }
      }
    ]);

    // Volunteers by status
    const volunteersByStatus = await Volunteer.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    // Recent volunteer registrations
    const recentVolunteers = await Volunteer.find()
      .populate('userId', 'name phone photo')
      .populate('festivalId', 'title')
      .sort({ createdAt: -1 })
      .limit(10);

    // Volunteers with certificates
    const certificatesIssued = await Volunteer.countDocuments({ certificateIssued: true });

    res.json({
      success: true,
      data: {
        byCategory: volunteersByCategory,
        byStatus: volunteersByStatus,
        recentVolunteers,
        certificatesIssued
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get analytics data for charts
// @route   GET /api/dashboard/analytics
// @access  Private (Admins)
exports.getAnalytics = async (req, res) => {
  if (!isMongoConnected()) return offlineResponse(res);
  try {
    const { type, period = 'month' } = req.query;
    let startDate;
    let groupBy;

    if (period === 'week') {
      startDate = new Date();
      startDate.setDate(startDate.getDate() - 7);
      groupBy = { $dateToString: { format: '%Y-%m-%d', date: '$date' } };
    } else if (period === 'month') {
      startDate = new Date();
      startDate.setMonth(startDate.getMonth() - 1);
      groupBy = { $dateToString: { format: '%Y-%m-%d', date: '$date' } };
    } else if (period === 'year') {
      startDate = new Date();
      startDate.setFullYear(startDate.getFullYear() - 1);
      groupBy = { $dateToString: { format: '%Y-%m', date: '$date' } };
    } else {
      startDate = new Date(0);
      groupBy = { $dateToString: { format: '%Y-%m', date: '$date' } };
    }

    let data;

    switch (type) {
      case 'donations':
        data = await Donation.aggregate([
          { $match: { date: { $gte: startDate } } },
          {
            $group: {
              _id: groupBy,
              amount: { $sum: '$amount' },
              count: { $sum: 1 }
            }
          },
          { $sort: { _id: 1 } }
        ]);
        break;

      case 'members':
        data = await User.aggregate([
          { $match: { role: 'Member', createdAt: { $gte: startDate } } },
          {
            $group: {
              _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
              count: { $sum: 1 }
            }
          },
          { $sort: { _id: 1 } }
        ]);
        break;

      case 'volunteers':
        data = await Volunteer.aggregate([
          { $match: { createdAt: { $gte: startDate } } },
          {
            $group: {
              _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
              count: { $sum: 1 }
            }
          },
          { $sort: { _id: 1 } }
        ]);
        break;

      case 'events':
        data = await Event.aggregate([
          { $match: { createdAt: { $gte: startDate } } },
          {
            $group: {
              _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
              count: { $sum: 1 }
            }
          },
          { $sort: { _id: 1 } }
        ]);
        break;

      default:
        return res.status(400).json({ success: false, message: 'Invalid analytics type' });
    }

    res.json({
      success: true,
      type,
      period,
      data
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get recent activities
// @route   GET /api/dashboard/activities
// @access  Private (Admins)
exports.getRecentActivities = async (req, res) => {
  if (!isMongoConnected()) return offlineResponse(res);
  try {
    const { limit = 20, type } = req.query;

    const query = {};
    if (type) {
      query.action = { $regex: type, $options: 'i' };
    }

    const activities = await AuditLog.find(query)
      .populate('userId', 'name role photo')
      .sort({ createdAt: -1 })
      .limit(parseInt(limit));

    res.json({
      success: true,
      count: activities.length,
      data: activities
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get quick stats for dashboard cards
// @route   GET /api/dashboard/quick-stats
// @access  Private (Admins)
exports.getQuickStats = async (req, res) => {
  if (!isMongoConnected()) return offlineResponse(res);
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [
      totalMembers,
      pendingMembers,
      todayDonations,
      pendingDonations,
      totalVolunteers,
      pendingVolunteers,
      activeFestivals,
      upcomingEvents,
      unreadFeedback
    ] = await Promise.all([
      User.countDocuments({ role: 'Member', status: 'Approved' }),
      User.countDocuments({ status: 'Pending' }),
      Donation.countDocuments({ date: { $gte: today } }),
      Donation.countDocuments({ status: 'Pending' }),
      Volunteer.countDocuments({ status: 'Approved' }),
      Volunteer.countDocuments({ status: 'Pending' }),
      Festival.countDocuments({
        startDate: { $lte: new Date() },
        endDate: { $gte: new Date() }
      }),
      Event.countDocuments({
        status: 'Published',
        startDate: { $gte: today }
      }),
      Feedback.countDocuments({ status: 'Pending' })
    ]);

    // Get today's donation amount
    const todayDonationData = await Donation.aggregate([
      { $match: { date: { $gte: today } } },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);

    res.json({
      success: true,
      data: {
        members: {
          total: totalMembers,
          pending: pendingMembers
        },
        donations: {
          todayCount: todayDonations,
          todayAmount: todayDonationData[0]?.total || 0,
          pending: pendingDonations
        },
        volunteers: {
          total: totalVolunteers,
          pending: pendingVolunteers
        },
        festivals: {
          active: activeFestivals
        },
        events: {
          upcoming: upcomingEvents
        },
        feedback: {
          unread: unreadFeedback
        }
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
