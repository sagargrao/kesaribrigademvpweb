const express = require('express');
const router = express.Router();
const { getNews, createNews, updateNews, deleteNews } = require('../controllers/newsController');
const { protect, authorize } = require('../middleware/auth');

const mediaRoles = ['Super Admin', 'Media Admin', 'Committee'];

router.route('/')
  .get(getNews)
  .post(protect, authorize(...mediaRoles), createNews);

router.route('/:id')
  .put(protect, authorize(...mediaRoles), updateNews)
  .delete(protect, authorize(...mediaRoles), deleteNews);

module.exports = router;
