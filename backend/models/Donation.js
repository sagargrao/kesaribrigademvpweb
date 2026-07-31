const mongoose = require('mongoose');

const DonationSchema = new mongoose.Schema({
  donorName: { type: String, required: true, trim: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, // Optional linked registered user
  amount: { type: Number, required: true, min: 0 },
  paymentMode: {
    type: String,
    enum: ['UPI', 'Bank Transfer', 'Cash'],
    required: true
  },
  transactionId: { type: String, trim: true }, // Bank reference or UPI txn ID
  receiptNumber: { type: String, unique: true }, // Format e.g., REC-20260712-0001
  status: {
    type: String,
    enum: ['Pending', 'Approved', 'Rejected'],
    default: 'Pending'
  },
  // Chanda specific fields:
  collectorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, // Collector who received the funds
  festivalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Festival' }, // Linked festival
  village: { type: String, default: '' },
  street: { type: String, default: '' },
  phone: { type: String, trim: true, default: '' },
  remarks: { type: String, default: '' },
  consentPublish: { type: Boolean, default: true }, // Consent to show on public donation list
  date: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Donation', DonationSchema);
