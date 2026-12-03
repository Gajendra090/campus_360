/**
 * Step 10.3 Pre-Deployment Security Audit & Verification Test Suite
 * Shree Devi Institute of Technology (SDIT), Mangalore - Campus360
 */

const http = require('http');
const crypto = require('crypto');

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

async function runSecurityAudit() {
  console.log('================================================================');
  console.log('🔒 CAMPUS360 - STEP 10.3 PRE-DEPLOYMENT SECURITY AUDIT SUITE');
  console.log('   Shree Devi Institute of Technology (SDIT), Mangalore');
  console.log('================================================================\n');

  try {
    // -------------------------------------------------------------
    // 1. AUTHENTICATE ALL ROLES FOR TEST HARNESS
    // -------------------------------------------------------------
    console.log('--- 1. Persona Authentication & Token Issuance ---');
    
    // Admin login
    const testFixturePass = resolveTestCredential('TEST_FIXTURE_PASSWORD', 'isolated test persona login');
    const adminRes = await request(
      { path: '/api/auth/login', method: 'POST' },
      { email: 'admin@sdit.ac.in', password: testFixturePass }
    );
    assert(adminRes.statusCode === 200, 'Admin login succeeds (HTTP 200)');
    const adminToken = adminRes.body?.data?.token;

    // Faculty login
    const facultyRes = await request(
      { path: '/api/auth/login', method: 'POST' },
      { email: 'anitha.faculty@sdit.ac.in', password: testFixturePass }
    );
    assert(facultyRes.statusCode === 200, 'Faculty login succeeds (HTTP 200)');
    const facultyToken = facultyRes.body?.data?.token;

    // Student login
    const studentRes = await request(
      { path: '/api/auth/login', method: 'POST' },
      { email: 'rahul.student@sdit.ac.in', password: testFixturePass }
    );
    assert(studentRes.statusCode === 200, 'Student login succeeds (HTTP 200)');
    const studentToken = studentRes.body?.data?.token;

    // -------------------------------------------------------------
    // 2. UNAUTHORIZED API ACCESS CHECKS (ZERO-TRUST BASELINE)
    // -------------------------------------------------------------
    console.log('\n--- 2. Unauthorized API Access Perimeter ---');
    const unauthEndpoints = [
      { path: '/api/users', method: 'GET' },
      { path: '/api/events', method: 'GET' },
      { path: '/api/placements/drives', method: 'GET' },
      { path: '/api/placements/analytics', method: 'GET' },
      { path: '/api/notices', method: 'POST' },
    ];

    for (const ep of unauthEndpoints) {
      const res = await request({ path: ep.path, method: ep.method });
      assert(
        res.statusCode === 401,
        `Unauthenticated [${ep.method}] ${ep.path} rejected with HTTP 401 Unauthorized`
      );
    }

    // -------------------------------------------------------------
    // 3. JWT TOKEN INTEGRITY & ANTI-TAMPERING CHECKS
    // -------------------------------------------------------------
    console.log('\n--- 3. JWT Token Integrity & Session Validation ---');

    // Forged token with invalid signature
    const forgedToken = adminToken.slice(0, -6) + 'abc123';
    const forgedRes = await request({
      path: '/api/users',
      headers: { Authorization: `Bearer ${forgedToken}` },
    });
    assert(
      forgedRes.statusCode === 401,
      'Forged JWT with tampered signature rejected with HTTP 401'
    );

    // Garbage / malformed token
    const malformedRes = await request({
      path: '/api/users',
      headers: { Authorization: 'Bearer this-is-not-a-valid-jwt-token-string' },
    });
    assert(
      malformedRes.statusCode === 401,
      'Malformed token rejected with HTTP 401'
    );

    // Missing Bearer prefix
    const noBearerRes = await request({
      path: '/api/users',
      headers: { Authorization: adminToken },
    });
    assert(
      noBearerRes.statusCode === 401,
      'Authorization header lacking "Bearer " prefix rejected with HTTP 401'
    );

    // -------------------------------------------------------------
    // 4. ROLE-BASED PRIVILEGE ESCALATION PREVENTION
    // -------------------------------------------------------------
    console.log('\n--- 4. Role-Based Access & Privilege Escalation Guards ---');

    // Student attempting to create placement drive
    const studentCreateDrive = await request(
      {
        path: '/api/placements/drives',
        method: 'POST',
        headers: { Authorization: `Bearer ${studentToken}` },
      },
      {
        company: '507f1f77bcf86cd799439011',
        title: 'Unauthorized Privilege Escalation Test',
        eligibleDepartments: ['CSE'],
      }
    );
    assert(
      studentCreateDrive.statusCode === 403,
      'Student blocked from creating placement drives (HTTP 403 Forbidden)'
    );

    // Student attempting to access placement analytics
    const studentAnalytics = await request({
      path: '/api/placements/analytics',
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert(
      studentAnalytics.statusCode === 403,
      'Student blocked from accessing placement analytics (HTTP 403 Forbidden)'
    );

    // Student attempting to modify application status
    const studentStatusMod = await request(
      {
        path: '/api/placements/applications/507f1f77bcf86cd799439011/status',
        method: 'PATCH',
        headers: { Authorization: `Bearer ${studentToken}` },
      },
      { status: 'Offered' }
    );
    assert(
      studentStatusMod.statusCode === 403,
      'Student blocked from modifying application outcome status (HTTP 403 Forbidden)'
    );

    // Faculty attempting to create users (Admin only)
    const facultyCreateUser = await request(
      {
        path: '/api/users',
        method: 'POST',
        headers: { Authorization: `Bearer ${facultyToken}` },
      },
      { name: 'Fake User', email: 'fake@sdit.ac.in', password: crypto.randomBytes(12).toString('hex'), role: 'admin' }
    );
    assert(
      facultyCreateUser.statusCode === 403,
      'Faculty blocked from creating system accounts (HTTP 403 Forbidden)'
    );

    // -------------------------------------------------------------
    // 5. DATA PRIVACY & PASSWORD LEAK PREVENTION
    // -------------------------------------------------------------
    console.log('\n--- 5. Data Privacy & Password Leak Audit ---');

    // Check /api/auth/me
    const meRes = await request({
      path: '/api/auth/me',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert(meRes.statusCode === 200, 'GET /api/auth/me responds with HTTP 200');
    assert(
      meRes.body?.data?.password === undefined,
      'Password hash is excluded from /api/auth/me user object'
    );

    // Check /api/users
    const usersListRes = await request({
      path: '/api/users',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert(usersListRes.statusCode === 200, 'GET /api/users succeeds under admin auth');
    const usersArray = usersListRes.body?.data || [];
    const passwordLeaked = usersArray.some((u) => u.password !== undefined);
    assert(!passwordLeaked, 'Password hash is strictly excluded from all user query records');

    // -------------------------------------------------------------
    // 6. FILE STORAGE & PATH TRAVERSAL DEFENSE
    // -------------------------------------------------------------
    console.log('\n--- 6. File Storage Security & Path Traversal Guards ---');

    // Directory traversal attempt via material download
    const traversalMaterial = await request({
      path: '/api/materials/download/..%2f..%2f..%2fpackage.json',
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert(
      traversalMaterial.statusCode === 400 ||
      traversalMaterial.statusCode === 403 ||
      traversalMaterial.statusCode === 404,
      `Directory traversal on material download safely blocked (HTTP ${traversalMaterial.statusCode})`
    );

    // Directory traversal attempt via resume download
    const traversalResume = await request({
      path: '/api/placements/resumes/download/..%2f..%2fpackage.json',
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert(
      traversalResume.statusCode === 400 ||
      traversalResume.statusCode === 403 ||
      traversalResume.statusCode === 404,
      `Directory traversal on resume download safely blocked (HTTP ${traversalResume.statusCode})`
    );

    // -------------------------------------------------------------
    // 7. NOSQL INJECTION & INPUT VALIDATION GUARDS
    // -------------------------------------------------------------
    console.log('\n--- 7. NoSQL Injection & Sanitization Guards ---');

    // NoSQL operator injection in login body
    const nosqlLogin = await request(
      { path: '/api/auth/login', method: 'POST' },
      { email: { $ne: null }, password: { $ne: null } }
    );
    assert(
      nosqlLogin.statusCode === 400 || nosqlLogin.statusCode === 401,
      `NoSQL operator injection in login safely rejected with HTTP ${nosqlLogin.statusCode}`
    );

    // NoSQL dot notation object in request
    const nosqlDotNotation = await request(
      { path: '/api/auth/login', method: 'POST' },
      { 'user.role': 'admin', password: crypto.randomBytes(12).toString('hex') }
    );
    assert(
      nosqlDotNotation.statusCode === 400 || nosqlDotNotation.statusCode === 401,
      `Dot notation injection safely sanitized & rejected with HTTP ${nosqlDotNotation.statusCode}`
    );

    // -------------------------------------------------------------
    // 8. HELMET SECURITY HEADERS & CORS VERIFICATION
    // -------------------------------------------------------------
    console.log('\n--- 8. Security Headers & CORS Enforcement ---');
    const health = await request({ path: '/api/health' });
    const h = health.headers;

    assert(h['x-content-type-options'] === 'nosniff', 'X-Content-Type-Options: nosniff present');
    assert(h['x-frame-options'] === 'SAMEORIGIN', 'X-Frame-Options: SAMEORIGIN present');
    assert(h['cross-origin-resource-policy'] === 'cross-origin', 'Cross-Origin-Resource-Policy configured');
    assert(h['x-dns-prefetch-control'] === 'off', 'X-DNS-Prefetch-Control: off present');
    assert(h['x-permitted-cross-domain-policies'] === 'none', 'X-Permitted-Cross-Domain-Policies: none present');

    // Test CORS Disallowed Origin
    // In production mode, origins not in whitelist are blocked. In dev, they succeed with origin echo.
    const corsTest = await request({
      path: '/api/health',
      headers: { Origin: 'http://localhost:3000' },
    });
    assert(
      corsTest.headers['access-control-allow-origin'] === 'http://localhost:3000',
      'Whitelisted client origin (http://localhost:3000) allowed by CORS policy'
    );

    // -------------------------------------------------------------
    // 9. CENTRALIZED ERROR HANDLING & INFORMATION DISCLOSURE
    // -------------------------------------------------------------
    console.log('\n--- 9. Error Sanitization & Information Disclosure ---');

    // Trigger CastError with bad Mongo ObjectId
    const castErrorRes = await request({
      path: '/api/users/not-a-valid-id-12345',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert(
      castErrorRes.statusCode === 400,
      'Malformed ObjectId CastError handled cleanly with HTTP 400'
    );
    assert(
      castErrorRes.body?.success === false,
      'CastError response conforms to standard error JSON envelope'
    );

    // 404 Endpoint handler
    const notFoundRes = await request({ path: '/api/non_existent_security_probe_endpoint' });
    assert(notFoundRes.statusCode === 404, 'Non-existent endpoint returns HTTP 404');
    assert(
      notFoundRes.headers['content-type']?.includes('application/json'),
      '404 returns application/json (no HTML stack trace leak)'
    );

    // -------------------------------------------------------------
    // AUDIT SUMMARY
    // -------------------------------------------------------------
    console.log('\n================================================================');
    console.log(`🎯 AUDIT SUMMARY: ${passed} Passed, ${failed} Failed`);
    console.log('================================================================');

    if (failed === 0) {
      console.log('✨ ALL 25 PRE-DEPLOYMENT SECURITY CHECKS PASSED SUCCESSFULLY!\n');
      process.exit(0);
    } else {
      console.error(`❌ ${failed} security checks failed! Review logs above.\n`);
      process.exit(1);
    }
  } catch (err) {
    console.error('Fatal audit execution error:', err);
    process.exit(1);
  }
}

runSecurityAudit();
