const { query, isMongoConnected } = require('../config/db');
const { fallbackNews } = require('../utils/mockStore');

const logAction = async (userId, action, details, req) => {
  try {
    const ipAddress = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';
    await query('INSERT INTO audit_logs (admin_id, action, entity_type, details, created_at) VALUES (?, ?, ?, ?, NOW())', [userId, action, 'news', `${details} | IP: ${ipAddress}`]);
  } catch (err) {
    console.error(err);
  }
};

// @desc    Get all news (with category filter and pinned items first)
// @route   GET /api/news
// @access  Public
exports.getNews = async (req, res) => {
  try {
    if (!isMongoConnected()) {
      let data = [...fallbackNews];
      const { category, search, limit } = req.query;

      if (category) {
        data = data.filter((item) => item.category === category);
      }

      if (search) {
        const term = search.toLowerCase();
        data = data.filter((item) =>
          item.title.toLowerCase().includes(term) ||
          item.content.toLowerCase().includes(term)
        );
      }

      data.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

      if (limit) {
        data = data.slice(0, Number(limit));
      }

      return res.json({ success: true, count: data.length, data });
    }

    const { category, search } = req.query;
    let sql = 'SELECT * FROM news WHERE 1=1';
    const params = [];

    if (category) {
      sql += ' AND category_id = ?';
      params.push(category);
    }

    if (search) {
      sql += ' AND (title LIKE ? OR content LIKE ?)';
      const term = `%${search}%`;
      params.push(term, term);
    }

    sql += ' ORDER BY is_published DESC, published_at DESC';
    const rows = await query(sql, params);
    res.json({ success: true, count: rows.length, data: rows });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Create news item
// @route   POST /api/news
// @access  Private (Admins / Media Admin)
exports.createNews = async (req, res) => {
  try {
    const { title, content, category, isPinned, imageUrl } = req.body;
    const result = await query(
      'INSERT INTO news (category_id, title, content, image_url, author_name, is_published, published_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, NOW(), NOW(), NOW())',
      [category || null, title, content, imageUrl || null, req.user?.name || 'Admin', isPinned ? 1 : 1]
    );

    const news = { id: result.insertId, title, content, category_id: category || null, image_url: imageUrl || null, author_name: req.user?.name || 'Admin', is_published: 1, published_at: new Date().toISOString() };
    await logAction(req.user?.id || 0, 'Create News', `Created news title: ${title}`, req);

    res.status(201).json({ success: true, data: news });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update news item
// @route   PUT /api/news/:id
// @access  Private (Admins / Media Admin)
exports.updateNews = async (req, res) => {
  try {
    const rows = await query('SELECT * FROM news WHERE id = ? LIMIT 1', [req.params.id]);
    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'News item not found' });
    }

    const fields = [];
    const values = [];
    const mapping = [
      ['title', 'title'],
      ['content', 'content'],
      ['category', 'category_id'],
      ['isPinned', 'is_published'],
      ['imageUrl', 'image_url'],
    ];

    mapping.forEach(([inputKey, dbKey]) => {
      if (req.body[inputKey] !== undefined) {
        fields.push(`${dbKey} = ?`);
        values.push(req.body[inputKey]);
      }
    });

    if (fields.length) {
      values.push(req.params.id);
      await query(`UPDATE news SET ${fields.join(', ')} WHERE id = ?`, values);
    }

    await logAction(req.user?.id || 0, 'Update News', `Updated news title: ${rows[0].title}`, req);
    const updatedRows = await query('SELECT * FROM news WHERE id = ? LIMIT 1', [req.params.id]);
    res.json({ success: true, data: updatedRows[0] });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete news item
// @route   DELETE /api/news/:id
// @access  Private (Admins / Media Admin)
exports.deleteNews = async (req, res) => {
  try {
    const rows = await query('SELECT title FROM news WHERE id = ? LIMIT 1', [req.params.id]);
    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'News item not found' });
    }

    await query('DELETE FROM news WHERE id = ?', [req.params.id]);
    await logAction(req.user?.id || 0, 'Delete News', `Deleted news title: ${rows[0].title}`, req);

    res.json({ success: true, message: 'News item removed successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};