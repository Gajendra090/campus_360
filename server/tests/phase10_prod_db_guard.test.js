const assert = require('assert');
const connectDB = require('../config/db');

let passed = 0;
async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`[PASS] ${name}`);
  } catch (err) {
    console.error(`[FAIL] ${name}: ${err.stack || err.message}`);
    process.exitCode = 1;
  }
}

async function main() {
  const SECRET_USER = 'auditUserSecret';
  const SECRET_PASS = 'AuditSuperSecretPass99';
  const DEMO_URI = `mongodb+srv://${SECRET_USER}:${SECRET_PASS}@prod-cluster.example.mongodb.net/campus360_demo?retryWrites=true`;
  const TEST_URI = `mongodb+srv://${SECRET_USER}:${SECRET_PASS}@prod-cluster.example.mongodb.net/test?retryWrites=true`;
  const DEFAULT_URI = `mongodb+srv://${SECRET_USER}:${SECRET_PASS}@prod-cluster.example.mongodb.net/?retryWrites=true`;
  const PROD_URI = `mongodb+srv://${SECRET_USER}:${SECRET_PASS}@prod-cluster.example.mongodb.net/campus360?retryWrites=true`;

  await test('1. NODE_ENV=production rejects URI targeting campus360_demo before connecting and never logs secrets', async () => {
    let connectCalled = false;
    let abortedErr = null;
    const mockMongoose = {
      connect: async () => {
        connectCalled = true;
        return {};
      },
    };
    await assert.rejects(
      () =>
        connectDB({
          mongooseLib: mockMongoose,
          env: { NODE_ENV: 'production', MONGODB_URI: DEMO_URI },
          onAbort: (err) => { abortedErr = err; },
        }),
      (err) => {
        assert.match(err.message, /campus360_demo/);
        assert(!err.message.includes(SECRET_USER));
        assert(!err.message.includes(SECRET_PASS));
        assert(!err.message.includes('mongodb+srv://'));
        return true;
      }
    );
    assert.strictEqual(connectCalled, false);
    assert.ok(abortedErr instanceof Error);
  });

  await test('2. NODE_ENV=production rejects URI targeting test before connecting and never logs secrets', async () => {
    let connectCalled = false;
    let abortedErr = null;
    const mockMongoose = {
      connect: async () => {
        connectCalled = true;
        return {};
      },
    };
    await assert.rejects(
      () =>
        connectDB({
          mongooseLib: mockMongoose,
          env: { NODE_ENV: 'production', MONGODB_URI: TEST_URI },
          onAbort: (err) => { abortedErr = err; },
        }),
      (err) => {
        assert.match(err.message, /"test"/);
        assert(!err.message.includes(SECRET_USER));
        assert(!err.message.includes(SECRET_PASS));
        assert(!err.message.includes('mongodb+srv://'));
        return true;
      }
    );
    assert.strictEqual(connectCalled, false);
    assert.ok(abortedErr instanceof Error);
  });

  await test('3. NODE_ENV=production rejects root path "/" URI (defaulting to test) before connecting', async () => {
    let connectCalled = false;
    let aborted = false;
    const mockMongoose = {
      connect: async () => {
        connectCalled = true;
        return {};
      },
    };
    await assert.rejects(
      () =>
        connectDB({
          mongooseLib: mockMongoose,
          env: { NODE_ENV: 'production', MONGODB_URI: DEFAULT_URI },
          onAbort: () => { aborted = true; },
        }),
      /Forbidden database "test"/
    );
    assert.strictEqual(connectCalled, false);
    assert.strictEqual(aborted, true);
  });

  await test('4. NODE_ENV=production + CAMPUS360_DB_MODE=campus360_demo fails closed even with valid DB URI', async () => {
    let connectCalled = false;
    let aborted = false;
    const mockMongoose = {
      connect: async () => {
        connectCalled = true;
        return {};
      },
    };
    await assert.rejects(
      () =>
        connectDB({
          mongooseLib: mockMongoose,
          env: {
            NODE_ENV: 'production',
            CAMPUS360_DB_MODE: 'campus360_demo',
            MONGODB_URI: PROD_URI,
          },
          onAbort: () => { aborted = true; },
        }),
      /campus360_demo/
    );
    assert.strictEqual(connectCalled, false);
    assert.strictEqual(aborted, true);
  });

  await test('5. NODE_ENV=production post-connect guard closes connection if driver reports forbidden DB', async () => {
    let closed = false;
    let aborted = false;
    const mockMongoose = {
      connect: async () => ({
        connection: {
          host: 'mock-prod',
          name: 'campus360',
          db: { databaseName: 'campus360_demo' },
          close: async () => { closed = true; },
        },
      }),
    };
    await assert.rejects(
      () =>
        connectDB({
          mongooseLib: mockMongoose,
          env: { NODE_ENV: 'production', MONGODB_URI: PROD_URI },
          onAbort: () => { aborted = true; },
        }),
      /Forbidden database "campus360_demo"/
    );
    assert.strictEqual(closed, true);
    assert.strictEqual(aborted, true);
  });

  await test('6. NODE_ENV=production allows dedicated production DB (e.g. campus360)', async () => {
    let closed = false;
    let aborted = false;
    const mockMongoose = {
      connect: async () => ({
        connection: {
          host: 'mock-prod',
          name: 'campus360',
          db: { databaseName: 'campus360' },
          close: async () => { closed = true; },
        },
      }),
    };
    const ok = await connectDB({
      mongooseLib: mockMongoose,
      env: { NODE_ENV: 'production', MONGODB_URI: PROD_URI },
      onAbort: () => { aborted = true; },
    });
    assert.strictEqual(ok, true);
    assert.strictEqual(closed, false);
    assert.strictEqual(aborted, false);
  });

  await test('7. Normal development mode still allows connecting to test without production guard blocking', async () => {
    let aborted = false;
    const mockMongoose = {
      connect: async () => ({
        connection: {
          host: 'mock-dev',
          name: 'test',
          db: { databaseName: 'test' },
        },
      }),
    };
    const ok = await connectDB({
      mongooseLib: mockMongoose,
      env: { NODE_ENV: 'development', MONGODB_URI: TEST_URI },
      onAbort: () => { aborted = true; },
    });
    assert.strictEqual(ok, true);
    assert.strictEqual(aborted, false);
  });

  await test('8. validateEnv rejects demo-only env vars when NODE_ENV=production', async () => {
    const validateEnv = require('../config/envValidator');
    const origEnv = { ...process.env };
    const origExit = process.exit;
    const origErr = console.error;
    try {
      process.env.NODE_ENV = 'production';
      process.env.PORT = '5000';
      process.env.MONGODB_URI = PROD_URI;
      process.env.JWT_SECRET = 'A'.repeat(40);
      process.env.CAMPUS360_DB_MODE = 'campus360_demo';
      process.env.DEMO_SEED_PASSWORD = 'demo-only-non-prod-val';
      console.error = () => {};
      let exitCode = null;
      process.exit = (code) => {
        exitCode = code;
        throw new Error(`EXIT_${code}`);
      };
      assert.throws(() => validateEnv(), /EXIT_1/);
      assert.strictEqual(exitCode, 1);

      delete process.env.CAMPUS360_DB_MODE;
      delete process.env.DEMO_SEED_PASSWORD;
      const validRes = validateEnv();
      assert.strictEqual(validRes.isValid, true);
    } finally {
      process.env = origEnv;
      process.exit = origExit;
      console.error = origErr;
    }
  });

  await test('9. Upload base directory ignores CAMPUS360_DB_MODE when NODE_ENV=production', async () => {
    const path = require('path');
    const { resolveUploadsBaseDir } = require('../middleware/uploadMiddleware');
    const prodDir = resolveUploadsBaseDir({
      NODE_ENV: 'production',
      CAMPUS360_DB_MODE: 'campus360_demo',
    });
    assert.strictEqual(path.basename(prodDir), 'uploads');
  });

  await test('10. Demo tooling and legacy seeders fail closed when NODE_ENV=production', async () => {
    const { launchDemoServer } = require('../../tools/demo/launchDemoServer');
    const { seedCampus360Demo } = require('../../tools/demo/seedDemoDatabase');
    const { backupDemoDatabase, rollbackDemoSeededRecords } = require('../../tools/demo/demoDbLifecycle');
    const { seedAttendanceData } = require('../utils/seedAttendance');
    const { seedEventsData } = require('../utils/seedEvents');
    const seedMarksData = require('../utils/seedMarks');
    const seedMaterialsData = require('../utils/seedMaterials');
    const { seedNoticesData } = require('../utils/seedNotices');

    const prevNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      await assert.rejects(() => launchDemoServer({ baseEnv: { NODE_ENV: 'production', MONGODB_URI: PROD_URI } }), /disabled when NODE_ENV=production/i);
      await assert.rejects(() => seedCampus360Demo(), /disabled when NODE_ENV=production/i);
      await assert.rejects(() => backupDemoDatabase(), /disabled when NODE_ENV=production/i);
      await assert.rejects(() => rollbackDemoSeededRecords(), /disabled when NODE_ENV=production/i);
      await assert.rejects(() => seedAttendanceData(), /disabled when NODE_ENV=production/i);
      await assert.rejects(() => seedEventsData(), /disabled when NODE_ENV=production/i);
      await assert.rejects(() => seedMarksData(), /disabled when NODE_ENV=production/i);
      await assert.rejects(() => seedMaterialsData(), /disabled when NODE_ENV=production/i);
      await assert.rejects(() => seedNoticesData(), /disabled when NODE_ENV=production/i);
    } finally {
      if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = prevNodeEnv;
    }
  });

  console.log(`\nPHASE 10 PRODUCTION DB GUARD OFFLINE SUITE: ${passed}/10 PASSED`);
}

main();
