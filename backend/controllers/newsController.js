const News = require('../models/News');
const AuditLog = require('../models/AuditLog');
const { isMongoConnected, fallbackNews } = require('../utils/mockStore');

const logAction = async (userId, action, details, req) => {
  try {
    const ipAddress = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';
    await AuditLog.create({ userId, action, details, ipAddress });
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
      const { category, search } = req.query;
      let data = [...fallbackNews];

      if (category) {
        data = data.filter(item => item.category === category);
      }

      if (search) {
        data = data.filter(item =>
          item.title.toLowerCase().includes(search.toLowerCase()) ||
          item.content.toLowerCase().includes(search.toLowerCase())
        );
      }

      data.sort((a, b) => Number(b.isPinned) - Number(a.isPinned) || new Date(b.createdAt) - new Date(a.createdAt));
      return res.json({ success: true, count: data.length, data });
    }

    const { category, search } = req.query;
    const query = {};

    if (category) query.category = category;
    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { content: { $regex: search, $options: 'i' } }
      ];
    }

    // Sort by pinned first, then by date descending
    const news = await News.find(query)
      .populate('authorId', 'name role')
      .sort({ isPinned: -1, createdAt: -1 });

    res.json({ success: true, count: news.length, data: news });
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

    if (!isMongoConnected()) {
      const news = {
        _id: `news-${Date.now()}`,
        title,
        content,
        category,
        isPinned: isPinned || false,
        imageUrl,
        authorId: { name: req.user ? req.user.name : 'Admin', role: req.user ? req.user.role : 'Admin' },
        createdAt: new Date().toISOString()
      };
      fallbackNews.unshift(news);
      return res.status(201).json({ success: true, data: news });
    }

    const news = new News({
      title,
      content,
      category,
      isPinned: isPinned || false,
      imageUrl,
      authorId: req.user._id
    });

    await news.save();
    await logAction(req.user._id, 'Create News', `Created news title: ${news.title}`, req);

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
    if (!isMongoConnected()) {
      const news = fallbackNews.find(n => n._id === req.params.id);
      if (!news) {
        return res.status(404).json({ success: false, message: 'News item not found' });
      }
      const fields = ['title', 'content', 'category', 'isPinned', 'imageUrl'];
      fields.forEach(f => {
        if (req.body[f] !== undefined) news[f] = req.body[f];
      });
      return res.json({ success: true, data: news });
    }

    const news = await News.findById(req.params.id);
    if (!news) {
      return res.status(404).json({ success: false, message: 'News item not found' });
    }

    const fields = ['title', 'content', 'category', 'isPinned', 'imageUrl'];
    fields.forEach(f => {
      if (req.body[f] !== undefined) news[f] = req.body[f];
    });

    await news.save();
    await logAction(req.user._id, 'Update News', `Updated news title: ${news.title}`, req);

    res.json({ success: true, data: news });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete news item
// @route   DELETE /api/news/:id
// @access  Private (Admins / Media Admin)
exports.deleteNews = async (req, res) => {
  try {
    if (!isMongoConnected()) {
      const idx = fallbackNews.findIndex(n => n._id === req.params.id);
      if (idx === -1) {
        return res.status(404).json({ success: false, message: 'News item not found' });
      }
      fallbackNews.splice(idx, 1);
      return res.json({ success: true, message: 'News item removed successfully' });
    }

    const news = await News.findById(req.params.id);
    if (!news) {
      return res.status(404).json({ success: false, message: 'News item not found' });
    }

    await news.deleteOne();
    await logAction(req.user._id, 'Delete News', `Deleted news title: ${news.title}`, req);

    res.json({ success: true, message: 'News item removed successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
