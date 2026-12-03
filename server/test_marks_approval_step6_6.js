const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const User = require('./models/User');
const Course = require('./models/Course');
const InternalAssessment = require('./models/InternalAssessment');

const JWT_SECRET = process.env.JWT_SECRET || 'your-default-jwt-secret-key-change-in-production';
const BASE_URL = 'http://localhost:5000/api';

async function runStep66Tests() {
  console.log('\n================================================================');
  console.log('   CAMPUS360 - MODULE 6 STEP 6.6: HOD APPROVAL & SCRUTINY TESTS  ');
  console.log('   Scrutiny, Audit Trails, Rejection Feedback & CIE Analytics    ');
  console.log('================================================================\n');

  await mongoose.connect(process.env.MONGODB_URI);
  console.log('🔌 Connected to MongoDB Atlas for Step 6.6 Verification.');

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

  try {
    // 1. Fetch Users & Generate Auth Tokens
    const hodCse = await User.findOne({ email: 'hod.cse@sdit.ac.in' });
    const facultyAnitha = await User.findOne({ email: 'anitha.faculty@sdit.ac.in' });
    const studentRahul = await User.findOne({ email: 'rahul.student@sdit.ac.in' });
    const adminUser = await User.findOne({ role: 'admin' });

    assert(hodCse && facultyAnitha && studentRahul && adminUser, 'All test actors present in database');

    const hodToken = jwt.sign({ id: hodCse._id, role: hodCse.role, department: hodCse.department }, JWT_SECRET);
    const facultyToken = jwt.sign({ id: facultyAnitha._id, role: facultyAnitha.role, department: facultyAnitha.department }, JWT_SECRET);
    const studentToken = jwt.sign({ id: studentRahul._id, role: studentRahul.role, department: studentRahul.department }, JWT_SECRET);
    const adminToken = jwt.sign({ id: adminUser._id, role: adminUser.role }, JWT_SECRET);

    console.log('\n📊 [TEST SUITE 1] Department CIE Analytics Register (/api/marks/department-analytics):');
    const analyticsRes = await fetch(`${BASE_URL}/marks/department-analytics?department=CSE&semester=5&academicYear=2026-2027`, {
      headers: { Authorization: `Bearer ${hodToken}` }
    });
    const analyticsData = await analyticsRes.json();
    assert(analyticsRes.status === 200 && analyticsData.success === true, 'HOD successfully fetches department CIE analytics (200 OK)');
    assert(analyticsData.summary && typeof analyticsData.summary.averageCie === 'number', 'Summary contains average CIE');
    assert(Array.isArray(analyticsData.courseBreakdown) && analyticsData.courseBreakdown.length > 0, 'Breakdown lists course offerings in CSE Sem 5');

    const firstCourse = analyticsData.courses ? analyticsData.courses[0] : analyticsData.courseBreakdown[0];
    assert(firstCourse.courseCode && (firstCourse.courseName || firstCourse.name), `Course metadata loaded: ${firstCourse.courseCode} - ${firstCourse.courseName || firstCourse.name}`);
    assert(typeof firstCourse.highestScore === 'number' && typeof firstCourse.lowestScore === 'number', 'High & Low scores are calculated for scrutiny');

    console.log('\n🔒 [TEST SUITE 2] Role-Based Access Control on Department Analytics:');
    const studentAnalyticsRes = await fetch(`${BASE_URL}/marks/department-analytics?department=CSE&semester=5`, {
      headers: { Authorization: `Bearer ${studentToken}` }
    });
    assert(studentAnalyticsRes.status === 403, 'Student is forbidden from viewing department analytics (403 Forbidden)');

    const adminAnalyticsRes = await fetch(`${BASE_URL}/marks/department-analytics?department=CSE&semester=5`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert(adminAnalyticsRes.status === 200, 'Admin can view institution-wide / cross-department analytics (200 OK)');

    console.log('\n🔍 [TEST SUITE 3] Assessment Sheet Scrutiny & Anomaly Detection:');
    // Find an assessment sheet
    const testSheet = await InternalAssessment.findOne({ department: 'CSE', semester: 5 }).populate('course');
    assert(testSheet !== null, 'Found assessment sheet for scrutiny verification');

    const sheetRes = await fetch(`${BASE_URL}/marks/sheet?sheetId=${testSheet._id}`, {
      headers: { Authorization: `Bearer ${hodToken}` }
    });
    const sheetData = await sheetRes.json();
    assert(sheetRes.status === 200 && sheetData.success === true, 'HOD can fetch detailed assessment sheet via sheetId');
    const sheetDoc = sheetData.data || sheetData.sheet;
    assert(Array.isArray(sheetDoc.entries), 'Assessment sheet provides full student entries roster');
    assert(Array.isArray(sheetDoc.auditLog), 'Assessment sheet provides historical audit log');

    console.log('\n⚖️ [TEST SUITE 4] HOD Approval & Rejection Workflow:');
    // Ensure sheet is submitted
    testSheet.status = 'submitted';
    testSheet.auditLog.push({
      action: 'SUBMITTED_TO_HOD',
      performedBy: facultyAnitha._id,
      role: 'faculty',
      remarks: 'Submitted for verification',
      timestamp: new Date()
    });
    await testSheet.save();

    // 1. HOD rejects with reason
    const rejectRes = await fetch(`${BASE_URL}/marks/reject`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hodToken}` },
      body: JSON.stringify({
        assessmentId: testSheet._id,
        rejectionReason: 'Assignment 2 marks incomplete for roll 33. Please re-verify.'
      })
    });
    const rejectData = await rejectRes.json();
    assert(rejectRes.status === 200 && rejectData.success === true, 'HOD can reject submitted marks with feedback remarks');

    const rejectedDoc = await InternalAssessment.findById(testSheet._id);
    assert(rejectedDoc.status === 'draft', 'Rejection transitions status back to draft for faculty corrections');
    assert(rejectedDoc.rejectionReason.includes('Assignment 2 marks incomplete'), 'Rejection reason is recorded');
    const latestAuditReject = rejectedDoc.auditLog[rejectedDoc.auditLog.length - 1];
    assert(latestAuditReject.action === 'REJECTED_BY_HOD', 'Audit log records REJECTED_BY_HOD action');

    // 2. Faculty re-submits
    const submitRes = await fetch(`${BASE_URL}/marks/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${facultyToken}` },
      body: JSON.stringify({ assessmentId: testSheet._id })
    });
    const submitData = await submitRes.json();
    assert(submitRes.status === 200 && submitData.success === true, 'Faculty can re-submit after addressing HOD feedback');

    // 3. Student tries to approve (unauthorized test)
    const unauthorizedApprove = await fetch(`${BASE_URL}/marks/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${studentToken}` },
      body: JSON.stringify({ assessmentId: testSheet._id })
    });
    assert(unauthorizedApprove.status === 403, 'Student cannot approve marks (403 Forbidden)');

    // 4. HOD approves sheet
    const approveRes = await fetch(`${BASE_URL}/marks/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hodToken}` },
      body: JSON.stringify({ assessmentId: testSheet._id })
    });
    const approveData = await approveRes.json();
    assert(approveRes.status === 200 && approveData.success === true, 'HOD can officially approve verified marks');

    const approvedDoc = await InternalAssessment.findById(testSheet._id);
    assert(approvedDoc.status === 'approved', 'Status successfully changed to approved');

    // 5. HOD publishes approved marks
    const publishRes = await fetch(`${BASE_URL}/marks/publish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hodToken}` },
      body: JSON.stringify({ assessmentId: testSheet._id })
    });
    const publishData = await publishRes.json();
    assert(publishRes.status === 200 && publishData.success === true, 'HOD can publish approved marks to student portal');

    const publishedDoc = await InternalAssessment.findById(testSheet._id);
    assert(publishedDoc.status === 'published', 'Assessment sheet status updated to published');

    console.log('\n================================================================');
    console.log('              STEP 6.6 VERIFICATION TEST REPORT                ');
    console.log('================================================================');
    console.log(`  Total Tests Run : ${passed + failed}`);
    console.log(`  Passed Tests    : ${passed} ✅`);
    console.log(`  Failed Tests    : ${failed} ${failed > 0 ? '❌' : ''}`);
    console.log(`  Success Rate    : ${((passed / (passed + failed)) * 100).toFixed(1)}%`);
    console.log('================================================================\n');

  } catch (err) {
    console.error('Test execution error:', err);
    failed++;
  } finally {
    await mongoose.disconnect();
    process.exit(failed > 0 ? 1 : 0);
  }
}

runStep66Tests();
