const { query } = require('../config/db');
const {
  isMongoConnected,
  fallbackDonations,
  createMockDonation,
  createMockChanda,
  getMockPublicDonations,
} = require('../utils/mockStore');

const logAction = async (userId, action, details, req) => {
  try {
    if (!isMongoConnected()) {
      console.log(`[mock audit] ${action} :: ${details}`);
      return;
    }

    const ipAddress = req.headers['x-forwarded-for'] || req.socket.remoteAddress || '';
    await query('INSERT INTO audit_logs (admin_id, action, entity_type, details, created_at) VALUES (?, ?, ?, ?, NOW())', [userId, action, 'donation', `${details} | IP: ${ipAddress}`]);
  } catch (err) {
    console.error(err);
  }
};

// Generate unique receipt numbers
const generateReceiptNumber = async () => {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rows = await query('SELECT COUNT(*) AS count FROM donations WHERE receipt_number LIKE ?', [`REC-${dateStr}-%`]);
  const seq = (Number(rows[0].count) + 1).toString().padStart(4, '0');
  return `REC-${dateStr}-${seq}`;
};

// @desc    Submit public online donation
// @route   POST /api/donations
// @access  Public
exports.createDonation = async (req, res) => {
  try {
    const { donorName, amount, paymentMode, transactionId, festivalId, phone, consentPublish, remarks } = req.body;

    if (paymentMode === 'Cash') {
      return res.status(400).json({ success: false, message: 'Cash donations must be logged by an authorized collector' });
    }

    if (!isMongoConnected()) {
      const donation = createMockDonation({
        donorName,
        amount,
        paymentMode,
        transactionId,
        festivalId,
        phone,
        consentPublish,
        remarks,
      });
      return res.status(201).json({ success: true, message: 'Donation logged successfully, pending validation', data: donation });
    }

    const result = await query(
      'INSERT INTO donations (donor_name, donor_phone, amount, payment_mode, transaction_id, status, festival_id, remarks, consent_publish, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())',
      [donorName, phone || null, Number(amount || 0), paymentMode, transactionId || null, 'Pending', festivalId || null, remarks || null, consentPublish !== undefined ? (consentPublish ? 1 : 0) : 1]
    );

    const donation = { id: result.insertId, donorName, phone, amount: Number(amount || 0), paymentMode, transactionId, status: 'Pending', festivalId: festivalId || null, remarks, consentPublish: consentPublish !== undefined ? consentPublish : true };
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
      await logAction(req.user.id, 'Chanda Collection', `Logged cash collection of ${amount} from ${donorName}.`, req);
      return res.status(201).json({ success: true, message: 'Chanda logged and receipt generated', data: donation });
    }

    const receiptNumber = await generateReceiptNumber();

    const result = await query(
      'INSERT INTO donations (donor_name, donor_phone, amount, payment_mode, receipt_number, status, festival_id, village, street, remarks, consent_publish, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())',
      [donorName, phone || null, Number(amount || 0), 'Cash', receiptNumber, 'Approved', festivalId || null, village || null, street || null, remarks || null, 1]
    );

    const donation = { id: result.insertId, donorName, amount: Number(amount || 0), paymentMode: 'Cash', receiptNumber, status: 'Approved', festivalId: festivalId || null, village, street, phone, remarks, consentPublish: true };
    await logAction(req.user.id, 'Chanda Collection', `Logged cash collection of ${amount} from ${donorName}. Receipt: ${receiptNumber}`, req);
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
      const { search, paymentMode, status, village, festivalId } = req.query;
      const term = search ? String(search).toLowerCase() : '';
      const donations = fallbackDonations.filter((donation) => {
        if (term && ![
          donation.donorName,
          donation.receiptNumber,
          donation.transactionId,
          donation.phone,
        ].filter(Boolean).some((value) => String(value).toLowerCase().includes(term))) {
          return false;
        }
        if (paymentMode && String(donation.paymentMode) !== String(paymentMode)) return false;
        if (status && String(donation.status) !== String(status)) return false;
        if (village && !String(donation.village || '').toLowerCase().includes(String(village).toLowerCase())) return false;
        if (festivalId && String(donation.festivalId || '') !== String(festivalId)) return false;
        return true;
      });
      return res.json({ success: true, count: donations.length, data: donations });
    }

    const { search, paymentMode, status, village, festivalId } = req.query;
    let sql = 'SELECT * FROM donations WHERE 1=1';
    const params = [];

    if (search) {
      sql += ' AND (donor_name LIKE ? OR receipt_number LIKE ? OR transaction_id LIKE ? OR donor_phone LIKE ?)';
      const term = `%${search}%`;
      params.push(term, term, term, term);
    }

    if (paymentMode) {
      sql += ' AND payment_mode = ?';
      params.push(paymentMode);
    }

    if (status) {
      sql += ' AND status = ?';
      params.push(status);
    }

    if (village) {
      sql += ' AND village LIKE ?';
      params.push(`%${village}%`);
    }

    if (festivalId) {
      sql += ' AND festival_id = ?';
      params.push(festivalId);
    }

    sql += ' ORDER BY created_at DESC';
    const donations = await query(sql, params);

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
      const donation = fallbackDonations.find((entry) => String(entry._id) === String(req.params.id));
      if (!donation) {
        return res.status(404).json({ success: false, message: 'Donation not found' });
      }
      if (donation.status === 'Approved') {
        return res.status(400).json({ success: false, message: 'Donation already approved' });
      }

      const receiptNumber = donation.receiptNumber || `REC-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${String(fallbackDonations.length + 1).padStart(4, '0')}`;
      donation.status = 'Approved';
      donation.receiptNumber = receiptNumber;
      await logAction(req.user.id, 'Approve Donation', `Approved online donation of ${donation.amount} from ${donation.donorName}`, req);
      return res.json({ success: true, message: 'Donation approved and receipt generated', data: { ...donation, status: 'Approved', receiptNumber } });
    }

    const rows = await query('SELECT * FROM donations WHERE id = ? LIMIT 1', [req.params.id]);
    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'Donation not found' });
    }

    const donation = rows[0];
    if (donation.status === 'Approved') {
      return res.status(400).json({ success: false, message: 'Donation already approved' });
    }

    const receiptNumber = await generateReceiptNumber();
    await query('UPDATE donations SET status = ?, receipt_number = ? WHERE id = ?', ['Approved', receiptNumber, req.params.id]);
    await logAction(req.user.id, 'Approve Donation', `Approved online donation of ${donation.amount} from ${donation.donor_name}`, req);

    res.json({ success: true, message: 'Donation approved and receipt generated', data: { ...donation, status: 'Approved', receiptNumber } });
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
      const { total, data } = getMockPublicDonations();
      return res.json({ success: true, total, data });
    }

    const donations = await query('SELECT donor_name AS donorName, amount, payment_mode AS paymentMode, created_at AS date, remarks, festival_id AS festivalId FROM donations WHERE status = ? AND consent_publish = 1 ORDER BY created_at DESC LIMIT 50', ['Approved']);
    const totalRows = await query('SELECT SUM(amount) AS total FROM donations WHERE status = ?', ['Approved']);

    res.json({ success: true, total: Number(totalRows[0].total || 0), data: donations });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// @desc    Export donations to Excel (CSV format)
// @route   GET /api/donations/export/csv
// @access  Private (Admins / Finance Admin)
exports.exportCSV = async (req, res) => {
  try {
    if (!isMongoConnected()) {
      let csvContent = 'Receipt Number,Donor Name,Amount,Payment Mode,Transaction ID,Status,Village,Street,Phone,Collector,Festival,Remarks,Date\n';
      fallbackDonations.forEach((d) => {
        const receipt = d.receiptNumber || '';
        const name = `"${(d.donorName || '').replace(/"/g, '""')}"`;
        const amount = d.amount || 0;
        const mode = d.paymentMode || '';
        const txId = d.transactionId || '';
        const status = d.status || '';
        const village = `"${(d.village || '').replace(/"/g, '""')}"`;
        const street = `"${(d.street || '').replace(/"/g, '""')}"`;
        const phone = d.phone || '';
        const collector = '';
        const festival = d.festivalId || '';
        const remarks = `"${(d.remarks || '').replace(/"/g, '""')}"`;
        const date = d.date || '';
        csvContent += `${receipt},${name},${amount},${mode},${txId},${status},${village},${street},${phone},${collector},${festival},${remarks},${date}\n`;
      });

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename=donations_report.csv');
      return res.status(200).send(csvContent);
    }

    const dataToExport = await query('SELECT * FROM donations ORDER BY created_at DESC');

    let csvContent = 'Receipt Number,Donor Name,Amount,Payment Mode,Transaction ID,Status,Village,Street,Phone,Collector,Festival,Remarks,Date\n';
    dataToExport.forEach(d => {
      const receipt = d.receipt_number || '';
      const name = `"${(d.donor_name || '').replace(/"/g, '""')}"`;
      const amount = d.amount;
      const mode = d.payment_mode;
      const txId = d.transaction_id || '';
      const status = d.status;
      const village = `"${(d.village || '').replace(/"/g, '""')}"`;
      const street = `"${(d.street || '').replace(/"/g, '""')}"`;
      const phone = d.donor_phone || '';
      const collector = '';
      const festival = d.festival_id || '';
      const remarks = `"${(d.remarks || '').replace(/"/g, '""')}"`;
      const date = d.created_at || '';
      csvContent += `${receipt},${name},${amount},${mode},${txId},${status},${village},${street},${phone},${collector},${festival},${remarks},${date}\n`;
    });

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=donations_report.csv');
    res.status(200).send(csvContent);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};