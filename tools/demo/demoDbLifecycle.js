const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const dotenv = require('../../server/node_modules/dotenv');
const mongoose = require('../../server/node_modules/mongoose');
const {
  DEMO_DB_NAME,
  deriveDemoMongoUri,
  assertDemoDatabaseConnection,
} = require('../../server/config/demoDatabaseGuard');
const { bindDemoModels, buildDemoDataset } = require('./seedDemoDatabase');

const SERVER_DIR = path.resolve(__dirname, '..', '..', 'server');
const BACKUPS_DIR = path.join(SERVER_DIR, 'backups');

/**
 * Exports a verifiable JSON snapshot strictly from campus360_demo without ever touching 'test'
 * or overwriting prior backup archives.
 */
const backupDemoDatabase = async ({
  envPath = path.join(SERVER_DIR, '.env'),
  mongooseLib = mongoose,
  rawUri,
  backupDir = BACKUPS_DIR,
} = {}) => {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Demo backup lifecycle is disabled when NODE_ENV=production.');
  }
  const fileEnv = fs.existsSync(envPath) ? dotenv.parse(fs.readFileSync(envPath)) : {};
  const demoUri = deriveDemoMongoUri(rawUri || process.env.MONGODB_URI || fileEnv.MONGODB_URI);

  const conn = await mongooseLib.createConnection(demoUri, { serverSelectionTimeoutMS: 8000 }).asPromise();
  try {
    assertDemoDatabaseConnection(conn);
    const cols = (await conn.db.listCollections().toArray()).map((c) => c.name).sort();
    const collections = {};
    for (const name of cols) {
      collections[name] = await conn.db.collection(name).find({}).toArray();
    }

    if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });
    const outPath = path.join(backupDir, `demo-backup-${DEMO_DB_NAME}-${Date.now()}.json`);
    if (fs.existsSync(outPath)) {
      throw new Error(`Refusing to overwrite existing backup file: ${outPath}`);
    }

    const payload = JSON.stringify({ database: conn.name, createdAt: new Date().toISOString(), collections }, null, 2);
    const sha256 = crypto.createHash('sha256').update(payload).digest('hex');
    fs.writeFileSync(outPath, payload, 'utf8');

    // Verify backup integrity immediately
    const parsedBack = JSON.parse(fs.readFileSync(outPath, 'utf8'));
    if (parsedBack.database !== DEMO_DB_NAME) {
      throw new Error('Backup integrity check failed: database name mismatch.');
    }

    return { backupPath: outPath, sha256, collectionCount: cols.length };
  } finally {
    await conn.close();
  }
};

/**
 * Controlled rollback targeting strictly synthetic manifest IDs inside campus360_demo.
 * Never calls dropDatabase() and refuses execution on 'test' or any other DB.
 */
const rollbackDemoSeededRecords = async ({
  envPath = path.join(SERVER_DIR, '.env'),
  mongooseLib = mongoose,
  rawUri,
} = {}) => {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Demo rollback lifecycle is disabled when NODE_ENV=production.');
  }
  const fileEnv = fs.existsSync(envPath) ? dotenv.parse(fs.readFileSync(envPath)) : {};
  const demoUri = deriveDemoMongoUri(rawUri || process.env.MONGODB_URI || fileEnv.MONGODB_URI);

  const conn = await mongooseLib.createConnection(demoUri, { serverSelectionTimeoutMS: 8000 }).asPromise();
  try {
    assertDemoDatabaseConnection(conn);
    const models = bindDemoModels(conn);
    const dataset = buildDemoDataset({
      passwordProvider: () => crypto.randomBytes(8).toString('hex'),
    });

    const deletePlan = [
      [models.Notification, dataset.notifications],
      [models.SemesterResult, dataset.semesterresults],
      [models.ExamRegistration, dataset.examregistrations],
      [models.ExamSchedule, dataset.examschedules],
      [models.Submission, dataset.submissions],
      [models.Assignment, dataset.assignments],
      [models.Material, dataset.materials],
      [models.Event, dataset.events],
      [models.Notice, dataset.notices],
      [models.Backlog, dataset.backlogs],
      [models.FeePayment, dataset.feepayments],
      [models.InternalAssessment, dataset.internalassessments],
      [models.Attendance, dataset.attendances],
      [models.Timetable, dataset.timetables],
      [models.FeeStructure, dataset.feestructures],
      [models.Course, dataset.courses],
      [models.User, dataset.users],
    ];

    let removedTotal = 0;
    for (const [Model, docs] of deletePlan) {
      assertDemoDatabaseConnection(conn);
      if (conn?.name !== DEMO_DB_NAME || conn?.db?.databaseName !== DEMO_DB_NAME) {
        throw new Error(
          `STRICT DEMO ROLLBACK GUARD ABORTED: name="${conn?.name || 'missing'}", databaseName="${conn?.db?.databaseName || 'missing'}"`
        );
      }
      const ids = docs.map((d) => d._id);
      const res = await Model.deleteMany({ _id: { $in: ids } });
      removedTotal += res.deletedCount || 0;
    }

    return { database: conn.name, removedTotal };
  } finally {
    await conn.close();
  }
};

module.exports = {
  backupDemoDatabase,
  rollbackDemoSeededRecords,
};
