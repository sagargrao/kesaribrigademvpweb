const mongoose = require('mongoose');

/**
 * Committee Member model
 * Represents the organizational leadership team displayed on the public website.
 * Managed entirely through the Admin CMS.
 */
const CommitteeSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  role: { type: String, required: true, trim: true }, // e.g. President, Secretary, Finance Head
  photo: { type: String, default: '' },               // URL to profile photo
  phone: { type: String, default: '', trim: true },
  email: { type: String, default: '', trim: true, lowercase: true },
  bio: { type: String, default: '' },
  order: { type: Number, default: 0 },                // Display order (lower = shown first)
  isActive: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now }
});

CommitteeSchema.index({ order: 1 });
CommitteeSchema.index({ isActive: 1 });

module.exports = mongoose.model('Committee', CommitteeSchema);
