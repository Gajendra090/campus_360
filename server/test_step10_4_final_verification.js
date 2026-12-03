/**
 * Step 10.4 Master End-to-End System Verification Suite
 * Shree Devi Institute of Technology (SDIT), Mangalore - Campus360
 * 
 * Comprehensive Verification across Modules 1–10:
 * - Module 1 & 2: User directory, personas (Admin, HOD, Faculty, Student, Placement Officer)
 * - Module 3: Course curriculum & departments
 * - Module 4: Academic timetable schedules
 * - Module 5: Attendance marking & monitoring
 * - Module 6: Internal marks & assessment sheets
 * - Module 7: Study materials & repository oversight
 * - Module 8: Notice Board circulars & emergency alerts
 * - Module 9: Campus events, QR tickets, check-in, placement drives, applications, interviews & analytics
 * - Module 10: Production hardening (Helmet, Rate Limiter, CORS, MongoSanitize, Centralized Errors, SPA Serving)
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

async function runMasterVerification() {
  console.log('================================================================');
  console.log('🎓 CAMPUS360 - STEP 10.4 MASTER END-TO-END VERIFICATION SUITE');
  console.log('   Shree Devi Institute of Technology (SDIT), Mangalore');
  console.log('================================================================\n');

  try {
    // -------------------------------------------------------------
    // SECTION 1: SYSTEM HEALTH & PRODUCTION CONFIGURATION
    // -------------------------------------------------------------
    console.log('--- Section 1: System Health & Hardened Infrastructure ---');
    const health = await request({ path: '/api/health' });
    assert(health.statusCode === 200, 'Health endpoint responds with HTTP 200 OK');
    assert(health.body?.status === 'online', 'Server reports operational status: online');
    assert(health.body?.message?.includes('SDIT Mangalore'), 'Server brand verified as SDIT Mangalore');
    assert(health.headers['x-content-type-options'] === 'nosniff', 'Helmet nosniff header verified');
    assert(health.headers['x-frame-options'] === 'SAMEORIGIN', 'Helmet SAMEORIGIN frame protection verified');
    assert(health.headers['cross-origin-resource-policy'] === 'cross-origin', 'Cross-Origin-Resource-Policy active');

    // -------------------------------------------------------------
    // SECTION 2: INSTITUTIONAL PERSONAS AUTHENTICATION (ALL 5 ROLES)
    // -------------------------------------------------------------
    console.log('\n--- Section 2: Persona Authentication & Role Verification ---');

    const testFixturePass = resolveTestCredential('TEST_FIXTURE_PASSWORD', 'isolated test persona login');

    // 1. Admin
    const adminAuth = await request(
      { path: '/api/auth/login', method: 'POST' },
      { email: 'admin@sdit.ac.in', password: testFixturePass }
    );
    assert(adminAuth.statusCode === 200, '1. Admin authentication successful');
    assert(adminAuth.body?.data?.role === 'admin', 'Admin role verified');
    const adminToken = adminAuth.body?.data?.token;

    // 2. HOD
    const hodAuth = await request(
      { path: '/api/auth/login', method: 'POST' },
      { email: 'hod.cse@sdit.ac.in', password: testFixturePass }
    );
    assert(hodAuth.statusCode === 200, '2. HOD authentication successful');
    assert(hodAuth.body?.data?.role === 'hod', 'HOD role verified');
    const hodToken = hodAuth.body?.data?.token;

    // 3. Faculty
    const facultyAuth = await request(
      { path: '/api/auth/login', method: 'POST' },
      { email: 'anitha.faculty@sdit.ac.in', password: testFixturePass }
    );
    assert(facultyAuth.statusCode === 200, '3. Faculty authentication successful');
    assert(facultyAuth.body?.data?.role === 'faculty', 'Faculty role verified');
    const facultyToken = facultyAuth.body?.data?.token;

    // 4. Student 1
    const studentAuth = await request(
      { path: '/api/auth/login', method: 'POST' },
      { email: 'rahul.student@sdit.ac.in', password: testFixturePass }
    );
    assert(studentAuth.statusCode === 200, '4. Student 1 authentication successful');
    assert(studentAuth.body?.data?.role === 'student', 'Student role verified');
    const studentToken = studentAuth.body?.data?.token;

    // 5. Synthetic Student 2
    const demoTwoAuth = await request(
      { path: '/api/auth/login', method: 'POST' },
      { email: process.env.TEST_STUDENT2_EMAIL || 'student001@example.test', password: testFixturePass }
    );
    assert(demoTwoAuth.statusCode === 200, '5. Synthetic Student 2 authentication successful');
    assert(demoTwoAuth.body?.data?.role === 'student', 'Student persona verified');

    // -------------------------------------------------------------
    // SECTION 3: ACADEMIC CORE (MODULES 1–6)
    // -------------------------------------------------------------
    console.log('\n--- Section 3: Academic Core Verification (Modules 1–6) ---');

    // Module 1 & 2: User directory
    const usersRes = await request({
      path: '/api/users',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert(usersRes.statusCode === 200, 'Module 1 & 2: User directory accessible by Admin');
    assert(Array.isArray(usersRes.body?.data) && usersRes.body.data.length >= 5, 'User directory populated (>= 5 users)');

    // Module 3: Course Curriculum
    const coursesRes = await request({
      path: '/api/courses',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert(coursesRes.statusCode === 200, 'Module 3: Course curriculum accessible');
    assert(Array.isArray(coursesRes.body?.data) && coursesRes.body.data.length >= 6, 'Course catalog populated (>= 6 courses)');

    // Module 4: Timetables
    const timetableRes = await request({
      path: '/api/timetables/my-schedule',
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert(timetableRes.statusCode === 200, 'Module 4: Student timetable schedule accessible');

    // Module 5: Attendance Monitoring
    const attendanceRes = await request({
      path: '/api/attendance/my-attendance',
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert(attendanceRes.statusCode === 200, 'Module 5: Student attendance summary accessible');

    // Module 6: Internal Marks
    const marksRes = await request({
      path: '/api/marks/my-results',
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert(marksRes.statusCode === 200, 'Module 6: Student internal assessment marks accessible');

    // -------------------------------------------------------------
    // SECTION 4: STUDY HUB, NOTICES & REPOSITORY (MODULES 7–8)
    // -------------------------------------------------------------
    console.log('\n--- Section 4: Study Hub, Repository & Notices (Modules 7–8) ---');

    // Module 7: Study Materials
    const materialsRes = await request({
      path: '/api/materials',
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert(materialsRes.statusCode === 200, 'Module 7: Study materials hub accessible');

    // Module 8: Notice Board Circulars
    const noticesRes = await request({
      path: '/api/notices',
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert(noticesRes.statusCode === 200, 'Module 8: Notice Board active with published circulars');
    assert(Array.isArray(noticesRes.body?.data) && noticesRes.body.data.length >= 1, 'Notice circulars present');

    // -------------------------------------------------------------
    // SECTION 5: CAMPUS EVENTS & QR TICKETING (MODULE 9.1–9.2)
    // -------------------------------------------------------------
    console.log('\n--- Section 5: Campus Events, Ticketing & QR Passes ---');

    // Fetch Events list
    const eventsRes = await request({
      path: '/api/events',
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert(eventsRes.statusCode === 200, 'Campus Events catalog accessible');
    const events = eventsRes.body?.data || [];
    assert(Array.isArray(events) && events.length >= 1, 'Events catalog contains published events');

    // Fetch student's event registrations & tickets
    const myEventsRes = await request({
      path: '/api/events/my-registrations',
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert(myEventsRes.statusCode === 200, 'Student event registrations & tickets retrieved');
    assert(Array.isArray(myEventsRes.body?.data), 'Registrations array present');

    // -------------------------------------------------------------
    // SECTION 6: T&P PLACEMENTS, ELIGIBILITY & INTERVIEWS (MODULE 9.3–9.7)
    // -------------------------------------------------------------
    console.log('\n--- Section 6: Corporate Directory, Drives & Placement Pipeline ---');

    // Companies directory
    const companiesRes = await request({
      path: '/api/placements/companies',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert(companiesRes.statusCode === 200, 'Corporate partner directory accessible');
    assert(Array.isArray(companiesRes.body?.data) && companiesRes.body.data.length >= 4, 'Corporate directory contains partner companies');

    // Placement drives
    const drivesRes = await request({
      path: '/api/placements/drives',
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert(drivesRes.statusCode === 200, 'Placement drives accessible to students');
    assert(Array.isArray(drivesRes.body?.data) && drivesRes.body.data.length >= 1, 'Placement drives active');

    // Institutional Placement Analytics
    const analyticsRes = await request({
      path: '/api/placements/analytics',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert(analyticsRes.statusCode === 200, 'Institutional Placement Analytics accessible to Admin/T&P');
    assert(analyticsRes.body?.data?.totalCompanies !== undefined, 'Analytics includes total registered companies');
    assert(analyticsRes.body?.data?.totalDrives !== undefined, 'Analytics includes total conducted drives');
    assert(analyticsRes.body?.data?.overallPlacementPercentage !== undefined, 'Analytics includes institutional placement percentage');

    // -------------------------------------------------------------
    // SECTION 7: PRODUCTION HARDENING & SPA FALLBACK (MODULE 10)
    // -------------------------------------------------------------
    console.log('\n--- Section 7: Hardening, Rate Limiting & SPA Routing ---');

    // SPA Route serving index.html
    const spaLogin = await request({ path: '/login' });
    assert(spaLogin.statusCode === 200, 'SPA route /login serves 200 OK');
    assert(spaLogin.headers['content-type']?.includes('text/html'), 'SPA route /login returns text/html index file');

    // Clean 404 on unknown API
    const unknownApi = await request({ path: '/api/unknown-security-endpoint' });
    assert(unknownApi.statusCode === 404, 'Unknown API route returns clean HTTP 404 JSON');
    assert(unknownApi.headers['content-type']?.includes('application/json'), '404 is formatted as application/json');

    // Rate Limiting headers
    const rateLimitHeaders = usersRes.headers;
    const hasRateLimit =
      rateLimitHeaders['ratelimit-limit'] !== undefined ||
      rateLimitHeaders['x-ratelimit-limit'] !== undefined;
    assert(hasRateLimit, 'Rate limit headers transmitted on API requests');

    // -------------------------------------------------------------
    // FINAL SUMMARY
    // -------------------------------------------------------------
    console.log('\n================================================================');
    console.log(`🎯 MASTER AUDIT SUMMARY: ${passed} Passed, ${failed} Failed`);
    console.log('================================================================');

    if (failed === 0) {
      console.log('🏆 CAMPUS360: ALL 10 MODULES FULLY OPERATIONAL AND VERIFIED!\n');
      process.exit(0);
    } else {
      console.error(`❌ ${failed} checks failed. Inspect log output.\n`);
      process.exit(1);
    }
  } catch (err) {
    console.error('Fatal master audit execution error:', err);
    process.exit(1);
  }
}

runMasterVerification();
