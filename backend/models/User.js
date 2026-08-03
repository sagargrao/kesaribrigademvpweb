const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

/**
 * User / Member model
 * Per spec: Initial registration requires ONLY Full Name + Mobile Number.
 * All other fields are optional and can be completed later via profile update.
 * Member ID is auto-generated immediately at registration in format: KBMVP-000001
 */
const UserSchema = new mongoose.Schema({
  // ── Required on registration ──
  name:  { type: String, required: true, trim: true },
  phone: { type: String, required: true, unique: true, trim: true },

  // ── Set on registration (optional at signup, can be updated) ──
  password: { type: String, default: '' }, // empty until user sets it

  // ── Optional profile fields (completed later) ──
  photo:            { type: String, default: '' },
  dob:              { type: Date },
  gender:           { type: String, enum: ['Male', 'Female', 'Other', ''], default: '' },
  email:            { type: String, trim: true, lowercase: true, default: '' },
  address:          { type: String, default: '' },
  occupation:       { type: String, default: '' },
  bloodGroup:       { type: String, enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown', ''], default: '' },
  emergencyContact: { type: String, default: '' },
  aadhaar:          { type: String, trim: true, default: '' },
  interests:        [{ type: String }],
  skills:           [{ type: String }],

  // ── System fields ──
  role: {
    type: String,
    enum: ['Super Admin', 'Festival Admin', 'Finance Admin', 'Media Admin', 'Volunteer Coordinator', 'Committee', 'Member'],
    default: 'Member'
  },
  status: {
    type: String,
    enum: ['Pending', 'Approved', 'Rejected', 'Suspended'],
    default: 'Pending'
  },
  memberId:   { type: String, unique: true, sparse: true }, // Format: KBMVP-2026-000001
  qrCodeUrl:  { type: String, default: '' },
  createdAt:  { type: Date, default: Date.now }
});

// Hash password before saving (only if modified and non-empty)
UserSchema.pre('save', async function (next) {
  if (!this.isModified('password') || !this.password) return next();
  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (err) {
    next(err);
  }
});

// Compare password method
UserSchema.methods.matchPassword = async function (enteredPassword) {
  if (!this.password) return false;
  return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model('User', UserSchema);
