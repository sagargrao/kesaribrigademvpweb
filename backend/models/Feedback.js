const mongoose = require('mongoose');

const FeedbackSchema = new mongoose.Schema({
  name: { type: String, trim: true, default: 'Anonymous' },
  type: { 
    type: String, 
    enum: ['Suggestion', 'Complaint', 'Idea', 'Compliment', 'Bug Report', 'Other'], 
    required: true 
  },
  rating: { type: Number, required: true, min: 1, max: 5 },
  content: { type: String, required: true },
  isAnonymous: { type: Boolean, default: false },
  status: { 
    type: String, 
    enum: ['Pending', 'Approved', 'Rejected'], 
    default: 'Pending' 
  },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Feedback', FeedbackSchema);
