const mongoose = require('mongoose');
const crypto = require('crypto');
const ExamSchedule = require('../models/ExamSchedule');
const ExamRegistration = require('../models/ExamRegistration');
const SemesterResult = require('../models/SemesterResult');
const InternalAssessment = require('../models/InternalAssessment');
const User = require('../models/User');
const Course = require('../models/Course');
const Backlog = require('../models/Backlog');

const VALID_DEPARTMENTS = new Set([
  'CSE', 'ISE', 'AIML', 'ECE', 'ME', 'CIVIL', 'MBA', 'MCA', 'BASIC',
]);
const ALLOWED_SESSION_TIMES = new Set([
  'Morning (9:30 AM - 12:30 PM)',
  'Afternoon (2:00 PM - 5:00 PM)',
]);
const ALLOWED_SCHEDULE_STATUS = new Set(['draft', 'published', 'archived']);
const ALLOWED_GRADES = new Set(['O', 'A+', 'A', 'B+', 'B', 'C', 'P', 'F']);
const ALLOWED_SUBJECT_RESULTS = new Set(['PASS', 'FAIL', 'ABSENT']);
const ALLOWED_CLASSES_AWARDED = new Set([
  'FIRST CLASS WITH DISTINCTION',
  'FIRST CLASS',
  'SECOND CLASS',
  'PASS CLASS',
  'FAIL',
]);

const validateScheduleHeader = ({ department, semester, examSession, academicYear, status }) => {
  const dept = String(department || '').trim().toUpperCase();
  if (!VALID_DEPARTMENTS.has(dept)) {
    return { error: 'Please provide a valid department code (e.g., CSE, ISE, ECE).' };
  }
  const sem = Number(semester);
  if (!Number.isInteger(sem) || sem < 1 || sem > 8) {
    return { error: 'Semester must be an integer between 1 and 8.' };
  }
  const session = String(examSession || '').trim();
  if (!session) {
    return { error: 'Exam session is required (e.g. Dec 2026 / Jan 2027).' };
  }
  const year = String(academicYear || '2026-2027').trim();
  if (!year) {
    return { error: 'Academic year is required.' };
  }
  const normalizedStatus = String(status || 'published').trim().toLowerCase();
  if (!ALLOWED_SCHEDULE_STATUS.has(normalizedStatus)) {
    return { error: 'Status must be draft, published, or archived.' };
  }
  return { department: dept, semester: sem, examSession: session, academicYear: year, status: normalizedStatus };
};

const validateAndBuildScheduleSlots = async (rawSlots, department, semester) => {
  if (!Array.isArray(rawSlots) || rawSlots.length === 0) {
    return { error: 'At least one examination slot is required.' };
  }

  const courseIds = rawSlots.map((s) => String(s?.course || s?.courseId || '').trim());
  if (courseIds.some((id) => !mongoose.Types.ObjectId.isValid(id))) {
    return { error: 'Every examination slot must reference a valid course ID.' };
  }

  const courses = await Course.find({ _id: { $in: courseIds }, isActive: true });
  const courseMap = new Map(courses.map((c) => [String(c._id), c]));

  const seenCourses = new Set();
  const seenDateSessions = new Set();
  const normalizedSlots = [];

  for (let i = 0; i < rawSlots.length; i++) {
    const raw = rawSlots[i];
    const courseId = String(raw.course || raw.courseId).trim();
    const course = courseMap.get(courseId);
    if (!course) {
      return { error: `Slot ${i + 1}: Referenced active course not found.` };
    }
    if (course.department !== department || Number(course.semester) !== semester) {
      return {
        error: `Slot ${i + 1}: Course ${course.code} (${course.department} Sem ${course.semester}) does not match ${department} Sem ${semester}.`,
      };
    }
    if (seenCourses.has(courseId)) {
      return { error: `Duplicate course ${course.code} in examination schedule.` };
    }
    seenCourses.add(courseId);

    const parsedDate = new Date(raw.examDate);
    if (!raw.examDate || Number.isNaN(parsedDate.getTime())) {
      return { error: `Slot ${i + 1} (${course.code}): Valid examination date is required.` };
    }

    const sessionTime = String(raw.sessionTime || 'Morning (9:30 AM - 12:30 PM)').trim();
    if (!ALLOWED_SESSION_TIMES.has(sessionTime)) {
      return { error: `Slot ${i + 1} (${course.code}): Invalid session time selected.` };
    }

    const dateSessionKey = `${parsedDate.toISOString().slice(0, 10)}|${sessionTime}`;
    if (seenDateSessions.has(dateSessionKey)) {
      return {
        error: `Schedule conflict: Multiple courses scheduled on ${parsedDate.toISOString().slice(0, 10)} during ${sessionTime}.`,
      };
    }
    seenDateSessions.add(dateSessionKey);

    const maxMarks = raw.maxMarks !== undefined ? Number(raw.maxMarks) : 100;
    if (!Number.isFinite(maxMarks) || maxMarks < 1 || maxMarks > 200) {
      return { error: `Slot ${i + 1} (${course.code}): Max marks must be between 1 and 200.` };
    }

    normalizedSlots.push({
      course: course._id,
      examDate: parsedDate,
      sessionTime,
      maxMarks,
      examBlock: String(raw.examBlock || 'Main Engineering Block - 3rd Floor').trim(),
    });
  }

  normalizedSlots.sort((a, b) => a.examDate - b.examDate);
  return { slots: normalizedSlots };
};

const validateAndBuildResultSubjects = async (rawSubjects, department, semester) => {
  if (!Array.isArray(rawSubjects) || rawSubjects.length === 0) {
    return { error: 'At least one subject result entry is required.' };
  }

  const courseIds = rawSubjects.map((s) => String(s?.course || s?.courseId || '').trim());
  if (courseIds.some((id) => !mongoose.Types.ObjectId.isValid(id))) {
    return { error: 'Every subject result must reference a valid course ID.' };
  }

  const courses = await Course.find({ _id: { $in: courseIds }, isActive: true });
  const courseMap = new Map(courses.map((c) => [String(c._id), c]));
  const seenCourses = new Set();
  const normalized = [];

  for (let i = 0; i < rawSubjects.length; i++) {
    const raw = rawSubjects[i];
    const courseId = String(raw.course || raw.courseId).trim();
    const course = courseMap.get(courseId);
    if (!course) {
      return { error: `Subject ${i + 1}: Active course not found.` };
    }
    if (course.department !== department || Number(course.semester) !== semester) {
      return {
        error: `Subject ${course.code} belongs to ${course.department} Sem ${course.semester}, expected ${department} Sem ${semester}.`,
      };
    }
    if (seenCourses.has(courseId)) {
      return { error: `Duplicate subject ${course.code} in semester result.` };
    }
    seenCourses.add(courseId);

    const internalMarks = Number(raw.internalMarks);
    const externalMarks = Number(raw.externalMarks);
    if (!Number.isFinite(internalMarks) || internalMarks < 0 || internalMarks > 50) {
      return { error: `${course.code}: CIE internal marks must be between 0 and 50.` };
    }
    if (!Number.isFinite(externalMarks) || externalMarks < 0 || externalMarks > 50) {
      return { error: `${course.code}: SEE external marks must be between 0 and 50.` };
    }

    const totalMarks = Math.round((internalMarks + externalMarks) * 100) / 100;
    const credits = raw.credits !== undefined ? Number(raw.credits) : Number(course.credits || 3);
    if (!Number.isFinite(credits) || credits < 1 || credits > 10) {
      return { error: `${course.code}: Credits must be between 1 and 10.` };
    }

    // Reuse existing InternalAssessment 10-point scale only when Admin omits explicit grade fields
    const grade = raw.grade
      ? String(raw.grade).trim().toUpperCase()
      : InternalAssessment.calculateGradeLetter(totalMarks);
    if (!ALLOWED_GRADES.has(grade)) {
      return { error: `${course.code}: Grade '${grade}' is invalid.` };
    }

    const gradePoints =
      raw.gradePoints !== undefined && raw.gradePoints !== ''
        ? Number(raw.gradePoints)
        : InternalAssessment.calculateGradePoint(totalMarks);
    if (!Number.isFinite(gradePoints) || gradePoints < 0 || gradePoints > 10) {
      return { error: `${course.code}: Grade points must be between 0 and 10.` };
    }

    const resultStatus = String(raw.result || '').trim().toUpperCase();
    if (!ALLOWED_SUBJECT_RESULTS.has(resultStatus)) {
      return { error: `${course.code}: Subject result must be explicitly set to PASS, FAIL, or ABSENT.` };
    }

    normalized.push({
      course: course._id,
      code: course.code,
      name: course.name,
      credits,
      internalMarks,
      externalMarks,
      totalMarks,
      grade,
      gradePoints,
      result: resultStatus,
    });
  }

  return { subjects: normalized };
};

// =============================================================================
// @desc    Get Published Exam Timetable for Department & Semester
// @route   GET /api/exams/timetable
// @access  Private (All authenticated users)
// =============================================================================
const getExamTimetable = async (req, res) => {
  try {
    const department = (req.query.department || req.user.department || 'CSE').toUpperCase();
    const semester = req.query.semester ? Number(req.query.semester) : req.user.semester || 5;

    let schedule = await ExamSchedule.findOne({
      department,
      semester,
      status: 'published',
    })
      .sort({ updatedAt: -1 })
      .populate('slots.course', 'code name credits type')
      .populate('publishedBy', 'name');

    return res.status(200).json({
      success: true,
      data: schedule || null,
    });
  } catch (error) {
    console.error('Get Exam Timetable Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve examination timetable.',
      error: error.message,
    });
  }
};

// =============================================================================
// @desc    Get Student's Official VTU Hall Ticket / Admit Card
// @route   GET /api/exams/hall-ticket/:id?
// @access  Private (Student views own; Faculty/HOD/Admin can inspect)
// =============================================================================
const getStudentHallTicket = async (req, res) => {
  try {
    let studentId = req.user._id;
    const requestedId = req.params.id || req.query.studentId;

    if (req.user.role === 'student') {
      if (requestedId && String(requestedId).trim() !== String(req.user._id)) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: Students can only view their own hall ticket.',
        });
      }
    } else if (requestedId) {
      studentId = String(requestedId).trim();
    }

    if (!mongoose.Types.ObjectId.isValid(studentId)) {
      return res.status(400).json({ success: false, message: 'Invalid student identifier format.' });
    }

    const student = await User.findById(studentId).select(
      'name collegeId department semester section email phone role'
    );
    if (!student || student.role !== 'student') {
      return res.status(404).json({ success: false, message: 'Student not found.' });
    }

    if (
      (req.user.role === 'hod' || req.user.role === 'faculty') &&
      student.department !== req.user.department
    ) {
      return res.status(403).json({
        success: false,
        message: `Access denied: ${req.user.role.toUpperCase()} can only access hall tickets within ${req.user.department}.`,
      });
    }

    const regQuery = { student: studentId };
    if (req.user.role === 'student') {
      regQuery.hallTicketIssued = true; // Draft/unissued hall tickets never exposed to students
    }
    if (req.query.examSession && String(req.query.examSession).trim()) {
      regQuery.examSession = String(req.query.examSession).trim();
    }

    const registration = await ExamRegistration.findOne(regQuery)
      .sort({ issueDate: -1, createdAt: -1 })
      .populate('subjects.course', 'code name credits type');

    return res.status(200).json({
      success: true,
      data: {
        student,
        hallTicket: registration || null,
        institution: 'Shree Devi Institute of Technology (SDIT), Kenjar, Mangalore',
        examCentre: '4SD - SDIT Examination Center, Main Block',
        instructions: [
          'Candidates must occupy their seats 15 minutes before the commencement of examination.',
          'Possession of mobile phones, smartwatches, or unauthorized study materials in the hall is strictly prohibited.',
          'This hall ticket along with College ID card must be produced on demand by the Chief Superintendent.',
        ],
      },
    });
  } catch (error) {
    console.error('Get Hall Ticket Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve hall ticket.',
      error: error.message,
    });
  }
};

// =============================================================================
// @desc    Get Semester End Results & SGPA/CGPA Grade Card
// @route   GET /api/exams/my-results
// @access  Private (Student)
// =============================================================================
const getSemesterResults = async (req, res) => {
  try {
    const studentId = req.user._id;

    const results = await SemesterResult.find({
      student: studentId,
      published: true,
    })
      .populate('subjects.course', 'code name credits type')
      .sort({ semester: 1 });

    return res.status(200).json({
      success: true,
      data: results,
    });
  } catch (error) {
    console.error('Get Semester Results Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve semester examination results.',
      error: error.message,
    });
  }
};

// =============================================================================
// @desc    Apply for Revaluation / Answer Script Scrutiny
// @route   POST /api/exams/revaluation
// @access  Private (Student)
// =============================================================================
const applyForRevaluation = async (req, res) => {
  try {
    const studentId = req.user._id;
    const {
      courseId,
      examSession,
      remarks = 'Requesting re-totalling and answer book scrutiny',
    } = req.body;

    if (!courseId || !mongoose.Types.ObjectId.isValid(String(courseId))) {
      return res.status(400).json({ success: false, message: 'Valid Course ID is required.' });
    }

    const regQuery = {
      student: studentId,
      hallTicketIssued: true,
      'subjects.course': courseId,
    };
    if (examSession && String(examSession).trim()) {
      regQuery.examSession = String(examSession).trim();
    }

    const registration = await ExamRegistration.findOne(regQuery).sort({
      issueDate: -1,
      createdAt: -1,
    });
    if (!registration) {
      return res.status(404).json({
        success: false,
        message: 'No issued examination registration covering this subject was found for revaluation.',
      });
    }

    const alreadyRequested = (registration.revaluationRequests || []).some(
      (r) => String(r.course) === String(courseId) && ['pending', 'in_review'].includes(r.status)
    );
    if (alreadyRequested) {
      return res.status(409).json({
        success: false,
        message: 'A revaluation request for this subject in the selected session is already pending.',
      });
    }

    registration.revaluationRequests.push({
      course: courseId,
      requestDate: new Date(),
      feePaid: 500,
      status: 'pending',
      remarks: String(remarks || 'Requesting re-totalling and answer book scrutiny').trim(),
    });

    await registration.save();

    return res.status(200).json({
      success: true,
      message: 'Revaluation application submitted successfully. Receipt acknowledged.',
      data: registration.revaluationRequests,
    });
  } catch (error) {
    console.error('Apply Revaluation Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to submit revaluation request.',
      error: error.message,
    });
  }
};

// =============================================================================
// @desc    Admin: List all Exam Schedules (draft, published, archived)
// @route   GET /api/exams/schedules
// @access  Private (Admin)
// =============================================================================
const getAllExamSchedules = async (req, res) => {
  try {
    const query = {};
    if (req.query.department && req.query.department !== 'ALL') {
      query.department = String(req.query.department).toUpperCase();
    }
    if (req.query.semester && req.query.semester !== 'ALL') {
      query.semester = Number(req.query.semester);
    }
    if (req.query.status && req.query.status !== 'ALL') {
      query.status = String(req.query.status).toLowerCase();
    }

    const schedules = await ExamSchedule.find(query)
      .populate('slots.course', 'code name credits type department semester')
      .populate('publishedBy', 'name collegeId')
      .sort({ updatedAt: -1 });

    return res.status(200).json({
      success: true,
      count: schedules.length,
      data: schedules,
    });
  } catch (error) {
    console.error('List Exam Schedules Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve exam schedules.',
    });
  }
};

// =============================================================================
// @desc    Admin: Create Exam Schedule
// @route   POST /api/exams/schedule
// @access  Private (Admin)
// =============================================================================
const createExamSchedule = async (req, res) => {
  try {
    const header = validateScheduleHeader(req.body || {});
    if (header.error) {
      return res.status(400).json({ success: false, message: header.error });
    }

    const slotCheck = await validateAndBuildScheduleSlots(
      req.body?.slots,
      header.department,
      header.semester
    );
    if (slotCheck.error) {
      return res.status(400).json({ success: false, message: slotCheck.error });
    }

    const schedule = await ExamSchedule.create({
      department: header.department,
      semester: header.semester,
      examSession: header.examSession,
      academicYear: header.academicYear,
      status: header.status,
      slots: slotCheck.slots,
      publishedBy: req.user._id,
    });

    const populated = await ExamSchedule.findById(schedule._id)
      .populate('slots.course', 'code name credits type')
      .populate('publishedBy', 'name collegeId');

    return res.status(201).json({
      success: true,
      message: 'Examination schedule created successfully.',
      data: populated,
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'An examination schedule already exists for this department, semester, and exam session.',
      });
    }
    if (error?.name === 'ValidationError') {
      const msgs = Object.values(error.errors || {}).map((e) => e.message);
      return res.status(400).json({ success: false, message: msgs.join(', ') || 'Invalid exam schedule data.' });
    }
    console.error('Create Exam Schedule Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to create examination schedule.',
    });
  }
};

// =============================================================================
// @desc    Admin: Update Exam Schedule
// @route   PUT /api/exams/schedule/:id
// @access  Private (Admin)
// =============================================================================
const updateExamSchedule = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid exam schedule identifier.' });
    }

    const schedule = await ExamSchedule.findById(req.params.id);
    if (!schedule) {
      return res.status(404).json({ success: false, message: 'Examination schedule not found.' });
    }

    const mergedHeader = validateScheduleHeader({
      department: req.body.department ?? schedule.department,
      semester: req.body.semester ?? schedule.semester,
      examSession: req.body.examSession ?? schedule.examSession,
      academicYear: req.body.academicYear ?? schedule.academicYear,
      status: req.body.status ?? schedule.status,
    });
    if (mergedHeader.error) {
      return res.status(400).json({ success: false, message: mergedHeader.error });
    }

    const slotInput = req.body.slots !== undefined ? req.body.slots : schedule.slots;
    const slotCheck = await validateAndBuildScheduleSlots(
      slotInput,
      mergedHeader.department,
      mergedHeader.semester
    );
    if (slotCheck.error) {
      return res.status(400).json({ success: false, message: slotCheck.error });
    }

    schedule.department = mergedHeader.department;
    schedule.semester = mergedHeader.semester;
    schedule.examSession = mergedHeader.examSession;
    schedule.academicYear = mergedHeader.academicYear;
    schedule.status = mergedHeader.status;
    schedule.slots = slotCheck.slots;
    schedule.publishedBy = req.user._id;

    await schedule.save();

    const populated = await ExamSchedule.findById(schedule._id)
      .populate('slots.course', 'code name credits type')
      .populate('publishedBy', 'name collegeId');

    return res.status(200).json({
      success: true,
      message: 'Examination schedule updated successfully.',
      data: populated,
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'Another examination schedule already exists for this department, semester, and exam session.',
      });
    }
    if (error?.name === 'ValidationError') {
      const msgs = Object.values(error.errors || {}).map((e) => e.message);
      return res.status(400).json({ success: false, message: msgs.join(', ') || 'Invalid exam schedule update.' });
    }
    console.error('Update Exam Schedule Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update examination schedule.',
    });
  }
};

// =============================================================================
// @desc    Admin: Delete Exam Schedule
// @route   DELETE /api/exams/schedule/:id
// @access  Private (Admin)
// =============================================================================
const deleteExamSchedule = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid exam schedule identifier.' });
    }
    const deleted = await ExamSchedule.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Examination schedule not found.' });
    }
    return res.status(200).json({
      success: true,
      message: 'Examination schedule deleted successfully.',
    });
  } catch (error) {
    console.error('Delete Exam Schedule Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to delete examination schedule.',
    });
  }
};

// =============================================================================
// @desc    Admin: Get Eligible Students, Courses, & Reference Published CIE for Result Entry
// @route   GET /api/exams/results/candidates
// @access  Private (Admin)
// =============================================================================
const getResultCandidates = async (req, res) => {
  try {
    const department = String(req.query.department || '').trim().toUpperCase();
    const semester = Number(req.query.semester);

    if (!VALID_DEPARTMENTS.has(department) || !Number.isInteger(semester) || semester < 1 || semester > 8) {
      return res.status(400).json({
        success: false,
        message: 'Valid department and semester (1-8) are required.',
      });
    }

    const [students, courses, existingResults, publishedCieSheets] = await Promise.all([
      User.find({ role: 'student', department, semester, isActive: true })
        .select('name collegeId email department semester section')
        .sort({ collegeId: 1, name: 1 }),
      Course.find({ department, semester, isActive: true }).sort({ code: 1 }),
      SemesterResult.find({ department, semester }).select('student semester published examSession sgpa cgpa classAwarded'),
      InternalAssessment.find({ department, semester, status: 'published' }).select('course entries'),
    ]);

    const publishedCieMap = {};
    publishedCieSheets.forEach((sheet) => {
      const courseId = String(sheet.course);
      (sheet.entries || []).forEach((entry) => {
        const key = `${String(entry.student)}:${courseId}`;
        publishedCieMap[key] = entry.totalCieMarks;
      });
    });

    return res.status(200).json({
      success: true,
      data: {
        students,
        courses,
        existingResults,
        publishedCieMap,
      },
    });
  } catch (error) {
    console.error('Get Result Candidates Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to load result candidates.',
    });
  }
};

// =============================================================================
// @desc    List Semester Results (Admin sees all; HOD/Faculty read-only published in dept)
// @route   GET /api/exams/results
// @access  Private (Admin, HOD, Faculty)
// =============================================================================
const getAllSemesterResults = async (req, res) => {
  try {
    const query = {};
    if (req.user.role === 'hod' || req.user.role === 'faculty') {
      query.department = req.user.department;
      query.published = true; // Never expose drafts to non-admin roles
    } else {
      if (req.query.department && req.query.department !== 'ALL') {
        query.department = String(req.query.department).toUpperCase();
      }
      if (req.query.published === 'true') query.published = true;
      else if (req.query.published === 'false') query.published = false;
    }
    if (req.query.semester && req.query.semester !== 'ALL') {
      query.semester = Number(req.query.semester);
    }

    const results = await SemesterResult.find(query)
      .populate('student', 'name collegeId email department semester section')
      .populate('subjects.course', 'code name credits type')
      .sort({ updatedAt: -1 });

    return res.status(200).json({
      success: true,
      count: results.length,
      data: results,
    });
  } catch (error) {
    console.error('Get All Semester Results Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve semester results.',
    });
  }
};

// =============================================================================
// @desc    Admin: Create Draft or Published Semester Result
// @route   POST /api/exams/results
// @access  Private (Admin)
// =============================================================================
const createSemesterResult = async (req, res) => {
  try {
    const {
      studentId,
      semester,
      department,
      examSession,
      academicYear = '2026-2027',
      subjects,
      totalCreditsRegistered,
      totalCreditsEarned,
      sgpa,
      cgpa,
      classAwarded,
      published = false,
    } = req.body || {};

    if (!studentId || !mongoose.Types.ObjectId.isValid(String(studentId))) {
      return res.status(400).json({ success: false, message: 'Valid student ID is required.' });
    }

    const student = await User.findById(studentId).select('role department semester isActive');
    if (!student || student.role !== 'student') {
      return res.status(404).json({ success: false, message: 'Target student not found.' });
    }

    const dept = String(department || student.department || '').trim().toUpperCase();
    if (!VALID_DEPARTMENTS.has(dept)) {
      return res.status(400).json({ success: false, message: 'Valid department is required.' });
    }
    const sem = Number(semester);
    if (!Number.isInteger(sem) || sem < 1 || sem > 8) {
      return res.status(400).json({ success: false, message: 'Semester must be an integer between 1 and 8.' });
    }
    const session = String(examSession || '').trim();
    if (!session) {
      return res.status(400).json({ success: false, message: 'Examination session is required.' });
    }

    const subjCheck = await validateAndBuildResultSubjects(subjects, dept, sem);
    if (subjCheck.error) {
      return res.status(400).json({ success: false, message: subjCheck.error });
    }

    const computedRegistered = subjCheck.subjects.reduce((acc, s) => acc + s.credits, 0);
    const creditsReg = totalCreditsRegistered !== undefined ? Number(totalCreditsRegistered) : computedRegistered;
    const creditsEarned = totalCreditsEarned !== undefined
      ? Number(totalCreditsEarned)
      : subjCheck.subjects.reduce((acc, s) => acc + (s.result === 'PASS' ? s.credits : 0), 0);

    if (!Number.isFinite(creditsReg) || creditsReg < 0 || !Number.isFinite(creditsEarned) || creditsEarned < 0 || creditsEarned > creditsReg) {
      return res.status(400).json({ success: false, message: 'Credits registered and earned must be valid non-negative totals.' });
    }

    const sgpaNum = Number(sgpa);
    const cgpaNum = Number(cgpa);
    if (!Number.isFinite(sgpaNum) || sgpaNum < 0 || sgpaNum > 10 || !Number.isFinite(cgpaNum) || cgpaNum < 0 || cgpaNum > 10) {
      return res.status(400).json({ success: false, message: 'SGPA and CGPA must be numeric values between 0 and 10.' });
    }

    const classStr = String(classAwarded || '').trim().toUpperCase();
    if (!ALLOWED_CLASSES_AWARDED.has(classStr)) {
      return res.status(400).json({
        success: false,
        message: 'Class awarded must be one of: FIRST CLASS WITH DISTINCTION, FIRST CLASS, SECOND CLASS, PASS CLASS, FAIL.',
      });
    }

    const isPublished = Boolean(published);
    const created = await SemesterResult.create({
      student: student._id,
      semester: sem,
      department: dept,
      examSession: session,
      academicYear: String(academicYear || '2026-2027').trim(),
      subjects: subjCheck.subjects,
      totalCreditsRegistered: creditsReg,
      totalCreditsEarned: creditsEarned,
      sgpa: Math.round(sgpaNum * 100) / 100,
      cgpa: Math.round(cgpaNum * 100) / 100,
      classAwarded: classStr,
      published: isPublished,
      publishedDate: isPublished ? new Date() : undefined,
    });

    const populated = await SemesterResult.findById(created._id)
      .populate('student', 'name collegeId email department semester section')
      .populate('subjects.course', 'code name credits type');

    return res.status(201).json({
      success: true,
      message: isPublished ? 'Semester result published successfully.' : 'Semester result saved as draft.',
      data: populated,
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'A semester result already exists for this student and semester.',
      });
    }
    if (error?.name === 'ValidationError') {
      const msgs = Object.values(error.errors || {}).map((e) => e.message);
      return res.status(400).json({ success: false, message: msgs.join(', ') || 'Invalid semester result data.' });
    }
    console.error('Create Semester Result Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to create semester result.',
    });
  }
};

// =============================================================================
// @desc    Admin: Update Semester Result
// @route   PUT /api/exams/results/:id
// @access  Private (Admin)
// =============================================================================
const updateSemesterResult = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid semester result identifier.' });
    }
    const existing = await SemesterResult.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Semester result not found.' });
    }

    const dept = String(req.body.department ?? existing.department).trim().toUpperCase();
    const sem = Number(req.body.semester ?? existing.semester);
    if (!VALID_DEPARTMENTS.has(dept) || !Number.isInteger(sem) || sem < 1 || sem > 8) {
      return res.status(400).json({ success: false, message: 'Valid department and semester (1-8) are required.' });
    }

    if (req.body.subjects !== undefined) {
      const subjCheck = await validateAndBuildResultSubjects(req.body.subjects, dept, sem);
      if (subjCheck.error) {
        return res.status(400).json({ success: false, message: subjCheck.error });
      }
      existing.subjects = subjCheck.subjects;
    }

    if (req.body.examSession !== undefined) {
      const session = String(req.body.examSession).trim();
      if (!session) return res.status(400).json({ success: false, message: 'Exam session cannot be empty.' });
      existing.examSession = session;
    }
    if (req.body.academicYear !== undefined) {
      existing.academicYear = String(req.body.academicYear).trim() || existing.academicYear;
    }
    if (req.body.totalCreditsRegistered !== undefined) existing.totalCreditsRegistered = Number(req.body.totalCreditsRegistered);
    if (req.body.totalCreditsEarned !== undefined) existing.totalCreditsEarned = Number(req.body.totalCreditsEarned);
    if (req.body.sgpa !== undefined) {
      const val = Number(req.body.sgpa);
      if (!Number.isFinite(val) || val < 0 || val > 10) return res.status(400).json({ success: false, message: 'SGPA must be between 0 and 10.' });
      existing.sgpa = Math.round(val * 100) / 100;
    }
    if (req.body.cgpa !== undefined) {
      const val = Number(req.body.cgpa);
      if (!Number.isFinite(val) || val < 0 || val > 10) return res.status(400).json({ success: false, message: 'CGPA must be between 0 and 10.' });
      existing.cgpa = Math.round(val * 100) / 100;
    }
    if (req.body.classAwarded !== undefined) {
      const cls = String(req.body.classAwarded).trim().toUpperCase();
      if (!ALLOWED_CLASSES_AWARDED.has(cls)) {
        return res.status(400).json({ success: false, message: 'Invalid classAwarded value.' });
      }
      existing.classAwarded = cls;
    }
    if (req.body.published !== undefined) {
      existing.published = Boolean(req.body.published);
      if (existing.published) existing.publishedDate = new Date();
    }

    existing.department = dept;
    existing.semester = sem;
    await existing.save();

    const populated = await SemesterResult.findById(existing._id)
      .populate('student', 'name collegeId email department semester section')
      .populate('subjects.course', 'code name credits type');

    return res.status(200).json({
      success: true,
      message: 'Semester result updated successfully.',
      data: populated,
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'A semester result already exists for this student and semester.',
      });
    }
    console.error('Update Semester Result Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update semester result.',
    });
  }
};

// =============================================================================
// @desc    Admin: Publish or Unpublish Semester Result
// @route   PATCH /api/exams/results/:id/publish
// @access  Private (Admin)
// =============================================================================
const toggleSemesterResultPublish = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid semester result identifier.' });
    }
    const existing = await SemesterResult.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Semester result not found.' });
    }

    const nextPublished = req.body?.published !== undefined ? Boolean(req.body.published) : true;
    existing.published = nextPublished;
    if (nextPublished) {
      existing.publishedDate = new Date();
    }
    await existing.save();

    const populated = await SemesterResult.findById(existing._id)
      .populate('student', 'name collegeId email department semester section')
      .populate('subjects.course', 'code name credits type');

    return res.status(200).json({
      success: true,
      message: nextPublished ? 'Semester result published to student portal.' : 'Semester result moved back to draft.',
      data: populated,
    });
  } catch (error) {
    console.error('Publish Semester Result Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update semester result publish status.',
    });
  }
};

// =============================================================================
// @desc    Admin: Delete Semester Result
// @route   DELETE /api/exams/results/:id
// @access  Private (Admin)
// =============================================================================
const deleteSemesterResult = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid semester result identifier.' });
    }
    const deleted = await SemesterResult.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Semester result not found.' });
    }
    return res.status(200).json({
      success: true,
      message: 'Semester result deleted successfully.',
    });
  } catch (error) {
    console.error('Delete Semester Result Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to delete semester result.',
    });
  }
};

// =============================================================================
// Admin: Exam Registration & Hall Ticket Management Helpers & Endpoints
// =============================================================================
const ALLOWED_REGISTRATION_TYPES = new Set(['regular', 'supplementary', 'both']);

const generateUniqueHallTicketNumber = async (student, examSession, department, semester) => {
  const yearMatch = String(examSession || '').match(/\d{4}/);
  const yy = yearMatch ? yearMatch[0].slice(-2) : String(new Date().getFullYear()).slice(-2);
  const deptTag = String(department || 'GEN').replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 4);
  const usnTag = String(student.collegeId || student._id.toString().slice(-6))
    .replace(/[^A-Z0-9]/gi, '')
    .toUpperCase();

  for (let attempt = 0; attempt < 6; attempt++) {
    const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
    const candidate = `HT${yy}-${deptTag}S${semester}-${usnTag}-${rand}`;
    const exists = await ExamRegistration.exists({ hallTicketNumber: candidate });
    if (!exists) return candidate;
  }
  return `HT${yy}-${deptTag}S${semester}-${Date.now().toString(36).toUpperCase()}`;
};

const buildScheduleSlotMap = async ({
  subjectsMeta = [],
  department,
  semester,
  examSession,
  publishedOnly = true,
}) => {
  const uniquePairsMap = new Map();
  subjectsMeta.forEach(({ course, isBacklog }) => {
    const targetDept = isBacklog ? course.department : department;
    const targetSem = Number(isBacklog ? course.semester : semester);
    const key = `${targetDept}|${targetSem}`;
    if (!uniquePairsMap.has(key)) {
      uniquePairsMap.set(key, { department: targetDept, semester: targetSem });
    }
  });

  if (uniquePairsMap.size === 0) {
    uniquePairsMap.set(`${department}|${Number(semester)}`, {
      department,
      semester: Number(semester),
    });
  }

  const scheduleQuery = {
    examSession,
    $or: Array.from(uniquePairsMap.values()),
    ...(publishedOnly ? { status: 'published' } : { status: { $in: ['published', 'draft'] } }),
  };

  const schedules = await ExamSchedule.find(scheduleQuery);
  const slotMap = new Map();

  (schedules || []).forEach((schedule) => {
    (schedule.slots || []).forEach((slot) => {
      const cid = String(slot.course?._id || slot.course);
      const slotKey = `${schedule.department}|${Number(schedule.semester)}|${cid}`;
      slotMap.set(slotKey, {
        examDate: slot.examDate || null,
        sessionTime: slot.sessionTime || 'Morning (9:30 AM - 12:30 PM)',
      });
    });
  });

  return { schedules: schedules || [], slotMap };
};

const normalizeRegistrationSubjects = async (
  rawSubjects,
  { department, semester, examSession, publishedOnly = true }
) => {
  if (!Array.isArray(rawSubjects) || rawSubjects.length === 0) {
    return { error: 'At least one eligible subject is required for exam registration.' };
  }

  const courseIds = rawSubjects.map((item) =>
    String(typeof item === 'string' ? item : item?.course || item?.courseId || '').trim()
  );
  if (courseIds.some((id) => !mongoose.Types.ObjectId.isValid(id))) {
    return { error: 'Every registered subject must reference a valid course ID.' };
  }

  const courses = await Course.find({ _id: { $in: courseIds }, isActive: true });
  const courseMap = new Map(courses.map((c) => [String(c._id), c]));

  const seen = new Set();
  const resolvedItems = [];
  for (const item of rawSubjects) {
    const courseId = String(typeof item === 'string' ? item : item?.course || item?.courseId).trim();
    if (seen.has(courseId)) continue;
    seen.add(courseId);

    const course = courseMap.get(courseId);
    if (!course) {
      return { error: 'One or more selected subjects are inactive or do not exist.' };
    }

    const isBacklog = typeof item === 'object' ? Boolean(item.isBacklog) : false;
    resolvedItems.push({ item, course, isBacklog });
  }

  const { slotMap } = await buildScheduleSlotMap({
    subjectsMeta: resolvedItems,
    department,
    semester,
    examSession,
    publishedOnly,
  });

  const normalized = [];
  for (const { item, course, isBacklog } of resolvedItems) {
    const targetDept = isBacklog ? course.department : department;
    const targetSem = Number(isBacklog ? course.semester : semester);
    const slotKey = `${targetDept}|${targetSem}|${String(course._id)}`;
    const matchedSlot = slotMap.get(slotKey);

    let explicitDate = null;
    if (typeof item === 'object' && item.examDate) {
      const parsed = new Date(item.examDate);
      if (Number.isNaN(parsed.getTime())) {
        return { error: `Subject ${course.code}: Invalid examination date provided.` };
      }
      explicitDate = parsed;
    }

    const explicitSession =
      typeof item === 'object' && item.sessionTime && String(item.sessionTime).trim()
        ? String(item.sessionTime).trim()
        : null;

    normalized.push({
      course: course._id,
      courseCode: course.code,
      courseName: course.name,
      isBacklog,
      examDate: explicitDate || matchedSlot?.examDate || null,
      sessionTime:
        explicitSession || matchedSlot?.sessionTime || 'Morning (9:30 AM - 12:30 PM)',
    });
  }

  return { subjects: normalized };
};

// GET /api/exams/registrations/candidates
const getExamRegistrationCandidates = async (req, res) => {
  try {
    const department = String(req.query.department || '').trim().toUpperCase();
    const semester = Number(req.query.semester);
    const examSession = String(req.query.examSession || 'Dec 2026 / Jan 2027').trim();

    if (!VALID_DEPARTMENTS.has(department) || !Number.isInteger(semester) || semester < 1 || semester > 8) {
      return res.status(400).json({
        success: false,
        message: 'Valid department and semester (1-8) are required.',
      });
    }

    const [students, courses, existingRegs, schedule] = await Promise.all([
      User.find({ role: 'student', department, semester, isActive: true })
        .select('name collegeId email department semester section')
        .sort({ collegeId: 1, name: 1 }),
      Course.find({ department, semester, isActive: true }).sort({ code: 1 }),
      ExamRegistration.find({ department, semester, examSession })
        .select('student hallTicketNumber hallTicketIssued registrationType issueDate'),
      ExamSchedule.findOne({ department, semester, examSession, status: 'published' })
        .populate('slots.course', 'code name credits type'),
    ]);

    const studentIds = students.map((s) => s._id);
    const activeBacklogs = studentIds.length > 0
      ? await Backlog.find({ student: { $in: studentIds }, status: 'active' })
          .populate('course', 'code name credits semester department type')
      : [];

    const arrearPairsMap = new Map();
    (activeBacklogs || []).forEach((b) => {
      if (b.course && b.course.department && b.course.semester) {
        const key = `${b.course.department}|${Number(b.course.semester)}`;
        if (!arrearPairsMap.has(key)) {
          arrearPairsMap.set(key, {
            department: b.course.department,
            semester: Number(b.course.semester),
          });
        }
      }
    });

    const arrearSchedules = arrearPairsMap.size > 0
      ? await ExamSchedule.find({
          examSession,
          status: 'published',
          $or: Array.from(arrearPairsMap.values()),
        }).populate('slots.course', 'code name credits type')
      : [];

    return res.status(200).json({
      success: true,
      data: {
        students,
        courses,
        activeBacklogs,
        schedule: schedule || null,
        arrearSchedules,
        existingRegistrations: existingRegs,
      },
    });
  } catch (error) {
    console.error('Get Registration Candidates Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve eligible students and subjects.',
    });
  }
};

// GET /api/exams/registrations
const getAllExamRegistrations = async (req, res) => {
  try {
    const query = {};
    if (req.query.department && req.query.department !== 'ALL') {
      query.department = String(req.query.department).toUpperCase();
    }
    if (req.query.semester && req.query.semester !== 'ALL') {
      query.semester = Number(req.query.semester);
    }
    if (req.query.examSession && req.query.examSession.trim()) {
      query.examSession = req.query.examSession.trim();
    }
    if (req.query.hallTicketIssued === 'true') query.hallTicketIssued = true;
    else if (req.query.hallTicketIssued === 'false') query.hallTicketIssued = false;

    const registrations = await ExamRegistration.find(query)
      .populate('student', 'name collegeId email department semester section')
      .populate('subjects.course', 'code name credits type')
      .sort({ updatedAt: -1 });

    return res.status(200).json({
      success: true,
      count: registrations.length,
      data: registrations,
    });
  } catch (error) {
    console.error('Get All Exam Registrations Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve examination registrations.',
    });
  }
};

// POST /api/exams/registrations (Single or Batch Create Draft / Issued)
const createExamRegistrations = async (req, res) => {
  try {
    const {
      studentId,
      studentIds,
      department,
      semester,
      examSession,
      registrationType = 'regular',
      hallTicketIssued = false,
      subjects,
    } = req.body || {};

    const dept = String(department || '').trim().toUpperCase();
    const sem = Number(semester);
    const session = String(examSession || '').trim();
    const regType = String(registrationType || 'regular').trim().toLowerCase();

    if (!VALID_DEPARTMENTS.has(dept) || !Number.isInteger(sem) || sem < 1 || sem > 8) {
      return res.status(400).json({ success: false, message: 'Valid department and semester (1-8) are required.' });
    }
    if (!session) {
      return res.status(400).json({ success: false, message: 'Exam session is required.' });
    }
    if (!ALLOWED_REGISTRATION_TYPES.has(regType)) {
      return res.status(400).json({ success: false, message: 'Registration type must be regular, supplementary, or both.' });
    }

    const rawIds = Array.isArray(studentIds)
      ? studentIds
      : studentId
      ? [studentId]
      : [];
    const uniqueIds = [...new Set(rawIds.map((id) => String(id).trim()).filter(Boolean))];
    if (uniqueIds.length === 0 || uniqueIds.some((id) => !mongoose.Types.ObjectId.isValid(id))) {
      return res.status(400).json({ success: false, message: 'Provide at least one valid student ID.' });
    }

    const activeStudents = await User.find({
      _id: { $in: uniqueIds },
      role: 'student',
      isActive: true,
    }).select('name collegeId email department semester section');

    if (activeStudents.length !== uniqueIds.length) {
      return res.status(400).json({
        success: false,
        message: 'One or more selected students were not found or are inactive.',
      });
    }

    const mismatched = activeStudents.find((s) => s.department !== dept || Number(s.semester) !== sem);
    if (mismatched) {
      return res.status(400).json({
        success: false,
        message: `Student ${mismatched.collegeId || mismatched.name} does not belong to ${dept} Semester ${sem}.`,
      });
    }

    const issueNow = Boolean(hallTicketIssued);
    const subjResult = await normalizeRegistrationSubjects(subjects, {
      department: dept,
      semester: sem,
      examSession: session,
      publishedOnly: issueNow,
    });
    if (subjResult.error) {
      return res.status(400).json({ success: false, message: subjResult.error });
    }

    const existingDocs = await ExamRegistration.find({
      student: { $in: uniqueIds },
      examSession: session,
    }).select('student');
    const existingSet = new Set(existingDocs.map((d) => String(d.student)));

    const isBatch = Array.isArray(studentIds) && uniqueIds.length > 1;
    if (!isBatch && existingSet.size > 0) {
      return res.status(409).json({
        success: false,
        message: 'This student is already registered for the selected examination session.',
      });
    }

    const toCreate = activeStudents.filter((s) => !existingSet.has(String(s._id)));
    const skippedDuplicates = activeStudents
      .filter((s) => existingSet.has(String(s._id)))
      .map((s) => ({ studentId: s._id, name: s.name, collegeId: s.collegeId }));

    if (toCreate.length === 0) {
      return res.status(409).json({
        success: false,
        message: 'All selected students already have an exam registration for this session.',
      });
    }

    const docsToInsert = [];
    for (const stu of toCreate) {
      const hallTicketNumber = await generateUniqueHallTicketNumber(stu, session, dept, sem);
      docsToInsert.push({
        student: stu._id,
        examSession: session,
        semester: sem,
        department: dept,
        registrationType: regType,
        hallTicketNumber,
        hallTicketIssued: issueNow,
        issueDate: issueNow ? new Date() : undefined,
        subjects: subjResult.subjects,
      });
    }

    const createdDocs = await ExamRegistration.insertMany(docsToInsert);
    const createdIds = createdDocs.map((d) => d._id);
    const populated = await ExamRegistration.find({ _id: { $in: createdIds } })
      .populate('student', 'name collegeId email department semester section')
      .populate('subjects.course', 'code name credits type');

    return res.status(201).json({
      success: true,
      message: issueNow
        ? `Generated and issued ${populated.length} hall ticket(s).`
        : `Created ${populated.length} draft exam registration(s) pending review.`,
      data: {
        createdCount: populated.length,
        skippedDuplicateCount: skippedDuplicates.length,
        registrations: populated,
        skippedDuplicates,
      },
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'Duplicate exam registration or hall ticket number conflict detected.',
      });
    }
    console.error('Create Exam Registrations Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to create exam registrations.',
    });
  }
};

// PUT /api/exams/registrations/:id
const updateExamRegistration = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid registration identifier.' });
    }
    const existing = await ExamRegistration.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Exam registration not found.' });
    }

    if (req.body.registrationType !== undefined) {
      const regType = String(req.body.registrationType).trim().toLowerCase();
      if (!ALLOWED_REGISTRATION_TYPES.has(regType)) {
        return res.status(400).json({ success: false, message: 'Invalid registration type.' });
      }
      existing.registrationType = regType;
    }

    if (req.body.hallTicketIssued !== undefined) {
      const nextIssued = Boolean(req.body.hallTicketIssued);
      existing.hallTicketIssued = nextIssued;
      if (nextIssued) existing.issueDate = new Date();
    }

    if (req.body.subjects !== undefined) {
      const subjResult = await normalizeRegistrationSubjects(req.body.subjects, {
        department: existing.department,
        semester: existing.semester,
        examSession: existing.examSession,
        publishedOnly: Boolean(existing.hallTicketIssued),
      });
      if (subjResult.error) {
        return res.status(400).json({ success: false, message: subjResult.error });
      }
      existing.subjects = subjResult.subjects;
    }

    await existing.save();

    const populated = await ExamRegistration.findById(existing._id)
      .populate('student', 'name collegeId email department semester section')
      .populate('subjects.course', 'code name credits type');

    return res.status(200).json({
      success: true,
      message: 'Exam registration updated successfully.',
      data: populated,
    });
  } catch (error) {
    console.error('Update Exam Registration Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update exam registration.',
    });
  }
};

// PATCH /api/exams/registrations/:id/issue
const toggleHallTicketIssuance = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid registration identifier.' });
    }
    const existing = await ExamRegistration.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Exam registration not found.' });
    }

    const nextIssued = req.body?.hallTicketIssued !== undefined ? Boolean(req.body.hallTicketIssued) : true;
    existing.hallTicketIssued = nextIssued;
    if (nextIssued) existing.issueDate = new Date();
    await existing.save();

    const populated = await ExamRegistration.findById(existing._id)
      .populate('student', 'name collegeId email department semester section')
      .populate('subjects.course', 'code name credits type');

    return res.status(200).json({
      success: true,
      message: nextIssued ? 'Hall ticket issued to student portal.' : 'Hall ticket moved back to draft.',
      data: populated,
    });
  } catch (error) {
    console.error('Toggle Hall Ticket Issuance Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update hall ticket issuance status.',
    });
  }
};

// PATCH /api/exams/registrations/batch-issue
const batchIssueHallTickets = async (req, res) => {
  try {
    const { registrationIds = [], hallTicketIssued = true } = req.body || {};
    if (!Array.isArray(registrationIds) || registrationIds.length === 0) {
      return res.status(400).json({ success: false, message: 'Provide at least one registration ID.' });
    }
    const cleanIds = registrationIds.map((id) => String(id).trim());
    if (cleanIds.some((id) => !mongoose.Types.ObjectId.isValid(id))) {
      return res.status(400).json({ success: false, message: 'Invalid registration ID in batch.' });
    }

    const nextIssued = Boolean(hallTicketIssued);
    const updateDoc = { hallTicketIssued: nextIssued };
    if (nextIssued) updateDoc.issueDate = new Date();

    const result = await ExamRegistration.updateMany(
      { _id: { $in: cleanIds } },
      { $set: updateDoc }
    );

    return res.status(200).json({
      success: true,
      message: nextIssued
        ? `Issued ${result.modifiedCount} hall ticket(s) to students.`
        : `Revoked ${result.modifiedCount} hall ticket(s) to draft.`,
      data: { matchedCount: result.matchedCount, modifiedCount: result.modifiedCount },
    });
  } catch (error) {
    console.error('Batch Issue Hall Tickets Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to batch update hall tickets.',
    });
  }
};

// DELETE /api/exams/registrations/:id
const deleteExamRegistration = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid registration identifier.' });
    }
    const existing = await ExamRegistration.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Exam registration not found.' });
    }
    if (existing.hallTicketIssued) {
      return res.status(409).json({
        success: false,
        message: 'Cannot delete an already-issued hall ticket. Revoke it back to draft before deleting.',
      });
    }
    await existing.deleteOne();
    return res.status(200).json({
      success: true,
      message: 'Draft exam registration deleted successfully.',
    });
  } catch (error) {
    console.error('Delete Exam Registration Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to delete exam registration.',
    });
  }
};

module.exports = {
  getExamTimetable,
  getStudentHallTicket,
  getSemesterResults,
  applyForRevaluation,
  getAllExamSchedules,
  createExamSchedule,
  updateExamSchedule,
  deleteExamSchedule,
  getResultCandidates,
  getAllSemesterResults,
  createSemesterResult,
  updateSemesterResult,
  toggleSemesterResultPublish,
  deleteSemesterResult,
  getExamRegistrationCandidates,
  getAllExamRegistrations,
  createExamRegistrations,
  updateExamRegistration,
  toggleHallTicketIssuance,
  batchIssueHallTickets,
  deleteExamRegistration,
};
