const express = require('express');
const router = express.Router();
const {
  createGalleryItem,
  getGalleryItems,
  getGalleryItemById,
  updateGalleryItem,
  deleteGalleryItem,
  toggleLike,
  createAlbum,
  getAlbums,
  getAlbumById,
  updateAlbum,
  deleteAlbum,
  getFeaturedItems
} = require('../controllers/galleryController');
const { protect, authorize } = require('../middleware/auth');

// Public routes
router.get('/featured', getFeaturedItems);
router.get('/items', getGalleryItems);
router.get('/items/:id', getGalleryItemById);
router.get('/albums', getAlbums);
router.get('/albums/:id', getAlbumById);

// Private routes
router.post('/items/:id/like', protect, toggleLike);

// Admin routes - Gallery Items
router.post('/items', protect, authorize('Super Admin', 'Media Admin', 'Festival Admin', 'Committee'), createGalleryItem);
router.route('/items/:id')
  .put(protect, authorize('Super Admin', 'Media Admin', 'Festival Admin', 'Committee'), updateGalleryItem)
  .delete(protect, authorize('Super Admin', 'Media Admin'), deleteGalleryItem);

// Admin routes - Albums
router.post('/albums', protect, authorize('Super Admin', 'Media Admin', 'Festival Admin', 'Committee'), createAlbum);
router.route('/albums/:id')
  .put(protect, authorize('Super Admin', 'Media Admin', 'Festival Admin', 'Committee'), updateAlbum)
  .delete(protect, authorize('Super Admin', 'Media Admin'), deleteAlbum);

module.exports = router;
