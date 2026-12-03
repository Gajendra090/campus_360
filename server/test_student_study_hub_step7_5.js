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
const { UPLOADS_BASE_DIR } = require('./middleware/uploadMiddleware');

const JWT_SECRET = process.env.JWT_SECRET || 'your-default-jwt-secret-key-change-in-production';
const BASE_URL = 'http://localhost:5000/api';

async function runStudentStudyHubSuite() {
  console.log('\n================================================================');
  console.log('   CAMPUS360 - STEP 7.5: STUDENT STUDY HUB & ASSIGNMENTS TEST   ');
  console.log('   Verification of Notes, Assignments, Submissions & Security   ');
  console.log('================================================================\n');

  await mongoose.connect(process.env.MONGODB_URI);
  console.log('🔌 Connected to MongoDB Atlas.\n');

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
    // 1. Identify Test Actors & Courses
    // -------------------------------------------------------------
    const rahul = await User.findOne({ email: 'rahul.student@sdit.ac.in' });
    const demoTwo = await User.findOne({ email: 'student001@example.test' });
    const faculty = await User.findOne({ email: 'anitha.faculty@sdit.ac.in' });

    assert(rahul && demoTwo && faculty, 'Test users Student 1, Student 2 and Faculty exist');

    const rahulToken = jwt.sign(
      { id: rahul._id, role: rahul.role, department: rahul.department, semester: rahul.semester, section: rahul.section },
      JWT_SECRET
    );
    const demoTwoToken = jwt.sign(
      { id: demoTwo._id, role: demoTwo.role, department: demoTwo.department, semester: demoTwo.semester, section: demoTwo.section },
      JWT_SECRET
    );
    const facultyToken = jwt.sign(
      { id: faculty._id, role: faculty.role, department: faculty.department },
      JWT_SECRET
    );

    const dbmsCourse = await Course.findOne({ code: '21CS51' });
    assert(dbmsCourse, 'DBMS Course 21CS51 exists in course catalog');

    // -------------------------------------------------------------
    // 2. Student Views Study Materials Hub & Filters
    // -------------------------------------------------------------
    console.log('\n--- Section 1: Study Materials Hub & Module 1-5 Navigation ---');

    // Fetch all materials visible to Rahul
    const resMaterials = await fetch(`${BASE_URL}/materials`, {
      headers: { Authorization: `Bearer ${rahulToken}` },
    });
    const materialsData = await resMaterials.json();
    assert(resMaterials.status === 200 && materialsData.success, 'Rahul can fetch accessible study materials');
    assert(Array.isArray(materialsData.data) && materialsData.data.length > 0, `Returned ${materialsData.data?.length} study materials`);

    // Filter by Subject (DBMS)
    const resDbmsMaterials = await fetch(`${BASE_URL}/materials?courseId=${dbmsCourse._id}`, {
      headers: { Authorization: `Bearer ${rahulToken}` },
    });
    const dbmsData = await resDbmsMaterials.json();
    const allDbms = dbmsData.data.every((m) => m.course?._id === dbmsCourse._id.toString() || m.course === dbmsCourse._id.toString());
    assert(resDbmsMaterials.status === 200 && allDbms, 'Filter materials by Course (DBMS) returns only DBMS notes');

    // Filter by VTU Module (e.g., Module 2)
    const resMod2 = await fetch(`${BASE_URL}/materials?vtuModule=2`, {
      headers: { Authorization: `Bearer ${rahulToken}` },
    });
    const mod2Data = await resMod2.json();
    const allMod2 = mod2Data.data.every((m) => m.vtuModule === 2);
    assert(resMod2.status === 200 && allMod2, 'Filter materials by VTU Module 2 returns only Module 2 notes');

    // Inactive material isolation
    const hiddenMat = new Material({
      title: 'Hidden Draft Notes',
      description: 'Internal draft not for students',
      course: dbmsCourse._id,
      uploadedBy: faculty._id,
      department: 'CSE',
      semester: 5,
      section: 'A',
      vtuModule: 1,
      category: 'lecture_notes',
      file: {
        originalName: 'draft.pdf',
        fileName: 'test-draft.pdf',
        fileUrl: '/uploads/materials/test-draft.pdf',
        fileSize: 1024,
        mimeType: 'application/pdf',
      },
      visibility: 'hidden',
    });
    await hiddenMat.save();
    cleanupMaterialIds.push(hiddenMat._id);

    const resCheckHidden = await fetch(`${BASE_URL}/materials?courseId=${dbmsCourse._id}`, {
      headers: { Authorization: `Bearer ${rahulToken}` },
    });
    const checkHiddenData = await resCheckHidden.json();
    const foundHidden = checkHiddenData.data.some((m) => m._id === hiddenMat._id.toString());
    assert(!foundHidden, 'Inactive/private materials are hidden from student queries');

    // Secure file download & download counter
    const activeSampleMat = materialsData.data[0];
    const initialDownloads = activeSampleMat.downloadCount || 0;
    const resDownload = await fetch(`${BASE_URL}/materials/download/${activeSampleMat.file.fileName}`, {
      headers: { Authorization: `Bearer ${rahulToken}` },
    });
    assert(resDownload.status === 200, `Student can securely download study material (${resDownload.status})`);

    const updatedSampleMat = await Material.findById(activeSampleMat._id);
    assert(updatedSampleMat.downloadCount === initialDownloads + 1, 'Download counter increments upon student download');

    // -------------------------------------------------------------
    // 3. Student Assignment Dashboard
    // -------------------------------------------------------------
    console.log('\n--- Section 2: Student Assignment Dashboard & Deadlines ---');

    const resAssignments = await fetch(`${BASE_URL}/assignments`, {
      headers: { Authorization: `Bearer ${rahulToken}` },
    });
    const assignmentsData = await resAssignments.json();
    assert(resAssignments.status === 200 && assignmentsData.success, 'Student can list assignments for enrolled courses');
    assert(Array.isArray(assignmentsData.data), 'Assignments list is returned as an array');

    // -------------------------------------------------------------
    // 4. Student Assignment Submission Workflow
    // -------------------------------------------------------------
    console.log('\n--- Section 3: Assignment Submission & Replacement Policy ---');

    // Create a fresh test assignment for DBMS with due date in future
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 2);

    const testAssignment = new Assignment({
      title: 'Step 7.5 Verification Assignment: Normalization 3NF/BCNF',
      description: 'Submit detailed decomposition steps with functional dependencies.',
      course: dbmsCourse._id,
      department: 'CSE',
      semester: 5,
      section: 'A',
      faculty: faculty._id,
      dueDate: tomorrow,
      maxMarks: 20,
      allowLateSubmission: true,
      category: 'homework',
      status: 'published',
    });
    await testAssignment.save();
    cleanupAssignmentIds.push(testAssignment._id);

    // Rahul submits homework using multipart form data
    const formData = new FormData();
    formData.append('textContent', 'Here is my solution for 3NF and BCNF normalization with FDs.');
    const blob = new Blob(['%PDF-1.4 Rahul PDF Content'], { type: 'application/pdf' });
    formData.append('files', blob, 'Rahul_3NF_Solution.pdf');

    const resSubmit = await fetch(`${BASE_URL}/submissions/${testAssignment._id}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${rahulToken}` },
      body: formData,
    });
    const submitData = await resSubmit.json();
    assert(resSubmit.status === 201 && submitData.success, 'Rahul submits assignment successfully (HTTP 201)');
    assert(submitData.data?.status === 'submitted', 'Submission status is correctly marked as "submitted"');
    assert(submitData.data?.isLate === false, 'On-time submission has isLate = false');
    if (submitData.data?._id) cleanupSubmissionIds.push(submitData.data._id);

    // Verify submission in database
    const dbSub = await Submission.findOne({ assignment: testAssignment._id, student: rahul._id });
    assert(dbSub && dbSub.textContent.includes('3NF and BCNF'), 'Submission record saved with student written text');

    // Rahul updates/resubmits solution before grading (resubmission policy)
    const formDataUpdate = new FormData();
    formDataUpdate.append('textContent', 'Revised answer with lossless join and dependency preservation proofs.');
    const resUpdateSub = await fetch(`${BASE_URL}/submissions/${testAssignment._id}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${rahulToken}` },
      body: formDataUpdate,
    });
    const updateSubData = await resUpdateSub.json();
    assert(resUpdateSub.status === 200 && updateSubData.success, 'Student can replace/resubmit before grading');
    assert(updateSubData.data?.textContent.includes('Revised answer'), 'Submission text was updated to revised version');

    // Verify compound unique index: Ensure there is still exactly 1 submission document for Rahul
    const countSubs = await Submission.countDocuments({ assignment: testAssignment._id, student: rahul._id });
    assert(countSubs === 1, 'Compound unique index prevented duplicate submission records');

    // -------------------------------------------------------------
    // 5. Late Submission Handling
    // -------------------------------------------------------------
    console.log('\n--- Section 4: Late Submission Auto-Detection ---');

    const pastDate = new Date();
    pastDate.setDate(pastDate.getDate() - 3); // 3 days ago

    const lateAssignment = new Assignment({
      title: 'Past Due Assignment: ER Modeling',
      description: 'Submit ER model diagrams.',
      course: dbmsCourse._id,
      department: 'CSE',
      semester: 5,
      section: 'A',
      faculty: faculty._id,
      dueDate: pastDate,
      maxMarks: 15,
      allowLateSubmission: true,
      category: 'homework',
      status: 'published',
    });
    await lateAssignment.save();
    cleanupAssignmentIds.push(lateAssignment._id);

    const lateForm = new FormData();
    lateForm.append('textContent', 'Late submission for ER diagram homework.');

    const resLateSub = await fetch(`${BASE_URL}/submissions/${lateAssignment._id}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${rahulToken}` },
      body: lateForm,
    });
    const lateSubData = await resLateSub.json();
    assert(resLateSub.status === 201 && lateSubData.success, 'Student can submit late homework when allowed');
    assert(lateSubData.data?.isLate === true, 'Late submission auto-flags isLate = true');
    assert(lateSubData.data?.status === 'submitted', 'Late submission status marked as "submitted"');
    if (lateSubData.data?._id) cleanupSubmissionIds.push(lateSubData.data._id);

    // -------------------------------------------------------------
    // 6. Faculty Grading & Student Feedback Viewing
    // -------------------------------------------------------------
    console.log('\n--- Section 5: Faculty Evaluation & Student Feedback View ---');

    const resGrade = await fetch(`${BASE_URL}/submissions/grade/${dbSub._id}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${facultyToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        marksObtained: 19,
        feedback: 'Excellent normalization steps and clear Boyce-Codd decomposition.',
      }),
    });
    const gradeData = await resGrade.json();
    assert(resGrade.status === 200 && gradeData.success, 'Faculty successfully grades submission with marks & feedback');
    assert(gradeData.data?.marksObtained === 19 && gradeData.data?.status === 'graded', 'Marks set to 19 and status graded');

    // Rahul views his graded submission
    const resMySub = await fetch(`${BASE_URL}/submissions/my-submission/${testAssignment._id}`, {
      headers: { Authorization: `Bearer ${rahulToken}` },
    });
    const mySubData = await resMySub.json();
    assert(resMySub.status === 200 && mySubData.success, 'Rahul can view his graded submission');
    assert(mySubData.data?.marksObtained === 19, 'Rahul sees his correct marks (19/20)');
    assert(mySubData.data?.feedback.includes('Boyce-Codd'), 'Rahul views qualitative faculty remarks');
    assert(mySubData.data?.gradedBy?.name === faculty.name, 'Grader faculty name is visible to student');

    // Rahul attempts to resubmit after grading (Should be REJECTED)
    const formPostGraded = new FormData();
    formPostGraded.append('textContent', 'Attempting resubmission after grading.');
    const resResubmitGraded = await fetch(`${BASE_URL}/submissions/${testAssignment._id}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${rahulToken}` },
      body: formPostGraded,
    });
    assert(resResubmitGraded.status === 400, 'Student cannot resubmit after assignment has been graded (HTTP 400)');

    // -------------------------------------------------------------
    // 7. Student Data Isolation & Privacy
    // -------------------------------------------------------------
    console.log('\n--- Section 6: Student Isolation & Security ---');

    // Student 2 queries submission for the test assignment (should be null because Student 2 hasn't submitted)
    const resDemoTwoCheck = await fetch(`${BASE_URL}/submissions/my-submission/${testAssignment._id}`, {
      headers: { Authorization: `Bearer ${demoTwoToken}` },
    });
    const demoTwoCheckData = await resDemoTwoCheck.json();
    assert(resDemoTwoCheck.status === 200 && demoTwoCheckData.data === null, 'Student 2 receives null submission (Student 1 work is isolated)');

    // Student 2 tries to access grade endpoint (Student forbidden from grading)
    const resDemoTwoGradeAttempt = await fetch(`${BASE_URL}/submissions/grade/${dbSub._id}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${demoTwoToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ marksObtained: 20 }),
    });
    assert(resDemoTwoGradeAttempt.status === 403, 'Student cannot grade or modify marks (HTTP 403 Forbidden)');

  } catch (err) {
    console.error('❌ Test execution error:', err);
    failed++;
  } finally {
    // Non-destructive cleanup of test artifacts
    console.log('\n--- Section 7: Safe Cleanup of Test Fixtures ---');
    if (cleanupSubmissionIds.length > 0) {
      await Submission.deleteMany({ _id: { $in: cleanupSubmissionIds } });
      console.log(`🧹 Cleaned up ${cleanupSubmissionIds.length} test submissions.`);
    }
    if (cleanupAssignmentIds.length > 0) {
      await Assignment.deleteMany({ _id: { $in: cleanupAssignmentIds } });
      console.log(`🧹 Cleaned up ${cleanupAssignmentIds.length} test assignments.`);
    }
    if (cleanupMaterialIds.length > 0) {
      await Material.deleteMany({ _id: { $in: cleanupMaterialIds } });
      console.log(`🧹 Cleaned up ${cleanupMaterialIds.length} test materials.`);
    }
    for (const f of cleanupDiskFiles) {
      if (fs.existsSync(f)) {
        try {
          fs.unlinkSync(f);
        } catch (_) {}
      }
    }
    console.log('🧹 Cleaned up temporary test files from disk.');

    await mongoose.disconnect();
    console.log('\n================================================================');
    console.log(`   TEST SUMMARY: ${passed} PASSED | ${failed} FAILED`);
    console.log('================================================================\n');

    if (failed > 0) process.exit(1);
  }
}

runStudentStudyHubSuite();
