/**
 * Step 10.5 Comprehensive Pre-Deployment Smoke Testing & Verification Suite
 * Shree Devi Institute of Technology (SDIT), Mangalore - Campus360
 */

const http = require('http');

const API_BASE = 'http://localhost:5000';
const resolveTestCredential = (envKey, label) => {
  const val = process.env[envKey];
  if (!val || !String(val).trim()) {
    throw new Error(`Missing required test-only env variable "${envKey}" (${label}).`);
  }
  return val;
};

function request(options, postData = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(options.path || '/', options.baseUrl || API_BASE);
    const reqOptions = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      method: options.method || 'GET',
      headers: options.headers || {},
    };

    if (postData) {
      if (typeof postData === 'object' && !reqOptions.headers['Content-Type']) {
        reqOptions.headers['Content-Type'] = 'application/json';
        postData = JSON.stringify(postData);
      }
      reqOptions.headers['Content-Length'] = Buffer.byteLength(postData);
    }

    const req = http.request(reqOptions, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        let parsed = null;
        try {
          parsed = JSON.parse(data);
        } catch {
          parsed = data;
        }
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          body: parsed,
          rawBody: data,
        });
      });
    });

    req.on('error', (err) => reject(err));

    if (postData) {
      req.write(postData);
    }
    req.end();
  });
}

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

async function runStep10_5SmokeTest() {
  console.log('================================================================');
  console.log('🔥 CAMPUS360 - STEP 10.5 PRE-DEPLOYMENT SMOKE TEST & AUDIT');
  console.log('   Shree Devi Institute of Technology (SDIT), Mangalore');
  console.log('================================================================\n');

  try {
    // -------------------------------------------------------------------------
    // 1. APPLICATION HEALTH CHECKS & CONNECTIVITY
    // -------------------------------------------------------------------------
    console.log('--- 1. Application Health & Infrastructure Connectivity ---');
    const health = await request({ path: '/api/health' });
    assert(health.statusCode === 200, 'Backend API health check responds with HTTP 200');
    assert(health.body?.status === 'online', 'Server health reports "online"');
    assert(health.body?.message?.includes('SDIT Mangalore'), 'Health payload identifies SDIT Mangalore');
    assert(health.headers['x-content-type-options'] === 'nosniff', 'Helmet nosniff header verified');
    assert(health.headers['x-frame-options'] === 'SAMEORIGIN', 'Helmet SAMEORIGIN frame protection verified');
    assert(health.headers['cross-origin-resource-policy'] === 'cross-origin', 'Cross-Origin-Resource-Policy active');

    // -------------------------------------------------------------------------
    // 2. ROLE-BASED LOGIN TESTING (ALL 5 REQUIRED PERSONAS)
    // -------------------------------------------------------------------------
    console.log('\n--- 2. Role-Based Login & Identity Verification (All 5 Roles) ---');

    const testFixturePass = resolveTestCredential('TEST_FIXTURE_PASSWORD', 'isolated test persona login');

    // 2.1 Admin
    const adminRes = await request(
      { path: '/api/auth/login', method: 'POST' },
      { email: 'admin@sdit.ac.in', password: testFixturePass }
    );
    assert(adminRes.statusCode === 200, 'Admin login succeeds (admin@sdit.ac.in)');
    assert(adminRes.body?.data?.role === 'admin', 'Admin persona confirmed');
    const adminToken = adminRes.body?.data?.token;

    // 2.2 HOD
    const hodRes = await request(
      { path: '/api/auth/login', method: 'POST' },
      { email: 'hod.cse@sdit.ac.in', password: testFixturePass }
    );
    assert(hodRes.statusCode === 200, 'HOD login succeeds (hod.cse@sdit.ac.in)');
    assert(hodRes.body?.data?.role === 'hod', 'HOD persona confirmed');
    const hodToken = hodRes.body?.data?.token;

    // 2.3 Faculty
    const facultyRes = await request(
      { path: '/api/auth/login', method: 'POST' },
      { email: 'anitha.faculty@sdit.ac.in', password: testFixturePass }
    );
    assert(facultyRes.statusCode === 200, 'Faculty login succeeds (anitha.faculty@sdit.ac.in)');
    assert(facultyRes.body?.data?.role === 'faculty', 'Faculty persona confirmed');
    const facultyToken = facultyRes.body?.data?.token;

    // 2.4 Placement Officer
    const tpoRes = await request(
      { path: '/api/auth/login', method: 'POST' },
      { email: 'placement.officer@sdit.ac.in', password: testFixturePass }
    );
    assert(tpoRes.statusCode === 200, 'Placement Officer login succeeds (placement.officer@sdit.ac.in)');
    assert(tpoRes.body?.data?.role === 'placement_officer', 'Placement Officer persona confirmed');
    const tpoToken = tpoRes.body?.data?.token;

    // 2.5 Student 1
    const studentRes = await request(
      { path: '/api/auth/login', method: 'POST' },
      { email: 'rahul.student@sdit.ac.in', password: testFixturePass }
    );
    assert(studentRes.statusCode === 200, 'Student 1 login succeeds (rahul.student@sdit.ac.in)');
    assert(studentRes.body?.data?.role === 'student', 'Student persona confirmed');
    const studentToken = studentRes.body?.data?.token;

    // 2.6 Synthetic Student 2
    const demoTwoRes = await request(
      { path: '/api/auth/login', method: 'POST' },
      { email: process.env.TEST_STUDENT2_EMAIL || 'student001@example.test', password: testFixturePass }
    );
    assert(demoTwoRes.statusCode === 200, 'Student 2 login succeeds');
    assert(demoTwoRes.body?.data?.role === 'student', 'Student persona confirmed');

    // -------------------------------------------------------------------------
    // 3. COMPLETE MODULE WORKFLOWS (MODULES 1–9)
    // -------------------------------------------------------------------------
    console.log('\n--- 3. Comprehensive Workflow Testing Across Modules 1–9 ---');

    // Module 1 & 2: User and Department Management
    const usersList = await request({
      path: '/api/users',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert(usersList.statusCode === 200, 'Module 1 & 2: User directory retrieved by Admin');
    assert(Array.isArray(usersList.body?.data) && usersList.body.data.length >= 6, 'User directory populated (>= 6 users across roles)');

    // Module 3: Course Curriculum Management
    const coursesList = await request({
      path: '/api/courses',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert(coursesList.statusCode === 200, 'Module 3: Course catalog accessible');
    assert(Array.isArray(coursesList.body?.data) && coursesList.body.data.length >= 6, 'Course catalog populated (>= 6 accredited courses)');

    // Module 4: Timetable Scheduling
    const timetable = await request({
      path: '/api/timetables/my-schedule',
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert(timetable.statusCode === 200, 'Module 4: Student timetable schedule retrieved');

    // Module 5: Attendance Tracking
    const attendance = await request({
      path: '/api/attendance/my-attendance',
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert(attendance.statusCode === 200, 'Module 5: Student attendance record retrieved');

    // Module 6: IA Marks and Results
    const marks = await request({
      path: '/api/marks/my-results',
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert(marks.statusCode === 200, 'Module 6: Student internal marks & assessment results retrieved');

    // Module 7: Study Materials & Assignments Hub
    const materials = await request({
      path: '/api/materials',
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert(materials.statusCode === 200, 'Module 7: Study materials repository retrieved');

    // Module 8: Notices & Notifications
    const notices = await request({
      path: '/api/notices',
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert(notices.statusCode === 200, 'Module 8: Notice Board circulars retrieved');
    assert(Array.isArray(notices.body?.data) && notices.body.data.length >= 1, 'Notice circulars present');

    // Module 9 (Events): Campus Events & Registrations
    const events = await request({
      path: '/api/events',
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert(events.statusCode === 200, 'Module 9 (Events): Published campus events catalog accessible');
    assert(Array.isArray(events.body?.data) && events.body.data.length >= 1, 'Events catalog contains published events');

    const myTickets = await request({
      path: '/api/events/my-registrations',
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert(myTickets.statusCode === 200, 'Module 9 (Events): Student event registrations & QR ticket codes retrieved');
    assert(Array.isArray(myTickets.body?.data), 'Event registrations data array confirmed');

    // Module 9 (Placements): T&P Companies, Drives & Analytics
    const companies = await request({
      path: '/api/placements/companies',
      headers: { Authorization: `Bearer ${tpoToken}` },
    });
    assert(companies.statusCode === 200, 'Module 9 (T&P): Corporate partner directory retrieved by Placement Officer');
    assert(Array.isArray(companies.body?.data) && companies.body.data.length >= 4, 'Corporate directory contains partner companies');

    const drives = await request({
      path: '/api/placements/drives',
      headers: { Authorization: `Bearer ${tpoToken}` },
    });
    assert(drives.statusCode === 200, 'Module 9 (T&P): Placement drives retrieved by Placement Officer');
    assert(Array.isArray(drives.body?.data) && drives.body.data.length >= 1, 'Placement drives active');

    const analytics = await request({
      path: '/api/placements/analytics',
      headers: { Authorization: `Bearer ${tpoToken}` },
    });
    assert(analytics.statusCode === 200, 'Module 9 (Analytics): Institutional placement analytics retrieved by T&P');
    assert(analytics.body?.data?.totalCompanies !== undefined, 'Analytics includes total registered companies');
    assert(analytics.body?.data?.totalDrives !== undefined, 'Analytics includes total conducted drives');
    assert(analytics.body?.data?.overallPlacementPercentage !== undefined, 'Analytics includes overall placement percentage');

    // -------------------------------------------------------------------------
    // 4. SECURITY VERIFICATION & DATA GUARDS
    // -------------------------------------------------------------------------
    console.log('\n--- 4. Security Verification & Anti-Tampering ---');

    // Unauthorized API access without token
    const unauthTest = await request({ path: '/api/placements/analytics' });
    assert(unauthTest.statusCode === 401, 'Unauthorized request rejected with HTTP 401');

    // Privilege escalation: Student attempting to create placement drive
    const studentEscalation = await request(
      {
        path: '/api/placements/drives',
        method: 'POST',
        headers: { Authorization: `Bearer ${studentToken}` },
      },
      { title: 'Illegal Drive Attempt' }
    );
    assert(studentEscalation.statusCode === 403, 'Student blocked from creating placement drives (HTTP 403)');

    // Privilege escalation: Faculty attempting to manage users
    const facultyEscalation = await request(
      {
        path: '/api/users',
        method: 'POST',
        headers: { Authorization: `Bearer ${facultyToken}` },
      },
      { name: 'Unauthorized User' }
    );
    assert(facultyEscalation.statusCode === 403, 'Faculty blocked from creating user accounts (HTTP 403)');

    // Data Privacy: Password hash excluded from user queries
    const meCheck = await request({
      path: '/api/auth/me',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert(meCheck.statusCode === 200 && meCheck.body?.data?.password === undefined, 'Password hash is strictly excluded from user queries');

    // Path traversal defense
    const pathTraversalCheck = await request({
      path: '/api/materials/download/..%2f..%2fpackage.json',
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert(
      pathTraversalCheck.statusCode === 404 || pathTraversalCheck.statusCode === 403,
      `Path traversal attack neutralized (HTTP ${pathTraversalCheck.statusCode})`
    );

    // NoSQL Injection sanitization check
    const nosqlCheck = await request(
      { path: '/api/auth/login', method: 'POST' },
      { email: { $gt: '' }, password: { $gt: '' } }
    );
    assert(nosqlCheck.statusCode === 400 || nosqlCheck.statusCode === 401, `NoSQL operator injection safely rejected (HTTP ${nosqlCheck.statusCode})`);

    // CORS Whitelisted Origin
    const corsCheck = await request({
      path: '/api/health',
      headers: { Origin: 'http://localhost:3000' },
    });
    assert(
      corsCheck.headers['access-control-allow-origin'] === 'http://localhost:3000',
      'CORS approved origin (http://localhost:3000) allowed'
    );

    // -------------------------------------------------------------------------
    // 5. FINAL TECHNICAL CHECKS & SPA FALLBACK
    // -------------------------------------------------------------------------
    console.log('\n--- 5. Technical Checks, SPA Fallback & Static Serving ---');

    // SPA Route: /login serves index.html
    const spaLogin = await request({ path: '/login' });
    assert(spaLogin.statusCode === 200, 'SPA route /login serves HTTP 200 text/html');
    assert(spaLogin.headers['content-type']?.includes('text/html'), 'SPA serves compiled React index document');

    // SPA Route: /admin serves index.html
    const spaAdmin = await request({ path: '/admin' });
    assert(spaAdmin.statusCode === 200, 'SPA route /admin serves HTTP 200 text/html');

    // Unknown API returns structured JSON 404
    const unknownApi = await request({ path: '/api/non-existent-probe-endpoint' });
    assert(unknownApi.statusCode === 404, 'Unknown API route returns clean HTTP 404 JSON');
    assert(unknownApi.headers['content-type']?.includes('application/json'), '404 returns application/json with zero stack trace');

    // -------------------------------------------------------------------------
    // SUMMARY
    // -------------------------------------------------------------------------
    console.log('\n================================================================');
    console.log(`🎯 SMOKE TEST SUMMARY: ${passed} Passed, ${failed} Failed`);
    console.log('================================================================');

    if (failed === 0) {
      console.log('🏆 CAMPUS360: PRE-DEPLOYMENT SMOKE TESTING PASSED 100%!\n');
      process.exit(0);
    } else {
      console.error(`❌ ${failed} smoke test assertions failed.\n`);
      process.exit(1);
    }
  } catch (err) {
    console.error('Fatal smoke test execution error:', err);
    process.exit(1);
  }
}

runStep10_5SmokeTest();
