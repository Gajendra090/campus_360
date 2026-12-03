const http = require('http');

const PORT = 5000;
const HOST = 'localhost';

const makeRequest = (options, postData = null) => {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          resolve({ status: res.statusCode, data: parsed });
        } catch (err) {
          resolve({ status: res.statusCode, raw: data });
        }
      });
    });

    req.on('error', (e) => reject(e));

    if (postData) {
      req.write(typeof postData === 'string' ? postData : JSON.stringify(postData));
    }
    req.end();
  });
};

const login = async (email, password) => {
  const res = await makeRequest(
    {
      hostname: HOST,
      port: PORT,
      path: '/api/auth/login',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    },
    { email, password }
  );
  const token = res.data?.token || res.data?.data?.token;
  const user = res.data?.user || res.data?.data;
  if (token) {
    return { token, user };
  }
  throw new Error(`Login failed for ${email}: ${JSON.stringify(res.data)}`);
};

// Test Runner & Reporter
let totalTests = 0;
let passedTests = 0;
let failedTests = 0;
const testResults = [];

function assert(description, condition, details = '') {
  totalTests++;
  if (condition) {
    passedTests++;
    testResults.push({ description, status: 'PASS', details });
    console.log(`  ✅ [PASS] ${description}`);
  } else {
    failedTests++;
    testResults.push({ description, status: 'FAIL', details });
    console.error(`  ❌ [FAIL] ${description} | Details: ${details}`);
  }
}

async function runAttendanceTestSuite() {
  console.log('======================================================================');
  console.log('🎯 Campus360 - Module 5 Step 5.3: Comprehensive Attendance Test Suite');
  console.log('======================================================================\n');

  // --- Authentication ---
  console.log('📦 Setting up Authenticated Test Sessions...');
  const admin = await login('admin@sdit.ac.in', 'Password@123');
  const cseFaculty = await login('anitha.faculty@sdit.ac.in', 'Password@123');
  const eceFaculty = await login('rajesh.ece@sdit.ac.in', 'Password@123');
  const student = await login('rahul.student@sdit.ac.in', 'Password@123');

  assert('Admin login successful', !!admin.token);
  assert('CSE Faculty login successful', !!cseFaculty.token);
  assert('ECE Faculty login successful', !!eceFaculty.token);
  assert('Student login successful', !!student.token);

  // --- Test Group 1: Role Authorization & Assigned Courses ---
  console.log('\n🔒 Test Group 1: Role Authorization & Course Assignments...');
  const facultyCoursesRes = await makeRequest({
    hostname: HOST,
    port: PORT,
    path: '/api/attendance/assigned-courses',
    method: 'GET',
    headers: { Authorization: `Bearer ${cseFaculty.token}` },
  });
  assert('CSE Faculty can fetch assigned courses (200 OK)', facultyCoursesRes.status === 200);
  assert('CSE Faculty assigned courses count > 0', facultyCoursesRes.data?.data?.length > 0);

  const dbmsCourse = facultyCoursesRes.data?.data?.find((c) => c.code === '21CS53');
  assert('21CS53 (DBMS) is assigned to CSE Faculty', !!dbmsCourse);

  const studentCoursesRes = await makeRequest({
    hostname: HOST,
    port: PORT,
    path: '/api/attendance/assigned-courses',
    method: 'GET',
    headers: { Authorization: `Bearer ${student.token}` },
  });
  assert(
    'Student forbidden from fetching assigned courses (403 Forbidden)',
    studentCoursesRes.status === 403
  );

  // --- Test Group 2: Student Data Privacy ---
  console.log('\n🛡️ Test Group 2: Student Data Privacy & Isolation...');
  const studentMarkAttempt = await makeRequest(
    {
      hostname: HOST,
      port: PORT,
      path: '/api/attendance/mark',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${student.token}`,
      },
    },
    { courseId: dbmsCourse?._id, records: [] }
  );
  assert('Student forbidden from marking attendance (403 Forbidden)', studentMarkAttempt.status === 403);

  const studentSummaryAttempt = await makeRequest({
    hostname: HOST,
    port: PORT,
    path: '/api/attendance/class-summary?department=CSE&semester=5&section=A',
    method: 'GET',
    headers: { Authorization: `Bearer ${student.token}` },
  });
  assert(
    'Student forbidden from viewing entire class summary (403 Forbidden)',
    studentSummaryAttempt.status === 403
  );

  const studentShortageAttempt = await makeRequest({
    hostname: HOST,
    port: PORT,
    path: '/api/attendance/shortage?department=CSE&semester=5',
    method: 'GET',
    headers: { Authorization: `Bearer ${student.token}` },
  });
  assert(
    'Student forbidden from accessing departmental shortage list (403 Forbidden)',
    studentShortageAttempt.status === 403
  );

  // --- Test Group 3: Faculty Subject Boundary Enforcement ---
  console.log('\n🚫 Test Group 3: Faculty Subject Boundary Enforcement...');
  const unauthorizedMark = await makeRequest(
    {
      hostname: HOST,
      port: PORT,
      path: '/api/attendance/mark',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${eceFaculty.token}`,
      },
    },
    {
      courseId: dbmsCourse?._id,
      department: 'CSE',
      semester: 5,
      section: 'A',
      date: '2026-11-06',
      period: 2,
      records: [{ studentId: student.user._id, status: 'Present' }],
    }
  );
  assert(
    'ECE Faculty denied from marking CSE 21CS53 attendance (403 Forbidden)',
    unauthorizedMark.status === 403
  );

  // --- Test Group 4: Invalid Attendance Entries Validation ---
  console.log('\n⚠️ Test Group 4: Validation & Invalid Entries Handling...');
  // 4.1 Missing Course ID
  const invalidCourseRes = await makeRequest(
    {
      hostname: HOST,
      port: PORT,
      path: '/api/attendance/mark',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cseFaculty.token}`,
      },
    },
    {
      department: 'CSE',
      semester: 5,
      records: [{ studentId: student.user._id, status: 'Present' }],
    }
  );
  assert('Missing courseId rejected with 400 Bad Request', invalidCourseRes.status === 400);

  // 4.2 Invalid Period Number (> 7)
  const invalidPeriodRes = await makeRequest(
    {
      hostname: HOST,
      port: PORT,
      path: '/api/attendance/mark',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cseFaculty.token}`,
      },
    },
    {
      courseId: dbmsCourse?._id,
      department: 'CSE',
      semester: 5,
      period: 9,
      records: [{ studentId: student.user._id, status: 'Present' }],
    }
  );
  assert('Period > 7 rejected with 400 Bad Request', invalidPeriodRes.status === 400);

  // 4.3 Empty Records Array
  const emptyRecordsRes = await makeRequest(
    {
      hostname: HOST,
      port: PORT,
      path: '/api/attendance/mark',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cseFaculty.token}`,
      },
    },
    {
      courseId: dbmsCourse?._id,
      department: 'CSE',
      semester: 5,
      period: 1,
      records: [],
    }
  );
  assert('Empty records array rejected with 400 Bad Request', emptyRecordsRes.status === 400);

  // --- Test Group 5: Status Handling & Duplicate Prevention ---
  console.log('\n📝 Test Group 5: Status Handling (Present, Absent, Late, On Duty) & Duplicate Prevention...');
  const testDate = '2026-11-06';
  const testPeriod = 2;

  // 5.1 Mark all 4 statuses
  const markMultiStatusRes = await makeRequest(
    {
      hostname: HOST,
      port: PORT,
      path: '/api/attendance/mark',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cseFaculty.token}`,
      },
    },
    {
      courseId: dbmsCourse?._id,
      department: 'CSE',
      semester: 5,
      section: 'A',
      date: testDate,
      period: testPeriod,
      topicCovered: 'Database Query Optimization & Cost Analysis',
      records: [
        {
          studentId: student.user._id,
          status: 'Present',
          remarks: 'Actively contributed in class',
        },
      ],
    }
  );
  assert('Attendance marked successfully (200 OK)', markMultiStatusRes.status === 200);
  assert('Summary reports 1 present', markMultiStatusRes.data?.summary?.present === 1);

  // 5.2 Re-marking same student, same course, same date, same period (Duplicate Prevention Test)
  const duplicateMarkRes = await makeRequest(
    {
      hostname: HOST,
      port: PORT,
      path: '/api/attendance/mark',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cseFaculty.token}`,
      },
    },
    {
      courseId: dbmsCourse?._id,
      department: 'CSE',
      semester: 5,
      section: 'A',
      date: testDate,
      period: testPeriod,
      topicCovered: 'Database Query Optimization & Cost Analysis',
      records: [
        {
          studentId: student.user._id,
          status: 'Late',
          remarks: 'Updated to Late on re-marking',
        },
      ],
    }
  );
  assert('Re-marking succeeds without duplicate collision (200 OK)', duplicateMarkRes.status === 200);
  assert('Upserted count is 0 (Updated existing slot)', duplicateMarkRes.data?.summary?.upsertedCount === 0);
  assert('Modified count is 1 (Successfully updated)', duplicateMarkRes.data?.summary?.modifiedCount === 1);

  // --- Test Group 6: Attendance Correction & Audit History ---
  console.log('\n🔍 Test Group 6: Attendance Correction & Audit History...');
  // Retrieve the record to get its ID
  const sessionRes = await makeRequest({
    hostname: HOST,
    port: PORT,
    path: `/api/attendance/session?courseId=${dbmsCourse?._id}&date=${testDate}&period=${testPeriod}&section=A`,
    method: 'GET',
    headers: { Authorization: `Bearer ${cseFaculty.token}` },
  });
  const recordToCorrect = sessionRes.data?.data?.[0];
  assert('Session record retrieved successfully', !!recordToCorrect);

  // 6.1 Missing reason rejected
  const missingReasonRes = await makeRequest(
    {
      hostname: HOST,
      port: PORT,
      path: `/api/attendance/record/${recordToCorrect?._id}`,
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cseFaculty.token}`,
      },
    },
    { status: 'On Duty', reason: '' }
  );
  assert('Correction without mandatory reason rejected (400 Bad Request)', missingReasonRes.status === 400);

  // 6.2 Invalid status rejected
  const invalidStatusRes = await makeRequest(
    {
      hostname: HOST,
      port: PORT,
      path: `/api/attendance/record/${recordToCorrect?._id}`,
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cseFaculty.token}`,
      },
    },
    { status: 'Vacation', reason: 'On vacation' }
  );
  assert('Invalid status rejected with 400 Bad Request', invalidStatusRes.status === 400);

  // 6.3 Valid Correction to 'On Duty' with reason
  const validCorrectionRes = await makeRequest(
    {
      hostname: HOST,
      port: PORT,
      path: `/api/attendance/record/${recordToCorrect?._id}`,
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cseFaculty.token}`,
      },
    },
    {
      status: 'On Duty',
      reason: 'Representing SDIT Mangalore at VTU Inter-College State Hackathon',
    }
  );
  assert('Correction succeeded (200 OK)', validCorrectionRes.status === 200);
  assert('Status updated to On Duty', validCorrectionRes.data?.data?.status === 'On Duty');
  assert('Audit log contains correction entry', validCorrectionRes.data?.data?.auditLog?.length > 0);
  assert(
    'Audit log contains accurate reason',
    validCorrectionRes.data?.data?.auditLog?.[0]?.reason.includes('VTU Inter-College')
  );

  // --- Test Group 7: Sample Seeded Data & 75% VTU Threshold Engine ---
  console.log('\n📊 Test Group 7: Sample Seeded Data & VTU 75% Attendance Engine...');
  // Student Portal View
  const studentPortalRes = await makeRequest({
    hostname: HOST,
    port: PORT,
    path: '/api/attendance/my-attendance',
    method: 'GET',
    headers: { Authorization: `Bearer ${student.token}` },
  });
  assert('Student portal returned 200 OK', studentPortalRes.status === 200);

  const studentStats = studentPortalRes.data;
  assert('Student USN matches 4SD22CS045', studentStats?.student?.collegeId === '4SD22CS045');
  assert('Total courses summary returned', studentStats?.subjectsSummary?.length >= 3);

  // Check DBMS course stats
  const dbmsStats = studentStats.subjectsSummary.find((s) => s.course.code === '21CS53');
  assert('DBMS course found in summary', !!dbmsStats);
  assert('DBMS attendance >= 75% (Eligible)', dbmsStats?.stats?.percentage >= 75);
  assert('DBMS status is Eligible', dbmsStats?.stats?.status === 'Eligible');
  assert('classesCanMiss is calculated (>= 0)', dbmsStats?.stats?.classesCanMiss >= 0);

  // Check ATC course stats (seeded with intentional condonation level ~68.75%)
  const atcStats = studentStats.subjectsSummary.find((s) => s.course.code === '21CS54');
  assert('ATC course found in summary', !!atcStats);
  assert(
    'ATC status is Condonation Required (65% - 74%)',
    atcStats?.stats?.status === 'Condonation Required'
  );
  assert('classesNeeded correctly calculated (> 0)', atcStats?.stats?.classesNeeded > 0);

  // --- Test Group 8: Departmental Shortage List (< 75%) for HOD/Admin ---
  console.log('\n🚨 Test Group 8: Departmental Shortage List (< 75%) for HOD & Admin...');
  // 8.1 Class Aggregate Shortage (< 75%)
  const shortageRes = await makeRequest({
    hostname: HOST,
    port: PORT,
    path: '/api/attendance/shortage?department=CSE&semester=5&threshold=75',
    method: 'GET',
    headers: { Authorization: `Bearer ${admin.token}` },
  });
  assert('Shortage list query returns 200 OK', shortageRes.status === 200);
  assert('Shortage list contains students with < 75% attendance', shortageRes.data?.count > 0);

  const condonationStudent = shortageRes.data?.data?.find(
    (s) => s.status === 'Condonation Required' || s.status === 'Critical Shortage'
  );
  assert('Shortage student (<75%) identified with recovery metrics', !!condonationStudent);
  if (condonationStudent) {
    console.log(
      `     -> Identified Aggregate Shortage: ${condonationStudent.name} (${condonationStudent.collegeId}) - ` +
      `${condonationStudent.percentage}% [${condonationStudent.status}] | Needs ${condonationStudent.classesNeeded} classes`
    );
  }

  // 8.2 Subject-Level Critical Shortage (<60%) for Computer Networks
  const cnCourse = studentStats.subjectsSummary.find((s) => s.course.code === '21CS52')?.course;
  if (cnCourse) {
    const subjectShortageRes = await makeRequest({
      hostname: HOST,
      port: PORT,
      path: `/api/attendance/shortage?department=CSE&semester=5&courseId=${cnCourse._id}&threshold=75`,
      method: 'GET',
      headers: { Authorization: `Bearer ${admin.token}` },
    });
    assert('Subject-specific shortage query returns 200 OK', subjectShortageRes.status === 200);
    const criticalSubjStudent = subjectShortageRes.data?.data?.find((s) => s.status === 'Critical Shortage');
    assert('Critical Shortage student (<60% in 21CS52) identified', !!criticalSubjStudent);
    if (criticalSubjStudent) {
      console.log(
        `     -> Identified Critical Subject Shortage: ${criticalSubjStudent.name} - ` +
        `${criticalSubjStudent.percentage}% [${criticalSubjStudent.status}] in ${cnCourse.code}`
      );
    }
  }

  // --- Test Group 9: Existing Modules 1–4 Health Verification ---
  console.log('\n🩺 Test Group 9: Verifying Existing Modules 1 to 4 Health...');
  // Module 1: Auth check
  const meRes = await makeRequest({
    hostname: HOST,
    port: PORT,
    path: '/api/auth/me',
    method: 'GET',
    headers: { Authorization: `Bearer ${student.token}` },
  });
  assert('Module 1: /api/auth/me works', meRes.status === 200);

  // Module 2: User management check
  const usersRes = await makeRequest({
    hostname: HOST,
    port: PORT,
    path: '/api/users',
    method: 'GET',
    headers: { Authorization: `Bearer ${admin.token}` },
  });
  assert('Module 2: /api/users works for Admin', usersRes.status === 200);

  // Module 3: Course catalog check
  const coursesRes = await makeRequest({
    hostname: HOST,
    port: PORT,
    path: '/api/courses?department=CSE&semester=5',
    method: 'GET',
    headers: { Authorization: `Bearer ${admin.token}` },
  });
  assert('Module 3: /api/courses works', coursesRes.status === 200);

  // Module 4: Timetable check
  const timetableRes = await makeRequest({
    hostname: HOST,
    port: PORT,
    path: '/api/timetables?department=CSE&semester=5&section=A',
    method: 'GET',
    headers: { Authorization: `Bearer ${admin.token}` },
  });
  assert('Module 4: /api/timetables works', timetableRes.status === 200);

  // --- Summary ---
  console.log('\n======================================================================');
  console.log(`📊 Test Suite Finished: ${totalTests} Total | ${passedTests} Passed | ${failedTests} Failed`);
  console.log('======================================================================\n');

  if (failedTests > 0) {
    process.exit(1);
  }
}

runAttendanceTestSuite().catch((err) => {
  console.error('Fatal Test Runner Error:', err);
  process.exit(1);
});
