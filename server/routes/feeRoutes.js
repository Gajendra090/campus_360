const express = require('express');
const router = express.Router();
const {
  getMyFeeDetails,
  processStudentOnlinePayment,
  getFeeOverview,
  getStudentsForFeeAssignment,
  assignIndividualFee,
  assignBulkFee,
  modifyIndividualFee,
  applyScholarshipConcession,
  recordManualOfflinePayment,
} = require('../controllers/feeController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.use(protect);

// Student Routes (strictly scoped to req.user._id)
router.get('/my-fee', authorize('student'), getMyFeeDetails);
router.post('/pay', authorize('student'), processStudentOnlinePayment);

// Admin / HOD Financial Routes
router.get('/overview', authorize('admin', 'hod'), getFeeOverview);
router.get('/students', authorize('admin'), getStudentsForFeeAssignment);
router.post('/assign-individual', authorize('admin'), assignIndividualFee);
router.post('/assign-bulk', authorize('admin'), assignBulkFee);
router.put('/modify/:paymentRecordId', authorize('admin'), modifyIndividualFee);
router.post('/scholarship', authorize('admin'), applyScholarshipConcession);
router.post('/manual-record', authorize('admin'), recordManualOfflinePayment);

module.exports = router;
