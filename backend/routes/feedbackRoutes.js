const express = require('express');
const router = express.Router();
const { submitFeedback, getApprovedFeedback, getFeedbackAdmin, updateFeedbackStatus } = require('../controllers/feedbackController');
const { protect, authorize } = require('../middleware/auth');

const adminRoles = ['Super Admin', 'Committee'];

router.route('/')
  .get(getApprovedFeedback)
  .post(submitFeedback);

router.get('/admin', protect, authorize(...adminRoles), getFeedbackAdmin);
router.put('/:id/status', protect, authorize(...adminRoles), updateFeedbackStatus);

module.exports = router;
