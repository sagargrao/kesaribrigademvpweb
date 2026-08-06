const { query, isMongoConnected } = require('../config/db');
const { clearCache } = require('../middleware/cache');
const {
  fallbackFestivals,
  fallbackDonations,
  getMockFestivalBySlug,
  getMockVolunteerRegistrations
} = require('../utils/mockStore');

const logAction = async (userId, action, details, req) => {
  try {
    const ipAddress = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';
    await query('INSERT INTO audit_logs (admin_id, action, entity_type, details, created_at) VALUES (?, ?, ?, ?, NOW())', [userId, action, 'festival', `${details} | IP: ${ipAddress}`]);
  } catch (err) {
    console.error(err);
  }
};

const slugify = (text) => {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w\-]+/g, '')
    .replace(/\-\-+/g, '-');
};

const parseJsonField = (value) => {
  if (!value) return [];
  try {
    const parsed = typeof value === 'string' ? JSON.parse(value) : value;
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const normalizeFestival = (row) => ({
  _id: row.id,
  id: row.id,
  title: row.title,
  slug: row.slug,
  bannerUrl: row.image_url || '/assets/image.png',
  history: row.short_description || '',
  importance: row.description || '',
  startDate: row.start_date,
  endDate: row.end_date,
  targetDonation: Number(row.target_donation || 0),
  isActive: Boolean(row.is_active),
  isFeatured: Boolean(row.is_featured),
  schedule: parseJsonField(row.schedule_json),
  sponsors: parseJsonField(row.sponsors_json),
  liveUpdates: parseJsonField(row.live_updates_json),
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

// @desc    Get all festivals
// @route   GET /api/festivals
// @access  Public
exports.getFestivals = async (req, res) => {
  try {
    if (!isMongoConnected()) {
      return res.json({
        success: true,
        count: fallbackFestivals.length,
        data: fallbackFestivals
      });
    }

    const festivals = await query('SELECT * FROM festivals ORDER BY start_date ASC, created_at DESC');
    const normalized = festivals.map(normalizeFestival);
    res.json({ success: true, count: normalized.length, data: normalized });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get single festival details by slug
// @route   GET /api/festivals/:slug
// @access  Public
exports.getFestivalBySlug = async (req, res) => {
  try {
    if (!isMongoConnected()) {
      const festival = getMockFestivalBySlug(req.params.slug);
      if (!festival) {
        return res.status(404).json({ success: false, message: 'Festival not found' });
      }

      const approvedDonations = fallbackDonations.filter((donation) => donation.status === 'Approved');
      const totalCollected = approvedDonations.reduce((sum, donation) => sum + Number(donation.amount || 0), 0);
      const volunteers = getMockVolunteerRegistrations(festival._id || festival.id || req.params.slug);

      return res.json({
        success: true,
        data: festival,
        volunteers,
        donations: approvedDonations,
        analytics: {
          target: Number(festival.targetDonation || 0),
          collected: totalCollected,
          progressPercent: Number(festival.targetDonation || 0) > 0 ? Math.min(100, Math.round((totalCollected / Number(festival.targetDonation || 0)) * 100)) : 0,
        },
      });
    }

    const festivalRows = await query('SELECT * FROM festivals WHERE slug = ? LIMIT 1', [req.params.slug]);
    if (!festivalRows.length) {
      return res.status(404).json({ success: false, message: 'Festival not found' });
    }

    const festival = normalizeFestival(festivalRows[0]);
    const volunteers = await query('SELECT * FROM volunteers WHERE festival_id = ? AND status = ? ORDER BY created_at DESC', [festival.id, 'Approved']);
    const donations = await query('SELECT donor_name AS donorName, amount, payment_mode AS paymentMode, created_at AS date, remarks FROM donations WHERE festival_id = ? AND status = ? ORDER BY created_at DESC', [festival.id, 'Approved']);

    const totalCollected = donations.reduce((sum, d) => sum + Number(d.amount || 0), 0);

    res.json({
      success: true,
      data: festival,
      volunteers,
      donations,
      analytics: {
        target: Number(festival.targetDonation || 0),
        collected: totalCollected,
        progressPercent: Number(festival.targetDonation || 0) > 0 ? Math.min(100, Math.round((totalCollected / Number(festival.targetDonation || 0)) * 100)) : 0,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Create a festival
// @route   POST /api/festivals
// @access  Private (Admins)
exports.createFestival = async (req, res) => {
  try {
    const { title, bannerUrl, history, importance, startDate, endDate, targetDonation } = req.body;
    const slug = slugify(title);

    const existing = await query('SELECT id FROM festivals WHERE slug = ? LIMIT 1', [slug]);
    if (existing.length) {
      return res.status(400).json({ success: false, message: 'A festival with a similar title already exists' });
    }

    const result = await query(
      'INSERT INTO festivals (title, slug, image_url, short_description, description, start_date, end_date, target_donation, schedule_json, sponsors_json, live_updates_json, is_active, is_featured, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, NOW(), NOW())',
      [title, slug, bannerUrl || '/assets/image.png', history || '', importance || '', startDate || null, endDate || null, Number(targetDonation || 0), JSON.stringify([]), JSON.stringify([]), JSON.stringify([])]
    );

    const festival = normalizeFestival({ id: result.insertId, title, slug, image_url: bannerUrl || '/assets/image.png', short_description: history || '', description: importance || '', start_date: startDate || null, end_date: endDate || null, target_donation: Number(targetDonation || 0), is_active: 1, is_featured: 0, schedule_json: '[]', sponsors_json: '[]', live_updates_json: '[]' });
    await logAction(req.user.id, 'Create Festival', `Created festival ${title}`, req);
    clearCache('festivals');

    res.status(201).json({ success: true, data: festival });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update a festival
// @route   PUT /api/festivals/:id
// @access  Private (Admins)
exports.updateFestival = async (req, res) => {
  try {
    const rows = await query('SELECT * FROM festivals WHERE id = ? LIMIT 1', [req.params.id]);
    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'Festival not found' });
    }

    const festival = rows[0];
    const updateableFields = [
      ['title', 'title'],
      ['bannerUrl', 'image_url'],
      ['history', 'short_description'],
      ['importance', 'description'],
      ['startDate', 'start_date'],
      ['endDate', 'end_date'],
      ['targetDonation', 'target_donation'],
    ];

    const fields = [];
    const values = [];

    updateableFields.forEach(([inputKey, dbKey]) => {
      if (req.body[inputKey] !== undefined) {
        fields.push(`${dbKey} = ?`);
        values.push(req.body[inputKey]);
      }
    });

    if (req.body.title) {
      fields.push('slug = ?');
      values.push(slugify(req.body.title));
    }

    if (fields.length) {
      values.push(req.params.id);
      await query(`UPDATE festivals SET ${fields.join(', ')} WHERE id = ?`, values);
    }

    await logAction(req.user.id, 'Update Festival', `Updated festival ${festival.title}`, req);
    clearCache('festivals');

    const updatedRows = await query('SELECT * FROM festivals WHERE id = ? LIMIT 1', [req.params.id]);
    res.json({ success: true, data: updatedRows[0] });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete festival
// @route   DELETE /api/festivals/:id
// @access  Private (Admins)
exports.deleteFestival = async (req, res) => {
  try {
    const rows = await query('SELECT title FROM festivals WHERE id = ? LIMIT 1', [req.params.id]);
    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'Festival not found' });
    }

    await query('DELETE FROM festivals WHERE id = ?', [req.params.id]);
    await logAction(req.user.id, 'Delete Festival', `Deleted festival ${rows[0].title}`, req);
    clearCache('festivals');

    res.json({ success: true, message: 'Festival removed successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Post a live update for a festival
// @route   POST /api/festivals/:id/updates
// @access  Private (Admins)
exports.addLiveUpdate = async (req, res) => {
  try {
    const { content, isPinned } = req.body;
    const festivalRows = await query('SELECT id, schedule_json, sponsors_json, live_updates_json FROM festivals WHERE id = ? LIMIT 1', [req.params.id]);
    if (!festivalRows.length) {
      return res.status(404).json({ success: false, message: 'Festival not found' });
    }

    const current = festivalRows[0];
    const liveUpdates = parseJsonField(current.live_updates_json);
    liveUpdates.unshift({ content, isPinned: !!isPinned, time: new Date().toISOString() });

    await query('UPDATE festivals SET live_updates_json = ? WHERE id = ?', [JSON.stringify(liveUpdates), req.params.id]);
    await logAction(req.user.id, 'Add Festival Live Update', `Added live update to festival ${req.params.id}`, req);

    res.json({ success: true, data: liveUpdates });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Add a schedule item
// @route   POST /api/festivals/:id/schedule
// @access  Private (Admins)
exports.addScheduleItem = async (req, res) => {
  try {
    const { time, title, description, location } = req.body;
    const festivalRows = await query('SELECT id, schedule_json FROM festivals WHERE id = ? LIMIT 1', [req.params.id]);
    if (!festivalRows.length) {
      return res.status(404).json({ success: false, message: 'Festival not found' });
    }

    const current = festivalRows[0];
    const schedule = parseJsonField(current.schedule_json);
    schedule.push({ time, title, description, location });

    await query('UPDATE festivals SET schedule_json = ? WHERE id = ?', [JSON.stringify(schedule), req.params.id]);
    await logAction(req.user.id, 'Add Festival Schedule', `Added schedule item to festival ${req.params.id}`, req);

    res.json({ success: true, data: schedule });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Add a sponsor to festival
// @route   POST /api/festivals/:id/sponsors
// @access  Private (Admins)
exports.addSponsor = async (req, res) => {
  try {
    const { name, logoUrl } = req.body;
    const festivalRows = await query('SELECT id, sponsors_json FROM festivals WHERE id = ? LIMIT 1', [req.params.id]);
    if (!festivalRows.length) {
      return res.status(404).json({ success: false, message: 'Festival not found' });
    }

    const current = festivalRows[0];
    const sponsors = parseJsonField(current.sponsors_json);
    sponsors.push({ name, logoUrl });

    await query('UPDATE festivals SET sponsors_json = ? WHERE id = ?', [JSON.stringify(sponsors), req.params.id]);
    await logAction(req.user.id, 'Add Festival Sponsor', `Added sponsor to festival ${req.params.id}`, req);

    res.json({ success: true, data: sponsors });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};