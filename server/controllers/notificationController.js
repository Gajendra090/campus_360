const Notification = require('../models/Notification');
const User = require('../models/User');

// =============================================================================
// 1. GET /api/notifications (List User Notifications)
// =============================================================================
exports.getMyNotifications = async (req, res) => {
  try {
    const { unreadOnly, type, limit = 50 } = req.query;

    const query = { recipient: req.user._id };

    if (unreadOnly === 'true' || unreadOnly === true) {
      query.isRead = false;
    }

    if (type && type !== 'ALL') {
      query.type = type;
    }

    const notifications = await Notification.find(query)
      .populate('sender', 'name email role department')
      .populate('notice', 'title category priority')
      .populate('assignment', 'title dueDate maxMarks')
      .sort({ createdAt: -1 })
      .limit(Number(limit));

    const unreadCount = await Notification.getUnreadCount(req.user._id);

    res.status(200).json({
      success: true,
      unreadCount,
      count: notifications.length,
      data: notifications,
    });
  } catch (error) {
    console.error('Error fetching notifications:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve notifications.',
      error: error.message,
    });
  }
};

// =============================================================================
// 2. GET /api/notifications/unread-count (Unread Bell Count Badge)
// =============================================================================
exports.getUnreadCount = async (req, res) => {
  try {
    const count = await Notification.getUnreadCount(req.user._id);

    res.status(200).json({
      success: true,
      count,
    });
  } catch (error) {
    console.error('Error fetching unread count:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve unread notification count.',
      error: error.message,
    });
  }
};

// =============================================================================
// 3. PATCH /api/notifications/:id/read (Mark Single Notification as Read)
// =============================================================================
exports.markAsRead = async (req, res) => {
  try {
    const notification = await Notification.findOne({
      _id: req.params.id,
      recipient: req.user._id,
    });

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found.',
      });
    }

    notification.isRead = true;
    notification.readAt = new Date();
    await notification.save();

    const unreadCount = await Notification.getUnreadCount(req.user._id);

    res.status(200).json({
      success: true,
      message: 'Notification marked as read.',
      unreadCount,
      data: notification,
    });
  } catch (error) {
    console.error('Error marking notification as read:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update notification status.',
      error: error.message,
    });
  }
};

// =============================================================================
// 4. PATCH /api/notifications/read-all (Mark All Notifications as Read)
// =============================================================================
exports.markAllAsRead = async (req, res) => {
  try {
    await Notification.markAllAsRead(req.user._id);

    res.status(200).json({
      success: true,
      message: 'All notifications marked as read.',
      unreadCount: 0,
    });
  } catch (error) {
    console.error('Error marking all notifications as read:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to mark notifications as read.',
      error: error.message,
    });
  }
};

// =============================================================================
// 5. DELETE /api/notifications/:id (Delete Notification)
// =============================================================================
exports.deleteNotification = async (req, res) => {
  try {
    const notification = await Notification.findOneAndDelete({
      _id: req.params.id,
      recipient: req.user._id,
    });

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found.',
      });
    }

    const unreadCount = await Notification.getUnreadCount(req.user._id);

    res.status(200).json({
      success: true,
      message: 'Notification removed.',
      unreadCount,
    });
  } catch (error) {
    console.error('Error deleting notification:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete notification.',
      error: error.message,
    });
  }
};

// =============================================================================
// 6. POST /api/notifications/broadcast (Admin / HOD Manual Broadcast Alert)
// =============================================================================
exports.broadcastNotification = async (req, res) => {
  try {
    // Only Admin or HOD can initiate manual broadcasts
    if (req.user.role !== 'admin' && req.user.role !== 'hod') {
      return res.status(403).json({
        success: false,
        message: 'Access denied: Only Admin and HOD can broadcast notifications.',
      });
    }

    const {
      title,
      message,
      type = 'system',
      targetRoles = ['all'],
      targetDepartments = ['ALL'],
      link = '',
    } = req.body;

    if (!title || !message) {
      return res.status(400).json({
        success: false,
        message: 'Title and message are required for notification broadcast.',
      });
    }

    const userQuery = { isActive: { $ne: false } };

    if (!targetRoles.includes('all')) {
      userQuery.role = { $in: targetRoles };
    }

    if (req.user.role === 'hod') {
      userQuery.department = req.user.department;
    } else if (!targetDepartments.includes('ALL')) {
      userQuery.department = { $in: targetDepartments };
    }

    const targetUsers = await User.find(userQuery).select('_id');

    if (targetUsers.length === 0) {
      return res.status(200).json({
        success: true,
        message: 'No users matched the broadcast criteria.',
        dispatchedCount: 0,
      });
    }

    const dedupPrefix = `broadcast_${Date.now()}_${Math.random().toString(36).substring(7)}`;

    const notifDocs = targetUsers.map((u) => ({
      recipient: u._id,
      sender: req.user._id,
      title: title.trim(),
      message: message.trim(),
      type,
      link,
      dedupKey: `${dedupPrefix}_${u._id}`,
    }));

    await Notification.insertMany(notifDocs, { ordered: false });

    res.status(201).json({
      success: true,
      message: `Notification broadcast dispatched to ${targetUsers.length} user(s).`,
      dispatchedCount: targetUsers.length,
    });
  } catch (error) {
    console.error('Error broadcasting notification:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to broadcast notification.',
      error: error.message,
    });
  }
};
