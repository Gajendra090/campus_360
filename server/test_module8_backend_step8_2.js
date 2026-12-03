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

const JWT_SECRET = process.env.JWT_SECRET || 'your-default-jwt-secret-key-change-in-production';
const BASE_URL = 'http://localhost:5000/api';

async function runStep8_2BackendSuite() {
  console.log('\n================================================================');
  console.log('   CAMPUS360 - STEP 8.2: NOTICES & NOTIFICATIONS API TEST       ');
  console.log('   Audience Scoping, In-App Bell, Attachment Stream & RBAC      ');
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
    // 0. Base Actors & JWT Tokens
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
    // 1. Notice Creation, Uploads & Audience Broadcasting
    // -------------------------------------------------------------
    console.log('\n--- Section 1: Notice Creation, Attachments & Automated In-App Broadcast ---');

    // Prepare a test attachment file
    const circularFileName = `circular-vtu-${Date.now()}.pdf`;
    const circularDiskPath = path.join(UPLOADS_BASE_DIR, 'notices', circularFileName);
    fs.writeFileSync(circularDiskPath, '%PDF-1.4 Official SDIT VTU Circular Content Dummy');
    cleanupDiskFiles.push(circularDiskPath);

    // A. Admin creates college-wide circular with attachment
    const adminForm = new FormData();
    adminForm.append('title', 'SDIT VTU Odd Semester Exam Schedule 2026-2027');
    adminForm.append('content', 'VTU has officially notified the commencement of 5th semester theory examinations from Dec 15.');
    adminForm.append('category', 'examination');
    adminForm.append('priority', 'high');
    adminForm.append('isPinned', 'true');
    adminForm.append('targetRoles', 'all');
    adminForm.append('targetDepartments', 'ALL');

    const pdfBlob = new Blob(['%PDF-1.4 SDIT VTU Exam Circular Content'], { type: 'application/pdf' });
    adminForm.append('files', pdfBlob, 'VTU_Exam_Timetable_Dec2026.pdf');

    const resCreateAdminNotice = await fetch(`${BASE_URL}/notices`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: adminForm,
    });
    const createAdminNoticeData = await resCreateAdminNotice.json();
    assert(
      resCreateAdminNotice.status === 201 && createAdminNoticeData.success,
      'Admin creates college-wide circular with attachment (HTTP 201 Created)'
    );
    const adminNotice = createAdminNoticeData.data;
    if (adminNotice?._id) cleanupNoticeIds.push(adminNotice._id);
    assert(adminNotice.isPinned === true, 'Notice pinned flag is set to true');
    assert(adminNotice.attachments?.length === 1, 'Notice attachment stored with metadata');

    // Allow asynchronous broadcast background job to finish
    await new Promise((resolve) => setTimeout(resolve, 800));

    // B. Verify automatic in-app notification dispatch to student Rahul
    const resRahulNotifs = await fetch(`${BASE_URL}/notifications`, {
      headers: { Authorization: `Bearer ${rahulToken}` },
    });
    const rahulNotifsData = await resRahulNotifs.json();
    assert(resRahulNotifs.status === 200 && rahulNotifsData.success, 'Student Rahul fetches in-app notifications');
    const examAlert = rahulNotifsData.data?.find((n) => n.notice?._id === adminNotice._id);
    assert(examAlert !== undefined, 'Targeted in-app notification automatically dispatched to Rahul');
    if (examAlert) cleanupNotificationIds.push(examAlert._id);

    // C. HOD creates CSE Department Circular
    const hodForm = new FormData();
    hodForm.append('title', 'Department of CSE: Mini-Project Phase 1 Review');
    hodForm.append('content', 'All 5th semester CSE students must submit mini-project synopses by Friday.');
    hodForm.append('category', 'academic');
    hodForm.append('priority', 'urgent');
    hodForm.append('targetRoles', 'student,faculty');
    hodForm.append('targetDepartments', 'CSE');
    hodForm.append('targetSemesters', '5');

    const resCreateHodNotice = await fetch(`${BASE_URL}/notices`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${hodToken}` },
      body: hodForm,
    });
    const hodNoticeData = await resCreateHodNotice.json();
    assert(
      resCreateHodNotice.status === 201 && hodNoticeData.success,
      'HOD creates CSE Department targeted circular (HTTP 201 Created)'
    );
    const hodNotice = hodNoticeData.data;
    if (hodNotice?._id) cleanupNoticeIds.push(hodNotice._id);

    // D. Notice Editing (Publisher updates content)
    const updatePayload = {
      title: 'Department of CSE: Mini-Project Phase 1 Review [EXTENDED]',
      content: 'Deadline extended to Monday 5:00 PM for all CSE Sem 5 sections.',
      priority: 'high',
    };
    const resUpdateNotice = await fetch(`${BASE_URL}/notices/${hodNotice._id}`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${hodToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(updatePayload),
    });
    const updateNoticeData = await resUpdateNotice.json();
    assert(
      resUpdateNotice.status === 200 && updateNoticeData.data?.title.includes('[EXTENDED]'),
      'Publisher successfully edits and updates notice details'
    );

    // -------------------------------------------------------------
    // 2. Audience Scoping & Student Privacy Isolation
    // -------------------------------------------------------------
    console.log('\n--- Section 2: Audience Scoping & Access Restrictions ---');

    // Create an ECE-restricted circular
    const eceNotice = new Notice({
      title: 'Department of ECE: Robotics Workshop 2026',
      content: 'Exclusively for Electronics & Communication Engineering students.',
      category: 'event',
      targetRoles: ['student'],
      targetDepartments: ['ECE'],
      targetSemesters: [6],
      publishedBy: admin._id,
      status: 'published',
      attachments: [
        {
          fileName: circularFileName,
          originalName: 'ECE_Robotics_Flyer.pdf',
          fileUrl: `/api/notices/download/${circularFileName}`,
          fileSize: 1024,
          mimeType: 'application/pdf',
        },
      ],
    });
    await eceNotice.save();
    cleanupNoticeIds.push(eceNotice._id);

    // Rahul (CSE Student) queries circulars list
    const resRahulNotices = await fetch(`${BASE_URL}/notices`, {
      headers: { Authorization: `Bearer ${rahulToken}` },
    });
    const rahulNoticesList = await resRahulNotices.json();
    const hasAdminNotice = rahulNoticesList.data?.some((n) => n._id === adminNotice._id);
    const hasHodNotice = rahulNoticesList.data?.some((n) => n._id === hodNotice._id);
    const hasEceNotice = rahulNoticesList.data?.some((n) => n._id === eceNotice._id.toString());

    assert(hasAdminNotice, 'Student Rahul sees campus-wide exam notice');
    assert(hasHodNotice, 'Student Rahul sees CSE department project notice');
    assert(!hasEceNotice, 'Student Rahul is strictly excluded from ECE department notice');

    // Rahul directly attempts to access ECE notice by ID -> Expect 403 Forbidden
    const resRahulDirectEce = await fetch(`${BASE_URL}/notices/${eceNotice._id}`, {
      headers: { Authorization: `Bearer ${rahulToken}` },
    });
    assert(
      resRahulDirectEce.status === 403,
      'Student strictly forbidden from viewing non-targeted notice details by ID (HTTP 403)'
    );

    // -------------------------------------------------------------
    // 3. Attachment Streaming & Path Traversal Prevention
    // -------------------------------------------------------------
    console.log('\n--- Section 3: Secure Attachment Streaming & Traversal Shields ---');

    // Authorized student downloads attachment of accessible notice
    const resAuthDownload = await fetch(
      `${BASE_URL}/notices/download/${adminNotice.attachments[0].fileName}?token=${rahulToken}`
    );
    assert(
      resAuthDownload.status === 200,
      'Enrolled student securely streams circular attachment (HTTP 200)'
    );

    // Student attempts to download attachment belonging to unauthorized ECE notice -> Expect 403 Forbidden
    const resUnauthDownload = await fetch(
      `${BASE_URL}/notices/download/${circularFileName}?token=${rahulToken}`
    );
    assert(
      resUnauthDownload.status === 403,
      'Student forbidden from streaming attachment of unpermitted circular (HTTP 403)'
    );

    // Non-existent file request safely returns 404
    const res404Download = await fetch(
      `${BASE_URL}/notices/download/non_existent_circular_file_12345.pdf?token=${rahulToken}`
    );
    assert(res404Download.status === 404, 'Non-existent circular attachment safely returns 404 Not Found');

    // -------------------------------------------------------------
    // 4. In-App Notification Bell & Read Receipts
    // -------------------------------------------------------------
    console.log('\n--- Section 4: In-App Notification Bell & Read Receipts ---');

    // Get unread count for Rahul
    const resUnreadCount = await fetch(`${BASE_URL}/notifications/unread-count`, {
      headers: { Authorization: `Bearer ${rahulToken}` },
    });
    const unreadCountData = await resUnreadCount.json();
    assert(
      resUnreadCount.status === 200 && unreadCountData.count >= 1,
      `Rahul has active unread notification count badge (${unreadCountData.count})`
    );

    // Mark single notification as read
    if (examAlert) {
      const resMarkSingle = await fetch(`${BASE_URL}/notifications/${examAlert._id}/read`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${rahulToken}` },
      });
      const markSingleData = await resMarkSingle.json();
      assert(
        resMarkSingle.status === 200 && markSingleData.data?.isRead === true,
        'Student marks single notification as read'
      );
      assert(markSingleData.data?.readAt !== null, 'Read timestamp recorded upon marking as read');
    }

    // Mark all notifications as read
    const resMarkAll = await fetch(`${BASE_URL}/notifications/read-all`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${rahulToken}` },
    });
    const markAllData = await resMarkAll.json();
    assert(
      resMarkAll.status === 200 && markAllData.unreadCount === 0,
      'Student marks all notifications as read (unread count reset to 0)'
    );

    // -------------------------------------------------------------
    // 5. Admin / HOD Direct Broadcast & Anti-Duplication
    // -------------------------------------------------------------
    console.log('\n--- Section 5: Direct Broadcast & Anti-Duplication Shield ---');

    // HOD broadcasts an urgent circular alert to CSE students
    const broadcastPayload = {
      title: 'Urgent: Campus Closure Due to Heavy Rain Alert',
      message: 'District Administration has declared a holiday for colleges tomorrow.',
      type: 'urgent_alert',
      targetRoles: ['student', 'faculty'],
      targetDepartments: ['CSE'],
      link: '/notices',
    };

    const resBroadcast = await fetch(`${BASE_URL}/notifications/broadcast`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${hodToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(broadcastPayload),
    });
    const broadcastData = await resBroadcast.json();
    assert(
      resBroadcast.status === 201 && broadcastData.dispatchedCount >= 1,
      `HOD broadcasts urgent direct alert to ${broadcastData.dispatchedCount} CSE recipients`
    );

    // Verify student cannot broadcast direct alerts
    const resStudentBroadcastAttempt = await fetch(`${BASE_URL}/notifications/broadcast`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${rahulToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(broadcastPayload),
    });
    assert(
      resStudentBroadcastAttempt.status === 403,
      'Student forbidden from broadcasting direct alerts (HTTP 403 Forbidden)'
    );

    // -------------------------------------------------------------
    // 6. Security Boundaries & Authorization Guards
    // -------------------------------------------------------------
    console.log('\n--- Section 6: Role Security & Unauthorized Actions ---');

    // Student tries to publish a notice -> Expect 403 Forbidden
    const studentNoticeForm = new FormData();
    studentNoticeForm.append('title', 'Unauthorized Student Circular');
    studentNoticeForm.append('content', 'Attempting notice creation by student.');

    const resStudentPublishAttempt = await fetch(`${BASE_URL}/notices`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${rahulToken}` },
      body: studentNoticeForm,
    });
    assert(
      resStudentPublishAttempt.status === 403,
      'Student forbidden from publishing notices (HTTP 403 Forbidden)'
    );

    // Faculty tries to edit notice published by Admin -> Expect 403 Forbidden
    const resFacultyEditAdminAttempt = await fetch(`${BASE_URL}/notices/${adminNotice._id}`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${facultyToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title: 'Hacked Title' }),
    });
    assert(
      resFacultyEditAdminAttempt.status === 403,
      'Faculty forbidden from editing notices published by Admin (HTTP 403 Forbidden)'
    );

    // -------------------------------------------------------------
    // 7. Platform Regression Checks (Modules 1–7 Intact)
    // -------------------------------------------------------------
    console.log('\n--- Section 7: Modules 1–7 Platform Regression Checks ---');

    const totalUsers = await User.countDocuments();
    assert(totalUsers >= 5, `Modules 1 & 2: User directory healthy (${totalUsers} users)`);

    const totalCourses = await Course.countDocuments();
    assert(totalCourses >= 4, `Module 3: Courses catalog healthy (${totalCourses} courses)`);

    const totalTimetables = await Timetable.countDocuments();
    assert(totalTimetables >= 1, `Module 4: Timetable schedules healthy (${totalTimetables} schedules)`);

    const totalAttendance = await Attendance.countDocuments();
    assert(totalAttendance >= 1, `Module 5: Attendance system healthy (${totalAttendance} sessions)`);

    const totalIa = await InternalAssessment.countDocuments();
    assert(totalIa >= 1, `Module 6: CIE marks system healthy (${totalIa} IA sheets)`);

    const totalMaterials = await Material.countDocuments();
    const totalAssignments = await Assignment.countDocuments();
    assert(
      totalMaterials >= 1 && totalAssignments >= 1,
      `Module 7: Repository healthy (${totalMaterials} materials, ${totalAssignments} assignments)`
    );

  } catch (err) {
    console.error('❌ Test execution error:', err);
    failed++;
  } finally {
    // Non-destructive cleanup of test artifacts
    console.log('\n--- Section 8: Safe Non-Destructive Cleanup ---');
    if (cleanupNoticeIds.length > 0) {
      await Notice.deleteMany({ _id: { $in: cleanupNoticeIds } });
      console.log(`🧹 Cleaned up ${cleanupNoticeIds.length} test notices.`);
    }
    // Clean up notifications linked to cleaned notices or created for test
    await Notification.deleteMany({
      $or: [
        { _id: { $in: cleanupNotificationIds } },
        { title: { $regex: /VTU Odd Semester|Mini-Project|Heavy Rain Alert/i } },
      ],
    });
    console.log('🧹 Cleaned up test notifications.');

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
    console.log(`   STEP 8.2 TEST SUMMARY: ${passed} PASSED | ${failed} FAILED`);
    console.log('================================================================\n');

    if (failed > 0) process.exit(1);
  }
}

runStep8_2BackendSuite();
