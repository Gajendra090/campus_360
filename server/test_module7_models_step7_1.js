const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const User = require('./models/User');
const Course = require('./models/Course');
const Material = require('./models/Material');
const Assignment = require('./models/Assignment');
const Submission = require('./models/Submission');

async function verifyStep71Models() {
  console.log('\n================================================================');
  console.log('   CAMPUS360 - MODULE 7 STEP 7.1: DATABASE MODELS VERIFICATION ');
  console.log('   Material.js, Assignment.js & Submission.js Integrity Audit   ');
  console.log('================================================================\n');

  await mongoose.connect(process.env.MONGODB_URI);
  console.log('🔌 Connected to MongoDB Atlas for Model Verification.\n');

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

  // Temporary test IDs to clean up at the end
  const testMaterialIds = [];
  const testAssignmentIds = [];
  const testSubmissionIds = [];

  try {
    // 1. Fetch Existing Relationships (Faculty, Student, Course)
    const faculty = await User.findOne({ role: 'faculty', department: 'CSE' });
    const student = await User.findOne({ role: 'student', department: 'CSE' });
    const course = await Course.findOne({ department: 'CSE', semester: 5 });

    assert(faculty && student && course, 'Found existing Faculty, Student, and Course in database');

    // -------------------------------------------------------------
    // Test Group 1: Material Model Verification
    // -------------------------------------------------------------
    console.log('\n📚 [TEST GROUP 1] Material.js Model & Schema Validation:');
    
    // 1.1 Valid Material
    const validMaterial = new Material({
      title: 'VTU Module 1 Notes: Relational Data Model & ER Diagrams',
      description: 'Comprehensive notes covering ER diagrams, weak entities, and relational constraints.',
      course: course._id,
      department: 'CSE',
      semester: 5,
      section: 'A',
      academicYear: '2026-2027',
      uploadedBy: faculty._id,
      vtuModule: 1,
      category: 'lecture_notes',
      file: {
        fileName: 'DBMS_Module1_Notes.pdf',
        originalName: 'DBMS Module 1 Complete.pdf',
        fileUrl: '/uploads/materials/DBMS_Module1_Notes.pdf',
        fileSize: 2048500,
        mimeType: 'application/pdf',
      },
      visibility: 'published',
    });

    await validMaterial.save();
    testMaterialIds.push(validMaterial._id);
    assert(validMaterial._id !== undefined, 'Successfully saved valid study material document');

    // 1.2 Material Populated Query
    const fetchedMaterial = await Material.findById(validMaterial._id)
      .populate('course', 'code name')
      .populate('uploadedBy', 'name email');
    assert(fetchedMaterial.course.code !== undefined, `Course populated: ${fetchedMaterial.course.code}`);
    assert(fetchedMaterial.uploadedBy.name !== undefined, `Faculty populated: ${fetchedMaterial.uploadedBy.name}`);

    // 1.3 Missing Required Field (File and Title)
    let materialValidationFailed = false;
    try {
      const invalidMaterial = new Material({
        description: 'Missing title and file',
        course: course._id,
      });
      await invalidMaterial.save();
    } catch (err) {
      materialValidationFailed = true;
    }
    assert(materialValidationFailed, 'Material model strictly enforces required fields (Title, Course, File, Uploader)');

    // -------------------------------------------------------------
    // Test Group 2: Assignment Model Verification
    // -------------------------------------------------------------
    console.log('\n📝 [TEST GROUP 2] Assignment.js Model & Schema Validation:');

    // 2.1 Valid Assignment (Due in 7 days)
    const futureDue = new Date();
    futureDue.setDate(futureDue.getDate() + 7);

    const validAssignment = new Assignment({
      title: 'CIE Assignment 1: SQL Schema Design & Normalization',
      description: 'Design a 3NF schema for an e-commerce platform and write 5 complex SQL queries.',
      course: course._id,
      department: 'CSE',
      semester: 5,
      section: 'A',
      academicYear: '2026-2027',
      faculty: faculty._id,
      dueDate: futureDue,
      maxMarks: 10,
      allowLateSubmission: true,
      category: 'cie_assignment_1',
      attachments: [
        {
          fileName: 'Assignment1_Questions.pdf',
          originalName: 'Assignment1_Questions.pdf',
          fileUrl: '/uploads/assignments/Assignment1_Questions.pdf',
          fileSize: 102400,
        },
      ],
      status: 'published',
    });

    await validAssignment.save();
    testAssignmentIds.push(validAssignment._id);
    assert(validAssignment._id !== undefined, 'Successfully saved valid assignment document');
    assert(validAssignment.isPastDue === false, 'Virtual property isPastDue correctly reports false for future deadline');

    // 2.2 Past-due Assignment
    const pastDue = new Date();
    pastDue.setDate(pastDue.getDate() - 2);

    const pastAssignment = new Assignment({
      title: 'Practice Homework: ER Diagram Modeling (Closed)',
      description: 'Draw an ER diagram for University Examination System.',
      course: course._id,
      department: 'CSE',
      semester: 5,
      section: 'A',
      faculty: faculty._id,
      dueDate: pastDue,
      maxMarks: 10,
      status: 'published',
    });

    await pastAssignment.save();
    testAssignmentIds.push(pastAssignment._id);
    assert(pastAssignment.isPastDue === true, 'Virtual property isPastDue correctly reports true for past deadline');

    // -------------------------------------------------------------
    // Test Group 3: Submission Model & Business Logic
    // -------------------------------------------------------------
    console.log('\n📥 [TEST GROUP 3] Submission.js Model, Late Detection & Marks Bounds:');

    // 3.1 On-time Submission
    const onTimeSubmission = new Submission({
      assignment: validAssignment._id,
      student: student._id,
      textContent: 'Here is my solution for Assignment 1 including relational algebra mappings.',
      files: [
        {
          fileName: 'Rahul_DBMS_Assignment1.pdf',
          originalName: 'DBMS_Solution_Rahul.pdf',
          fileUrl: '/uploads/submissions/Rahul_DBMS_Assignment1.pdf',
          fileSize: 512000,
        },
      ],
      submittedAt: new Date(), // Now (before futureDue)
    });

    await onTimeSubmission.save();
    testSubmissionIds.push(onTimeSubmission._id);
    assert(onTimeSubmission.isLate === false, 'Pre-save middleware accurately flagged on-time submission (isLate = false)');

    // 3.2 Late Submission Detection
    // Create another student or different assignment
    const lateSubmission = new Submission({
      assignment: pastAssignment._id,
      student: student._id,
      textContent: 'Submitted 2 days late due to medical leave.',
      submittedAt: new Date(), // After pastDue
    });

    await lateSubmission.save();
    testSubmissionIds.push(lateSubmission._id);
    assert(lateSubmission.isLate === true, 'Pre-save middleware accurately flagged late submission (isLate = true)');

    // 3.3 Grading & Marks Validation (Valid marks)
    onTimeSubmission.marksObtained = 9.5;
    onTimeSubmission.feedback = 'Excellent schema design. Well normalized.';
    onTimeSubmission.gradedBy = faculty._id;
    onTimeSubmission.gradedAt = new Date();
    onTimeSubmission.status = 'graded';
    await onTimeSubmission.save();
    assert(onTimeSubmission.marksObtained === 9.5 && onTimeSubmission.status === 'graded', 'Faculty can grade submission with valid marks (9.5 / 10)');

    // 3.4 Invalid Marks: Exceeding Max Marks (15 > 10)
    let exceedMarksBlocked = false;
    try {
      onTimeSubmission.marksObtained = 15; // Exceeds maxMarks = 10
      await onTimeSubmission.save();
    } catch (err) {
      exceedMarksBlocked = true;
    }
    assert(exceedMarksBlocked, 'Pre-save middleware rejects marks exceeding assignment maximum (15 > 10)');

    // 3.5 Invalid Marks: Negative marks (-2)
    let negativeMarksBlocked = false;
    try {
      onTimeSubmission.marksObtained = -2;
      await onTimeSubmission.save();
    } catch (err) {
      negativeMarksBlocked = true;
    }
    assert(negativeMarksBlocked, 'Schema validation rejects negative marks (-2 < 0)');

    // 3.6 Compound Unique Index: Prevent duplicate submission from same student for same assignment
    let duplicateSubmissionBlocked = false;
    try {
      const duplicateSubmission = new Submission({
        assignment: validAssignment._id,
        student: student._id, // Same assignment & student
        textContent: 'Attempting duplicate submission',
      });
      await duplicateSubmission.save();
      testSubmissionIds.push(duplicateSubmission._id);
    } catch (err) {
      if (err.code === 11000 || err.message.includes('duplicate')) {
        duplicateSubmissionBlocked = true;
      }
    }
    assert(duplicateSubmissionBlocked, 'Compound unique index enforces only 1 active submission per student per assignment');

    // 3.7 Relationship Population
    const populatedSubmission = await Submission.findById(onTimeSubmission._id)
      .populate('assignment', 'title maxMarks dueDate')
      .populate('student', 'name collegeId')
      .populate('gradedBy', 'name');

    assert(populatedSubmission.student.name !== undefined, `Student populated: ${populatedSubmission.student.name}`);
    assert(populatedSubmission.assignment.title !== undefined, `Assignment populated: ${populatedSubmission.assignment.title}`);
    assert(populatedSubmission.gradedBy.name !== undefined, `Grading Faculty populated: ${populatedSubmission.gradedBy.name}`);

    console.log('\n================================================================');
    console.log('              STEP 7.1 VERIFICATION TEST REPORT                ');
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
    // Clean up temporary test documents
    console.log('🧹 Cleaning up test artifacts from database...');
    if (testSubmissionIds.length > 0) {
      await Submission.deleteMany({ _id: { $in: testSubmissionIds } });
    }
    if (testAssignmentIds.length > 0) {
      await Assignment.deleteMany({ _id: { $in: testAssignmentIds } });
    }
    if (testMaterialIds.length > 0) {
      await Material.deleteMany({ _id: { $in: testMaterialIds } });
    }
    console.log('✨ Database clean. Test records safely removed.');

    await mongoose.disconnect();
    process.exit(failed > 0 ? 1 : 0);
  }
}

verifyStep71Models();
