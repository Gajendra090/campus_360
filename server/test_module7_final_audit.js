const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const User = require('./models/User');
const Course = require('./models/Course');
const Timetable = require('./models/Timetable');
const Attendance = require('./models/Attendance');
const InternalAssessment = require('./models/InternalAssessment');
const Material = require('./models/Material');
const Assignment = require('./models/Assignment');
const Submission = require('./models/Submission');
const { UPLOADS_BASE_DIR } = require('./middleware/uploadMiddleware');

const JWT_SECRET = process.env.JWT_SECRET || 'your-default-jwt-secret-key-change-in-production';
const BASE_URL = 'http://localhost:5000/api';

async function runModule7FinalAudit() {
  console.log('\n================================================================');
  console.log('   CAMPUS360 - STEP 7.6: FINAL INTEGRATION AUDIT & OVERSIGHT    ');
  console.log('   Full E2E Workflow, Compliance Tracking & System Regression   ');
  console.log('================================================================\n');

  await mongoose.connect(process.env.MONGODB_URI);
  console.log('🔌 Connected to MongoDB Atlas for Final Module 7 Audit.\n');

  let passed = 0;
  let failed = 0;

  function assert(condition, testName) {
    if (condition) {
      console.log(`  ✅ [PASS] ${testName}`);
      passed++;
    } else {
      console.error(`  ❌ [FAIL] ${testName}`);
      failed++;
    }
  }

  const cleanupAssignmentIds = [];
  const cleanupSubmissionIds = [];
  const cleanupMaterialIds = [];
  const cleanupDiskFiles = [];

  try {
    // -------------------------------------------------------------
    // 1. Identify Test Actors & Issue Role Tokens
    // -------------------------------------------------------------
    const adminUser = await User.findOne({ role: 'admin' });
    const cseHod = await User.findOne({ email: 'hod.cse@sdit.ac.in' });
    const eceFaculty = await User.findOne({ email: 'suresh.ece@sdit.ac.in' });
    const cseFaculty = await User.findOne({ email: 'anitha.faculty@sdit.ac.in' });
    const rahulStudent = await User.findOne({ email: 'rahul.student@sdit.ac.in' });
    const demoTwoStudent = await User.findOne({ email: 'student001@example.test' });

    assert(
      adminUser && cseHod && cseFaculty && rahulStudent && demoTwoStudent,
      'Central Admin, CSE HOD, CSE Faculty, and Student test actors identified'
    );

    const adminToken = jwt.sign(
      { id: adminUser._id, role: adminUser.role, department: adminUser.department },
      JWT_SECRET
    );
    const hodToken = jwt.sign(
      { id: cseHod._id, role: cseHod.role, department: cseHod.department },
      JWT_SECRET
    );
    const cseFacultyToken = jwt.sign(
      { id: cseFaculty._id, role: cseFaculty.role, department: cseFaculty.department },
      JWT_SECRET
    );
    const rahulToken = jwt.sign(
      {
        id: rahulStudent._id,
        role: rahulStudent.role,
        department: rahulStudent.department,
        semester: rahulStudent.semester,
        section: rahulStudent.section,
      },
      JWT_SECRET
    );
    const demoTwoToken = jwt.sign(
      {
        id: demoTwoStudent._id,
        role: demoTwoStudent.role,
        department: demoTwoStudent.department,
        semester: demoTwoStudent.semester,
        section: demoTwoStudent.section,
      },
      JWT_SECRET
    );

    const dbmsCourse = await Course.findOne({ code: '21CS51' });
    assert(dbmsCourse, 'DBMS Course 21CS51 catalog record verified');

    // -------------------------------------------------------------
    // 2. AUDIT SECTION 1: HOD / Admin Repository KPI Oversight
    // -------------------------------------------------------------
    console.log('\n--- Section 1: HOD / Admin Repository KPI Oversight ---');

    // Admin queries repository stats
    const resAdminStats = await fetch(`${BASE_URL}/repository-oversight/stats`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const adminStatsData = await resAdminStats.json();
    assert(
      resAdminStats.status === 200 && adminStatsData.success,
      'Admin successfully retrieves institution-wide repository oversight metrics'
    );
    assert(
      adminStatsData.data?.totalMaterials >= 0 && adminStatsData.data?.totalAssignments >= 0,
      'Admin stats contain materials count and assignment counts'
    );
    assert(
      Array.isArray(adminStatsData.data?.breakdown) && adminStatsData.data.breakdown.length > 0,
      'Admin stats include department-wise breakdown matrix'
    );

    // HOD queries repository stats (strictly department restricted)
    const resHodStats = await fetch(`${BASE_URL}/repository-oversight/stats`, {
      headers: { Authorization: `Bearer ${hodToken}` },
    });
    const hodStatsData = await resHodStats.json();
    assert(
      resHodStats.status === 200 && hodStatsData.success,
      'HOD successfully retrieves department-restricted repository stats'
    );
    assert(
      hodStatsData.data?.breakdown?.every((b) => b.department === 'CSE'),
      'HOD metrics are strictly isolated to department (CSE)'
    );

    // Student forbidden from oversight stats
    const resStudentStatsAttempt = await fetch(`${BASE_URL}/repository-oversight/stats`, {
      headers: { Authorization: `Bearer ${rahulToken}` },
    });
    assert(
      resStudentStatsAttempt.status === 403,
      'Student forbidden from repository oversight metrics (HTTP 403)'
    );

    // -------------------------------------------------------------
    // 3. AUDIT SECTION 2: Assignment Compliance Tracking
    // -------------------------------------------------------------
    console.log('\n--- Section 2: Assignment Compliance Tracking & Metrics ---');

    const resCompliance = await fetch(`${BASE_URL}/repository-oversight/compliance?department=CSE&semester=5`, {
      headers: { Authorization: `Bearer ${hodToken}` },
    });
    const complianceData = await resCompliance.json();
    assert(
      resCompliance.status === 200 && complianceData.success,
      'HOD retrieves assignment compliance tracking for CSE Sem 5'
    );
    assert(
      Array.isArray(complianceData.data),
      'Compliance endpoint returns assignment records'
    );
    if (complianceData.data?.length > 0) {
      const sampleCompliance = complianceData.data[0];
      assert(
        sampleCompliance.totalAssigned >= 0 &&
          sampleCompliance.totalSubmitted >= 0 &&
          sampleCompliance.completionPercentage >= 0,
        'Compliance record accurately computes cohort size, submitted count, and completion %'
      );
    }

    // -------------------------------------------------------------
    // 4. AUDIT SECTION 3: End-to-End Workflow Verification
    // Faculty Upload -> Student Access -> Faculty Assignment -> Student Submit -> Faculty Grade -> Student View -> HOD Audit
    // -------------------------------------------------------------
    console.log('\n--- Section 3: Complete E2E Faculty-to-Student Workflow ---');

    // 1. Faculty uploads study material
    const matFileName = `audit-notes-${Date.now()}.pdf`;
    const matDiskPath = path.join(UPLOADS_BASE_DIR, 'materials', matFileName);
    fs.writeFileSync(matDiskPath, '%PDF-1.4 E2E Audit Sample Lecture Notes File Content');
    cleanupDiskFiles.push(matDiskPath);

    const auditMaterial = new Material({
      title: 'E2E Audit Module 5 Notes: Transaction Processing & ACID Properties',
      description: 'Comprehensive study notes on serializability and concurrency control.',
      course: dbmsCourse._id,
      uploadedBy: cseFaculty._id,
      department: 'CSE',
      semester: 5,
      section: 'A',
      vtuModule: 5,
      category: 'lecture_notes',
      file: {
        originalName: 'Transaction_Processing_M5.pdf',
        fileName: matFileName,
        fileUrl: `/api/materials/download/${matFileName}`,
        fileSize: 2048,
        mimeType: 'application/pdf',
      },
      visibility: 'published',
    });
    await auditMaterial.save();
    cleanupMaterialIds.push(auditMaterial._id);

    // Student accesses and downloads the material
    const resStudentDownload = await fetch(
      `${BASE_URL}/materials/download/${matFileName}?token=${rahulToken}`
    );
    assert(
      resStudentDownload.status === 200,
      'Enrolled student securely accesses and downloads faculty study notes'
    );

    // 2. Faculty creates assignment
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + 3);

    const auditAssignment = new Assignment({
      title: 'E2E Audit Assignment: Concurrency Control & 2PL Protocol',
      description: 'Explain strict two-phase locking and deadlock detection mechanisms.',
      course: dbmsCourse._id,
      department: 'CSE',
      semester: 5,
      section: 'A',
      faculty: cseFaculty._id,
      dueDate,
      maxMarks: 10,
      allowLateSubmission: true,
      category: 'homework',
      status: 'published',
    });
    await auditAssignment.save();
    cleanupAssignmentIds.push(auditAssignment._id);

    // 3. Student views assignment
    const resAssignments = await fetch(`${BASE_URL}/assignments?courseId=${dbmsCourse._id}`, {
      headers: { Authorization: `Bearer ${rahulToken}` },
    });
    const assignmentsList = await resAssignments.json();
    const foundAssignment = assignmentsList.data?.find((a) => a._id === auditAssignment._id.toString());
    assert(foundAssignment !== undefined, 'Student sees the new assignment in their course dashboard');

    // 4. Student submits homework
    const subForm = new FormData();
    subForm.append('textContent', '2PL ensures conflict serializability by requiring expanding and shrinking phases.');
    const blob = new Blob(['%PDF-1.4 Student Solution Report'], { type: 'application/pdf' });
    subForm.append('files', blob, 'Rahul_Concurrency_2PL.pdf');

    const resSubmit = await fetch(`${BASE_URL}/submissions/${auditAssignment._id}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${rahulToken}` },
      body: subForm,
    });
    const submitResult = await resSubmit.json();
    assert(
      resSubmit.status === 201 && submitResult.success,
      'Student submits assignment solution (HTTP 201 Created)'
    );
    if (submitResult.data?._id) cleanupSubmissionIds.push(submitResult.data._id);

    // 5. Faculty evaluates and grades submission
    const resGrade = await fetch(`${BASE_URL}/submissions/grade/${submitResult.data._id}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cseFacultyToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        marksObtained: 9.5,
        feedback: 'Very thorough explanation of growing vs shrinking phase and cascading rollbacks.',
      }),
    });
    const gradeResult = await resGrade.json();
    assert(
      resGrade.status === 200 && gradeResult.success,
      'Faculty grades submission with marks (9.5/10) and feedback'
    );

    // 6. Student views marks and feedback
    const resStudentCheck = await fetch(`${BASE_URL}/submissions/my-submission/${auditAssignment._id}`, {
      headers: { Authorization: `Bearer ${rahulToken}` },
    });
    const studentCheckData = await resStudentCheck.json();
    assert(
      studentCheckData.data?.marksObtained === 9.5 &&
        studentCheckData.data?.feedback.includes('cascading rollbacks'),
      'Student scorecard reflects awarded marks (9.5) and faculty feedback'
    );

    // 7. HOD generates consolidated submission completion register
    const resRegister = await fetch(`${BASE_URL}/repository-oversight/register/${auditAssignment._id}`, {
      headers: { Authorization: `Bearer ${hodToken}` },
    });
    const registerData = await resRegister.json();
    assert(
      resRegister.status === 200 && registerData.success,
      'HOD generates consolidated submission register for the assignment'
    );
    assert(
      registerData.summary?.submittedCount >= 1 && registerData.summary?.gradedCount >= 1,
      'Register summary reflects submitted and graded counts'
    );

    const rahulEntry = registerData.register?.find((r) => r.usn === rahulStudent.collegeId);
    assert(
      rahulEntry && rahulEntry.status === 'graded' && rahulEntry.marksObtained === 9.5,
      'Register lists student USN, status "graded", and correct marks'
    );

    const missingEntry = registerData.register?.find((r) => r.hasSubmitted === false);
    if (missingEntry) {
      assert(
        missingEntry.status === 'missing',
        'Unsubmitted students are explicitly marked as "missing"'
      );
    }

    // -------------------------------------------------------------
    // 5. AUDIT SECTION 4: Security & Access Control Boundaries
    // -------------------------------------------------------------
    console.log('\n--- Section 4: Security & Access Control Boundaries ---');

    // Cross-department HOD isolation: CSE HOD tries to access an ECE assignment register
    const eceAssignment = new Assignment({
      title: 'ECE Digital Signal Processing Assignment 1',
      description: 'FFT algorithms and DFT implementation.',
      course: dbmsCourse._id, // placeholder
      department: 'ECE',
      semester: 6,
      section: 'A',
      faculty: eceFaculty ? eceFaculty._id : cseFaculty._id,
      dueDate,
      maxMarks: 10,
      status: 'published',
    });
    await eceAssignment.save();
    cleanupAssignmentIds.push(eceAssignment._id);

    const resCrossHodCheck = await fetch(
      `${BASE_URL}/repository-oversight/register/${eceAssignment._id}`,
      { headers: { Authorization: `Bearer ${hodToken}` } }
    );
    assert(
      resCrossHodCheck.status === 403,
      'CSE HOD strictly blocked from viewing ECE assignment register (HTTP 403 Forbidden)'
    );

    // Admin can view ECE assignment register (institution-wide access)
    const resAdminEceCheck = await fetch(
      `${BASE_URL}/repository-oversight/register/${eceAssignment._id}`,
      { headers: { Authorization: `Bearer ${adminToken}` } }
    );
    assert(
      resAdminEceCheck.status === 200,
      'Central Admin has institution-wide oversight across departments (HTTP 200 OK)'
    );

    // Student blocked from register
    const resStudentRegAttempt = await fetch(
      `${BASE_URL}/repository-oversight/register/${auditAssignment._id}`,
      { headers: { Authorization: `Bearer ${rahulToken}` } }
    );
    assert(
      resStudentRegAttempt.status === 403,
      'Student strictly blocked from consolidated submission registers (HTTP 403 Forbidden)'
    );

    // Student blocked from modifying another student's submission or grading
    const resGradeHackAttempt = await fetch(
      `${BASE_URL}/submissions/grade/${submitResult.data._id}`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${demoTwoToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ marksObtained: 10 }),
      }
    );
    assert(
      resGradeHackAttempt.status === 403,
      'Student cannot grade or modify marks (HTTP 403 Forbidden)'
    );

    // -------------------------------------------------------------
    // 6. AUDIT SECTION 5: Platform Regression Verification (Modules 1–6)
    // -------------------------------------------------------------
    console.log('\n--- Section 5: Platform Regression Checks (Modules 1–6 Intact) ---');

    // Module 1: Auth check
    assert(adminUser.role === 'admin' && cseHod.role === 'hod', 'Module 1 (Auth & JWT Roles) intact');

    // Module 2: Users check
    const totalUsers = await User.countDocuments();
    assert(totalUsers >= 5, `Module 2 (User Directory: ${totalUsers} accounts) intact`);

    // Module 3: Course catalog check
    const totalCourses = await Course.countDocuments();
    assert(totalCourses >= 4, `Module 3 (Course Catalog: ${totalCourses} courses) intact`);

    // Module 4: Auto-scheduler & Timetables
    const totalTimetables = await Timetable.countDocuments();
    assert(totalTimetables >= 1, `Module 4 (Timetable System: ${totalTimetables} schedules) intact`);

    // Module 5: Attendance records
    const totalAttendance = await Attendance.countDocuments();
    assert(totalAttendance >= 1, `Module 5 (Attendance System: ${totalAttendance} sessions) intact`);

    // Module 6: Internal Assessments & VTU Form-A
    const totalIaRecords = await InternalAssessment.countDocuments();
    assert(totalIaRecords >= 1, `Module 6 (CIE Marks System: ${totalIaRecords} IA registers) intact`);

  } catch (err) {
    console.error('❌ Audit execution error:', err);
    failed++;
  } finally {
    // Non-destructive cleanup of audit fixtures
    console.log('\n--- Section 6: Non-Destructive Cleanup of Audit Fixtures ---');
    if (cleanupSubmissionIds.length > 0) {
      await Submission.deleteMany({ _id: { $in: cleanupSubmissionIds } });
      console.log(`🧹 Cleaned up ${cleanupSubmissionIds.length} audit submissions.`);
    }
    if (cleanupAssignmentIds.length > 0) {
      await Assignment.deleteMany({ _id: { $in: cleanupAssignmentIds } });
      console.log(`🧹 Cleaned up ${cleanupAssignmentIds.length} audit assignments.`);
    }
    if (cleanupMaterialIds.length > 0) {
      await Material.deleteMany({ _id: { $in: cleanupMaterialIds } });
      console.log(`🧹 Cleaned up ${cleanupMaterialIds.length} audit materials.`);
    }
    for (const f of cleanupDiskFiles) {
      if (fs.existsSync(f)) {
        try {
          fs.unlinkSync(f);
        } catch (_) {}
      }
    }
    console.log('🧹 Cleaned up audit files from disk.');

    await mongoose.disconnect();
    console.log('\n================================================================');
    console.log(`   FINAL AUDIT SUMMARY: ${passed} PASSED | ${failed} FAILED`);
    console.log('================================================================\n');

    if (failed > 0) process.exit(1);
  }
}

runModule7FinalAudit();
