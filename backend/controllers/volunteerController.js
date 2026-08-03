const { query } = require('../config/db');

const logAction = async (userId, action, details, req) => {
  try {
    const ipAddress = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';
    await query('INSERT INTO audit_logs (admin_id, action, entity_type, details, created_at) VALUES (?, ?, ?, ?, NOW())', [userId, action, 'volunteer', `${details} | IP: ${ipAddress}`]);
  } catch (err) {
    console.error(err);
  }
};

// @desc    Register as a volunteer for a festival
// @route   POST /api/volunteers/register
// @access  Private (Approved Members)
exports.registerVolunteer = async (req, res) => {
  try {
    const { festivalId, category } = req.body;
    const festivalRows = await query('SELECT title FROM festivals WHERE id = ? LIMIT 1', [festivalId]);
    if (!festivalRows.length) {
      return res.status(404).json({ success: false, message: 'Festival not found' });
    }

    const existingRows = await query('SELECT id FROM volunteers WHERE user_id = ? AND festival_id = ? LIMIT 1', [req.user.id, festivalId]);
    if (existingRows.length) {
      return res.status(400).json({ success: false, message: 'You have already applied to volunteer for this festival' });
    }

    const result = await query(
      'INSERT INTO volunteers (user_id, festival_id, name, phone, email, skills, message, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())',
      [req.user.id, festivalId, req.user.name || '', req.user.phone || '', req.user.email || '', '', '', 'Pending']
    );

    await logAction(req.user.id, 'Volunteer Register', `Applied as volunteer for festival ${festivalRows[0].title} in category ${category}`, req);
    res.status(201).json({ success: true, message: 'Volunteer registration submitted successfully', data: { id: result.insertId, festivalId, status: 'Pending' } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get volunteer status / dashboard for logged-in user
// @route   GET /api/volunteers/my-registrations
// @access  Private
exports.getMyRegistrations = async (req, res) => {
  try {
    const registrations = await query('SELECT * FROM volunteers WHERE user_id = ? ORDER BY created_at DESC', [req.user.id]);
    res.json({ success: true, data: registrations });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get all volunteer registrations for a festival
// @route   GET /api/volunteers/festival/:festivalId
// @access  Private (Admins / Volunteer Coordinators)
exports.getFestivalVolunteers = async (req, res) => {
  try {
    const volunteers = await query('SELECT * FROM volunteers WHERE festival_id = ? ORDER BY created_at DESC', [req.params.festivalId]);
    res.json({ success: true, count: volunteers.length, data: volunteers });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update volunteer details (Approve/Reject, assign work, check-in, issue certs)
// @route   PUT /api/volunteers/:id
// @access  Private (Admins / Volunteer Coordinators)
exports.updateVolunteer = async (req, res) => {
  try {
    const { status, assignedWork, reportingTime, markAttendance, certificateIssued } = req.body;
    const rows = await query('SELECT * FROM volunteers WHERE id = ? LIMIT 1', [req.params.id]);

    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'Volunteer entry not found' });
    }

    const volunteer = rows[0];
    const fields = [];
    const values = [];

    if (status) {
      fields.push('status = ?');
      values.push(status);
    }

    if (assignedWork !== undefined) {
      fields.push('skills = ?');
      values.push(assignedWork);
    }

    if (reportingTime !== undefined) {
      fields.push('message = ?');
      values.push(reportingTime);
    }

    if (fields.length) {
      values.push(req.params.id);
      await query(`UPDATE volunteers SET ${fields.join(', ')} WHERE id = ?`, values);
    }

    await logAction(req.user.id, 'Update Volunteer', `Modified volunteer record ${volunteer.id}`, req);
    res.json({ success: true, message: 'Volunteer updated successfully', data: { ...volunteer, status: status || volunteer.status } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};