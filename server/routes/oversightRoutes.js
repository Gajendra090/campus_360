const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const {
  getOversightStats,
  getComplianceTracking,
  getSubmissionRegister,
} = require('../controllers/oversightController');

// All oversight endpoints require authenticated access
router.use(protect);

// 1. KPI Stats & Department Breakdown (HOD & Admin)
router.get('/stats', authorize('hod', 'admin'), getOversightStats);

// 2. Assignment Compliance Tracking (HOD & Admin)
router.get('/compliance', authorize('hod', 'admin'), getComplianceTracking);

// 3. Consolidated Submission Register (HOD, Admin, Faculty)
router.get('/register/:assignmentId', authorize('hod', 'admin', 'faculty'), getSubmissionRegister);

module.exports = router;
