const express = require('express');
const router = express.Router();
const {
  createEvent,
  getEvents,
  getEventById,
  updateEvent,
  deleteEvent,
  registerForEvent,
  cancelRegistration,
  markAttendance,
  getUpcomingEvents,
  getMyRegistrations
} = require('../controllers/eventController');
const { protect, authorize } = require('../middleware/auth');

// Public routes
router.get('/', getEvents);
router.get('/upcoming', getUpcomingEvents);

// IMPORTANT: Named routes MUST come before /:id to avoid 'my-registrations' being cast as ObjectId
router.get('/my-registrations', protect, getMyRegistrations);

router.get('/:id', getEventById);

// Registration routes
router.route('/:id/register')
  .post(protect, registerForEvent)
  .delete(protect, cancelRegistration);

// Admin routes
router.post('/', protect, authorize('Super Admin', 'Festival Admin', 'Media Admin', 'Committee'), createEvent);
router.route('/:id')
  .put(protect, authorize('Super Admin', 'Festival Admin', 'Media Admin', 'Committee'), updateEvent)
  .delete(protect, authorize('Super Admin', 'Festival Admin'), deleteEvent);

// Attendance marking
router.put('/:id/attendees/:userId', protect, authorize('Super Admin', 'Festival Admin', 'Volunteer Coordinator'), markAttendance);

module.exports = router;
