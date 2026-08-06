const express = require('express');
const router = express.Router();
const {
  getHouseCollections,
  getPublicHouseCollections,
  createHouseCollection,
  updateHouseCollection,
  deleteHouseCollection,
  getHouseCollectionSummary,
} = require('../controllers/houseCollectionController');
const { protect, authorize } = require('../middleware/auth');

const adminRoles = ['Super Admin', 'Finance Admin', 'Committee'];

router.get('/public', getPublicHouseCollections);
router.get('/summary', protect, authorize(...adminRoles), getHouseCollectionSummary);
router.route('/')
  .get(protect, authorize(...adminRoles), getHouseCollections)
  .post(protect, authorize(...adminRoles), createHouseCollection);

router.route('/:id')
  .put(protect, authorize(...adminRoles), updateHouseCollection)
  .delete(protect, authorize(...adminRoles), deleteHouseCollection);

module.exports = router;
