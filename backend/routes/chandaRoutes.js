const express = require('express');
const router = express.Router();
const {
  collectChanda,
  getDailyCollection,
  getVillageReport,
  getCollectorReport,
  searchChanda,
  generateReceipt,
  getDashboard,
  exportChanda,
  updateChanda,
  deleteChanda
} = require('../controllers/chandaController');
const { protect, authorize } = require('../middleware/auth');

// Collector and Finance Admin routes
router.post('/collect', protect, authorize('Member', 'Finance Admin', 'Super Admin'), collectChanda);
router.get('/daily', protect, authorize('Member', 'Finance Admin', 'Super Admin'), getDailyCollection);
router.get('/dashboard', protect, authorize('Member', 'Finance Admin', 'Super Admin'), getDashboard);
router.get('/search', protect, authorize('Member', 'Finance Admin', 'Super Admin'), searchChanda);

// Receipt generation
router.get('/receipt/:id', protect, generateReceipt);

// Finance Admin and Super Admin routes
router.get('/reports/village', protect, authorize('Finance Admin', 'Super Admin'), getVillageReport);
router.get('/reports/collector', protect, authorize('Finance Admin', 'Super Admin'), getCollectorReport);
router.get('/export', protect, authorize('Finance Admin', 'Super Admin'), exportChanda);

// CRUD operations
router.route('/:id')
  .put(protect, authorize('Finance Admin', 'Super Admin'), updateChanda)
  .delete(protect, authorize('Finance Admin', 'Super Admin'), deleteChanda);

module.exports = router;
