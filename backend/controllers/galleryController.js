const { GalleryItem, Album } = require('../models/Gallery');
const AuditLog = require('../models/AuditLog');
const { isMongoConnected, fallbackGalleryItems, fallbackAlbums } = require('../utils/mockStore');

// Log action helper
const logAction = async (userId, action, details, req) => {
  try {
    const ipAddress = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';
    await AuditLog.create({ userId, action, details, ipAddress });
  } catch (err) {
    console.error('Failed to write audit log:', err);
  }
};

// ==================== GALLERY ITEMS ====================

// @desc    Create a new gallery item
// @route   POST /api/gallery/items
// @access  Private (Admins)
exports.createGalleryItem = async (req, res) => {
  try {
    // Mock fallback when MongoDB is offline
    if (!isMongoConnected()) {
      const item = {
        _id: `gallery-${Date.now()}`,
        title: req.body.title || 'Untitled',
        description: req.body.description || '',
        type: req.body.type || 'Image',
        url: req.body.url || '',
        thumbnailUrl: req.body.thumbnailUrl || req.body.url || '',
        category: req.body.category || 'General',
        status: req.body.status || 'Published',
        views: 0,
        likes: [],
        uploadedBy: { name: req.user?.name || 'Admin' },
        createdAt: new Date().toISOString()
      };
      fallbackGalleryItems.unshift(item);
      return res.status(201).json({ success: true, message: 'Gallery item created', data: item });
    }

    const itemData = { ...req.body, uploadedBy: req.user.id };
    const item = await GalleryItem.create(itemData);
    await logAction(req.user.id, 'Create Gallery Item', `Created gallery item: ${item.title}`, req);

    res.status(201).json({ success: true, message: 'Gallery item created successfully', data: item });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get all gallery items with filters
// @route   GET /api/gallery/items
// @access  Public
exports.getGalleryItems = async (req, res) => {
  try {
    if (!isMongoConnected()) {
      let data = [...fallbackGalleryItems];
      const { search, type, category, status } = req.query;

      if (search) {
        data = data.filter(item =>
          item.title.toLowerCase().includes(search.toLowerCase()) ||
          item.description.toLowerCase().includes(search.toLowerCase())
        );
      }

      if (type) data = data.filter(item => item.type === type);
      if (category) data = data.filter(item => item.category === category);
      if (status) data = data.filter(item => item.status === status);

      return res.json({ success: true, count: data.length, total: data.length, page: 1, pages: 1, data });
    }

    const { 
      search, 
      type, 
      category, 
      festivalId, 
      eventId, 
      albumId,
      isFeatured,
      status,
      page = 1,
      limit = 20
    } = req.query;

    const query = {};

    // Search by title, description, or tags
    if (search) {
      query.$text = { $search: search };
    }

    // Filter by type
    if (type) {
      query.type = type;
    }

    // Filter by category
    if (category) {
      query.category = category;
    }

    // Filter by festival
    if (festivalId) {
      query.festivalId = festivalId;
    }

    // Filter by event
    if (eventId) {
      query.eventId = eventId;
    }

    // Filter by album
    if (albumId) {
      query.albumId = albumId;
    }

    // Filter featured items
    if (isFeatured === 'true') {
      query.isFeatured = true;
    }

    // Filter by status (only show published items for public)
    if (status) {
      query.status = status;
    } else {
      // Default to showing only published items for non-admin users
      if (!req.user || !['Super Admin', 'Festival Admin', 'Media Admin', 'Committee'].includes(req.user.role)) {
        query.status = 'Published';
      }
    }

    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    const items = await GalleryItem.find(query)
      .populate('festivalId', 'title slug')
      .populate('eventId', 'title')
      .populate('albumId', 'title')
      .populate('uploadedBy', 'name')
      .sort({ order: 1, createdAt: -1 })
      .skip(skip)
      .limit(limitNum);

    const total = await GalleryItem.countDocuments(query);

    res.json({
      success: true,
      count: items.length,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
      data: items
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get single gallery item by ID
// @route   GET /api/gallery/items/:id
// @access  Public
exports.getGalleryItemById = async (req, res) => {
  try {
    const item = await GalleryItem.findById(req.params.id)
      .populate('festivalId', 'title slug')
      .populate('eventId', 'title')
      .populate('albumId', 'title')
      .populate('uploadedBy', 'name')
      .populate('likes', 'name photo');

    if (!item) {
      return res.status(404).json({ success: false, message: 'Gallery item not found' });
    }

    // Check if item is published or user is admin
    if (item.status !== 'Published' && 
        (!req.user || !['Super Admin', 'Festival Admin', 'Media Admin', 'Committee'].includes(req.user.role))) {
      return res.status(403).json({ success: false, message: 'Gallery item is not published' });
    }

    // Increment view count
    item.views += 1;
    await item.save();

    res.json({ success: true, data: item });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update gallery item
// @route   PUT /api/gallery/items/:id
// @access  Private (Admins)
exports.updateGalleryItem = async (req, res) => {
  try {
    let item = await GalleryItem.findById(req.params.id);

    if (!item) {
      return res.status(404).json({ success: false, message: 'Gallery item not found' });
    }

    // Update item fields
    Object.keys(req.body).forEach(key => {
      item[key] = req.body[key];
    });

    await item.save();
    await logAction(req.user.id, 'Update Gallery Item', `Updated gallery item: ${item.title}`, req);

    res.json({
      success: true,
      message: 'Gallery item updated successfully',
      data: item
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete gallery item
// @route   DELETE /api/gallery/items/:id
// @access  Private (Super Admin, Media Admin)
exports.deleteGalleryItem = async (req, res) => {
  try {
    // Mock fallback
    if (!isMongoConnected()) {
      const idx = fallbackGalleryItems.findIndex(i => i._id === req.params.id);
      if (idx === -1) return res.status(404).json({ success: false, message: 'Gallery item not found' });
      fallbackGalleryItems.splice(idx, 1);
      return res.json({ success: true, message: 'Gallery item deleted successfully' });
    }

    const item = await GalleryItem.findById(req.params.id);
    if (!item) return res.status(404).json({ success: false, message: 'Gallery item not found' });

    await item.deleteOne();
    await logAction(req.user.id, 'Delete Gallery Item', `Deleted gallery item: ${item.title}`, req);

    res.json({ success: true, message: 'Gallery item deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Like/Unlike gallery item
// @route   POST /api/gallery/items/:id/like
// @access  Private
exports.toggleLike = async (req, res) => {
  try {
    const item = await GalleryItem.findById(req.params.id);

    if (!item) {
      return res.status(404).json({ success: false, message: 'Gallery item not found' });
    }

    const likeIndex = item.likes.findIndex(
      like => like.toString() === req.user.id
    );

    if (likeIndex === -1) {
      // Add like
      item.likes.push(req.user.id);
      await logAction(req.user.id, 'Like Gallery Item', `Liked gallery item: ${item.title}`, req);
    } else {
      // Remove like
      item.likes.splice(likeIndex, 1);
      await logAction(req.user.id, 'Unlike Gallery Item', `Unliked gallery item: ${item.title}`, req);
    }

    await item.save();

    res.json({
      success: true,
      message: likeIndex === -1 ? 'Liked successfully' : 'Unliked successfully',
      likes: item.likes.length
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// ==================== ALBUMS ====================

// @desc    Create a new album
// @route   POST /api/gallery/albums
// @access  Private (Admins)
exports.createAlbum = async (req, res) => {
  try {
    const albumData = {
      ...req.body,
      createdBy: req.user.id
    };

    const album = await Album.create(albumData);
    await logAction(req.user.id, 'Create Album', `Created album: ${album.title}`, req);

    res.status(201).json({
      success: true,
      message: 'Album created successfully',
      data: album
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get all albums with filters
// @route   GET /api/gallery/albums
// @access  Public
exports.getAlbums = async (req, res) => {
  try {
    if (!isMongoConnected()) {
      let data = [...fallbackAlbums];
      const { search, category } = req.query;

      if (search) {
        data = data.filter(album =>
          album.title.toLowerCase().includes(search.toLowerCase()) ||
          album.description.toLowerCase().includes(search.toLowerCase())
        );
      }

      if (category) data = data.filter(album => album.category === category);

      return res.json({ success: true, count: data.length, total: data.length, page: 1, pages: 1, data });
    }

    const { 
      search, 
      category, 
      festivalId, 
      eventId,
      isFeatured,
      page = 1,
      limit = 10
    } = req.query;

    const query = {};

    // Search by title, description, or tags
    if (search) {
      query.$text = { $search: search };
    }

    // Filter by category
    if (category) {
      query.category = category;
    }

    // Filter by festival
    if (festivalId) {
      query.festivalId = festivalId;
    }

    // Filter by event
    if (eventId) {
      query.eventId = eventId;
    }

    // Filter featured albums
    if (isFeatured === 'true') {
      query.isFeatured = true;
    }

    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    const albums = await Album.find(query)
      .populate('festivalId', 'title slug')
      .populate('eventId', 'title')
      .populate('createdBy', 'name')
      .sort({ isFeatured: -1, createdAt: -1 })
      .skip(skip)
      .limit(limitNum);

    // Get item count for each album
    const albumsWithCount = await Promise.all(
      albums.map(async (album) => {
        const itemCount = await GalleryItem.countDocuments({ albumId: album._id });
        return {
          ...album.toObject(),
          itemCount
        };
      })
    );

    const total = await Album.countDocuments(query);

    res.json({
      success: true,
      count: albumsWithCount.length,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
      data: albumsWithCount
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get single album by ID
// @route   GET /api/gallery/albums/:id
// @access  Public
exports.getAlbumById = async (req, res) => {
  try {
    const album = await Album.findById(req.params.id)
      .populate('festivalId', 'title slug')
      .populate('eventId', 'title')
      .populate('createdBy', 'name');

    if (!album) {
      return res.status(404).json({ success: false, message: 'Album not found' });
    }

    // Get items in this album
    const items = await GalleryItem.find({ albumId: album._id })
      .populate('uploadedBy', 'name')
      .sort({ order: 1, createdAt: -1 });

    res.json({ 
      success: true, 
      data: {
        ...album.toObject(),
        items
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update album
// @route   PUT /api/gallery/albums/:id
// @access  Private (Admins)
exports.updateAlbum = async (req, res) => {
  try {
    let album = await Album.findById(req.params.id);

    if (!album) {
      return res.status(404).json({ success: false, message: 'Album not found' });
    }

    // Update album fields
    Object.keys(req.body).forEach(key => {
      album[key] = req.body[key];
    });

    await album.save();
    await logAction(req.user.id, 'Update Album', `Updated album: ${album.title}`, req);

    res.json({
      success: true,
      message: 'Album updated successfully',
      data: album
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete album
// @route   DELETE /api/gallery/albums/:id
// @access  Private (Super Admin, Media Admin)
exports.deleteAlbum = async (req, res) => {
  try {
    const album = await Album.findById(req.params.id);

    if (!album) {
      return res.status(404).json({ success: false, message: 'Album not found' });
    }

    // Delete all items in the album
    await GalleryItem.deleteMany({ albumId: album._id });
    
    await album.deleteOne();
    await logAction(req.user.id, 'Delete Album', `Deleted album: ${album.title}`, req);

    res.json({
      success: true,
      message: 'Album and its items deleted successfully'
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get featured gallery items
// @route   GET /api/gallery/featured
// @access  Public
exports.getFeaturedItems = async (req, res) => {
  try {
    const { limit = 10 } = req.query;

    const items = await GalleryItem.find({ 
      isFeatured: true, 
      status: 'Published' 
    })
      .populate('festivalId', 'title slug')
      .populate('albumId', 'title')
      .sort({ order: 1, createdAt: -1 })
      .limit(parseInt(limit));

    res.json({
      success: true,
      count: items.length,
      data: items
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
