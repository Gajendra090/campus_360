const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const {
  getAssignedCourses,
  getAssessmentSheet,
  saveDraft,
  submitMarksToHod,
  approveMarks,
  rejectMarks,
  publishMarks,
  unpublishMarks,
  deleteMarksSheet,
  getMyResults,
  getDepartmentAnalytics,
  getConsolidatedRegister,
} = require('../controllers/marksController');

// All marks routes require active JWT authentication
router.use(protect);

// 1. Student Personal Marks & VTU Exam Eligibility
router.get('/my-results', getMyResults);

// 2. Fetch courses authorized for marks entry (Faculty/HOD/Admin)
router.get(
  '/assigned-courses',
  authorize('faculty', 'hod', 'admin'),
  getAssignedCourses
);

// 3. Fetch or auto-initialize IA assessment sheet for a course offering
router.get(
  '/sheet',
  authorize('faculty', 'hod', 'admin'),
  getAssessmentSheet
);

// 4. Save / update student marks & auto-compute Best-of-Two totals (Faculty only)
router.post(
  '/save-draft',
  authorize('faculty'),
  saveDraft
);

// 5. Submit assessment sheet (kept for backward compatibility)
router.post(
  '/submit',
  authorize('faculty'),
  submitMarksToHod
);

// 6. Legacy HOD / Admin approval endpoints (disabled when faculty-only workflow is active)
router.post(
  '/approve',
  authorize('hod', 'admin'),
  approveMarks
);

router.post(
  '/reject',
  authorize('hod', 'admin'),
  rejectMarks
);

// 7. Faculty publishes marks directly to student portal (no HOD/Admin approval required)
router.post(
  '/publish',
  authorize('faculty'),
  publishMarks
);

// 8. Faculty unpublishes marks back to draft
router.post(
  '/unpublish',
  authorize('faculty'),
  unpublishMarks
);

// 9. Faculty deletes/resets an assessment sheet
router.delete(
  '/sheet/:sheetId',
  authorize('faculty'),
  deleteMarksSheet
);

// 9. Department CIE Analytics & Failure Register
router.get(
  '/department-analytics',
  authorize('hod', 'admin'),
  getDepartmentAnalytics
);

// 10. Consolidated VTU IA Marks Register & Form-A Generator
router.get(
  '/consolidated-register',
  authorize('faculty', 'hod', 'admin'),
  getConsolidatedRegister
);

module.exports = router;
