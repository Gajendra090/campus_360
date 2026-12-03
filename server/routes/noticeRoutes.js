const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const { uploadNotice } = require('../middleware/uploadMiddleware');
const {
  createNotice,
  getNotices,
  getNoticeById,
  updateNotice,
  deleteNotice,
  downloadNoticeAttachment,
  getNoticeAuditTrail,
} = require('../controllers/noticeController');

// All notice routes require valid session token
router.use(protect);

// 1. Download circular attachment (must precede /:id)
router.get('/download/:filename', downloadNoticeAttachment);

// 2. Collection endpoints
router
  .route('/')
  .get(getNotices)
  .post(
    authorize('admin', 'hod', 'faculty'),
    uploadNotice.array('files', 5),
    createNotice
  );

// 3. Publisher Audit Trail (Admin and HOD scrutiny)
router.get('/:id/audit-trail', authorize('admin', 'hod'), getNoticeAuditTrail);

// 4. Single resource endpoints
router
  .route('/:id')
  .get(getNoticeById)
  .put(
    authorize('admin', 'hod', 'faculty'),
    uploadNotice.array('files', 5),
    updateNotice
  )
  .delete(authorize('admin', 'hod', 'faculty'), deleteNotice);

module.exports = router;
