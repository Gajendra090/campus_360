const express = require('express');
const router = express.Router();

const {
  getTimetables,
  getTimetableByClass,
  getTimetableById,
  createTimetable,
  addOrUpdateSlot,
  deleteSlot,
  deleteTimetable,
  checkConflictAPI,
  getFacultySchedule,
  getStudentSchedule,
  autoGenerateTimetable,
} = require('../controllers/timetableController');

const { protect, authorize } = require('../middleware/authMiddleware');

// All timetable endpoints require user authentication
router.use(protect);

// 1. Personalized Views
router.get('/my-teaching-schedule', authorize('faculty', 'hod', 'admin'), getFacultySchedule);
router.get('/my-schedule', getStudentSchedule);
router.get('/faculty/:facultyId', getFacultySchedule);

// 2. Class-specific and Master Queries
router.get('/class', getTimetableByClass);
router.get('/', getTimetables);
router.get('/:id', getTimetableById);

// 3. Real-Time Conflict Detection Check
router.post('/check-conflict', checkConflictAPI);

// 4. Timetable Management (Admin & HOD)
router.post('/auto-generate', authorize('admin', 'hod'), autoGenerateTimetable);
router.post('/', authorize('admin', 'hod'), createTimetable);
router.post('/:id/slots', authorize('admin', 'hod'), addOrUpdateSlot);
router.delete('/:id/slots/:slotId', authorize('admin', 'hod'), deleteSlot);

// 5. Admin Specific Actions
router.delete('/:id', authorize('admin'), deleteTimetable);

module.exports = router;
