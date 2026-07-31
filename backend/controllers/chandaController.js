const Donation = require('../models/Donation');
const User = require('../models/User');
const AuditLog = require('../models/AuditLog');
const QRCode = require('qrcode');

// Log action helper
const logAction = async (userId, action, details, req) => {
  try {
    const ipAddress = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';
    await AuditLog.create({ userId, action, details, ipAddress });
  } catch (err) {
    console.error('Failed to write audit log:', err);
  }
};

// Generate receipt number
const generateReceiptNumber = async (date) => {
  const dateStr = date.toISOString().slice(0, 10).replace(/-/g, '');
  const count = await Donation.countDocuments({
    receiptNumber: { $regex: `^REC-${dateStr}` }
  });
  const nextNum = count + 1;
  return `REC-${dateStr}-${nextNum.toString().padStart(4, '0')}`;
};

// @desc    Create a new chanda collection
// @route   POST /api/chanda/collect
// @access  Private (Collectors, Finance Admin)
exports.collectChanda = async (req, res) => {
  try {
    const {
      donorName,
      amount,
      paymentMode,
      transactionId,
      village,
      street,
      phone,
      remarks,
      consentPublish,
      festivalId
    } = req.body;

    const receiptNumber = await generateReceiptNumber(new Date());

    const donation = await Donation.create({
      donorName,
      userId: req.user.id,
      amount,
      paymentMode,
      transactionId,
      receiptNumber,
      collectorId: req.user.id,
      festivalId,
      village,
      street,
      phone,
      remarks,
      consentPublish: consentPublish !== undefined ? consentPublish : true,
      status: 'Approved' // Chanda collections are auto-approved
    });

    await logAction(req.user.id, 'Chanda Collection', `Collected chanda: ${receiptNumber} - ₹${amount}`, req);

    res.status(201).json({
      success: true,
      message: 'Chanda collected successfully',
      data: donation
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get collector's daily collection
// @route   GET /api/chanda/daily
// @access  Private (Collectors, Finance Admin)
exports.getDailyCollection = async (req, res) => {
  try {
    const { date } = req.query;
    const targetDate = date ? new Date(date) : new Date();
    targetDate.setHours(0, 0, 0, 0);
    const nextDay = new Date(targetDate);
    nextDay.setDate(nextDay.getDate() + 1);

    const query = {
      collectorId: req.user.id,
      date: { $gte: targetDate, $lt: nextDay }
    };

    // If user is finance admin, they can see all collections
    if (req.user.role === 'Finance Admin' || req.user.role === 'Super Admin') {
      delete query.collectorId;
    }

    const collections = await Donation.find(query)
      .populate('collectorId', 'name phone')
      .populate('festivalId', 'title')
      .sort({ date: -1 });

    const totalAmount = collections.reduce((sum, item) => sum + item.amount, 0);
    const totalCount = collections.length;

    res.json({
      success: true,
      date: targetDate,
      summary: {
        totalAmount,
        totalCount
      },
      data: collections
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get village-wise collection report
// @route   GET /api/chanda/reports/village
// @access  Private (Finance Admin, Super Admin)
exports.getVillageReport = async (req, res) => {
  try {
    const { startDate, endDate, festivalId } = req.query;

    const query = {};
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) query.date.$lte = new Date(endDate);
    }
    if (festivalId) {
      query.festivalId = festivalId;
    }

    const collections = await Donation.find(query)
      .populate('collectorId', 'name phone')
      .populate('festivalId', 'title')
      .sort({ village: 1, date: -1 });

    // Group by village
    const villageGroups = {};
    collections.forEach(collection => {
      const village = collection.village || 'Unknown';
      if (!villageGroups[village]) {
        villageGroups[village] = {
          village,
          totalAmount: 0,
          totalCount: 0,
          collections: []
        };
      }
      villageGroups[village].totalAmount += collection.amount;
      villageGroups[village].totalCount += 1;
      villageGroups[village].collections.push(collection);
    });

    const report = Object.values(villageGroups).sort((a, b) => b.totalAmount - a.totalAmount);

    res.json({
      success: true,
      count: report.length,
      data: report
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get collector-wise collection report
// @route   GET /api/chanda/reports/collector
// @access  Private (Finance Admin, Super Admin)
exports.getCollectorReport = async (req, res) => {
  try {
    const { startDate, endDate, festivalId } = req.query;

    const query = {};
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) query.date.$lte = new Date(endDate);
    }
    if (festivalId) {
      query.festivalId = festivalId;
    }

    const collections = await Donation.find(query)
      .populate('collectorId', 'name phone')
      .populate('festivalId', 'title')
      .sort({ collectorId: 1, date: -1 });

    // Group by collector
    const collectorGroups = {};
    collections.forEach(collection => {
      const collectorId = collection.collectorId?._id?.toString() || 'unknown';
      const collectorName = collection.collectorId?.name || 'Unknown';
      if (!collectorGroups[collectorId]) {
        collectorGroups[collectorId] = {
          collectorId,
          collectorName,
          collectorPhone: collection.collectorId?.phone || '',
          totalAmount: 0,
          totalCount: 0,
          collections: []
        };
      }
      collectorGroups[collectorId].totalAmount += collection.amount;
      collectorGroups[collectorId].totalCount += 1;
      collectorGroups[collectorId].collections.push(collection);
    });

    const report = Object.values(collectorGroups).sort((a, b) => b.totalAmount - a.totalAmount);

    res.json({
      success: true,
      count: report.length,
      data: report
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Search chanda collections
// @route   GET /api/chanda/search
// @access  Private (Finance Admin, Super Admin, Collectors)
exports.searchChanda = async (req, res) => {
  try {
    const { 
      search, 
      village, 
      collectorId, 
      festivalId,
      startDate, 
      endDate,
      paymentMode,
      page = 1,
      limit = 20
    } = req.query;

    const query = {};

    // Search by donor name, phone, or receipt number
    if (search) {
      query.$or = [
        { donorName: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } },
        { receiptNumber: { $regex: search, $options: 'i' } }
      ];
    }

    // Filter by village
    if (village) {
      query.village = { $regex: village, $options: 'i' };
    }

    // Filter by collector
    if (collectorId) {
      query.collectorId = collectorId;
    }

    // If user is a collector, only show their collections
    if (req.user.role === 'Member' && !collectorId) {
      query.collectorId = req.user.id;
    }

    // Filter by festival
    if (festivalId) {
      query.festivalId = festivalId;
    }

    // Filter by date range
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) query.date.$lte = new Date(endDate);
    }

    // Filter by payment mode
    if (paymentMode) {
      query.paymentMode = paymentMode;
    }

    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    const collections = await Donation.find(query)
      .populate('collectorId', 'name phone')
      .populate('festivalId', 'title')
      .sort({ date: -1 })
      .skip(skip)
      .limit(limitNum);

    const total = await Donation.countDocuments(query);

    res.json({
      success: true,
      count: collections.length,
      total,
      page: pageNum,
      pages: Math.ceil(total / limitNum),
      data: collections
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Generate receipt for chanda collection
// @route   GET /api/chanda/receipt/:id
// @access  Private
exports.generateReceipt = async (req, res) => {
  try {
    const donation = await Donation.findById(req.params.id)
      .populate('collectorId', 'name phone memberId')
      .populate('festivalId', 'title');

    if (!donation) {
      return res.status(404).json({ success: false, message: 'Donation not found' });
    }

    // Generate QR code for receipt verification
    const qrData = JSON.stringify({
      receiptNumber: donation.receiptNumber,
      amount: donation.amount,
      date: donation.date
    });
    const qrCodeUrl = await QRCode.toDataURL(qrData);

    const receipt = {
      receiptNumber: donation.receiptNumber,
      donorName: donation.donorName,
      amount: donation.amount,
      paymentMode: donation.paymentMode,
      transactionId: donation.transactionId,
      date: donation.date,
      village: donation.village,
      street: donation.street,
      phone: donation.phone,
      collector: {
        name: donation.collectorId?.name,
        phone: donation.collectorId?.phone,
        memberId: donation.collectorId?.memberId
      },
      festival: donation.festivalId?.title,
      remarks: donation.remarks,
      qrCodeUrl
    };

    res.json({
      success: true,
      data: receipt
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get collector dashboard summary
// @route   GET /api/chanda/dashboard
// @access  Private (Collectors, Finance Admin)
exports.getDashboard = async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const thisMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const nextMonth = new Date(today.getFullYear(), today.getMonth() + 1, 1);

    const query = req.user.role === 'Finance Admin' || req.user.role === 'Super Admin' 
      ? {} 
      : { collectorId: req.user.id };

    // Today's collection
    const todayCollection = await Donation.find({
      ...query,
      date: { $gte: today }
    });
    const todayTotal = todayCollection.reduce((sum, item) => sum + item.amount, 0);

    // This month's collection
    const monthCollection = await Donation.find({
      ...query,
      date: { $gte: thisMonth, $lt: nextMonth }
    });
    const monthTotal = monthCollection.reduce((sum, item) => sum + item.amount, 0);

    // Total collection
    const allCollection = await Donation.find(query);
    const totalAmount = allCollection.reduce((sum, item) => sum + item.amount, 0);

    // Village breakdown
    const villageBreakdown = {};
    allCollection.forEach(item => {
      const village = item.village || 'Unknown';
      villageBreakdown[village] = (villageBreakdown[village] || 0) + item.amount;
    });

    // Recent collections
    const recentCollections = await Donation.find(query)
      .populate('collectorId', 'name')
      .sort({ date: -1 })
      .limit(10);

    res.json({
      success: true,
      data: {
        today: {
          count: todayCollection.length,
          amount: todayTotal
        },
        month: {
          count: monthCollection.length,
          amount: monthTotal
        },
        total: {
          count: allCollection.length,
          amount: totalAmount
        },
        villageBreakdown,
        recentCollections
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Export chanda data (CSV format)
// @route   GET /api/chanda/export
// @access  Private (Finance Admin, Super Admin)
exports.exportChanda = async (req, res) => {
  try {
    const { startDate, endDate, festivalId, village, collectorId } = req.query;

    const query = {};
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) query.date.$lte = new Date(endDate);
    }
    if (festivalId) query.festivalId = festivalId;
    if (village) query.village = { $regex: village, $options: 'i' };
    if (collectorId) query.collectorId = collectorId;

    const collections = await Donation.find(query)
      .populate('collectorId', 'name phone memberId')
      .populate('festivalId', 'title')
      .sort({ date: -1 });

    // Generate CSV
    const headers = ['Receipt Number', 'Date', 'Donor Name', 'Phone', 'Village', 'Street', 'Amount', 'Payment Mode', 'Transaction ID', 'Collector Name', 'Collector ID', 'Festival', 'Remarks'];
    const rows = collections.map(c => [
      c.receiptNumber,
      c.date.toISOString().split('T')[0],
      c.donorName,
      c.phone,
      c.village,
      c.street,
      c.amount,
      c.paymentMode,
      c.transactionId,
      c.collectorId?.name || '',
      c.collectorId?.memberId || '',
      c.festivalId?.title || '',
      c.remarks
    ]);

    const csv = [headers, ...rows].map(row => row.join(',')).join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=chanda_export_${new Date().toISOString().split('T')[0]}.csv`);
    res.send(csv);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Update chanda collection
// @route   PUT /api/chanda/:id
// @access  Private (Finance Admin, Super Admin)
exports.updateChanda = async (req, res) => {
  try {
    const donation = await Donation.findById(req.params.id);

    if (!donation) {
      return res.status(404).json({ success: false, message: 'Chanda collection not found' });
    }

    // Update allowed fields
    const allowedFields = ['donorName', 'amount', 'paymentMode', 'transactionId', 'village', 'street', 'phone', 'remarks', 'consentPublish', 'status'];
    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) {
        donation[field] = req.body[field];
      }
    });

    await donation.save();
    await logAction(req.user.id, 'Update Chanda', `Updated chanda collection: ${donation.receiptNumber}`, req);

    res.json({
      success: true,
      message: 'Chanda collection updated successfully',
      data: donation
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Delete chanda collection
// @route   DELETE /api/chanda/:id
// @access  Private (Finance Admin, Super Admin)
exports.deleteChanda = async (req, res) => {
  try {
    const donation = await Donation.findById(req.params.id);

    if (!donation) {
      return res.status(404).json({ success: false, message: 'Chanda collection not found' });
    }

    await donation.deleteOne();
    await logAction(req.user.id, 'Delete Chanda', `Deleted chanda collection: ${donation.receiptNumber}`, req);

    res.json({
      success: true,
      message: 'Chanda collection deleted successfully'
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
