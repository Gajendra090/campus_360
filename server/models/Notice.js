const mongoose = require('mongoose');

// =============================================================================
// Notice Schema: Official Circulars & College Announcements for Campus360
// Shree Devi Institute of Technology (SDIT), Mangalore
// Supports Audience Scoping (Roles, Depts, Sems, Secs), Expiration & Pinned Banners
// =============================================================================

const noticeAttachmentSchema = new mongoose.Schema(
  {
    fileName: {
      type: String,
      required: [true, 'File name is required'],
      trim: true,
    },
    originalName: {
      type: String,
      required: [true, 'Original file name is required'],
      trim: true,
    },
    fileUrl: {
      type: String,
      required: [true, 'File URL or path is required'],
      trim: true,
    },
    fileSize: {
      type: Number,
      default: 0,
    },
    mimeType: {
      type: String,
      default: 'application/pdf',
    },
  },
  { _id: true }
);

const noticeAuditSchema = new mongoose.Schema(
  {
    action: {
      type: String,
      enum: ['created', 'updated', 'published', 'archived', 'pinned', 'unpinned', 'deleted'],
      required: true,
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    performedAt: {
      type: Date,
      default: Date.now,
    },
    details: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { _id: true }
);

const noticeSchema = new mongoose.Schema(
  {
    // Circular subject / headline
    title: {
      type: String,
      required: [true, 'Please provide a notice title'],
      trim: true,
      maxlength: [200, 'Notice title cannot exceed 200 characters'],
    },

    // Rich notice text / official circular content
    content: {
      type: String,
      required: [true, 'Please provide circular content'],
      trim: true,
      maxlength: [10000, 'Circular content cannot exceed 10,000 characters'],
    },

    // Notice category classification
    category: {
      type: String,
      enum: {
        values: [
          'academic',
          'examination',
          'event',
          'sports',
          'administrative',
          'urgent_alert',
          'general',
        ],
        message: '{VALUE} is not a supported notice category',
      },
      default: 'general',
      index: true,
    },

    // Priority level
    priority: {
      type: String,
      enum: {
        values: ['low', 'normal', 'high', 'urgent'],
        message: '{VALUE} is not a valid priority level',
      },
      default: 'normal',
      index: true,
    },

    // Anchors notice at the top of boards
    isPinned: {
      type: Boolean,
      default: false,
      index: true,
    },

    // -------------------------------------------------------------
    // Audience Targeting Matrix
    // -------------------------------------------------------------
    targetRoles: {
      type: [String],
      enum: ['student', 'faculty', 'hod', 'admin', 'all'],
      default: ['all'],
    },

    targetDepartments: {
      type: [String],
      enum: [
        'CSE',
        'ISE',
        'AIML',
        'ECE',
        'ME',
        'CIVIL',
        'MBA',
        'MCA',
        'BASIC',
        'ADMIN',
        'ALL',
      ],
      default: ['ALL'],
      uppercase: true,
    },

    // Target Semesters: Empty array means all semesters 1-8
    targetSemesters: {
      type: [Number],
      validate: {
        validator: function (sems) {
          return sems.every((s) => s >= 1 && s <= 8);
        },
        message: 'Semesters must be between 1 and 8',
      },
      default: [],
    },

    // Target Sections: ['A', 'B', 'C', 'ALL']
    targetSections: {
      type: [String],
      enum: ['A', 'B', 'C', 'ALL'],
      default: ['ALL'],
      uppercase: true,
    },

    // Staff member who published this circular
    publishedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Publisher reference is required'],
      index: true,
    },

    // Publication lifecycle status
    status: {
      type: String,
      enum: {
        values: ['draft', 'published', 'archived'],
        message: '{VALUE} is not a valid notice status',
      },
      default: 'published',
      index: true,
    },

    // Publication & Expiry Timestamps
    publishedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },

    effectiveDate: {
      type: Date,
      default: Date.now,
    },

    expiresAt: {
      type: Date,
      default: null,
      index: true,
    },

    // Secure attachments (e.g. Official Signed PDF Circulars, Event Brochures)
    attachments: [noticeAttachmentSchema],

    // Read engagement analytics
    viewsCount: {
      type: Number,
      default: 0,
      min: 0,
    },

    viewedBy: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],

    // Publisher Audit Trail
    auditLog: [noticeAuditSchema],
  },
  {
    timestamps: true,
  }
);

// Virtual: Check if notice is expired
noticeSchema.virtual('isExpired').get(function () {
  if (!this.expiresAt) return false;
  return new Date() > this.expiresAt;
});

// Virtual: Check if notice is currently active and visible
noticeSchema.virtual('isActive').get(function () {
  if (this.status !== 'published') return false;
  if (this.expiresAt && new Date() > this.expiresAt) return false;
  return true;
});

// Pre-save hook: auto-archive expired notices if past expiry date
noticeSchema.pre('save', function () {
  if (this.expiresAt && new Date() > this.expiresAt && this.status === 'published') {
    this.status = 'archived';
  }
});

// =============================================================================
// Static Helper Methods
// =============================================================================

/**
 * 1. archiveExpiredNotices: Batch archives all past-due notices
 */
noticeSchema.statics.archiveExpiredNotices = async function () {
  const now = new Date();
  const result = await this.updateMany(
    {
      status: 'published',
      expiresAt: { $ne: null, $lte: now },
    },
    {
      $set: { status: 'archived' },
    }
  );
  return result;
};

/**
 * 2. isUserTargeted: Evaluates whether a specific user object matches audience scope
 */
noticeSchema.statics.isUserTargeted = function (notice, user) {
  if (!notice || !user) return false;
  if (user.role === 'admin') return true;

  // Check Role
  const roleMatch =
    notice.targetRoles.includes('all') || notice.targetRoles.includes(user.role);
  if (!roleMatch) return false;

  // Check Department
  const deptMatch =
    notice.targetDepartments.includes('ALL') ||
    notice.targetDepartments.includes(user.department);
  if (!deptMatch) return false;

  // For students, check semester and section
  if (user.role === 'student') {
    if (
      notice.targetSemesters &&
      notice.targetSemesters.length > 0 &&
      user.semester &&
      !notice.targetSemesters.includes(user.semester)
    ) {
      return false;
    }

    if (
      notice.targetSections &&
      !notice.targetSections.includes('ALL') &&
      user.section &&
      !notice.targetSections.includes(user.section)
    ) {
      return false;
    }
  }

  return true;
};

/**
 * 3. buildTargetQuery: Generates a MongoDB query matching notices accessible to user
 */
noticeSchema.statics.buildTargetQuery = function (user, includeExpired = false) {
  const query = { status: 'published' };

  if (!includeExpired) {
    const now = new Date();
    query.$or = [{ expiresAt: null }, { expiresAt: { $gt: now } }];
  }

  if (user.role === 'admin') {
    return query;
  }

  const andConditions = [];

  // 1. Role condition
  andConditions.push({
    targetRoles: { $in: ['all', user.role] },
  });

  // 2. Department condition
  andConditions.push({
    targetDepartments: { $in: ['ALL', user.department] },
  });

  // 3. Student semester & section condition
  if (user.role === 'student') {
    if (user.semester) {
      andConditions.push({
        $or: [{ targetSemesters: { $size: 0 } }, { targetSemesters: user.semester }],
      });
    }

    if (user.section) {
      andConditions.push({
        targetSections: { $in: ['ALL', user.section] },
      });
    }
  }

  query.$and = andConditions;
  return query;
};

// Compound Indexes for high-performance circular queries
noticeSchema.index({ status: 1, isPinned: -1, publishedAt: -1 });
noticeSchema.index({ targetDepartments: 1, status: 1 });
noticeSchema.index({ targetRoles: 1, status: 1 });
noticeSchema.index({ expiresAt: 1, status: 1 });

const Notice = mongoose.model('Notice', noticeSchema);

module.exports = Notice;
