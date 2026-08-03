const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const QRCode = require('qrcode');
const { query, isMongoConnected } = require('../config/db');
const {
  registerMockUser,
  authenticateMockUser,
  getMockProfile,
  fallbackUsers,
  getNextMemberId,
} = require('../utils/mockStore');

const generateToken = (id, type = 'user') => {
  return jwt.sign({ id, type }, process.env.JWT_SECRET || 'supersecretkey_kesari_brigade_mvp_2026', {
    expiresIn: '30d',
  });
};

const generateMemberId = async () => {
  const rows = await query(
    "SELECT member_id FROM users WHERE member_id IS NOT NULL AND member_id LIKE 'KBMVP-%' ORDER BY CAST(SUBSTRING(member_id, 8) AS UNSIGNED) DESC LIMIT 1"
  );

  if (!rows.length || !rows[0].member_id) {
    return 'KBMVP-000001';
  }

  const lastNum = parseInt(rows[0].member_id.replace('KBMVP-', ''), 10);
  const nextNum = lastNum + 1;
  return `KBMVP-${nextNum.toString().padStart(6, '0')}`;
};

const normalizeUser = (row) => ({
  id: row.id,
  _id: row.id,
  name: row.name,
  phone: row.phone,
  email: row.email,
  role: row.role,
  status: row.status,
  memberId: row.member_id || row.memberId,
  photo: row.photo,
  qrCodeUrl: row.qr_code_url || row.qrCodeUrl,
  createdAt: row.created_at || row.createdAt,
  updatedAt: row.updated_at || row.updatedAt,
});

const logAction = async (userId, action, details, req) => {
  try {
    const ipAddress = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';
    await query(
      'INSERT INTO audit_logs (admin_id, action, entity_type, details, created_at) VALUES (?, ?, ?, ?, NOW())',
      [userId, action, 'user', `${details} | IP: ${ipAddress}`]
    );
  } catch (err) {
    console.error('Failed to write audit log:', err);
  }
};

exports.register = async (req, res) => {
  try {
    const { name, phone, password } = req.body;
    const normalizedPhone = (phone || '').trim();

    if (!name || !normalizedPhone) {
      return res.status(400).json({ success: false, message: 'Name and phone are required' });
    }

    if (!isMongoConnected()) {
      const existing = fallbackUsers.find((entry) => entry.phone === normalizedPhone);
      if (existing) {
        return res.status(400).json({ success: false, message: 'A member with this phone number already exists' });
      }

      const isFirstUser = fallbackUsers.length === 0;
      const defaultRole = isFirstUser ? 'Super Admin' : 'Member';
      const defaultStatus = 'Approved';
      const memberId = isFirstUser ? getNextMemberId() : `KBMVP-${String(fallbackUsers.length + 1).padStart(6, '0')}`;
      const qrCodeUrl = '';
      const newUser = registerMockUser({ name, phone: normalizedPhone, password: password || normalizedPhone, photo: '', role: defaultRole, status: defaultStatus, memberId, qrCodeUrl });
      newUser.role = defaultRole;
      newUser.status = defaultStatus;
      newUser.memberId = memberId;
      newUser.qrCodeUrl = qrCodeUrl;

      return res.status(201).json({
        success: true,
        message: isFirstUser
          ? 'Registered as Super Admin. You can login immediately.'
          : 'Registration submitted successfully. Your member ID has been generated instantly.',
        data: {
          id: newUser.id,
          name: newUser.name,
          phone: newUser.phone,
          role: newUser.role,
          status: newUser.status,
          memberId: newUser.memberId,
          qrCodeUrl: newUser.qrCodeUrl,
        },
      });
    }

    const existingRows = await query('SELECT id FROM users WHERE phone = ? LIMIT 1', [normalizedPhone]);
    if (existingRows.length) {
      return res.status(400).json({ success: false, message: 'A member with this phone number already exists' });
    }

    const userCountRows = await query('SELECT COUNT(*) AS count FROM users');
    const isFirstUser = Number(userCountRows[0].count) === 0;
    const defaultRole = isFirstUser ? 'Super Admin' : 'Member';
    const defaultStatus = 'Approved';
    const passwordHash = await bcrypt.hash(password || normalizedPhone, 10);
    const memberId = await generateMemberId();
    const qrData = JSON.stringify({ memberId, name, phone: normalizedPhone });
    const qrCodeUrl = await QRCode.toDataURL(qrData);

    const insertResult = await query(
      'INSERT INTO users (name, phone, password, role, status, member_id, qr_code_url, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), NOW())',
      [name, normalizedPhone, passwordHash, defaultRole, defaultStatus, memberId, qrCodeUrl]
    );

    const newId = insertResult.insertId;
    await logAction(newId, 'Register', `New member registered: ${name} (${normalizedPhone})`, req);

    res.status(201).json({
      success: true,
      message: isFirstUser
        ? 'Registered as Super Admin. You can login immediately.'
        : 'Registration submitted successfully. Your member ID has been generated instantly.',
      data: {
        id: newId,
        name,
        phone: normalizedPhone,
        role: defaultRole,
        status: defaultStatus,
        memberId,
        qrCodeUrl,
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.login = async (req, res) => {
  try {
    const { phone, password } = req.body;
    const normalizedPhone = (phone || '').trim();

    if (!isMongoConnected()) {
      const user = authenticateMockUser(normalizedPhone, password || normalizedPhone);
      if (user && user.blocked) {
        return res.status(403).json({
          success: false,
          message: `Your account is ${user.status}. Please contact the administrator.`,
        });
      }
      if (user) {
        return res.json({
          success: true,
          token: generateToken(user.id || user._id, 'user'),
          user: normalizeUser(user),
        });
      }

      const admin = fallbackUsers.find((entry) => entry.phone === normalizedPhone && entry.role === 'Super Admin');
      if (admin) {
        return res.json({
          success: true,
          token: generateToken(admin.id || admin._id, 'admin'),
          user: {
            id: admin.id,
            _id: admin.id,
            name: admin.name,
            phone: admin.phone,
            email: admin.email || '',
            role: 'Super Admin',
            status: admin.status,
          },
        });
      }

      return res.status(401).json({ success: false, message: 'Invalid phone or password' });
    }

    const userRows = await query('SELECT * FROM users WHERE phone = ? LIMIT 1', [normalizedPhone]);
    if (userRows.length) {
      const user = userRows[0];
      const isMatch = await bcrypt.compare(password || normalizedPhone, user.password);
      if (!isMatch) {
        return res.status(401).json({ success: false, message: 'Invalid phone or password' });
      }

      if (user.status !== 'Approved') {
        return res.status(403).json({
          success: false,
          message: `Your account is ${user.status}. Please contact the administrator.`,
        });
      }

      await logAction(user.id, 'Login', 'User successfully logged in', req);
      return res.json({
        success: true,
        token: generateToken(user.id, 'user'),
        user: normalizeUser(user),
      });
    }

    const adminRows = await query('SELECT * FROM admins WHERE phone = ? LIMIT 1', [normalizedPhone]);
    if (!adminRows.length) {
      return res.status(401).json({ success: false, message: 'Invalid phone or password' });
    }

    const admin = adminRows[0];
    const isMatch = await bcrypt.compare(password || normalizedPhone, admin.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid phone or password' });
    }

    if (!admin.is_active) {
      return res.status(403).json({ success: false, message: 'Your account is inactive. Please contact the administrator.' });
    }

    await logAction(admin.id, 'Login', 'Admin successfully logged in', req);
    return res.json({
      success: true,
      token: generateToken(admin.id, 'admin'),
      user: {
        id: admin.id,
        _id: admin.id,
        name: admin.name,
        phone: admin.phone,
        email: admin.email,
        role: admin.role === 'admin' ? 'Super Admin' : admin.role,
        status: admin.is_active ? 'Approved' : 'Pending',
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getProfile = async (req, res) => {
  try {
    if (!isMongoConnected()) {
      const fallbackUser = getMockProfile(req.user.id || req.user._id);
      if (!fallbackUser) {
        return res.status(404).json({ success: false, message: 'User not found' });
      }
      return res.json({ success: true, data: normalizeUser(fallbackUser) });
    }

    if (req.user?.type === 'admin') {
      const rows = await query('SELECT * FROM admins WHERE id = ? LIMIT 1', [req.user.id]);
      if (!rows.length) {
        return res.status(404).json({ success: false, message: 'Admin not found' });
      }
      return res.json({ success: true, data: { id: rows[0].id, _id: rows[0].id, name: rows[0].name, phone: rows[0].phone, email: rows[0].email, role: rows[0].role === 'admin' ? 'Super Admin' : rows[0].role, status: rows[0].is_active ? 'Approved' : 'Pending' } });
    }

    const rows = await query('SELECT * FROM users WHERE id = ? LIMIT 1', [req.user.id]);
    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    return res.json({ success: true, data: normalizeUser(rows[0]) });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateProfile = async (req, res) => {
  try {
    if (req.user?.type === 'admin') {
      const fields = [];
      const values = [];

      if (req.body.name !== undefined) {
        fields.push('name = ?');
        values.push(req.body.name);
      }
      if (req.body.email !== undefined) {
        fields.push('email = ?');
        values.push(req.body.email);
      }
      if (req.body.phone !== undefined) {
        fields.push('phone = ?');
        values.push(req.body.phone);
      }
      if (req.body.password) {
        fields.push('password = ?');
        values.push(await bcrypt.hash(req.body.password, 10));
      }

      if (fields.length) {
        values.push(req.user.id);
        await query(`UPDATE admins SET ${fields.join(', ')} WHERE id = ?`, values);
      }

      return res.json({
        success: true,
        message: 'Profile updated successfully',
        user: {
          id: req.user.id,
          name: req.body.name || req.user.name,
          phone: req.body.phone || req.user.phone,
          role: req.user.role,
        },
      });
    }

    const fields = [];
    const values = [];
    const safeFields = ['name', 'email', 'address', 'occupation', 'emergencyContact', 'interests', 'skills', 'photo'];

    safeFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        fields.push(`${field} = ?`);
        values.push(req.body[field]);
      }
    });

    if (req.body.password) {
      fields.push('password = ?');
      values.push(await bcrypt.hash(req.body.password, 10));
    }

    if (fields.length) {
      values.push(req.user.id);
      await query(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, values);
    }

    await logAction(req.user.id, 'Update Profile', 'User updated profile details', req);

    res.json({
      success: true,
      message: 'Profile updated successfully',
      user: {
        id: req.user.id,
        name: req.body.name || req.user.name,
        phone: req.user.phone,
        role: req.user.role,
        memberId: req.user.memberId,
        photo: req.user.photo,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getMembers = async (req, res) => {
  try {
    if (!isMongoConnected()) {
      const { search, role, status } = req.query;
      const filtered = fallbackUsers.filter((entry) => {
        if (search) {
          const haystack = `${entry.name || ''} ${entry.phone || ''} ${entry.memberId || ''}`.toLowerCase();
          if (!haystack.includes(String(search).toLowerCase())) return false;
        }
        if (role && entry.role !== role) return false;
        if (status && entry.status !== status) return false;
        return true;
      });
      return res.json({ success: true, count: filtered.length, data: filtered.map(normalizeUser) });
    }

    const { search, role, status } = req.query;
    let sql = 'SELECT id, name, phone, role, status, member_id AS memberId, photo, qr_code_url AS qrCodeUrl, created_at AS createdAt FROM users WHERE 1=1';
    const params = [];

    if (search) {
      sql += ' AND (name LIKE ? OR phone LIKE ? OR member_id LIKE ?)';
      const term = `%${search}%`;
      params.push(term, term, term);
    }

    if (role) {
      sql += ' AND role = ?';
      params.push(role);
    }

    if (status) {
      sql += ' AND status = ?';
      params.push(status);
    }

    sql += ' ORDER BY created_at DESC';
    const rows = await query(sql, params);
    res.json({ success: true, count: rows.length, data: rows });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateMemberStatus = async (req, res) => {
  try {
    if (!isMongoConnected()) {
      const user = fallbackUsers.find((entry) => String(entry.id) === String(req.params.id) || String(entry._id) === String(req.params.id));
      if (!user) {
        return res.status(404).json({ success: false, message: 'User not found' });
      }

      const { status, role } = req.body;
      if (status) user.status = status;
      if (role) user.role = role;
      if (status === 'Approved' && !user.memberId) {
        user.memberId = getNextMemberId();
      }

      return res.json({
        success: true,
        message: `Member status updated to ${status || user.status}`,
        data: {
          id: req.params.id,
          name: user.name,
          role: user.role,
          status: user.status,
          memberId: user.memberId,
          qrCodeUrl: user.qrCodeUrl,
        },
      });
    }

    const { status, role } = req.body;
    const rows = await query('SELECT * FROM users WHERE id = ? LIMIT 1', [req.params.id]);

    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const user = rows[0];
    let memberId = user.member_id;
    let qrCodeUrl = user.qr_code_url;

    if (status) {
      if (status === 'Approved' && !memberId) {
        memberId = await generateMemberId();
        qrCodeUrl = await QRCode.toDataURL(JSON.stringify({ memberId, name: user.name, phone: user.phone }));
      }
    }

    await query(
      'UPDATE users SET status = ?, role = ?, member_id = ?, qr_code_url = ? WHERE id = ?',
      [status || user.status, role || user.role, memberId, qrCodeUrl, req.params.id]
    );

    await logAction(req.user.id, 'Update Member Status', `Admin updated member ${user.phone} - status: ${status}, role: ${role}`, req);

    res.json({
      success: true,
      message: `Member status updated to ${status || user.status}`,
      data: {
        id: req.params.id,
        name: user.name,
        role: role || user.role,
        status: status || user.status,
        memberId,
        qrCodeUrl,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
