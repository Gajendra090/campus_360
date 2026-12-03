const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const { uploadAssignment } = require('../middleware/uploadMiddleware');
const {
  createAssignment,
  getAssignments,
  getAssignmentById,
  updateAssignment,
  deleteAssignment,
  downloadAttachment,
} = require('../controllers/assignmentController');

// All assignment routes require authenticated session
router.use(protect);

// 1. Download attachment (must precede /:id)
router.get('/download/:filename', downloadAttachment);

// 2. Collection endpoints
router
  .route('/')
  .get(getAssignments)
  .post(
    authorize('faculty', 'hod', 'admin'),
    uploadAssignment.array('attachments', 5),
    createAssignment
  );

// 3. Single resource endpoints
router
  .route('/:id')
  .get(getAssignmentById)
  .put(
    authorize('faculty', 'hod', 'admin'),
    uploadAssignment.array('attachments', 5),
    updateAssignment
  )
  .delete(authorize('faculty', 'hod', 'admin'), deleteAssignment);

module.exports = router;
