const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const User = require('./models/User');
const Course = require('./models/Course');
const Timetable = require('./models/Timetable');
const Attendance = require('./models/Attendance');
const InternalAssessment = require('./models/InternalAssessment');

const JWT_SECRET = process.env.JWT_SECRET || 'your-default-jwt-secret-key-change-in-production';
const BASE_URL = 'http://localhost:5000/api';

async function runFinalModule6Audit() {
  console.log('\n================================================================');
  console.log('   CAMPUS360 - MODULE 6: COMPREHENSIVE FINAL INTEGRATION AUDIT   ');
  console.log('   Internal Assessment (IA) & Marks Management System Sign-Off   ');
  console.log('================================================================\n');

  await mongoose.connect(process.env.MONGODB_URI);
  console.log('🔌 Connected to MongoDB Atlas for Final Integration Audit.\n');

  let passed = 0;
  let failed = 0;
  const auditFindings = [];

  function assert(condition, testName, category = 'General') {
    if (condition) {
      console.log(`  ✅ [PASS] (${category}) ${testName}`);
      passed++;
    } else {
      console.error(`  ❌ [FAIL] (${category}) ${testName}`);
      failed++;
      auditFindings.push({ testName, category, status: 'FAILED' });
    }
  }

  try {
    // -------------------------------------------------------------
    // 1. Database Records & Model Health Verification
    // -------------------------------------------------------------
    console.log('📦 [AUDIT CRITERION 1] Database Models & Records Integrity:');
    const usersCount = await User.countDocuments();
    const coursesCount = await Course.countDocuments();
    const timetablesCount = await Timetable.countDocuments();
    const attendanceCount = await Attendance.countDocuments();
    const assessmentsCount = await InternalAssessment.countDocuments();

    assert(usersCount >= 6, `User model intact (Total users: ${usersCount})`, 'Database');
    assert(coursesCount >= 8, `Course model intact (Total courses: ${coursesCount})`, 'Database');
    assert(timetablesCount >= 3, `Timetable model intact (Total schedules: ${timetablesCount})`, 'Database');
    assert(attendanceCount >= 100, `Attendance model intact (Total records: ${attendanceCount})`, 'Database');
    assert(assessmentsCount >= 4, `InternalAssessment model populated (Total sheets: ${assessmentsCount})`, 'Database');

    // -------------------------------------------------------------
    // 2. Actors & Token Setup
    // -------------------------------------------------------------
    const adminUser = await User.findOne({ role: 'admin' });
    const cseHod = await User.findOne({ email: 'hod.cse@sdit.ac.in' });
    const cseFaculty = await User.findOne({ email: 'anitha.faculty@sdit.ac.in' });
    const eceFaculty = await User.findOne({ email: 'suresh.ece@sdit.ac.in' });
    const studentRahul = await User.findOne({ email: 'rahul.student@sdit.ac.in' });
    const studentDemoTwo = await User.findOne({ email: 'student001@example.test' });

    assert(adminUser && cseHod && cseFaculty && studentRahul && studentDemoTwo, 'All primary role actors present in database', 'RBAC');

    const adminToken = jwt.sign({ id: adminUser._id, role: adminUser.role }, JWT_SECRET);
    const hodToken = jwt.sign({ id: cseHod._id, role: cseHod.role, department: cseHod.department }, JWT_SECRET);
    const facultyToken = jwt.sign({ id: cseFaculty._id, role: cseFaculty.role, department: cseFaculty.department }, JWT_SECRET);
    const eceFacultyToken = eceFaculty ? jwt.sign({ id: eceFaculty._id, role: eceFaculty.role, department: eceFaculty.department }, JWT_SECRET) : null;
    const studentToken = jwt.sign({ id: studentRahul._id, role: studentRahul.role, department: studentRahul.department }, JWT_SECRET);

    // -------------------------------------------------------------
    // 3. Faculty Marks Entry & Subject Isolation
    // -------------------------------------------------------------
    console.log('\n👨‍🏫 [AUDIT CRITERION 2] Faculty Entry Boundaries & Assigned Subjects:');
    const facultyCoursesRes = await fetch(`${BASE_URL}/marks/assigned-courses`, {
      headers: { Authorization: `Bearer ${facultyToken}` }
    });
    const facultyCoursesData = await facultyCoursesRes.json();
    const facultyCourses = facultyCoursesData.courses || facultyCoursesData.data || [];
    assert(facultyCoursesRes.status === 200 && facultyCoursesData.success, 'Faculty retrieves assigned courses (200 OK)', 'Faculty Entry');
    assert(facultyCourses.length > 0, `Assigned courses list is non-empty (Count: ${facultyCourses.length})`, 'Faculty Entry');

    // Attempt unauthorized access by ECE faculty to CSE course
    if (eceFacultyToken) {
      const dbmsCourse = await Course.findOne({ code: '21CS53' });
      const unauthSheetRes = await fetch(`${BASE_URL}/marks/sheet?courseId=${dbmsCourse._id}&section=A&academicYear=2026-2027`, {
        headers: { Authorization: `Bearer ${eceFacultyToken}` }
      });
      assert(unauthSheetRes.status === 403, 'Unauthorized faculty blocked from accessing unassigned course marks (403 Forbidden)', 'Faculty Entry');
    }

    // -------------------------------------------------------------
    // 4. HOD Marks Review & Approval Workflow
    // -------------------------------------------------------------
    console.log('\n👔 [AUDIT CRITERION 3 & 4] HOD Review, Department Isolation & Editing Locks:');
    const hodCoursesRes = await fetch(`${BASE_URL}/marks/assigned-courses`, {
      headers: { Authorization: `Bearer ${hodToken}` }
    });
    const hodCoursesData = await hodCoursesRes.json();
    const hodCourses = hodCoursesData.courses || hodCoursesData.data || [];
    assert(hodCoursesRes.status === 200 && hodCourses.length >= 4, `HOD can oversee all department course offerings (Count: ${hodCourses.length})`, 'HOD Approval');

    // HOD Department isolation check
    const crossDeptAnalytics = await fetch(`${BASE_URL}/marks/department-analytics?department=ECE`, {
      headers: { Authorization: `Bearer ${hodToken}` }
    });
    assert(crossDeptAnalytics.status === 403, 'CSE HOD cannot access ECE department analytics (403 Forbidden)', 'Security');

    // Approved sheet locked from faculty modification
    const approvedSheet = await InternalAssessment.findOne({ department: 'CSE', status: { $in: ['approved', 'published'] } });
    if (approvedSheet) {
      const lockRes = await fetch(`${BASE_URL}/marks/save-draft`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${facultyToken}` },
        body: JSON.stringify({
          sheetId: approvedSheet._id,
          entries: [{ student: studentRahul._id, ia1: { marks: 25, isAbsent: false } }]
        })
      });
      assert(lockRes.status === 400, 'Approved/Published marks cannot be altered by faculty (Locked State Enforcement)', 'Data Integrity');
    }

    // -------------------------------------------------------------
    // 5. Student Data Isolation & Privacy
    // -------------------------------------------------------------
    console.log('\n🎓 [AUDIT CRITERION 5] Student Marks Privacy & Anti-Spoofing:');
    const studentRes = await fetch(`${BASE_URL}/marks/my-results`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    const studentData = await studentRes.json();
    assert(studentRes.status === 200 && studentData.success, 'Student retrieves own CIE scorecard (200 OK)', 'Student Portal');
    assert(studentData.student && studentData.student.collegeId === '4SD22CS045', 'Returned scorecard matches authenticated student USN', 'Student Portal');

    // Attempt ID Spoofing: Student provides another studentId in query
    const spoofRes = await fetch(`${BASE_URL}/marks/my-results?studentId=${studentDemoTwo._id}`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    const spoofData = await spoofRes.json();
    assert(spoofData.student.collegeId === '4SD22CS045', 'Backend ignores client studentId param for student role (Spoofing Shield)', 'Security');

    // Student blocked from approval APIs
    const studentApprove = await fetch(`${BASE_URL}/marks/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${studentToken}` },
      body: JSON.stringify({ assessmentId: approvedSheet?._id })
    });
    assert(studentApprove.status === 403, 'Student blocked from HOD approval API (403 Forbidden)', 'Security');

    // -------------------------------------------------------------
    // 6. VTU Best-of-Two IA Mathematical Precision
    // -------------------------------------------------------------
    console.log('\n📐 [AUDIT CRITERION 6] VTU Best-of-Two Engine Verification:');
    // Test Case 1: [28, 25, 20] -> Best 2 are 28 and 25 -> (28+25)/2 = 26.5
    const entry1 = { ia1: { marks: 28 }, ia2: { marks: 25 }, ia3: { marks: 20 } };
    const res1 = InternalAssessment.calculateStudentEntry(entry1);
    assert(res1.iaAverage === 26.5, `Normal calculation: Best of [28, 25, 20] is 26.5 (Calculated: ${res1.iaAverage})`, 'Calculation');

    // Test Case 2: [30, Absent, 24] -> Absent ignored, took 30 & 24 -> (30+24)/2 = 27.0
    const entry2 = { ia1: { marks: 30 }, ia2: { marks: 0, isAbsent: true }, ia3: { marks: 24 } };
    const res2 = InternalAssessment.calculateStudentEntry(entry2);
    assert(res2.iaAverage === 27.0, `Absent handling: Best of [30, AB, 24] is 27.0 (Calculated: ${res2.iaAverage})`, 'Calculation');

    // Test Case 3: Only 1 test attended [26, AB, AB] -> 26/2 = 13.0 or attended
    const entry3 = { ia1: { marks: 26 }, ia2: { marks: 0, isAbsent: true }, ia3: { marks: 0, isAbsent: true } };
    const res3 = InternalAssessment.calculateStudentEntry(entry3);
    assert(typeof res3.iaAverage === 'number', `Single test attended evaluated (Calculated: ${res3.iaAverage})`, 'Calculation');

    // -------------------------------------------------------------
    // 7. VTU 10-Point Grade Scale & SGPA Engine
    // -------------------------------------------------------------
    console.log('\n🏆 [AUDIT CRITERION 7] VTU 10-Point Scale Scheme Compliance:');
    const gradeCases = [
      { score: 92, grade: 'O', pt: 10 },
      { score: 84, grade: 'A+', pt: 9 },
      { score: 72, grade: 'A', pt: 8 },
      { score: 63, grade: 'B+', pt: 7 },
      { score: 56, grade: 'B', pt: 6 },
      { score: 48, grade: 'C', pt: 5 },
      { score: 42, grade: 'P', pt: 4 },
      { score: 35, grade: 'F', pt: 0 },
    ];
    let allGradesCorrect = true;
    gradeCases.forEach(gc => {
      const g = InternalAssessment.calculateGradeLetter(gc.score);
      const p = InternalAssessment.calculateGradePoint(gc.score);
      if (g !== gc.grade || p !== gc.pt) allGradesCorrect = false;
    });
    assert(allGradesCorrect, 'Full VTU 10-point scale grading map matches standard boundaries', 'Grading Engine');

    // -------------------------------------------------------------
    // 8. Attendance + CIE Combined Eligibility Matrix
    // -------------------------------------------------------------
    console.log('\n🚦 [AUDIT CRITERION 8] Combined VTU Exam Eligibility Engine:');
    assert(studentData.summary.overallEligibilityState !== undefined, `Student overall clearance status: ${studentData.summary.overallEligibilityState}`, 'Eligibility');
    assert(typeof studentData.summary.isExamEligible === 'boolean', 'Exam eligibility flag is boolean', 'Eligibility');

    // -------------------------------------------------------------
    // 9. Consolidated IA Register & Form-A API
    // -------------------------------------------------------------
    console.log('\n📋 [AUDIT CRITERION 9 & 10] Consolidated Register & VTU Form-A Export:');
    const consolidatedRes = await fetch(`${BASE_URL}/marks/consolidated-register?department=CSE&semester=5&section=A&academicYear=2026-2027`, {
      headers: { Authorization: `Bearer ${hodToken}` }
    });
    const consolidatedData = await consolidatedRes.json();
    assert(consolidatedRes.status === 200 && consolidatedData.success, 'Consolidated marks register compiles (200 OK)', 'Reports');
    assert(consolidatedData.metadata.institution.includes('Shree Devi Institute of Technology'), 'Official institution header included in register', 'Reports');
    assert(consolidatedData.students && consolidatedData.students.length >= 2, 'Register contains enrolled students (Student 1 & Student 2)', 'Reports');
    assert(consolidatedData.courses && consolidatedData.courses.length >= 4, 'Register covers all department courses in semester', 'Reports');

    // -------------------------------------------------------------
    // 10. Regression Testing: Health of Modules 1 to 5
    // -------------------------------------------------------------
    console.log('\n🩺 [AUDIT CRITERION 11 & 12] Regression Testing (Modules 1 to 5 Preserved):');
    // Module 1: Auth /me
    const m1Res = await fetch(`${BASE_URL}/auth/me`, { headers: { Authorization: `Bearer ${adminToken}` } });
    assert(m1Res.status === 200, 'Module 1 (Auth & JWT Token) healthy (200 OK)', 'Regression');

    // Module 2: Users
    const m2Res = await fetch(`${BASE_URL}/users`, { headers: { Authorization: `Bearer ${adminToken}` } });
    assert(m2Res.status === 200, 'Module 2 (User Directory) healthy (200 OK)', 'Regression');

    // Module 3: Courses
    const m3Res = await fetch(`${BASE_URL}/courses`, { headers: { Authorization: `Bearer ${adminToken}` } });
    assert(m3Res.status === 200, 'Module 3 (Course Catalog & Allocations) healthy (200 OK)', 'Regression');

    // Module 4: Timetable
    const m4Res = await fetch(`${BASE_URL}/timetables?department=CSE&semester=5&section=A`, { headers: { Authorization: `Bearer ${adminToken}` } });
    assert(m4Res.status === 200, 'Module 4 (Conflict-Free Auto-Scheduler) healthy (200 OK)', 'Regression');

    // Module 5: Attendance
    const m5Res = await fetch(`${BASE_URL}/attendance/overview?department=CSE&semester=5&section=A`, { headers: { Authorization: `Bearer ${hodToken}` } });
    assert(m5Res.status === 200, 'Module 5 (Attendance System & 75% Rule) healthy (200 OK)', 'Regression');

    // -------------------------------------------------------------
    // Final Summary
    // -------------------------------------------------------------
    console.log('\n================================================================');
    console.log('             FINAL INTEGRATION AUDIT TEST REPORT                ');
    console.log('================================================================');
    console.log(`  Total Audit Checkpoints : ${passed + failed}`);
    console.log(`  Passed Checkpoints      : ${passed} ✅`);
    console.log(`  Failed Checkpoints      : ${failed} ${failed > 0 ? '❌' : ''}`);
    console.log(`  Audit Success Rate      : ${((passed / (passed + failed)) * 100).toFixed(1)}%`);
    console.log('================================================================\n');

  } catch (err) {
    console.error('Audit execution error:', err);
    failed++;
  } finally {
    await mongoose.disconnect();
    process.exit(failed > 0 ? 1 : 0);
  }
}

runFinalModule6Audit();
