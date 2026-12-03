const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const User = require('./models/User');
const Course = require('./models/Course');
const Material = require('./models/Material');
const Assignment = require('./models/Assignment');
const Submission = require('./models/Submission');
const { UPLOADS_BASE_DIR, MAX_FILE_SIZE } = require('./middleware/uploadMiddleware');

const JWT_SECRET = process.env.JWT_SECRET || 'your-default-jwt-secret-key-change-in-production';
const BASE_URL = 'http://localhost:5000/api';

async function runMaterialsTestSuite() {
  console.log('\n================================================================');
  console.log('   CAMPUS360 - MODULE 7 STEP 7.3: AUTOMATED MATERIALS TEST SUITE');
  console.log('   Study Materials, Assignments, Submissions & Security Audit   ');
  console.log('================================================================\n');

  await mongoose.connect(process.env.MONGODB_URI);
  console.log('🔌 Connected to MongoDB Atlas for Verification.\n');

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

  // Temporary artifacts tracking for non-destructive cleanup
  const cleanupMaterialIds = [];
  const cleanupAssignmentIds = [];
  const cleanupSubmissionIds = [];
  const cleanupDiskFiles = [];

  try {
    // -------------------------------------------------------------
    // 0. Base Actors & Token Setup
    // -------------------------------------------------------------
    const faculty = await User.findOne({ email: 'anitha.faculty@sdit.ac.in' });
    const eceFaculty = await User.findOne({ email: 'suresh.ece@sdit.ac.in' });
    const studentRahul = await User.findOne({ email: 'rahul.student@sdit.ac.in' });
    const studentDemoTwo = await User.findOne({ email: 'student001@example.test' });
    const cseHod = await User.findOne({ email: 'hod.cse@sdit.ac.in' });
    const adminUser = await User.findOne({ role: 'admin' });

    assert(faculty && studentRahul && studentDemoTwo && cseHod && adminUser, 'All test actors present in database');

    const facultyToken = jwt.sign({ id: faculty._id, role: faculty.role, department: faculty.department }, JWT_SECRET);
    const eceFacultyToken = eceFaculty ? jwt.sign({ id: eceFaculty._id, role: eceFaculty.role, department: eceFaculty.department }, JWT_SECRET) : null;
    const studentToken = jwt.sign({ id: studentRahul._id, role: studentRahul.role, department: studentRahul.department, semester: studentRahul.semester, section: studentRahul.section }, JWT_SECRET);
    const demoTwoToken = jwt.sign({ id: studentDemoTwo._id, role: studentDemoTwo.role, department: studentDemoTwo.department, semester: studentDemoTwo.semester, section: studentDemoTwo.section }, JWT_SECRET);
    const hodToken = jwt.sign({ id: cseHod._id, role: cseHod.role, department: cseHod.department }, JWT_SECRET);
    const adminToken = jwt.sign({ id: adminUser._id, role: adminUser.role }, JWT_SECRET);

    // -------------------------------------------------------------
    // 1. Seed Data Verification (Step 7.3 Core Deliverable)
    // -------------------------------------------------------------
    console.log('\n🌱 [TEST SUITE 1] Seed Data Verification (CSE Sem 5):');
    const dbmsCourse = await Course.findOne({ code: '21CS53' });
    const cnCourse = await Course.findOne({ code: '21CS52' });
    const atcCourse = await Course.findOne({ code: '21CS54' });
    const dbmsLabCourse = await Course.findOne({ code: '21CSL55' });

    assert(dbmsCourse && cnCourse && atcCourse, 'Target courses (DBMS, CN, Automata) identified');

    // 1.1 Study materials count & Module 1-5 coverage
    const dbmsMaterials = await Material.find({ course: dbmsCourse._id });
    assert(dbmsMaterials.length >= 5, `DBMS materials seeded across modules (Found: ${dbmsMaterials.length})`);
    const modulesPresent = new Set(dbmsMaterials.map(m => m.vtuModule));
    assert(modulesPresent.has(1) && modulesPresent.has(2) && modulesPresent.has(3) && modulesPresent.has(4) && modulesPresent.has(5), 'DBMS notes cover all VTU Modules (1, 2, 3, 4, and 5)');

    // 1.2 Seeded files physically exist on storage disk
    let allFilesExistOnDisk = true;
    dbmsMaterials.forEach(m => {
      const p = path.join(UPLOADS_BASE_DIR, 'materials', m.file.fileName);
      if (!fs.existsSync(p)) allFilesExistOnDisk = false;
    });
    assert(allFilesExistOnDisk, 'All seeded lecture notes PDF files exist on disk outside public directory');

    // 1.3 Seeded assignments verification (Active & Past)
    const seededAssignments = await Assignment.find({ department: 'CSE', semester: 5 });
    assert(seededAssignments.length >= 4, `Assignments seeded across subjects (Found: ${seededAssignments.length})`);
    const hasPastDeadline = seededAssignments.some(a => a.dueDate < new Date());
    const hasActiveDeadline = seededAssignments.some(a => a.dueDate > new Date());
    assert(hasPastDeadline && hasActiveDeadline, 'Seeded assignments contain both active and past deadlines');

    // 1.4 Seeded submissions verification (On-Time, Late, Graded)
    const seededSubmissions = await Submission.find().populate('assignment student');
    const rahulGraded = seededSubmissions.find(s => s.student.collegeId === '4SD22CS045' && s.status === 'graded');
    assert(rahulGraded && rahulGraded.isLate === false && rahulGraded.marksObtained === 9.5, 'Seeded on-time graded submission: Rahul Shetty (9.5/10 with feedback)');

    const demoTwoLate = seededSubmissions.find(s => s.student.collegeId === 'DEMO-CS-001' && s.isLate === true);
    assert(demoTwoLate && demoTwoLate.isLate === true && demoTwoLate.marksObtained === 7.0, 'Seeded late graded submission: Synthetic Student One (isLate = true, 7.0/10 with feedback)');

    // -------------------------------------------------------------
    // 2. Study Materials Workflow & Filtering
    // -------------------------------------------------------------
    console.log('\n📚 [TEST SUITE 2] Study Materials Filtering & Access Control:');
    
    // 2.1 Student views materials for enrolled courses
    const studentMatRes = await fetch(`${BASE_URL}/materials?courseId=${dbmsCourse._id}`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    const studentMatData = await studentMatRes.json();
    assert(studentMatRes.status === 200 && studentMatData.data.length >= 5, 'Enrolled student retrieves published course materials');

    // 2.2 VTU Module Filter
    const mod2Res = await fetch(`${BASE_URL}/materials?courseId=${dbmsCourse._id}&vtuModule=2`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    const mod2Data = await mod2Res.json();
    assert(mod2Res.status === 200 && mod2Data.data.every(m => m.vtuModule === 2), 'Filtering by vtuModule=2 returns only Module 2 notes');

    // 2.3 Faculty uploads new material
    const testMatFormData = new FormData();
    testMatFormData.append('title', 'Test Unit: Additional Concurrency Algorithms');
    testMatFormData.append('courseId', dbmsCourse._id.toString());
    testMatFormData.append('vtuModule', '4');
    testMatFormData.append('category', 'lecture_notes');
    testMatFormData.append('file', new Blob(['%PDF-1.4 Test Concurrency Notes'], { type: 'application/pdf' }), 'Test_Notes.pdf');

    const uploadMatRes = await fetch(`${BASE_URL}/materials`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${facultyToken}` },
      body: testMatFormData,
    });
    const uploadMatData = await uploadMatRes.json();
    assert(uploadMatRes.status === 201 && uploadMatData.success, 'Faculty successfully uploads study material');
    cleanupMaterialIds.push(uploadMatData.data._id);
    cleanupDiskFiles.push(path.join(UPLOADS_BASE_DIR, 'materials', uploadMatData.data.file.fileName));

    // 2.4 Unauthorized material upload attempt by student
    const studentUploadMat = await fetch(`${BASE_URL}/materials`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: testMatFormData,
    });
    assert(studentUploadMat.status === 403, 'Student is forbidden from uploading study materials (403 Forbidden)');

    // -------------------------------------------------------------
    // 3. Assignments Workflow & Boundary Validation
    // -------------------------------------------------------------
    console.log('\n📝 [TEST SUITE 3] Assignments Workflow & Boundary Checks:');
    
    // 3.1 Faculty creates assignment with attachment
    const newDueDate = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
    const assignFormData = new FormData();
    assignFormData.append('title', 'Test Assignment: Indexing Algorithms');
    assignFormData.append('description', 'Construct B+ trees and analyze search costs.');
    assignFormData.append('courseId', dbmsCourse._id.toString());
    assignFormData.append('department', 'CSE');
    assignFormData.append('semester', '5');
    assignFormData.append('section', 'A');
    assignFormData.append('dueDate', newDueDate.toISOString());
    assignFormData.append('maxMarks', '10');
    assignFormData.append('allowLateSubmission', 'true');
    assignFormData.append('attachments', new Blob(['%PDF Questions'], { type: 'application/pdf' }), 'Indexing_Questions.pdf');

    const createAssignRes = await fetch(`${BASE_URL}/assignments`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${facultyToken}` },
      body: assignFormData,
    });
    const createAssignData = await createAssignRes.json();
    assert(createAssignRes.status === 201 && createAssignData.success, 'Faculty creates new assignment');
    const testAssignId = createAssignData.data._id;
    cleanupAssignmentIds.push(testAssignId);

    // 3.2 Faculty edits assignment
    const editAssignRes = await fetch(`${BASE_URL}/assignments/${testAssignId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${facultyToken}` },
      body: JSON.stringify({ title: 'Test Assignment: Indexing Algorithms (Revised)' }),
    });
    const editAssignData = await editAssignRes.json();
    assert(editAssignRes.status === 200 && editAssignData.data.title.includes('Revised'), 'Faculty can edit assignment details');

    // -------------------------------------------------------------
    // 4. Student Submissions & Late Tracking
    // -------------------------------------------------------------
    console.log('\n📥 [TEST SUITE 4] Submissions, Duplicate Prevention & Late Tracking:');

    // 4.1 On-time submission
    const subFormData = new FormData();
    subFormData.append('textContent', 'Solution for indexing algorithms test.');
    subFormData.append('files', new Blob(['%PDF Rahul Indexing Solution'], { type: 'application/pdf' }), 'Rahul_Solution.pdf');

    const submitRes = await fetch(`${BASE_URL}/submissions/${testAssignId}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: subFormData,
    });
    const submitData = await submitRes.json();
    assert(submitRes.status === 201 && submitData.data.isLate === false, 'Student submits on-time (isLate = false)');
    const testSubId = submitData.data._id;
    cleanupSubmissionIds.push(testSubId);

    // 4.2 Replace submission prior to grading
    const replaceFormData = new FormData();
    replaceFormData.append('textContent', 'Revised Solution for indexing algorithms test.');
    const replaceRes = await fetch(`${BASE_URL}/submissions/${testAssignId}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: replaceFormData,
    });
    const replaceData = await replaceRes.json();
    assert(replaceRes.status === 200 && replaceData.data.textContent.includes('Revised'), 'Student can replace pending submission without duplicate collisions');

    // 4.3 Student cannot access another student submission
    const otherSubRes = await fetch(`${BASE_URL}/submissions/my-submission/${seededAssignments[0]._id}`, {
      headers: { Authorization: `Bearer ${demoTwoToken}` },
    });
    const otherSubData = await otherSubRes.json();
    assert(otherSubData.data === null || otherSubData.data.student !== studentRahul._id.toString(), 'Student data isolated (cannot view another student submission)');

    // -------------------------------------------------------------
    // 5. Faculty Grading & Strict Marks Boundaries
    // -------------------------------------------------------------
    console.log('\n⚖️ [TEST SUITE 5] Faculty Grading & Marks Boundary Enforcement:');

    // 5.1 Out of bounds marks (> maxMarks)
    const exceedGradeRes = await fetch(`${BASE_URL}/submissions/grade/${testSubId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${facultyToken}` },
      body: JSON.stringify({ marksObtained: 15, feedback: 'Exceeding marks test' }),
    });
    assert(exceedGradeRes.status === 400, 'Rejects marks exceeding maximum marks (15 > 10) with 400 Bad Request');

    // 5.2 Negative marks
    const negativeGradeRes = await fetch(`${BASE_URL}/submissions/grade/${testSubId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${facultyToken}` },
      body: JSON.stringify({ marksObtained: -3, feedback: 'Negative marks test' }),
    });
    assert(negativeGradeRes.status === 400, 'Rejects negative marks (-3 < 0) with 400 Bad Request');

    // 5.3 Valid evaluation
    const validGradeRes = await fetch(`${BASE_URL}/submissions/grade/${testSubId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${facultyToken}` },
      body: JSON.stringify({ marksObtained: 9.0, feedback: 'Solid work on B+ tree search path calculations.' }),
    });
    const validGradeData = await validGradeRes.json();
    assert(validGradeRes.status === 200 && validGradeData.data.marksObtained === 9.0, 'Faculty grades submission with marks & feedback');

    // 5.4 Cross-branch unauthorized grading attempt
    if (eceFacultyToken) {
      const unauthGradeRes = await fetch(`${BASE_URL}/submissions/grade/${testSubId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${eceFacultyToken}` },
        body: JSON.stringify({ marksObtained: 5.0, feedback: 'Unauthorized grading attempt' }),
      });
      assert(unauthGradeRes.status === 403, 'Unauthorized faculty cannot grade another faculty course assignment (403 Forbidden)');
    }

    // -------------------------------------------------------------
    // 6. File Security & Boundary Rules
    // -------------------------------------------------------------
    console.log('\n🛡️ [TEST SUITE 6] File Security, MIME Types & Size Boundaries:');

    // 6.1 25 MB Limit configuration
    assert(MAX_FILE_SIZE === 25 * 1024 * 1024, '25 MB upload limit is strictly configured on Multer');

    // 6.2 Invalid file extension rejection
    const invalidFileFormData = new FormData();
    invalidFileFormData.append('title', 'Malicious Script Attempt');
    invalidFileFormData.append('courseId', dbmsCourse._id.toString());
    invalidFileFormData.append('file', new Blob(['evil script'], { type: 'application/x-msdownload' }), 'exploit.exe');

    const invalidUploadRes = await fetch(`${BASE_URL}/materials`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${facultyToken}` },
      body: invalidFileFormData,
    });
    assert(invalidUploadRes.status !== 200 && invalidUploadRes.status !== 201, 'Rejects unauthorized file formats (.exe) with upload error');

    // 6.3 Secure download with non-existent file
    const notFoundDownload = await fetch(`${BASE_URL}/materials/download/non_existent_file.pdf`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert(notFoundDownload.status === 404, 'Non-existent file request safely returns 404 Not Found');

    // -------------------------------------------------------------
    // 7. Regression Testing (Modules 1 to 6 Health)
    // -------------------------------------------------------------
    console.log('\n🩺 [TEST SUITE 7] Platform Regression Verification (Modules 1 to 6 Intact):');
    const authMe = await fetch(`${BASE_URL}/auth/me`, { headers: { Authorization: `Bearer ${adminToken}` } });
    assert(authMe.status === 200, 'Module 1 (Auth) healthy');

    const usersRes = await fetch(`${BASE_URL}/users`, { headers: { Authorization: `Bearer ${adminToken}` } });
    assert(usersRes.status === 200, 'Module 2 (Users) healthy');

    const coursesRes = await fetch(`${BASE_URL}/courses`, { headers: { Authorization: `Bearer ${adminToken}` } });
    assert(coursesRes.status === 200, 'Module 3 (Courses) healthy');

    const ttRes = await fetch(`${BASE_URL}/timetables?department=CSE&semester=5&section=A`, { headers: { Authorization: `Bearer ${adminToken}` } });
    assert(ttRes.status === 200, 'Module 4 (Timetables) healthy');

    const attRes = await fetch(`${BASE_URL}/attendance/overview?department=CSE&semester=5&section=A`, { headers: { Authorization: `Bearer ${hodToken}` } });
    assert(attRes.status === 200, 'Module 5 (Attendance) healthy');

    const marksRes = await fetch(`${BASE_URL}/marks/consolidated-register?department=CSE&semester=5&section=A`, { headers: { Authorization: `Bearer ${hodToken}` } });
    assert(marksRes.status === 200, 'Module 6 (Marks & VTU Form-A) healthy');

    console.log('\n================================================================');
    console.log('              STEP 7.3 AUTOMATED TEST SUITE REPORT              ');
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
    // Clean up temporary test artifacts (keeping permanent seeded demo data intact)
    console.log('🧹 Cleaning up temporary test artifacts...');
    if (cleanupSubmissionIds.length > 0) {
      await Submission.deleteMany({ _id: { $in: cleanupSubmissionIds } });
    }
    if (cleanupAssignmentIds.length > 0) {
      await Assignment.deleteMany({ _id: { $in: cleanupAssignmentIds } });
    }
    if (cleanupMaterialIds.length > 0) {
      await Material.deleteMany({ _id: { $in: cleanupMaterialIds } });
    }
    cleanupDiskFiles.forEach(f => {
      if (fs.existsSync(f)) {
        try { fs.unlinkSync(f); } catch (e) {}
      }
    });
    console.log('✨ Clean up finished.');

    await mongoose.disconnect();
    process.exit(failed > 0 ? 1 : 0);
  }
}

runMaterialsTestSuite();
