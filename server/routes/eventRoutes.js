const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const {
  createEvent,
  getEvents,
  getEventById,
  updateEvent,
  deleteEvent,
  registerForEvent,
  cancelRegistration,
  getEventParticipants,
  markEventAttendance,
  getEventStats,
  getMyRegistrations,
} = require('../controllers/eventController');

// All event routes require valid session token
router.use(protect);

// 1. Student Personal Registrations
router.get('/my-registrations', authorize('student'), getMyRegistrations);

// 2. Collection endpoints
router
  .route('/')
  .get(getEvents)
  .post(authorize('admin', 'hod', 'faculty'), createEvent);

// 3. Single resource endpoints
router
  .route('/:id')
  .get(getEventById)
  .put(authorize('admin', 'hod', 'faculty'), updateEvent)
  .delete(authorize('admin', 'hod', 'faculty'), deleteEvent);

// 4. Registration endpoints
router
  .route('/:id/register')
  .post(authorize('student'), registerForEvent)
  .delete(authorize('student'), cancelRegistration);

// 5. Coordinator Management & Scrutiny endpoints
router.get(
  '/:id/participants',
  authorize('admin', 'hod', 'faculty'),
  getEventParticipants
);

router.patch(
  '/:id/attendance',
  authorize('admin', 'hod', 'faculty'),
  markEventAttendance
);

router.get(
  '/:id/stats',
  authorize('admin', 'hod', 'faculty'),
  getEventStats
);

module.exports = router;
