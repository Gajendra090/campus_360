const Backlog = require('../models/Backlog');
const User = require('../models/User');
const Course = require('../models/Course');

// =============================================================================
// @desc    Get Current Student's Backlogs (Active & Cleared)
// @route   GET /api/backlogs/my-backlogs
// @access  Private (Student)
// =============================================================================
const getMyBacklogs = async (req, res) => {
  try {
    const studentId = req.user._id;

    const backlogs = await Backlog.find({ student: studentId })
      .populate('course', 'code name credits type')
      .sort({ semesterFailed: 1, createdAt: -1 });

    const activeBacklogs = backlogs.filter((b) => b.status === 'active');
    const clearedBacklogs = backlogs.filter((b) => b.status === 'cleared');

    return res.status(200).json({
      success: true,
      data: {
        summary: {
          totalBacklogsRecorded: backlogs.length,
          activeCount: activeBacklogs.length,
          clearedCount: clearedBacklogs.length,
          isEligibleForPromotions: activeBacklogs.length <= 4, // VTU vertical progression guideline
        },
        activeBacklogs,
        clearedBacklogs,
        allBacklogs: backlogs,
      },
    });
  } catch (error) {
    console.error('Get My Backlogs Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve backlog records.',
      error: error.message,
    });
  }
};

// =============================================================================
// @desc    Get Specific Student's Backlog Record
// @route   GET /api/backlogs/student/:id
// @access  Private (Faculty, HOD, Admin)
// =============================================================================
const getStudentBacklogs = async (req, res) => {
  try {
    const studentId = req.params.id;
    const student = await User.findById(studentId).select('name collegeId department semester section');

    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student not found.',
      });
    }

    // HOD & Faculty restriction: department check
    if (
      (req.user.role === 'hod' || req.user.role === 'faculty') &&
      req.user.department !== student.department
    ) {
      return res.status(403).json({
        success: false,
        message: `Unauthorized: ${req.user.role.toUpperCase()} can only inspect students within ${req.user.department}.`,
      });
    }

    const backlogs = await Backlog.find({ student: studentId })
      .populate('course', 'code name credits type')
      .populate('loggedBy', 'name role')
      .sort({ semesterFailed: 1 });

    const active = backlogs.filter((b) => b.status === 'active');
    const cleared = backlogs.filter((b) => b.status === 'cleared');

    return res.status(200).json({
      success: true,
      data: {
        student,
        summary: {
          total: backlogs.length,
          active: active.length,
          cleared: cleared.length,
        },
        activeBacklogs: active,
        clearedBacklogs: cleared,
      },
    });
  } catch (error) {
    console.error('Get Student Backlogs Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve student backlogs.',
      error: error.message,
    });
  }
};

// =============================================================================
// @desc    Get Department / Institutional Backlog Overview & Register
// @route   GET /api/backlogs/overview
// @access  Private (Admin, HOD)
// =============================================================================
const getBacklogOverview = async (req, res) => {
  try {
    const query = {};
    if (req.user.role === 'hod') {
      query.department = req.user.department;
    } else if (req.query.department && req.query.department !== 'ALL') {
      query.department = req.query.department.toUpperCase();
    }

    if (req.query.status && req.query.status !== 'ALL') {
      query.status = req.query.status;
    }

    if (req.query.semester && req.query.semester !== 'ALL') {
      query.semesterFailed = Number(req.query.semester);
    }

    const backlogs = await Backlog.find(query)
      .populate('student', 'name collegeId department semester section')
      .populate('course', 'code name credits type')
      .sort({ createdAt: -1 });

    const totalActive = backlogs.filter((b) => b.status === 'active').length;
    const totalCleared = backlogs.filter((b) => b.status === 'cleared').length;

    // Course-wise aggregation
    const courseStatsMap = {};
    backlogs.forEach((b) => {
      const code = b.course?.code || 'UNKNOWN';
      const name = b.course?.name || 'Unknown Course';
      if (!courseStatsMap[code]) {
        courseStatsMap[code] = { code, name, count: 0, active: 0, cleared: 0 };
      }
      courseStatsMap[code].count += 1;
      if (b.status === 'active') courseStatsMap[code].active += 1;
      if (b.status === 'cleared') courseStatsMap[code].cleared += 1;
    });

    return res.status(200).json({
      success: true,
      data: {
        totalRecords: backlogs.length,
        totalActive,
        totalCleared,
        courseFailureBreakdown: Object.values(courseStatsMap),
        backlogs,
      },
    });
  } catch (error) {
    console.error('Get Backlog Overview Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve backlog overview.',
      error: error.message,
    });
  }
};

// =============================================================================
// @desc    Register a New Academic Backlog
// @route   POST /api/backlogs
// @access  Private (Admin, HOD)
// =============================================================================
const createBacklog = async (req, res) => {
  try {
    const {
      studentId,
      courseId,
      semesterFailed,
      academicYear,
      examType = 'regular',
      initialMarks = 0,
      remarks = 'Initial regular examination failure',
    } = req.body;

    if (!studentId || !courseId || !semesterFailed) {
      return res.status(400).json({
        success: false,
        message: 'Student, course, and semester failed are required.',
      });
    }

    const student = await User.findById(studentId);
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found.' });
    }

    if (req.user.role === 'hod' && student.department !== req.user.department) {
      return res.status(403).json({
        success: false,
        message: `Access denied: HOD can only manage backlogs for ${req.user.department} students.`,
      });
    }

    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ success: false, message: 'Course not found.' });
    }

    // Check if an active backlog already exists for this student and course
    const existing = await Backlog.findOne({
      student: studentId,
      course: courseId,
      status: 'active',
    });

    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'An active backlog record already exists for this student and course.',
      });
    }

    const newBacklog = await Backlog.create({
      student: studentId,
      course: courseId,
      department: student.department,
      semesterFailed: Number(semesterFailed),
      academicYear: academicYear || '2024-2025',
      examType,
      status: 'active',
      attemptsCount: 1,
      attempts: [
        {
          attemptNumber: 1,
          examDate: new Date(),
          examMonthYear: 'Regular-Exam',
          externalMarksSecured: Number(initialMarks),
          grade: 'F',
          status: 'failed',
          remarks,
        },
      ],
      loggedBy: req.user._id,
    });

    return res.status(201).json({
      success: true,
      message: `Backlog recorded for ${student.name} in ${course.code} - ${course.name}.`,
      data: newBacklog,
    });
  } catch (error) {
    console.error('Create Backlog Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to record backlog.',
      error: error.message,
    });
  }
};

// =============================================================================
// @desc    Record a Supplementary / Retest Attempt
// @route   POST /api/backlogs/:id/attempt
// @access  Private (Admin, HOD)
// =============================================================================
const recordAttempt = async (req, res) => {
  try {
    const backlogId = req.params.id;
    const {
      examMonthYear = 'Supple-2025',
      externalMarksSecured = 0,
      status = 'failed', // 'failed', 'cleared', 'absent'
      grade = 'F',
      remarks = '',
    } = req.body;

    const backlog = await Backlog.findById(backlogId);
    if (!backlog) {
      return res.status(404).json({ success: false, message: 'Backlog record not found.' });
    }

    if (req.user.role === 'hod' && backlog.department !== req.user.department) {
      return res.status(403).json({
        success: false,
        message: `Access denied: HOD can only record attempts for ${req.user.department} students.`,
      });
    }

    const nextAttemptNumber = backlog.attempts.length + 1;
    backlog.attemptsCount = nextAttemptNumber;

    backlog.attempts.push({
      attemptNumber: nextAttemptNumber,
      examDate: new Date(),
      examMonthYear,
      externalMarksSecured: Number(externalMarksSecured),
      grade,
      status,
      remarks,
    });

    if (status === 'cleared') {
      backlog.status = 'cleared';
      backlog.clearedDate = new Date();
    }

    await backlog.save();

    return res.status(200).json({
      success: true,
      message: `Attempt #${nextAttemptNumber} recorded. Status: ${status.toUpperCase()}.`,
      data: backlog,
    });
  } catch (error) {
    console.error('Record Attempt Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to record examination attempt.',
      error: error.message,
    });
  }
};

// =============================================================================
// @desc    Mark Backlog as Cleared
// @route   PATCH /api/backlogs/:id/clear
// @access  Private (Admin, HOD)
// =============================================================================
const clearBacklog = async (req, res) => {
  try {
    const backlogId = req.params.id;
    const { clearedInSemester, finalMarks = 40, grade = 'E', remarks = 'Cleared in supplementary examination' } = req.body;

    const backlog = await Backlog.findById(backlogId);
    if (!backlog) {
      return res.status(404).json({ success: false, message: 'Backlog record not found.' });
    }

    if (req.user.role === 'hod' && backlog.department !== req.user.department) {
      return res.status(403).json({
        success: false,
        message: `Access denied: HOD can only clear backlogs for ${req.user.department} students.`,
      });
    }

    backlog.status = 'cleared';
    backlog.clearedDate = new Date();
    if (clearedInSemester) backlog.clearedInSemester = Number(clearedInSemester);

    // Also add a cleared attempt entry if needed
    const lastAttempt = backlog.attempts[backlog.attempts.length - 1];
    if (lastAttempt && lastAttempt.status !== 'cleared') {
      backlog.attempts.push({
        attemptNumber: backlog.attempts.length + 1,
        examDate: new Date(),
        examMonthYear: 'Clearance-Exam',
        externalMarksSecured: Number(finalMarks),
        grade,
        status: 'cleared',
        remarks,
      });
      backlog.attemptsCount = backlog.attempts.length;
    }

    await backlog.save();

    return res.status(200).json({
      success: true,
      message: 'Backlog marked as cleared successfully.',
      data: backlog,
    });
  } catch (error) {
    console.error('Clear Backlog Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to clear backlog.',
      error: error.message,
    });
  }
};

module.exports = {
  getMyBacklogs,
  getStudentBacklogs,
  getBacklogOverview,
  createBacklog,
  recordAttempt,
  clearBacklog,
};
