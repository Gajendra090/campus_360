const mongoose = require('mongoose');

// =============================================================================
// Notification Schema: Real-Time Alerts & Notification Bell for Campus360
// Shree Devi Institute of Technology (SDIT), Mangalore
// Supports System Broadcasts, Read Receipts, Deep Linking & Anti-Duplication Keys
// =============================================================================

const notificationSchema = new mongoose.Schema(
  {
    // The user who receives this notification
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Notification recipient is required'],
      index: true,
    },

    // The staff member who triggered this, or null for automated system events
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },

    // Short headline (e.g. "CIE-1 Timetable Announced", "Assignment Graded")
    title: {
      type: String,
      required: [true, 'Please provide a notification title'],
      trim: true,
      maxlength: [150, 'Title cannot exceed 150 characters'],
    },

    // Detailed message body or preview
    message: {
      type: String,
      required: [true, 'Please provide a notification message'],
      trim: true,
      maxlength: [1000, 'Message cannot exceed 1000 characters'],
    },

    // Classification of notification
    type: {
      type: String,
      enum: {
        values: [
          'notice',
          'assignment',
          'attendance_alert',
          'marks_published',
          'system',
          'urgent_alert',
          'event',
        ],
        message: '{VALUE} is not a valid notification type',
      },
      default: 'notice',
      index: true,
    },

    // Deep link references for direct navigation
    notice: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Notice',
      default: null,
    },

    assignment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Assignment',
      default: null,
    },

    event: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Event',
      default: null,
    },

    link: {
      type: String,
      trim: true,
      default: '',
    },

    // Read Receipt Status
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },

    readAt: {
      type: Date,
      default: null,
    },

    // Anti-duplication idempotency key (e.g. `notice_<noticeId>_user_<userId>`)
    // Prevents accidental multiple broadcasts for the same notice or event
    dedupKey: {
      type: String,
      trim: true,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Pre-save hook: Automatically record read timestamp when status changes to read
notificationSchema.pre('save', function () {
  if (this.isRead && !this.readAt) {
    this.readAt = new Date();
  } else if (!this.isRead) {
    this.readAt = null;
  }
});

// =============================================================================
// Static Helper Methods
// =============================================================================

/**
 * 1. getUnreadCount: Rapid retrieval of unread notifications count for bell badge
 */
notificationSchema.statics.getUnreadCount = async function (recipientId) {
  return await this.countDocuments({
    recipient: recipientId,
    isRead: false,
  });
};

/**
 * 2. markAllAsRead: Marks all unread alerts for a user as read
 */
notificationSchema.statics.markAllAsRead = async function (recipientId) {
  const now = new Date();
  return await this.updateMany(
    {
      recipient: recipientId,
      isRead: false,
    },
    {
      $set: { isRead: true, readAt: now },
    }
  );
};

// =============================================================================
// Compound Indexes
// =============================================================================

// High-speed bell drawer queries
notificationSchema.index({ recipient: 1, isRead: 1, createdAt: -1 });

// Idempotency constraint: Prevent duplicate notifications per recipient for unique events
notificationSchema.index(
  { recipient: 1, dedupKey: 1 },
  { unique: true, partialFilterExpression: { dedupKey: { $type: 'string' } } }
);

const Notification = mongoose.model('Notification', notificationSchema);

module.exports = Notification;
