const mongoose = require('mongoose');
const {
  DEMO_DB_NAME,
  inspectMongoUriTarget,
  assertDemoDatabaseConnection,
} = require('./demoDatabaseGuard');

const FORBIDDEN_PRODUCTION_DBS = new Set([DEMO_DB_NAME, 'test']);

const defaultAbort = (err) => {
  console.error(`❌ FATAL [DB SAFETY GUARD]: ${err.message}`);
  process.exit(1);
};

const createProductionGuardError = (message) => {
  const err = new Error(message);
  err.isFatalProductionGuard = true;
  return err;
};

const closeConnectionSafely = async (conn, mongooseLib) => {
  try {
    if (conn?.connection && typeof conn.connection.close === 'function') {
      await conn.connection.close();
    } else if (typeof mongooseLib.disconnect === 'function') {
      await mongooseLib.disconnect();
    }
  } catch (closeErr) {
    console.warn(`⚠️ Failed to close rejected database connection: ${closeErr.message}`);
  }
};

const connectDB = async ({
  mongooseLib = mongoose,
  env = process.env,
  onAbort = defaultAbort,
} = {}) => {
  const isProdMode = env?.NODE_ENV === 'production';
  const isDemoMode = !isProdMode && env?.CAMPUS360_DB_MODE === DEMO_DB_NAME;

  try {
    const uri = env?.MONGODB_URI;
    if (!uri || !String(uri).trim()) {
      throw new Error('MONGODB_URI is not defined in your .env file.');
    }

    if (isProdMode) {
      if (env?.CAMPUS360_DB_MODE === DEMO_DB_NAME) {
        throw createProductionGuardError(
          `PRODUCTION DATABASE SAFETY GUARD BLOCKED STARTUP: Forbidden CAMPUS360_DB_MODE="${DEMO_DB_NAME}" when NODE_ENV="production".`
        );
      }
      const { effectiveDbName } = inspectMongoUriTarget(uri);
      if (FORBIDDEN_PRODUCTION_DBS.has(effectiveDbName)) {
        throw createProductionGuardError(
          `PRODUCTION DATABASE SAFETY GUARD BLOCKED STARTUP: Forbidden database "${effectiveDbName}" when NODE_ENV="production".`
        );
      }
    }

    if (isDemoMode) {
      const { effectiveDbName } = inspectMongoUriTarget(uri);
      if (effectiveDbName !== DEMO_DB_NAME) {
        throw new Error(
          `DEMO DATABASE SAFETY GUARD BLOCKED STARTUP: Expected URI database "${DEMO_DB_NAME}", got "${effectiveDbName}".`
        );
      }
    }

    let conn;
    try {
      // Primary connection attempt with 5s timeout
      conn = await mongooseLib.connect(uri, {
        serverSelectionTimeoutMS: 5000,
      });
    } catch (primaryErr) {
      console.warn(`⚠️ Primary MongoDB connection error: ${primaryErr.message}. Retrying with IPv6 dual-stack fallback...`);
      conn = await mongooseLib.connect(uri, {
        family: 6,
        serverSelectionTimeoutMS: 8000,
      });
    }

    if (isProdMode) {
      const connDbName = conn?.connection?.name || '';
      const driverDbName = conn?.connection?.db?.databaseName || '';
      const forbiddenMatch = [connDbName, driverDbName].find((db) => FORBIDDEN_PRODUCTION_DBS.has(db));
      if (forbiddenMatch || (!connDbName && !driverDbName)) {
        await closeConnectionSafely(conn, mongooseLib);
        throw createProductionGuardError(
          `PRODUCTION DATABASE SAFETY GUARD BLOCKED OPERATION: Forbidden database "${forbiddenMatch || 'unknown'}" in production.`
        );
      }
    }

    if (isDemoMode) {
      try {
        assertDemoDatabaseConnection(conn?.connection);
      } catch (guardErr) {
        await closeConnectionSafely(conn, mongooseLib);
        throw guardErr;
      }
    }

    console.log(`✅ MongoDB Atlas Connected: ${conn.connection.host}`);
    return true;
  } catch (error) {
    console.error(`❌ MongoDB Connection Error: ${error.message}`);
    if (isDemoMode || error?.isFatalProductionGuard) {
      onAbort(error);
      throw error;
    }
    return false;
  }
};

module.exports = connectDB;
