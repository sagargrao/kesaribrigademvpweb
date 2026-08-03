const jwt = require('jsonwebtoken');
const { query, isMongoConnected } = require('../config/db');
const { getMockProfile, fallbackUsers } = require('../utils/mockStore');

const protect = async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      token = req.headers.authorization.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'supersecretkey_kesari_brigade_mvp_2026');

      if (!isMongoConnected()) {
        const fallbackUser = getMockProfile(decoded.id);
        if (!fallbackUser) {
          return res.status(401).json({ success: false, message: 'Not authorized, user not found' });
        }

        req.user = {
          ...fallbackUser,
          id: fallbackUser.id || fallbackUser._id,
          _id: fallbackUser._id || fallbackUser.id,
          type: decoded.type === 'admin' ? 'admin' : 'user',
          role: decoded.type === 'admin' ? 'Super Admin' : fallbackUser.role,
        };
        return next();
      }

      if (decoded.type === 'admin') {
        const rows = await query('SELECT id, name, phone, email, role FROM admins WHERE id = ? LIMIT 1', [decoded.id]);
        if (!rows.length) {
          return res.status(401).json({ success: false, message: 'Not authorized, user not found' });
        }

        req.user = { ...rows[0], id: rows[0].id, _id: rows[0].id, type: 'admin', role: rows[0].role === 'admin' ? 'Super Admin' : rows[0].role };
        return next();
      }

      const rows = await query('SELECT id, name, phone, role, status, member_id AS memberId, photo, qr_code_url AS qrCodeUrl FROM users WHERE id = ? LIMIT 1', [decoded.id]);
      if (!rows.length) {
        return res.status(401).json({ success: false, message: 'Not authorized, user not found' });
      }

      req.user = { ...rows[0], id: rows[0].id, _id: rows[0].id, type: 'user' };
      next();
    } catch (error) {
      console.error(error);
      return res.status(401).json({ success: false, message: 'Not authorized, token failed' });
    }
  }

  if (!token) {
    return res.status(401).json({ success: false, message: 'Not authorized, no token provided' });
  }
};

const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Not authorized, user data missing' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Role ${req.user.role} is not authorized to access this route`,
      });
    }
    next();
  };
};

module.exports = { protect, authorize };
