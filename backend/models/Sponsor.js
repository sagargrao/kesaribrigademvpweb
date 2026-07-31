const mongoose = require('mongoose');

/**
 * Sponsor / Patron model
 * Represents organizational sponsors, patrons, and donors-of-honor
 * displayed in the Sponsors section on the public website.
 */
const SponsorSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  logo: { type: String, default: '' },              // URL to sponsor logo image
  website: { type: String, default: '', trim: true },
  description: { type: String, default: '' },
  tier: {
    type: String,
    enum: ['Platinum', 'Gold', 'Silver', 'Bronze', 'Community'],
    default: 'Community'
  },
  order: { type: Number, default: 0 },              // Display order (lower = shown first)
  isActive: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now }
});

SponsorSchema.index({ order: 1 });
SponsorSchema.index({ isActive: 1 });
SponsorSchema.index({ tier: 1 });

module.exports = mongoose.model('Sponsor', SponsorSchema);
