const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const {
  getMyNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  broadcastNotification,
} = require('../controllers/notificationController');

// All notification routes require authenticated session
router.use(protect);

// 1. Direct user alerts & bell badge endpoints
router.get('/', getMyNotifications);
router.get('/unread-count', getUnreadCount);
router.patch('/read-all', markAllAsRead);

// 2. Single alert operations
router.patch('/:id/read', markAsRead);
router.delete('/:id', deleteNotification);

// 3. Admin / HOD broadcast
router.post('/broadcast', authorize('admin', 'hod'), broadcastNotification);

module.exports = router;
