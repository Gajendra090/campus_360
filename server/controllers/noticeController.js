const path = require('path');
const fs = require('fs');
const Notice = require('../models/Notice');
const Notification = require('../models/Notification');
const User = require('../models/User');
const { UPLOADS_BASE_DIR } = require('../middleware/uploadMiddleware');
const { escapeRegex } = require('../middleware/mongoSanitize');

/**
 * Helper to broadcast in-app notifications to all targeted users when a notice is published
 */
const broadcastNoticeNotifications = async (notice) => {
  try {
    if (notice.status !== 'published') return;

    // Build user filter query matching the notice's audience
    const userQuery = { isActive: { $ne: false } };

    // 1. Roles
    if (!notice.targetRoles.includes('all')) {
      userQuery.role = { $in: notice.targetRoles };
    }

    // 2. Departments
    if (!notice.targetDepartments.includes('ALL')) {
      userQuery.department = { $in: notice.targetDepartments };
    }

    // Fetch matching recipients (excluding the publisher to avoid self-alert)
    const matchingUsers = await User.find(userQuery).select('_id role department semester section');

    // Filter in-memory for student semester & section specificity
    const targetUsers = matchingUsers.filter((u) => {
      if (u._id.toString() === notice.publishedBy.toString()) return false;
      return Notice.isUserTargeted(notice, u);
    });

    if (targetUsers.length === 0) return;

    const notifDocs = targetUsers.map((u) => ({
      recipient: u._id,
      sender: notice.publishedBy,
      title: `Notice: ${notice.title.substring(0, 80)}`,
      message: notice.content.substring(0, 300),
      type: notice.priority === 'urgent' ? 'urgent_alert' : 'notice',
      notice: notice._id,
      link: '/notices',
      dedupKey: `notice_${notice._id}_user_${u._id}`,
    }));

    // Bulk insert with ordered: false to safely ignore duplicate key collisions
    await Notification.insertMany(notifDocs, { ordered: false }).catch((err) => {
      // Ignore 11000 duplicate key errors silently
      if (err.code !== 11000 && !err.writeErrors) {
        console.warn('Warning during notice notification broadcast:', err.message);
      }
    });
  } catch (error) {
    console.error('Error broadcasting notice notifications:', error.message);
  }
};

// =============================================================================
// 1. POST /api/notices (Create and Publish Notice)
// =============================================================================
exports.createNotice = async (req, res) => {
  try {
    const {
      title,
      content,
      category = 'general',
      priority = 'normal',
      isPinned = false,
      targetRoles,
      targetDepartments,
      targetSemesters,
      targetSections,
      status = 'published',
      expiresAt,
      effectiveDate,
    } = req.body;

    if (!title || !content) {
      if (req.files && Array.isArray(req.files)) {
        req.files.forEach((f) => fs.existsSync(f.path) && fs.unlinkSync(f.path));
      }
      return res.status(400).json({
        success: false,
        message: 'Please provide both a notice title and content.',
      });
    }

    // Role-based Department Targeting Restriction
    let parsedDepts = ['ALL'];
    if (targetDepartments) {
      parsedDepts = Array.isArray(targetDepartments)
        ? targetDepartments
        : typeof targetDepartments === 'string'
        ? targetDepartments.split(',').map((d) => d.trim().toUpperCase())
        : ['ALL'];
    }

    // HOD and Faculty are restricted to circulars for their own department (unless Admin)
    if (
      (req.user.role === 'hod' || req.user.role === 'faculty') &&
      (!parsedDepts.includes(req.user.department) || parsedDepts.includes('ALL'))
    ) {
      if (req.files && Array.isArray(req.files)) {
        req.files.forEach((f) => fs.existsSync(f.path) && fs.unlinkSync(f.path));
      }
      return res.status(403).json({
        success: false,
        message: `${req.user.role.toUpperCase()}s can only publish circulars for their own department (${req.user.department}).`,
      });
    }

    // Parse Roles
    let parsedRoles = ['all'];
    if (targetRoles) {
      parsedRoles = Array.isArray(targetRoles)
        ? targetRoles
        : typeof targetRoles === 'string'
        ? targetRoles.split(',').map((r) => r.trim().toLowerCase())
        : ['all'];
    }

    // Parse Semesters
    let parsedSemesters = [];
    if (targetSemesters) {
      parsedSemesters = Array.isArray(targetSemesters)
        ? targetSemesters.map(Number)
        : typeof targetSemesters === 'string' && targetSemesters !== 'ALL'
        ? targetSemesters.split(',').map((s) => Number(s.trim()))
        : [];
    }

    // Parse Sections
    let parsedSections = ['ALL'];
    if (targetSections) {
      parsedSections = Array.isArray(targetSections)
        ? targetSections
        : typeof targetSections === 'string'
        ? targetSections.split(',').map((sec) => sec.trim().toUpperCase())
        : ['ALL'];
    }

    // Process attached files
    const attachments = [];
    if (req.files && Array.isArray(req.files)) {
      req.files.forEach((f) => {
        attachments.push({
          fileName: f.filename,
          originalName: f.originalname,
          fileUrl: `/api/notices/download/${f.filename}`,
          fileSize: f.size,
          mimeType: f.mimetype,
        });
      });
    }

    const notice = new Notice({
      title: title.trim(),
      content: content.trim(),
      category,
      priority,
      isPinned: isPinned === 'true' || isPinned === true,
      targetRoles: parsedRoles,
      targetDepartments: parsedDepts,
      targetSemesters: parsedSemesters,
      targetSections: parsedSections,
      publishedBy: req.user._id,
      status,
      publishedAt: new Date(),
      effectiveDate: effectiveDate ? new Date(effectiveDate) : new Date(),
      expiresAt: expiresAt ? new Date(expiresAt) : null,
      attachments,
      auditLog: [
        {
          action: status === 'published' ? 'published' : 'created',
          performedBy: req.user._id,
          performedAt: new Date(),
          details: `Notice initially ${status === 'published' ? 'created & published' : 'saved as draft'} by ${req.user.name} (${req.user.role.toUpperCase()})`,
        },
      ],
    });

    await notice.save();

    const populated = await Notice.findById(notice._id).populate(
      'publishedBy',
      'name email role department collegeId'
    );

    // Broadcast notifications to targeted users if notice is published
    if (notice.status === 'published') {
      broadcastNoticeNotifications(populated);
    }

    res.status(201).json({
      success: true,
      message: 'Notice created and published successfully.',
      data: populated,
    });
  } catch (error) {
    if (req.files && Array.isArray(req.files)) {
      req.files.forEach((f) => fs.existsSync(f.path) && fs.unlinkSync(f.path));
    }
    console.error('Error creating notice:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create notice.',
      error: error.message,
    });
  }
};

// =============================================================================
// 2. GET /api/notices (List Notices with Audience Scoping & Filters)
// =============================================================================
exports.getNotices = async (req, res) => {
  try {
    // 1. Refresh expiry status across circulars
    await Notice.archiveExpiredNotices();

    const {
      category,
      priority,
      department,
      status,
      search,
      isPinned,
    } = req.query;

    let query = {};

    // 2. Role-based scoping
    if (req.user.role === 'student') {
      // Students only view active, published notices targeted at their role, department, semester, section
      query = Notice.buildTargetQuery(req.user, false);
    } else if (req.user.role === 'faculty') {
      // Faculty view notices targeted to them or published by them
      query = {
        $or: [
          Notice.buildTargetQuery(req.user, false),
          { publishedBy: req.user._id },
        ],
      };
    } else if (req.user.role === 'hod') {
      // HOD view department notices, campus-wide notices, or notices published by them
      query = {
        $or: [
          { targetDepartments: { $in: ['ALL', req.user.department] } },
          { publishedBy: req.user._id },
        ],
      };
    } else if (req.user.role === 'admin') {
      // Central admin can inspect everything
      query = {};
    }

    // 3. Additional query filters
    if (category && category !== 'ALL') query.category = category;
    if (priority && priority !== 'ALL') query.priority = priority;
    if (department && department !== 'ALL') {
      query.targetDepartments = { $in: [department.toUpperCase(), 'ALL'] };
    }
    if (status && status !== 'ALL' && req.user.role !== 'student') {
      query.status = status;
    }
    if (isPinned !== undefined && isPinned !== 'ALL') {
      query.isPinned = isPinned === 'true' || isPinned === true;
    }

    // Search filter across title and content (escaped against ReDoS)
    if (search && search.trim()) {
      const q = escapeRegex(search.trim());
      const searchCondition = {
        $or: [
          { title: { $regex: q, $options: 'i' } },
          { content: { $regex: q, $options: 'i' } },
        ],
      };
      if (query.$or) {
        query = { $and: [query, searchCondition] };
      } else {
        query = { ...query, ...searchCondition };
      }
    }

    const notices = await Notice.find(query)
      .populate('publishedBy', 'name email role department collegeId')
      .sort({ isPinned: -1, publishedAt: -1 });

    res.status(200).json({
      success: true,
      count: notices.length,
      data: notices,
    });
  } catch (error) {
    console.error('Error fetching notices:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve notices.',
      error: error.message,
    });
  }
};

// =============================================================================
// 3. GET /api/notices/:id (Get Single Notice with View Tracking)
// =============================================================================
exports.getNoticeById = async (req, res) => {
  try {
    const notice = await Notice.findById(req.params.id).populate(
      'publishedBy',
      'name email role department collegeId'
    );

    if (!notice) {
      return res.status(404).json({
        success: false,
        message: 'Notice not found.',
      });
    }

    // Audience & publication status verification for students
    if (req.user.role === 'student') {
      const isExpired = notice.expiresAt && new Date(notice.expiresAt) < new Date();
      if (
        notice.status !== 'published' ||
        isExpired ||
        !Notice.isUserTargeted(notice, req.user)
      ) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: You do not have permission to view this notice.',
        });
      }
    }

    // Increment view metrics if not viewed by user yet
    if (!notice.viewedBy.includes(req.user._id)) {
      notice.viewedBy.push(req.user._id);
      notice.viewsCount = notice.viewedBy.length;
      await notice.save();
    }

    res.status(200).json({
      success: true,
      data: notice,
    });
  } catch (error) {
    console.error('Error fetching single notice:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve notice details.',
      error: error.message,
    });
  }
};

// =============================================================================
// 4. PUT /api/notices/:id (Update Notice)
// =============================================================================
exports.updateNotice = async (req, res) => {
  try {
    const notice = await Notice.findById(req.params.id);

    if (!notice) {
      if (req.files && Array.isArray(req.files)) {
        req.files.forEach((f) => fs.existsSync(f.path) && fs.unlinkSync(f.path));
      }
      return res.status(404).json({
        success: false,
        message: 'Notice not found.',
      });
    }

    // Permission check: Admin or the original publisher
    if (req.user.role !== 'admin' && notice.publishedBy.toString() !== req.user._id.toString()) {
      if (req.files && Array.isArray(req.files)) {
        req.files.forEach((f) => fs.existsSync(f.path) && fs.unlinkSync(f.path));
      }
      return res.status(403).json({
        success: false,
        message: 'Access denied: You can only edit notices created by yourself.',
      });
    }

    const {
      title,
      content,
      category,
      priority,
      isPinned,
      targetRoles,
      targetDepartments,
      targetSemesters,
      targetSections,
      status,
      expiresAt,
      effectiveDate,
    } = req.body;

    // Publisher Audit Trail (Capture diff before mutations)
    const changes = [];
    let auditAction = 'updated';

    if (status && status !== notice.status) {
      changes.push(`Status changed from '${notice.status}' to '${status}'`);
      if (status === 'published') auditAction = 'published';
      if (status === 'archived') auditAction = 'archived';
    }
    if (isPinned !== undefined) {
      const boolPin = isPinned === 'true' || isPinned === true;
      if (boolPin !== notice.isPinned) {
        changes.push(boolPin ? 'Notice pinned to top' : 'Notice unpinned');
        auditAction = boolPin ? 'pinned' : 'unpinned';
      }
    }
    if (title && title.trim() !== notice.title) changes.push('Title modified');
    if (content && content.trim() !== notice.content) changes.push('Content revised');
    if (priority && priority !== notice.priority) changes.push(`Priority changed to ${priority}`);
    if (category && category !== notice.category) changes.push(`Category changed to ${category}`);

    if (!notice.auditLog) notice.auditLog = [];
    notice.auditLog.push({
      action: auditAction,
      performedBy: req.user._id,
      performedAt: new Date(),
      details: changes.length > 0 ? changes.join('; ') : 'Notice revised',
    });

    const previousStatus = notice.status;

    if (title) notice.title = title.trim();
    if (content) notice.content = content.trim();
    if (category) notice.category = category;
    if (priority) notice.priority = priority;
    if (isPinned !== undefined) notice.isPinned = isPinned === 'true' || isPinned === true;
    if (status) notice.status = status;
    if (expiresAt !== undefined) notice.expiresAt = expiresAt ? new Date(expiresAt) : null;
    if (effectiveDate) notice.effectiveDate = new Date(effectiveDate);

    if (targetRoles) {
      notice.targetRoles = Array.isArray(targetRoles)
        ? targetRoles
        : typeof targetRoles === 'string'
        ? targetRoles.split(',').map((r) => r.trim().toLowerCase())
        : ['all'];
    }

    if (targetDepartments) {
      notice.targetDepartments = Array.isArray(targetDepartments)
        ? targetDepartments
        : typeof targetDepartments === 'string'
        ? targetDepartments.split(',').map((d) => d.trim().toUpperCase())
        : ['ALL'];
    }

    if (targetSemesters !== undefined) {
      notice.targetSemesters = Array.isArray(targetSemesters)
        ? targetSemesters.map(Number)
        : typeof targetSemesters === 'string' && targetSemesters !== 'ALL'
        ? targetSemesters.split(',').map((s) => Number(s.trim()))
        : [];
    }

    if (targetSections) {
      notice.targetSections = Array.isArray(targetSections)
        ? targetSections
        : typeof targetSections === 'string'
        ? targetSections.split(',').map((sec) => sec.trim().toUpperCase())
        : ['ALL'];
    }

    // Append any newly uploaded attachments
    if (req.files && Array.isArray(req.files) && req.files.length > 0) {
      req.files.forEach((f) => {
        notice.attachments.push({
          fileName: f.filename,
          originalName: f.originalname,
          fileUrl: `/api/notices/download/${f.filename}`,
          fileSize: f.size,
          mimeType: f.mimetype,
        });
      });
    }

    await notice.save();

    const updated = await Notice.findById(notice._id).populate(
      'publishedBy',
      'name email role department collegeId'
    );

    // If newly transitioned to published, broadcast notifications
    if (previousStatus !== 'published' && notice.status === 'published') {
      broadcastNoticeNotifications(updated);
    }

    res.status(200).json({
      success: true,
      message: 'Notice updated successfully.',
      data: updated,
    });
  } catch (error) {
    if (req.files && Array.isArray(req.files)) {
      req.files.forEach((f) => fs.existsSync(f.path) && fs.unlinkSync(f.path));
    }
    console.error('Error updating notice:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update notice.',
      error: error.message,
    });
  }
};

// =============================================================================
// 5. DELETE /api/notices/:id (Delete Notice & Clean Disk Attachments)
// =============================================================================
exports.deleteNotice = async (req, res) => {
  try {
    const notice = await Notice.findById(req.params.id);

    if (!notice) {
      return res.status(404).json({
        success: false,
        message: 'Notice not found.',
      });
    }

    // Only Admin or publisher can delete
    if (req.user.role !== 'admin' && notice.publishedBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You can only delete notices created by yourself.',
      });
    }

    // Remove disk attachments safely
    if (notice.attachments && Array.isArray(notice.attachments)) {
      notice.attachments.forEach((att) => {
        const filePath = path.join(UPLOADS_BASE_DIR, 'notices', att.fileName);
        if (fs.existsSync(filePath)) {
          try {
            fs.unlinkSync(filePath);
          } catch (e) {
            console.warn('Could not remove notice attachment from disk:', e.message);
          }
        }
      });
    }

    // Clean up notifications associated with this notice
    await Notification.deleteMany({ notice: notice._id });

    await Notice.findByIdAndDelete(notice._id);

    res.status(200).json({
      success: true,
      message: 'Notice deleted successfully.',
    });
  } catch (error) {
    console.error('Error deleting notice:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete notice.',
      error: error.message,
    });
  }
};

// =============================================================================
// 6. GET /api/notices/download/:filename (Secure Attachment Download)
// =============================================================================
exports.downloadNoticeAttachment = async (req, res) => {
  try {
    const filename = req.params.filename;
    const safeFileName = path.basename(filename);
    const resolvedPath = path.resolve(UPLOADS_BASE_DIR, 'notices', safeFileName);

    // Prevent path traversal
    if (!resolvedPath.startsWith(path.resolve(UPLOADS_BASE_DIR))) {
      return res.status(403).json({
        success: false,
        message: 'Invalid path traversal attempt.',
      });
    }

    if (!fs.existsSync(resolvedPath)) {
      return res.status(404).json({
        success: false,
        message: 'Attachment file not found.',
      });
    }

    // Verify user authorization for the notice
    const notice = await Notice.findOne({ 'attachments.fileName': safeFileName });
    if (!notice) {
      return res.status(404).json({
        success: false,
        message: 'Notice attachment record not found.',
      });
    }
    if (req.user.role === 'student') {
      const isExpired = notice.expiresAt && new Date(notice.expiresAt) < new Date();
      if (
        notice.status !== 'published' ||
        isExpired ||
        !Notice.isUserTargeted(notice, req.user)
      ) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: You are not authorized to download attachments for this circular.',
        });
      }
    }

    res.download(resolvedPath);
  } catch (error) {
    console.error('Error downloading notice attachment:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to download attachment.',
      error: error.message,
    });
  }
};

// =============================================================================
// 7. GET /api/notices/:id/audit-trail (Publisher Audit History)
// =============================================================================
exports.getNoticeAuditTrail = async (req, res) => {
  try {
    const notice = await Notice.findById(req.params.id)
      .populate('auditLog.performedBy', 'name email role department collegeId')
      .populate('publishedBy', 'name email role department collegeId');

    if (!notice) {
      return res.status(404).json({
        success: false,
        message: 'Notice not found.',
      });
    }

    // Role check: Only admin or HOD can access
    if (req.user.role !== 'admin' && req.user.role !== 'hod') {
      return res.status(403).json({
        success: false,
        message: 'Access denied: Only HOD and Admin can review notice audit logs.',
      });
    }

    // If HOD, verify department match or that they published it
    if (req.user.role === 'hod') {
      const deptMatch =
        notice.targetDepartments.includes('ALL') ||
        notice.targetDepartments.includes(req.user.department);
      const isPublisher = notice.publishedBy?._id?.toString() === req.user._id.toString();
      if (!deptMatch && !isPublisher) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: You can only view audit logs for notices within your department.',
        });
      }
    }

    res.status(200).json({
      success: true,
      data: {
        noticeId: notice._id,
        title: notice.title,
        status: notice.status,
        publishedBy: notice.publishedBy,
        createdAt: notice.createdAt,
        updatedAt: notice.updatedAt,
        auditLog: notice.auditLog || [],
      },
    });
  } catch (error) {
    console.error('Error fetching notice audit trail:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve notice audit trail.',
      error: error.message,
    });
  }
};
