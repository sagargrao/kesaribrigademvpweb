const express = require('express');
const router = express.Router();
const {
  getDashboardOverview,
  getFestivalStats,
  getMemberStats,
  getDonationStats,
  getVolunteerStats,
  getAnalytics,
  getRecentActivities,
  getQuickStats
} = require('../controllers/dashboardController');
const { protect, authorize } = require('../middleware/auth');

// All dashboard routes require admin access
router.use(protect);

// Overview and quick stats
router.get('/overview', authorize('Super Admin', 'Festival Admin', 'Finance Admin', 'Media Admin', 'Volunteer Coordinator', 'Committee'), getDashboardOverview);
router.get('/quick-stats', authorize('Super Admin', 'Festival Admin', 'Finance Admin', 'Media Admin', 'Volunteer Coordinator', 'Committee'), getQuickStats);

// Statistics by category
router.get('/festival-stats', authorize('Super Admin', 'Festival Admin', 'Committee'), getFestivalStats);
router.get('/member-stats', authorize('Super Admin', 'Volunteer Coordinator', 'Committee'), getMemberStats);
router.get('/donation-stats', authorize('Super Admin', 'Finance Admin', 'Committee'), getDonationStats);
router.get('/volunteer-stats', authorize('Super Admin', 'Volunteer Coordinator', 'Committee'), getVolunteerStats);

// Analytics and activities
router.get('/analytics', authorize('Super Admin', 'Festival Admin', 'Finance Admin', 'Media Admin', 'Committee'), getAnalytics);
router.get('/activities', authorize('Super Admin', 'Festival Admin', 'Finance Admin', 'Media Admin', 'Volunteer Coordinator', 'Committee'), getRecentActivities);

module.exports = router;
