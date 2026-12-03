const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
require('dotenv').config({ path: __dirname + '/.env' });
const User = require('./models/User');
const Course = require('./models/Course');
const ExamRegistration = require('./models/ExamRegistration');

async function testExamSuite() {
  console.log('--- Testing Step 1.3: Examination Management & Results Suite ---');
  await mongoose.connect(process.env.MONGODB_URI);

  const student = await User.findOne({ role: 'student' });
  const course = await Course.findOne({ department: student.department });

  if (!student || !course) {
    console.error('❌ Missing prerequisite data');
    process.exit(1);
  }

  const token = jwt.sign({ id: student._id }, process.env.JWT_SECRET, { expiresIn: '1h' });

  // 1. Test Exam Timetable
  const ttRes = await fetch('http://localhost:5000/api/exams/timetable', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const ttData = await ttRes.json();
  console.log('1. GET Timetable:', ttRes.status, ttData.success, 'Slots count:', ttData.data?.slots?.length);
  if (!ttData.success || !ttData.data?.slots?.length) process.exit(1);

  // 2. Test Hall Ticket Generation
  const htRes = await fetch('http://localhost:5000/api/exams/hall-ticket', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const htData = await htRes.json();
  console.log(
    '2. GET Hall Ticket:',
    htRes.status,
    htData.success,
    'HT Number:',
    htData.data?.hallTicket?.hallTicketNumber,
    'Subjects:',
    htData.data?.hallTicket?.subjects?.length
  );
  if (!htData.success || !htData.data?.hallTicket?.hallTicketNumber) process.exit(1);

  // 3. Test Semester Results (SGPA & CGPA)
  const resRes = await fetch('http://localhost:5000/api/exams/my-results', {
    headers: { Authorization: `Bearer ${token}` },
  });
  const resData = await resRes.json();
  console.log(
    '3. GET Semester Results:',
    resRes.status,
    resData.success,
    'Results count:',
    resData.data?.length,
    'Latest SGPA:',
    resData.data?.[0]?.sgpa
  );
  if (!resData.success || !resData.data?.length) process.exit(1);

  // 4. Test Revaluation Application
  const revalRes = await fetch('http://localhost:5000/api/exams/revaluation', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      courseId: course._id,
      remarks: 'Expected 45+ marks, request answer script scrutiny',
    }),
  });
  const revalData = await revalRes.json();
  console.log('4. POST Apply Revaluation:', revalRes.status, revalData.success, revalData.message);
  if (!revalData.success) process.exit(1);

  console.log('🎉 STEP 1.3 VERIFICATION COMPLETE: Examination Management is 100% functional!');
  await mongoose.disconnect();
  process.exit(0);
}

testExamSuite().catch((err) => {
  console.error('Fatal Test Error:', err);
  process.exit(1);
});
