const express = require('express');
const router = express.Router();
const {
  getPublicSettings,
  getAppSettings,
  updateAppSettings,
  getCommittee,
  getAllCommittee,
  createCommitteeMember,
  updateCommitteeMember,
  deleteCommitteeMember,
  getSponsors,
  getAllSponsors,
  createSponsor,
  updateSponsor,
  deleteSponsor
} = require('../controllers/settingsController');
const { protect, authorize } = require('../middleware/auth');

const adminRoles = ['Super Admin', 'Committee', 'Festival Admin'];

/* ── Public Settings (no auth required) ── */
router.get('/public', getPublicSettings);

/* ── Full App Settings (admin only) ── */
router.route('/app')
  .get(protect, authorize(...adminRoles), getAppSettings)
  .put(protect, authorize(...adminRoles), updateAppSettings);

/* ── Committee Members ── */
router.get('/committee', getCommittee);               // public — shows active members
router.get('/committee/all', protect, authorize(...adminRoles), getAllCommittee); // admin — all
router.post('/committee', protect, authorize(...adminRoles), createCommitteeMember);
router.route('/committee/:id')
  .put(protect, authorize(...adminRoles), updateCommitteeMember)
  .delete(protect, authorize(...adminRoles), deleteCommitteeMember);

/* ── Sponsors / Patrons ── */
router.get('/sponsors', getSponsors);                 // public — shows active sponsors
router.get('/sponsors/all', protect, authorize(...adminRoles), getAllSponsors); // admin — all
router.post('/sponsors', protect, authorize(...adminRoles), createSponsor);
router.route('/sponsors/:id')
  .put(protect, authorize(...adminRoles), updateSponsor)
  .delete(protect, authorize(...adminRoles), deleteSponsor);

module.exports = router;
