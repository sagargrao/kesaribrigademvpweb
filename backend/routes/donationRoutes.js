const express = require('express');
const router = express.Router();
const { 
  createDonation, 
  createChanda, 
  getDonationsAdmin, 
  approveDonation, 
  getPublicDonations,
  exportCSV
} = require('../controllers/donationController');
const { protect, authorize } = require('../middleware/auth');

const financeRoles = ['Super Admin', 'Finance Admin', 'Committee'];
const collectorRoles = ['Super Admin', 'Finance Admin', 'Committee', 'Volunteer Coordinator', 'Member']; // Members can be collectors if authorized

router.post('/', createDonation);
router.get('/public', getPublicDonations);

router.post('/chanda', protect, authorize(...collectorRoles), createChanda);
router.get('/admin', protect, authorize(...financeRoles), getDonationsAdmin);
router.put('/:id/approve', protect, authorize(...financeRoles), approveDonation);
router.get('/export/csv', protect, authorize(...financeRoles), exportCSV);

module.exports = router;
