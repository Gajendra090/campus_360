const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const { uploadSubmission } = require('../middleware/uploadMiddleware');
const {
  submitAssignment,
  getMySubmission,
  getSubmissionsForAssignment,
  gradeSubmission,
  downloadSubmissionFile,
} = require('../controllers/submissionController');

// All submission routes require authenticated session
router.use(protect);

// 1. Download submitted solution file (safe stream)
router.get('/download/:filename', downloadSubmissionFile);

// 2. Student: view own submission for an assignment
router.get('/my-submission/:assignmentId', authorize('student'), getMySubmission);

// 3. Student: submit homework for an assignment
router.post(
  '/:assignmentId',
  authorize('student'),
  uploadSubmission.array('files', 5),
  submitAssignment
);

// 4. Faculty / HOD / Admin: list all submissions for an assignment
router.get(
  '/assignment/:assignmentId',
  authorize('faculty', 'hod', 'admin'),
  getSubmissionsForAssignment
);

// 5. Faculty / HOD / Admin: grade student submission & provide feedback
router.post(
  '/grade/:submissionId',
  authorize('faculty', 'hod', 'admin'),
  gradeSubmission
);

module.exports = router;
