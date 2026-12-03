const fs = require('fs');
const path = require('path');
const Submission = require('../models/Submission');
const Assignment = require('../models/Assignment');
const Course = require('../models/Course');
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
// 1. POST /api/submissions/:assignmentId (Student Submit or Replace Submission)
// =============================================================================
exports.submitAssignment = async (req, res) => {
  try {
    const { assignmentId } = req.params;
    const { textContent = '' } = req.body;
    const studentId = req.user._id;

    if (req.user.role !== 'student') {
      if (req.files && Array.isArray(req.files)) {
        req.files.forEach((f) => fs.existsSync(f.path) && fs.unlinkSync(f.path));
      }
      return res.status(403).json({
        success: false,
        message: 'Only students can submit assignments.',
      });
    }

    const assignment = await Assignment.findById(assignmentId);
    if (!assignment) {
      if (req.files && Array.isArray(req.files)) {
        req.files.forEach((f) => fs.existsSync(f.path) && fs.unlinkSync(f.path));
      }
      return res.status(404).json({
        success: false,
        message: 'Assignment not found.',
      });
    }

    // Check assignment active status & cohort eligibility
    if (assignment.status !== 'published') {
      if (req.files && Array.isArray(req.files)) {
        req.files.forEach((f) => fs.existsSync(f.path) && fs.unlinkSync(f.path));
      }
      return res.status(400).json({
        success: false,
        message: 'This assignment is not open for submissions.',
      });
    }

    const matchesCohort =
      assignment.department === req.user.department &&
      assignment.semester === req.user.semester &&
      (assignment.section === 'ALL' || assignment.section === req.user.section);
    if (!matchesCohort) {
      if (req.files && Array.isArray(req.files)) {
        req.files.forEach((f) => fs.existsSync(f.path) && fs.unlinkSync(f.path));
      }
      return res.status(403).json({
        success: false,
        message: 'Access denied: This assignment does not belong to your department, semester, or section.',
      });
    }

    // Check due date & late submission policy
    const now = new Date();
    const isPastDue = now > assignment.dueDate;
    if (isPastDue && !assignment.allowLateSubmission) {
      if (req.files && Array.isArray(req.files)) {
        req.files.forEach((f) => fs.existsSync(f.path) && fs.unlinkSync(f.path));
      }
      return res.status(400).json({
        success: false,
        message: 'The deadline for this assignment has passed, and late submissions are not accepted.',
      });
    }

    // Process uploaded files
    const newFiles = [];
    if (req.files && Array.isArray(req.files)) {
      req.files.forEach((file) => {
        newFiles.push({
          fileName: file.filename,
          originalName: file.originalname,
          fileUrl: `/api/submissions/download/${file.filename}`,
          fileSize: file.size,
          mimeType: file.mimetype,
        });
      });
    }

    // Validate that student provided either text or at least 1 file
    if (!textContent.trim() && newFiles.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please provide either written answer text or upload a solution file.',
      });
    }

    // Check if student already submitted (Upsert / Update behavior)
    let submission = await Submission.findOne({
      assignment: assignment._id,
      student: studentId,
    });

    if (submission) {
      // If already graded, reject silent resubmission
      if (submission.status === 'graded') {
        if (req.files && Array.isArray(req.files)) {
          req.files.forEach((f) => fs.existsSync(f.path) && fs.unlinkSync(f.path));
        }
        return res.status(400).json({
          success: false,
          message: 'Your submission has already been graded and finalized by faculty.',
        });
      }

      // Safely delete older files
      if (newFiles.length > 0 && Array.isArray(submission.files)) {
        submission.files.forEach((oldFile) => {
          const oldPath = path.join(UPLOADS_BASE_DIR, 'submissions', oldFile.fileName);
          if (fs.existsSync(oldPath)) {
            try {
              fs.unlinkSync(oldPath);
            } catch (e) {
              console.warn('Could not delete old submission file:', e.message);
            }
          }
        });
        submission.files = newFiles;
      }

      submission.textContent = textContent.trim();
      submission.submittedAt = now;
      submission.isLate = isPastDue;
      submission.status = 'submitted';
      await submission.save();

      return res.status(200).json({
        success: true,
        message: 'Assignment submission updated successfully.',
        data: submission,
      });
    }

    // New submission
    submission = new Submission({
      assignment: assignment._id,
      student: studentId,
      textContent: textContent.trim(),
      files: newFiles,
      submittedAt: now,
      isLate: isPastDue,
      status: 'submitted',
    });

    await submission.save();

    res.status(201).json({
      success: true,
      message: 'Assignment submitted successfully.',
      data: submission,
    });
  } catch (error) {
    if (req.files && Array.isArray(req.files)) {
      req.files.forEach((f) => fs.existsSync(f.path) && fs.unlinkSync(f.path));
    }
    console.error('Error submitting assignment:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to submit assignment.',
      error: error.message,
    });
  }
};

// =============================================================================
// 2. GET /api/submissions/my-submission/:assignmentId (Student View Own Work)
// =============================================================================
exports.getMySubmission = async (req, res) => {
  try {
    const { assignmentId } = req.params;
    const submission = await Submission.findOne({
      assignment: assignmentId,
      student: req.user._id,
    })
      .populate('assignment', 'title maxMarks dueDate allowLateSubmission')
      .populate('gradedBy', 'name email');

    res.status(200).json({
      success: true,
      data: submission || null,
    });
  } catch (error) {
    console.error('Error fetching student submission:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve submission.',
      error: error.message,
    });
  }
};

// =============================================================================
// 3. GET /api/submissions/assignment/:assignmentId (Faculty View All Submissions)
// =============================================================================
exports.getSubmissionsForAssignment = async (req, res) => {
  try {
    const { assignmentId } = req.params;
    const assignment = await Assignment.findById(assignmentId).populate('course');

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: 'Assignment not found.',
      });
    }

    // Role check: Faculty must be assigned or HOD/Admin
    const isAuthorized = await checkFacultyCourseAuthorization(req.user, assignment.course._id);
    if (!isAuthorized) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You are not authorized to view submissions for this course.',
      });
    }

    const submissions = await Submission.find({ assignment: assignmentId })
      .populate('student', 'name collegeId email section')
      .populate('gradedBy', 'name email')
      .sort({ submittedAt: 1 });

    res.status(200).json({
      success: true,
      count: submissions.length,
      assignment: {
        _id: assignment._id,
        title: assignment.title,
        maxMarks: assignment.maxMarks,
        dueDate: assignment.dueDate,
        courseCode: assignment.course?.code,
        courseName: assignment.course?.name,
      },
      data: submissions,
    });
  } catch (error) {
    console.error('Error fetching submissions for assignment:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve assignment submissions.',
      error: error.message,
    });
  }
};

// =============================================================================
// 4. POST /api/submissions/grade/:submissionId (Faculty Evaluation & Feedback)
// =============================================================================
exports.gradeSubmission = async (req, res) => {
  try {
    const { submissionId } = req.params;
    const { marksObtained, feedback = '', requestResubmission = false } = req.body;

    const submission = await Submission.findById(submissionId).populate({
      path: 'assignment',
      populate: { path: 'course' },
    });

    if (!submission) {
      return res.status(404).json({
        success: false,
        message: 'Submission not found.',
      });
    }

    const assignment = submission.assignment;
    const isAuthorized = await checkFacultyCourseAuthorization(req.user, assignment.course._id);
    if (!isAuthorized) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You are not authorized to grade submissions for this course.',
      });
    }

    if (requestResubmission) {
      submission.status = 'resubmission_requested';
      submission.feedback = feedback.trim();
      submission.gradedBy = req.user._id;
      submission.gradedAt = new Date();
      await submission.save();

      return res.status(200).json({
        success: true,
        message: 'Resubmission requested from student.',
        data: submission,
      });
    }

    // Validate marks bounds
    const marks = Number(marksObtained);
    if (isNaN(marks)) {
      return res.status(400).json({
        success: false,
        message: 'Marks obtained must be a valid number.',
      });
    }

    if (marks < 0) {
      return res.status(400).json({
        success: false,
        message: 'Marks obtained cannot be negative.',
      });
    }

    if (marks > assignment.maxMarks) {
      return res.status(400).json({
        success: false,
        message: `Marks obtained (${marks}) cannot exceed the maximum allowable marks of ${assignment.maxMarks}.`,
      });
    }

    submission.marksObtained = marks;
    submission.feedback = feedback.trim();
    submission.status = 'graded';
    submission.gradedBy = req.user._id;
    submission.gradedAt = new Date();

    await submission.save();

    const populated = await Submission.findById(submission._id)
      .populate('student', 'name collegeId')
      .populate('gradedBy', 'name');

    res.status(200).json({
      success: true,
      message: 'Submission graded successfully.',
      data: populated,
    });
  } catch (error) {
    console.error('Error grading submission:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to grade submission.',
      error: error.message,
    });
  }
};

// =============================================================================
// 5. GET /api/submissions/download/:filename (Secure Solution Download)
// =============================================================================
exports.downloadSubmissionFile = async (req, res) => {
  try {
    const filename = req.params.filename;
    const safeFileName = path.basename(filename);
    const resolvedPath = path.resolve(UPLOADS_BASE_DIR, 'submissions', safeFileName);

    if (!resolvedPath.startsWith(path.resolve(UPLOADS_BASE_DIR))) {
      return res.status(403).json({
        success: false,
        message: 'Invalid path traversal attempt.',
      });
    }

    if (!fs.existsSync(resolvedPath)) {
      return res.status(404).json({
        success: false,
        message: 'Submission file not found.',
      });
    }

    // Find submission record to enforce strict authorization
    const submission = await Submission.findOne({ 'files.fileName': safeFileName }).populate('assignment');

    if (!submission) {
      return res.status(404).json({
        success: false,
        message: 'Submission record not found.',
      });
    }

    if (req.user.role === 'student') {
      if (submission.student.toString() !== req.user._id.toString()) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: You can only download your own submissions.',
        });
      }
    } else if (submission.assignment?.course) {
      const authorized = await checkFacultyCourseAuthorization(req.user, submission.assignment.course);
      if (!authorized) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: You are not authorized to download submissions for this course.',
        });
      }
    } else if (
      (req.user.role === 'hod' || req.user.role === 'faculty') &&
      submission.assignment?.department !== req.user.department
    ) {
      return res.status(403).json({
        success: false,
        message: `Access denied: ${req.user.role.toUpperCase()} can only download submissions within ${req.user.department}.`,
      });
    }

    res.download(resolvedPath);
  } catch (error) {
    console.error('Error downloading submission file:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to download submission file.',
      error: error.message,
    });
  }
};
