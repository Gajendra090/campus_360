const DEMO_DB_NAME = 'campus360_demo';
const ALLOWED_MONGO_PROTOCOLS = new Set(['mongodb:', 'mongodb+srv:']);

/**
 * Inspects a MongoDB connection URI without returning credentials,
 * returning the effective target database name ('test' when pathname is '/' or '/test').
 */
const inspectMongoUriTarget = (rawUri) => {
  if (!rawUri || typeof rawUri !== 'string' || !rawUri.trim()) {
    throw new Error('MONGODB_URI is missing or empty.');
  }

  let parsed;
  try {
    parsed = new URL(rawUri.trim());
  } catch {
    throw new Error('MONGODB_URI is not a valid URL.');
  }

  if (!ALLOWED_MONGO_PROTOCOLS.has(parsed.protocol)) {
    throw new Error(`Unsupported MongoDB URI protocol: ${parsed.protocol}`);
  }

  if (!parsed.hostname) {
    throw new Error('MONGODB_URI must include a valid host.');
  }

  const trimmedPath = parsed.pathname.replace(/^\/+/, '').replace(/\/+$/, '');
  if (trimmedPath.includes('/')) {
    throw new Error('MONGODB_URI contains an invalid nested database path and cannot be safely rewritten.');
  }

  const effectiveDbName = trimmedPath === '' ? 'test' : trimmedPath;
  return {
    parsed,
    rawDbPath: trimmedPath,
    effectiveDbName,
  };
};

/**
 * Derives an isolated URI targeting '/campus360_demo' in memory without editing .env files.
 * Rejects missing, invalid, or non-'test' URIs so unexpected databases are never hijacked.
 */
const deriveDemoMongoUri = (rawUri) => {
  const { parsed, effectiveDbName } = inspectMongoUriTarget(rawUri);

  if (effectiveDbName !== 'test' && effectiveDbName !== DEMO_DB_NAME) {
    throw new Error(
      `Refusing to rewrite MONGODB_URI: expected source database "test" (or default "/") but found "${effectiveDbName}".`
    );
  }

  const derivedUrl = new URL(parsed.toString());
  derivedUrl.pathname = `/${DEMO_DB_NAME}`;

  const reParsed = new URL(derivedUrl.toString());
  if (reParsed.pathname !== `/${DEMO_DB_NAME}`) {
    throw new Error('Derived MongoDB URI failed pathname verification.');
  }

  return reParsed.toString();
};

/**
 * Hard runtime guard required prior to any write operation in the demo database.
 * Immediately throws if the active connection is 'test' or anything other than 'campus360_demo'.
 */
const assertDemoDatabaseConnection = (conn) => {
  const dbName = conn?.name || conn?.db?.databaseName || '';
  if (dbName !== DEMO_DB_NAME) {
    throw new Error(
      `DEMO DATABASE SAFETY GUARD BLOCKED OPERATION: Expected "${DEMO_DB_NAME}", got "${dbName || 'unknown'}".`
    );
  }
  if (conn?.db?.databaseName && conn.db.databaseName !== DEMO_DB_NAME) {
    throw new Error(
      `DEMO DATABASE SAFETY GUARD BLOCKED OPERATION: Driver databaseName mismatch "${conn.db.databaseName}".`
    );
  }
  return true;
};

module.exports = {
  DEMO_DB_NAME,
  inspectMongoUriTarget,
  deriveDemoMongoUri,
  assertDemoDatabaseConnection,
};
