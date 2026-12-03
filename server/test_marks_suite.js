const path = require('path');
const dotenv = require('dotenv');
dotenv.config({ path: path.join(__dirname, '.env') });
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

const User = require('./models/User');
const Course = require('./models/Course');
const Timetable = require('./models/Timetable');
const Attendance = require('./models/Attendance');
const InternalAssessment = require('./models/InternalAssessment');

const API_BASE = 'http://localhost:5000/api';

// Test runner state
const results = {
  total: 0,
  passed: 0,
  failed: 0,
  tests: [],
};

const assert = (description, condition, details = '') => {
  results.total++;
  if (condition) {
    results.passed++;
    results.tests.push({ description, status: 'PASS', details });
    console.log(`  ✅ [PASS] ${description}`);
  } else {
    results.failed++;
    results.tests.push({ description, status: 'FAIL', details });
    console.error(`  ❌ [FAIL] ${description} - ${details}`);
  }
};

const apiCall = async (endpoint, options = {}) => {
  const url = `${API_BASE}${endpoint}`;
  try {
    const res = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, ok: res.ok, data };
  } catch (err) {
    return { status: 500, ok: false, error: err.message, data: {} };
  }
};

const runMarksTestSuite = async () => {
  console.log('\n================================================================');
  console.log('       CAMPUS360 - MODULE 6: INTERNAL ASSESSMENTS TEST SUITE    ');
  console.log('       SDIT Mangalore - VTU CIE Marks Management Verification   ');
  console.log('================================================================\n');

  // Connect to DB for state verification
  if (mongoose.connection.readyState !== 1) {
    await mongoose.connect(process.env.MONGODB_URI);
  }

  // Baseline database record counts for non-destructive verification
  const initialUserCount = await User.countDocuments();
  const initialCourseCount = await Course.countDocuments();
  const initialTimetableCount = await Timetable.countDocuments();
  const initialAttendanceCount = await Attendance.countDocuments();

  console.log('📊 Baseline Data Verification (Modules 1 to 5):');
  console.log(`   - Users: ${initialUserCount}`);
  console.log(`   - Courses: ${initialCourseCount}`);
  console.log(`   - Timetables: ${initialTimetableCount}`);
  console.log(`   - Attendance Records: ${initialAttendanceCount}`);
  console.log('----------------------------------------------------------------\n');

  // 1. Fetch Demo Users and Generate Authentication Tokens
  console.log('🔐 [SUITE 1] Authentication & Token Generation:');
  const adminUser = await User.findOne({ role: 'admin' });
  const hodUser = await User.findOne({ role: 'hod', department: 'CSE' });
  const facultyUser = await User.findOne({ role: 'faculty', department: 'CSE' });
  const studentUser = await User.findOne({ role: 'student', department: 'CSE', semester: 5 });
  const eceFaculty = await User.findOne({ role: 'faculty', department: 'ECE' });

  assert('Admin user exists in database', !!adminUser, adminUser?.email);
  assert('CSE HOD user exists in database', !!hodUser, hodUser?.email);
  assert('CSE Faculty user exists in database', !!facultyUser, facultyUser?.email);
  assert('CSE Student user exists in database', !!studentUser, studentUser?.email);

  const adminToken = jwt.sign({ id: adminUser._id, role: 'admin' }, process.env.JWT_SECRET, { expiresIn: '1d' });
  const hodToken = jwt.sign({ id: hodUser._id, role: 'hod' }, process.env.JWT_SECRET, { expiresIn: '1d' });
  const facultyToken = jwt.sign({ id: facultyUser._id, role: 'faculty' }, process.env.JWT_SECRET, { expiresIn: '1d' });
  const studentToken = jwt.sign({ id: studentUser._id, role: 'student' }, process.env.JWT_SECRET, { expiresIn: '1d' });
  const eceToken = eceFaculty
    ? jwt.sign({ id: eceFaculty._id, role: 'faculty' }, process.env.JWT_SECRET, { expiresIn: '1d' })
    : null;

  // 2. Test Assigned Courses Endpoint
  console.log('\n📚 [SUITE 2] Assigned Courses Discovery (/api/marks/assigned-courses):');
  const facultyCoursesRes = await apiCall('/marks/assigned-courses', {
    headers: { Authorization: `Bearer ${facultyToken}` },
  });
  assert(
    'Faculty can fetch assigned courses list',
    facultyCoursesRes.status === 200 && facultyCoursesRes.data.success && facultyCoursesRes.data.data.length > 0,
    `Returned ${facultyCoursesRes.data?.data?.length} courses`
  );

  const studentCoursesRes = await apiCall('/marks/assigned-courses', {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  assert(
    'Student is blocked from accessing faculty marks course list (403 Forbidden)',
    studentCoursesRes.status === 403,
    `Status: ${studentCoursesRes.status}`
  );

  const hodCoursesRes = await apiCall('/marks/assigned-courses', {
    headers: { Authorization: `Bearer ${hodToken}` },
  });
  assert(
    'HOD can view all department courses for marks management',
    hodCoursesRes.status === 200 && hodCoursesRes.data.data.every((c) => c.department === 'CSE'),
    `All courses belong to CSE: ${hodCoursesRes.data?.data?.length}`
  );

  // 3. Test Assessment Sheet Retrieval & Auto-Initialization
  console.log('\n📋 [SUITE 3] Assessment Sheet Fetch & Auto-Initialization (/api/marks/sheet):');
  const dbmsCourse = await Course.findOne({ code: '21CS53' });
  assert('DBMS Course (21CS53) exists in DB', !!dbmsCourse, dbmsCourse?._id?.toString());

  const sheetRes = await apiCall(
    `/marks/sheet?courseId=${dbmsCourse._id}&department=CSE&semester=5&section=A&academicYear=2026-2027`,
    {
      headers: { Authorization: `Bearer ${facultyToken}` },
    }
  );
  assert(
    'Faculty can fetch assessment sheet for assigned course',
    sheetRes.status === 200 && sheetRes.data.success && !!sheetRes.data.data,
    `Sheet status: ${sheetRes.data?.data?.status}`
  );
  assert(
    'Sheet includes enrolled students roster',
    Array.isArray(sheetRes.data?.data?.entries) && sheetRes.data.data.entries.length >= 2,
    `Entries count: ${sheetRes.data?.data?.entries?.length}`
  );

  // 4. Test Save Draft & Mathematical Auto-Calculations
  console.log('\n✏️ [SUITE 4] Save Draft & Best-of-Two Calculation (/api/marks/save-draft):');
  const testCourse = await Course.findOne({ code: '21CS51' }) || dbmsCourse;
  
  // Clean up any existing test sheet for 21CS51
  await InternalAssessment.deleteMany({
    course: testCourse._id,
    department: 'CSE',
    semester: 5,
    section: 'A',
    academicYear: '2026-2027',
  });

  // Initialize sheet via API to get legitimate sheetId
  const initSheetRes = await apiCall(
    `/marks/sheet?courseId=${testCourse._id}&department=CSE&semester=5&section=A&academicYear=2026-2027`,
    {
      headers: { Authorization: `Bearer ${facultyToken}` },
    }
  );
  const testSheetId = initSheetRes.data?.data?._id;
  assert('Successfully initialized test assessment sheet', !!testSheetId, `Sheet ID: ${testSheetId}`);

  const draftPayload = {
    sheetId: testSheetId,
    courseId: testCourse._id,
    department: 'CSE',
    semester: 5,
    section: 'A',
    academicYear: '2026-2027',
    assessmentType: 'theory',
    entries: [
      {
        student: studentUser._id,
        ia1: { marks: 25, isAbsent: false },
        ia2: { marks: 28, isAbsent: false },
        ia3: { marks: 22, isAbsent: false },
        assignment1: { marks: 9, isAbsent: false },
        assignment2: { marks: 9, isAbsent: false },
        remarks: 'Unit test evaluation',
      },
    ],
  };

  const saveDraftRes = await apiCall('/marks/save-draft', {
    method: 'POST',
    headers: { Authorization: `Bearer ${facultyToken}` },
    body: JSON.stringify(draftPayload),
  });

  assert(
    'Faculty can save draft marks successfully',
    saveDraftRes.status === 200 && saveDraftRes.data.success,
    `Status: ${saveDraftRes.status}`
  );

  const savedEntry = saveDraftRes.data?.data?.entries?.[0];
  // Best of 2 from [25, 28, 22] = (28 + 25) / 2 = 26.5
  assert(
    'VTU Best-of-Two Average accurately computed: (28 + 25)/2 = 26.5',
    savedEntry?.iaAverage === 26.5,
    `Calculated IA Average: ${savedEntry?.iaAverage}`
  );
  // Assignments: 9 + 9 = 18.0. Total CIE: 26.5 + 18 = 44.5
  assert(
    'Total CIE correctly summed (IA Avg 26.5 + Assignments 18 = 44.5)',
    savedEntry?.totalCieMarks === 44.5,
    `Total CIE: ${savedEntry?.totalCieMarks}`
  );
  assert(
    'Student is classified as Passing (CIE >= 20)',
    savedEntry?.isPassing === true && savedEntry?.gradeLetter === 'A+',
    `Grade: ${savedEntry?.gradeLetter}, Result: ${savedEntry?.isPassing}`
  );

  // 5. Test Invalid Marks & Boundary Handling
  console.log('\n🛡️ [SUITE 5] Input Validation & Boundary Testing:');
  const invalidMarksPayload = {
    ...draftPayload,
    entries: [
      {
        student: studentUser._id,
        ia1: { marks: 35, isAbsent: false }, // EXCEEDS MAX 30
      },
    ],
  };
  const invalidMaxRes = await apiCall('/marks/save-draft', {
    method: 'POST',
    headers: { Authorization: `Bearer ${facultyToken}` },
    body: JSON.stringify(invalidMarksPayload),
  });
  assert(
    'Rejects IA marks exceeding maximum (35 > 30) with 400 Bad Request',
    invalidMaxRes.status === 400 && !invalidMaxRes.data.success,
    `Response: ${invalidMaxRes.data?.message}`
  );

  const negativeMarksPayload = {
    ...draftPayload,
    entries: [
      {
        student: studentUser._id,
        ia1: { marks: -5, isAbsent: false }, // NEGATIVE
      },
    ],
  };
  const negativeRes = await apiCall('/marks/save-draft', {
    method: 'POST',
    headers: { Authorization: `Bearer ${facultyToken}` },
    body: JSON.stringify(negativeMarksPayload),
  });
  assert(
    'Rejects negative marks (-5) with 400 Bad Request',
    negativeRes.status === 400 && !negativeRes.data.success,
    `Response: ${negativeRes.data?.message}`
  );

  // 6. Test Absent Student Scenario
  console.log('\n🚫 [SUITE 6] Absent Student Handling:');
  const absentPayload = {
    ...draftPayload,
    entries: [
      {
        student: studentUser._id,
        ia1: { marks: 20, isAbsent: false },
        ia2: { marks: 0, isAbsent: true }, // ABSENT on IA2
        ia3: { marks: 24, isAbsent: false },
        assignment1: { marks: 8, isAbsent: false },
        assignment2: { marks: 8, isAbsent: false },
      },
    ],
  };
  const absentRes = await apiCall('/marks/save-draft', {
    method: 'POST',
    headers: { Authorization: `Bearer ${facultyToken}` },
    body: JSON.stringify(absentPayload),
  });
  assert(
    'Absent flag processed without error',
    absentRes.status === 200 && absentRes.data.success,
    `Status: ${absentRes.status}`
  );
  // Best-of-two from [20, 0 (absent), 24] = (24 + 20) / 2 = 22.0
  const absentEntry = absentRes.data?.data?.entries?.[0];
  assert(
    'Best-of-two correctly ignores absent test and takes attended tests: (24 + 20)/2 = 22.0',
    absentEntry?.iaAverage === 22.0,
    `IA Avg with absence: ${absentEntry?.iaAverage}`
  );

  // 7. Test Workflow State Transitions & Edit Locking
  console.log('\n🔄 [SUITE 7] Lifecycle State Machine & Editing Locks:');
  const targetAssessmentId = testSheetId;

  // 7.1 Faculty Submits Sheet to HOD
  const submitRes = await apiCall('/marks/submit', {
    method: 'POST',
    headers: { Authorization: `Bearer ${facultyToken}` },
    body: JSON.stringify({ assessmentId: targetAssessmentId }),
  });
  assert(
    'Faculty can submit assessment sheet to HOD for scrutiny',
    submitRes.status === 200 && submitRes.data.data.status === 'submitted',
    `Status transitioned to: ${submitRes.data?.data?.status}`
  );

  // 7.2 Faculty Attempt to Edit Locked Sheet
  const lockedEditRes = await apiCall('/marks/save-draft', {
    method: 'POST',
    headers: { Authorization: `Bearer ${facultyToken}` },
    body: JSON.stringify({ ...draftPayload }),
  });
  assert(
    'Faculty edits are locked once submitted (Cannot edit submitted sheet)',
    lockedEditRes.status === 400 && lockedEditRes.data.message.includes('locked'),
    `Message: ${lockedEditRes.data?.message}`
  );

  // 7.3 HOD Rejects Sheet with Feedback Remarks
  const rejectRes = await apiCall('/marks/reject', {
    method: 'POST',
    headers: { Authorization: `Bearer ${hodToken}` },
    body: JSON.stringify({
      assessmentId: targetAssessmentId,
      reason: 'Please verify IA-2 retest scores before final submission.',
    }),
  });
  assert(
    'HOD can reject sheet with feedback remark, returning it to draft state',
    rejectRes.status === 200 && rejectRes.data.data.status === 'draft',
    `Sheet returned to: ${rejectRes.data?.data?.status}`
  );

  // 7.4 Faculty Re-submits after Revision
  const resubmitRes = await apiCall('/marks/submit', {
    method: 'POST',
    headers: { Authorization: `Bearer ${facultyToken}` },
    body: JSON.stringify({ assessmentId: targetAssessmentId }),
  });
  assert(
    'Faculty can re-submit after addressing HOD feedback',
    resubmitRes.status === 200 && resubmitRes.data.data.status === 'submitted',
    `Status: ${resubmitRes.data?.data?.status}`
  );

  // 7.5 HOD Approves Sheet
  const approveRes = await apiCall('/marks/approve', {
    method: 'POST',
    headers: { Authorization: `Bearer ${hodToken}` },
    body: JSON.stringify({ assessmentId: targetAssessmentId }),
  });
  assert(
    'HOD can approve marks sheet',
    approveRes.status === 200 && approveRes.data.data.status === 'approved',
    `Status: ${approveRes.data?.data?.status}`
  );

  // 7.6 HOD Publishes Sheet to Student Academic Portal
  const publishRes = await apiCall('/marks/publish', {
    method: 'POST',
    headers: { Authorization: `Bearer ${hodToken}` },
    body: JSON.stringify({ assessmentId: targetAssessmentId }),
  });
  assert(
    'HOD can publish approved marks to student portal',
    publishRes.status === 200 && publishRes.data.data.status === 'published',
    `Status: ${publishRes.data?.data?.status}`
  );

  // 8. Test Role-Based Security & Permissions
  console.log('\n🔒 [SUITE 8] Role-Based Access Control (RBAC) Security:');
  // Student attempts to approve marks
  const studentApproveRes = await apiCall('/marks/approve', {
    method: 'POST',
    headers: { Authorization: `Bearer ${studentToken}` },
    body: JSON.stringify({ assessmentId: targetAssessmentId }),
  });
  assert(
    'Student is forbidden from approving marks (403 Forbidden)',
    studentApproveRes.status === 403,
    `Status: ${studentApproveRes.status}`
  );

  // Faculty attempts to approve marks (only HOD / Admin allowed)
  const facultyApproveRes = await apiCall('/marks/approve', {
    method: 'POST',
    headers: { Authorization: `Bearer ${facultyToken}` },
    body: JSON.stringify({ assessmentId: targetAssessmentId }),
  });
  assert(
    'Faculty is forbidden from approving marks without HOD role (403 Forbidden)',
    facultyApproveRes.status === 403,
    `Status: ${facultyApproveRes.status}`
  );

  // Student attempts to save draft marks
  const studentSaveDraftRes = await apiCall('/marks/save-draft', {
    method: 'POST',
    headers: { Authorization: `Bearer ${studentToken}` },
    body: JSON.stringify(draftPayload),
  });
  assert(
    'Student is forbidden from saving marks drafts (403 Forbidden)',
    studentSaveDraftRes.status === 403,
    `Status: ${studentSaveDraftRes.status}`
  );

  // 9. Test Student Portal API (/api/marks/my-results) & Module 5 Cross-Check
  console.log('\n🎓 [SUITE 9] Student Portal Marks & Attendance Integration (/api/marks/my-results):');
  const studentResultsRes = await apiCall('/marks/my-results', {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  assert(
    'Student can view their official CIE marks scorecard',
    studentResultsRes.status === 200 && studentResultsRes.data.success,
    `Subjects count: ${studentResultsRes.data?.data?.subjects?.length}`
  );
  assert(
    'Student results cross-reference live Module 5 attendance statistics',
    studentResultsRes.data?.data?.subjects?.some((s) => s.attendance && typeof s.attendance.percentage === 'number'),
    'Attendance cross-check integrated'
  );
  assert(
    'CIE Exam eligibility flag is calculated for student',
    typeof studentResultsRes.data?.data?.overall?.isExamEligible === 'boolean',
    `Overall Exam Eligible: ${studentResultsRes.data?.data?.overall?.isExamEligible}`
  );

  // 10. Test Department Analytics & Shortage Register (/api/marks/department-analytics)
  console.log('\n📊 [SUITE 10] Department CIE Analytics & Shortage Register:');
  const analyticsRes = await apiCall('/marks/department-analytics?department=CSE&semester=5&academicYear=2026-2027', {
    headers: { Authorization: `Bearer ${hodToken}` },
  });
  assert(
    'HOD can access department-level CIE analytics & summary metrics',
    analyticsRes.status === 200 && analyticsRes.data.success,
    `Status: ${analyticsRes.status}`
  );
  assert(
    'Analytics includes pass/fail distribution and average CIE',
    typeof analyticsRes.data?.data?.summary?.averageCie === 'number',
    `Class Average CIE: ${analyticsRes.data?.data?.summary?.averageCie}`
  );

  const studentAnalyticsRes = await apiCall(
    '/marks/department-analytics?department=CSE&semester=5&academicYear=2026-2027',
    {
      headers: { Authorization: `Bearer ${studentToken}` },
    }
  );
  assert(
    'Student cannot access department-wide analytics (403 Forbidden)',
    studentAnalyticsRes.status === 403,
    `Status: ${studentAnalyticsRes.status}`
  );

  // 11. Test Duplicate Assessment Prevention
  console.log('\n🛑 [SUITE 11] Duplicate Assessment Prevention:');
  try {
    const duplicateDoc = new InternalAssessment({
      course: dbmsCourse._id,
      department: 'CSE',
      semester: 5,
      section: 'A',
      academicYear: '2026-2027',
      faculty: facultyUser._id,
      assessmentType: 'theory',
    });
    await duplicateDoc.save();
    assert('Prevent duplicate course offering assessment register', false, 'Allowed duplicate!');
  } catch (dupErr) {
    assert(
      'Compound unique index enforces only 1 official register per course offering',
      dupErr.code === 11000 || dupErr.name === 'MongoServerError',
      dupErr.message
    );
  }

  // 12. Non-Destructive Integrity Verification
  console.log('\n🔍 [SUITE 12] Non-Destructive Integrity Verification (Modules 1-5):');
  const finalUserCount = await User.countDocuments();
  const finalCourseCount = await Course.countDocuments();
  const finalTimetableCount = await Timetable.countDocuments();
  const finalAttendanceCount = await Attendance.countDocuments();

  assert('User records completely preserved', finalUserCount === initialUserCount, `Initial: ${initialUserCount}, Final: ${finalUserCount}`);
  assert('Course records completely preserved', finalCourseCount === initialCourseCount, `Initial: ${initialCourseCount}, Final: ${finalCourseCount}`);
  assert('Timetable schedules completely preserved', finalTimetableCount === initialTimetableCount, `Initial: ${initialTimetableCount}, Final: ${finalTimetableCount}`);
  assert('Attendance records completely preserved', finalAttendanceCount === initialAttendanceCount, `Initial: ${initialAttendanceCount}, Final: ${finalAttendanceCount}`);

  // Summary Report
  console.log('\n================================================================');
  console.log('                   AUTOMATED TEST SUITE REPORT                  ');
  console.log('================================================================');
  console.log(`  Total Tests Run : ${results.total}`);
  console.log(`  Passed Tests    : ${results.passed} ✅`);
  console.log(`  Failed Tests    : ${results.failed} ${results.failed > 0 ? '❌' : ''}`);
  console.log(`  Success Rate    : ${((results.passed / results.total) * 100).toFixed(1)}%`);
  console.log('================================================================\n');

  if (results.failed > 0) {
    console.error('⚠️ Some tests failed. Please inspect the logs above.');
    process.exit(1);
  } else {
    console.log('🎉 ALL TESTS PASSED! Module 6 Step 6.3 is 100% verified.');
    process.exit(0);
  }
};

runMarksTestSuite().catch((err) => {
  console.error('Fatal Test Suite Error:', err);
  process.exit(1);
});
