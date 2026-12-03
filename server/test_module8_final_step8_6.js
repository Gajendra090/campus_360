/**
 * test_module8_final_step8_6.js
 * Comprehensive Final Integration Audit & Security Verification Suite for Module 8
 * Shree Devi Institute of Technology (SDIT), Mangalore
 */

const mongoose = require('mongoose');
const path = require('path');
const dotenv = require('dotenv');
const jwt = require('jsonwebtoken');
const fs = require('fs');

dotenv.config({ path: path.join(__dirname, '.env') });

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

async function runStep86ComprehensiveAudit() {
  console.log('\n================================================================');
  console.log('   CAMPUS360 - STEP 8.6: FINAL INTEGRATION AUDIT & SECURITY     ');
  console.log('   Emergency Alerts, Audit Trail, Scrutiny & E2E Verification   ');
  console.log('================================================================\n');

  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('🔌 Connected to MongoDB Atlas.\n');

    // 1. Fetch SDIT Test Personas
    const adminUser = await User.findOne({ email: 'admin@sdit.ac.in' });
    const hodCse = await User.findOne({ email: 'hod.cse@sdit.ac.in' });
    const facultyUser = await User.findOne({ email: 'anitha.faculty@sdit.ac.in' });
    const studentUser = await User.findOne({ email: 'rahul.student@sdit.ac.in' });

    assert(adminUser && hodCse && facultyUser && studentUser, 'All 4 standard SDIT actors verified (Admin, HOD, Faculty, Student)');

    const adminToken = jwt.sign({ id: adminUser._id, role: adminUser.role, email: adminUser.email }, JWT_SECRET, { expiresIn: '1h' });
    const hodToken = jwt.sign({ id: hodCse._id, role: hodCse.role, email: hodCse.email }, JWT_SECRET, { expiresIn: '1h' });
    const facultyToken = jwt.sign({ id: facultyUser._id, role: facultyUser.role, email: facultyUser.email }, JWT_SECRET, { expiresIn: '1h' });
    const studentToken = jwt.sign({ id: studentUser._id, role: studentUser.role, email: studentUser.email }, JWT_SECRET, { expiresIn: '1h' });

    console.log('\n--- Section 1: Emergency Alerts & Audience Scoping ---');

    // Fetch urgent alerts as student
    const urgentStudentRes = await fetch(`${API_BASE}/notices?priority=urgent`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    const urgentStudentData = await urgentStudentRes.json();
    assert(urgentStudentRes.status === 200 && urgentStudentData.success === true, 'Student retrieves active urgent emergency alerts');

    const allStudentUrgent = urgentStudentData.data.every(n => n.priority === 'urgent');
    assert(allStudentUrgent, 'All returned items strictly carry priority="urgent"');

    // Ensure student only sees urgent notices scoped to student/all and CSE/ALL
    const scopedToStudent = urgentStudentData.data.every(n => {
      const roleOk = n.targetRoles.includes('all') || n.targetRoles.includes('student');
      const deptOk = n.targetDepartments.includes('ALL') || n.targetDepartments.includes('CSE');
      return roleOk && deptOk;
    });
    assert(scopedToStudent, 'Urgent emergency alerts are strictly audience-scoped to Student persona and CSE/ALL');

    console.log('\n--- Section 2: Publisher Audit Trail & Scrutiny ---');

    // 1. Admin creates a new notice
    const createRes = await fetch(`${API_BASE}/notices`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({
        title: 'Step 8.6 Audit Trail Test Notice - Monsoon Advisory',
        content: 'Official administrative emergency alert for cyclone preparedness and heavy downpours.',
        category: 'urgent_alert',
        priority: 'urgent',
        targetRoles: ['all'],
        targetDepartments: ['ALL'],
        status: 'published'
      })
    });
    const createData = await createRes.json();
    assert(createRes.status === 201 && createData.success === true, 'Admin publishes emergency circular with audit logging');
    const testNoticeId = createData.data._id;

    // Verify initial audit log entry
    const createdNoticeDoc = await Notice.findById(testNoticeId);
    assert(createdNoticeDoc.auditLog && createdNoticeDoc.auditLog.length >= 1, 'Notice schema persists auditLog subdocument array');
    assert(createdNoticeDoc.auditLog[0].action === 'published', 'Initial audit action recorded as "published"');
    assert(createdNoticeDoc.auditLog[0].performedBy.toString() === adminUser._id.toString(), 'Audit performedBy accurately matches Admin user ID');

    // 2. Admin edits notice (pins notice and modifies title)
    const updateRes = await fetch(`${API_BASE}/notices/${testNoticeId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`
      },
      body: JSON.stringify({
        title: 'Step 8.6 Audit Trail Test Notice - Monsoon Advisory (REVISED)',
        isPinned: true
      })
    });
    const updateData = await updateRes.json();
    assert(updateRes.status === 200 && updateData.success === true, 'Admin updates notice and pins it to top');

    // Verify updated audit log entries
    const updatedNoticeDoc = await Notice.findById(testNoticeId);
    assert(updatedNoticeDoc.auditLog.length >= 2, `Audit trail appended revision event (Entries count: ${updatedNoticeDoc.auditLog.length})`);
    const latestAudit = updatedNoticeDoc.auditLog[updatedNoticeDoc.auditLog.length - 1];
    assert(latestAudit.action === 'pinned' || latestAudit.action === 'updated', 'Audit trail records pinning/update action');
    assert(latestAudit.details.includes('pinned') || latestAudit.details.includes('Title'), 'Audit details specify modified attributes');

    // 3. Test Scrutiny Endpoint GET /api/notices/:id/audit-trail
    const adminAuditRes = await fetch(`${API_BASE}/notices/${testNoticeId}/audit-trail`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    const adminAuditData = await adminAuditRes.json();
    assert(adminAuditRes.status === 200 && adminAuditData.success === true, 'Admin successfully accesses notice audit trail');
    assert(Array.isArray(adminAuditData.data.auditLog), 'Audit trail returned with detailed event timeline');
    assert(adminAuditData.data.auditLog[0].performedBy.name === adminUser.name, 'Audit trail populates actor name and credentials');

    // HOD accesses audit trail for campus-wide notice
    const hodAuditRes = await fetch(`${API_BASE}/notices/${testNoticeId}/audit-trail`, {
      headers: { Authorization: `Bearer ${hodToken}` }
    });
    assert(hodAuditRes.status === 200, 'HOD CSE successfully scrutinizes audit trail for campus-wide circular');

    // Student access to audit trail must be blocked (HTTP 403)
    const studentAuditRes = await fetch(`${API_BASE}/notices/${testNoticeId}/audit-trail`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    assert(studentAuditRes.status === 403, 'Role Guard: Student strictly blocked from scrutinizing audit trail (HTTP 403 Forbidden)');

    console.log('\n--- Section 3: Security & Access Boundaries Verification ---');

    // 1. Unauthenticated request to notices
    const unauthRes = await fetch(`${API_BASE}/notices`);
    assert(unauthRes.status === 401, 'Unauthenticated request to notices returns 401 Unauthorized');

    // 2. Student attempts to create a notice
    const studentCreateRes = await fetch(`${API_BASE}/notices`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`
      },
      body: JSON.stringify({
        title: 'Malicious Student Circular',
        content: 'This should be blocked'
      })
    });
    assert(studentCreateRes.status === 403, 'Student blocked from creating notices (HTTP 403 Forbidden)');

    // 3. Student attempts to update notice
    const studentUpdateRes = await fetch(`${API_BASE}/notices/${testNoticeId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${studentToken}`
      },
      body: JSON.stringify({ title: 'Tampered Title' })
    });
    assert(studentUpdateRes.status === 403, 'Student blocked from updating notices (HTTP 403 Forbidden)');

    // 4. Student attempts to delete notice
    const studentDeleteRes = await fetch(`${API_BASE}/notices/${testNoticeId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    assert(studentDeleteRes.status === 403, 'Student blocked from deleting notices (HTTP 403 Forbidden)');

    // 5. Path traversal protection on download endpoint
    const traversalRes = await fetch(`${API_BASE}/notices/download/..%2F..%2Fserver.js`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    assert(traversalRes.status === 403 || traversalRes.status === 404, 'Path traversal attack blocked on download endpoint (HTTP 403/404)');

    console.log('\n--- Section 4: End-to-End Workflow Verification ---');

    // 1. Verify student received notification broadcast from newly created test notice
    const studentNotifsRes = await fetch(`${API_BASE}/notifications?limit=20`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    const studentNotifsData = await studentNotifsRes.json();
    assert(studentNotifsRes.status === 200, 'Student fetches notification drawer');

    const matchingAlert = studentNotifsData.data.find(
      n => (n.notice?._id || n.notice || '').toString() === testNoticeId.toString()
    );
    assert(matchingAlert !== undefined, 'Audience broadcast successfully generated in-app notification for Student Rahul');

    // 2. Check unread count
    const unreadCountRes = await fetch(`${API_BASE}/notifications/unread-count`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    const unreadCountData = await unreadCountRes.json();
    assert(unreadCountRes.status === 200 && typeof unreadCountData.count === 'number', 'Notification bell returns live unread count');
    const initialCount = unreadCountData.count;

    // 3. Mark single notification as read
    if (matchingAlert) {
      const readSingleRes = await fetch(`${API_BASE}/notifications/${matchingAlert._id}/read`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${studentToken}` }
      });
      const readSingleData = await readSingleRes.json();
      assert(readSingleRes.status === 200 && readSingleData.data.isRead === true, 'Student marks notification as read');
    }

    // 4. Mark all as read
    const markAllRes = await fetch(`${API_BASE}/notifications/read-all`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    assert(markAllRes.status === 200, 'Student marks all notifications as read');

    const finalUnreadRes = await fetch(`${API_BASE}/notifications/unread-count`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    const finalUnreadData = await finalUnreadRes.json();
    assert(finalUnreadData.count === 0, 'Notification bell unread count resets to 0');

    // Clean up test notice and associated test notifications
    const deleteRes = await fetch(`${API_BASE}/notices/${testNoticeId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert(deleteRes.status === 200, 'Admin safely cleans up test notice and cascade deletes associated notifications');

    console.log('\n--- Section 5: Full Regression Check (Modules 1–7 Database Integrity) ---');

    const userCount = await User.countDocuments();
    assert(userCount >= 6, `Module 1 & 2: User directory intact (${userCount} users)`);

    const courseCount = await Course.countDocuments();
    assert(courseCount >= 8, `Module 3: Courses catalog intact (${courseCount} courses)`);

    const timetableCount = await Timetable.countDocuments();
    assert(timetableCount >= 3, `Module 4: Timetables intact (${timetableCount} schedules)`);

    const attendanceCount = await Attendance.countDocuments();
    assert(attendanceCount >= 100, `Module 5: Attendance records intact (${attendanceCount} sessions)`);

    const iaCount = await InternalAssessment.countDocuments();
    assert(iaCount >= 4, `Module 6: CIE marks records intact (${iaCount} assessment sheets)`);

    const materialCount = await Material.countDocuments();
    const assignmentCount = await Assignment.countDocuments();
    assert(materialCount >= 10 && assignmentCount >= 4, `Module 7: Repository intact (${materialCount} materials, ${assignmentCount} assignments)`);

    console.log('\n================================================================');
    console.log(` RESULTS: ${passed} PASSED | ${failed} FAILED`);
    console.log('================================================================\n');

    if (failed > 0) {
      process.exit(1);
    } else {
      process.exit(0);
    }
  } catch (err) {
    console.error('Fatal audit error:', err);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
  }
}

runStep86ComprehensiveAudit();
