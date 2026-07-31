const express = require('express');
const router = express.Router();
const { getDashboardSummary, getAuditLogs } = require('../controllers/analyticsController');
const { protect, authorize } = require('../middleware/auth');

const adminRoles = ['Super Admin', 'Committee', 'Finance Admin'];

router.get('/dashboard', protect, authorize(...adminRoles), getDashboardSummary);
router.get('/audit-logs', protect, authorize('Super Admin'), getAuditLogs);

module.exports = router;
