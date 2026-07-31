const mongoose = require('mongoose');

const UserSettingsSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  notifications: {
    email: { type: Boolean, default: true },
    push: { type: Boolean, default: true },
    sms: { type: Boolean, default: false },
    festival: { type: Boolean, default: true },
    event: { type: Boolean, default: true },
    donation: { type: Boolean, default: true },
    volunteer: { type: Boolean, default: true },
    emergency: { type: Boolean, default: true }
  },
  privacy: {
    showProfile: { type: Boolean, default: true },
    showContact: { type: Boolean, default: false },
    showDonations: { type: Boolean, default: false },
    showVolunteerWork: { type: Boolean, default: true }
  },
  preferences: {
    language: { type: String, default: 'en' },
    theme: { type: String, enum: ['light', 'dark', 'auto'], default: 'auto' },
    timezone: { type: String, default: 'Asia/Kolkata' },
    dateFormat: { type: String, default: 'DD/MM/YYYY' }
  },
  deviceTokens: [{
    token: { type: String },
    platform: { type: String, enum: ['web', 'android', 'ios'] },
    lastUsed: { type: Date, default: Date.now }
  }],
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const AppSettingsSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  value: { type: mongoose.Schema.Types.Mixed, required: true },
  category: {
    type: String,
    enum: ['general', 'festival', 'donation', 'volunteer', 'notification', 'payment'],
    required: true
  },
  description: { type: String, default: '' },
  isPublic: { type: Boolean, default: false },
  updatedAt: { type: Date, default: Date.now },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
});

// Update timestamps before saving
UserSettingsSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

AppSettingsSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

const UserSettings = mongoose.model('UserSettings', UserSettingsSchema);
const AppSettings = mongoose.model('AppSettings', AppSettingsSchema);

module.exports = { UserSettings, AppSettings };
