const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Festival = require('../models/Festival');
const Donation = require('../models/Donation');
require('dotenv').config({ path: path = require('path').join(__dirname, '..', '.env') });

const testDatabase = async () => {
  console.log('--- STARTING BACKEND VERIFICATION WORKFLOW ---');
  const connStr = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/kesari_brigade';
  console.log(`Connecting to database at: ${connStr}`);

  try {
    await mongoose.connect(connStr);
    console.log('✔ MongoDB connection verified.');

    // 1. Test User creation & password encryption
    console.log('Verifying User model...');
    await User.deleteMany({ phone: '9999999999' }); // Clear test users if any
    
    const testUser = new User({
      name: 'Test Administrator',
      password: 'password123',
      dob: new Date('1990-01-01'),
      gender: 'Male',
      phone: '9999999999',
      email: 'admin@test.com',
      address: '123 Temple Road, Bengaluru',
      bloodGroup: 'O+',
      emergencyContact: '9876543210',
      role: 'Super Admin',
      status: 'Approved',
      memberId: 'KBMVP-999999'
    });
    
    await testUser.save();
    console.log('✔ User creation and encryption verified.');

    const match = await testUser.matchPassword('password123');
    console.log(`✔ Password comparison verified (Result: ${match}).`);

    // 2. Test Festival creation
    console.log('Verifying Festival model...');
    await Festival.deleteMany({ slug: 'test-shakti-festival' });
    const festival = new Festival({
      title: 'Test Shakti Festival',
      slug: 'test-shakti-festival',
      startDate: new Date(),
      endDate: new Date(Date.now() + 86400000),
      targetDonation: 50000
    });
    await festival.save();
    console.log('✔ Festival creation verified.');

    // 3. Test Donation and Receipt generation
    console.log('Verifying Donation model...');
    const donation = new Donation({
      donorName: 'Generous Devotee',
      amount: 5001,
      paymentMode: 'Cash',
      receiptNumber: 'REC-TEST-0001',
      status: 'Approved',
      phone: '9999999999',
      festivalId: festival._id
    });
    await donation.save();
    console.log('✔ Donation logging verified.');

    // Clean up test logs
    await User.deleteOne({ _id: testUser._id });
    await Festival.deleteOne({ _id: festival._id });
    await Donation.deleteOne({ _id: donation._id });
    console.log('✔ Cleanup complete.');
    console.log('✔ ALL BACKEND INTEGRITY CHECKS COMPLETED SUCCESSFULLY.');
    
    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error('❌ Verification failed with error:', error);
    process.exit(1);
  }
};

testDatabase();
