const Material = require('../models/Material');
const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const Course = require('../models/Course');
const User = require('../models/User');
const Timetable = require('../models/Timetable');

/**
 * Helper to check faculty course assignment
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
// 1. GET /api/repository-oversight/stats (HOD / Admin Repository KPI Dashboard)
// =============================================================================
exports.getOversightStats = async (req, res) => {
  try {
    const isHod = req.user.role === 'hod';
    const dept = isHod ? req.user.department : req.query.department;

    const matQuery = {};
    const assignQuery = {};

    if (dept && dept !== 'ALL') {
      matQuery.department = dept.toUpperCase();
      assignQuery.department = dept.toUpperCase();
    }

    const now = new Date();

    // 1. Materials Count
    const totalMaterials = await Material.countDocuments(matQuery);

    // 2. Assignments Metrics
    const assignments = await Assignment.find(assignQuery).select('_id dueDate status department course');
    const totalAssignments = assignments.length;
    const activeAssignments = assignments.filter((a) => a.dueDate >= now && a.status !== 'closed').length;
    const expiredAssignments = totalAssignments - activeAssignments;

    const assignmentIds = assignments.map((a) => a._id);

    // 3. Submissions Metrics
    const totalSubmissions = await Submission.countDocuments({ assignment: { $in: assignmentIds } });
    const gradedSubmissions = await Submission.countDocuments({
      assignment: { $in: assignmentIds },
      status: 'graded',
    });
    const lateSubmissions = await Submission.countDocuments({
      assignment: { $in: assignmentIds },
      isLate: true,
    });
    const pendingEvaluations = Math.max(0, totalSubmissions - gradedSubmissions);

    // 4. Department Breakdown (for Admin institution-wide, or Sem-wise for HOD)
    let breakdown = [];
    if (req.user.role === 'admin' && (!dept || dept === 'ALL')) {
      const allDepts = ['CSE', 'ISE', 'AIML', 'ECE', 'ME', 'CIVIL', 'MBA', 'MCA'];
      breakdown = await Promise.all(
        allDepts.map(async (d) => {
          const mCount = await Material.countDocuments({ department: d });
          const aList = await Assignment.find({ department: d }).select('_id');
          const aIds = aList.map((a) => a._id);
          const sCount = await Submission.countDocuments({ assignment: { $in: aIds } });
          const gCount = await Submission.countDocuments({ assignment: { $in: aIds }, status: 'graded' });
          return {
            department: d,
            totalMaterials: mCount,
            totalAssignments: aList.length,
            totalSubmissions: sCount,
            gradedSubmissions: gCount,
            pendingEvaluations: Math.max(0, sCount - gCount),
          };
        })
      );
    } else {
      // Semester breakdown within department
      const targetDept = dept || req.user.department;
      const sems = [1, 2, 3, 4, 5, 6, 7, 8];
      breakdown = await Promise.all(
        sems.map(async (s) => {
          const mCount = await Material.countDocuments({ department: targetDept, semester: s });
          const aList = await Assignment.find({ department: targetDept, semester: s }).select('_id');
          const aIds = aList.map((a) => a._id);
          const sCount = await Submission.countDocuments({ assignment: { $in: aIds } });
          const gCount = await Submission.countDocuments({ assignment: { $in: aIds }, status: 'graded' });
          return {
            semester: `Semester ${s}`,
            department: targetDept,
            totalMaterials: mCount,
            totalAssignments: aList.length,
            totalSubmissions: sCount,
            gradedSubmissions: gCount,
            pendingEvaluations: Math.max(0, sCount - gCount),
          };
        })
      );
      breakdown = breakdown.filter((b) => b.totalMaterials > 0 || b.totalAssignments > 0);
    }

    res.status(200).json({
      success: true,
      data: {
        totalMaterials,
        totalAssignments,
        activeAssignments,
        expiredAssignments,
        totalSubmissions,
        gradedSubmissions,
        lateSubmissions,
        pendingEvaluations,
        breakdown,
      },
    });
  } catch (error) {
    console.error('Error fetching oversight stats:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve repository oversight metrics.',
      error: error.message,
    });
  }
};

// =============================================================================
// 2. GET /api/repository-oversight/compliance (Assignment Compliance Tracking)
// =============================================================================
exports.getComplianceTracking = async (req, res) => {
  try {
    const { department, semester, section, courseId, academicYear } = req.query;

    const query = {};

    if (req.user.role === 'hod') {
      query.department = req.user.department;
    } else if (req.user.role === 'admin' && department && department !== 'ALL') {
      query.department = department.toUpperCase();
    }

    if (semester && semester !== 'ALL') query.semester = Number(semester);
    if (section && section !== 'ALL') query.section = section.toUpperCase();
    if (courseId && courseId !== 'ALL') query.course = courseId;
    if (academicYear && academicYear !== 'ALL') query.academicYear = academicYear;

    const assignments = await Assignment.find(query)
      .populate('course', 'code name department credits')
      .populate('faculty', 'name email collegeId')
      .sort({ createdAt: -1 });

    const now = new Date();

    const complianceRecords = await Promise.all(
      assignments.map(async (assignment) => {
        // Find assigned student cohort
        const cohortQuery = {
          role: 'student',
          isActive: { $ne: false },
          department: assignment.department,
          semester: assignment.semester,
        };
        if (assignment.section && assignment.section !== 'ALL') {
          cohortQuery.section = assignment.section;
        }

        const totalAssigned = await User.countDocuments(cohortQuery);

        // Fetch submissions for this assignment
        const submissions = await Submission.find({ assignment: assignment._id }).select('isLate status marksObtained');
        const totalSubmitted = submissions.length;
        const gradedCount = submissions.filter((s) => s.status === 'graded').length;
        const lateCount = submissions.filter((s) => s.isLate === true).length;
        const pendingSubmissions = Math.max(0, totalAssigned - totalSubmitted);
        const pendingGrading = Math.max(0, totalSubmitted - gradedCount);

        const completionPercentage =
          totalAssigned > 0 ? Number(((totalSubmitted / totalAssigned) * 100).toFixed(1)) : 0;

        const isPastDue = now > assignment.dueDate;

        return {
          _id: assignment._id,
          title: assignment.title,
          category: assignment.category,
          course: assignment.course,
          faculty: assignment.faculty,
          department: assignment.department,
          semester: assignment.semester,
          section: assignment.section,
          dueDate: assignment.dueDate,
          maxMarks: assignment.maxMarks,
          status: assignment.status,
          isPastDue,
          totalAssigned,
          totalSubmitted,
          pendingSubmissions,
          lateCount,
          gradedCount,
          pendingGrading,
          completionPercentage,
        };
      })
    );

    // Aggregate summary KPI for the current filter
    const totalAssignedSum = complianceRecords.reduce((acc, c) => acc + c.totalAssigned, 0);
    const totalSubmittedSum = complianceRecords.reduce((acc, c) => acc + c.totalSubmitted, 0);
    const totalGradedSum = complianceRecords.reduce((acc, c) => acc + c.gradedCount, 0);
    const totalLateSum = complianceRecords.reduce((acc, c) => acc + c.lateCount, 0);
    const overallCompletionRate =
      totalAssignedSum > 0 ? Number(((totalSubmittedSum / totalAssignedSum) * 100).toFixed(1)) : 0;

    res.status(200).json({
      success: true,
      count: complianceRecords.length,
      summary: {
        totalAssignments: complianceRecords.length,
        totalAssignedSum,
        totalSubmittedSum,
        totalGradedSum,
        totalLateSum,
        overallCompletionRate,
      },
      data: complianceRecords,
    });
  } catch (error) {
    console.error('Error fetching compliance tracking:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve assignment compliance metrics.',
      error: error.message,
    });
  }
};

// =============================================================================
// 3. GET /api/repository-oversight/register/:assignmentId (Submission Completion Register)
// =============================================================================
exports.getSubmissionRegister = async (req, res) => {
  try {
    const { assignmentId } = req.params;

    const assignment = await Assignment.findById(assignmentId)
      .populate('course', 'code name department credits')
      .populate('faculty', 'name email collegeId');

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: 'Assignment not found.',
      });
    }

    // Role-based Access Check
    if (req.user.role === 'student') {
      return res.status(403).json({
        success: false,
        message: 'Access denied: Students cannot access the consolidated submission register.',
      });
    }

    if (req.user.role === 'hod' && req.user.department !== assignment.department) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You can only view registers for your department.',
      });
    }

    if (req.user.role === 'faculty') {
      const isAuthorized = await checkFacultyCourseAuthorization(req.user, assignment.course._id);
      if (!isAuthorized) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: You are not assigned to this course.',
        });
      }
    }

    // Fetch cohort students
    const cohortQuery = {
      role: 'student',
      isActive: { $ne: false },
      department: assignment.department,
      semester: assignment.semester,
    };
    if (assignment.section && assignment.section !== 'ALL') {
      cohortQuery.section = assignment.section;
    }

    const students = await User.find(cohortQuery)
      .select('name email collegeId department semester section')
      .sort({ collegeId: 1, name: 1 });

    // Fetch all submissions for this assignment
    const submissions = await Submission.find({ assignment: assignment._id }).populate('gradedBy', 'name email');

    const subMap = {};
    submissions.forEach((s) => {
      subMap[s.student.toString()] = s;
    });

    const marksList = [];

    // Map each student to their submission entry
    const register = students.map((student, idx) => {
      const sub = subMap[student._id.toString()];

      if (sub) {
        let status = sub.status;
        if (sub.isLate && status !== 'graded') status = 'late';
        if (sub.marksObtained !== null && sub.marksObtained !== undefined) {
          marksList.push(sub.marksObtained);
        }

        return {
          slNo: idx + 1,
          studentId: student._id,
          name: student.name,
          usn: student.collegeId || 'N/A',
          email: student.email,
          section: student.section,
          hasSubmitted: true,
          status: status, // 'submitted', 'late', 'graded'
          isLate: sub.isLate,
          submittedAt: sub.submittedAt,
          fileCount: sub.files ? sub.files.length : 0,
          hasText: !!(sub.textContent && sub.textContent.trim().length > 0),
          textContent: sub.textContent,
          marksObtained: sub.marksObtained,
          maxMarks: assignment.maxMarks,
          feedback: sub.feedback || '',
          gradedBy: sub.gradedBy ? sub.gradedBy.name : null,
          gradedAt: sub.gradedAt,
        };
      }

      return {
        slNo: idx + 1,
        studentId: student._id,
        name: student.name,
        usn: student.collegeId || 'N/A',
        email: student.email,
        section: student.section,
        hasSubmitted: false,
        status: 'missing',
        isLate: false,
        submittedAt: null,
        fileCount: 0,
        hasText: false,
        textContent: '',
        marksObtained: null,
        maxMarks: assignment.maxMarks,
        feedback: '',
        gradedBy: null,
        gradedAt: null,
      };
    });

    // Compute register summary KPIs
    const totalStudents = students.length;
    const submittedCount = register.filter((r) => r.hasSubmitted).length;
    const missingCount = register.filter((r) => !r.hasSubmitted).length;
    const lateCount = register.filter((r) => r.isLate).length;
    const gradedCount = register.filter((r) => r.status === 'graded').length;

    const averageMarks =
      marksList.length > 0
        ? Number((marksList.reduce((a, b) => a + b, 0) / marksList.length).toFixed(1))
        : 0;
    const highestMarks = marksList.length > 0 ? Math.max(...marksList) : 0;
    const lowestMarks = marksList.length > 0 ? Math.min(...marksList) : 0;

    res.status(200).json({
      success: true,
      assignment: {
        _id: assignment._id,
        title: assignment.title,
        description: assignment.description,
        courseCode: assignment.course?.code,
        courseName: assignment.course?.name,
        department: assignment.department,
        semester: assignment.semester,
        section: assignment.section,
        academicYear: assignment.academicYear,
        facultyName: assignment.faculty?.name,
        dueDate: assignment.dueDate,
        maxMarks: assignment.maxMarks,
        category: assignment.category,
        status: assignment.status,
      },
      summary: {
        totalStudents,
        submittedCount,
        missingCount,
        lateCount,
        gradedCount,
        completionPercentage:
          totalStudents > 0 ? Number(((submittedCount / totalStudents) * 100).toFixed(1)) : 0,
        averageMarks,
        highestMarks,
        lowestMarks,
      },
      register,
    });
  } catch (error) {
    console.error('Error fetching submission register:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to generate submission completion register.',
      error: error.message,
    });
  }
};
