const mongoose = require('mongoose');
const Attendance = require('../models/Attendance');
const Course = require('../models/Course');
const User = require('../models/User');
const Timetable = require('../models/Timetable');

// =============================================================================
// HELPER: Normalize Date to Midnight UTC (00:00:00.000Z)
// =============================================================================
const normalizeDate = (rawDate) => {
  const d = new Date(rawDate || Date.now());
  if (isNaN(d.getTime())) {
    throw new Error('Invalid date format provided');
  }
  d.setUTCHours(0, 0, 0, 0);
  return d;
};

// =============================================================================
// HELPER: Verify Faculty Assignment to Course
// =============================================================================
const checkFacultyCourseAuthorization = async (user, course) => {
  if (!course) return false;
  // Admin has access to all courses across all departments
  if (user.role === 'admin') return true;

  // HOD has access to all courses in their department
  if (user.role === 'hod') {
    return user.department === course.department;
  }

  // Faculty must be explicitly assigned as course faculty OR have an active timetable slot
  if (user.role === 'faculty') {
    const assignedFacultyId = course.faculty?._id || course.faculty;
    if (assignedFacultyId && assignedFacultyId.toString() === user._id.toString()) {
      return true;
    }

    // Check if faculty is assigned in an active timetable slot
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
// 1. GET /api/attendance/assigned-courses
// Returns courses the authenticated user is authorized to manage attendance for
// =============================================================================
exports.getAssignedCourses = async (req, res) => {
  try {
    const user = req.user;
    let query = { isActive: true };

    if (user.role === 'admin') {
      // Admin sees all courses
    } else if (user.role === 'hod') {
      // HOD sees all courses in their department
      query.department = user.department;
    } else if (user.role === 'faculty') {
      // Courses directly assigned OR assigned via timetable slots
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
        message: 'Students are not authorized to view assigned courses list.',
      });
    }

    const courses = await Course.find(query)
      .populate('faculty', 'name email collegeId')
      .sort({ department: 1, semester: 1, code: 1 });

    res.status(200).json({
      success: true,
      count: courses.length,
      data: courses,
    });
  } catch (error) {
    console.error('Error fetching assigned courses:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch assigned courses.',
      error: error.message,
    });
  }
};

// =============================================================================
// 2. GET /api/attendance/students-for-marking
// Retrieves active students for a class with existing session status if marked
// =============================================================================
exports.getStudentsForMarking = async (req, res) => {
  try {
    const { department, semester, section = 'A', courseId, date, period } = req.query;

    if (!department || !semester) {
      return res.status(400).json({
        success: false,
        message: 'Department and semester are required query parameters.',
      });
    }

    const targetDept = department.toUpperCase();
    if (
      (req.user.role === 'hod' || req.user.role === 'faculty') &&
      targetDept !== req.user.department
    ) {
      return res.status(403).json({
        success: false,
        message: `Access denied: ${req.user.role.toUpperCase()} can only view students within ${req.user.department}.`,
      });
    }

    if (courseId && req.user.role === 'faculty') {
      const course = await Course.findById(courseId);
      if (!course || !(await checkFacultyCourseAuthorization(req.user, course))) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: You are not authorized to access this course.',
        });
      }
    }

    // 1. Fetch all active students in the specified class
    const students = await User.find({
      role: 'student',
      department: department.toUpperCase(),
      semester: Number(semester),
      section: section.toUpperCase(),
      isActive: true,
    })
      .select('name collegeId email department semester section')
      .sort({ collegeId: 1, name: 1 });

    // 2. If courseId, date, and period are provided, load existing attendance records if any
    let existingRecordsMap = {};
    let sessionMeta = null;

    if (courseId && date && period !== undefined) {
      const normalized = normalizeDate(date);
      const existingAttendance = await Attendance.find({
        course: courseId,
        date: normalized,
        period: Number(period),
        section: section.toUpperCase(),
      }).populate('markedBy', 'name');

      if (existingAttendance.length > 0) {
        existingAttendance.forEach((rec) => {
          existingRecordsMap[rec.student.toString()] = {
            id: rec._id,
            status: rec.status,
            remarks: rec.remarks || '',
            topicCovered: rec.topicCovered || '',
          };
        });

        const firstRec = existingAttendance[0];
        sessionMeta = {
          alreadyMarked: true,
          markedBy: firstRec.markedBy ? firstRec.markedBy.name : 'Unknown',
          markedAt: firstRec.updatedAt || firstRec.createdAt,
          topicCovered: firstRec.topicCovered || '',
          totalMarked: existingAttendance.length,
        };
      }
    }

    // 3. Format students with either saved status or default 'Present'
    const studentList = students.map((std) => {
      const existing = existingRecordsMap[std._id.toString()];
      return {
        _id: std._id,
        name: std.name,
        collegeId: std.collegeId || 'N/A',
        email: std.email,
        status: existing ? existing.status : 'Present',
        remarks: existing ? existing.remarks : '',
        recordId: existing ? existing.id : null,
      };
    });

    res.status(200).json({
      success: true,
      count: studentList.length,
      sessionMeta: sessionMeta || { alreadyMarked: false },
      data: studentList,
    });
  } catch (error) {
    console.error('Error fetching students for marking:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve students for attendance marking.',
      error: error.message,
    });
  }
};

// =============================================================================
// 3. POST /api/attendance/mark
// Marks attendance for an entire class session (Batch Upsert)
// Prevents duplicate records; updates if re-submitting for the same slot
// =============================================================================
exports.markAttendance = async (req, res) => {
  try {
    const {
      courseId,
      department,
      semester,
      section = 'A',
      date,
      period = 1,
      attendanceType = 'period',
      topicCovered = '',
      records = [],
      academicYear = '2026-2027',
    } = req.body;

    // 1. Basic validation
    if (!courseId) {
      return res.status(400).json({
        success: false,
        message: 'Course ID is required.',
      });
    }

    if (!department || !semester) {
      return res.status(400).json({
        success: false,
        message: 'Department and semester are required.',
      });
    }

    if (!Array.isArray(records) || records.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Records array cannot be empty. Please include student attendance entries.',
      });
    }

    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({
        success: false,
        message: 'Course not found with provided ID.',
      });
    }

    // 2. Authorization check: Faculty can only mark for assigned courses
    const isAuthorized = await checkFacultyCourseAuthorization(req.user, course);
    if (!isAuthorized) {
      return res.status(403).json({
        success: false,
        message: `Access denied: You are not authorized to mark attendance for ${course.code} - ${course.name}.`,
      });
    }

    const normalizedDate = normalizeDate(date);
    const periodNumber = Number(period);

    if (periodNumber < 0 || periodNumber > 7) {
      return res.status(400).json({
        success: false,
        message: 'Period number must be between 1 and 7 (or 0 for daily attendance).',
      });
    }

    const allowedStatuses = ['Present', 'Absent', 'Late', 'On Duty'];

    // 3. Build atomic bulk upsert operations to prevent duplicates
    let presentCount = 0;
    let absentCount = 0;
    let lateCount = 0;
    let onDutyCount = 0;

    const bulkOps = records.map((entry) => {
      const studentId = entry.studentId || entry._id;
      const status = allowedStatuses.includes(entry.status) ? entry.status : 'Present';
      const remarks = entry.remarks ? entry.remarks.trim() : '';

      if (status === 'Present') presentCount++;
      else if (status === 'Absent') absentCount++;
      else if (status === 'Late') lateCount++;
      else if (status === 'On Duty') onDutyCount++;

      return {
        updateOne: {
          filter: {
            student: studentId,
            course: courseId,
            date: normalizedDate,
            period: periodNumber,
          },
          update: {
            $set: {
              faculty: req.user._id,
              department: department.toUpperCase(),
              semester: Number(semester),
              section: section.toUpperCase(),
              academicYear,
              attendanceType,
              status,
              markedBy: req.user._id,
              topicCovered: topicCovered ? topicCovered.trim() : '',
              remarks,
            },
            $setOnInsert: {
              student: studentId,
              course: courseId,
              date: normalizedDate,
              period: periodNumber,
            },
          },
          upsert: true,
        },
      };
    });

    const bulkResult = await Attendance.bulkWrite(bulkOps);

    res.status(200).json({
      success: true,
      message: `Attendance marked successfully for ${records.length} students.`,
      summary: {
        totalStudents: records.length,
        present: presentCount,
        absent: absentCount,
        late: lateCount,
        onDuty: onDutyCount,
        date: normalizedDate.toISOString().split('T')[0],
        period: periodNumber,
        courseCode: course.code,
        courseName: course.name,
        upsertedCount: bulkResult.upsertedCount,
        modifiedCount: bulkResult.modifiedCount,
      },
    });
  } catch (error) {
    console.error('Error marking attendance:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to record attendance.',
      error: error.message,
    });
  }
};

// =============================================================================
// 4. GET /api/attendance/session
// Retrieves recorded attendance for a single class period session
// =============================================================================
exports.getSessionAttendance = async (req, res) => {
  try {
    const { courseId, date, period = 1, section = 'A' } = req.query;

    if (!courseId || !date) {
      return res.status(400).json({
        success: false,
        message: 'Course ID and Date are required query parameters.',
      });
    }

    const sessionCourse = await Course.findById(courseId);
    if (!sessionCourse) {
      return res.status(404).json({ success: false, message: 'Course not found.' });
    }
    if (!(await checkFacultyCourseAuthorization(req.user, sessionCourse))) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You are not authorized to view attendance for this course.',
      });
    }

    const normalizedDate = normalizeDate(date);
    const periodNumber = Number(period);

    const records = await Attendance.find({
      course: courseId,
      date: normalizedDate,
      period: periodNumber,
      section: section.toUpperCase(),
    })
      .populate('student', 'name collegeId email')
      .populate('course', 'code name department')
      .populate('faculty', 'name email')
      .populate('markedBy', 'name email')
      .populate('auditLog.modifiedBy', 'name role')
      .sort({ 'student.collegeId': 1, 'student.name': 1 });

    res.status(200).json({
      success: true,
      count: records.length,
      data: records,
    });
  } catch (error) {
    console.error('Error fetching session attendance:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve session attendance.',
      error: error.message,
    });
  }
};

// =============================================================================
// 5. GET /api/attendance/my-attendance
// Student portal: Student views their own subject-wise attendance & VTU %
// =============================================================================
exports.getMyAttendance = async (req, res) => {
  try {
    // If student, force their own ID. If admin/hod/faculty testing, allow passing studentId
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

    // Role check: HOD and Faculty can only view attendance details for students within their department
    if (
      (req.user.role === 'hod' || req.user.role === 'faculty') &&
      req.user.department !== student.department
    ) {
      return res.status(403).json({
        success: false,
        message: `Access denied: ${req.user.role.toUpperCase()} can only view attendance details for students within ${req.user.department}.`,
      });
    }

    // 1. Fetch all courses for student's department and semester
    const courses = await Course.find({
      department: student.department,
      semester: student.semester,
      isActive: true,
    }).populate('faculty', 'name email');

    // 2. Fetch all attendance records for this student
    const attendanceRecords = await Attendance.find({ student: studentId })
      .populate('course', 'code name credits type')
      .populate('faculty', 'name')
      .sort({ date: -1, period: -1 });

    // Group records by course
    const courseStatsMap = {};
    courses.forEach((c) => {
      courseStatsMap[c._id.toString()] = {
        course: {
          _id: c._id,
          code: c.code,
          name: c.name,
          credits: c.credits,
          type: c.type,
          faculty: c.faculty ? c.faculty.name : 'Unallocated',
        },
        totalClasses: 0,
        attendedClasses: 0,
        absentClasses: 0,
        lateClasses: 0,
        onDutyClasses: 0,
      };
    });

    // Populate counts from records
    attendanceRecords.forEach((rec) => {
      const cId = rec.course ? rec.course._id.toString() : null;
      if (cId && courseStatsMap[cId]) {
        courseStatsMap[cId].totalClasses += 1;
        if (rec.status === 'Present') {
          courseStatsMap[cId].attendedClasses += 1;
        } else if (rec.status === 'Late') {
          courseStatsMap[cId].attendedClasses += 1;
          courseStatsMap[cId].lateClasses += 1;
        } else if (rec.status === 'On Duty') {
          courseStatsMap[cId].attendedClasses += 1;
          courseStatsMap[cId].onDutyClasses += 1;
        } else if (rec.status === 'Absent') {
          courseStatsMap[cId].absentClasses += 1;
        }
      }
    });

    // 3. Compute stats with VTU 75% thresholds for each course
    let grandTotalClasses = 0;
    let grandAttendedClasses = 0;

    const subjectsSummary = Object.values(courseStatsMap).map((item) => {
      const stats = Attendance.calculateStats(item.totalClasses, item.attendedClasses, 75);
      grandTotalClasses += item.totalClasses;
      grandAttendedClasses += item.attendedClasses;

      return {
        ...item,
        stats,
      };
    });

    // 4. Overall aggregate percentage
    const overallStats = Attendance.calculateStats(grandTotalClasses, grandAttendedClasses, 75);

    res.status(200).json({
      success: true,
      student: {
        _id: student._id,
        name: student.name,
        collegeId: student.collegeId,
        department: student.department,
        semester: student.semester,
        section: student.section,
      },
      overallStats,
      subjectsSummary,
      recentHistory: attendanceRecords.slice(0, 15), // Last 15 lecture logs
    });
  } catch (error) {
    console.error('Error fetching student attendance:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve attendance records.',
      error: error.message,
    });
  }
};

// =============================================================================
// 6. GET /api/attendance/class-summary
// Generates consolidated class attendance report with student percentages
// =============================================================================
exports.getClassSummary = async (req, res) => {
  try {
    const { department, semester, section = 'ALL', courseId } = req.query;

    if (!department || !semester) {
      return res.status(400).json({
        success: false,
        message: 'Department and semester are required.',
      });
    }

    // Role check: HOD and Faculty must match department (and course if faculty specifies one)
    if (
      (req.user.role === 'hod' || req.user.role === 'faculty') &&
      req.user.department !== department.toUpperCase()
    ) {
      return res.status(403).json({
        success: false,
        message: `Access denied: You can only view summaries for your department (${req.user.department}).`,
      });
    }
    if (courseId && courseId !== 'ALL' && req.user.role === 'faculty') {
      const targetCourse = await Course.findById(courseId);
      if (!targetCourse || !(await checkFacultyCourseAuthorization(req.user, targetCourse))) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: You are not authorized to view summaries for this course.',
        });
      }
    }

    // 1. Fetch all students in this class
    const studentFilter = {
      role: 'student',
      department: department.toUpperCase(),
      semester: Number(semester),
      isActive: true,
    };
    if (section && section.toUpperCase() !== 'ALL') {
      studentFilter.section = section.toUpperCase();
    }

    const students = await User.find(studentFilter)
      .select('name collegeId email department semester section')
      .sort({ collegeId: 1, name: 1 });

    const studentIds = students.map((s) => s._id);

    // 2. Build attendance query
    const attendanceQuery = {
      student: { $in: studentIds },
      department: department.toUpperCase(),
      semester: Number(semester),
    };
    if (section && section.toUpperCase() !== 'ALL') {
      attendanceQuery.section = section.toUpperCase();
    }

    if (courseId && courseId !== 'ALL') {
      attendanceQuery.course = courseId;
    }

    // 3. Aggregate student attendance
    const attendanceStats = await Attendance.aggregate([
      { $match: attendanceQuery },
      {
        $group: {
          _id: '$student',
          total: { $sum: 1 },
          attended: {
            $sum: {
              $cond: [{ $in: ['$status', ['Present', 'Late', 'On Duty']] }, 1, 0],
            },
          },
          absent: {
            $sum: {
              $cond: [{ $eq: ['$status', 'Absent'] }, 1, 0],
            },
          },
          late: {
            $sum: {
              $cond: [{ $eq: ['$status', 'Late'] }, 1, 0],
            },
          },
          onDuty: {
            $sum: {
              $cond: [{ $eq: ['$status', 'On Duty'] }, 1, 0],
            },
          },
        },
      },
    ]);

    const statsMap = {};
    attendanceStats.forEach((st) => {
      statsMap[st._id.toString()] = st;
    });

    let eligibleCount = 0;
    let condonationCount = 0;
    let criticalCount = 0;

    const studentSummaries = students.map((s) => {
      const stat = statsMap[s._id.toString()] || {
        total: 0,
        attended: 0,
        absent: 0,
        late: 0,
        onDuty: 0,
      };

      const calculated = Attendance.calculateStats(stat.total, stat.attended, 75);

      if (calculated.status === 'Eligible') eligibleCount++;
      else if (calculated.status === 'Condonation Required') condonationCount++;
      else criticalCount++;

      return {
        _id: s._id,
        name: s.name,
        collegeId: s.collegeId || 'N/A',
        email: s.email,
        department: s.department,
        semester: s.semester,
        section: s.section,
        totalClasses: calculated.total,
        attendedClasses: calculated.attended,
        absentClasses: calculated.absent,
        percentage: calculated.percentage,
        status: calculated.status,
        isEligible: calculated.isEligible,
        classesNeeded: calculated.classesNeeded,
        classesCanMiss: calculated.classesCanMiss,
      };
    });

    res.status(200).json({
      success: true,
      classInfo: {
        department: department.toUpperCase(),
        semester: Number(semester),
        section: section.toUpperCase(),
        totalStudents: students.length,
      },
      metrics: {
        eligibleCount,
        condonationCount,
        criticalCount,
      },
      data: studentSummaries,
    });
  } catch (error) {
    console.error('Error generating class attendance summary:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate class summary.',
      error: error.message,
    });
  }
};

// =============================================================================
// 7. GET /api/attendance/shortage
// VTU Shortage List (< 75%) with recovery calculator for HOD & Admin
// =============================================================================
exports.getShortageList = async (req, res) => {
  try {
    const { department, semester, section, threshold = 75, courseId } = req.query;
    const targetThreshold = Number(threshold) || 75;

    let studentQuery = { role: 'student', isActive: true };

    // HOD & Faculty department isolation enforcement
    if (req.user.role === 'hod' || req.user.role === 'faculty') {
      if (department && department !== 'ALL' && department.toUpperCase() !== req.user.department) {
        return res.status(403).json({
          success: false,
          message: `Access denied: ${req.user.role.toUpperCase()} can only view shortage for their department (${req.user.department}).`,
        });
      }
      studentQuery.department = req.user.department;
    } else if (department && department !== 'ALL') {
      studentQuery.department = department.toUpperCase();
    }

    if (semester && semester !== 'ALL') studentQuery.semester = Number(semester);
    if (section && section !== 'ALL') studentQuery.section = section.toUpperCase();

    const students = await User.find(studentQuery).select(
      'name collegeId email department semester section phone'
    );
    const studentIds = students.map((s) => s._id);

    const matchQuery = { student: { $in: studentIds } };
    if (courseId && courseId !== 'ALL') matchQuery.course = new mongoose.Types.ObjectId(courseId);

    const aggStats = await Attendance.aggregate([
      { $match: matchQuery },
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

    const statMap = {};
    aggStats.forEach((s) => {
      statMap[s._id.toString()] = s;
    });

    const shortageStudents = [];

    students.forEach((std) => {
      const record = statMap[std._id.toString()];
      if (record && record.total > 0) {
        const stats = Attendance.calculateStats(record.total, record.attended, targetThreshold);
        if (!stats.isEligible) {
          shortageStudents.push({
            _id: std._id,
            name: std.name,
            collegeId: std.collegeId || 'N/A',
            email: std.email,
            phone: std.phone || 'N/A',
            department: std.department,
            semester: std.semester,
            section: std.section,
            totalClasses: stats.total,
            attendedClasses: stats.attended,
            absentClasses: stats.absent,
            percentage: stats.percentage,
            status: stats.status,
            classesNeeded: stats.classesNeeded,
          });
        }
      }
    });

    // Sort by lowest percentage first
    shortageStudents.sort((a, b) => a.percentage - b.percentage);

    res.status(200).json({
      success: true,
      threshold: targetThreshold,
      count: shortageStudents.length,
      data: shortageStudents,
    });
  } catch (error) {
    console.error('Error fetching attendance shortage list:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve attendance shortage list.',
      error: error.message,
    });
  }
};

// =============================================================================
// 8. PUT /api/attendance/record/:id
// Corrects attendance for a student with complete audit history log
// =============================================================================
exports.correctAttendanceRecord = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, reason } = req.body;

    if (!status || !reason) {
      return res.status(400).json({
        success: false,
        message: 'Both status and reason are required to correct an attendance record.',
      });
    }

    const allowedStatuses = ['Present', 'Absent', 'Late', 'On Duty'];
    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Allowed values: ${allowedStatuses.join(', ')}`,
      });
    }

    const record = await Attendance.findById(id).populate('course');
    if (!record) {
      return res.status(404).json({
        success: false,
        message: 'Attendance record not found.',
      });
    }

    // Role check: Faculty can only correct their own courses, HOD within department, Admin anywhere
    if (record.course) {
      const isAuthorized = await checkFacultyCourseAuthorization(req.user, record.course);
      if (!isAuthorized) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: You are not authorized to modify attendance for this course.',
        });
      }
    } else if (
      (req.user.role === 'hod' || req.user.role === 'faculty') &&
      record.department !== req.user.department
    ) {
      return res.status(403).json({
        success: false,
        message: `Access denied: You can only modify attendance within ${req.user.department}.`,
      });
    }

    const previousStatus = record.status;

    // Append to audit log
    record.auditLog.push({
      modifiedBy: req.user._id,
      modifiedAt: new Date(),
      previousStatus,
      newStatus: status,
      reason: reason.trim(),
    });

    record.status = status;
    await record.save();

    res.status(200).json({
      success: true,
      message: `Attendance status updated from ${previousStatus} to ${status}.`,
      data: record,
    });
  } catch (error) {
    console.error('Error correcting attendance record:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update attendance record.',
      error: error.message,
    });
  }
};

// =============================================================================
// 9. GET /api/attendance/overview (Admin & HOD)
// Returns high-level executive attendance KPIs, department & semester breakdowns
// =============================================================================
exports.getDepartmentOverview = async (req, res) => {
  try {
    const { department, academicYear = '2026-2027', threshold = 75 } = req.query;
    const targetThreshold = Number(threshold) || 75;

    let targetDept = department ? department.toUpperCase() : null;

    if (req.user.role === 'hod') {
      if (targetDept && targetDept !== req.user.department) {
        return res.status(403).json({
          success: false,
          message: `Access denied: HOD can only view monitoring data for their department (${req.user.department}).`,
        });
      }
      targetDept = req.user.department;
    }

    // Student query
    const studentQuery = { role: 'student', isActive: true };
    if (targetDept && targetDept !== 'ALL') {
      studentQuery.department = targetDept;
    }

    const students = await User.find(studentQuery).select(
      'name collegeId department semester section'
    );
    const studentIds = students.map((s) => s._id);

    // Aggregate attendance per student
    const aggStats = await Attendance.aggregate([
      {
        $match: {
          student: { $in: studentIds },
          academicYear,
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

    const statMap = {};
    aggStats.forEach((s) => {
      statMap[s._id.toString()] = s;
    });

    let totalAttendedSum = 0;
    let studentsWithRecordsCount = 0;
    let aboveThresholdCount = 0;
    let condonationCount = 0;
    let criticalCount = 0;

    const deptStatsMap = {};
    const semStatsMap = {};

    students.forEach((std) => {
      const rec = statMap[std._id.toString()];
      const dept = std.department;
      const sem = std.semester || 1;

      if (!deptStatsMap[dept]) {
        deptStatsMap[dept] = { totalStudents: 0, sumPercentage: 0, aboveThreshold: 0, belowThreshold: 0 };
      }
      if (!semStatsMap[sem]) {
        semStatsMap[sem] = { totalStudents: 0, sumPercentage: 0, aboveThreshold: 0, belowThreshold: 0 };
      }

      deptStatsMap[dept].totalStudents++;
      semStatsMap[sem].totalStudents++;

      if (rec && rec.total > 0) {
        const stats = Attendance.calculateStats(rec.total, rec.attended, targetThreshold);
        totalAttendedSum += stats.percentage;
        studentsWithRecordsCount++;

        deptStatsMap[dept].sumPercentage += stats.percentage;
        semStatsMap[sem].sumPercentage += stats.percentage;

        if (stats.isEligible) {
          aboveThresholdCount++;
          deptStatsMap[dept].aboveThreshold++;
          semStatsMap[sem].aboveThreshold++;
        } else {
          deptStatsMap[dept].belowThreshold++;
          semStatsMap[sem].belowThreshold++;
          if (stats.percentage < 60) criticalCount++;
          else condonationCount++;
        }
      } else {
        // Safe handling for students with zero attendance records
        deptStatsMap[dept].aboveThreshold++;
        semStatsMap[sem].aboveThreshold++;
        aboveThresholdCount++;
      }
    });

    const averageAttendance = studentsWithRecordsCount > 0
      ? Math.round((totalAttendedSum / studentsWithRecordsCount) * 100) / 100
      : 100;

    const departmentBreakdown = Object.keys(deptStatsMap).map((d) => ({
      department: d,
      totalStudents: deptStatsMap[d].totalStudents,
      aboveThreshold: deptStatsMap[d].aboveThreshold,
      belowThreshold: deptStatsMap[d].belowThreshold,
      avgAttendance: deptStatsMap[d].totalStudents > 0
        ? Math.round((deptStatsMap[d].sumPercentage / deptStatsMap[d].totalStudents) * 100) / 100
        : 100,
    }));

    const semesterBreakdown = Object.keys(semStatsMap).map((s) => ({
      semester: Number(s),
      totalStudents: semStatsMap[s].totalStudents,
      aboveThreshold: semStatsMap[s].aboveThreshold,
      belowThreshold: semStatsMap[s].belowThreshold,
      avgAttendance: semStatsMap[s].totalStudents > 0
        ? Math.round((semStatsMap[s].sumPercentage / semStatsMap[s].totalStudents) * 100) / 100
        : 100,
    })).sort((a, b) => a.semester - b.semester);

    res.status(200).json({
      success: true,
      overview: {
        totalStudents: students.length,
        averageAttendance,
        aboveThresholdCount,
        belowThresholdCount: condonationCount + criticalCount,
        condonationCount,
        criticalCount,
        targetThreshold,
      },
      departmentBreakdown,
      semesterBreakdown,
    });
  } catch (error) {
    console.error('Error generating attendance overview:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate attendance overview.',
      error: error.message,
    });
  }
};

// =============================================================================
// 10. GET /api/attendance/monthly-register (Admin & HOD)
// Returns consolidated multi-subject matrix for official VTU Form B PDF Export
// =============================================================================
exports.getMonthlyRegister = async (req, res) => {
  try {
    const { department, semester, section = 'A', academicYear = '2026-2027', threshold = 75 } = req.query;
    const targetThreshold = Number(threshold) || 75;

    if (!department || !semester) {
      return res.status(400).json({
        success: false,
        message: 'Department and semester are required.',
      });
    }

    // Role check: HOD and Faculty must match department
    if (
      (req.user.role === 'hod' || req.user.role === 'faculty') &&
      req.user.department !== department.toUpperCase()
    ) {
      return res.status(403).json({
        success: false,
        message: `Access denied: ${req.user.role.toUpperCase()} can only export attendance for their department (${req.user.department}).`,
      });
    }

    const dept = department.toUpperCase();
    const sem = Number(semester);
    const sec = section.toUpperCase();

    // 1. Fetch all courses for this department & semester
    const courses = await Course.find({
      department: dept,
      semester: sem,
      isActive: true,
    })
      .populate('faculty', 'name email collegeId')
      .sort({ code: 1 });

    const courseIds = courses.map((c) => c._id);

    // 2. Fetch all students in this class
    const studentQuery = {
      role: 'student',
      department: dept,
      semester: sem,
      isActive: true,
    };
    if (sec !== 'ALL') {
      studentQuery.section = sec;
    }

    const students = await User.find(studentQuery)
      .select('name collegeId email department semester section')
      .sort({ collegeId: 1, name: 1 });

    const studentIds = students.map((s) => s._id);

    // 3. Aggregate subject-wise attendance for all students in this class
    const aggStats = await Attendance.aggregate([
      {
        $match: {
          student: { $in: studentIds },
          course: { $in: courseIds },
          academicYear,
        },
      },
      {
        $group: {
          _id: { student: '$student', course: '$course' },
          total: { $sum: 1 },
          attended: {
            $sum: {
              $cond: [{ $in: ['$status', ['Present', 'Late', 'On Duty']] }, 1, 0],
            },
          },
          absent: {
            $sum: {
              $cond: [{ $eq: ['$status', 'Absent'] }, 1, 0],
            },
          },
        },
      },
    ]);

    // Build lookup map: `${studentId}_${courseId}` -> { total, attended, absent }
    const statMap = {};
    aggStats.forEach((entry) => {
      const key = `${entry._id.student.toString()}_${entry._id.course.toString()}`;
      statMap[key] = entry;
    });

    let eligibleStudents = 0;
    let condonationStudents = 0;
    let criticalStudents = 0;
    let totalPercentSum = 0;

    // 4. Build comprehensive matrix for each student
    const studentRegisters = students.map((std) => {
      let studentTotalConducted = 0;
      let studentTotalAttended = 0;
      const subjectsMap = {};

      courses.forEach((c) => {
        const key = `${std._id.toString()}_${c._id.toString()}`;
        const st = statMap[key] || { total: 0, attended: 0, absent: 0 };
        const subPct = st.total > 0 ? Math.round((st.attended / st.total) * 10000) / 100 : 100;

        subjectsMap[c.code] = {
          courseId: c._id,
          code: c.code,
          name: c.name,
          total: st.total,
          attended: st.attended,
          absent: st.absent,
          percentage: subPct,
          isEligible: subPct >= targetThreshold,
        };

        studentTotalConducted += st.total;
        studentTotalAttended += st.attended;
      });

      const overall = Attendance.calculateStats(
        studentTotalConducted,
        studentTotalAttended,
        targetThreshold
      );

      totalPercentSum += overall.percentage;
      if (overall.status === 'Eligible') eligibleStudents++;
      else if (overall.status === 'Condonation Required') condonationStudents++;
      else criticalStudents++;

      return {
        _id: std._id,
        name: std.name,
        collegeId: std.collegeId || 'N/A',
        department: std.department,
        semester: std.semester,
        section: std.section,
        subjects: subjectsMap,
        totalConducted: overall.total,
        totalAttended: overall.attended,
        totalAbsent: overall.absent,
        overallPercentage: overall.percentage,
        status: overall.status,
        isEligible: overall.isEligible,
        classesNeeded: overall.classesNeeded,
      };
    });

    const averagePercentage = students.length > 0
      ? Math.round((totalPercentSum / students.length) * 100) / 100
      : 100;

    res.status(200).json({
      success: true,
      meta: {
        collegeName: 'Shree Devi Institute of Technology',
        affiliation: 'Affiliated to VTU, Belagavi & Approved by AICTE, New Delhi',
        department: dept,
        semester: sem,
        section: sec,
        academicYear,
        threshold: targetThreshold,
        generatedAt: new Date().toISOString(),
        totalStudents: students.length,
        eligibleStudents,
        condonationStudents,
        criticalStudents,
        averagePercentage,
      },
      courses: courses.map((c) => ({
        _id: c._id,
        code: c.code,
        name: c.name,
        credits: c.credits,
        type: c.type,
        faculty: c.faculty ? c.faculty.name : 'Unallocated',
      })),
      registers: studentRegisters,
    });
  } catch (error) {
    console.error('Error generating monthly register:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate monthly register.',
      error: error.message,
    });
  }
};
