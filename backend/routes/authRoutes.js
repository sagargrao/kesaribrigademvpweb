const express = require('express');
const router = express.Router();
const { register, login, getProfile, updateProfile, getMembers, updateMemberStatus } = require('../controllers/authController');
const { protect, authorize } = require('../middleware/auth');
const { registerValidation, loginValidation } = require('../middleware/validation');

// Rate-limit login attempts (5 per 15 min) — extra layer on top of global limiter
const rateLimit = require('express-rate-limit');
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { success: false, message: 'Too many login attempts. Please try again in 15 minutes.' },
  skipSuccessfulRequests: true
});

router.post('/register', registerValidation, register);
router.post('/login', loginLimiter, loginValidation, login);

router.route('/profile')
  .get(protect, getProfile)
  .put(protect, updateProfile);

router.route('/members')
  .get(protect, authorize('Super Admin', 'Volunteer Coordinator', 'Committee'), getMembers);

router.route('/members/:id/status')
  .put(protect, authorize('Super Admin', 'Volunteer Coordinator', 'Committee'), updateMemberStatus);

module.exports = router;
