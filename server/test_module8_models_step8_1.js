const mongoose = require('mongoose');
const path = require('path');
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

async function runStep8_1ModelTests() {
  console.log('\n================================================================');
  console.log('   CAMPUS360 - MODULE 8 STEP 8.1: DATABASE MODELS VERIFICATION ');
  console.log('   Notice & Notification Schemas, Targeting, Expiry & Indexes   ');
  console.log('================================================================\n');

  await mongoose.connect(process.env.MONGODB_URI);
  console.log('🔌 Connected to MongoDB Atlas for Step 8.1 Verification.\n');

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

  try {
    // -------------------------------------------------------------
    // 0. Base Actors Setup
    // -------------------------------------------------------------
    const admin = await User.findOne({ role: 'admin' });
    const hodCse = await User.findOne({ email: 'hod.cse@sdit.ac.in' });
    const faculty = await User.findOne({ email: 'anitha.faculty@sdit.ac.in' });
    const studentRahul = await User.findOne({ email: 'rahul.student@sdit.ac.in' });
    const studentDemoTwo = await User.findOne({ email: 'student001@example.test' });

    assert(admin && hodCse && faculty && studentRahul && studentDemoTwo, 'Core user actors present in database');

    // -------------------------------------------------------------
    // 1. Notice Schema Validation & Enums
    // -------------------------------------------------------------
    console.log('\n--- Section 1: Notice Schema Validation & Category Enums ---');

    // Test A: Create Valid Notice
    const validNotice = new Notice({
      title: 'VTU Odd Semester Examination Schedule 2026-2027',
      content: 'Official timetable for 5th semester B.E. examinations has been released by VTU Belagavi.',
      category: 'examination',
      priority: 'high',
      isPinned: true,
      targetRoles: ['student', 'faculty'],
      targetDepartments: ['CSE', 'ISE'],
      targetSemesters: [5],
      targetSections: ['A'],
      publishedBy: admin._id,
      attachments: [
        {
          fileName: 'vtu_exam_timetable_nov2026.pdf',
          originalName: 'VTU_Exam_Timetable_Nov2026.pdf',
          fileUrl: '/uploads/notices/vtu_exam_timetable_nov2026.pdf',
          fileSize: 450000,
          mimeType: 'application/pdf',
        },
      ],
    });
    await validNotice.save();
    cleanupNoticeIds.push(validNotice._id);
    assert(validNotice._id, 'Valid notice document successfully created & saved');
    assert(validNotice.category === 'examination' && validNotice.priority === 'high', 'Category & priority properly stored');
    assert(validNotice.attachments.length === 1, 'Notice attachments subdocument saved');

    // Test B: Invalid Category Enum Rejection
    let categoryErrorThrown = false;
    try {
      const badCategoryNotice = new Notice({
        title: 'Invalid Category Notice',
        content: 'Content here',
        category: 'unsupported_category_xyz',
        publishedBy: admin._id,
      });
      await badCategoryNotice.validate();
    } catch (err) {
      categoryErrorThrown = true;
    }
    assert(categoryErrorThrown, 'Rejects invalid category enum with ValidationError');

    // Test C: Invalid Semester Range Rejection
    let semErrorThrown = false;
    try {
      const badSemNotice = new Notice({
        title: 'Invalid Semester Notice',
        content: 'Content here',
        targetSemesters: [10], // VTU B.E. has max 8 semesters
        publishedBy: admin._id,
      });
      await badSemNotice.validate();
    } catch (err) {
      semErrorThrown = true;
    }
    assert(semErrorThrown, 'Rejects semester out of bounds (1-8) with ValidationError');

    // -------------------------------------------------------------
    // 2. Audience Scoping & Target Matching Logic
    // -------------------------------------------------------------
    console.log('\n--- Section 2: Audience Targeting Matrix & Scoping Helper ---');

    // Notice 1: Campus-wide broadcast
    const campusWideNotice = new Notice({
      title: 'Annual College Cultural Fest - Sambhrama 2026',
      content: 'All departments and faculty are invited to attend Sambhrama 2026.',
      category: 'event',
      targetRoles: ['all'],
      targetDepartments: ['ALL'],
      publishedBy: admin._id,
    });

    assert(Notice.isUserTargeted(campusWideNotice, studentRahul), 'Campus-wide notice matches Rahul (Student)');
    assert(Notice.isUserTargeted(campusWideNotice, faculty), 'Campus-wide notice matches Anitha (Faculty)');
    assert(Notice.isUserTargeted(campusWideNotice, hodCse), 'Campus-wide notice matches HOD (CSE)');

    // Notice 2: CSE Department Only
    const cseOnlyNotice = new Notice({
      title: 'Department of CSE: Hackathon 2026',
      content: 'Hackathon open for CSE students and faculty.',
      category: 'academic',
      targetRoles: ['student', 'faculty'],
      targetDepartments: ['CSE'],
      publishedBy: hodCse._id,
    });

    assert(Notice.isUserTargeted(cseOnlyNotice, studentRahul), 'CSE notice matches Rahul (CSE Student)');
    assert(Notice.isUserTargeted(cseOnlyNotice, faculty), 'CSE notice matches Anitha (CSE Faculty)');

    // Notice 3: CSE Sem 5 Section A Only
    const targetedClassNotice = new Notice({
      title: 'CSE Sem 5 Sec A Lab Schedule Adjustment',
      content: 'DBMS laboratory moved to Friday afternoon.',
      category: 'academic',
      targetRoles: ['student'],
      targetDepartments: ['CSE'],
      targetSemesters: [5],
      targetSections: ['A'],
      publishedBy: faculty._id,
    });

    assert(Notice.isUserTargeted(targetedClassNotice, studentRahul), 'Class-specific notice matches Rahul (CSE Sem 5 Sec A)');

    // Artificial User for non-matching check: ECE Student
    const eceStudent = {
      role: 'student',
      department: 'ECE',
      semester: 3,
      section: 'B',
    };
    assert(!Notice.isUserTargeted(targetedClassNotice, eceStudent), 'Class-specific notice correctly excludes non-matching ECE student');

    // Test Query Builder Method
    const rahulQuery = Notice.buildTargetQuery(studentRahul);
    assert(rahulQuery.$and && rahulQuery.$and.length >= 2, 'Notice.buildTargetQuery creates structured $and query for student');

    // -------------------------------------------------------------
    // 3. Notice Expiration & Archival Engine
    // -------------------------------------------------------------
    console.log('\n--- Section 3: Notice Expiration & Auto-Archival Engine ---');

    const pastDate = new Date();
    pastDate.setDate(pastDate.getDate() - 2); // 2 days ago

    const expiredNotice = new Notice({
      title: 'Past Notice: Campus Blood Donation Camp 2026',
      content: 'Expired event announcement.',
      category: 'event',
      publishedBy: admin._id,
      expiresAt: pastDate,
      status: 'published',
    });
    await expiredNotice.save();
    cleanupNoticeIds.push(expiredNotice._id);

    // Pre-save hook test: saving notice past expiresAt sets status to 'archived'
    assert(expiredNotice.status === 'archived', 'Pre-save hook automatically archives notices with past expiresAt');
    assert(expiredNotice.isExpired === true, 'Virtual isExpired returns true for past expiry notice');
    assert(expiredNotice.isActive === false, 'Virtual isActive returns false for expired notice');

    // Static method test: archiveExpiredNotices
    const batchResult = await Notice.archiveExpiredNotices();
    assert(batchResult !== null, 'Notice.archiveExpiredNotices() executes batch archival');

    // -------------------------------------------------------------
    // 4. Notification Schema & Functionality
    // -------------------------------------------------------------
    console.log('\n--- Section 4: Notification Schema & Anti-Duplication ---');

    // Test A: Create Valid Notification
    const validNotification = new Notification({
      recipient: studentRahul._id,
      sender: faculty._id,
      title: 'Assignment Graded: Normalization 3NF',
      message: 'Your DBMS assignment submission has been evaluated. Score: 19/20.',
      type: 'assignment',
      link: '/assignments',
      dedupKey: `assignment_grade_dbms_${studentRahul._id}`,
    });
    await validNotification.save();
    cleanupNotificationIds.push(validNotification._id);
    assert(validNotification._id, 'Notification document saved successfully');
    assert(validNotification.isRead === false, 'New notification defaults to isRead = false');

    // Test B: Read Receipt Hook
    validNotification.isRead = true;
    await validNotification.save();
    assert(validNotification.readAt instanceof Date, 'Marking isRead = true automatically stamps readAt timestamp');

    // Test C: Unread Count Static Helper
    const unreadNoticeAlert = new Notification({
      recipient: studentRahul._id,
      sender: null, // System alert
      title: 'New College Circular Published',
      message: 'Please review the updated holiday circular.',
      type: 'notice',
      isRead: false,
    });
    await unreadNoticeAlert.save();
    cleanupNotificationIds.push(unreadNoticeAlert._id);

    const unreadCount = await Notification.getUnreadCount(studentRahul._id);
    assert(unreadCount >= 1, `Notification.getUnreadCount returns correct count (${unreadCount})`);

    // Test D: Anti-Duplication / Idempotency Constraint
    let dupKeyRejected = false;
    try {
      const duplicateAlert = new Notification({
        recipient: studentRahul._id,
        sender: faculty._id,
        title: 'Assignment Graded: Duplicate Attempt',
        message: 'Duplicate alert message.',
        type: 'assignment',
        dedupKey: `assignment_grade_dbms_${studentRahul._id}`, // Exact duplicate dedupKey for same recipient
      });
      await duplicateAlert.save();
      cleanupNotificationIds.push(duplicateAlert._id);
    } catch (err) {
      if (err.code === 11000) {
        dupKeyRejected = true;
      }
    }
    assert(dupKeyRejected, 'Compound index on { recipient: 1, dedupKey: 1 } blocks duplicate notifications (Error 11000)');

    // -------------------------------------------------------------
    // 5. Database Indexes Verification
    // -------------------------------------------------------------
    console.log('\n--- Section 5: Database Indexes Verification ---');

    await Notice.syncIndexes();
    await Notification.syncIndexes();

    const noticeIndexes = await Notice.collection.indexes();
    const noticeIndexNames = noticeIndexes.map((idx) => idx.name);
    assert(
      noticeIndexNames.some((n) => n.includes('status_1_isPinned_-1_publishedAt_-1')),
      'Notice collection contains status + isPinned + publishedAt compound index'
    );
    assert(
      noticeIndexNames.some((n) => n.includes('targetDepartments_1_status_1')),
      'Notice collection contains targetDepartments + status index'
    );
    assert(
      noticeIndexNames.some((n) => n.includes('targetRoles_1_status_1')),
      'Notice collection contains targetRoles + status index'
    );

    const notificationIndexes = await Notification.collection.indexes();
    const notifIndexNames = notificationIndexes.map((idx) => idx.name);
    assert(
      notifIndexNames.some((n) => n.includes('recipient_1_isRead_1_createdAt_-1')),
      'Notification collection contains recipient + isRead + createdAt compound index'
    );
    assert(
      notifIndexNames.some((n) => n.includes('recipient_1_dedupKey_1')),
      'Notification collection contains recipient + dedupKey unique index'
    );

    // -------------------------------------------------------------
    // 6. Platform Compatibility (Modules 1–7 Intact)
    // -------------------------------------------------------------
    console.log('\n--- Section 6: Previous Modules 1–7 Compatibility ---');

    const userCount = await User.countDocuments();
    assert(userCount >= 5, `Module 1 & 2: User directory intact (${userCount} accounts)`);

    const courseCount = await Course.countDocuments();
    assert(courseCount >= 4, `Module 3: Course catalog intact (${courseCount} courses)`);

    const timetableCount = await Timetable.countDocuments();
    assert(timetableCount >= 1, `Module 4: Timetables intact (${timetableCount} schedules)`);

    const attendanceCount = await Attendance.countDocuments();
    assert(attendanceCount >= 1, `Module 5: Attendance records intact (${attendanceCount} records)`);

    const iaCount = await InternalAssessment.countDocuments();
    assert(iaCount >= 1, `Module 6: CIE marks records intact (${iaCount} sheets)`);

    const materialCount = await Material.countDocuments();
    const assignmentCount = await Assignment.countDocuments();
    assert(
      materialCount >= 1 && assignmentCount >= 1,
      `Module 7: Repository intact (${materialCount} materials, ${assignmentCount} assignments)`
    );

  } catch (err) {
    console.error('❌ Step 8.1 Test Error:', err);
    failed++;
  } finally {
    // Non-destructive cleanup of test artifacts
    console.log('\n--- Section 7: Safe Non-Destructive Cleanup ---');
    if (cleanupNoticeIds.length > 0) {
      await Notice.deleteMany({ _id: { $in: cleanupNoticeIds } });
      console.log(`🧹 Cleaned up ${cleanupNoticeIds.length} test notices.`);
    }
    if (cleanupNotificationIds.length > 0) {
      await Notification.deleteMany({ _id: { $in: cleanupNotificationIds } });
      console.log(`🧹 Cleaned up ${cleanupNotificationIds.length} test notifications.`);
    }

    await mongoose.disconnect();
    console.log('\n================================================================');
    console.log(`   STEP 8.1 SUMMARY: ${passed} PASSED | ${failed} FAILED`);
    console.log('================================================================\n');

    if (failed > 0) process.exit(1);
  }
}

runStep8_1ModelTests();
