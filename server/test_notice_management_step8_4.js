const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const User = require('./models/User');
const Notice = require('./models/Notice');
const Notification = require('./models/Notification');
const { UPLOADS_BASE_DIR } = require('./middleware/uploadMiddleware');

const JWT_SECRET = process.env.JWT_SECRET || 'your-default-jwt-secret-key-change-in-production';
const BASE_URL = 'http://localhost:5000/api';

async function runStep8_4NoticeManagementSuite() {
  console.log('\n================================================================');
  console.log('   CAMPUS360 - STEP 8.4: NOTICE MANAGEMENT INTERFACE VERIFY     ');
  console.log('   Publisher Portal, Circular Forms, Pinned Banners & Scrutiny  ');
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
    // 0. Base Actors Setup
    // -------------------------------------------------------------
    const admin = await User.findOne({ role: 'admin' });
    const hodCse = await User.findOne({ email: 'hod.cse@sdit.ac.in' });
    const faculty = await User.findOne({ email: 'anitha.faculty@sdit.ac.in' });
    const student = await User.findOne({ email: 'rahul.student@sdit.ac.in' });

    assert(admin && hodCse && faculty && student, 'Actors identified for NoticeManagement tests');

    const adminToken = jwt.sign(
      { id: admin._id, role: admin.role, department: admin.department },
      JWT_SECRET
    );
    const hodToken = jwt.sign(
      { id: hodCse._id, role: hodCse.role, department: hodCse.department },
      JWT_SECRET
    );
    const facultyToken = jwt.sign(
      { id: faculty._id, role: faculty.role, department: faculty.department },
      JWT_SECRET
    );
    const studentToken = jwt.sign(
      {
        id: student._id,
        role: student.role,
        department: student.department,
        semester: student.semester,
        section: student.section,
      },
      JWT_SECRET
    );

    // -------------------------------------------------------------
    // 1. Notice Management Table Query & Scoping
    // -------------------------------------------------------------
    console.log('\n--- Section 1: Dashboard Listing & Role Scoping ---');

    // Admin queries all notices for management table
    const resAdminList = await fetch(`${BASE_URL}/notices?status=ALL`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const adminListData = await resAdminList.json();
    assert(
      resAdminList.status === 200 && adminListData.success,
      'Admin fetches full circulars repository for NoticeManagement table'
    );
    assert(adminListData.data.length >= 8, `Admin repository contains ${adminListData.data.length} notices`);

    // HOD queries notice management list (filtered to their department)
    const resHodList = await fetch(`${BASE_URL}/notices?department=CSE`, {
      headers: { Authorization: `Bearer ${hodToken}` },
    });
    const hodListData = await resHodList.json();
    assert(
      resHodList.status === 200 && hodListData.success,
      'HOD fetches department-scoped notice management list'
    );

    // -------------------------------------------------------------
    // 2. Compose New Circular Workflow (NoticeManagement Form)
    // -------------------------------------------------------------
    console.log('\n--- Section 2: Compose & Publish Circular Form Submission ---');

    const form = new FormData();
    form.append('title', 'Step 8.4 Verification: Annual SDIT Sports Meet 2026');
    form.append(
      'content',
      'The Annual Athletic Meet will be held at SDIT Grounds. All department teams must submit athlete rosters.'
    );
    form.append('category', 'sports');
    form.append('priority', 'urgent');
    form.append('isPinned', 'true');
    form.append('targetRoles', 'all');
    form.append('targetDepartments', 'ALL');
    form.append('effectiveDate', new Date().toISOString().split('T')[0]);

    const sportsBlob = new Blob(['%PDF-1.4 SDIT Sports Schedule 2026 Content'], { type: 'application/pdf' });
    form.append('files', sportsBlob, 'Sports_Schedule_2026.pdf');

    const resCreate = await fetch(`${BASE_URL}/notices`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: form,
    });
    const createData = await resCreate.json();
    assert(resCreate.status === 201 && createData.success, 'New circular created via NoticeManagement form (HTTP 201)');
    const createdNotice = createData.data;
    if (createdNotice?._id) cleanupNoticeIds.push(createdNotice._id);

    assert(createdNotice.isPinned === true, 'Notice is correctly pinned to the top of boards');
    assert(createdNotice.priority === 'urgent', 'Urgent priority banner correctly attached');
    assert(createdNotice.attachments?.length === 1, 'Attached PDF document stored successfully');

    // -------------------------------------------------------------
    // 3. Edit Circular Workflow
    // -------------------------------------------------------------
    console.log('\n--- Section 3: Notice Editing & Status Transition ---');

    const resEdit = await fetch(`${BASE_URL}/notices/${createdNotice._id}`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: 'Step 8.4 Verification: Annual SDIT Sports Meet 2026 [RESCHEDULED]',
        priority: 'high',
      }),
    });
    const editData = await resEdit.json();
    assert(
      resEdit.status === 200 && editData.data?.title.includes('[RESCHEDULED]'),
      'Notice successfully edited and updated in database'
    );
    assert(editData.data?.priority === 'high', 'Priority level updated to high');

    // -------------------------------------------------------------
    // 4. Archival & Deletion Workflow
    // -------------------------------------------------------------
    console.log('\n--- Section 4: Notice Archival & Deletion Actions ---');

    // Archive notice
    const resArchive = await fetch(`${BASE_URL}/notices/${createdNotice._id}`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ status: 'archived' }),
    });
    const archiveData = await resArchive.json();
    assert(archiveData.data?.status === 'archived', 'Notice status transitioned to "archived"');

    // Delete notice
    const resDelete = await fetch(`${BASE_URL}/notices/${createdNotice._id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const deleteData = await resDelete.json();
    assert(resDelete.status === 200 && deleteData.success, 'Notice deleted successfully via management portal');

    // Confirm notice is gone from DB
    const checkDeleted = await Notice.findById(createdNotice._id);
    assert(!checkDeleted, 'Notice confirmed removed from MongoDB');

    // -------------------------------------------------------------
    // 5. Security & Permission Bounds
    // -------------------------------------------------------------
    console.log('\n--- Section 5: Role Permissions & Access Control ---');

    // Student attempting to create notice -> 403 Forbidden
    const resStudentAttempt = await fetch(`${BASE_URL}/notices`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${studentToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title: 'Hack', content: 'Unauthorized' }),
    });
    assert(resStudentAttempt.status === 403, 'Students strictly forbidden from publishing notices (HTTP 403)');

  } catch (err) {
    console.error('❌ Test execution error:', err);
    failed++;
  } finally {
    // Non-destructive cleanup of test artifacts
    console.log('\n--- Section 6: Non-Destructive Cleanup ---');
    if (cleanupNoticeIds.length > 0) {
      await Notice.deleteMany({ _id: { $in: cleanupNoticeIds } });
      console.log(`🧹 Cleaned up ${cleanupNoticeIds.length} test notices.`);
    }
    await Notification.deleteMany({
      title: { $regex: /Sports Meet 2026/i },
    });
    console.log('🧹 Cleaned up temporary test notifications.');

    for (const f of cleanupDiskFiles) {
      if (fs.existsSync(f)) {
        try {
          fs.unlinkSync(f);
        } catch (_) {}
      }
    }

    await mongoose.disconnect();
    console.log('\n================================================================');
    console.log(`   TEST SUMMARY: ${passed} PASSED | ${failed} FAILED`);
    console.log('================================================================\n');

    if (failed > 0) process.exit(1);
  }
}

runStep8_4NoticeManagementSuite();
