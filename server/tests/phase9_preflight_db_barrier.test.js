const assert = require('assert');
const connectDB = require('../config/db');

let passed = 0;
async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`[PASS] ${name}`);
  } catch (err) {
    console.error(`[FAIL] ${name}: ${err.message}`);
    process.exitCode = 1;
  }
}

async function main() {
  const DEMO_URI = 'mongodb+srv://u:p@cluster0.example.mongodb.net/campus360_demo?retryWrites=true';
  const TEST_URI = 'mongodb+srv://u:p@cluster0.example.mongodb.net/?retryWrites=true';

  // 1. Demo mode with campus360_demo succeeds
  await test('1. Demo mode with campus360_demo succeeds without aborting or closing', async () => {
    let closed = false;
    let aborted = false;
    const mockMongoose = {
      connect: async () => ({
        connection: {
          host: 'mock-cluster',
          name: 'campus360_demo',
          db: { databaseName: 'campus360_demo' },
          close: async () => { closed = true; },
        },
      }),
    };
    const ok = await connectDB({
      mongooseLib: mockMongoose,
      env: { CAMPUS360_DB_MODE: 'campus360_demo', MONGODB_URI: DEMO_URI },
      onAbort: () => { aborted = true; },
    });
    assert.strictEqual(ok, true);
    assert.strictEqual(closed, false);
    assert.strictEqual(aborted, false);
  });

  // 2. Demo mode with 'test' connection fails and closes connection
  await test('2. Demo mode reporting "test" fails, closes connection, and aborts startup', async () => {
    let closed = false;
    let abortedWith = null;
    const mockMongoose = {
      connect: async () => ({
        connection: {
          host: 'mock-cluster',
          name: 'test',
          db: { databaseName: 'test' },
          close: async () => { closed = true; },
        },
      }),
    };
    await assert.rejects(
      () =>
        connectDB({
          mongooseLib: mockMongoose,
          env: { CAMPUS360_DB_MODE: 'campus360_demo', MONGODB_URI: DEMO_URI },
          onAbort: (err) => { abortedWith = err; },
        }),
      /BLOCKED OPERATION/i
    );
    assert.strictEqual(closed, true);
    assert.ok(abortedWith instanceof Error);
  });

  // 3. Demo mode with undefined database name fails and closes connection
  await test('3. Demo mode with undefined database name fails, closes connection, and aborts', async () => {
    let closed = false;
    let aborted = false;
    const mockMongoose = {
      connect: async () => ({
        connection: {
          host: 'mock-cluster',
          name: undefined,
          db: {},
          close: async () => { closed = true; },
        },
      }),
    };
    await assert.rejects(
      () =>
        connectDB({
          mongooseLib: mockMongoose,
          env: { CAMPUS360_DB_MODE: 'campus360_demo', MONGODB_URI: DEMO_URI },
          onAbort: () => { aborted = true; },
        }),
      /BLOCKED OPERATION/i
    );
    assert.strictEqual(closed, true);
    assert.strictEqual(aborted, true);
  });

  // 4. Normal development mode remains unchanged (targets 'test')
  await test('4. Normal development mode connects cleanly to "test" without demo guard blocking', async () => {
    let connectedUri = null;
    let aborted = false;
    const mockMongoose = {
      connect: async (uri) => {
        connectedUri = uri;
        return {
          connection: { host: 'mock-cluster', name: 'test', db: { databaseName: 'test' } },
        };
      },
    };
    const ok = await connectDB({
      mongooseLib: mockMongoose,
      env: { MONGODB_URI: TEST_URI },
      onAbort: () => { aborted = true; },
    });
    assert.strictEqual(ok, true);
    assert.strictEqual(connectedUri, TEST_URI);
    assert.strictEqual(aborted, false);
  });

  // 5. Missing or invalid configuration fails safely
  await test('5. Missing or invalid configuration fails safely in both modes', async () => {
    const mockMongoose = { connect: async () => { throw new Error('Should not connect'); } };

    // Normal mode missing URI returns false safely
    const normalMissing = await connectDB({ mongooseLib: mockMongoose, env: {} });
    assert.strictEqual(normalMissing, false);

    // Demo mode missing URI aborts cleanly
    let abortedMissing = false;
    await assert.rejects(
      () => connectDB({ mongooseLib: mockMongoose, env: { CAMPUS360_DB_MODE: 'campus360_demo' }, onAbort: () => { abortedMissing = true; } }),
      /not defined/i
    );
    assert.strictEqual(abortedMissing, true);

    // Demo mode pointing URI at '/test' aborts before calling connect
    let abortedWrongUri = false;
    await assert.rejects(
      () => connectDB({ mongooseLib: mockMongoose, env: { CAMPUS360_DB_MODE: 'campus360_demo', MONGODB_URI: TEST_URI }, onAbort: () => { abortedWrongUri = true; } }),
      /BLOCKED STARTUP/i
    );
    assert.strictEqual(abortedWrongUri, true);
  });

  console.log(`\nPHASE 9 PREFLIGHT DB BARRIER OFFLINE SUITE: ${passed}/5 PASSED`);
}

main();
