const express = require('express');
const router = express.Router();
const { 
  registerVolunteer, 
  getMyRegistrations, 
  getFestivalVolunteers, 
  updateVolunteer 
} = require('../controllers/volunteerController');
const { protect, authorize } = require('../middleware/auth');

const coordinatorRoles = ['Super Admin', 'Volunteer Coordinator', 'Committee'];

router.post('/register', protect, registerVolunteer);
router.get('/my-registrations', protect, getMyRegistrations);

router.get('/festival/:festivalId', protect, authorize(...coordinatorRoles), getFestivalVolunteers);
router.put('/:id', protect, authorize(...coordinatorRoles), updateVolunteer);

module.exports = router;
