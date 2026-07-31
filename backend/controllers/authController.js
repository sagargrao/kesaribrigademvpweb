const jwt = require('jsonwebtoken');
const QRCode = require('qrcode');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const { isMongoConnected, registerMockUser, authenticateMockUser, getMockProfile, updateMockProfile, getNextMemberId, fallbackUsers } = require('../utils/mockStore');

// Generate JWT Token
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET || 'supersecretkey_kesari_brigade_mvp_2026', {
    expiresIn: '30d',
  });
};

// Generate next Member ID
const generateMemberId = async () => {
  const lastUser = await User.findOne({ memberId: { $regex: /^KBMVP-\d+$/ } })
    .sort({ memberId: -1 })
    .select('memberId');
  
  if (!lastUser || !lastUser.memberId) {
    return 'KBMVP-000001';
  }
  
  const lastNum = parseInt(lastUser.memberId.replace('KBMVP-', ''), 10);
  const nextNum = lastNum + 1;
  return `KBMVP-${nextNum.toString().padStart(6, '0')}`;
};

// Log action helper
const logAction = async (userId, action, details, req) => {
  try {
    const ipAddress = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';
    await AuditLog.create({ userId, action, details, ipAddress });
  } catch (err) {
    console.error('Failed to write audit log:', err);
  }
};

// @desc    Register a new member
// @route   POST /api/auth/register
// @access  Public
// Per spec: Only Full Name + Mobile Number required. Member ID auto-generated on approval.
exports.register = async (req, res) => {
  try {
    const { name, phone, password } = req.body;

    // Mock mode fallback
    if (!isMongoConnected()) {
      // Check for duplicate phone in mock store
      const exists = fallbackUsers.find(u => u.phone === phone);
      if (exists) {
        return res.status(400).json({ success: false, message: 'A member with this phone number already exists' });
      }

      const newUser = registerMockUser({ name, phone, password: password || phone });
      const isFirst = newUser.role === 'Super Admin';
      return res.status(201).json({
        success: true,
        message: isFirst ? 'Registered as Super Admin' : 'Registration submitted! Your Member ID will be assigned after admin approval.',
        data: { id: newUser._id, name: newUser.name, phone: newUser.phone, role: newUser.role, status: newUser.status, memberId: newUser.memberId }
      });
    }

    // Check for duplicate phone
    const userExists = await User.findOne({ phone });
    if (userExists) {
      return res.status(400).json({ success: false, message: 'A member with this phone number already exists' });
    }

    // First registered user becomes Super Admin and is auto-approved
    const isFirstUser = (await User.countDocuments({})) === 0;
    const defaultRole   = isFirstUser ? 'Super Admin' : 'Member';
    const defaultStatus = isFirstUser ? 'Approved' : 'Pending';

    const user = new User({
      name,
      phone,
      password: password || phone, // if no password provided, default = phone number
      role:   defaultRole,
      status: defaultStatus
    });

    if (defaultStatus === 'Approved') {
      user.memberId  = await generateMemberId();
      const qrData   = JSON.stringify({ memberId: user.memberId, name: user.name, phone: user.phone });
      user.qrCodeUrl = await QRCode.toDataURL(qrData);
    }

    await user.save();
    await logAction(user._id, 'Register', `New member registered: ${user.name} (${user.phone})`, req);

    res.status(201).json({
      success: true,
      message: isFirstUser
        ? 'Registered as Super Admin. You can login immediately.'
        : 'Registration submitted! Your Member ID will be assigned after admin approval.',
      data: { id: user._id, name: user.name, phone: user.phone, role: user.role, status: user.status, memberId: user.memberId }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Authenticate user / Login
// @route   POST /api/auth/login
// @access  Public
exports.login = async (req, res) => {
  try {
    const { phone, password } = req.body;

    if (!isMongoConnected()) {
      const user = authenticateMockUser(phone, password);
      if (!user) {
        return res.status(401).json({ success: false, message: 'Invalid phone or password' });
      }

      if (user.blocked) {
        return res.status(403).json({
          success: false,
          message: `Your account is ${user.user.status}. Please contact the administrator.`
        });
      }

      return res.json({
        success: true,
        token: generateToken(user._id),
        user: {
          id: user._id,
          name: user.name,
          phone: user.phone,
          role: user.role,
          status: user.status,
          memberId: user.memberId,
          photo: user.photo,
          qrCodeUrl: user.qrCodeUrl
        }
      });
    }

    const user = await User.findOne({ phone });
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid phone or password' });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid phone or password' });
    }

    if (user.status !== 'Approved') {
      return res.status(403).json({ 
        success: false, 
        message: `Your account is ${user.status}. Please contact the administrator.` 
      });
    }

    await logAction(user._id, 'Login', 'User successfully logged in', req);

    res.json({
      success: true,
      token: generateToken(user._id),
      user: {
        id: user._id,
        name: user.name,
        phone: user.phone,
        role: user.role,
        status: user.status,
        memberId: user.memberId,
        photo: user.photo,
        qrCodeUrl: user.qrCodeUrl
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get current user profile
// @route   GET /api/auth/profile
// @access  Private
exports.getProfile = async (req, res) => {
  try {
    if (!isMongoConnected()) {
      const user = getMockProfile(req.user.id || req.user._id);
      if (!user) {
        return res.status(404).json({ success: false, message: 'User not found' });
      }
      return res.json({ success: true, data: user });
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    res.json({ success: true, data: user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update user profile
// @route   PUT /api/auth/profile
// @access  Private
exports.updateProfile = async (req, res) => {
  try {
    if (!isMongoConnected()) {
      const user = updateMockProfile(req.user.id || req.user._id, {
        name: req.body.name,
        email: req.body.email,
        address: req.body.address,
        occupation: req.body.occupation,
        emergencyContact: req.body.emergencyContact,
        interests: req.body.interests,
        skills: req.body.skills,
        photo: req.body.photo,
        password: req.body.password
      });

      if (!user) {
        return res.status(404).json({ success: false, message: 'User not found' });
      }

      return res.json({
        success: true,
        message: 'Profile updated successfully',
        user: {
          id: user._id,
          name: user.name,
          phone: user.phone,
          role: user.role,
          memberId: user.memberId,
          photo: user.photo
        }
      });
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Keep fields update-safe
    const safeFields = ['name', 'email', 'address', 'occupation', 'emergencyContact', 'interests', 'skills', 'photo'];
    safeFields.forEach(field => {
      if (req.body[field] !== undefined) {
        user[field] = req.body[field];
      }
    });

    if (req.body.password) {
      user.password = req.body.password;
    }

    await user.save();
    await logAction(user._id, 'Update Profile', 'User updated profile details', req);

    res.json({
      success: true,
      message: 'Profile updated successfully',
      user: {
        id: user._id,
        name: user.name,
        phone: user.phone,
        role: user.role,
        memberId: user.memberId,
        photo: user.photo
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get all users / members (with search & filters)
// @route   GET /api/auth/members
// @access  Private (Admins)
exports.getMembers = async (req, res) => {
  try {
    // Mock fallback when MongoDB is not connected
    if (!isMongoConnected()) {
      const { search, role, status } = req.query;
      let data = [...fallbackUsers];
      if (search) {
        data = data.filter(u =>
          u.name?.toLowerCase().includes(search.toLowerCase()) ||
          u.phone?.includes(search) ||
          u.memberId?.toLowerCase().includes(search.toLowerCase())
        );
      }
      if (role) data = data.filter(u => u.role === role);
      if (status) data = data.filter(u => u.status === status);
      return res.json({ success: true, count: data.length, data });
    }

    const { search, role, status } = req.query;
    const query = {};

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } },
        { memberId: { $regex: search, $options: 'i' } }
      ];
    }

    if (role) query.role = role;
    if (status) query.status = status;

    const members = await User.find(query).select('-password').sort({ createdAt: -1 });
    res.json({ success: true, count: members.length, data: members });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Approve/Reject member status & assign Member ID
// @route   PUT /api/auth/members/:id/status
// @access  Private (Super Admin / Committee / Volunteer Coordinator)
exports.updateMemberStatus = async (req, res) => {
  try {
    const { status, role } = req.body;
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (status) {
      user.status = status;
      if (status === 'Approved' && !user.memberId) {
        const memberId = await generateMemberId();
        user.memberId = memberId;

        // Generate QR code for the member
        const qrData = JSON.stringify({ memberId, name: user.name, phone: user.phone });
        user.qrCodeUrl = await QRCode.toDataURL(qrData);
      }
    }

    if (role) {
      user.role = role;
    }

    await user.save();
    await logAction(req.user._id, 'Update Member Status', `Admin updated member ${user.phone} - status: ${status}, role: ${role}`, req);

    res.json({
      success: true,
      message: `Member status updated to ${user.status}`,
      data: {
        id: user._id,
        name: user.name,
        role: user.role,
        status: user.status,
        memberId: user.memberId,
        qrCodeUrl: user.qrCodeUrl
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
