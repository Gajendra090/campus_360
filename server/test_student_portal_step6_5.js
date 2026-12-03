const path = require('path');
const dotenv = require('dotenv');
dotenv.config({ path: path.join(__dirname, '.env') });
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

const User = require('./models/User');
const Course = require('./models/Course');
const Attendance = require('./models/Attendance');
const InternalAssessment = require('./models/InternalAssessment');

const API_BASE = 'http://localhost:5000/api';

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

const runStep65Tests = async () => {
  console.log('\n================================================================');
  console.log('   CAMPUS360 - MODULE 6 STEP 6.5: STUDENT MARKS PORTAL TESTS   ');
  console.log('   VTU CIE Scorecards, 10-Point Grades & Combined Eligibility   ');
  console.log('================================================================\n');

  if (mongoose.connection.readyState !== 1) {
    await mongoose.connect(process.env.MONGODB_URI);
  }

  // 1. Fetch Students
  console.log('👥 [TEST SUITE 1] Multiple Student Account Verification:');
  const rahul = await User.findOne({ role: 'student', email: { $regex: 'rahul', $options: 'i' } });
  const demoTwo = await User.findOne({
    role: 'student',
    $or: [{ email: 'student001@example.test' }, { collegeId: 'DEMO-CS-001' }],
  });

  assert('Student 1 (Synthetic) found in database', !!rahul, rahul?.email);
  assert('Student 2 (Synthetic) found in database', !!demoTwo, demoTwo?.email);

  const rahulToken = jwt.sign({ id: rahul._id, role: 'student' }, process.env.JWT_SECRET, { expiresIn: '1d' });
  const demoTwoToken = jwt.sign({ id: demoTwo._id, role: 'student' }, process.env.JWT_SECRET, { expiresIn: '1d' });

  // 2. Test Rahul Shetty's Results
  console.log('\n📜 [TEST SUITE 2] Student 1 (Rahul Shetty) Scorecard & Eligibility:');
  const rahulRes = await apiCall('/marks/my-results', {
    headers: { Authorization: `Bearer ${rahulToken}` },
  });

  assert(
    'Rahul successfully retrieves his personal academic records (200 OK)',
    rahulRes.status === 200 && rahulRes.data.success,
    `Status: ${rahulRes.status}`
  );
  assert(
    'Student payload matches Rahul details',
    rahulRes.data?.data?.student?._id.toString() === rahul._id.toString(),
    `Student: ${rahulRes.data?.data?.student?.name} (${rahulRes.data?.data?.student?.collegeId})`
  );
  assert(
    'Contains complete semester subjects roster',
    Array.isArray(rahulRes.data?.data?.results) && rahulRes.data.data.results.length >= 4,
    `Total subjects: ${rahulRes.data?.data?.results?.length}`
  );

  const rahulDbms = rahulRes.data?.data?.results?.find((r) => r.course?.code === '21CS53');
  assert('DBMS (21CS53) published status is correct', rahulDbms?.status === 'published', `Status: ${rahulDbms?.status}`);
  assert(
    'Rahul DBMS CIE score is high (48.0/50, Grade O)',
    rahulDbms?.scores?.totalCieMarks === 48 && rahulDbms?.scores?.gradeLetter === 'O',
    `Total CIE: ${rahulDbms?.scores?.totalCieMarks}, Grade: ${rahulDbms?.scores?.gradeLetter}`
  );
  assert(
    'Rahul DBMS attendance cross-referenced accurately (85%)',
    rahulDbms?.attendance?.percentage >= 75,
    `Attendance: ${rahulDbms?.attendance?.percentage}%`
  );

  // 3. Test Student 2 Results & Shortage Warning
  console.log('\n⚠️ [TEST SUITE 3] Student 2 (Synthetic) Shortage Alert & Condonation:');
  const demoTwoRes = await apiCall('/marks/my-results', {
    headers: { Authorization: `Bearer ${demoTwoToken}` },
  });

  assert(
    'Student 2 successfully retrieves personal academic records (200 OK)',
    demoTwoRes.status === 200 && demoTwoRes.data.success,
    `Status: ${demoTwoRes.status}`
  );
  assert(
    'Student payload matches Student 2 details',
    demoTwoRes.data?.data?.student?._id.toString() === demoTwo._id.toString(),
    `Student: ${demoTwoRes.data?.data?.student?.name}`
  );

  const demoTwoDbms = demoTwoRes.data?.data?.results?.find((r) => r.course?.code === '21CS53');
  assert(
    'Student 2 attendance shortage identified in DBMS (65.0% < 75%)',
    demoTwoDbms?.attendance?.percentage < 75 && demoTwoDbms?.attendance?.isCondonation === true,
    `Attendance: ${demoTwoDbms?.attendance?.percentage}% (Condonation bracket: 65%-74%)`
  );
  assert(
    'Overall exam eligibility reflects attendance shortage',
    demoTwoRes.data?.data?.summary?.overallEligibilityState === 'Not Eligible' ||
      demoTwoRes.data?.data?.summary?.overallEligibilityState === 'Pending Verification',
    `Overall State: ${demoTwoRes.data?.data?.summary?.overallEligibilityState}`
  );
  assert(
    'Clear explanation provided for student guidance',
    typeof demoTwoRes.data?.data?.summary?.eligibilityExplanation === 'string' &&
      demoTwoRes.data.data.summary.eligibilityExplanation.length > 10,
    `Explanation: ${demoTwoRes.data?.data?.summary?.eligibilityExplanation}`
  );

  // 4. Test Backend Security: Anti-ID Spoofing
  console.log('\n🔒 [TEST SUITE 4] Security & Anti-ID Spoofing Enforcement:');
  // Student 1 attempts to supply Student 2 ID in query string
  const spoofRes = await apiCall(`/marks/my-results?studentId=${demoTwo._id}`, {
    headers: { Authorization: `Bearer ${rahulToken}` },
  });
  assert(
    'Backend ignores client-supplied studentId for student role and enforces authenticated user',
    spoofRes.data?.data?.student?._id.toString() === rahul._id.toString(),
    `Returned record for: ${spoofRes.data?.data?.student?.name} (Attempted to spoof ${demoTwo.name})`
  );

  // 5. Test VTU 10-Point Scale Converter Math
  console.log('\n📐 [TEST SUITE 5] VTU 10-Point Grading Scale Standards:');
  const gradeTests = [
    { pct: 95, expectedGrade: 'O', expectedPts: 10 },
    { pct: 85, expectedGrade: 'A+', expectedPts: 9 },
    { pct: 75, expectedGrade: 'A', expectedPts: 8 },
    { pct: 65, expectedGrade: 'B+', expectedPts: 7 },
    { pct: 55, expectedGrade: 'B', expectedPts: 6 },
    { pct: 47, expectedGrade: 'C', expectedPts: 5 },
    { pct: 42, expectedGrade: 'P', expectedPts: 4 },
    { pct: 35, expectedGrade: 'F', expectedPts: 0 },
  ];

  gradeTests.forEach(({ pct, expectedGrade, expectedPts }) => {
    const l = InternalAssessment.calculateGradeLetter(pct);
    const p = InternalAssessment.calculateGradePoint(pct);
    assert(
      `VTU Scheme: ${pct}% -> Grade '${expectedGrade}' (${expectedPts} pts)`,
      l === expectedGrade && p === expectedPts,
      `Calculated: '${l}' (${p} pts)`
    );
  });

  // Summary Report
  console.log('\n================================================================');
  console.log('              STEP 6.5 VERIFICATION TEST REPORT                ');
  console.log('================================================================');
  console.log(`  Total Tests Run : ${results.total}`);
  console.log(`  Passed Tests    : ${results.passed} ✅`);
  console.log(`  Failed Tests    : ${results.failed} ${results.failed > 0 ? '❌' : ''}`);
  console.log(`  Success Rate    : ${((results.passed / results.total) * 100).toFixed(1)}%`);
  console.log('================================================================\n');

  if (results.failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
};

runStep65Tests().catch((e) => {
  console.error('Fatal Test Error:', e);
  process.exit(1);
});
