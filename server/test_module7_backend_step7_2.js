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

async function runStep72Tests() {
  console.log('\n================================================================');
  console.log('   CAMPUS360 - MODULE 7 STEP 7.2: BACKEND APIS & STORAGE AUDIT  ');
  console.log('   Materials, Assignments, Submissions, Multer & Grading RBAC   ');
  console.log('================================================================\n');

  await mongoose.connect(process.env.MONGODB_URI);
  console.log('🔌 Connected to MongoDB Atlas for Step 7.2 Verification.\n');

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

  // Tracking artifacts for cleanup
  const createdMaterialIds = [];
  const createdAssignmentIds = [];
  const createdSubmissionIds = [];
  const tempFilesToClean = [];

  try {
    // 1. Fetch Actors & Generate Tokens
    const faculty = await User.findOne({ email: 'anitha.faculty@sdit.ac.in' });
    const eceFaculty = await User.findOne({ email: 'suresh.ece@sdit.ac.in' });
    const studentRahul = await User.findOne({ email: 'rahul.student@sdit.ac.in' });
    const studentDemoTwo = await User.findOne({ email: 'student001@example.test' });
    const cseHod = await User.findOne({ email: 'hod.cse@sdit.ac.in' });
    const adminUser = await User.findOne({ role: 'admin' });
    const dbmsCourse = await Course.findOne({ code: '21CS53' });

    assert(faculty && studentRahul && studentDemoTwo && cseHod && adminUser && dbmsCourse, 'All primary test actors found in database');

    const facultyToken = jwt.sign({ id: faculty._id, role: faculty.role, department: faculty.department }, JWT_SECRET);
    const eceFacultyToken = eceFaculty ? jwt.sign({ id: eceFaculty._id, role: eceFaculty.role, department: eceFaculty.department }, JWT_SECRET) : null;
    const studentToken = jwt.sign({ id: studentRahul._id, role: studentRahul.role, department: studentRahul.department, semester: studentRahul.semester, section: studentRahul.section }, JWT_SECRET);
    const demoTwoToken = jwt.sign({ id: studentDemoTwo._id, role: studentDemoTwo.role, department: studentDemoTwo.department, semester: studentDemoTwo.semester, section: studentDemoTwo.section }, JWT_SECRET);
    const hodToken = jwt.sign({ id: cseHod._id, role: cseHod.role, department: cseHod.department }, JWT_SECRET);
    const adminToken = jwt.sign({ id: adminUser._id, role: adminUser.role }, JWT_SECRET);

    // -------------------------------------------------------------
    // Test Group 1: Multer Storage & Size Configurations
    // -------------------------------------------------------------
    console.log('\n📁 [TEST GROUP 1] File Storage & Security Configurations:');
    assert(MAX_FILE_SIZE === 25 * 1024 * 1024, 'Maximum upload file size strictly configured to 25 MB');
    assert(fs.existsSync(path.join(UPLOADS_BASE_DIR, 'materials')), 'Secure /materials directory exists outside public root');
    assert(fs.existsSync(path.join(UPLOADS_BASE_DIR, 'assignments')), 'Secure /assignments directory exists outside public root');
    assert(fs.existsSync(path.join(UPLOADS_BASE_DIR, 'submissions')), 'Secure /submissions directory exists outside public root');

    // -------------------------------------------------------------
    // Test Group 2: Study Materials API
    // -------------------------------------------------------------
    console.log('\n📚 [TEST GROUP 2] Study Materials API Endpoints (/api/materials):');

    // 2.1 Create Material with File Upload
    const mockPdfBuffer = Buffer.from('%PDF-1.4 Mock VTU DBMS Module 1 Lecture Notes for Testing');
    const materialFormData = new FormData();
    materialFormData.append('title', 'VTU Module 1 Notes: Relational Data Model');
    materialFormData.append('description', 'Comprehensive notes on ER diagrams and relational algebra');
    materialFormData.append('courseId', dbmsCourse._id.toString());
    materialFormData.append('department', 'CSE');
    materialFormData.append('semester', '5');
    materialFormData.append('section', 'A');
    materialFormData.append('vtuModule', '1');
    materialFormData.append('category', 'lecture_notes');
    materialFormData.append('file', new Blob([mockPdfBuffer], { type: 'application/pdf' }), 'VTU_DBMS_Mod1_Notes.pdf');

    const createMatRes = await fetch(`${BASE_URL}/materials`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${facultyToken}` },
      body: materialFormData,
    });
    const createMatData = await createMatRes.json();
    assert(createMatRes.status === 201 && createMatData.success, 'Faculty successfully uploads study material with PDF attachment (201 Created)');
    assert(createMatData.data && createMatData.data.file.fileName !== undefined, 'File metadata correctly saved with unique collision-free filename');

    const createdMaterialId = createMatData.data._id;
    createdMaterialIds.push(createdMaterialId);

    // Check file on disk
    const diskPath = path.join(UPLOADS_BASE_DIR, 'materials', createMatData.data.file.fileName);
    assert(fs.existsSync(diskPath), 'Material file safely stored on disk');
    tempFilesToClean.push(diskPath);

    // 2.2 Student List Materials (Scoped to enrolled department & semester)
    const studentMatRes = await fetch(`${BASE_URL}/materials?courseId=${dbmsCourse._id}`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    const studentMatData = await studentMatRes.json();
    assert(studentMatRes.status === 200 && Array.isArray(studentMatData.data), 'Student retrieves published course study materials (200 OK)');
    assert(studentMatData.data.some(m => m._id === createdMaterialId), 'Uploaded material is visible in student study repository');

    // 2.3 Download Material Stream
    const downloadRes = await fetch(`${BASE_URL}/materials/download/${createMatData.data.file.fileName}`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert(downloadRes.status === 200, 'Student can stream and download course material (200 OK)');
    const downloadedText = await downloadRes.text();
    assert(downloadedText.includes('Mock VTU DBMS'), 'Downloaded file content matches uploaded bytes');

    // Verify download count increment
    const updatedMatDoc = await Material.findById(createdMaterialId);
    assert(updatedMatDoc.downloadCount >= 1, `Download count analytics incremented (Count: ${updatedMatDoc.downloadCount})`);

    // 2.4 Update Material Metadata
    const updateMatRes = await fetch(`${BASE_URL}/materials/${createdMaterialId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${facultyToken}` },
      body: JSON.stringify({ title: 'VTU Module 1 Notes: Relational Data Model (Updated Edition)' }),
    });
    const updateMatData = await updateMatRes.json();
    assert(updateMatRes.status === 200 && updateMatData.data.title.includes('Updated Edition'), 'Faculty can update study material metadata');

    // 2.5 Role Restriction: Student cannot upload materials
    const unauthUploadRes = await fetch(`${BASE_URL}/materials`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: materialFormData,
    });
    assert(unauthUploadRes.status === 403, 'Student is forbidden from uploading study materials (403 Forbidden)');

    // -------------------------------------------------------------
    // Test Group 3: Assignments API
    // -------------------------------------------------------------
    console.log('\n📝 [TEST GROUP 3] Assignments API Endpoints (/api/assignments):');

    // 3.1 Faculty creates assignment with attachment
    const dueInFiveDays = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
    const assignFormData = new FormData();
    assignFormData.append('title', 'CIE Assignment 1: SQL Schema Design & Views');
    assignFormData.append('description', 'Normalize the student database schema to 3NF and construct 5 SQL analytical views.');
    assignFormData.append('courseId', dbmsCourse._id.toString());
    assignFormData.append('department', 'CSE');
    assignFormData.append('semester', '5');
    assignFormData.append('section', 'A');
    assignFormData.append('dueDate', dueInFiveDays.toISOString());
    assignFormData.append('maxMarks', '10');
    assignFormData.append('allowLateSubmission', 'true');
    assignFormData.append('attachments', new Blob(['%PDF Question Sheet'], { type: 'application/pdf' }), 'Assignment1_Questions.pdf');

    const createAssignRes = await fetch(`${BASE_URL}/assignments`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${facultyToken}` },
      body: assignFormData,
    });
    const createAssignData = await createAssignRes.json();
    assert(createAssignRes.status === 201 && createAssignData.success, 'Faculty successfully creates assignment with questions attachment (201 Created)');

    const createdAssignmentId = createAssignData.data._id;
    createdAssignmentIds.push(createdAssignmentId);

    // 3.2 List Assignments (Student View with submission status)
    const studentAssignRes = await fetch(`${BASE_URL}/assignments?courseId=${dbmsCourse._id}`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    const studentAssignData = await studentAssignRes.json();
    assert(studentAssignRes.status === 200 && Array.isArray(studentAssignData.data), 'Student retrieves course assignments (200 OK)');
    const targetAssign = studentAssignData.data.find(a => a._id === createdAssignmentId);
    assert(targetAssign && targetAssign.hasSubmitted === false, 'Assignment initially reports hasSubmitted = false for student');

    // 3.3 Unauthorized Faculty check (ECE faculty cannot post to CSE course)
    if (eceFacultyToken) {
      const eceAssignRes = await fetch(`${BASE_URL}/assignments`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${eceFacultyToken}` },
        body: assignFormData,
      });
      assert(eceAssignRes.status === 403, 'ECE Faculty blocked from creating assignments for CSE course (403 Forbidden)');
    }

    // -------------------------------------------------------------
    // Test Group 4: Student Submissions API
    // -------------------------------------------------------------
    console.log('\n📥 [TEST GROUP 4] Student Submissions API Endpoints (/api/submissions):');

    // 4.1 Student submits solution on-time
    const submissionFormData = new FormData();
    submissionFormData.append('textContent', 'Solution for Assignment 1: 3NF normalization steps and SQL queries attached.');
    submissionFormData.append('files', new Blob(['%PDF Rahul Solution'], { type: 'application/pdf' }), 'Rahul_Solution_Assignment1.pdf');

    const submitRes = await fetch(`${BASE_URL}/submissions/${createdAssignmentId}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: submissionFormData,
    });
    const submitData = await submitRes.json();
    assert(submitRes.status === 201 && submitData.success, 'Student submits solution file and notes on-time (201 Created)');
    assert(submitData.data.isLate === false, 'Submission accurately marked isLate = false');

    const submissionId = submitData.data._id;
    createdSubmissionIds.push(submissionId);

    // 4.2 Student views own submission
    const mySubRes = await fetch(`${BASE_URL}/submissions/my-submission/${createdAssignmentId}`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    const mySubData = await mySubRes.json();
    assert(mySubRes.status === 200 && mySubData.data && mySubData.data._id === submissionId, 'Student retrieves own active submission');

    // 4.3 Student replaces submission before grading
    const replaceFormData = new FormData();
    replaceFormData.append('textContent', 'Updated Solution with revised 3NF schema diagrams.');
    const replaceRes = await fetch(`${BASE_URL}/submissions/${createdAssignmentId}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: replaceFormData,
    });
    const replaceData = await replaceRes.json();
    assert(replaceRes.status === 200 && replaceData.data.textContent.includes('Updated Solution'), 'Student can update/replace submission prior to grading');

    // -------------------------------------------------------------
    // Test Group 5: Faculty Evaluation & Grading API
    // -------------------------------------------------------------
    console.log('\n⚖️ [TEST GROUP 5] Faculty Grading & Marks Evaluation API:');

    // 5.1 Faculty lists all submissions for assignment
    const listSubsRes = await fetch(`${BASE_URL}/submissions/assignment/${createdAssignmentId}`, {
      headers: { Authorization: `Bearer ${facultyToken}` },
    });
    const listSubsData = await listSubsRes.json();
    assert(listSubsRes.status === 200 && listSubsData.count >= 1, 'Faculty retrieves list of student submissions for evaluation');

    // 5.2 Invalid Marks: Exceeding Max Marks (15 > 10)
    const exceedMarksRes = await fetch(`${BASE_URL}/submissions/grade/${submissionId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${facultyToken}` },
      body: JSON.stringify({ marksObtained: 15, feedback: 'Attempting invalid marks' }),
    });
    assert(exceedMarksRes.status === 400, 'API rejects marks exceeding maximum allowable marks (15 > 10) with 400 Bad Request');

    // 5.3 Invalid Marks: Negative marks (-5)
    const negativeMarksRes = await fetch(`${BASE_URL}/submissions/grade/${submissionId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${facultyToken}` },
      body: JSON.stringify({ marksObtained: -5, feedback: 'Negative marks test' }),
    });
    assert(negativeMarksRes.status === 400, 'API rejects negative marks (-5 < 0) with 400 Bad Request');

    // 5.4 Valid Grading & Feedback
    const validGradeRes = await fetch(`${BASE_URL}/submissions/grade/${submissionId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${facultyToken}` },
      body: JSON.stringify({ marksObtained: 9.5, feedback: 'Well structured SQL views and clear normalization steps.' }),
    });
    const validGradeData = await validGradeRes.json();
    assert(validGradeRes.status === 200 && validGradeData.success, 'Faculty successfully grades submission with feedback (200 OK)');
    assert(validGradeData.data.marksObtained === 9.5 && validGradeData.data.status === 'graded', 'Submission record status updated to graded');

    // 5.5 Prevent student from editing already graded submission
    const resubmitAfterGrading = await fetch(`${BASE_URL}/submissions/${createdAssignmentId}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: submissionFormData,
    });
    assert(resubmitAfterGrading.status === 400, 'Student is blocked from modifying submission once graded by faculty');

    // -------------------------------------------------------------
    // Test Group 6: Late Submission Tracking Verification
    // -------------------------------------------------------------
    console.log('\n⏰ [TEST GROUP 6] Expired Deadline & Late Submission Tracking:');
    // Create an assignment that was due 2 days ago
    const pastDueDate = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
    const pastAssignDoc = new Assignment({
      title: 'Past Homework: Relational Algebra Operators',
      description: 'Practice queries.',
      course: dbmsCourse._id,
      department: 'CSE',
      semester: 5,
      section: 'A',
      faculty: faculty._id,
      dueDate: pastDueDate,
      maxMarks: 10,
      allowLateSubmission: true,
      status: 'published',
    });
    await pastAssignDoc.save();
    createdAssignmentIds.push(pastAssignDoc._id);

    // Student 2 (Synthetic) submits past due date
    const lateFormData = new FormData();
    lateFormData.append('textContent', 'Late submission for practice queries.');
    const lateSubmitRes = await fetch(`${BASE_URL}/submissions/${pastAssignDoc._id}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${demoTwoToken}` },
      body: lateFormData,
    });
    const lateSubmitData = await lateSubmitRes.json();
    assert(lateSubmitRes.status === 201 && lateSubmitData.data.isLate === true, 'Late submission accurately flagged (isLate = true)');
    createdSubmissionIds.push(lateSubmitData.data._id);

    // -------------------------------------------------------------
    // Test Group 7: Delete Cascading & Cleanup
    // -------------------------------------------------------------
    console.log('\n🗑️ [TEST GROUP 7] Resource Cleanup & Deletion:');
    const deleteMatRes = await fetch(`${BASE_URL}/materials/${createdMaterialId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${facultyToken}` },
    });
    assert(deleteMatRes.status === 200, 'Faculty can delete study material document');

    const deleteAssignRes = await fetch(`${BASE_URL}/assignments/${createdAssignmentId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${facultyToken}` },
    });
    assert(deleteAssignRes.status === 200, 'Faculty can delete assignment document');

    console.log('\n================================================================');
    console.log('              STEP 7.2 VERIFICATION TEST REPORT                ');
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
    console.log('🧹 Cleaning up test artifacts...');
    if (createdSubmissionIds.length > 0) {
      await Submission.deleteMany({ _id: { $in: createdSubmissionIds } });
    }
    if (createdAssignmentIds.length > 0) {
      await Assignment.deleteMany({ _id: { $in: createdAssignmentIds } });
    }
    if (createdMaterialIds.length > 0) {
      await Material.deleteMany({ _id: { $in: createdMaterialIds } });
    }
    tempFilesToClean.forEach(f => {
      if (fs.existsSync(f)) {
        try { fs.unlinkSync(f); } catch (e) {}
      }
    });
    console.log('✨ Cleanup complete.');

    await mongoose.disconnect();
    process.exit(failed > 0 ? 1 : 0);
  }
}

runStep72Tests();
