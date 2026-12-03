const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const User = require('./models/User');
const Course = require('./models/Course');
const InternalAssessment = require('./models/InternalAssessment');

const JWT_SECRET = process.env.JWT_SECRET || 'your-default-jwt-secret-key-change-in-production';
const BASE_URL = 'http://localhost:5000/api';

async function runStep67Tests() {
  console.log('\n================================================================');
  console.log('   CAMPUS360 - MODULE 6 STEP 6.7: CONSOLIDATED VTU IA REGISTER   ');
  console.log('   VTU Form-A Roster, Exam Clearance & Attendance Verification  ');
  console.log('================================================================\n');

  await mongoose.connect(process.env.MONGODB_URI);
  console.log('🔌 Connected to MongoDB Atlas for Step 6.7 Verification.');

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

  try {
    // 1. Fetch Users & Generate Auth Tokens
    const hodCse = await User.findOne({ email: 'hod.cse@sdit.ac.in' });
    const facultyAnitha = await User.findOne({ email: 'anitha.faculty@sdit.ac.in' });
    const studentRahul = await User.findOne({ email: 'rahul.student@sdit.ac.in' });
    const studentDemoTwo = await User.findOne({ email: 'student001@example.test' });
    const adminUser = await User.findOne({ role: 'admin' });

    assert(hodCse && facultyAnitha && studentRahul && studentDemoTwo && adminUser, 'All test actors found in database');

    const hodToken = jwt.sign({ id: hodCse._id, role: hodCse.role, department: hodCse.department }, JWT_SECRET);
    const facultyToken = jwt.sign({ id: facultyAnitha._id, role: facultyAnitha.role, department: facultyAnitha.department }, JWT_SECRET);
    const studentToken = jwt.sign({ id: studentRahul._id, role: studentRahul.role, department: studentRahul.department }, JWT_SECRET);
    const adminToken = jwt.sign({ id: adminUser._id, role: adminUser.role }, JWT_SECRET);

    console.log('\n🏛️ [TEST SUITE 1] Consolidated Register API (/api/marks/consolidated-register):');
    const registerRes = await fetch(`${BASE_URL}/marks/consolidated-register?department=CSE&semester=5&section=A&academicYear=2026-2027`, {
      headers: { Authorization: `Bearer ${hodToken}` }
    });
    const regData = await registerRes.json();
    assert(registerRes.status === 200 && regData.success === true, 'HOD successfully fetches consolidated marks register (200 OK)');
    assert(regData.metadata && regData.metadata.institution.includes('Shree Devi Institute of Technology'), 'Metadata includes SDIT Mangalore institution header');
    assert(regData.metadata.affiliation.includes('Visvesvaraya Technological University'), 'Affiliation states VTU Belagavi');
    assert(regData.metadata.vtuRegulations.minAttendancePercentage === 75, 'VTU Regulation 75% attendance rule configured');
    assert(regData.metadata.vtuRegulations.minCiePassingMarks === 20, 'VTU Regulation 20/50 passing CIE configured');

    console.log('\n👥 [TEST SUITE 2] Student CIE & Exam Clearance Verification:');
    assert(Array.isArray(regData.students) && regData.students.length > 0, 'Register returns student entries list');

    // Find Rahul in register
    const rahulEntry = regData.students.find(s => s.student.collegeId === '4SD22CS045');
    assert(rahulEntry !== undefined, 'Found Rahul Shetty (4SD22CS045) in consolidated register');
    assert(Array.isArray(rahulEntry.subjects) && rahulEntry.subjects.length > 0, 'Rahul has subject-wise marks breakdown');
    assert(rahulEntry.overallAttendance && rahulEntry.overallAttendance.percentage >= 75, 'Rahul satisfies aggregate mandatory attendance criteria (>= 75%)');
    assert(rahulEntry.overallEligibility === 'Eligible' || rahulEntry.overallEligibility === 'Pending Verification' || rahulEntry.overallEligibility === 'Condonation Required', `Rahul exam eligibility computed: ${rahulEntry.overallEligibility}`);

    // Find Synthetic Student 2 in register
    const demoTwoEntry = regData.students.find(s => s.student.collegeId === 'DEMO-CS-001');
    if (demoTwoEntry) {
      assert(true, 'Found synthetic student (DEMO-CS-001) in consolidated register');
      assert(demoTwoEntry.overallAttendance.percentage < 75, `Student attendance shortage identified: ${demoTwoEntry.overallAttendance.percentage}% (< 75%)`);
      assert(demoTwoEntry.overallEligibility === 'Not Eligible' || demoTwoEntry.overallEligibility === 'Condonation Required', `Shortage status reflected in exam clearance: ${demoTwoEntry.overallEligibility}`);
      assert(Array.isArray(demoTwoEntry.issues) && demoTwoEntry.issues.length > 0, 'Clear explanatory reason provided for shortage / ineligibility');
    }

    console.log('\n📄 [TEST SUITE 3] Subject-Specific VTU Form-A Register:');
    // Fetch a course in CSE Sem 5
    const dbmsCourse = await Course.findOne({ code: '21CS53' });
    assert(dbmsCourse !== null, 'Found 21CS53 (DBMS) for VTU Form-A test');

    const formARes = await fetch(`${BASE_URL}/marks/consolidated-register?department=CSE&semester=5&section=A&academicYear=2026-2027&courseId=${dbmsCourse._id}`, {
      headers: { Authorization: `Bearer ${facultyToken}` }
    });
    const formAData = await formARes.json();
    assert(formARes.status === 200 && formAData.success === true, 'Faculty can fetch VTU Form-A for assigned course');
    assert(formAData.singleCourse && formAData.singleCourse.code === '21CS53', 'Single course Form-A metadata loaded for 21CS53');
    assert(formAData.singleCourse.faculty !== undefined, 'Faculty in charge name loaded for Form-A');
    assert(formAData.metadata.reportTitle.includes('FORM-A'), 'Report title reflects official VTU Form-A format');

    console.log('\n🔒 [TEST SUITE 4] Security & Role-Based Permissions:');
    // 1. Student should be blocked
    const studentRes = await fetch(`${BASE_URL}/marks/consolidated-register?department=CSE&semester=5&section=A`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    assert(studentRes.status === 403, 'Student is denied access to consolidated register (403 Forbidden)');

    // 2. Admin should have college-wide access
    const adminRes = await fetch(`${BASE_URL}/marks/consolidated-register?department=CSE&semester=5&section=A`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert(adminRes.status === 200, 'Admin has access across departments (200 OK)');

    // 3. HOD cross-department isolation
    const hodCrossDeptRes = await fetch(`${BASE_URL}/marks/consolidated-register?department=ECE&semester=5&section=A`, {
      headers: { Authorization: `Bearer ${hodToken}` }
    });
    assert(hodCrossDeptRes.status === 403, 'CSE HOD cannot access ECE marks register (403 Forbidden)');

    console.log('\n================================================================');
    console.log('              STEP 6.7 VERIFICATION TEST REPORT                ');
    console.log('================================================================');
    console.log(`  Total Tests Run : ${passed + failed}`);
    console.log(`  Passed Tests    : ${passed} ✅`);
    console.log(`  Failed Tests    : ${failed} ${failed > 0 ? '❌' : ''}`);
    console.log(`  Success Rate    : ${((passed / (passed + failed)) * 100).toFixed(1)}%`);
    console.log('================================================================\n');

  } catch (err) {
    console.error('Test execution error:', err);
    failed++;
  } finally {
    await mongoose.disconnect();
    process.exit(failed > 0 ? 1 : 0);
  }
}

runStep67Tests();
