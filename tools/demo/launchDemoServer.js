const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const dotenv = require('../../server/node_modules/dotenv');
const mongoose = require('../../server/node_modules/mongoose');
const {
  DEMO_DB_NAME,
  deriveDemoMongoUri,
  assertDemoDatabaseConnection,
} = require('../../server/config/demoDatabaseGuard');

const SERVER_DIR = path.resolve(__dirname, '..', '..', 'server');
const DEFAULT_ENV_PATH = path.join(SERVER_DIR, '.env');

/**
 * Reads environment config cleanly without modifying server/.env or caller process.env,
 * verifies the isolated '/campus360_demo' connection, and spawns server.js in memory.
 */
const buildDemoLaunchConfig = ({
  envPath = DEFAULT_ENV_PATH,
  baseEnv = process.env,
} = {}) => {
  if (baseEnv?.NODE_ENV === 'production' || process.env.NODE_ENV === 'production') {
    throw new Error('Demo launcher is disabled when NODE_ENV=production.');
  }
  let fileEnv = {};
  if (envPath && fs.existsSync(envPath)) {
    fileEnv = dotenv.parse(fs.readFileSync(envPath));
  }

  const rawUri = baseEnv.MONGODB_URI || fileEnv.MONGODB_URI;
  const demoUri = deriveDemoMongoUri(rawUri);

  // Return an isolated env copy strictly for the demo child process
  return {
    demoUri,
    childEnv: {
      ...fileEnv,
      ...baseEnv,
      MONGODB_URI: demoUri,
      CAMPUS360_DB_MODE: DEMO_DB_NAME,
    },
  };
};

/**
 * Connects strictly to verify handshake database === 'campus360_demo' before spawning server.
 * Supports dependency injection for offline unit tests.
 */
const launchDemoServer = async ({
  envPath = DEFAULT_ENV_PATH,
  baseEnv = process.env,
  mongooseLib = mongoose,
  spawnFn = spawn,
  stdio = 'inherit',
} = {}) => {
  const { demoUri, childEnv } = buildDemoLaunchConfig({ envPath, baseEnv });

  const probeConn = await mongooseLib
    .createConnection(demoUri, { serverSelectionTimeoutMS: 8000 })
    .asPromise();

  try {
    assertDemoDatabaseConnection(probeConn);
  } finally {
    await probeConn.close();
  }

  const child = spawnFn(process.execPath, [path.join(SERVER_DIR, 'server.js')], {
    cwd: SERVER_DIR,
    env: childEnv,
    stdio,
  });

  return child;
};

if (require.main === module) {
  launchDemoServer()
    .then((child) => {
      console.log(`🚀 Campus360 Demo Server launched safely against database "${DEMO_DB_NAME}".`);
      const shutdown = () => {
        child.kill('SIGTERM');
        process.exit(0);
      };
      process.on('SIGINT', shutdown);
      process.on('SIGTERM', shutdown);
    })
    .catch((err) => {
      console.error('❌ [DEMO LAUNCHER ABORTED]:', err.message);
      process.exit(1);
    });
}

module.exports = {
  buildDemoLaunchConfig,
  launchDemoServer,
};
