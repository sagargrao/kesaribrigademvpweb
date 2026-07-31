const express = require('express');
const router = express.Router();
const {
  createNotification,
  getNotifications,
  getMyNotifications,
  getNotificationById,
  markAsRead,
  markAllAsRead,
  updateNotification,
  deleteNotification,
  sendScheduledNotifications,
  getNotificationStats
} = require('../controllers/notificationController');
const { protect, authorize } = require('../middleware/auth');

// Public/Private routes for users
router.get('/my-notifications', protect, getMyNotifications);
router.put('/read-all', protect, markAllAsRead);

// Notification read status
router.route('/:id/read')
  .put(protect, markAsRead);

// Get single notification
router.get('/:id', protect, getNotificationById);

// Admin routes
router.get('/', protect, authorize('Super Admin', 'Festival Admin', 'Media Admin', 'Committee'), getNotifications);
router.get('/stats', protect, authorize('Super Admin', 'Festival Admin', 'Media Admin', 'Committee'), getNotificationStats);

// CRUD operations
router.post('/', protect, authorize('Super Admin', 'Festival Admin', 'Media Admin', 'Committee'), createNotification);
router.route('/:id')
  .put(protect, authorize('Super Admin', 'Festival Admin', 'Media Admin'), updateNotification)
  .delete(protect, authorize('Super Admin'), deleteNotification);

// System route for cron job (protected by API key)
router.post('/send-scheduled', sendScheduledNotifications);

module.exports = router;
