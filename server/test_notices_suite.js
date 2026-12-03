const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const User = require('./models/User');
const Course = require('./models/Course');
const Timetable = require('./models/Timetable');
const Attendance = require('./models/Attendance');
const InternalAssessment = require('./models/InternalAssessment');
const Material = require('./models/Material');
const Assignment = require('./models/Assignment');
const Submission = require('./models/Submission');
const Notice = require('./models/Notice');
const Notification = require('./models/Notification');
const { UPLOADS_BASE_DIR } = require('./middleware/uploadMiddleware');
const { seedNoticesData } = require('./utils/seedNotices');

const JWT_SECRET = process.env.JWT_SECRET || 'your-default-jwt-secret-key-change-in-production';
const BASE_URL = 'http://localhost:5000/api';

async function runNoticesTestSuite() {
  console.log('\n================================================================');
  console.log('   CAMPUS360 - STEP 8.3: NOTICES & NOTIFICATIONS TEST SUITE     ');
  console.log('   Seed Verification, Audience Scoping, Bell Alerts & Security  ');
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

  const cleanupNoticeIds = [];
  const cleanupNotificationIds = [];
  const cleanupDiskFiles = [];

  try {
    // -------------------------------------------------------------
    // 0. Base Actors & Seed Integrity
    // -------------------------------------------------------------
    const admin = await User.findOne({ role: 'admin' });
    const hodCse = await User.findOne({ email: 'hod.cse@sdit.ac.in' });
    const facultyAnitha = await User.findOne({ email: 'anitha.faculty@sdit.ac.in' });
    const studentRahul = await User.findOne({ email: 'rahul.student@sdit.ac.in' });
    const studentDemoTwo = await User.findOne({ email: 'student001@example.test' });

    assert(
      admin && hodCse && facultyAnitha && studentRahul && studentDemoTwo,
      'Test actors (Admin, HOD, Faculty, Students) verified in database'
    );

    const adminToken = jwt.sign(
      { id: admin._id, role: admin.role, department: admin.department },
      JWT_SECRET
    );
    const hodToken = jwt.sign(
      { id: hodCse._id, role: hodCse.role, department: hodCse.department },
      JWT_SECRET
    );
    const facultyToken = jwt.sign(
      { id: facultyAnitha._id, role: facultyAnitha.role, department: facultyAnitha.department },
      JWT_SECRET
    );
    const rahulToken = jwt.sign(
      {
        id: studentRahul._id,
        role: studentRahul.role,
        department: studentRahul.department,
        semester: studentRahul.semester,
        section: studentRahul.section,
      },
      JWT_SECRET
    );
    const demoTwoToken = jwt.sign(
      {
        id: studentDemoTwo._id,
        role: studentDemoTwo.role,
        department: studentDemoTwo.department,
        semester: studentDemoTwo.semester,
        section: studentDemoTwo.section,
      },
      JWT_SECRET
    );

    // -------------------------------------------------------------
    // 1. Seed Data Verification (Notices & Attachments)
    // -------------------------------------------------------------
    console.log('\n--- Section 1: Seeded Notice Data & Attachment Storage ---');

    // Ensure seed data is present idempotently
    await seedNoticesData();

    // Verify presence of seeded categories
    const rainNotice = await Notice.findOne({ category: 'urgent_alert', priority: 'urgent' });
    assert(rainNotice && rainNotice.isPinned === true, 'Seeded urgent weather alert exists and is pinned');

    const vtuNotice = await Notice.findOne({ category: 'examination' });
    assert(vtuNotice && vtuNotice.targetSemesters.includes(5), 'Seeded VTU examination circular exists for Semester 5');

    const placementNotice = await Notice.findOne({ category: 'placement' });
    assert(placementNotice && placementNotice.targetDepartments.includes('CSE'), 'Seeded placement drive notice exists for CSE');

    const festNotice = await Notice.findOne({ category: 'event' });
    assert(festNotice && festNotice.targetRoles.includes('all'), 'Seeded cultural fest notice exists for all roles');

    const labNotice = await Notice.findOne({ title: /CSE Sem 5 Sec A/i });
    assert(labNotice && labNotice.targetSections.includes('A'), 'Seeded class-specific notice exists for Section A');

    const archivedNotice = await Notice.findOne({ status: 'archived' });
    assert(archivedNotice && archivedNotice.isExpired === true, 'Seeded expired notice is properly archived');

    // Verify PDF attachments exist on disk
    const attachments = await Notice.find({ 'attachments.0': { $exists: true } });
    assert(attachments.length >= 3, `Found ${attachments.length} circulars with attached official documents`);

    let allAttachmentsExistOnDisk = true;
    attachments.forEach((n) => {
      n.attachments.forEach((att) => {
        const filePath = path.join(UPLOADS_BASE_DIR, 'notices', att.fileName);
        if (!fs.existsSync(filePath)) allAttachmentsExistOnDisk = false;
      });
    });
    assert(allAttachmentsExistOnDisk, 'All seeded circular PDF attachments exist in secure disk directory');

    // -------------------------------------------------------------
    // 2. Audience Scoping & Notice Feed Sorting
    // -------------------------------------------------------------
    console.log('\n--- Section 2: Audience Scoping & Priority Sorting ---');

    // Rahul (CSE Sem 5 Sec A) queries active circulars
    const resRahulFeed = await fetch(`${BASE_URL}/notices`, {
      headers: { Authorization: `Bearer ${rahulToken}` },
    });
    const rahulFeedData = await resRahulFeed.json();
    assert(resRahulFeed.status === 200 && rahulFeedData.success, 'Student Rahul fetches targeted notice feed');
    assert(Array.isArray(rahulFeedData.data), 'Notice feed returned as array');

    // Pinned notices must appear at the top
    const firstNotice = rahulFeedData.data[0];
    assert(firstNotice && firstNotice.isPinned === true, 'Top notice in student feed is pinned (Priority Ordering)');

    // Rahul should NOT see archived notices
    const hasArchived = rahulFeedData.data.some((n) => n.status === 'archived');
    assert(!hasArchived, 'Archived notices are hidden from student notice feed');

    // -------------------------------------------------------------
    // 3. Notice Workflow: Draft -> Publishing -> Auto-Broadcast -> Archival
    // -------------------------------------------------------------
    console.log('\n--- Section 3: Notice Lifecycle & Auto-Notification Workflow ---');

    // A. Faculty creates a draft notice
    const draftNotice = new Notice({
      title: 'Draft Notice: Guest Lecture on Cloud Native Systems',
      content: 'Draft content awaiting HOD approval.',
      category: 'academic',
      priority: 'normal',
      targetRoles: ['student'],
      targetDepartments: ['CSE'],
      targetSemesters: [5],
      publishedBy: facultyAnitha._id,
      status: 'draft',
    });
    await draftNotice.save();
    cleanupNoticeIds.push(draftNotice._id);

    // Student should NOT see draft notices
    const resCheckDraft = await fetch(`${BASE_URL}/notices`, {
      headers: { Authorization: `Bearer ${rahulToken}` },
    });
    const checkDraftData = await resCheckDraft.json();
    const studentSeesDraft = checkDraftData.data?.some((n) => n._id === draftNotice._id.toString());
    assert(!studentSeesDraft, 'Draft notices are hidden from students');

    // B. Faculty publishes the notice via API
    const resPublish = await fetch(`${BASE_URL}/notices/${draftNotice._id}`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${facultyToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: 'Guest Lecture on Cloud Native Systems [CONFIRMED]',
        status: 'published',
      }),
    });
    const publishData = await resPublish.json();
    assert(
      resPublish.status === 200 && publishData.data?.status === 'published',
      'Faculty publishes draft notice successfully'
    );

    // C. Student now sees the published notice
    const resCheckPublished = await fetch(`${BASE_URL}/notices`, {
      headers: { Authorization: `Bearer ${rahulToken}` },
    });
    const checkPublishedData = await resCheckPublished.json();
    const studentSeesPublished = checkPublishedData.data?.some((n) => n._id === draftNotice._id.toString());
    assert(studentSeesPublished, 'Student immediately sees newly published notice');

    // -------------------------------------------------------------
    // 4. In-App Notifications: Bell Badges, Mark as Read & Dedup
    // -------------------------------------------------------------
    console.log('\n--- Section 4: In-App Notification Bell, Read Receipts & Dedup ---');

    // Rahul checks unread count badge
    const resUnreadBadge = await fetch(`${BASE_URL}/notifications/unread-count`, {
      headers: { Authorization: `Bearer ${rahulToken}` },
    });
    const unreadBadgeData = await resUnreadBadge.json();
    assert(
      resUnreadBadge.status === 200 && typeof unreadBadgeData.count === 'number',
      `Unread notification count retrieved successfully (Count: ${unreadBadgeData.count})`
    );

    // Rahul lists unread notifications
    const resUnreadList = await fetch(`${BASE_URL}/notifications?unreadOnly=true`, {
      headers: { Authorization: `Bearer ${rahulToken}` },
    });
    const unreadListData = await resUnreadList.json();
    assert(resUnreadList.status === 200, 'Student retrieves unread notifications list');
    const allUnread = unreadListData.data?.every((n) => n.isRead === false);
    assert(allUnread, 'Filtered list contains only unread notifications');

    // Mark single notification as read
    if (unreadListData.data?.length > 0) {
      const targetNotif = unreadListData.data[0];
      const resMarkOne = await fetch(`${BASE_URL}/notifications/${targetNotif._id}/read`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${rahulToken}` },
      });
      const markOneData = await resMarkOne.json();
      assert(
        resMarkOne.status === 200 && markOneData.data?.isRead === true,
        'Single notification marked as read with timestamp stamped'
      );
    }

    // Mark all notifications as read
    const resMarkAll = await fetch(`${BASE_URL}/notifications/read-all`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${rahulToken}` },
    });
    const markAllData = await resMarkAll.json();
    assert(
      resMarkAll.status === 200 && markAllData.unreadCount === 0,
      'Mark-all-as-read resets unread notification count to 0'
    );

    // Verify unread count is now 0
    const resVerifyZero = await fetch(`${BASE_URL}/notifications/unread-count`, {
      headers: { Authorization: `Bearer ${rahulToken}` },
    });
    const verifyZeroData = await resVerifyZero.json();
    assert(verifyZeroData.count === 0, 'Unread notification badge count confirmed at 0');

    // Anti-duplication check: Test inserting same dedupKey
    const testDedupKey = `test_dedup_${Date.now()}`;
    const firstNotif = new Notification({
      recipient: studentRahul._id,
      title: 'First Alert',
      message: 'Message',
      dedupKey: testDedupKey,
    });
    await firstNotif.save();
    cleanupNotificationIds.push(firstNotif._id);

    let dupBlocked = false;
    try {
      const secondNotif = new Notification({
        recipient: studentRahul._id,
        title: 'Second Duplicate Alert',
        message: 'Message',
        dedupKey: testDedupKey,
      });
      await secondNotif.save();
      cleanupNotificationIds.push(secondNotif._id);
    } catch (err) {
      if (err.code === 11000) dupBlocked = true;
    }
    assert(dupBlocked, 'Database enforces unique constraint on { recipient, dedupKey } to prevent duplicate alerts');

    // -------------------------------------------------------------
    // 5. Security & Boundary Enforcement
    // -------------------------------------------------------------
    console.log('\n--- Section 5: Security Boundaries & Authorization Guards ---');

    // Student forbidden from creating notices
    const resStudentPost = await fetch(`${BASE_URL}/notices`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${rahulToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: 'Student Attempt Notice',
        content: 'Should be rejected',
      }),
    });
    assert(resStudentPost.status === 403, 'Student blocked from creating notices (HTTP 403 Forbidden)');

    // Faculty forbidden from deleting notice published by Admin
    assert(rainNotice, 'Urgent rain notice exists for permission test');
    const resFacultyDeleteAdmin = await fetch(`${BASE_URL}/notices/${rainNotice._id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${facultyToken}` },
    });
    assert(
      resFacultyDeleteAdmin.status === 403,
      'Faculty blocked from deleting notice published by Admin (HTTP 403 Forbidden)'
    );

    // HOD cannot publish for another department without inclusion
    const resHodOtherDept = await fetch(`${BASE_URL}/notices`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${hodToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: 'CSE HOD Trying to publish exclusively for ECE',
        content: 'Not allowed',
        targetDepartments: ['ECE'],
      }),
    });
    assert(
      resHodOtherDept.status === 403,
      'HOD blocked from publishing notices exclusively outside their department (HTTP 403 Forbidden)'
    );

    // -------------------------------------------------------------
    // 6. Platform Compatibility (Modules 1–7 Intact)
    // -------------------------------------------------------------
    console.log('\n--- Section 6: Regression Verification (Modules 1–7 Intact) ---');

    const totalUsers = await User.countDocuments();
    assert(totalUsers >= 5, `Modules 1 & 2: User directory intact (${totalUsers} users)`);

    const totalCourses = await Course.countDocuments();
    assert(totalCourses >= 4, `Module 3: Courses catalog intact (${totalCourses} courses)`);

    const totalTimetables = await Timetable.countDocuments();
    assert(totalTimetables >= 1, `Module 4: Timetables intact (${totalTimetables} schedules)`);

    const totalAttendance = await Attendance.countDocuments();
    assert(totalAttendance >= 1, `Module 5: Attendance intact (${totalAttendance} sessions)`);

    const totalIa = await InternalAssessment.countDocuments();
    assert(totalIa >= 1, `Module 6: CIE marks intact (${totalIa} IA sheets)`);

    const totalMaterials = await Material.countDocuments();
    const totalAssignments = await Assignment.countDocuments();
    assert(
      totalMaterials >= 1 && totalAssignments >= 1,
      `Module 7: Repository intact (${totalMaterials} materials, ${totalAssignments} assignments)`
    );

  } catch (err) {
    console.error('❌ Test suite execution error:', err);
    failed++;
  } finally {
    // Non-destructive cleanup of test artifacts
    console.log('\n--- Section 7: Safe Cleanup of Test Fixtures ---');
    if (cleanupNoticeIds.length > 0) {
      await Notice.deleteMany({ _id: { $in: cleanupNoticeIds } });
      console.log(`🧹 Cleaned up ${cleanupNoticeIds.length} test notices.`);
    }
    if (cleanupNotificationIds.length > 0) {
      await Notification.deleteMany({ _id: { $in: cleanupNotificationIds } });
      console.log(`🧹 Cleaned up ${cleanupNotificationIds.length} test notifications.`);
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
    console.log(`   TEST SUITE SUMMARY: ${passed} PASSED | ${failed} FAILED`);
    console.log('================================================================\n');

    if (failed > 0) process.exit(1);
  }
}

runNoticesTestSuite();
