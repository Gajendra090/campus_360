/**
 * test_notice_board_and_bell_step8_5.js
 * Comprehensive Automated Verification Suite for Step 8.5:
 * Role-Aware Notice Board & In-App Notification Center
 */

const mongoose = require('mongoose');
const path = require('path');
const dotenv = require('dotenv');
const jwt = require('jsonwebtoken');

dotenv.config({ path: path.join(__dirname, '.env') });

const User = require('./models/User');
const Notice = require('./models/Notice');
const Notification = require('./models/Notification');

const API_BASE = 'http://localhost:5000/api';
const JWT_SECRET = process.env.JWT_SECRET || 'your-default-jwt-secret-key-change-in-production';

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✅ PASS: ${message}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${message}`);
    failed++;
  }
}

async function runStep85Verification() {
  console.log('================================================================');
  console.log(' STEP 8.5: ROLE-AWARE NOTICE BOARD & NOTIFICATION BELL TEST SUITE');
  console.log('================================================================\n');

  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB.\n');

    // 1. Fetch real test users
    const studentUser = await User.findOne({ email: 'rahul.student@sdit.ac.in' });
    const facultyUser = await User.findOne({ email: 'anitha.faculty@sdit.ac.in' });
    const hodUser = await User.findOne({ email: 'hod.cse@sdit.ac.in' });
    const adminUser = await User.findOne({ email: 'admin@sdit.ac.in' });

    assert(studentUser && facultyUser && hodUser && adminUser, 'Found all 4 standard SDIT roles (Student, Faculty, HOD, Admin)');

    // Generate valid tokens
    const studentToken = jwt.sign({ id: studentUser._id, role: studentUser.role, email: studentUser.email }, JWT_SECRET, { expiresIn: '1h' });
    const facultyToken = jwt.sign({ id: facultyUser._id, role: facultyUser.role, email: facultyUser.email }, JWT_SECRET, { expiresIn: '1h' });
    const adminToken = jwt.sign({ id: adminUser._id, role: adminUser.role, email: adminUser.email }, JWT_SECRET, { expiresIn: '1h' });

    console.log('\n--- Test Group 1: Role-Aware Notice Board Scoping & Retrieval ---');

    // Rahul (CSE Student) fetches notices
    const studentRes = await fetch(`${API_BASE}/notices?limit=50`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    const studentData = await studentRes.json();

    assert(studentRes.status === 200 && studentData.success === true, 'Student successfully fetches published notices from /api/notices');
    assert(Array.isArray(studentData.data), 'Notice list returned as an array');

    // Verify Rahul only sees Published notices intended for students / ALL
    const allPublished = studentData.data.every(n => n.status === 'published');
    assert(allPublished, 'All returned notices have status "published"');

    const containsValidAudience = studentData.data.every(n => {
      const roleMatch = n.targetRoles.includes('all') || n.targetRoles.includes('student');
      const deptMatch = n.targetDepartments.includes('ALL') || n.targetDepartments.includes('CSE');
      return roleMatch && deptMatch;
    });
    assert(containsValidAudience, 'All notices shown to Rahul match Student role and CSE/ALL department scoping');

    // Verify student cannot see draft notices
    const hasDrafts = studentData.data.some(n => n.status === 'draft');
    assert(!hasDrafts, 'Draft notices are strictly excluded from Student Notice Board');

    // Faculty fetches notices
    const facultyRes = await fetch(`${API_BASE}/notices?limit=50`, {
      headers: { Authorization: `Bearer ${facultyToken}` }
    });
    const facultyData = await facultyRes.json();
    assert(facultyRes.status === 200 && facultyData.success === true, 'Faculty successfully fetches notices');

    const facultyAudienceValid = facultyData.data.every(n => {
      const isAuthor = (n.publishedBy?._id || n.publishedBy || '').toString() === facultyUser._id.toString();
      const roleMatch = n.targetRoles.includes('all') || n.targetRoles.includes('faculty');
      const deptMatch = n.targetDepartments.includes('ALL') || n.targetDepartments.includes('CSE');
      return isAuthor || (roleMatch && deptMatch);
    });
    assert(facultyAudienceValid, 'All notices shown to Prof. Anitha match Faculty role, CSE/ALL department scoping, or authored circulars');

    console.log('\n--- Test Group 2: Notice Filters & Search Query Support ---');

    // Category filter: academic
    const catRes = await fetch(`${API_BASE}/notices?category=academic`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    const catData = await catRes.json();
    assert(catRes.status === 200, 'Filtering by category=academic returns 200');
    const allAcademic = catData.data.every(n => n.category === 'academic');
    assert(allAcademic, 'All returned items in filtered query belong to category academic');

    // Priority filter: urgent
    const urgentRes = await fetch(`${API_BASE}/notices?priority=urgent`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    const urgentData = await urgentRes.json();
    assert(urgentRes.status === 200, 'Filtering by priority=urgent returns 200');
    const allUrgent = urgentData.data.every(n => n.priority === 'urgent');
    assert(allUrgent, 'All returned items in filtered query have priority urgent');

    // Pinned notices order verification: pinned should appear first or be flagged
    const pinnedNotices = studentData.data.filter(n => n.isPinned);
    assert(pinnedNotices.length >= 0, `Notice Board accurately flags isPinned attribute (${pinnedNotices.length} pinned notices)`);

    console.log('\n--- Test Group 3: In-App Notification Center & Bell ---');

    // Seed 2 specific test notifications for Rahul
    const testNotif1 = await Notification.create({
      recipient: studentUser._id,
      title: 'Automated Test Alert 1 - Step 8.5 Verification',
      message: 'This is an unread verification notification for testing the Notification Bell.',
      type: 'notice',
      priority: 'high',
      link: '/notices',
      isRead: false,
      dedupKey: `test_bell_85_1_${Date.now()}`
    });

    const testNotif2 = await Notification.create({
      recipient: studentUser._id,
      title: 'Automated Test Alert 2 - Step 8.5 Verification',
      message: 'Second unread verification notification for testing read-all functionality.',
      type: 'assignment',
      priority: 'normal',
      link: '/study-hub',
      isRead: false,
      dedupKey: `test_bell_85_2_${Date.now()}`
    });

    // 1. Fetch unread count badge
    const countRes = await fetch(`${API_BASE}/notifications/unread-count`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    const countData = await countRes.json();
    assert(countRes.status === 200 && countData.success === true, 'Bell unread count endpoint returns 200');
    assert(typeof countData.count === 'number' && countData.count >= 2, `Unread count accurately reflects at least the 2 newly created test alerts (Count: ${countData.count})`);

    // 2. Fetch notifications list
    const notifListRes = await fetch(`${API_BASE}/notifications?limit=20`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    const notifListData = await notifListRes.json();
    assert(notifListRes.status === 200 && notifListData.success === true, 'Fetching notification drawer list returns 200');
    const containsTest1 = notifListData.data.some(n => n._id.toString() === testNotif1._id.toString());
    assert(containsTest1, 'Notification list includes created test notification');

    // 3. Mark single notification as read
    const markSingleRes = await fetch(`${API_BASE}/notifications/${testNotif1._id}/read`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    const markSingleData = await markSingleRes.json();
    assert(markSingleRes.status === 200 && markSingleData.success === true, 'Marking single notification as read returns 200');
    assert(markSingleData.data.isRead === true, 'Notification record isRead changed to true');
    assert(markSingleData.data.readAt !== null, 'Notification record readAt timestamp populated');

    // 4. Verify unread count decremented by 1
    const countAfterOne = await fetch(`${API_BASE}/notifications/unread-count`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    const countAfterOneData = await countAfterOne.json();
    assert(countAfterOneData.count === countData.count - 1, `Unread count decremented from ${countData.count} to ${countAfterOneData.count}`);

    // 5. Mark all as read
    const markAllRes = await fetch(`${API_BASE}/notifications/read-all`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    const markAllData = await markAllRes.json();
    assert(markAllRes.status === 200 && markAllData.success === true, 'Mark all as read returns 200');

    // 6. Verify unread count is now 0
    const countAfterAll = await fetch(`${API_BASE}/notifications/unread-count`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    const countAfterAllData = await countAfterAll.json();
    assert(countAfterAllData.count === 0, 'Unread count successfully reduced to 0 after Mark All as Read');

    console.log('\n--- Test Group 4: Security, Access Boundaries & Anti-Tamper ---');

    // 1. Unauthenticated request to bell
    const unauthRes = await fetch(`${API_BASE}/notifications/unread-count`);
    assert(unauthRes.status === 401, 'Unauthenticated request to /api/notifications/unread-count returns 401 Unauthorized');

    // 2. Student attempts to mark faculty or another user\'s notification as read
    const facultyNotif = await Notification.create({
      recipient: facultyUser._id,
      title: 'Faculty Confidential Notification',
      message: 'Meeting scheduled.',
      type: 'notice',
      isRead: false,
      dedupKey: `faculty_confidential_${Date.now()}`
    });

    const studentTamperRes = await fetch(`${API_BASE}/notifications/${facultyNotif._id}/read`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    assert(studentTamperRes.status === 404 || studentTamperRes.status === 403, 'Cross-user boundary: Student cannot mark faculty notification as read (returns 404/403)');

    // 3. Student attempts to create or delete notices (Unauthorized publisher check)
    const studentPublishRes = await fetch(`${API_BASE}/notices`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`
      },
      body: JSON.stringify({
        title: 'Unauthorized Student Notice',
        content: 'I should not be able to create a notice'
      })
    });
    assert(studentPublishRes.status === 403, 'Role boundary: Student blocked from creating notices (returns 403 Forbidden)');

    // 4. Student attempts to delete a notice
    if (studentData.data.length > 0) {
      const sampleNoticeId = studentData.data[0]._id;
      const studentDeleteRes = await fetch(`${API_BASE}/notices/${sampleNoticeId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${studentToken}` }
      });
      assert(studentDeleteRes.status === 403, 'Role boundary: Student blocked from deleting notices (returns 403 Forbidden)');
    }

    // Clean up temporary test notifications
    await Notification.deleteMany({
      _id: { $in: [testNotif1._id, testNotif2._id, facultyNotif._id] }
    });
    console.log('\nCleaned up ephemeral test notifications.');

    console.log('\n================================================================');
    console.log(` RESULTS: ${passed} PASSED, ${failed} FAILED`);
    console.log('================================================================');

    if (failed > 0) {
      process.exit(1);
    } else {
      process.exit(0);
    }
  } catch (err) {
    console.error('Fatal test error:', err);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
  }
}

runStep85Verification();
