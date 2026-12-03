const assert = require('assert');
const fs = require('fs');
const path = require('path');
const {
  DEMO_DB_NAME,
  inspectMongoUriTarget,
  deriveDemoMongoUri,
  assertDemoDatabaseConnection,
} = require('../config/demoDatabaseGuard');
const { buildDemoLaunchConfig, launchDemoServer } = require('../../tools/demo/launchDemoServer');

let passed = 0;
function runTest(name, fn) {
  return Promise.resolve()
    .then(fn)
    .then(() => {
      passed++;
      console.log(`[PASS] ${name}`);
    })
    .catch((err) => {
      console.error(`[FAIL] ${name}: ${err.message}`);
      process.exitCode = 1;
    });
}

async function main() {
  const SAMPLE_DEFAULT_URI = 'mongodb+srv://demoUser:secretPass@cluster0.example.mongodb.net/?retryWrites=true&w=majority';
  const SAMPLE_TEST_URI = 'mongodb+srv://demoUser:secretPass@cluster0.example.mongodb.net/test?retryWrites=true&w=majority';

  // 1. Normal development config still targets 'test'
  await runTest('1. Normal config targets "test" (for both "/" and "/test")', () => {
    assert.strictEqual(inspectMongoUriTarget(SAMPLE_DEFAULT_URI).effectiveDbName, 'test');
    assert.strictEqual(inspectMongoUriTarget(SAMPLE_TEST_URI).effectiveDbName, 'test');
  });

  // 2. Demo launcher derives 'campus360_demo' cleanly preserving host, credentials, and query
  await runTest('2. Demo launcher derives "/campus360_demo" URI cleanly', () => {
    const derivedFromDefault = deriveDemoMongoUri(SAMPLE_DEFAULT_URI);
    const derivedFromExplicit = deriveDemoMongoUri(SAMPLE_TEST_URI);
    assert.strictEqual(new URL(derivedFromDefault).pathname, `/${DEMO_DB_NAME}`);
    assert.strictEqual(new URL(derivedFromExplicit).pathname, `/${DEMO_DB_NAME}`);
    assert.strictEqual(new URL(derivedFromDefault).search, '?retryWrites=true&w=majority');
  });

  // 3. Original environment variables remain unchanged
  await runTest('3. Original baseEnv.MONGODB_URI and server/.env remain unchanged', () => {
    const baseEnv = { MONGODB_URI: SAMPLE_TEST_URI, PORT: '5000' };
    const { childEnv, demoUri } = buildDemoLaunchConfig({ envPath: null, baseEnv });
    assert.strictEqual(baseEnv.MONGODB_URI, SAMPLE_TEST_URI);
    assert.strictEqual(new URL(childEnv.MONGODB_URI).pathname, '/campus360_demo');
    assert.strictEqual(childEnv.MONGODB_URI, demoUri);
    const envPath = path.join(__dirname, '..', '.env');
    if (fs.existsSync(envPath)) {
      const diskEnv = fs.readFileSync(envPath, 'utf8');
      assert.strictEqual(diskEnv.includes('campus360_demo'), false);
    }
  });

  // 4. Missing MongoDB URI fails safely
  await runTest('4. Missing or empty MONGODB_URI fails safely', () => {
    assert.throws(() => deriveDemoMongoUri(''), /missing or empty/i);
    assert.throws(() => deriveDemoMongoUri(undefined), /missing or empty/i);
    assert.throws(() => deriveDemoMongoUri('   '), /missing or empty/i);
  });

  // 5. Invalid database URI fails safely
  await runTest('5. Invalid database URI format/protocol rejected cleanly', () => {
    assert.throws(() => deriveDemoMongoUri('not-a-valid-uri'), /not a valid URL/i);
    assert.throws(() => deriveDemoMongoUri('http://localhost:5000/test'), /Unsupported MongoDB URI protocol/i);
    assert.throws(() => deriveDemoMongoUri('mongodb:///test'), /valid host/i);
  });

  // 6. URI targeting an unexpected DB or nested path cannot be silently rewritten
  await runTest('6. Unrewritable or unexpected DB URI is rejected', () => {
    assert.throws(
      () => deriveDemoMongoUri('mongodb+srv://u:p@cluster0.example.mongodb.net/other_prod_db'),
      /Refusing to rewrite/i
    );
    assert.throws(
      () => deriveDemoMongoUri('mongodb+srv://u:p@cluster0.example.mongodb.net/test/nested'),
      /invalid nested database path/i
    );
  });

  // 7. A connection reporting 'test' cannot pass the demo write guard
  await runTest('7. Connection reporting "test" or mismatch fails assertDemoDatabaseConnection', () => {
    assert.throws(() => assertDemoDatabaseConnection({ name: 'test' }), /BLOCKED OPERATION/i);
    assert.throws(() => assertDemoDatabaseConnection({ db: { databaseName: 'test' } }), /BLOCKED OPERATION/i);
    assert.throws(
      () => assertDemoDatabaseConnection({ name: 'campus360_demo', db: { databaseName: 'test' } }),
      /mismatch/i
    );
    assert.throws(() => assertDemoDatabaseConnection(null), /BLOCKED OPERATION/i);
  });

  // 8. A connection reporting 'campus360_demo' passes the assertion
  await runTest('8. Connection reporting "campus360_demo" passes name assertion', () => {
    assert.strictEqual(assertDemoDatabaseConnection({ name: 'campus360_demo', db: { databaseName: 'campus360_demo' } }), true);
  });

  // 9. No fallback possible in launcher (offline mock spawn & mock mongoose)
  await runTest('9. Launcher aborts before spawning server if connection reports "test" and spawns only with demo URI', async () => {
    let spawnCalled = false;
    const failingMockMongoose = {
      createConnection: () => ({
        asPromise: async () => ({ name: 'test', close: async () => {} }),
      }),
    };
    await assert.rejects(
      () =>
        launchDemoServer({
          envPath: null,
          baseEnv: { MONGODB_URI: SAMPLE_TEST_URI },
          mongooseLib: failingMockMongoose,
          spawnFn: () => {
            spawnCalled = true;
            return { kill: () => {} };
          },
        }),
      /BLOCKED OPERATION/i
    );
    assert.strictEqual(spawnCalled, false, 'spawn must NOT run on failed DB guard');

    let capturedEnv = null;
    const passingMockMongoose = {
      createConnection: () => ({
        asPromise: async () => ({
          name: 'campus360_demo',
          db: { databaseName: 'campus360_demo' },
          close: async () => {},
        }),
      }),
    };
    await launchDemoServer({
      envPath: null,
      baseEnv: { MONGODB_URI: SAMPLE_DEFAULT_URI },
      mongooseLib: passingMockMongoose,
      spawnFn: (_cmd, _args, opts) => {
        spawnCalled = true;
        capturedEnv = opts.env;
        return { kill: () => {} };
      },
    });
    assert.strictEqual(spawnCalled, true);
    assert.strictEqual(new URL(capturedEnv.MONGODB_URI).pathname, '/campus360_demo');
  });

  console.log(`\nDEMO GUARD OFFLINE SUITE: ${passed}/9 PASSED`);
}

main();
