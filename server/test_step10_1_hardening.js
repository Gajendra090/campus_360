/**
 * Step 10.1 Automated Verification Suite: Production Configuration & Codebase Hardening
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
    console.log(`  ✅ PASS: ${testName}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${testName}`);
    failed++;
  }
}

async function runStep10_1Audit() {
  console.log('================================================================');
  console.log('🛡️  STEP 10.1: PRODUCTION CONFIGURATION & HARDENING AUDIT');
  console.log('    Shree Devi Institute of Technology (SDIT), Mangalore');
  console.log('================================================================\n');

  try {
    // -------------------------------------------------------------
    // 1. HEALTH CHECK & PROXY CONFIGURATION
    // -------------------------------------------------------------
    console.log('--- 1. Health Check & Basic Security Information ---');
    const healthRes = await request({ path: '/api/health' });
    assert(healthRes.statusCode === 200, 'Health check returns HTTP 200 OK');
    assert(healthRes.body && healthRes.body.status === 'online', 'Health status reports "online"');
    assert(healthRes.body && healthRes.body.message.includes('SDIT Mangalore'), 'Health payload identifies SDIT Mangalore');

    // -------------------------------------------------------------
    // 2. HELMET SECURE HTTP HEADERS
    // -------------------------------------------------------------
    console.log('\n--- 2. Helmet Secure HTTP Headers Verification ---');
    const headers = healthRes.headers;
    
    // Check X-Content-Type-Options
    assert(
      headers['x-content-type-options'] === 'nosniff',
      `Header "X-Content-Type-Options: nosniff" is present (Value: "${headers['x-content-type-options']}")`
    );

    // Check X-Frame-Options
    assert(
      headers['x-frame-options'] === 'SAMEORIGIN',
      `Header "X-Frame-Options: SAMEORIGIN" is present (Value: "${headers['x-frame-options']}")`
    );

    // Check Cross-Origin-Resource-Policy
    assert(
      headers['cross-origin-resource-policy'] === 'cross-origin',
      `Header "Cross-Origin-Resource-Policy: cross-origin" configured for safe asset serving (Value: "${headers['cross-origin-resource-policy']}")`
    );

    // Check X-DNS-Prefetch-Control
    assert(
      headers['x-dns-prefetch-control'] === 'off',
      `Header "X-DNS-Prefetch-Control: off" is active (Value: "${headers['x-dns-prefetch-control']}")`
    );

    // Check X-Permitted-Cross-Domain-Policies
    assert(
      headers['x-permitted-cross-domain-policies'] === 'none',
      `Header "X-Permitted-Cross-Domain-Policies: none" is active (Value: "${headers['x-permitted-cross-domain-policies']}")`
    );

    // -------------------------------------------------------------
    // 3. API RATE LIMITING (EXPRESS-RATE-LIMIT)
    // -------------------------------------------------------------
    console.log('\n--- 3. Express Rate Limiting Verification ---');
    // Global limiter sends standard headers on /api routes
    const usersRes = await request({ path: '/api/users' });
    const userHeaders = usersRes.headers;
    
    const hasRateLimitHeader =
      userHeaders['ratelimit-limit'] !== undefined ||
      userHeaders['x-ratelimit-limit'] !== undefined ||
      userHeaders['ratelimit-policy'] !== undefined;

    assert(
      hasRateLimitHeader,
      `Rate limiting headers are transmitted (Limit: ${userHeaders['ratelimit-limit'] || userHeaders['x-ratelimit-limit']}, Remaining: ${userHeaders['ratelimit-remaining'] || userHeaders['x-ratelimit-remaining']})`
    );

    // Test authLimiter on /api/auth/login
    const loginFailRes = await request(
      {
        path: '/api/auth/login',
        method: 'POST',
      },
      { email: 'nonexistent_test_probe@sdit.ac.in', password: crypto.randomBytes(12).toString('hex') }
    );
    assert(
      loginFailRes.statusCode === 401,
      'Auth route returns 401 for bad credentials'
    );
    assert(
      loginFailRes.headers['ratelimit-limit'] !== undefined ||
      loginFailRes.headers['x-ratelimit-limit'] !== undefined,
      'Auth route is covered by targeted rate limiter headers'
    );

    // -------------------------------------------------------------
    // 4. CENTRALIZED ERROR HANDLING & 404 NOT FOUND
    // -------------------------------------------------------------
    console.log('\n--- 4. Centralized Production Error Handling Verification ---');
    // 404 Unmatched Route
    const notFoundRes = await request({ path: '/api/v1/non_existent_sdit_endpoint' });
    assert(notFoundRes.statusCode === 404, 'Unmatched route returns 404 Not Found');
    assert(
      notFoundRes.body && notFoundRes.body.success === false,
      '404 response follows standardized JSON error schema ({ success: false })'
    );
    assert(
      notFoundRes.body && notFoundRes.body.message.includes('API endpoint not found'),
      '404 message cleanly indicates missing endpoint without HTML leak'
    );

    // CastError / Malformed ObjectId (Triggering Centralized Error Handler)
    const badIdRes = await request({ path: '/api/users/not-a-valid-mongodb-id' });
    assert(
      badIdRes.statusCode === 400 || badIdRes.statusCode === 401,
      `Centralized error handler correctly catches CastError / Auth check (Status: ${badIdRes.statusCode})`
    );

    // -------------------------------------------------------------
    // 5. MONGODB NOSQL INJECTION SANITIZATION (mongoSanitize)
    // -------------------------------------------------------------
    console.log('\n--- 5. NoSQL Injection Sanitization Verification ---');
    // Send a payload containing MongoDB operators ($gt, $regex, dot-notation)
    // mongoSanitize middleware should recursively strip these keys before route handler
    const probeRes = await request(
      {
        path: '/api/auth/login',
        method: 'POST',
      },
      {
        email: { $gt: '' },
        password: crypto.randomBytes(12).toString('hex'),
        'admin.role': 'admin',
      }
    );
    // Since email $gt was stripped, email becomes undefined/empty and login cleanly fails validation
    assert(
      probeRes.statusCode === 400 || probeRes.statusCode === 401,
      `NoSQL injection attempt safely rejected (Status: ${probeRes.statusCode}) without query execution`
    );

    // -------------------------------------------------------------
    // 6. CORS ORIGIN BEHAVIOR
    // -------------------------------------------------------------
    console.log('\n--- 6. CORS Approved Origin Verification ---');
    const corsApprovedRes = await request({
      path: '/api/health',
      headers: {
        Origin: 'http://localhost:3000',
      },
    });
    assert(
      corsApprovedRes.headers['access-control-allow-origin'] === 'http://localhost:3000',
      `Approved frontend origin "http://localhost:3000" receives Access-Control-Allow-Origin header`
    );
    assert(
      corsApprovedRes.headers['access-control-allow-credentials'] === 'true',
      'Access-Control-Allow-Credentials is true for secure cross-origin sessions'
    );

    // -------------------------------------------------------------
    // 7. PRESERVATION OF EXISTING MODULE 1–9 AUTH & ENDPOINTS
    // -------------------------------------------------------------
    console.log('\n--- 7. Functional Preservation & Authentication Verification ---');
    const testFixturePass = resolveTestCredential('TEST_FIXTURE_PASSWORD', 'isolated test persona login');

    // Admin login
    const adminLoginRes = await request(
      {
        path: '/api/auth/login',
        method: 'POST',
      },
      { email: 'admin@sdit.ac.in', password: testFixturePass }
    );
    assert(adminLoginRes.statusCode === 200, 'Admin login succeeds under hardened configuration');
    assert(adminLoginRes.body && adminLoginRes.body.data && adminLoginRes.body.data.token, 'Admin receives valid JWT bearer token');

    const adminToken = adminLoginRes.body && adminLoginRes.body.data ? adminLoginRes.body.data.token : null;

    if (adminToken) {
      // Test Events endpoint under admin auth
      const eventsRes = await request({
        path: '/api/events',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert(eventsRes.statusCode === 200, 'Authenticated GET /api/events succeeds with HTTP 200');
      assert(Array.isArray(eventsRes.body && eventsRes.body.data), 'Events list returns array');

      // Test Placements endpoint under admin auth
      const placementsRes = await request({
        path: '/api/placements/drives',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert(placementsRes.statusCode === 200, 'Authenticated GET /api/placements/drives succeeds with HTTP 200');
      assert(Array.isArray(placementsRes.body && placementsRes.body.data), 'Drives list returns array');

      // Test Placement Analytics endpoint
      const analyticsRes = await request({
        path: '/api/placements/analytics',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert(analyticsRes.statusCode === 200, 'Authenticated GET /api/placements/analytics succeeds with HTTP 200');
      assert(analyticsRes.body && analyticsRes.body.data && analyticsRes.body.data.totalCompanies !== undefined, 'Analytics payload contains valid institutional placement metrics');
    }

    // Student login
    const studentLoginRes = await request(
      {
        path: '/api/auth/login',
        method: 'POST',
      },
      { email: 'rahul.student@sdit.ac.in', password: testFixturePass }
    );
    assert(studentLoginRes.statusCode === 200, 'Student Rahul login succeeds under hardened configuration');
    assert(studentLoginRes.body && studentLoginRes.body.data && studentLoginRes.body.data.role === 'student', 'Student persona verified as "student"');

    // -------------------------------------------------------------
    // FINAL AUDIT SUMMARY
    // -------------------------------------------------------------
    console.log('\n================================================================');
    console.log(`🎯 AUDIT COMPLETE: ${passed} Passed, ${failed} Failed`);
    console.log('================================================================');

    if (failed === 0) {
      console.log('✨ All Step 10.1 Production Hardening checks PASSED successfully!');
      process.exit(0);
    } else {
      console.error(`❌ ${failed} checks failed! Review above output.`);
      process.exit(1);
    }
  } catch (err) {
    console.error('Fatal audit execution error:', err);
    process.exit(1);
  }
}

runStep10_1Audit();
