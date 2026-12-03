const express = require('express');
const router = express.Router();
const {
  getMyBacklogs,
  getStudentBacklogs,
  getBacklogOverview,
  createBacklog,
  recordAttempt,
  clearBacklog,
} = require('../controllers/backlogController');
const { protect, authorize } = require('../middleware/authMiddleware');

// All backlog routes require authentication
router.use(protect);

// Student Route
router.get('/my-backlogs', authorize('student'), getMyBacklogs);

// Admin / HOD Overview & Management Routes
router.get('/overview', authorize('admin', 'hod'), getBacklogOverview);
router.get('/student/:id', authorize('admin', 'hod', 'faculty'), getStudentBacklogs);
router.post('/', authorize('admin', 'hod'), createBacklog);
router.post('/:id/attempt', authorize('admin', 'hod'), recordAttempt);
router.patch('/:id/clear', authorize('admin', 'hod'), clearBacklog);

module.exports = router;
