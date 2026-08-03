const express = require('express');
const router = express.Router();
const {
  getFestivalExpenses,
  createFestivalExpense,
  updateFestivalExpense,
  deleteFestivalExpense,
  getFestivalExpenseDashboard,
} = require('../controllers/festivalExpenseController');
const { protect, authorize } = require('../middleware/auth');

const adminRoles = ['Super Admin', 'Finance Admin', 'Committee'];

router.get('/dashboard', protect, authorize(...adminRoles), getFestivalExpenseDashboard);
router.route('/')
  .get(protect, authorize(...adminRoles), getFestivalExpenses)
  .post(protect, authorize(...adminRoles), createFestivalExpense);

router.route('/:id')
  .put(protect, authorize(...adminRoles), updateFestivalExpense)
  .delete(protect, authorize(...adminRoles), deleteFestivalExpense);

module.exports = router;
