const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
require('dotenv').config({ path: __dirname + '/.env' });
const User = require('./models/User');

async function testStudentProfile() {
  console.log('--- Testing Step 1.1: Consolidated Student Profile API ---');
  await mongoose.connect(process.env.MONGODB_URI);

  // 1. Find a test student
  const student = await User.findOne({ role: 'student' });
  if (!student) {
    console.error('❌ No test student found in database');
    process.exit(1);
  }
  console.log(`✅ Found student: ${student.name} (${student.collegeId})`);

  // 2. Generate auth token
  const token = jwt.sign({ id: student._id }, process.env.JWT_SECRET, { expiresIn: '1h' });

  // 3. Test GET /api/users/student-360-profile via fetch
  const getRes = await fetch('http://localhost:5000/api/users/student-360-profile', {
    headers: { Authorization: `Bearer ${token}` }
  });
  const getData = await getRes.json();
  console.log('GET 360 Profile Status:', getRes.status, getData.success);

  if (!getData.success) {
    console.error('❌ GET failed:', getData);
    process.exit(1);
  }

  console.log('Student Personal Name:', getData.data.personal.name);
  console.log('Student Academic Attendance %:', getData.data.academicMetrics.attendancePercentage);
  console.log('Student Total Courses:', getData.data.academicMetrics.totalCourses);

  // 4. Test PUT /api/users/student-360-profile
  const updatePayload = {
    phone: '+91 9845099887',
    bloodGroup: 'B+',
    address: {
      street: 'Kodialbail 2nd Cross',
      city: 'Mangalore',
      state: 'Karnataka',
      pincode: '575003'
    },
    parentDetails: {
      fatherName: 'Venkatesh Rao',
      motherName: 'Sunitha Rao',
      guardianPhone: '+91 9448011223'
    }
  };

  const putRes = await fetch('http://localhost:5000/api/users/student-360-profile', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify(updatePayload)
  });
  const putData = await putRes.json();
  console.log('PUT Profile Update Status:', putRes.status, putData.success);

  if (!putData.success) {
    console.error('❌ PUT failed:', putData);
    process.exit(1);
  }

  // 5. Verify the updated details
  const verifyRes = await fetch('http://localhost:5000/api/users/student-360-profile', {
    headers: { Authorization: `Bearer ${token}` }
  });
  const verifyData = await verifyRes.json();
  console.log('Updated Phone:', verifyData.data.personal.phone);
  console.log('Updated Blood Group:', verifyData.data.personal.bloodGroup);
  console.log('Updated Father Name:', verifyData.data.personal.parentDetails.fatherName);

  if (
    verifyData.data.personal.phone === '+91 9845099887' &&
    verifyData.data.personal.bloodGroup === 'B+' &&
    verifyData.data.personal.parentDetails.fatherName === 'Venkatesh Rao'
  ) {
    console.log('🎉 STEP 1.1 VERIFICATION COMPLETE: Consolidated 360° Profile API & DB working perfectly!');
  } else {
    console.error('❌ Verification check failed');
    process.exit(1);
  }

  await mongoose.disconnect();
  process.exit(0);
}

testStudentProfile().catch((err) => {
  console.error('Fatal Test Error:', err);
  process.exit(1);
});
