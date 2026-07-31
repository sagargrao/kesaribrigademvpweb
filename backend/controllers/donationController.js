const Donation = require('../models/Donation');
const Festival = require('../models/Festival');
const AuditLog = require('../models/AuditLog');
const { isMongoConnected, fallbackDonations, createMockDonation, createMockChanda, getMockPublicDonations } = require('../utils/mockStore');

const logAction = async (userId, action, details, req) => {
  try {
    const ipAddress = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';
    await AuditLog.create({ userId, action, details, ipAddress });
  } catch (err) {
    console.error(err);
  }
};

// Generate unique receipt numbers
const generateReceiptNumber = async () => {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const count = await Donation.countDocuments({
    receiptNumber: { $regex: new RegExp(`^REC-${dateStr}-\\d+$`) }
  });
  const seq = (count + 1).toString().padStart(4, '0');
  return `REC-${dateStr}-${seq}`;
};

// @desc    Submit public online donation
// @route   POST /api/donations
// @access  Public
exports.createDonation = async (req, res) => {
  try {
    const { donorName, amount, paymentMode, transactionId, festivalId, phone, consentPublish, remarks } = req.body;

    if (!isMongoConnected()) {
      const entry = createMockDonation({ donorName, amount, paymentMode, transactionId, festivalId, phone, consentPublish, remarks });
      return res.status(201).json({ success: true, message: 'Donation logged successfully, pending validation', data: entry });
    }

    if (paymentMode === 'Cash') {
      return res.status(400).json({ success: false, message: 'Cash donations must be logged by an authorized collector' });
    }

    const donation = new Donation({
      donorName,
      amount,
      paymentMode,
      transactionId,
      status: 'Pending',
      festivalId: festivalId || null,
      phone,
      consentPublish: consentPublish !== undefined ? consentPublish : true,
      remarks
    });

    await donation.save();
    res.status(201).json({ success: true, message: 'Donation logged successfully, pending validation', data: donation });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Log offline cash Chanda entry by collector
// @route   POST /api/donations/chanda
// @access  Private (Admins / Collectors / Finance Admin)
exports.createChanda = async (req, res) => {
  try {
    const { donorName, amount, village, street, phone, remarks, festivalId } = req.body;

    if (!isMongoConnected()) {
      const donation = createMockChanda({ donorName, amount, village, street, phone, remarks, festivalId });
      return res.status(201).json({ success: true, message: 'Chanda logged and receipt generated', data: donation });
    }

    const receiptNumber = await generateReceiptNumber();

    const donation = new Donation({
      donorName,
      amount,
      paymentMode: 'Cash',
      receiptNumber,
      status: 'Approved', // Auto-approved as it is received directly by collector
      collectorId: req.user._id,
      festivalId: festivalId || null,
      village,
      street,
      phone,
      remarks,
      consentPublish: true
    });

    await donation.save();

    // If linked to a festival, increment the collected amount
    if (festivalId) {
      await Festival.findByIdAndUpdate(festivalId, { $inc: { collectedDonation: amount } });
    }

    await logAction(req.user._id, 'Chanda Collection', `Logged cash collection of ${amount} from ${donorName}. Receipt: ${receiptNumber}`, req);

    res.status(201).json({ success: true, message: 'Chanda logged and receipt generated', data: donation });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get all donations (with search, filter, pagination)
// @route   GET /api/donations/admin
// @access  Private (Admins / Finance Admin)
exports.getDonationsAdmin = async (req, res) => {
  try {
    if (!isMongoConnected()) {
      const { search } = req.query;
      let data = [...fallbackDonations];

      if (search) {
        data = data.filter(item =>
          item.donorName.toLowerCase().includes(search.toLowerCase()) ||
          item.receiptNumber?.toLowerCase().includes(search.toLowerCase()) ||
          item.transactionId?.toLowerCase().includes(search.toLowerCase()) ||
          item.phone?.toLowerCase().includes(search.toLowerCase())
        );
      }

      return res.json({ success: true, count: data.length, data });
    }

    const { search, paymentMode, status, village, collectorId, festivalId } = req.query;
    const query = {};

    if (search) {
      query.$or = [
        { donorName: { $regex: search, $options: 'i' } },
        { receiptNumber: { $regex: search, $options: 'i' } },
        { transactionId: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } }
      ];
    }

    if (paymentMode) query.paymentMode = paymentMode;
    if (status) query.status = status;
    if (village) query.village = { $regex: village, $options: 'i' };
    if (collectorId) query.collectorId = collectorId;
    if (festivalId) query.festivalId = festivalId;

    const donations = await Donation.find(query)
      .populate('collectorId', 'name phone')
      .populate('festivalId', 'title')
      .sort({ date: -1 });

    res.json({ success: true, count: donations.length, data: donations });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Approve online donation
// @route   PUT /api/donations/:id/approve
// @access  Private (Admins / Finance Admin)
exports.approveDonation = async (req, res) => {
  try {
    if (!isMongoConnected()) {
      const donation = fallbackDonations.find(d => d._id === req.params.id);
      if (!donation) {
        return res.status(404).json({ success: false, message: 'Donation not found' });
      }
      if (donation.status === 'Approved') {
        return res.status(400).json({ success: false, message: 'Donation already approved' });
      }
      donation.status = 'Approved';
      const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const seq = (fallbackDonations.length + 1).toString().padStart(4, '0');
      donation.receiptNumber = `REC-${dateStr}-${seq}`;
      
      if (donation.festivalId) {
        const fest = fallbackFestivals.find(f => f._id === donation.festivalId);
        if (fest) fest.collectedDonation = (fest.collectedDonation || 0) + donation.amount;
      }
      return res.json({ success: true, message: 'Donation approved and receipt generated', data: donation });
    }

    const donation = await Donation.findById(req.params.id);
    if (!donation) {
      return res.status(404).json({ success: false, message: 'Donation not found' });
    }

    if (donation.status === 'Approved') {
      return res.status(400).json({ success: false, message: 'Donation already approved' });
    }

    donation.status = 'Approved';
    donation.receiptNumber = await generateReceiptNumber();
    await donation.save();

    // If linked to a festival, increment the collected amount
    if (donation.festivalId) {
      await Festival.findByIdAndUpdate(donation.festivalId, { $inc: { collectedDonation: donation.amount } });
    }

    await logAction(req.user._id, 'Approve Donation', `Approved online donation of ${donation.amount} from ${donation.donorName}`, req);

    res.json({ success: true, message: 'Donation approved and receipt generated', data: donation });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Get public donations dashboard
// @route   GET /api/donations/public
// @access  Public
exports.getPublicDonations = async (req, res) => {
  try {
    if (!isMongoConnected()) {
      const publicDonations = getMockPublicDonations();
      return res.json({
        success: true,
        total: publicDonations.total,
        data: publicDonations.data
      });
    }

    // Return approved donations where the user gave consent
    const donations = await Donation.find({ status: 'Approved', consentPublish: true })
      .select('donorName amount paymentMode date remarks festivalId')
      .populate('festivalId', 'title')
      .sort({ date: -1 })
      .limit(50);

    const totalCollected = await Donation.aggregate([
      { $match: { status: 'Approved' } },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);

    res.json({
      success: true,
      total: totalCollected[0] ? totalCollected[0].total : 0,
      data: donations
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Export donations to Excel (CSV format)
// @route   GET /api/donations/export/csv
// @access  Private (Admins / Finance Admin)
exports.exportCSV = async (req, res) => {
  try {
    let dataToExport = [];
    if (!isMongoConnected()) {
      dataToExport = fallbackDonations;
    } else {
      dataToExport = await Donation.find()
        .populate('collectorId', 'name')
        .populate('festivalId', 'title')
        .sort({ date: -1 });
    }

    let csvContent = 'Receipt Number,Donor Name,Amount,Payment Mode,Transaction ID,Status,Village,Street,Phone,Collector,Festival,Remarks,Date\n';
    
    dataToExport.forEach(d => {
      const receipt = d.receiptNumber || '';
      const name = `"${d.donorName.replace(/"/g, '""')}"`;
      const amount = d.amount;
      const mode = d.paymentMode;
      const txId = d.transactionId || '';
      const status = d.status;
      const village = `"${(d.village || '').replace(/"/g, '""')}"`;
      const street = `"${(d.street || '').replace(/"/g, '""')}"`;
      const phone = d.phone || '';
      const collector = d.collectorId ? (typeof d.collectorId === 'object' ? `"${d.collectorId.name.replace(/"/g, '""')}"` : d.collectorId) : '';
      const festival = d.festivalId ? (typeof d.festivalId === 'object' ? `"${d.festivalId.title.replace(/"/g, '""')}"` : d.festivalId) : '';
      const remarks = `"${(d.remarks || '').replace(/"/g, '""')}"`;
      const date = typeof d.date === 'string' ? d.date : d.date.toISOString();

      csvContent += `${receipt},${name},${amount},${mode},${txId},${status},${village},${street},${phone},${collector},${festival},${remarks},${date}\n`;
    });

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=donations_report.csv');
    res.status(200).send(csvContent);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
