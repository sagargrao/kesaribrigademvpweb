const Notification = require('../models/Notification');
const User = require('../models/User');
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

// @desc    Create a new notification
// @route   POST /api/notifications
// @access  Private (Admins)
exports.createNotification = async (req, res) => {
  try {
    const {
      title,
      body,
      type,
      priority,
      targetAudience,
      targetUsers,
      festivalId,
      eventId,
      donationId,
      volunteerId,
      imageUrl,
      actionUrl,
      actionLabel,
      scheduledFor
    } = req.body;

    const notificationData = {
      title,
      body,
      type,
      priority,
      targetAudience,
      festivalId,
      eventId,
      donationId,
      volunteerId,
      imageUrl,
      actionUrl,
      actionLabel,
      createdBy: req.user.id
    };

    // Handle target users
    if (targetAudience === 'Specific' && targetUsers) {
      notificationData.targetUsers = Array.isArray(targetUsers) ? targetUsers : [targetUsers];
    }

    // Handle scheduling
    if (scheduledFor) {
      notificationData.scheduledFor = new Date(scheduledFor);
      notificationData.status = 'Scheduled';
    } else {
      notificationData.status = 'Sent';
      notificationData.sentAt = new Date();
    }

    const notification = await Notification.create(notificationData);

    // If not scheduled, send notification immediately
    if (notification.status === 'Sent') {
      await sendNotification(notification);
    }

    await logAction(req.user.id, 'Create Notification', `Created notification: ${title}`, req);

    res.status(201).json({
      success: true,
      message: notification.status === 'Scheduled' 
        ? 'Notification scheduled successfully' 
        : 'Notification sent successfully',
      data: notification
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Helper function to send notification to target users
const sendNotification = async (notification) => {
  try {
    let targetUsers = [];

    // Determine target users based on audience
    switch (notification.targetAudience) {
      case 'All':
        targetUsers = await User.find({ status: 'Approved' }).select('_id');
        break;
      case 'Members':
        targetUsers = await User.find({ role: 'Member', status: 'Approved' }).select('_id');
        break;
      case 'Volunteers':
        // Get users who have volunteered
        const Volunteer = require('../models/Volunteer');
        const volunteers = await Volunteer.find({ status: 'Approved' }).distinct('userId');
        targetUsers = await User.find({ _id: { $in: volunteers }, status: 'Approved' }).select('_id');
        break;
      case 'Admins':
        targetUsers = await User.find({
          role: { $in: ['Super Admin', 'Festival Admin', 'Finance Admin', 'Media Admin', 'Volunteer Coordinator', 'Committee'] },
          status: 'Approved'
        }).select('_id');
        break;
      case 'Specific':
        targetUsers = await User.find({ _id: { $in: notification.targetUsers }, status: 'Approved' }).select('_id');
        break;
    }

    // Add users to sentTo list
    notification.sentTo = targetUsers.map(user => ({
      userId: user._id,
      readAt: null
    }));

    await notification.save();

    // Note: In production, this would integrate with FCM for mobile push notifications
    // For MVP, we rely on the frontend to poll for notifications
    console.log(`Notification sent to ${targetUsers.length} users`);
  } catch (error) {
    console.error('Error sending notification:', error);
    notification.status = 'Failed';
    await notification.save();
  }
};

// @desc    Get all notifications
// @route   GET /api/notifications
// @access  Private (Admins)
exports.getNotifications = async (req, res) => {
  try {
    const { type, status, priority, targetAudience, page = 1, limit = 20 } = req.query;

    const query = {};

    if (type) query.type = type;
    if (status) query.status = status;
    if (priority) query.priority = priority;
    if (targetAudience) query.targetAudience = targetAudience;

    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    const notifications = await Notification.find(query)
      .populate('createdBy', 'name')
      .populate('festivalId', 'title')
      .populate('eventId', 'title')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum);

    const total = await Notification.countDocuments(query);

    res.json({
      success: true,
      count: notifications.length,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
      data: notifications
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get user's notifications
// @route   GET /api/notifications/my-notifications
// @access  Private
exports.getMyNotifications = async (req, res) => {
  try {
    const { unreadOnly = false, limit = 20 } = req.query;

    const query = {
      'sentTo.userId': req.user.id,
      status: 'Sent'
    };

    if (unreadOnly === 'true') {
      query['sentTo.readAt'] = null;
    }

    const notifications = await Notification.find(query)
      .populate('createdBy', 'name')
      .populate('festivalId', 'title slug')
      .populate('eventId', 'title')
      .sort({ sentAt: -1 })
      .limit(parseInt(limit));

    // Mark read status for each notification
    const notificationsWithReadStatus = notifications.map(notif => {
      const recipient = notif.sentTo.find(
        s => s.userId.toString() === req.user.id
      );
      return {
        ...notif.toObject(),
        isRead: recipient ? recipient.readAt !== null : false
      };
    });

    // Count unread
    const unreadCount = await Notification.countDocuments({
      'sentTo.userId': req.user.id,
      'sentTo.readAt': null,
      status: 'Sent'
    });

    res.json({
      success: true,
      count: notificationsWithReadStatus.length,
      unreadCount,
      data: notificationsWithReadStatus
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get single notification by ID
// @route   GET /api/notifications/:id
// @access  Private
exports.getNotificationById = async (req, res) => {
  try {
    const notification = await Notification.findById(req.params.id)
      .populate('createdBy', 'name')
      .populate('festivalId', 'title slug')
      .populate('eventId', 'title')
      .populate('donationId', 'receiptNumber amount')
      .populate('volunteerId', 'category status');

    if (!notification) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }

    // Check if user has access to this notification
    const hasAccess = notification.sentTo.some(
      s => s.userId.toString() === req.user.id
    ) || notification.createdBy._id.toString() === req.user.id;

    if (!hasAccess && req.user.role !== 'Super Admin') {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    res.json({ success: true, data: notification });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Mark notification as read
// @route   PUT /api/notifications/:id/read
// @access  Private
exports.markAsRead = async (req, res) => {
  try {
    const notification = await Notification.findById(req.params.id);

    if (!notification) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }

    // Find and update the recipient's read status
    const recipient = notification.sentTo.find(
      s => s.userId.toString() === req.user.id
    );

    if (!recipient) {
      return res.status(403).json({ success: false, message: 'Notification not sent to this user' });
    }

    if (!recipient.readAt) {
      recipient.readAt = new Date();
      await notification.save();
    }

    res.json({
      success: true,
      message: 'Notification marked as read'
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Mark all notifications as read
// @route   PUT /api/notifications/read-all
// @access  Private
exports.markAllAsRead = async (req, res) => {
  try {
    const notifications = await Notification.find({
      'sentTo.userId': req.user.id,
      'sentTo.readAt': null,
      status: 'Sent'
    });

    for (const notification of notifications) {
      const recipient = notification.sentTo.find(
        s => s.userId.toString() === req.user.id
      );
      if (recipient && !recipient.readAt) {
        recipient.readAt = new Date();
      }
    }

    await Promise.all(notifications.map(n => n.save()));

    res.json({
      success: true,
      message: `${notifications.length} notifications marked as read`
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update notification
// @route   PUT /api/notifications/:id
// @access  Private (Admins)
exports.updateNotification = async (req, res) => {
  try {
    const notification = await Notification.findById(req.params.id);

    if (!notification) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }

    // Only allow updating draft or scheduled notifications
    if (notification.status === 'Sent') {
      return res.status(400).json({ 
        success: false, 
        message: 'Cannot update sent notifications' 
      });
    }

    // Update allowed fields
    const allowedFields = ['title', 'body', 'type', 'priority', 'targetAudience', 'targetUsers', 'festivalId', 'eventId', 'donationId', 'volunteerId', 'imageUrl', 'actionUrl', 'actionLabel', 'scheduledFor'];
    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) {
        notification[field] = req.body[field];
      }
    });

    // Update status if scheduledFor is provided
    if (req.body.scheduledFor) {
      notification.scheduledFor = new Date(req.body.scheduledFor);
      notification.status = 'Scheduled';
    } else if (!req.body.scheduledFor && notification.status === 'Scheduled') {
      notification.status = 'Draft';
    }

    await notification.save();
    await logAction(req.user.id, 'Update Notification', `Updated notification: ${notification.title}`, req);

    res.json({
      success: true,
      message: 'Notification updated successfully',
      data: notification
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete notification
// @route   DELETE /api/notifications/:id
// @access  Private (Super Admin)
exports.deleteNotification = async (req, res) => {
  try {
    const notification = await Notification.findById(req.params.id);

    if (!notification) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }

    await notification.deleteOne();
    await logAction(req.user.id, 'Delete Notification', `Deleted notification: ${notification.title}`, req);

    res.json({
      success: true,
      message: 'Notification deleted successfully'
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Send scheduled notifications (cron job)
// @route   POST /api/notifications/send-scheduled
// @access  Private (System only - protected by API key)
exports.sendScheduledNotifications = async (req, res) => {
  try {
    // Verify system API key
    const systemKey = req.headers['x-system-key'];
    if (systemKey !== process.env.SYSTEM_API_KEY) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const now = new Date();
    const scheduledNotifications = await Notification.find({
      status: 'Scheduled',
      scheduledFor: { $lte: now }
    });

    let sentCount = 0;
    let failedCount = 0;

    for (const notification of scheduledNotifications) {
      notification.status = 'Sent';
      notification.sentAt = now;
      await sendNotification(notification);

      if (notification.status === 'Sent') {
        sentCount++;
      } else {
        failedCount++;
      }
    }

    res.json({
      success: true,
      message: `Processed ${scheduledNotifications.length} notifications`,
      data: {
        sent: sentCount,
        failed: failedCount
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get notification statistics
// @route   GET /api/notifications/stats
// @access  Private (Admins)
exports.getNotificationStats = async (req, res) => {
  try {
    const total = await Notification.countDocuments();
    const sent = await Notification.countDocuments({ status: 'Sent' });
    const scheduled = await Notification.countDocuments({ status: 'Scheduled' });
    const draft = await Notification.countDocuments({ status: 'Draft' });
    const failed = await Notification.countDocuments({ status: 'Failed' });

    // Get notifications by type
    const byType = await Notification.aggregate([
      {
        $group: {
          _id: '$type',
          count: { $sum: 1 }
        }
      }
    ]);

    // Get read statistics
    const totalSent = await Notification.countDocuments({ status: 'Sent' });
    const sentNotifications = await Notification.find({ status: 'Sent' });
    let totalRecipients = 0;
    let totalRead = 0;

    sentNotifications.forEach(notif => {
      totalRecipients += notif.sentTo.length;
      totalRead += notif.sentTo.filter(s => s.readAt).length;
    });

    const readRate = totalRecipients > 0 ? (totalRead / totalRecipients) * 100 : 0;

    res.json({
      success: true,
      data: {
        status: {
          total,
          sent,
          scheduled,
          draft,
          failed
        },
        byType,
        engagement: {
          totalRecipients,
          totalRead,
          readRate: readRate.toFixed(2)
        }
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
