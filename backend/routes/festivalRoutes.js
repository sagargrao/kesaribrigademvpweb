const express = require('express');
const router = express.Router();
const { 
  getFestivals, 
  getFestivalBySlug, 
  createFestival, 
  updateFestival, 
  deleteFestival, 
  addLiveUpdate,
  addScheduleItem,
  addSponsor
} = require('../controllers/festivalController');
const { protect, authorize } = require('../middleware/auth');
const { staticCacheMiddleware } = require('../middleware/cache');

const adminRoles = ['Super Admin', 'Festival Admin', 'Committee'];

router.route('/')
  .get(staticCacheMiddleware(1800), getFestivals) // Cache for 30 minutes
  .post(protect, authorize(...adminRoles), createFestival);

// IMPORTANT: Specific named routes MUST come before /:id to avoid Express matching 'slug' as an id
router.get('/slug/:slug', staticCacheMiddleware(1800), getFestivalBySlug); // Cache for 30 minutes

router.post('/:id/updates', protect, authorize(...adminRoles), addLiveUpdate);
router.post('/:id/schedule', protect, authorize(...adminRoles), addScheduleItem);
router.post('/:id/sponsors', protect, authorize(...adminRoles), addSponsor);

router.route('/:id')
  .put(protect, authorize(...adminRoles), updateFestival)
  .delete(protect, authorize(...adminRoles), deleteFestival);

module.exports = router;
