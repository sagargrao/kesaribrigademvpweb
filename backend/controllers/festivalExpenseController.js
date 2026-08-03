const { query, isMongoConnected } = require('../config/db');

const fallbackFestivalExpenses = [
  {
    id: 1,
    expense_title: 'Stage Decoration',
    category: 'Decoration',
    amount: 8500,
    expense_date: '2026-08-03',
    paid_to: 'Surya Events',
    bill_number: 'BILL-001',
    receipt_url: '',
    description: 'Festival stage setup',
    festival: 'Shivaji Jayanti Celebrations',
    payment_method: 'UPI',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 2,
    expense_title: 'Water Supply',
    category: 'Logistics',
    amount: 3200,
    expense_date: '2026-08-04',
    paid_to: 'City Utility',
    bill_number: 'BILL-002',
    receipt_url: '',
    description: 'Water tanker support',
    festival: 'Plantation & Health Drive',
    payment_method: 'Cash',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

const normalize = (row) => ({
  _id: row.id,
  id: row.id,
  expenseTitle: row.expense_title,
  category: row.category,
  amount: Number(row.amount || 0),
  expenseDate: row.expense_date,
  paidTo: row.paid_to,
  billNumber: row.bill_number,
  receiptUrl: row.receipt_url,
  description: row.description,
  festival: row.festival,
  paymentMethod: row.payment_method,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

exports.getFestivalExpenses = async (req, res) => {
  try {
    if (!isMongoConnected()) {
      const { festival, category } = req.query;
      const filtered = fallbackFestivalExpenses.filter((entry) => {
        if (festival && String(entry.festival || '') !== String(festival)) return false;
        if (category && String(entry.category || '') !== String(category)) return false;
        return true;
      });
      return res.json({ success: true, count: filtered.length, data: filtered.map(normalize) });
    }

    const { festival, category } = req.query;
    let sql = 'SELECT * FROM festival_expenses WHERE 1=1';
    const params = [];

    if (festival) { sql += ' AND festival = ?'; params.push(festival); }
    if (category) { sql += ' AND category = ?'; params.push(category); }

    sql += ' ORDER BY expense_date DESC, created_at DESC';
    const rows = await query(sql, params);
    res.json({ success: true, count: rows.length, data: rows.map(normalize) });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.createFestivalExpense = async (req, res) => {
  try {
    if (!isMongoConnected()) {
      const {
        expenseTitle,
        category,
        amount,
        expenseDate,
        paidTo,
        billNumber,
        receiptUrl,
        description,
        festival,
        paymentMethod,
      } = req.body;

      const entry = {
        id: Date.now(),
        expense_title: expenseTitle || '',
        category: category || '',
        amount: Number(amount || 0),
        expense_date: expenseDate || null,
        paid_to: paidTo || '',
        bill_number: billNumber || '',
        receipt_url: receiptUrl || '',
        description: description || '',
        festival: festival || '',
        payment_method: paymentMethod || '',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      fallbackFestivalExpenses.unshift(entry);
      return res.status(201).json({ success: true, message: 'Expense recorded', data: normalize(entry) });
    }

    const {
      expenseTitle,
      category,
      amount,
      expenseDate,
      paidTo,
      billNumber,
      receiptUrl,
      description,
      festival,
      paymentMethod,
    } = req.body;

    const result = await query(
      `INSERT INTO festival_expenses
      (expense_title, category, amount, expense_date, paid_to, bill_number, receipt_url, description, festival, payment_method, created_by, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
      [expenseTitle || '', category || '', Number(amount || 0), expenseDate || null, paidTo || '', billNumber || '', receiptUrl || '', description || '', festival || '', paymentMethod || '', req.user?.id || null]
    );

    const created = await query('SELECT * FROM festival_expenses WHERE id = ? LIMIT 1', [result.insertId]);
    res.status(201).json({ success: true, message: 'Expense recorded', data: normalize(created[0]) });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.updateFestivalExpense = async (req, res) => {
  try {
    if (!isMongoConnected()) {
      const current = fallbackFestivalExpenses.find((entry) => String(entry.id) === String(req.params.id));
      if (!current) return res.status(404).json({ success: false, message: 'Expense not found' });
      Object.assign(current, {
        expense_title: req.body.expenseTitle ?? current.expense_title,
        category: req.body.category ?? current.category,
        amount: Number(req.body.amount ?? current.amount),
        expense_date: req.body.expenseDate ?? current.expense_date,
        paid_to: req.body.paidTo ?? current.paid_to,
        bill_number: req.body.billNumber ?? current.bill_number,
        receipt_url: req.body.receiptUrl ?? current.receipt_url,
        description: req.body.description ?? current.description,
        festival: req.body.festival ?? current.festival,
        payment_method: req.body.paymentMethod ?? current.payment_method,
        updated_at: new Date().toISOString(),
      });
      return res.json({ success: true, message: 'Expense updated', data: normalize(current) });
    }

    const rows = await query('SELECT * FROM festival_expenses WHERE id = ? LIMIT 1', [req.params.id]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'Expense not found' });

    const current = rows[0];
    const incoming = { ...current, ...req.body };

    await query(
      `UPDATE festival_expenses SET
        expense_title = ?, category = ?, amount = ?, expense_date = ?, paid_to = ?, bill_number = ?, receipt_url = ?, description = ?, festival = ?, payment_method = ?, updated_at = NOW()
       WHERE id = ?`,
      [incoming.expense_title || '', incoming.category || '', Number(incoming.amount || 0), incoming.expense_date || null, incoming.paid_to || '', incoming.bill_number || '', incoming.receipt_url || '', incoming.description || '', incoming.festival || '', incoming.payment_method || '', req.params.id]
    );

    const updated = await query('SELECT * FROM festival_expenses WHERE id = ? LIMIT 1', [req.params.id]);
    res.json({ success: true, message: 'Expense updated', data: normalize(updated[0]) });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.deleteFestivalExpense = async (req, res) => {
  try {
    if (!isMongoConnected()) {
      const idx = fallbackFestivalExpenses.findIndex((entry) => String(entry.id) === String(req.params.id));
      if (idx >= 0) fallbackFestivalExpenses.splice(idx, 1);
      return res.json({ success: true, message: 'Expense deleted' });
    }

    await query('DELETE FROM festival_expenses WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Expense deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

exports.getFestivalExpenseDashboard = async (req, res) => {
  try {
    if (!isMongoConnected()) {
      const totalCollection = fallbackFestivalExpenses.reduce((sum, entry) => sum + Number(entry.amount || 0), 0);
      const totalExpenses = fallbackFestivalExpenses.reduce((sum, entry) => sum + Number(entry.amount || 0), 0);
      return res.json({
        success: true,
        data: {
          totalCollection,
          totalExpenses,
          currentBalance: totalCollection - totalExpenses,
          pendingCollection: 0,
          pendingExpenses: totalExpenses,
        },
      });
    }

    const collection = await query(`SELECT COALESCE(SUM(amount),0) AS total FROM donations WHERE status = 'Approved'`);
    const expense = await query(`SELECT COALESCE(SUM(amount),0) AS total FROM festival_expenses`);
    const pendingCollection = await query(`SELECT COALESCE(SUM(amount),0) AS total FROM donations WHERE status = 'Pending'`);
    const pendingExpenses = await query(`SELECT COALESCE(SUM(amount),0) AS total FROM festival_expenses`);

    const totalCollection = Number(collection[0].total || 0);
    const totalExpenses = Number(expense[0].total || 0);
    res.json({
      success: true,
      data: {
        totalCollection,
        totalExpenses,
        currentBalance: totalCollection - totalExpenses,
        pendingCollection: Number(pendingCollection[0].total || 0),
        pendingExpenses: Number(pendingExpenses[0].total || 0),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
