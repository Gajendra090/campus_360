const mongoose = require('mongoose');
const InternalAssessment = require('../models/InternalAssessment');
const Course = require('../models/Course');
const User = require('../models/User');
const Timetable = require('../models/Timetable');
const Attendance = require('../models/Attendance');

const populateAssessmentSheet = (sheetId) =>
  InternalAssessment.findById(sheetId)
    .populate('course')
    .populate('faculty', 'name email collegeId')
    .populate('entries.student', 'name collegeId email')
    .populate('submittedBy', 'name role')
    .populate('approvedBy', 'name role')
    .populate('publishedBy', 'name role')
    .populate('auditLog.performedBy', 'name role');

// =============================================================================
// HELPER: Faculty Course Authorization Check
// =============================================================================
const checkFacultyCourseAuthorization = async (user, course) => {
  if (!course) return false;
  if (user.role === 'admin') return true;

  if (user.role === 'hod') {
    return user.department === course.department;
  }

  if (user.role === 'faculty') {
    const assignedFacultyId = course.faculty?._id || course.faculty;
    if (assignedFacultyId && assignedFacultyId.toString() === user._id.toString()) {
      return true;
    }

    const slotAssigned = await Timetable.findOne({
      isActive: true,
      'slots.course': course._id,
      'slots.faculty': user._id,
    });

    return !!slotAssigned;
  }

  return false;
};

// =============================================================================
// 1. GET /api/marks/assigned-courses
// Returns courses authorized for IA marks entry based on user role
// =============================================================================
exports.getAssignedCourses = async (req, res) => {
  try {
    const user = req.user;
    let query = { isActive: true };

    if (user.role === 'admin') {
      // Admin has access to all courses
    } else if (user.role === 'hod') {
      // HOD has access to all courses in their department
      query.department = user.department;
    } else if (user.role === 'faculty') {
      // Find courses where faculty is directly allocated OR assigned in timetable
      const timetableSlots = await Timetable.find({
        isActive: true,
        'slots.faculty': user._id,
      }).select('slots');

      const timetableCourseIds = new Set();
      timetableSlots.forEach((tt) => {
        tt.slots.forEach((s) => {
          const slotFacultyId = s.faculty?._id || s.faculty;
          if (slotFacultyId && slotFacultyId.toString() === user._id.toString() && s.course) {
            timetableCourseIds.add((s.course._id || s.course).toString());
          }
        });
      });

      query.$or = [
        { faculty: user._id },
        { _id: { $in: Array.from(timetableCourseIds) } },
      ];
    } else {
      return res.status(403).json({
        success: false,
        message: 'Students are not authorized to view marks entry course lists.',
      });
    }

    const courses = await Course.find(query)
      .populate('faculty', 'name email collegeId')
      .sort({ department: 1, semester: 1, code: 1 });

    res.status(200).json({
      success: true,
      count: courses.length,
      data: courses,
      courses,
    });
  } catch (error) {
    console.error('Error fetching assigned courses for marks:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch assigned courses.',
      error: error.message,
    });
  }
};

// =============================================================================
// 2. GET /api/marks/sheet
// Retrieves or auto-initializes the IA marks sheet for a course offering
// =============================================================================
exports.getAssessmentSheet = async (req, res) => {
  try {
    const { sheetId, courseId, section = 'A', academicYear = '2026-2027' } = req.query;

    if (sheetId) {
      const sheet = await InternalAssessment.findById(sheetId)
        .populate('course')
        .populate('faculty', 'name email collegeId')
        .populate('entries.student', 'name collegeId email')
        .populate('submittedBy', 'name role')
        .populate('approvedBy', 'name role')
        .populate('publishedBy', 'name role')
        .populate('auditLog.performedBy', 'name role');

      if (!sheet) {
        return res.status(404).json({
          success: false,
          message: 'Assessment sheet not found.',
        });
      }

      const isAuthorized = await checkFacultyCourseAuthorization(req.user, sheet.course);
      if (!isAuthorized) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: You are not authorized to view marks for this course.',
        });
      }

      return res.status(200).json({
        success: true,
        data: sheet,
        course: sheet.course,
      });
    }

    if (!courseId) {
      return res.status(400).json({
        success: false,
        message: 'Course ID or Sheet ID is required.',
      });
    }

    const course = await Course.findById(courseId).populate('faculty', 'name email collegeId');
    if (!course) {
      return res.status(404).json({
        success: false,
        message: 'Course not found.',
      });
    }

    // Role check: Faculty can only access their allocated subjects
    const isAuthorized = await checkFacultyCourseAuthorization(req.user, course);
    if (!isAuthorized) {
      return res.status(403).json({
        success: false,
        message: `Access denied: You are not authorized to manage marks for ${course.code} - ${course.name}.`,
      });
    }

    const sec = section.toUpperCase();

    // 1. Check if an IA sheet already exists
    let sheet = await InternalAssessment.findOne({
      course: course._id,
      department: course.department,
      semester: course.semester,
      section: sec,
      academicYear,
    })
      .populate('entries.student', 'name collegeId email')
      .populate('faculty', 'name email')
      .populate('submittedBy', 'name role')
      .populate('approvedBy', 'name role')
      .populate('publishedBy', 'name role')
      .populate('auditLog.performedBy', 'name role');

    // 2. If no sheet exists, auto-initialize draft with active enrolled students
    if (!sheet) {
      const enrolledStudents = await User.find({
        role: 'student',
        department: course.department,
        semester: course.semester,
        section: sec,
        isActive: true,
      })
        .select('name collegeId email')
        .sort({ collegeId: 1, name: 1 });

      const initialEntries = enrolledStudents.map((std) => ({
        student: std._id,
        ia1: { marks: 0, isAbsent: false },
        ia2: { marks: 0, isAbsent: false },
        ia3: { marks: 0, isAbsent: false },
        assignment1: { marks: 0, isAbsent: false },
        assignment2: { marks: 0, isAbsent: false },
        labContinuous: { marks: 0, isAbsent: false },
        labInternalTest: { marks: 0, isAbsent: false },
        iaAverage: 0,
        assignmentTotal: 0,
        totalCieMarks: 0,
        percentage: 0,
        isPassing: false,
        gradePoint: 0,
        gradeLetter: 'F',
        remarks: '',
      }));

      sheet = new InternalAssessment({
        course: course._id,
        faculty: req.user._id,
        department: course.department,
        semester: course.semester,
        section: sec,
        academicYear,
        assessmentType: course.type === 'lab' ? 'lab' : 'theory',
        config: InternalAssessment.VTU_CONFIG,
        status: 'draft',
        entries: initialEntries,
        auditLog: [
          {
            action: 'DRAFT_SAVED',
            performedBy: req.user._id,
            comments: `Initialized new IA sheet for ${course.code} (${sec}) with ${enrolledStudents.length} students`,
          },
        ],
      });

      await sheet.save();

      // Populate student details before sending
      sheet = await InternalAssessment.findById(sheet._id)
        .populate('entries.student', 'name collegeId email')
        .populate('faculty', 'name email');
    }

    res.status(200).json({
      success: true,
      data: sheet,
      course,
    });
  } catch (error) {
    console.error('Error fetching assessment sheet:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve assessment sheet.',
      error: error.message,
    });
  }
};

// =============================================================================
// 3. POST /api/marks/save-draft
// Saves in-progress student marks and recalculates derived CIE scores
// =============================================================================
exports.saveDraft = async (req, res) => {
  try {
    const { sheetId, assessmentId, courseId, department, semester, section, academicYear, entries = [], config, examSchedules } = req.body;

    const targetId = sheetId || assessmentId;
    let sheet;
    if (targetId) {
      sheet = await InternalAssessment.findById(targetId).populate('course');
    } else if (courseId) {
      sheet = await InternalAssessment.findOne({
        course: courseId,
        department: department || req.user.department,
        semester: semester || 5,
        section: section || 'A',
        academicYear: academicYear || '2026-2027',
      }).populate('course');
    }

    if (!sheet) {
      return res.status(400).json({
        success: false,
        message: 'Assessment Sheet not found. Please provide a valid sheetId or courseId.',
      });
    }

    // Role check: Faculty only (and must be assigned to this course)
    if (req.user.role !== 'faculty') {
      return res.status(403).json({
        success: false,
        message: 'Only assigned faculty members can add, edit, or delete marks.',
      });
    }

    const isAuthorized = await checkFacultyCourseAuthorization(req.user, sheet.course);
    if (!isAuthorized) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You are not authorized to update marks for this course.',
      });
    }

    // Update config if provided
    if (config) {
      sheet.config = {
        ...sheet.config,
        ...config,
      };
    }

    if (examSchedules) {
      sheet.examSchedules = examSchedules;
    }

    const activeConfig = sheet.config;
    const maxIA = activeConfig.maxMarksIA || 30;
    const maxAssign = activeConfig.maxMarksAssignment || 20;

    // Strict validation of marks: check for negative marks or exceeding max marks
    for (const entry of entries) {
      const checkRange = (comp, maxVal, name) => {
        if (!comp) return;
        if (comp.isAbsent) return;
        const num = Number(comp.marks);
        if (isNaN(num)) {
          throw new Error(`${name} marks must be a valid number.`);
        }
        if (num < 0) {
          throw new Error(`${name} marks cannot be negative (${num}).`);
        }
        if (num > maxVal) {
          throw new Error(`${name} marks (${num}) exceed the maximum allowable marks of ${maxVal}.`);
        }
      };

      try {
        if (sheet.assessmentType === 'lab') {
          checkRange(entry.labContinuous, 30, 'Lab Continuous Evaluation');
          checkRange(entry.labInternalTest, 20, 'Lab Internal Test');
        } else {
          checkRange(entry.ia1, maxIA, 'IA-1');
          checkRange(entry.ia2, maxIA, 'IA-2');
          checkRange(entry.ia3, maxIA, 'IA-3');
          checkRange(entry.assignment1, maxAssign, 'Assignment-1');
          checkRange(entry.assignment2, maxAssign, 'Assignment-2');
        }
      } catch (validationErr) {
        return res.status(400).json({
          success: false,
          message: validationErr.message,
        });
      }
    }

    // Validate and format each student entry
    const validatedEntries = entries.map((entry) => {
      const studentId = entry.student?._id || entry.student;

      const formatComponent = (comp, maxVal) => {
        if (!comp) return { marks: 0, isAbsent: false };
        const isAbsent = Boolean(comp.isAbsent);
        let marks = Number(comp.marks || 0);
        if (isNaN(marks) || marks < 0) marks = 0;
        if (marks > maxVal) marks = maxVal;
        return {
          marks: isAbsent ? 0 : marks,
          isAbsent,
        };
      };

      const cleanEntry = {
        student: studentId,
        ia1: formatComponent(entry.ia1, maxIA),
        ia2: formatComponent(entry.ia2, maxIA),
        ia3: formatComponent(entry.ia3, maxIA),
        assignment1: formatComponent(entry.assignment1, maxAssign),
        assignment2: formatComponent(entry.assignment2, maxAssign),
        labContinuous: formatComponent(entry.labContinuous, 30),
        labInternalTest: formatComponent(entry.labInternalTest, 20),
        remarks: entry.remarks ? entry.remarks.trim() : '',
      };

      // Calculate Best-of-Two and Total CIE via Model static engine
      return InternalAssessment.calculateStudentEntry(cleanEntry, activeConfig, sheet.assessmentType);
    });

    sheet.entries = validatedEntries;

    // Record audit log
    sheet.auditLog.push({
      action: sheet.status === 'published' ? 'MARKS_CORRECTED' : 'DRAFT_SAVED',
      performedBy: req.user._id,
      timestamp: new Date(),
      comments: `Marks saved by ${req.user.name} (${validatedEntries.length} students evaluated)`,
    });

    await sheet.save();

    const populatedSheet = await populateAssessmentSheet(sheet._id);

    res.status(200).json({
      success: true,
      message:
        sheet.status === 'published'
          ? 'Published marks updated and CIE totals recalculated successfully.'
          : 'Marks saved and CIE totals calculated successfully.',
      data: populatedSheet,
    });
  } catch (error) {
    console.error('Error saving draft marks:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to save draft marks.',
      error: error.message,
    });
  }
};

// =============================================================================
// 4. POST /api/marks/submit
// Faculty submits the marks sheet to HOD for scrutiny and approval
// =============================================================================
exports.submitMarksToHod = async (req, res) => {
  try {
    const { sheetId, assessmentId, comments = '' } = req.body;
    const targetId = sheetId || assessmentId;

    if (!targetId) {
      return res.status(400).json({
        success: false,
        message: 'Assessment Sheet ID is required.',
      });
    }

    const sheet = await InternalAssessment.findById(targetId).populate('course');
    if (!sheet) {
      return res.status(404).json({
        success: false,
        message: 'Assessment sheet not found.',
      });
    }

    const isAuthorized = await checkFacultyCourseAuthorization(req.user, sheet.course);
    if (!isAuthorized) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You are not authorized to submit marks for this course.',
      });
    }

    if (sheet.status !== 'draft') {
      return res.status(400).json({
        success: false,
        message: `Sheet is already in '${sheet.status}' status.`,
      });
    }

    // Ensure all entries are calculated before submission
    sheet.entries = sheet.entries.map((entry) =>
      InternalAssessment.calculateStudentEntry(entry.toObject ? entry.toObject() : entry, sheet.config, sheet.assessmentType)
    );

    sheet.status = 'submitted';
    sheet.submittedAt = new Date();
    sheet.submittedBy = req.user._id;
    sheet.rejectionReason = '';

    sheet.auditLog.push({
      action: 'SUBMITTED_TO_HOD',
      performedBy: req.user._id,
      timestamp: new Date(),
      comments: comments || `Marksheet submitted for HOD verification by ${req.user.name}`,
    });

    await sheet.save();

    res.status(200).json({
      success: true,
      message: 'Marks sheet submitted successfully to HOD for verification.',
      data: sheet,
    });
  } catch (error) {
    console.error('Error submitting marks to HOD:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to submit marks to HOD.',
      error: error.message,
    });
  }
};

// =============================================================================
// 5. POST /api/marks/approve
// HOD or Admin approves and freezes the assessment sheet
// =============================================================================
exports.approveMarks = async (req, res) => {
  try {
    const { sheetId, assessmentId, comments = '' } = req.body;
    const targetId = sheetId || assessmentId;

    if (!targetId) {
      return res.status(400).json({
        success: false,
        message: 'Assessment Sheet ID is required.',
      });
    }

    const sheet = await InternalAssessment.findById(targetId).populate('course');
    if (!sheet) {
      return res.status(404).json({
        success: false,
        message: 'Assessment sheet not found.',
      });
    }

    // Role check: HOD must match department
    if (req.user.role === 'hod' && req.user.department !== sheet.department) {
      return res.status(403).json({
        success: false,
        message: `Access denied: HOD can only approve marks for their department (${req.user.department}).`,
      });
    }

    if (sheet.status !== 'submitted') {
      return res.status(400).json({
        success: false,
        message: `Only submitted marksheets can be approved. Current status is '${sheet.status}'.`,
      });
    }

    sheet.status = 'approved';
    sheet.approvedAt = new Date();
    sheet.approvedBy = req.user._id;

    sheet.auditLog.push({
      action: 'APPROVED_BY_HOD',
      performedBy: req.user._id,
      timestamp: new Date(),
      comments: comments || `Marks verified, approved and frozen by HOD ${req.user.name}`,
    });

    await sheet.save();

    res.status(200).json({
      success: true,
      message: 'Marks approved and frozen successfully by HOD.',
      data: sheet,
    });
  } catch (error) {
    console.error('Error approving marks:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to approve marks.',
      error: error.message,
    });
  }
};

// =============================================================================
// 6. POST /api/marks/reject
// HOD or Admin sends back marksheet with a reason for correction
// =============================================================================
exports.rejectMarks = async (req, res) => {
  try {
    const { sheetId, assessmentId, reason, rejectionReason } = req.body;
    const targetId = sheetId || assessmentId;
    const feedbackReason = reason || rejectionReason;

    if (!targetId || !feedbackReason) {
      return res.status(400).json({
        success: false,
        message: 'Sheet ID and a specific rejection reason are required.',
      });
    }

    const sheet = await InternalAssessment.findById(targetId).populate('course');
    if (!sheet) {
      return res.status(404).json({
        success: false,
        message: 'Assessment sheet not found.',
      });
    }

    if (req.user.role === 'hod' && req.user.department !== sheet.department) {
      return res.status(403).json({
        success: false,
        message: `Access denied: HOD can only review marks for their department (${req.user.department}).`,
      });
    }

    sheet.status = 'draft';
    sheet.rejectionReason = feedbackReason.trim();

    sheet.auditLog.push({
      action: 'REJECTED_BY_HOD',
      performedBy: req.user._id,
      timestamp: new Date(),
      comments: `Returned for revision by ${req.user.name}. Reason: ${feedbackReason.trim()}`,
    });

    await sheet.save();

    res.status(200).json({
      success: true,
      message: 'Marks sheet returned to faculty for revision.',
      data: sheet,
    });
  } catch (error) {
    console.error('Error rejecting marks:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to reject marks.',
      error: error.message,
    });
  }
};

// =============================================================================
// 7. POST /api/marks/publish
// Faculty directly publishes marks to student portals (no HOD/Admin approval needed)
// =============================================================================
exports.publishMarks = async (req, res) => {
  try {
    if (req.user.role !== 'faculty') {
      return res.status(403).json({
        success: false,
        message: 'Only assigned faculty members can publish marks.',
      });
    }

    const { sheetId, assessmentId } = req.body;
    const targetId = sheetId || assessmentId;

    if (!targetId) {
      return res.status(400).json({
        success: false,
        message: 'Sheet ID is required.',
      });
    }

    const sheet = await InternalAssessment.findById(targetId).populate('course');
    if (!sheet) {
      return res.status(404).json({
        success: false,
        message: 'Assessment sheet not found.',
      });
    }

    const isAuthorized = await checkFacultyCourseAuthorization(req.user, sheet.course);
    if (!isAuthorized) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You are not authorized to publish marks for this course.',
      });
    }

    sheet.status = 'published';
    sheet.publishedAt = new Date();
    sheet.publishedBy = req.user._id;
    sheet.rejectionReason = '';

    sheet.auditLog.push({
      action: 'PUBLISHED_TO_STUDENTS',
      performedBy: req.user._id,
      timestamp: new Date(),
      comments: `Marks published directly to student portal by faculty ${req.user.name}`,
    });

    await sheet.save();

    const populatedSheet = await populateAssessmentSheet(sheet._id);

    res.status(200).json({
      success: true,
      message: 'Marks published directly to the student portal.',
      data: populatedSheet,
    });
  } catch (error) {
    console.error('Error publishing marks:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to publish marks.',
      error: error.message,
    });
  }
};

// =============================================================================
// 7b. POST /api/marks/unpublish
// Faculty unpublishes marks back to draft mode
// =============================================================================
exports.unpublishMarks = async (req, res) => {
  try {
    if (req.user.role !== 'faculty') {
      return res.status(403).json({
        success: false,
        message: 'Only assigned faculty members can unpublish marks.',
      });
    }

    const { sheetId, assessmentId } = req.body;
    const targetId = sheetId || assessmentId;

    if (!targetId) {
      return res.status(400).json({
        success: false,
        message: 'Sheet ID is required.',
      });
    }

    const sheet = await InternalAssessment.findById(targetId).populate('course');
    if (!sheet) {
      return res.status(404).json({
        success: false,
        message: 'Assessment sheet not found.',
      });
    }

    const isAuthorized = await checkFacultyCourseAuthorization(req.user, sheet.course);
    if (!isAuthorized) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You are not authorized to manage marks for this course.',
      });
    }

    sheet.status = 'draft';
    sheet.rejectionReason = '';

    sheet.auditLog.push({
      action: 'UNPUBLISHED',
      performedBy: req.user._id,
      timestamp: new Date(),
      comments: `Marks unpublished back to draft by faculty ${req.user.name}`,
    });

    await sheet.save();

    const populatedSheet = await populateAssessmentSheet(sheet._id);

    res.status(200).json({
      success: true,
      message: 'Marksheet reverted to Draft mode.',
      data: populatedSheet,
    });
  } catch (error) {
    console.error('Error unpublishing marks:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to unpublish marks.',
      error: error.message,
    });
  }
};

// =============================================================================
// 7c. DELETE /api/marks/sheet/:sheetId
// Faculty deletes/resets the assessment sheet
// =============================================================================
exports.deleteMarksSheet = async (req, res) => {
  try {
    if (req.user.role !== 'faculty') {
      return res.status(403).json({
        success: false,
        message: 'Only assigned faculty members can delete marks.',
      });
    }

    const { sheetId } = req.params;
    const sheet = await InternalAssessment.findById(sheetId).populate('course');
    if (!sheet) {
      return res.status(404).json({
        success: false,
        message: 'Assessment sheet not found.',
      });
    }

    const isAuthorized = await checkFacultyCourseAuthorization(req.user, sheet.course);
    if (!isAuthorized) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You are not authorized to delete marks for this course.',
      });
    }

    await InternalAssessment.findByIdAndDelete(sheet._id);

    res.status(200).json({
      success: true,
      message: 'Marksheet deleted successfully.',
    });
  } catch (error) {
    console.error('Error deleting marksheet:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete marksheet.',
      error: error.message,
    });
  }
};

// =============================================================================
// 8. GET /api/marks/my-results
// Student portal: Student views their personal published IA marks across courses
// Cross-referenced with live Attendance % from Module 5
// =============================================================================
exports.getMyResults = async (req, res) => {
  try {
    let studentId = req.user._id;
    if (req.user.role !== 'student' && req.query.studentId) {
      studentId = req.query.studentId;
    }

    const student = await User.findById(studentId).select(
      'name collegeId email department semester section role'
    );

    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student not found.',
      });
    }

    // Role check: HOD and Faculty can only view students in their department
    if (
      (req.user.role === 'hod' || req.user.role === 'faculty') &&
      req.user.department !== student.department
    ) {
      return res.status(403).json({
        success: false,
        message: `Access denied: ${req.user.role.toUpperCase()} can only view marks for students within ${req.user.department}.`,
      });
    }

    // Fetch all active courses for student's department and semester
    const semesterCourses = await Course.find({
      department: student.department,
      semester: student.semester,
      isActive: true,
    }).sort({ code: 1 });

    // Fetch all assessment sheets for this student's class offering
    const allSheets = await InternalAssessment.find({
      department: student.department,
      semester: student.semester,
      section: student.section,
      'entries.student': studentId,
    })
      .populate('course', 'code name credits type')
      .populate('faculty', 'name email');

    // Also fetch live attendance summary to evaluate comprehensive VTU exam eligibility
    const attendanceStats = await Attendance.aggregate([
      { $match: { student: new mongoose.Types.ObjectId(studentId) } },
      {
        $group: {
          _id: '$course',
          total: { $sum: 1 },
          attended: {
            $sum: {
              $cond: [{ $in: ['$status', ['Present', 'Late', 'On Duty']] }, 1, 0],
            },
          },
        },
      },
    ]);

    const attendanceMap = {};
    attendanceStats.forEach((st) => {
      const pct = st.total > 0 ? Math.round((st.attended / st.total) * 10000) / 100 : 100;
      attendanceMap[st._id.toString()] = {
        total: st.total,
        attended: st.attended,
        percentage: pct,
        isEligible: pct >= 75,
        isCondonation: pct >= 65 && pct < 75,
        isCritical: pct < 65,
      };
    });

    // Build comprehensive course breakdown matching both published and pending sheets
    let totalCieEarned = 0;
    let totalCieMax = 0;
    let passingCoursesCount = 0;
    let totalCredits = 0;
    let totalWeightedGradePoints = 0;
    let hasShortageOrFailure = false;
    let hasPendingVerification = false;
    const eligibilityIneligibilityReasons = [];

    const courseResults = semesterCourses.map((course) => {
      const courseIdStr = course._id.toString();
      const sheet = allSheets.find((s) => s.course && s.course._id.toString() === courseIdStr);
      const att = attendanceMap[courseIdStr] || {
        total: 0,
        attended: 0,
        percentage: 100,
        isEligible: true,
        isCondonation: false,
        isCritical: false,
      };

      if (!sheet || sheet.status !== 'published') {
        hasPendingVerification = true;
        return {
          course,
          status: 'in_progress',
          statusLabel: 'Continuous Assessment In Progress',
          faculty: sheet?.faculty ? sheet.faculty.name : 'Department Faculty',
          assessmentType: course.type === 'lab' ? 'lab' : 'theory',
          config: sheet?.config || InternalAssessment.VTU_CONFIG,
          publishedAt: null,
          scores: null,
          attendance: att,
          isExamEligible: null, // Pending
          eligibilityStatus: 'Pending Publication',
          remarks: 'Marks have not been published by faculty yet.',
        };
      }

      // Published Sheet
      const myEntry = sheet.entries.find((e) => e.student.toString() === studentId.toString());
      if (myEntry) {
        totalCieEarned += myEntry.totalCieMarks || 0;
        totalCieMax += sheet.config?.totalCieMax || 50;
        if (myEntry.isPassing) {
          passingCoursesCount++;
        } else {
          hasShortageOrFailure = true;
          eligibilityIneligibilityReasons.push(
            `CIE Shortage in ${course.code} (${myEntry.totalCieMarks}/50, required min: 20)`
          );
        }

        const credits = Number(course.credits || 3);
        totalCredits += credits;
        totalWeightedGradePoints += (myEntry.gradePoint || 0) * credits;
      }

      if (!att.isEligible) {
        hasShortageOrFailure = true;
        eligibilityIneligibilityReasons.push(
          `Attendance Shortage in ${course.code} (${att.percentage}%, required min: 75%)`
        );
      }

      const isExamEligible = myEntry ? myEntry.isPassing && att.isEligible : false;

      return {
        course,
        status: 'published',
        statusLabel: 'Published Official CIE',
        faculty: sheet.faculty ? sheet.faculty.name : 'Department Faculty',
        assessmentType: sheet.assessmentType,
        config: sheet.config,
        publishedAt: sheet.publishedAt,
        scores: myEntry || null,
        attendance: att,
        isExamEligible,
        eligibilityStatus: isExamEligible ? 'Eligible' : 'Not Eligible',
        remarks: myEntry?.remarks || '',
      };
    });

    const publishedCourses = courseResults.filter((c) => c.status === 'published' && c.scores);
    const overallPercentage = totalCieMax > 0 ? Math.round((totalCieEarned / totalCieMax) * 10000) / 100 : 0;
    const sgpa = totalCredits > 0 ? Math.round((totalWeightedGradePoints / totalCredits) * 100) / 100 : null;

    // Combined VTU Exam Eligibility Status
    let overallEligibilityState = 'Pending Verification';
    let eligibilityExplanation = '';

    if (hasShortageOrFailure) {
      overallEligibilityState = 'Not Eligible';
      eligibilityExplanation = `Not Eligible for VTU Semester End Exams due to: ${eligibilityIneligibilityReasons.join(
        '; '
      )}. Remedial action / condonation application required.`;
    } else if (hasPendingVerification) {
      overallEligibilityState = 'Pending Verification';
      eligibilityExplanation =
        'Currently in good standing for published subjects. Final hall ticket eligibility will be confirmed once all subject marks are approved and published by the HOD.';
    } else if (publishedCourses.length > 0) {
      overallEligibilityState = 'Eligible';
      eligibilityExplanation =
        'Student satisfies all VTU requirements: Minimum 75% attendance and passing CIE marks (>= 20/50) in all subjects. Cleared to sit for VTU Examinations.';
    } else {
      overallEligibilityState = 'Pending Verification';
      eligibilityExplanation = 'Awaiting commencement of internal assessments.';
    }

    const isAllExamEligible = overallEligibilityState === 'Eligible';

    const payload = {
      student: {
        _id: student._id,
        name: student.name,
        collegeId: student.collegeId,
        department: student.department,
        semester: student.semester,
        section: student.section,
      },
      summary: {
        totalCourses: semesterCourses.length,
        totalCoursesEvaluated: publishedCourses.length,
        passingCoursesCount,
        totalCieEarned,
        totalCieMax,
        overallPercentage,
        sgpa,
        isExamEligible: isAllExamEligible,
        overallEligibilityState,
        eligibilityExplanation,
        vtuGradePoint: InternalAssessment.calculateGradePoint(overallPercentage),
        vtuGradeLetter: InternalAssessment.calculateGradeLetter(overallPercentage),
      },
      overall: {
        percentage: overallPercentage,
        sgpa,
        isExamEligible: isAllExamEligible,
        overallEligibilityState,
        eligibilityExplanation,
        vtuGradePoint: InternalAssessment.calculateGradePoint(overallPercentage),
        vtuGradeLetter: InternalAssessment.calculateGradeLetter(overallPercentage),
      },
      results: courseResults,
      subjects: courseResults,
    };

    res.status(200).json({
      success: true,
      ...payload,
      data: payload,
    });
  } catch (error) {
    console.error('Error fetching student results:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve assessment results.',
      error: error.message,
    });
  }
};

// =============================================================================
// 9. GET /api/marks/department-analytics
// Analytics & pass/fail statistics for HOD and Admin review
// =============================================================================
exports.getDepartmentAnalytics = async (req, res) => {
  try {
    const { department, semester, section = 'ALL' } = req.query;

    let targetDept = department ? department.toUpperCase() : null;

    if (req.user.role === 'hod') {
      if (targetDept && targetDept !== req.user.department) {
        return res.status(403).json({
          success: false,
          message: `Access denied: HOD can only view analytics for their department (${req.user.department}).`,
        });
      }
      targetDept = req.user.department;
    }

    const query = {};
    if (targetDept && targetDept !== 'ALL') query.department = targetDept;
    if (semester && semester !== 'ALL') query.semester = Number(semester);
    if (section && section !== 'ALL') query.section = section.toUpperCase();

    const sheets = await InternalAssessment.find(query)
      .populate('course', 'code name credits')
      .populate('faculty', 'name')
      .populate('entries.student', 'name collegeId');

    let totalStudentsEvaluated = 0;
    let totalPassing = 0;
    let totalFailing = 0;
    const courseBreakdown = [];

    sheets.forEach((sheet) => {
      let sheetPass = 0;
      let sheetFail = 0;
      let highestScore = 0;
      let scoreSum = 0;

      const failingStudents = [];

      let lowestScore = 50;
      sheet.entries.forEach((e) => {
        scoreSum += e.totalCieMarks || 0;
        if (e.totalCieMarks > highestScore) highestScore = e.totalCieMarks;
        if (e.totalCieMarks < lowestScore) lowestScore = e.totalCieMarks;

        if (e.isPassing) {
          sheetPass++;
          totalPassing++;
        } else {
          sheetFail++;
          totalFailing++;
          failingStudents.push({
            studentId: e.student?._id,
            name: e.student?.name || 'Student',
            collegeId: e.student?.collegeId || 'N/A',
            score: e.totalCieMarks,
            passingMin: sheet.config?.passingMin || 20,
          });
        }
        totalStudentsEvaluated++;
      });

      const totalEntries = sheet.entries.length;
      const passPercentage = totalEntries > 0 ? Math.round((sheetPass / totalEntries) * 10000) / 100 : 0;
      const averageScore = totalEntries > 0 ? Math.round((scoreSum / totalEntries) * 100) / 100 : 0;

      courseBreakdown.push({
        sheetId: sheet._id,
        courseId: sheet.course?._id,
        courseCode: sheet.course?.code || 'Course',
        courseName: sheet.course?.name || '',
        department: sheet.department,
        semester: sheet.semester,
        section: sheet.section,
        academicYear: sheet.academicYear,
        assessmentType: sheet.assessmentType,
        faculty: sheet.faculty?.name || 'Faculty',
        status: sheet.status,
        rejectionReason: sheet.rejectionReason,
        submittedAt: sheet.submittedAt,
        approvedAt: sheet.approvedAt,
        publishedAt: sheet.publishedAt,
        totalEnrolled: totalEntries,
        passed: sheetPass,
        failed: sheetFail,
        passPercentage,
        averageScore,
        highestScore: totalEntries > 0 ? highestScore : 0,
        lowestScore: totalEntries > 0 ? lowestScore : 0,
        failingStudents,
      });
    });

    const overallPassPercentage =
      totalStudentsEvaluated > 0
        ? Math.round((totalPassing / totalStudentsEvaluated) * 10000) / 100
        : 100;

    const totalAllScores = sheets.reduce((acc, s) => {
      return acc + s.entries.reduce((eAcc, e) => eAcc + (e.totalCieMarks || 0), 0);
    }, 0);
    const averageCie =
      totalStudentsEvaluated > 0
        ? Math.round((totalAllScores / totalStudentsEvaluated) * 100) / 100
        : 0;

    const summaryObj = {
      totalAssessmentSheets: sheets.length,
      totalStudentsEvaluated,
      totalPassing,
      totalFailing,
      overallPassPercentage,
      averageCie,
    };

    const payload = {
      department: targetDept,
      metrics: summaryObj,
      summary: summaryObj,
      courses: courseBreakdown,
      courseBreakdown,
    };

    res.status(200).json({
      success: true,
      ...payload,
      data: payload,
    });
  } catch (error) {
    console.error('Error fetching department marks analytics:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve marks analytics.',
      error: error.message,
    });
  }
};

// =============================================================================
// 10. GET /api/marks/consolidated-register
// Consolidated VTU IA Marks Register & VTU Form-A Report Generator
// Cross-references Marks + Live Attendance for combined exam eligibility
// =============================================================================
exports.getConsolidatedRegister = async (req, res) => {
  try {
    const { department, semester, section = 'ALL', academicYear = '2026-2027', courseId } = req.query;

    let targetDept = department ? department.toUpperCase() : null;

    if (req.user.role === 'hod' || req.user.role === 'faculty') {
      if (targetDept && targetDept !== req.user.department) {
        return res.status(403).json({
          success: false,
          message: `Access denied: ${req.user.role.toUpperCase()} can only view marks registers for their department (${req.user.department}).`,
        });
      }
      targetDept = req.user.department;
    }

    const deptFilter = targetDept && targetDept !== 'ALL' ? targetDept : 'CSE';
    const semFilter = semester && semester !== 'ALL' ? Number(semester) : 5;
    const secFilter = section && section !== 'ALL' ? section.toUpperCase() : null;

    // 1. Fetch Students
    const studentQuery = {
      role: 'student',
      department: deptFilter,
      semester: semFilter,
      isActive: true,
    };
    if (secFilter) {
      studentQuery.section = secFilter;
    }
    const students = await User.find(studentQuery)
      .select('name collegeId email department semester section')
      .sort({ collegeId: 1, name: 1 });

    // 2. Fetch Active Courses
    const courseQuery = {
      department: deptFilter,
      semester: semFilter,
      isActive: true,
    };
    if (courseId && courseId !== 'ALL') {
      courseQuery._id = courseId;
    }
    const courses = await Course.find(courseQuery)
      .populate('faculty', 'name email')
      .sort({ code: 1 });

    // 3. Fetch Internal Assessment Sheets
    const sheetQuery = {
      department: deptFilter,
      semester: semFilter,
      academicYear,
    };
    if (secFilter) {
      sheetQuery.section = secFilter;
    }
    if (courseId && courseId !== 'ALL') {
      sheetQuery.course = courseId;
    }

    const sheets = await InternalAssessment.find(sheetQuery)
      .populate('course', 'code name credits type')
      .populate('faculty', 'name email')
      .populate('approvedBy', 'name role')
      .populate('publishedBy', 'name role');

    // 4. Fetch Live Attendance Statistics
    const studentIds = students.map((s) => s._id);
    const attendanceStats = await Attendance.aggregate([
      {
        $match: {
          student: { $in: studentIds },
          department: deptFilter,
          semester: semFilter,
        },
      },
      {
        $group: {
          _id: {
            student: '$student',
            course: '$course',
          },
          total: { $sum: 1 },
          attended: {
            $sum: {
              $cond: [{ $in: ['$status', ['Present', 'Late', 'On Duty']] }, 1, 0],
            },
          },
        },
      },
    ]);

    const attendanceMap = {};
    attendanceStats.forEach((st) => {
      const key = `${st._id.student.toString()}_${st._id.course ? st._id.course.toString() : 'ALL'}`;
      const pct = st.total > 0 ? Math.round((st.attended / st.total) * 10000) / 100 : 100;
      attendanceMap[key] = {
        total: st.total,
        attended: st.attended,
        percentage: pct,
        isEligible: pct >= 75,
        isCondonation: pct >= 65 && pct < 75,
        isCritical: pct < 65,
      };
    });

    // Also calculate overall attendance per student
    const overallAttendanceStats = await Attendance.aggregate([
      {
        $match: {
          student: { $in: studentIds },
          department: deptFilter,
          semester: semFilter,
        },
      },
      {
        $group: {
          _id: '$student',
          total: { $sum: 1 },
          attended: {
            $sum: {
              $cond: [{ $in: ['$status', ['Present', 'Late', 'On Duty']] }, 1, 0],
            },
          },
        },
      },
    ]);

    const overallAttendanceMap = {};
    overallAttendanceStats.forEach((st) => {
      const pct = st.total > 0 ? Math.round((st.attended / st.total) * 10000) / 100 : 100;
      overallAttendanceMap[st._id.toString()] = {
        total: st.total,
        attended: st.attended,
        percentage: pct,
        isEligible: pct >= 75,
        isCondonation: pct >= 65 && pct < 75,
        isCritical: pct < 65,
      };
    });

    // 5. Build Consolidated Records per Student
    const sheetMap = {};
    sheets.forEach((sheet) => {
      if (sheet.course) {
        const key = `${sheet.course._id.toString()}_${sheet.section}`;
        sheetMap[key] = sheet;
        sheetMap[sheet.course._id.toString()] = sheet;
      }
    });

    const studentRegisters = [];
    let eligibleStudentsCount = 0;
    let condonationStudentsCount = 0;
    let ineligibleStudentsCount = 0;
    let pendingStudentsCount = 0;

    students.forEach((student) => {
      const studentIdStr = student._id.toString();
      const subjectMarks = [];
      let totalCieEarned = 0;
      let totalCieMax = 0;
      let hasShortageOrFailure = false;
      let hasPending = false;
      const issues = [];

      courses.forEach((course) => {
        const courseIdStr = course._id.toString();
        const sheet = sheetMap[`${courseIdStr}_${student.section}`] || sheetMap[courseIdStr];

        let entry = null;
        let isPublished = false;
        let sheetStatus = 'Not Started';

        if (sheet) {
          sheetStatus = sheet.status;
          isPublished = sheet.status === 'published';
          entry = sheet.entries.find((e) => e.student && e.student.toString() === studentIdStr);
        }

        const attKey = `${studentIdStr}_${courseIdStr}`;
        const att = attendanceMap[attKey] || {
          total: 0,
          attended: 0,
          percentage: 100,
          isEligible: true,
          isCondonation: false,
          isCritical: false,
        };

        const totalCie = entry ? entry.totalCieMarks || 0 : 0;
        const maxCie = 50;
        const isPassing = entry ? entry.isPassing : false;

        // VTU Subject Level Eligibility
        let subjectEligibility = 'Pending Verification';
        let explanation = '';

        if (!sheet || sheet.status === 'draft') {
          hasPending = true;
          subjectEligibility = 'Pending Verification';
          explanation = 'Marks in draft / not yet submitted by faculty';
        } else if (att.percentage < 65) {
          hasShortageOrFailure = true;
          subjectEligibility = 'Not Eligible';
          explanation = `Critical attendance shortage (${att.percentage}%)`;
          issues.push(`${course.code}: Attendance Shortage (${att.percentage}%)`);
        } else if (entry && totalCie < 20) {
          hasShortageOrFailure = true;
          subjectEligibility = 'Not Eligible';
          explanation = `CIE marks below passing (${totalCie}/50)`;
          issues.push(`${course.code}: CIE Failure (${totalCie}/50)`);
        } else if (att.percentage < 75) {
          subjectEligibility = 'Condonation Required';
          explanation = `Condonation required (${att.percentage}%)`;
          issues.push(`${course.code}: Attendance condonation needed (${att.percentage}%)`);
        } else if (entry && isPassing) {
          subjectEligibility = 'Eligible';
          explanation = 'Satisfies both attendance and CIE passing criteria';
        }

        if (entry) {
          totalCieEarned += totalCie;
          totalCieMax += maxCie;
        }

        subjectMarks.push({
          courseId: course._id,
          courseCode: course.code,
          courseName: course.name,
          courseType: course.type || 'theory',
          credits: course.credits || 3,
          facultyName: (sheet && sheet.faculty?.name) || course.faculty?.name || 'Faculty',
          sheetStatus,
          isPublished,
          ia1: entry ? entry.ia1 : null,
          ia2: entry ? entry.ia2 : null,
          ia3: entry ? entry.ia3 : null,
          iaAverage: entry ? entry.iaAverage : 0,
          assignment1: entry ? entry.assignment1 : null,
          assignment2: entry ? entry.assignment2 : null,
          assignmentTotal: entry ? entry.assignmentTotal : 0,
          labContinuous: entry ? entry.labContinuous : null,
          labInternalTest: entry ? entry.labInternalTest : null,
          totalCieMarks: totalCie,
          percentage: entry ? entry.percentage : 0,
          gradePoint: entry ? entry.gradePoint : 0,
          gradeLetter: entry ? entry.gradeLetter : 'F',
          isPassing,
          attendance: att,
          subjectEligibility,
          explanation,
        });
      });

      const overallAtt = overallAttendanceMap[studentIdStr] || {
        total: 0,
        attended: 0,
        percentage: 100,
        isEligible: true,
      };

      let overallEligibility = 'Eligible';
      if (hasShortageOrFailure) {
        overallEligibility = 'Not Eligible';
        ineligibleStudentsCount++;
      } else if (issues.some((i) => i.includes('condonation'))) {
        overallEligibility = 'Condonation Required';
        condonationStudentsCount++;
      } else if (hasPending || subjectMarks.length === 0) {
        overallEligibility = 'Pending Verification';
        pendingStudentsCount++;
      } else {
        overallEligibility = 'Eligible';
        eligibleStudentsCount++;
      }

      const overallPercentage = totalCieMax > 0 ? Math.round((totalCieEarned / totalCieMax) * 10000) / 100 : 0;

      studentRegisters.push({
        student: {
          _id: student._id,
          name: student.name,
          collegeId: student.collegeId,
          email: student.email,
          department: student.department,
          semester: student.semester,
          section: student.section,
        },
        subjects: subjectMarks,
        totalCieEarned,
        totalCieMax,
        overallPercentage,
        overallAttendance: overallAtt,
        overallEligibility,
        issues,
      });
    });

    const targetCourse = courseId && courseId !== 'ALL' ? courses.find((c) => c._id.toString() === courseId) : null;
    const targetSheet = targetCourse ? sheets.find((s) => s.course?._id.toString() === targetCourse._id.toString()) : null;

    res.status(200).json({
      success: true,
      metadata: {
        institution: 'Shree Devi Institute of Technology, Mangalore',
        affiliation: 'Affiliated to Visvesvaraya Technological University (VTU), Belagavi',
        approvedBy: 'AICTE, New Delhi',
        reportTitle: targetCourse
          ? 'VTU CIE FORM-A — CONTINUOUS INTERNAL EVALUATION MARKS REGISTER'
          : 'CONSOLIDATED VTU CIE MARKS & EXAM CLEARANCE REGISTER',
        department: deptFilter,
        semester: semFilter,
        section: secFilter || 'ALL',
        academicYear,
        generatedAt: new Date().toISOString(),
        vtuRegulations: {
          minAttendancePercentage: 75,
          condonationAttendancePercentage: 65,
          minCiePassingMarks: 20,
          maxCieMarks: 50,
        },
      },
      singleCourse: targetCourse
        ? {
            courseId: targetCourse._id,
            code: targetCourse.code,
            name: targetCourse.name,
            type: targetCourse.type || 'theory',
            credits: targetCourse.credits || 3,
            faculty: (targetSheet && targetSheet.faculty?.name) || targetCourse.faculty?.name || 'Faculty',
            status: targetSheet ? targetSheet.status : 'draft',
            approvedBy: targetSheet?.approvedBy?.name,
            publishedBy: targetSheet?.publishedBy?.name,
            approvedAt: targetSheet?.approvedAt,
            config: targetSheet ? targetSheet.config : InternalAssessment.VTU_CONFIG,
          }
        : null,
      courses,
      students: studentRegisters,
      summary: {
        totalStudents: students.length,
        totalCourses: courses.length,
        eligibleStudentsCount,
        condonationStudentsCount,
        ineligibleStudentsCount,
        pendingStudentsCount,
      },
    });
  } catch (error) {
    console.error('Error generating consolidated register:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate consolidated VTU IA marks register.',
      error: error.message,
    });
  }
};
