const mongoose = require('mongoose');

const VolunteerSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  festivalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Festival', required: true },
  category: { 
    type: String, 
    enum: ['Decoration', 'Finance', 'Food', 'Security', 'Media', 'Photography', 'Medical', 'Cleaning', 'Traffic', 'Stage'], 
    required: true 
  },
  status: { 
    type: String, 
    enum: ['Pending', 'Approved', 'Rejected'], 
    default: 'Pending' 
  },
  assignedWork: { type: String, default: '' },
  reportingTime: { type: String, default: '' },
  attendance: [{ type: Date }], // Record dates of attendance
  certificateIssued: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now }
});

// Ensure a user can only sign up once per festival for a specific volunteer role category
VolunteerSchema.index({ userId: 1, festivalId: 1 }, { unique: true });

module.exports = mongoose.model('Volunteer', VolunteerSchema);
