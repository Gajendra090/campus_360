const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const {
  getAssignedCourses,
  getStudentsForMarking,
  markAttendance,
  getSessionAttendance,
  getMyAttendance,
  getClassSummary,
  getShortageList,
  correctAttendanceRecord,
  getDepartmentOverview,
  getMonthlyRegister,
} = require('../controllers/attendanceController');

// All attendance routes require JWT authentication
router.use(protect);

// 1. Student Personal Attendance Portal (accessible to student, faculty, hod, admin)
router.get('/my-attendance', getMyAttendance);

// 2. Fetch courses authorized for attendance marking
router.get(
  '/assigned-courses',
  authorize('faculty', 'hod', 'admin'),
  getAssignedCourses
);

// 3. Fetch students in a class with current period status for fast marking
router.get(
  '/students-for-marking',
  authorize('faculty', 'hod', 'admin'),
  getStudentsForMarking
);

// 4. Batch mark attendance for a class lecture session (Atomic Upsert)
router.post(
  '/mark',
  authorize('faculty', 'hod', 'admin'),
  markAttendance
);

// 5. Fetch attendance records for a specific date and period session
router.get(
  '/session',
  authorize('faculty', 'hod', 'admin'),
  getSessionAttendance
);

// 6. Consolidated class attendance summary & registers
router.get(
  '/class-summary',
  authorize('faculty', 'hod', 'admin'),
  getClassSummary
);

// 7. VTU Shortage List (< 75%) with recovery calculations
router.get(
  '/shortage',
  authorize('faculty', 'hod', 'admin'),
  getShortageList
);

// 8. Correct attendance record with audit trail
router.put(
  '/record/:id',
  authorize('faculty', 'hod', 'admin'),
  correctAttendanceRecord
);

// 9. Department & Executive Attendance Overview (Admin & HOD)
router.get(
  '/overview',
  authorize('hod', 'admin'),
  getDepartmentOverview
);

// 10. Official VTU Form B Monthly Register Matrix (Admin & HOD)
router.get(
  '/monthly-register',
  authorize('faculty', 'hod', 'admin'),
  getMonthlyRegister
);

module.exports = router;
