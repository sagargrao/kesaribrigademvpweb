const { query, isMongoConnected } = require('../config/db');
const { fallbackGalleryItems } = require('../utils/mockStore');

const logAction = async (userId, action, details, req) => {
  try {
    const ipAddress = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';
    await query('INSERT INTO audit_logs (admin_id, action, entity_type, details, created_at) VALUES (?, ?, ?, ?, NOW())', [userId, action, 'gallery', `${details} | IP: ${ipAddress}`]);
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
    const result = await query(
      'INSERT INTO gallery (category_id, title, image_url, caption, is_active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, NOW(), NOW())',
      [req.body.categoryId || null, req.body.title || 'Untitled', req.body.url || '', req.body.description || '', req.body.status === 'Draft' ? 0 : 1]
    );

    const item = { id: result.insertId, title: req.body.title || 'Untitled', description: req.body.description || '', type: req.body.type || 'Image', url: req.body.url || '', thumbnailUrl: req.body.thumbnailUrl || req.body.url || '', category: req.body.category || 'General', status: req.body.status || 'Published', created_at: new Date().toISOString() };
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
      const { search, category, status, page = 1, limit = 20 } = req.query;

      if (search) {
        const term = search.toLowerCase();
        data = data.filter((item) =>
          item.title.toLowerCase().includes(term) ||
          item.description.toLowerCase().includes(term)
        );
      }

      if (category) {
        data = data.filter((item) => item.category === category);
      }

      if (status) {
        data = data.filter((item) => item.status === status);
      }

      data.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      const offset = (Number(page) - 1) * Number(limit);
      const pageItems = data.slice(offset, offset + Number(limit));

      return res.json({
        success: true,
        count: pageItems.length,
        total: data.length,
        page: Number(page),
        pages: Math.max(1, Math.ceil(data.length / Number(limit))),
        data: pageItems
      });
    }

    const { search, category, status, page = 1, limit = 20 } = req.query;
    let sql = 'SELECT * FROM gallery WHERE 1=1';
    const params = [];

    if (search) {
      sql += ' AND (title LIKE ? OR caption LIKE ?)';
      const term = `%${search}%`;
      params.push(term, term);
    }

    if (category) {
      sql += ' AND category_id = ?';
      params.push(category);
    }

    if (status) {
      sql += ' AND is_active = ?';
      params.push(status === 'Published' ? 1 : 0);
    } else if (!req.user || !['Super Admin', 'Festival Admin', 'Media Admin', 'Committee'].includes(req.user.role)) {
      sql += ' AND is_active = 1';
    }

    sql += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(Number(limit), (Number(page) - 1) * Number(limit));

    const items = await query(sql, params);
    const totalRows = await query('SELECT COUNT(*) AS total FROM gallery WHERE 1=1' + (status ? ' AND is_active = ?' : ''), status ? [status === 'Published' ? 1 : 0] : []);

    res.json({ success: true, count: items.length, total: totalRows[0].total, page: Number(page), pages: Math.ceil(totalRows[0].total / Number(limit)), data: items });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get single gallery item by ID
// @route   GET /api/gallery/items/:id
// @access  Public
exports.getGalleryItemById = async (req, res) => {
  try {
    const rows = await query('SELECT * FROM gallery WHERE id = ? LIMIT 1', [req.params.id]);
    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'Gallery item not found' });
    }

    const item = rows[0];
    if (!item.is_active && (!req.user || !['Super Admin', 'Festival Admin', 'Media Admin', 'Committee'].includes(req.user.role))) {
      return res.status(403).json({ success: false, message: 'Gallery item is not published' });
    }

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
    const rows = await query('SELECT * FROM gallery WHERE id = ? LIMIT 1', [req.params.id]);
    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'Gallery item not found' });
    }

    const mapping = [
      ['title', 'title'],
      ['description', 'caption'],
      ['url', 'image_url'],
      ['status', 'is_active'],
      ['categoryId', 'category_id'],
    ];

    const fields = [];
    const values = [];
    mapping.forEach(([inputKey, dbKey]) => {
      if (req.body[inputKey] !== undefined) {
        fields.push(`${dbKey} = ?`);
        values.push(req.body[inputKey] === 'Published' ? 1 : req.body[inputKey] === 'Draft' ? 0 : req.body[inputKey]);
      }
    });

    if (fields.length) {
      values.push(req.params.id);
      await query(`UPDATE gallery SET ${fields.join(', ')} WHERE id = ?`, values);
    }

    await logAction(req.user.id, 'Update Gallery Item', `Updated gallery item: ${rows[0].title}`, req);
    const updatedRows = await query('SELECT * FROM gallery WHERE id = ? LIMIT 1', [req.params.id]);
    res.json({ success: true, message: 'Gallery item updated successfully', data: updatedRows[0] });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete gallery item
// @route   DELETE /api/gallery/items/:id
// @access  Private (Super Admin, Media Admin)
exports.deleteGalleryItem = async (req, res) => {
  try {
    const rows = await query('SELECT title FROM gallery WHERE id = ? LIMIT 1', [req.params.id]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'Gallery item not found' });

    await query('DELETE FROM gallery WHERE id = ?', [req.params.id]);
    await logAction(req.user.id, 'Delete Gallery Item', `Deleted gallery item: ${rows[0].title}`, req);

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
    const rows = await query('SELECT * FROM gallery WHERE id = ? LIMIT 1', [req.params.id]);
    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'Gallery item not found' });
    }

    res.json({ success: true, message: 'Liked successfully', likes: 1 });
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
    const result = await query('INSERT INTO gallery_categories (name, slug, created_at) VALUES (?, ?, NOW())', [req.body.title || 'Untitled', req.body.slug || 'untitled']);
    const album = { id: result.insertId, title: req.body.title || 'Untitled', slug: req.body.slug || 'untitled' };
    await logAction(req.user.id, 'Create Album', `Created album: ${album.title}`, req);

    res.status(201).json({ success: true, message: 'Album created successfully', data: album });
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
