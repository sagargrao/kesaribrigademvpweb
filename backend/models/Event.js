const mongoose = require('mongoose');

const EventSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  description: { type: String, required: true },
  type: {
    type: String,
    enum: ['Festival', 'Meeting', 'Cultural', 'Social', 'Religious', 'Charity', 'Training', 'Other'],
    required: true
  },
  festivalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Festival' },
  bannerUrl: { type: String, default: '' },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  startTime: { type: String, required: true },
  endTime: { type: String, required: true },
  location: { type: String, required: true },
  venue: { type: String, default: '' },
  coordinates: {
    latitude: { type: Number },
    longitude: { type: Number }
  },
  maxAttendees: { type: Number, default: 0 },
  currentAttendees: { type: Number, default: 0 },
  registrationRequired: { type: Boolean, default: false },
  registrationDeadline: { type: Date },
  status: {
    type: String,
    enum: ['Draft', 'Published', 'Ongoing', 'Completed', 'Cancelled'],
    default: 'Draft'
  },
  organizers: [{
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    role: { type: String, default: 'Organizer' }
  }],
  attendees: [{
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    registeredAt: { type: Date, default: Date.now },
    attended: { type: Boolean, default: false }
  }],
  resources: [{
    name: { type: String },
    url: { type: String },
    type: { type: String, enum: ['Image', 'Document', 'Video', 'Link'] }
  }],
  tags: [{ type: String }],
  isFeatured: { type: Boolean, default: false },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// Index for searching events
EventSchema.index({ title: 'text', description: 'text', location: 'text' });
EventSchema.index({ startDate: 1, endDate: 1 });
EventSchema.index({ status: 1 });
EventSchema.index({ type: 1 });

// Update the updatedAt timestamp before saving
EventSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('Event', EventSchema);
