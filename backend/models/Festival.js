const mongoose = require('mongoose');

const ScheduleItemSchema = new mongoose.Schema({
  time: { type: String, required: true },
  title: { type: String, required: true },
  description: { type: String, default: '' },
  location: { type: String, default: '' }
});

const LiveUpdateSchema = new mongoose.Schema({
  time: { type: Date, default: Date.now },
  content: { type: String, required: true },
  isPinned: { type: Boolean, default: false }
});

const SponsorItemSchema = new mongoose.Schema({
  name: { type: String, required: true },
  logoUrl: { type: String, default: '' }
});

const FestivalSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  slug: { type: String, required: true, unique: true },
  bannerUrl: { type: String, default: '' },
  history: { type: String, default: '' },
  importance: { type: String, default: '' },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  schedule: [ScheduleItemSchema],
  liveUpdates: [LiveUpdateSchema],
  videos: [{ type: String }], // YouTube or Video Links
  committee: [{ 
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    roleTitle: { type: String, default: '' } 
  }],
  sponsors: [SponsorItemSchema],
  targetDonation: { type: Number, default: 0 },
  collectedDonation: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Festival', FestivalSchema);
