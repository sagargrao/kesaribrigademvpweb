const mongoose = require('mongoose');

const NewsSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  content: { type: String, required: true },
  category: { 
    type: String, 
    required: true, 
    trim: true,
    enum: ['Announcement', 'News', 'Update', 'Event', 'Press Release', 'Emergency Alert']
  },
  isPinned: { type: Boolean, default: false },
  imageUrl: { type: String, default: '' },
  authorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('News', NewsSchema);
