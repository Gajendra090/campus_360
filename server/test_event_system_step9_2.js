/**
 * test_event_system_step9_2.js
 * Automated Test Suite for Step 9.2: Campus Events & Registrations
 * Shree Devi Institute of Technology (SDIT), Mangalore
 */

const mongoose = require('mongoose');
const path = require('path');
const dotenv = require('dotenv');
const jwt = require('jsonwebtoken');

dotenv.config({ path: path.join(__dirname, '.env') });

const User = require('./models/User');
const Event = require('./models/Event');
const Notification = require('./models/Notification');

const API_BASE = 'http://localhost:5000/api';
const JWT_SECRET = process.env.JWT_SECRET || 'your-default-jwt-secret-key-change-in-production';

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✅ [PASS] ${message}`);
    passed++;
  } else {
    console.error(`  ❌ [FAIL] ${message}`);
    failed++;
  }
}

async function runStep92EventVerification() {
  console.log('\n================================================================');
  console.log('   CAMPUS360 - STEP 9.2: CAMPUS EVENT SYSTEM TEST SUITE         ');
  console.log('   CRUD, Registrations, Capacity, Attendance & Security Guards  ');
  console.log('================================================================\n');

  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('🔌 Connected to MongoDB Atlas.\n');

    // 1. Fetch test users
    const adminUser = await User.findOne({ email: 'admin@sdit.ac.in' });
    const facultyUser = await User.findOne({ email: 'anitha.faculty@sdit.ac.in' });
    const studentUser = await User.findOne({ email: 'rahul.student@sdit.ac.in' });
    const secondStudent = await User.findOne({ email: 'student001@example.test' });

    assert(adminUser && facultyUser && studentUser && secondStudent, 'All standard SDIT actors verified');

    // Generate JWT tokens
    const adminToken = jwt.sign({ id: adminUser._id, role: adminUser.role, email: adminUser.email }, JWT_SECRET, { expiresIn: '1h' });
    const facultyToken = jwt.sign({ id: facultyUser._id, role: facultyUser.role, email: facultyUser.email }, JWT_SECRET, { expiresIn: '1h' });
    const studentToken = jwt.sign({ id: studentUser._id, role: studentUser.role, email: studentUser.email }, JWT_SECRET, { expiresIn: '1h' });
    const secondStudentToken = jwt.sign({ id: secondStudent._id, role: secondStudent.role, email: secondStudent.email }, JWT_SECRET, { expiresIn: '1h' });

    const cleanupEventIds = [];
    const cleanupNotificationIds = [];

    // =========================================================================
    // Section 1: Event CRUD Operations
    // =========================================================================
    console.log('\n--- Section 1: Event CRUD Endpoints ---');

    const now = new Date();
    const eventStart = new Date(now.getTime() + 10 * 24 * 60 * 60 * 1000); // 10 days later
    const eventEnd = new Date(eventStart.getTime() + 6 * 60 * 60 * 1000); // 6 hours
    const regDeadline = new Date(eventStart.getTime() - 2 * 24 * 60 * 60 * 1000); // 2 days before

    // 1. Faculty creates a new event
    const createRes = await fetch(`${API_BASE}/events`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${facultyToken}`
      },
      body: JSON.stringify({
        title: 'SDIT Cloud & AI Innovation Summit 2026',
        description: 'Full-day technical symposium featuring hands-on labs on Generative AI and Cloud Microservices.',
        category: 'technical',
        eventType: 'individual',
        venue: 'SDIT Seminar Hall 1 & Central Computing Lab',
        startDate: eventStart,
        endDate: eventEnd,
        registrationDeadline: regDeadline,
        maxCapacity: 60,
        targetDepartments: ['CSE', 'ISE', 'AIML'],
        targetSemesters: [5, 6, 7, 8],
        organizingDepartment: 'CSE',
        status: 'published',
        isFeatured: true
      })
    });
    const createData = await createRes.json();
    assert(createRes.status === 201 && createData.success === true, 'Faculty successfully creates event (POST /api/events)');
    const eventId = createData.data._id;
    cleanupEventIds.push(eventId);

    // 2. Fetch events list as student (audience-scoped)
    const listRes = await fetch(`${API_BASE}/events?category=technical`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    const listData = await listRes.json();
    assert(listRes.status === 200 && Array.isArray(listData.data), 'Student retrieves published events list (GET /api/events)');
    const foundInList = listData.data.some(e => e._id.toString() === eventId.toString());
    assert(foundInList, 'Newly created event is present in student targeted feed');

    // 3. Get single event details
    const getRes = await fetch(`${API_BASE}/events/${eventId}`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    const getData = await getRes.json();
    assert(getRes.status === 200 && getData.success === true, 'Student retrieves single event details (GET /api/events/:id)');
    assert(getData.data.registeredCount === 0, 'Virtual registeredCount starts at 0');
    assert(getData.data.isRegistrationOpen === true, 'Virtual isRegistrationOpen is true');

    // 4. Update event
    const updateRes = await fetch(`${API_BASE}/events/${eventId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${facultyToken}`
      },
      body: JSON.stringify({
        venue: 'SDIT Main Auditorium (Upgraded Venue)',
        maxCapacity: 75
      })
    });
    const updateData = await updateRes.json();
    assert(updateRes.status === 200 && updateData.success === true, 'Faculty coordinator updates event details (PUT /api/events/:id)');
    assert(updateData.data.venue === 'SDIT Main Auditorium (Upgraded Venue)', 'Venue successfully updated');
    assert(updateData.data.maxCapacity === 75, 'Maximum capacity successfully updated');

    // =========================================================================
    // Section 2: Student Registration & Cancellation
    // =========================================================================
    console.log('\n--- Section 2: Student Registration & Cancellation ---');

    // 1. Rahul (student) registers for the event
    const regRes = await fetch(`${API_BASE}/events/${eventId}/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`
      },
      body: JSON.stringify({ teamName: 'SDIT Innovators' })
    });
    const regData = await regRes.json();
    assert(regRes.status === 200 && regData.success === true, 'Student successfully registers for event (POST /api/events/:id/register)');
    assert(typeof regData.data.ticketCode === 'string' && regData.data.ticketCode.startsWith('SDIT-EVT-'), 'Registration generates SDIT-EVT ticket code');
    const studentTicket = regData.data.ticketCode;

    // 2. Verify registered count incremented
    const afterRegRes = await fetch(`${API_BASE}/events/${eventId}`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    const afterRegData = await afterRegRes.json();
    assert(afterRegData.data.registeredCount === 1, 'Virtual registeredCount increments to 1');
    assert(afterRegData.data.isRegistered === true, 'Event details annotates isRegistered=true for student');
    assert(afterRegData.data.myRegistration.ticketCode === studentTicket, 'myRegistration annotates ticket code');

    // 3. Verify in-app confirmation notification was sent to student
    const notifsRes = await fetch(`${API_BASE}/notifications?limit=10`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    const notifsData = await notifsRes.json();
    const eventConfirmation = notifsData.data.find(n => n.type === 'event' && n.message.includes(studentTicket));
    assert(eventConfirmation !== undefined, 'In-app bell notification received with registration ticket code');
    if (eventConfirmation) cleanupNotificationIds.push(eventConfirmation._id);

    // 4. Duplicate registration prevention
    const dupRes = await fetch(`${API_BASE}/events/${eventId}/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`
      }
    });
    const dupData = await dupRes.json();
    assert(dupRes.status === 400 && dupData.success === false, 'Duplicate registration prevented (returns HTTP 400)');
    assert(dupData.message.includes('already registered'), 'Duplicate error message informs student');

    // 5. My Registrations endpoint
    const myRegsRes = await fetch(`${API_BASE}/events/my-registrations`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    const myRegsData = await myRegsRes.json();
    assert(myRegsRes.status === 200 && Array.isArray(myRegsData.data), 'Student retrieves personal registrations list');
    const hasMyTicket = myRegsData.data.some(r => r.ticketCode === studentTicket);
    assert(hasMyTicket, 'Personal registrations list contains confirmed ticket code');

    // =========================================================================
    // Section 3: Coordinator Roster, Attendance & Analytics
    // =========================================================================
    console.log('\n--- Section 3: Coordinator Roster, Physical Attendance Check-In & Stats ---');

    // 1. Faculty retrieves participant roster
    const rosterRes = await fetch(`${API_BASE}/events/${eventId}/participants`, {
      headers: { Authorization: `Bearer ${facultyToken}` }
    });
    const rosterData = await rosterRes.json();
    assert(rosterRes.status === 200 && Array.isArray(rosterData.data), 'Coordinator fetches participant roster');
    assert(rosterData.count === 1, 'Participant count matches registered students');
    assert(rosterData.data[0].student.name === studentUser.name, 'Roster populates student name and USN');

    // 2. Mark physical check-in attendance using ticket code
    const checkInRes = await fetch(`${API_BASE}/events/${eventId}/attendance`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${facultyToken}`
      },
      body: JSON.stringify({ ticketCode: studentTicket })
    });
    const checkInData = await checkInRes.json();
    assert(checkInRes.status === 200 && checkInData.success === true, 'Coordinator checks in attendee via ticket code');
    assert(checkInData.data.status === 'attended', 'Participant status updated to "attended"');
    assert(checkInData.data.attendedAt !== null, 'AttendedAt timestamp recorded on check-in');

    // 3. Event Analytics & Statistics
    const statsRes = await fetch(`${API_BASE}/events/${eventId}/stats`, {
      headers: { Authorization: `Bearer ${facultyToken}` }
    });
    const statsData = await statsRes.json();
    assert(statsRes.status === 200 && statsData.success === true, 'Coordinator fetches event analytics (GET /api/events/:id/stats)');
    assert(statsData.data.totalRegistered === 1, 'Stats reports totalRegistered: 1');
    assert(statsData.data.attendedCount === 1, 'Stats reports attendedCount: 1');
    assert(statsData.data.attendancePercentage === 100, 'Stats calculates attendance percentage (100%)');
    assert(statsData.data.departmentDistribution['CSE'] === 1, 'Stats includes department-wise breakdown');

    // =========================================================================
    // Section 4: Capacity Limit & Over-Registration Guard
    // =========================================================================
    console.log('\n--- Section 4: Capacity Limits & Over-Registration Prevention ---');

    // Create a limited capacity event (maxCapacity = 1)
    const limitedEventRes = await fetch(`${API_BASE}/events`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({
        title: 'Exclusive High-Performance Computing Workshop (1-Seat Limit Test)',
        description: 'Ultra-exclusive workshop with strict 1-seat maximum capacity.',
        category: 'workshop',
        venue: 'Advanced Lab 4',
        startDate: eventStart,
        endDate: eventEnd,
        registrationDeadline: regDeadline,
        maxCapacity: 1,
        targetDepartments: ['ALL'],
        status: 'published'
      })
    });
    const limitedEventData = await limitedEventRes.json();
    const limitedEventId = limitedEventData.data._id;
    cleanupEventIds.push(limitedEventId);

    // Student 1 fills the only seat
    const seat1Res = await fetch(`${API_BASE}/events/${limitedEventId}/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`
      }
    });
    assert(seat1Res.status === 200, 'Student 1 takes the 1 available seat');

    // Student 2 tries to register & must be rejected (Capacity full)
    const seat2Res = await fetch(`${API_BASE}/events/${limitedEventId}/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${secondStudentToken}`
      }
    });
    const seat2Data = await seat2Res.json();
    assert(seat2Res.status === 400 && seat2Data.success === false, 'Student 2 blocked from over-registering full event (HTTP 400)');
    assert(seat2Data.message.includes('capacity limit') || seat2Data.message.includes('full'), 'Capacity full error returned');

    // =========================================================================
    // Section 5: Student Registration Cancellation & Capacity Reopening
    // =========================================================================
    console.log('\n--- Section 5: Registration Cancellation & Capacity Reopening ---');

    // Student 1 cancels their registration
    const cancelRes = await fetch(`${API_BASE}/events/${limitedEventId}/register`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    assert(cancelRes.status === 200, 'Student 1 successfully cancels registration');

    // Capacity is now reopened: Student 2 can now register
    const seat2RetryRes = await fetch(`${API_BASE}/events/${limitedEventId}/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${secondStudentToken}`
      }
    });
    assert(seat2RetryRes.status === 200, 'Student 2 successfully claims reopened seat after Student 1 cancellation');

    // =========================================================================
    // Section 6: Security, Role-Based Access & Audience Isolation
    // =========================================================================
    console.log('\n--- Section 6: Security, Authorization & Audience Isolation ---');

    // 1. Unauthenticated request to events
    const unauthRes = await fetch(`${API_BASE}/events`);
    assert(unauthRes.status === 401, 'Unauthenticated request to /api/events returns 401 Unauthorized');

    // 2. Student attempts to create an event (must be blocked)
    const studentCreateRes = await fetch(`${API_BASE}/events`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`
      },
      body: JSON.stringify({
        title: 'Unauthorized Student Fest',
        description: 'Test',
        venue: 'Campus',
        startDate: eventStart,
        endDate: eventEnd,
        registrationDeadline: regDeadline
      })
    });
    assert(studentCreateRes.status === 403, 'Role boundary: Student blocked from creating events (HTTP 403 Forbidden)');

    // 3. Student attempts to view participant roster (must be blocked)
    const studentRosterRes = await fetch(`${API_BASE}/events/${eventId}/participants`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    assert(studentRosterRes.status === 403, 'Role boundary: Student blocked from viewing participant rosters (HTTP 403 Forbidden)');

    // 4. Student attempts to mark attendance (must be blocked)
    const studentCheckInRes = await fetch(`${API_BASE}/events/${eventId}/attendance`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`
      },
      body: JSON.stringify({ ticketCode: studentTicket })
    });
    assert(studentCheckInRes.status === 403, 'Role boundary: Student blocked from marking attendance (HTTP 403 Forbidden)');

    // 5. Clean up test event via DELETE API
    const deleteRes = await fetch(`${API_BASE}/events/${eventId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${facultyToken}` }
    });
    assert(deleteRes.status === 200, 'Faculty coordinator deletes event (DELETE /api/events/:id)');

    // Clean up remaining test events
    await Event.deleteMany({ _id: { $in: cleanupEventIds } });
    await Notification.deleteMany({ _id: { $in: cleanupNotificationIds } });
    console.log('🧹 Cleaned up ephemeral test events and notifications.');

    console.log('\n================================================================');
    console.log(` RESULTS: ${passed} PASSED | ${failed} FAILED`);
    console.log('================================================================\n');

    if (failed > 0) {
      process.exit(1);
    } else {
      process.exit(0);
    }
  } catch (err) {
    console.error('Fatal test error in Step 9.2:', err);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
  }
}

runStep92EventVerification();
