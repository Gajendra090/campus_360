const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
require('dotenv').config({ path: __dirname + '/.env' });
const User = require('./models/User');
const Course = require('./models/Course');
const Backlog = require('./models/Backlog');

async function testBacklogSuite() {
  console.log('--- Testing Step 1.2: Academic Backlog Management Suite ---');
  await mongoose.connect(process.env.MONGODB_URI);

  // 1. Fetch test student, admin, and a course
  const student = await User.findOne({ role: 'student' });
  const admin = await User.findOne({ role: 'admin' });
  const course = await Course.findOne({ department: student.department });

  if (!student || !admin || !course) {
    console.error('❌ Missing prerequisite data in DB');
    process.exit(1);
  }
  console.log(`✅ Loaded Student: ${student.name}, Admin: ${admin.name}, Course: ${course.code}`);

  // Clean any previous test backlog for this pair
  await Backlog.deleteMany({ student: student._id, course: course._id });

  const adminToken = jwt.sign({ id: admin._id }, process.env.JWT_SECRET, { expiresIn: '1h' });
  const studentToken = jwt.sign({ id: student._id }, process.env.JWT_SECRET, { expiresIn: '1h' });

  // 2. Test POST /api/backlogs (Admin registers a backlog)
  const createRes = await fetch('http://localhost:5000/api/backlogs', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      studentId: student._id,
      courseId: course._id,
      semesterFailed: 3,
      academicYear: '2024-2025',
      initialMarks: 22,
      remarks: 'Failed regular VTU semester end examination',
    }),
  });
  const createData = await createRes.json();
  console.log('1. Create Backlog:', createRes.status, createData.success, createData.message);
  if (!createData.success) process.exit(1);

  const backlogId = createData.data._id;

  // 3. Test duplicate prevention
  const dupRes = await fetch('http://localhost:5000/api/backlogs', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      studentId: student._id,
      courseId: course._id,
      semesterFailed: 3,
    }),
  });
  console.log('2. Duplicate Backlog Blocked (Expected 400):', dupRes.status);
  if (dupRes.status !== 400) process.exit(1);

  // 4. Test POST /api/backlogs/:id/attempt (Log supplementary attempt)
  const attRes = await fetch(`http://localhost:5000/api/backlogs/${backlogId}/attempt`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      examMonthYear: 'Supple-July-2025',
      externalMarksSecured: 32,
      status: 'failed',
      grade: 'F',
      remarks: 'Attempt 2: Arrear not cleared',
    }),
  });
  const attData = await attRes.json();
  console.log('3. Record Supplementary Attempt:', attRes.status, attData.success, 'Attempts:', attData.data.attemptsCount);
  if (!attData.success || attData.data.attemptsCount !== 2) process.exit(1);

  // 5. Test GET /api/backlogs/my-backlogs (Student queries their backlogs)
  const getRes = await fetch('http://localhost:5000/api/backlogs/my-backlogs', {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  const getData = await getRes.json();
  console.log('4. Student Query Active Backlogs:', getRes.status, 'Active Count:', getData.data.summary.activeCount);
  if (getData.data.summary.activeCount !== 1) process.exit(1);

  // 6. Test PATCH /api/backlogs/:id/clear (Mark backlog as cleared)
  const clearRes = await fetch(`http://localhost:5000/api/backlogs/${backlogId}/clear`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${adminToken}`,
    },
    body: JSON.stringify({
      clearedInSemester: 5,
      finalMarks: 48,
      grade: 'E',
      remarks: 'Cleared in Makeup/Supplementary Exam',
    }),
  });
  const clearData = await clearRes.json();
  console.log('5. Clear Backlog Status:', clearRes.status, clearData.success);
  if (!clearData.success) process.exit(1);

  // 7. Test Student Query again (Verify active = 0, cleared = 1)
  const verifyRes = await fetch('http://localhost:5000/api/backlogs/my-backlogs', {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  const verifyData = await verifyRes.json();
  console.log(
    '6. Verification After Clearance - Active:',
    verifyData.data.summary.activeCount,
    'Cleared:',
    verifyData.data.summary.clearedCount
  );

  if (verifyData.data.summary.activeCount === 0 && verifyData.data.summary.clearedCount === 1) {
    console.log('🎉 STEP 1.2 VERIFICATION COMPLETE: Academic Backlog Tracking is 100% functional!');
  } else {
    console.error('❌ Clearance verification failed');
    process.exit(1);
  }

  await mongoose.disconnect();
  process.exit(0);
}

testBacklogSuite().catch((err) => {
  console.error('Fatal Test Error:', err);
  process.exit(1);
});
