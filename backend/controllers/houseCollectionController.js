const { query, isMongoConnected } = require('../config/db');

const fallbackHouseCollections = [
  {
    id: 1,
    house_number: 'A-101',
    house_owner_name: 'Ramesh Nayak',
    village: 'Mysore',
    area: 'North Sector',
    festival: 'Shivaji Jayanti Celebrations',
    collection_target: 5000,
    amount_paid: 2000,
    balance_amount: 3000,
    payment_date: '2026-08-01',
    collector_name: 'Committee',
    remarks: 'Advance received',
    payment_status: 'Pending',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 2,
    house_number: 'B-204',
    house_owner_name: 'Shailaja Rao',
    village: 'Malleshwaram',
    area: 'East Sector',
    festival: 'Plantation & Health Drive',
    collection_target: 12000,
    amount_paid: 12000,
    balance_amount: 0,
    payment_date: '2026-08-02',
    collector_name: 'Finance Admin',
    remarks: 'Full payment received',
    payment_status: 'Paid',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

const toNumber = (value) => Number(value || 0);

const normalize = (row) => ({
  _id: row.id,
  id: row.id,
  houseNumber: row.house_number,
  houseOwnerName: row.house_owner_name,
  transactionId: row.transaction_id || row.transactionId || '',
  village: row.village,
  area: row.area,
  festival: row.festival,
  collectionTarget: toNumber(row.collection_target),
  amountPaid: toNumber(row.amount_paid),
  balanceAmount: toNumber(row.balance_amount),
  paymentDate: row.payment_date,
  collectorName: row.collector_name,
  remarks: row.remarks,
  paymentStatus: row.payment_status || 'Pending',
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

exports.getHouseCollections = async (req, res) => {
  try {
    if (!isMongoConnected()) {
      const { village, collector, status, festival } = req.query;
      const filtered = fallbackHouseCollections.filter((entry) => {
        if (village && !String(entry.village || '').toLowerCase().includes(String(village).toLowerCase())) return false;
        if (collector && !String(entry.collector_name || '').toLowerCase().includes(String(collector).toLowerCase())) return false;
        if (status && String(entry.payment_status || 'Pending') !== String(status)) return false;
        if (festival && String(entry.festival || '') !== String(festival)) return false;
        return true;
      });
      return res.json({ success: true, count: filtered.length, data: filtered.map(normalize) });
    }

    const { village, collector, status, festival } = req.query;
    let sql = 'SELECT * FROM house_collections WHERE 1=1';
    const params = [];

    if (village) { sql += ' AND village LIKE ?'; params.push(`%${village}%`); }
    if (collector) { sql += ' AND collector_name LIKE ?'; params.push(`%${collector}%`); }
    if (status) { sql += ' AND payment_status = ?'; params.push(status); }
    if (festival) { sql += ' AND festival = ?'; params.push(festival); }

    sql += ' ORDER BY payment_date DESC, created_at DESC';
    const rows = await query(sql, params);
    res.json({ success: true, count: rows.length, data: rows.map(normalize) });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getPublicHouseCollections = async (req, res) => {
  try {
    if (!isMongoConnected()) {
      const data = fallbackHouseCollections.map((entry) => ({
        houseNumber: entry.house_number,
        houseOwnerName: entry.house_owner_name,
        amountPaid: toNumber(entry.amount_paid),
        transactionId: entry.transaction_id || '',
        paymentStatus: entry.payment_status || 'Pending',
        festival: entry.festival,
      }));
      return res.json({ success: true, count: data.length, data });
    }

    const rows = await query(
      `SELECT house_number, house_owner_name, amount_paid, transaction_id, payment_status, festival
       FROM house_collections
       ORDER BY payment_date DESC, created_at DESC`
    );
    const data = rows.map((row) => ({
      houseNumber: row.house_number,
      houseOwnerName: row.house_owner_name,
      amountPaid: toNumber(row.amount_paid),
      transactionId: row.transaction_id || '',
      paymentStatus: row.payment_status || 'Pending',
      festival: row.festival,
    }));
    res.json({ success: true, count: data.length, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createHouseCollection = async (req, res) => {
  try {
    if (!isMongoConnected()) {
      const {
        houseNumber,
        houseOwnerName,
        village,
        area,
        festival,
        collectionTarget,
        amountPaid,
        paymentDate,
        collectorName,
        remarks,
        paymentStatus,
        transactionId,
      } = req.body;

      const entry = {
        id: Date.now(),
        house_number: houseNumber || '',
        house_owner_name: houseOwnerName || '',
        village: village || '',
        area: area || '',
        festival: festival || '',
        collection_target: Number(collectionTarget || 0),
        amount_paid: Number(amountPaid || 0),
        balance_amount: Number(collectionTarget || 0) - Number(amountPaid || 0),
        payment_date: paymentDate || null,
        collector_name: collectorName || req.user?.name || '',
          remarks: remarks || '',
          transaction_id: transactionId || '',
        payment_status: paymentStatus || 'Pending',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      fallbackHouseCollections.unshift(entry);
      return res.status(201).json({ success: true, message: 'House collection saved', data: normalize(entry) });
    }

    const {
      houseNumber,
      houseOwnerName,
      village,
      area,
      festival,
      collectionTarget,
      amountPaid,
      paymentDate,
      collectorName,
      remarks,
      paymentStatus,
        transactionId,
    } = req.body;

    const balanceAmount = Number(collectionTarget || 0) - Number(amountPaid || 0);
      const remarksWithTxn = (remarks || '') + (transactionId ? ` | Txn:${transactionId}` : '');
    const result = await query(
      `INSERT INTO house_collections
      (house_number, house_owner_name, village, area, festival, collection_target, amount_paid, balance_amount, payment_date, collector_name, transaction_id, remarks, payment_status, created_by, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
        [houseNumber || '', houseOwnerName || '', village || '', area || '', festival || '', Number(collectionTarget || 0), Number(amountPaid || 0), balanceAmount, paymentDate || null, collectorName || req.user?.name || '', transactionId || '', remarksWithTxn || '', paymentStatus || 'Pending', req.user?.id || null]
    );

    const created = await query('SELECT * FROM house_collections WHERE id = ? LIMIT 1', [result.insertId]);
    res.status(201).json({ success: true, message: 'House collection saved', data: normalize(created[0]) });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateHouseCollection = async (req, res) => {
  try {
    if (!isMongoConnected()) {
      const current = fallbackHouseCollections.find((entry) => String(entry.id) === String(req.params.id));
      if (!current) return res.status(404).json({ success: false, message: 'House collection not found' });
      Object.assign(current, {
        house_number: req.body.houseNumber ?? current.house_number,
        house_owner_name: req.body.houseOwnerName ?? current.house_owner_name,
        village: req.body.village ?? current.village,
        area: req.body.area ?? current.area,
        festival: req.body.festival ?? current.festival,
        collection_target: Number(req.body.collectionTarget ?? current.collection_target),
        amount_paid: Number(req.body.amountPaid ?? current.amount_paid),
        balance_amount: Number(req.body.collectionTarget ?? current.collection_target) - Number(req.body.amountPaid ?? current.amount_paid),
        payment_date: req.body.paymentDate ?? current.payment_date,
        collector_name: req.body.collectorName ?? current.collector_name,
        remarks: req.body.remarks ?? current.remarks,
        transaction_id: req.body.transactionId ?? current.transaction_id ?? '',
        payment_status: req.body.paymentStatus ?? current.payment_status,
        updated_at: new Date().toISOString(),
      });
      return res.json({ success: true, message: 'House collection updated', data: normalize(current) });
    }

    const rows = await query('SELECT * FROM house_collections WHERE id = ? LIMIT 1', [req.params.id]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'House collection not found' });

    const current = rows[0];
    const incoming = { ...current, ...req.body };
    // Ensure transaction id is preserved; if provided, append to remarks for DB storage
    incoming.transaction_id = req.body.transactionId || current.transaction_id || '';
    incoming.remarks = (req.body.remarks ?? current.remarks ?? '') + (req.body.transactionId ? ` | Txn:${req.body.transactionId}` : '');
    const balanceAmount = Number(incoming.collection_target || current.collection_target || 0) - Number(incoming.amount_paid || current.amount_paid || 0);

    await query(
      `UPDATE house_collections SET
        house_number = ?,
        house_owner_name = ?,
        village = ?,
        area = ?,
        festival = ?,
        collection_target = ?,
        amount_paid = ?,
        balance_amount = ?,
        payment_date = ?,
        collector_name = ?,
        transaction_id = ?,
        remarks = ?,
        payment_status = ?,
        updated_at = NOW()
       WHERE id = ?`,
      [incoming.house_number || '', incoming.house_owner_name || '', incoming.village || '', incoming.area || '', incoming.festival || '', Number(incoming.collection_target || 0), Number(incoming.amount_paid || 0), balanceAmount, incoming.payment_date || null, incoming.collector_name || '', incoming.transaction_id || '', incoming.remarks || '', incoming.payment_status || 'Pending', req.params.id]
    );

    const updated = await query('SELECT * FROM house_collections WHERE id = ? LIMIT 1', [req.params.id]);
    res.json({ success: true, message: 'House collection updated', data: normalize(updated[0]) });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteHouseCollection = async (req, res) => {
  try {
    if (!isMongoConnected()) {
      const idx = fallbackHouseCollections.findIndex((entry) => String(entry.id) === String(req.params.id));
      if (idx >= 0) fallbackHouseCollections.splice(idx, 1);
      return res.json({ success: true, message: 'House collection deleted' });
    }

    await query('DELETE FROM house_collections WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'House collection deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getHouseCollectionSummary = async (req, res) => {
  try {
    if (!isMongoConnected()) {
      const totals = fallbackHouseCollections.reduce((acc, entry) => {
        acc.totalTarget += toNumber(entry.collection_target);
        acc.totalPaid += toNumber(entry.amount_paid);
        acc.totalBalance += toNumber(entry.balance_amount);
        if ((entry.payment_status || 'Pending') === 'Pending') acc.pendingCount += 1;
        if ((entry.payment_status || 'Pending') === 'Paid') acc.paidCount += 1;
        return acc;
      }, { totalTarget: 0, totalPaid: 0, totalBalance: 0, pendingCount: 0, paidCount: 0 });

      return res.json({
        success: true,
        data: totals,
      });
    }

    const totals = await query(
      `SELECT
        COALESCE(SUM(collection_target),0) AS collectionTarget,
        COALESCE(SUM(amount_paid),0) AS amountPaid,
        COALESCE(SUM(balance_amount),0) AS balanceAmount
       FROM house_collections`
    );
    const pending = await query(`SELECT COUNT(*) AS count FROM house_collections WHERE payment_status = 'Pending'`);
    const paid = await query(`SELECT COUNT(*) AS count FROM house_collections WHERE payment_status = 'Paid'`);

    res.json({
      success: true,
      data: {
        totalTarget: Number(totals[0].collectionTarget || 0),
        totalPaid: Number(totals[0].amountPaid || 0),
        totalBalance: Number(totals[0].balanceAmount || 0),
        pendingCount: Number(pending[0].count || 0),
        paidCount: Number(paid[0].count || 0),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
