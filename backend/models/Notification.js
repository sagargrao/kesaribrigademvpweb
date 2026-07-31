const mongoose = require('mongoose');

const NotificationSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  body: { type: String, required: true },
  type: {
    type: String,
    enum: ['Festival', 'Event', 'Donation', 'Volunteer', 'Emergency', 'General', 'Live Update'],
    required: true
  },
  priority: {
    type: String,
    enum: ['Low', 'Normal', 'High', 'Urgent'],
    default: 'Normal'
  },
  targetAudience: {
    type: String,
    enum: ['All', 'Members', 'Volunteers', 'Admins', 'Specific'],
    default: 'All'
  },
  targetUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  festivalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Festival' },
  eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event' },
  donationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Donation' },
  volunteerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Volunteer' },
  imageUrl: { type: String, default: '' },
  actionUrl: { type: String, default: '' },
  actionLabel: { type: String, default: '' },
  scheduledFor: { type: Date },
  sentAt: { type: Date },
  status: {
    type: String,
    enum: ['Draft', 'Scheduled', 'Sent', 'Failed'],
    default: 'Draft'
  },
  sentTo: [{ 
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    readAt: { type: Date },
    deviceToken: { type: String } // For future FCM integration
  }],
  readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  createdAt: { type: Date, default: Date.now }
});

// Indexes for efficient queries
NotificationSchema.index({ type: 1, status: 1 });
NotificationSchema.index({ targetAudience: 1 });
NotificationSchema.index({ scheduledFor: 1 });
NotificationSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Notification', NotificationSchema);
