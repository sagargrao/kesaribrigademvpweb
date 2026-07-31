const mongoose = require('mongoose');

const GalleryItemSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  type: {
    type: String,
    enum: ['Image', 'Video'],
    required: true
  },
  url: { type: String, required: true },
  thumbnailUrl: { type: String, default: '' },
  category: {
    type: String,
    enum: ['Festival', 'Event', 'Temple', 'Cultural', 'Social', 'Charity', 'General'],
    default: 'General'
  },
  festivalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Festival' },
  eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event' },
  albumId: { type: mongoose.Schema.Types.ObjectId, ref: 'Album' },
  tags: [{ type: String }],
  order: { type: Number, default: 0 },
  isFeatured: { type: Boolean, default: false },
  uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  views: { type: Number, default: 0 },
  likes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  status: {
    type: String,
    enum: ['Draft', 'Published', 'Archived'],
    default: 'Draft'
  },
  createdAt: { type: Date, default: Date.now }
});

const AlbumSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  coverImage: { type: String, default: '' },
  category: {
    type: String,
    enum: ['Festival', 'Event', 'Temple', 'Cultural', 'Social', 'Charity', 'General'],
    default: 'General'
  },
  festivalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Festival' },
  eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'Event' },
  tags: [{ type: String }],
  isFeatured: { type: Boolean, default: false },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// Indexes for searching
GalleryItemSchema.index({ title: 'text', description: 'text', tags: 'text' });
GalleryItemSchema.index({ type: 1, category: 1 });
GalleryItemSchema.index({ status: 1 });
GalleryItemSchema.index({ albumId: 1 });

AlbumSchema.index({ title: 'text', description: 'text', tags: 'text' });
AlbumSchema.index({ category: 1 });
AlbumSchema.index({ isFeatured: 1 });

// Update the updatedAt timestamp before saving
AlbumSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

const GalleryItem = mongoose.model('GalleryItem', GalleryItemSchema);
const Album = mongoose.model('Album', AlbumSchema);

module.exports = { GalleryItem, Album };
