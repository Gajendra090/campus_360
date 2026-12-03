/**
 * Step 9.5 Automated Test Suite:
 * Frontend Interface for Campus Events & Student Activity Hub
 * Shree Devi Institute of Technology (SDIT), Mangalore
 */

const assert = require('assert');
const path = require('path');
const fs = require('fs');
const mongoose = require('mongoose');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const Event = require('./models/Event');
const User = require('./models/User');
const Course = require('./models/Course');
const Timetable = require('./models/Timetable');
const AttendanceSession = require('./models/Attendance');
const InternalAssessment = require('./models/InternalAssessment');
const Notice = require('./models/Notice');

const API_BASE = 'http://localhost:5000/api';
const resolveTestCredential = (envKey, label) => {
  const val = process.env[envKey];
  if (!val || !String(val).trim()) {
    throw new Error(`Missing required test-only env variable "${envKey}" (${label}).`);
  }
  return val;
};

async function runStep95Tests() {
  console.log('\n================================================================');
  console.log('   CAMPUS360 - STEP 9.5: FRONTEND INTEGRATION & EVENT TEST SUITE');
  console.log('   Event Operations, Student Hub, Digital Passes & Check-In     ');
  console.log('================================================================\n');

  let passed = 0;
  let failed = 0;

  function test(desc, fn) {
    try {
      fn();
      console.log(`  ✅ [PASS] ${desc}`);
      passed++;
    } catch (err) {
      console.error(`  ❌ [FAIL] ${desc}: ${err.message}`);
      failed++;
    }
  }

  // 1. Verify component files exist on disk
  test('EventTicketModal component exists', () => {
    assert(fs.existsSync(path.join(__dirname, '..', 'client', 'src', 'components', 'EventTicketModal.jsx')));
  });

  test('EventManagement component exists', () => {
    assert(fs.existsSync(path.join(__dirname, '..', 'client', 'src', 'components', 'EventManagement.jsx')));
  });

  test('StudentEventHub component exists', () => {
    assert(fs.existsSync(path.join(__dirname, '..', 'client', 'src', 'components', 'StudentEventHub.jsx')));
  });

  // 2. Authenticate test personas
  console.log('\n--- Section 1: Persona Authentication ---');
  let adminToken, facultyToken, studentToken;

  const testFixturePass = resolveTestCredential('TEST_FIXTURE_PASSWORD', 'isolated test persona login');

  const adminRes = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@sdit.ac.in', password: testFixturePass }),
  });
  const adminData = await adminRes.json();
  adminToken = adminData.data?.token;
  test('Admin authentication succeeds', () => {
    assert(adminRes.status === 200 && adminToken);
  });

  const facultyRes = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'anitha.faculty@sdit.ac.in', password: testFixturePass }),
  });
  const facultyData = await facultyRes.json();
  facultyToken = facultyData.data?.token;
  test('Faculty authentication succeeds', () => {
    assert(facultyRes.status === 200 && facultyToken);
  });

  const studentRes = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: process.env.TEST_STUDENT2_EMAIL || 'student001@example.test', password: testFixturePass }),
  });
  const studentData = await studentRes.json();
  studentToken = studentData.data?.token;
  test('Student authentication succeeds', () => {
    assert(studentRes.status === 200 && studentToken);
  });

  // 3. Admin & Faculty Event Management Lifecycle
  console.log('\n--- Section 2: Admin & Faculty Event Operations ---');
  let testEventId;

  const now = new Date();
  const start = new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000);
  const end = new Date(start.getTime() + 4 * 60 * 60 * 1000);
  const deadline = new Date(start.getTime() - 2 * 60 * 60 * 1000);

  const createRes = await fetch(`${API_BASE}/events`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${facultyToken}`,
    },
    body: JSON.stringify({
      title: 'Step 9.5 AI Prompt Engineering & LLM Bootcamp',
      description: 'Hands-on advanced workshop on retrieval augmented generation and agent workflows.',
      category: 'workshop',
      eventType: 'individual',
      venue: 'CSE Computing Lab 4, SDIT Main Campus',
      startDate: start.toISOString(),
      endDate: end.toISOString(),
      registrationDeadline: deadline.toISOString(),
      maxCapacity: 50,
      targetDepartments: ['CSE', 'ISE', 'AIML'],
      status: 'published',
      isFeatured: true,
    }),
  });
  const createData = await createRes.json();
  test('Faculty creates published event via API', () => {
    assert(createRes.status === 201 && createData.success);
    testEventId = createData.data._id;
  });

  // Update Event
  const updateRes = await fetch(`${API_BASE}/events/${testEventId}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${facultyToken}`,
    },
    body: JSON.stringify({
      venue: 'Advanced AI Research Lab (Room 302), SDIT',
      maxCapacity: 60,
    }),
  });
  const updateData = await updateRes.json();
  test('Faculty updates event details', () => {
    assert(updateRes.status === 200 && updateData.data.maxCapacity === 60);
  });

  // 4. Student Hub Browsing, Registration & Ticket Generation
  console.log('\n--- Section 3: Student Hub & QR Ticket Workflows ---');

  // Student lists published events
  const listRes = await fetch(`${API_BASE}/events?category=workshop`, {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  const listData = await listRes.json();
  test('Student retrieves filtered published workshops', () => {
    assert(listRes.status === 200 && Array.isArray(listData.data));
    const found = listData.data.find((e) => e._id.toString() === testEventId.toString());
    assert(found && found.isRegistered === false);
  });

  // Student registers
  let issuedTicketCode;
  const regRes = await fetch(`${API_BASE}/events/${testEventId}/register`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${studentToken}`,
    },
    body: JSON.stringify({}),
  });
  const regData = await regRes.json();
  test('Student registers successfully and generates digital ticket pass', () => {
    assert(regRes.status === 200 && regData.success);
    assert(regData.data.ticketCode.startsWith('SDIT-EVT-'));
    issuedTicketCode = regData.data.ticketCode;
  });

  // Duplicate registration barrier
  const dupRes = await fetch(`${API_BASE}/events/${testEventId}/register`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${studentToken}`,
    },
  });
  test('Duplicate registration prevented with HTTP 400', () => {
    assert(dupRes.status === 400);
  });

  // Student inspects their registrations list
  const myPassesRes = await fetch(`${API_BASE}/events/my-registrations`, {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  const myPassesData = await myPassesRes.json();
  test('Student retrieves My Event Passes roster', () => {
    assert(myPassesRes.status === 200 && Array.isArray(myPassesData.data));
    const pass = myPassesData.data.find((p) => p.ticketCode === issuedTicketCode);
    assert(pass && pass.status === 'registered');
  });

  // 5. Coordinator Check-In Terminal & Attendance Verification
  console.log('\n--- Section 4: Coordinator Check-In Terminal & Roster ---');

  // Roster before check-in
  const rosterRes = await fetch(`${API_BASE}/events/${testEventId}/participants`, {
    headers: { Authorization: `Bearer ${facultyToken}` },
  });
  const rosterData = await rosterRes.json();
  test('Coordinator retrieves participant roster', () => {
    assert(rosterRes.status === 200 && rosterData.data.length === 1);
    assert(rosterData.data[0].ticketCode === issuedTicketCode);
  });

  // Invalid ticket code attempt
  const invalidRes = await fetch(`${API_BASE}/events/${testEventId}/attendance`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${facultyToken}`,
    },
    body: JSON.stringify({ ticketCode: 'SDIT-EVT-NON-EXISTENT-CODE' }),
  });
  test('Invalid ticket code rejected with HTTP 404', () => {
    assert(invalidRes.status === 404);
  });

  // Valid ticket code check-in
  const checkInRes = await fetch(`${API_BASE}/events/${testEventId}/attendance`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${facultyToken}`,
    },
    body: JSON.stringify({ ticketCode: issuedTicketCode }),
  });
  const checkInData = await checkInRes.json();
  test('Terminal verifies QR ticket and marks physical attendance', () => {
    assert(checkInRes.status === 200 && checkInData.data.status === 'attended');
    assert(checkInData.data.attendedAt !== undefined);
  });

  // Verification stats check
  const statsRes = await fetch(`${API_BASE}/events/${testEventId}/stats`, {
    headers: { Authorization: `Bearer ${facultyToken}` },
  });
  const statsData = await statsRes.json();
  test('Event stats reflect 100% check-in rate', () => {
    assert(statsRes.status === 200);
    assert(statsData.data.totalRegistered === 1);
    assert(statsData.data.attendedCount === 1);
    assert(statsData.data.attendancePercentage === 100);
  });

  // 6. Security Boundaries
  console.log('\n--- Section 5: Security & Role Boundaries ---');

  // Student trying to view participant roster
  const studentRosterRes = await fetch(`${API_BASE}/events/${testEventId}/participants`, {
    headers: { Authorization: `Bearer ${studentToken}` },
  });
  test('Student blocked from viewing participant roster (HTTP 403)', () => {
    assert(studentRosterRes.status === 403);
  });

  // Student trying to mark attendance
  const studentCheckInRes = await fetch(`${API_BASE}/events/${testEventId}/attendance`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${studentToken}`,
    },
    body: JSON.stringify({ ticketCode: issuedTicketCode }),
  });
  test('Student blocked from marking check-in attendance (HTTP 403)', () => {
    assert(studentCheckInRes.status === 403);
  });

  // 7. Cleanup ephemeral test event
  if (testEventId) {
    await fetch(`${API_BASE}/events/${testEventId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
  }

  // 8. Modules 1-8 Regression Check
  console.log('\n--- Section 6: Regression Verification (Modules 1-8) ---');
  const [usersCount, coursesCount, timetablesCount, attendanceCount, marksCount, noticesCount] = await Promise.all([
    User.countDocuments(),
    Course.countDocuments(),
    Timetable.countDocuments(),
    AttendanceSession.countDocuments(),
    InternalAssessment.countDocuments(),
    Notice.countDocuments(),
  ]);

  test('Module 1 & 2: User directory intact', () => assert(usersCount >= 6));
  test('Module 3: Course catalog intact', () => assert(coursesCount >= 8));
  test('Module 4: Timetables intact', () => assert(timetablesCount >= 3));
  test('Module 5: Attendance records intact', () => assert(attendanceCount >= 100));
  test('Module 6: Marks records intact', () => assert(marksCount >= 5));
  test('Module 8: Notice Board circulars intact', () => assert(noticesCount >= 8));

  console.log(`\n================================================================`);
  console.log(` RESULTS: ${passed} PASSED | ${failed} FAILED`);
  console.log(`================================================================\n`);

  process.exit(failed > 0 ? 1 : 0);
}

// Connect to Atlas and run
mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => runStep95Tests())
  .catch((err) => {
    console.error('Database connection failed:', err);
    process.exit(1);
  });
