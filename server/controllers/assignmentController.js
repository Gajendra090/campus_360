const fs = require('fs');
const path = require('path');
const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const Course = require('../models/Course');
const User = require('../models/User');
const Timetable = require('../models/Timetable');
const { UPLOADS_BASE_DIR } = require('../middleware/uploadMiddleware');

/**
 * Helper to verify faculty authorization for a given course
 */
const checkFacultyCourseAuthorization = async (user, courseId) => {
  if (user.role === 'admin') return true;
  const course = await Course.findById(courseId);
  if (!course) return false;

  if (user.role === 'hod') {
    return user.department === course.department;
  }

  if (user.role === 'faculty') {
    const assignedFacultyId = course.faculty?._id || course.faculty;
    if (assignedFacultyId && assignedFacultyId.toString() === user._id.toString()) {
      return true;
    }
    const hasSlot = await Timetable.exists({
      isActive: true,
      department: course.department,
      'slots.course': course._id,
      'slots.faculty': user._id,
    });
    return !!hasSlot;
  }

  return false;
};

// =============================================================================
// 1. POST /api/assignments (Create New Assignment)
// =============================================================================
exports.createAssignment = async (req, res) => {
  try {
    const {
      title,
      description,
      courseId,
      department,
      semester,
      section = 'ALL',
      academicYear = '2026-2027',
      dueDate,
      maxMarks = 10,
      allowLateSubmission = true,
      category = 'cie_assignment_1',
      status = 'published',
    } = req.body;

    if (!title || !description || !courseId || !dueDate) {
      if (req.files && Array.isArray(req.files)) {
        req.files.forEach((f) => fs.existsSync(f.path) && fs.unlinkSync(f.path));
      }
      return res.status(400).json({
        success: false,
        message: 'Title, instructions, courseId, and due date are required.',
      });
    }

    const course = await Course.findById(courseId);
    if (!course) {
      if (req.files && Array.isArray(req.files)) {
        req.files.forEach((f) => fs.existsSync(f.path) && fs.unlinkSync(f.path));
      }
      return res.status(404).json({
        success: false,
        message: 'Course not found.',
      });
    }

    const isAuthorized = await checkFacultyCourseAuthorization(req.user, courseId);
    if (!isAuthorized) {
      if (req.files && Array.isArray(req.files)) {
        req.files.forEach((f) => fs.existsSync(f.path) && fs.unlinkSync(f.path));
      }
      return res.status(403).json({
        success: false,
        message: `Access denied: You are not authorized to post assignments for ${course.code}.`,
      });
    }

    // Process uploaded attachments if any
    const attachments = [];
    if (req.files && Array.isArray(req.files)) {
      req.files.forEach((file) => {
        attachments.push({
          fileName: file.filename,
          originalName: file.originalname,
          fileUrl: `/api/assignments/download/${file.filename}`,
          fileSize: file.size,
          mimeType: file.mimetype,
        });
      });
    }

    const assignment = new Assignment({
      title: title.trim(),
      description: description.trim(),
      course: course._id,
      department: department ? department.toUpperCase() : course.department,
      semester: semester ? Number(semester) : course.semester,
      section: section.toUpperCase(),
      academicYear,
      faculty: req.user._id,
      dueDate: new Date(dueDate),
      maxMarks: Number(maxMarks) || 10,
      allowLateSubmission: allowLateSubmission === 'true' || allowLateSubmission === true,
      attachments,
      category,
      status,
    });

    await assignment.save();

    const populated = await Assignment.findById(assignment._id)
      .populate('course', 'code name')
      .populate('faculty', 'name email');

    res.status(201).json({
      success: true,
      message: 'Assignment created successfully.',
      data: populated,
    });
  } catch (error) {
    if (req.files && Array.isArray(req.files)) {
      req.files.forEach((f) => fs.existsSync(f.path) && fs.unlinkSync(f.path));
    }
    console.error('Error creating assignment:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create assignment.',
      error: error.message,
    });
  }
};

// =============================================================================
// 2. GET /api/assignments (List Assignments with Student Submission Cross-Ref)
// =============================================================================
exports.getAssignments = async (req, res) => {
  try {
    const { courseId, department, semester, section, status } = req.query;

    const query = {};

    // 1. Role Scope
    if (req.user.role === 'student') {
      query.department = req.user.department;
      query.semester = req.user.semester;
      query.section = { $in: [req.user.section, 'ALL'] };
      query.status = 'published';
    } else if (req.user.role === 'hod' || req.user.role === 'faculty') {
      query.department = req.user.department;
    }

    // 2. Filters (students cannot override semester/section/status)
    if (department && req.user.role === 'admin') query.department = department.toUpperCase();
    if (req.user.role !== 'student') {
      if (semester && semester !== 'ALL') query.semester = Number(semester);
      if (section && section !== 'ALL') query.section = { $in: [section.toUpperCase(), 'ALL'] };
      if (status && status !== 'ALL') query.status = status;
    }
    if (courseId && courseId !== 'ALL') query.course = courseId;

    const assignments = await Assignment.find(query)
      .populate('course', 'code name credits type')
      .populate('faculty', 'name email collegeId')
      .sort({ dueDate: 1, createdAt: -1 });

    // 3. For students, attach personal submission status
    if (req.user.role === 'student') {
      const assignmentIds = assignments.map((a) => a._id);
      const studentSubmissions = await Submission.find({
        assignment: { $in: assignmentIds },
        student: req.user._id,
      });

      const submissionMap = {};
      studentSubmissions.forEach((sub) => {
        submissionMap[sub.assignment.toString()] = sub;
      });

      const enrichedAssignments = assignments.map((a) => {
        const sub = submissionMap[a._id.toString()];
        const aObj = a.toObject();
        aObj.mySubmission = sub || null;
        aObj.hasSubmitted = !!sub;
        aObj.isGraded = sub ? sub.status === 'graded' : false;
        aObj.marksAwarded = sub ? sub.marksObtained : null;
        return aObj;
      });

      return res.status(200).json({
        success: true,
        count: enrichedAssignments.length,
        data: enrichedAssignments,
      });
    }

    // 4. For faculty/HOD/admin, attach submission statistics
    const assignmentIds = assignments.map((a) => a._id);
    const submissionStats = await Submission.aggregate([
      { $match: { assignment: { $in: assignmentIds } } },
      {
        $group: {
          _id: '$assignment',
          totalSubmitted: { $sum: 1 },
          gradedCount: {
            $sum: { $cond: [{ $eq: ['$status', 'graded'] }, 1, 0] },
          },
          lateCount: {
            $sum: { $cond: [{ $eq: ['$isLate', true] }, 1, 0] },
          },
        },
      },
    ]);

    const statsMap = {};
    submissionStats.forEach((st) => {
      statsMap[st._id.toString()] = st;
    });

    const enriched = assignments.map((a) => {
      const aObj = a.toObject();
      const st = statsMap[a._id.toString()] || { totalSubmitted: 0, gradedCount: 0, lateCount: 0 };
      aObj.stats = st;
      return aObj;
    });

    res.status(200).json({
      success: true,
      count: enriched.length,
      data: enriched,
    });
  } catch (error) {
    console.error('Error fetching assignments:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve assignments.',
      error: error.message,
    });
  }
};

// =============================================================================
// 3. GET /api/assignments/:id (Get Single Assignment)
// =============================================================================
exports.getAssignmentById = async (req, res) => {
  try {
    const assignment = await Assignment.findById(req.params.id)
      .populate('course', 'code name credits type')
      .populate('faculty', 'name email');

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: 'Assignment not found.',
      });
    }

    if (req.user.role === 'student') {
      const matchesCohort =
        assignment.department === req.user.department &&
        assignment.semester === req.user.semester &&
        (assignment.section === 'ALL' || assignment.section === req.user.section);
      if (assignment.status !== 'published' || !matchesCohort) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: You are not authorized to view this assignment.',
        });
      }
    } else if (
      (req.user.role === 'hod' || req.user.role === 'faculty') &&
      assignment.department !== req.user.department
    ) {
      return res.status(403).json({
        success: false,
        message: `Access denied: ${req.user.role.toUpperCase()} can only view assignments within ${req.user.department}.`,
      });
    }

    const aObj = assignment.toObject();

    // Attach student submission if student role
    if (req.user.role === 'student') {
      const mySub = await Submission.findOne({
        assignment: assignment._id,
        student: req.user._id,
      });
      aObj.mySubmission = mySub;
    }

    res.status(200).json({
      success: true,
      data: aObj,
    });
  } catch (error) {
    console.error('Error fetching assignment by ID:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve assignment.',
      error: error.message,
    });
  }
};

// =============================================================================
// 4. PUT /api/assignments/:id (Update Assignment)
// =============================================================================
exports.updateAssignment = async (req, res) => {
  try {
    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: 'Assignment not found.',
      });
    }

    if (req.user.role === 'student') {
      const matchesCohort =
        assignment.department === req.user.department &&
        assignment.semester === req.user.semester &&
        (assignment.section === 'ALL' || assignment.section === req.user.section);
      if (assignment.status !== 'published' || !matchesCohort) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: You are not authorized to view this assignment.',
        });
      }
    } else if (
      (req.user.role === 'hod' || req.user.role === 'faculty') &&
      assignment.department !== req.user.department
    ) {
      return res.status(403).json({
        success: false,
        message: `Access denied: ${req.user.role.toUpperCase()} can only view assignments within ${req.user.department}.`,
      });
    }

    const isOwner = assignment.faculty.toString() === req.user._id.toString();
    const isHod = req.user.role === 'hod' && req.user.department === assignment.department;
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isHod && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You do not have permission to edit this assignment.',
      });
    }

    const { title, description, dueDate, maxMarks, allowLateSubmission, status, category } = req.body;

    if (title) assignment.title = title.trim();
    if (description) assignment.description = description.trim();
    if (dueDate) assignment.dueDate = new Date(dueDate);
    if (maxMarks) assignment.maxMarks = Number(maxMarks);
    if (allowLateSubmission !== undefined) assignment.allowLateSubmission = allowLateSubmission;
    if (status) assignment.status = status;
    if (category) assignment.category = category;

    // Append new attachments if uploaded
    if (req.files && Array.isArray(req.files) && req.files.length > 0) {
      req.files.forEach((file) => {
        assignment.attachments.push({
          fileName: file.filename,
          originalName: file.originalname,
          fileUrl: `/api/assignments/download/${file.filename}`,
          fileSize: file.size,
          mimeType: file.mimetype,
        });
      });
    }

    await assignment.save();

    res.status(200).json({
      success: true,
      message: 'Assignment updated successfully.',
      data: assignment,
    });
  } catch (error) {
    console.error('Error updating assignment:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update assignment.',
      error: error.message,
    });
  }
};

// =============================================================================
// 5. DELETE /api/assignments/:id (Delete Assignment & Attachments)
// =============================================================================
exports.deleteAssignment = async (req, res) => {
  try {
    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: 'Assignment not found.',
      });
    }

    if (req.user.role === 'student') {
      const matchesCohort =
        assignment.department === req.user.department &&
        assignment.semester === req.user.semester &&
        (assignment.section === 'ALL' || assignment.section === req.user.section);
      if (assignment.status !== 'published' || !matchesCohort) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: You are not authorized to view this assignment.',
        });
      }
    } else if (
      (req.user.role === 'hod' || req.user.role === 'faculty') &&
      assignment.department !== req.user.department
    ) {
      return res.status(403).json({
        success: false,
        message: `Access denied: ${req.user.role.toUpperCase()} can only view assignments within ${req.user.department}.`,
      });
    }

    const isOwner = assignment.faculty.toString() === req.user._id.toString();
    const isHod = req.user.role === 'hod' && req.user.department === assignment.department;
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isHod && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You do not have permission to delete this assignment.',
      });
    }

    // Safely remove attached files from disk
    if (assignment.attachments && Array.isArray(assignment.attachments)) {
      assignment.attachments.forEach((att) => {
        const filePath = path.join(UPLOADS_BASE_DIR, 'assignments', att.fileName);
        if (fs.existsSync(filePath)) {
          try {
            fs.unlinkSync(filePath);
          } catch (e) {
            console.warn('Could not remove assignment attachment:', e.message);
          }
        }
      });
    }

    await Assignment.findByIdAndDelete(assignment._id);

    res.status(200).json({
      success: true,
      message: 'Assignment deleted successfully.',
    });
  } catch (error) {
    console.error('Error deleting assignment:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete assignment.',
      error: error.message,
    });
  }
};

// =============================================================================
// 6. GET /api/assignments/download/:filename (Secure Attachment Download)
// =============================================================================
exports.downloadAttachment = async (req, res) => {
  try {
    const filename = req.params.filename;
    const safeFileName = path.basename(filename);
    const resolvedPath = path.resolve(UPLOADS_BASE_DIR, 'assignments', safeFileName);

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

    const Assignment = require('../models/Assignment');
    const assignment = await Assignment.findOne({ 'attachments.fileName': safeFileName });
    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: 'Attachment record not found.',
      });
    }

    if (req.user.role === 'student') {
      const matchesCohort =
        assignment.department === req.user.department &&
        assignment.semester === req.user.semester &&
        (assignment.section === 'ALL' || assignment.section === req.user.section);
      if (assignment.status !== 'published' || !matchesCohort) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: You are not authorized to download this assignment attachment.',
        });
      }
    } else if (
      (req.user.role === 'hod' || req.user.role === 'faculty') &&
      assignment.department !== req.user.department
    ) {
      return res.status(403).json({
        success: false,
        message: `Access denied: ${req.user.role.toUpperCase()} can only access assignments within ${req.user.department}.`,
      });
    }

    res.download(resolvedPath);
  } catch (error) {
    console.error('Error downloading assignment attachment:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to download attachment.',
      error: error.message,
    });
  }
};
