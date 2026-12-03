const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const Attendance = require('../models/Attendance');
const InternalAssessment = require('../models/InternalAssessment');
const { DEMO_ACCOUNT_EMAILS } = require('../config/demoAccounts');
const { resolveUploadsBaseDir } = require('../middleware/uploadMiddleware');
const {
  EXPECTED_COUNTS,
  buildDemoDataset,
  validateDemoDataset,
  seedCampus360Demo,
} = require('../../tools/demo/seedDemoDatabase');
const {
  backupDemoDatabase,
  rollbackDemoSeededRecords,
} = require('../../tools/demo/demoDbLifecycle');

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

const buildMockConn = ({
  dbName = 'campus360_demo',
  existingUsers = [],
  existingCollectionNames = [],
  deleteCountPerModel = 1,
} = {}) => {
  const registeredModels = {};
  let closed = false;
  let dropped = false;
  const insertCounts = {};

  const makeModel = (name) => ({
    modelName: name,
    find: () => ({
      select: () => ({
        lean: async () => existingUsers,
      }),
    }),
    countDocuments: async () => existingUsers.length,
    create: async (doc) => {
      insertCounts[name] = (insertCounts[name] || 0) + 1;
      return doc;
    },
    insertMany: async (docs) => {
      insertCounts[name] = (insertCounts[name] || 0) + docs.length;
      return docs;
    },
    deleteMany: async ({ _id }) => {
      const n = Array.isArray(_id?.$in) ? _id.$in.length : deleteCountPerModel;
      return { deletedCount: n };
    },
  });

  return {
    conn: {
      name: dbName,
      host: 'mock-atlas-cluster',
      models: registeredModels,
      db: {
        databaseName: dbName,
        dropDatabase: async () => {
          dropped = true;
        },
        listCollections: () => ({
          toArray: async () => existingCollectionNames.map((n) => ({ name: n })),
        }),
        collection: (name) => ({
          find: () => ({
            toArray: async () => (name === 'users' ? existingUsers : []),
          }),
        }),
      },
      model: (name) => {
        if (!registeredModels[name]) registeredModels[name] = makeModel(name);
        return registeredModels[name];
      },
      close: async () => {
        closed = true;
      },
    },
    getState: () => ({ closed, dropped, insertCounts }),
  };
};

async function main() {
  let ephemeralCounter = 0;
  const dataset = buildDemoDataset({
    passwordProvider: (u) => `Synthetic#Pass_${++ephemeralCounter}_${u.key}`,
  });

  await test('1. Exact 17 collection counts and Mongoose schema validation pass', async () => {
    const res = validateDemoDataset(dataset);
    assert.strictEqual(res.valid, true, `Schema errors: ${res.errors.join('; ')}`);
    assert.deepStrictEqual(res.counts, EXPECTED_COUNTS);
    assert.strictEqual(Object.keys(EXPECTED_COUNTS).length, 17);
  });

  await test('2. Synthetic users have unique IDs/emails and exclude genuine & blocked accounts', async () => {
    const ids = dataset.users.map((u) => u.collegeId);
    const emails = dataset.users.map((u) => u.email);
    const roles = new Set(dataset.users.map((u) => u.role));

    assert.strictEqual(new Set(ids).size, 15);
    assert.strictEqual(new Set(emails).size, 15);
    assert.deepStrictEqual([...roles].sort(), ['admin', 'faculty', 'hod', 'student']);
    emails.forEach((e) => {
      assert(e.endsWith('@demo.sdit.ac.in'), `Unexpected demo email domain: ${e}`);
      assert(!DEMO_ACCOUNT_EMAILS.includes(e), `Blocked demoAccount email leaked: ${e}`);
    });
    assert(!ids.includes('ADMIN-001'));
    assert(!ids.includes('4SH24CS033'));
    assert(!dataset.users.some((u) => String(u._id) === '6b0eeee6a692e4b531844310'));
    assert(!dataset.users.some((u) => String(u._id) === '6b0ef316a692e4b53184431b'));
  });

  await test('3. Complete referential integrity across all 17 collections', async () => {
    const userIds = new Set(dataset.users.map((d) => String(d._id)));
    const courseIds = new Set(dataset.courses.map((d) => String(d._id)));
    const timetableIds = new Set(dataset.timetables.map((d) => String(d._id)));
    const assignIds = new Set(dataset.assignments.map((d) => String(d._id)));
    const noticeIds = new Set(dataset.notices.map((d) => String(d._id)));

    dataset.courses.forEach((c) => assert(userIds.has(String(c.faculty))));
    dataset.feestructures.forEach((f) => assert(userIds.has(String(f.createdBy))));
    dataset.timetables.forEach((t) =>
      t.slots.forEach((s) => {
        assert(courseIds.has(String(s.course)));
        assert(userIds.has(String(s.faculty)));
      })
    );
    dataset.attendances.forEach((a) => {
      assert(userIds.has(String(a.student)));
      assert(userIds.has(String(a.faculty)));
      assert(courseIds.has(String(a.course)));
      assert(timetableIds.has(String(a.timetable)));
    });
    dataset.internalassessments.forEach((ia) => {
      assert(courseIds.has(String(ia.course)));
      assert(userIds.has(String(ia.faculty)));
      ia.entries.forEach((e) => assert(userIds.has(String(e.student))));
    });
    dataset.feepayments.forEach((fp) => assert(userIds.has(String(fp.student))));
    dataset.backlogs.forEach((b) => {
      assert(userIds.has(String(b.student)));
      assert(courseIds.has(String(b.course)));
      assert(userIds.has(String(b.loggedBy)));
    });
    dataset.notices.forEach((n) => assert(userIds.has(String(n.publishedBy))));
    dataset.events.forEach((ev) => {
      assert(userIds.has(String(ev.coordinator)));
      ev.registrations.forEach((r) => assert(userIds.has(String(r.student))));
    });
    dataset.materials.forEach((m) => {
      assert(courseIds.has(String(m.course)));
      assert(userIds.has(String(m.uploadedBy)));
    });
    dataset.assignments.forEach((a) => {
      assert(courseIds.has(String(a.course)));
      assert(userIds.has(String(a.faculty)));
    });
    dataset.submissions.forEach((s) => {
      assert(assignIds.has(String(s.assignment)));
      assert(userIds.has(String(s.student)));
      if (s.gradedBy) assert(userIds.has(String(s.gradedBy)));
    });
    dataset.examschedules.forEach((es) => {
      assert(userIds.has(String(es.publishedBy)));
      es.slots.forEach((slot) => assert(courseIds.has(String(slot.course))));
    });
    dataset.examregistrations.forEach((er) => {
      assert(userIds.has(String(er.student)));
      er.subjects.forEach((sub) => assert(courseIds.has(String(sub.course))));
      er.revaluationRequests.forEach((rv) => assert(courseIds.has(String(rv.course))));
    });
    dataset.semesterresults.forEach((sr) => {
      assert(userIds.has(String(sr.student)));
      sr.subjects.forEach((sub) => assert(courseIds.has(String(sub.course))));
    });
    dataset.notifications.forEach((nt) => {
      assert(userIds.has(String(nt.recipient)));
      assert(userIds.has(String(nt.sender)));
      if (nt.notice) assert(noticeIds.has(String(nt.notice)));
      if (nt.assignment) assert(assignIds.has(String(nt.assignment)));
    });
  });

  await test('4. Attendance uses 10% per-course increments and exact 30-session overall statuses', async () => {
    const expectedOverall = {
      '4SD24CS901': { pct: 90, status: 'Eligible' },
      '4SD24CS902': { pct: 80, status: 'Eligible' },
      '4SD24CS903': { pct: 76.67, status: 'Eligible' },
      '4SD24CS904': { pct: 80, status: 'Eligible' },
      '4SD24CS905': { pct: 70, status: 'Condonation Required' },
      '4SD24CS906': { pct: 60, status: 'Critical Shortage' },
    };

    const userById = Object.fromEntries(dataset.users.map((u) => [String(u._id), u]));
    const byStudent = new Map();
    const byStudentCourse = new Map();

    for (const rec of dataset.attendances) {
      const cid = userById[String(rec.student)].collegeId;
      if (!byStudent.has(cid)) byStudent.set(cid, { total: 0, present: 0 });
      const sAgg = byStudent.get(cid);
      sAgg.total += 1;
      if (rec.status === 'Present') sAgg.present += 1;

      const scKey = `${cid}::${rec.course}`;
      if (!byStudentCourse.has(scKey)) byStudentCourse.set(scKey, { total: 0, present: 0 });
      const scAgg = byStudentCourse.get(scKey);
      scAgg.total += 1;
      if (rec.status === 'Present') scAgg.present += 1;
    }

    assert.strictEqual(byStudentCourse.size, 18); // 6 students * 3 courses
    for (const [, scAgg] of byStudentCourse.entries()) {
      assert.strictEqual(scAgg.total, 10);
      const coursePct = (scAgg.present / scAgg.total) * 100;
      assert.strictEqual(coursePct % 10, 0);
    }

    for (const [cid, exp] of Object.entries(expectedOverall)) {
      const sAgg = byStudent.get(cid);
      assert.strictEqual(sAgg.total, 30);
      const stats = Attendance.calculateStats(sAgg.total, sAgg.present, 75);
      assert.strictEqual(stats.percentage, exp.pct, `${cid} pct mismatch`);
      assert.strictEqual(stats.status, exp.status, `${cid} status mismatch`);
    }
  });

  await test('5. FeeStructure, FeePayment ledger math, and CIE calculation consistency pass', async () => {
    for (const fsDoc of dataset.feestructures) {
      const sum =
        fsDoc.tuitionFee +
        fsDoc.developmentFee +
        fsDoc.universityFee +
        fsDoc.labAndLibraryFee +
        fsDoc.examinationFee;
      assert.strictEqual(sum, fsDoc.totalAmount);
    }

    const netSet = new Set(dataset.feepayments.map((fp) => fp.netPayable));
    assert.strictEqual(netSet.size, 8);
    for (const fp of dataset.feepayments) {
      assert.strictEqual(fp.netPayable, fp.totalTuitionFee - fp.scholarshipOrConcession + fp.additionalCharges);
      assert.strictEqual(fp.balancePending, fp.netPayable - fp.amountPaid);
      assert(fp.auditHistory.length >= 1);
      if (fp.amountPaid === 0) assert.strictEqual(fp.paymentStatus, 'UNPAID');
      else if (fp.balancePending === 0) assert.strictEqual(fp.paymentStatus, 'PAID');
      else assert.strictEqual(fp.paymentStatus, 'PARTIALLY PAID');
    }

    for (const iaDoc of dataset.internalassessments) {
      for (const entry of iaDoc.entries) {
        const calc = InternalAssessment.calculateStudentEntry(entry, undefined, iaDoc.assessmentType);
        assert(calc.totalCieMarks >= 0 && calc.totalCieMarks <= 50);
        assert.strictEqual(calc.totalCieMarks, Math.round((calc.iaAverage + calc.assignmentTotal) * 100) / 100);
      }
    }
  });

  await test('6. Active vs cleared backlog records match CS905 and CS902', async () => {
    const userById = Object.fromEntries(dataset.users.map((u) => [String(u._id), u]));
    const courseById = Object.fromEntries(dataset.courses.map((c) => [String(c._id), c]));
    const mapped = dataset.backlogs.map((b) => ({
      collegeId: userById[String(b.student)].collegeId,
      code: courseById[String(b.course)].code,
      status: b.status,
    }));
    assert.deepStrictEqual(mapped, [
      { collegeId: '4SD24CS905', code: 'BCS304', status: 'active' },
      { collegeId: '4SD24CS902', code: 'BCS304', status: 'cleared' },
    ]);
  });

  await test('7. Approved exam dates & CS905 clash-free arrear schedule linking pass', async () => {
    const cseSem5 = dataset.examschedules.find((s) => s.department === 'CSE' && s.semester === 5);
    const cseSem3 = dataset.examschedules.find((s) => s.department === 'CSE' && s.semester === 3);
    const eceSem5 = dataset.examschedules.find((s) => s.department === 'ECE' && s.semester === 5);

    assert.strictEqual(cseSem5.status, 'published');
    assert.strictEqual(cseSem3.status, 'published');
    assert.strictEqual(eceSem5.status, 'draft');
    assert.deepStrictEqual(
      cseSem5.slots.map((s) => s.examDate.toISOString().slice(0, 10)),
      ['2026-12-07', '2026-12-09', '2026-12-11', '2026-12-14', '2026-12-16']
    );
    assert.deepStrictEqual(
      cseSem3.slots.map((s) => ({ d: s.examDate.toISOString().slice(0, 10), t: s.sessionTime })),
      [{ d: '2026-12-18', t: 'Afternoon (2:00 PM - 5:00 PM)' }]
    );
    assert.deepStrictEqual(
      eceSem5.slots.map((s) => s.examDate.toISOString().slice(0, 10)),
      ['2027-01-05', '2027-01-07']
    );

    const cs905 = dataset.users.find((u) => u.collegeId === '4SD24CS905');
    const reg905 = dataset.examregistrations.find((r) => String(r.student) === String(cs905._id));
    assert.strictEqual(reg905.registrationType, 'both');
    assert.strictEqual(reg905.subjects.length, 6);

    const bcs304Sub = reg905.subjects.find((s) => s.courseCode === 'BCS304');
    assert.strictEqual(bcs304Sub.isBacklog, true);
    assert.strictEqual(bcs304Sub.examDate.toISOString().slice(0, 10), '2026-12-18');
    assert.strictEqual(bcs304Sub.sessionTime, 'Afternoon (2:00 PM - 5:00 PM)');

    const slotKeys = reg905.subjects.map((s) => `${s.examDate.toISOString().slice(0, 10)}|${s.sessionTime}`);
    assert.strictEqual(new Set(slotKeys).size, 6, 'CS905 exam schedule has date/session conflict');
  });

  await test('8. Hall-ticket issued (5) and draft (1) registration split is valid', async () => {
    const issued = dataset.examregistrations.filter((r) => r.hallTicketIssued === true);
    const draft = dataset.examregistrations.filter((r) => r.hallTicketIssued === false);
    assert.strictEqual(issued.length, 5);
    assert.strictEqual(draft.length, 1);
    const cs906 = dataset.users.find((u) => u.collegeId === '4SD24CS906');
    assert.strictEqual(String(draft[0].student), String(cs906._id));
  });

  await test('9. Semester results split (4 published, 1 draft CS905, 1 unentered CS906)', async () => {
    const published = dataset.semesterresults.filter((r) => r.published === true);
    const draft = dataset.semesterresults.filter((r) => r.published === false);
    assert.strictEqual(published.length, 4);
    assert.strictEqual(draft.length, 1);

    const cs905 = dataset.users.find((u) => u.collegeId === '4SD24CS905');
    const cs906 = dataset.users.find((u) => u.collegeId === '4SD24CS906');
    assert.strictEqual(String(draft[0].student), String(cs905._id));
    assert(!dataset.semesterresults.some((r) => String(r.student) === String(cs906._id)));
  });

  await test('10. Notifications are all owned by synthetic students with unique dedupKeys', async () => {
    const studentIds = new Set(dataset.users.filter((u) => u.role === 'student').map((u) => String(u._id)));
    const keys = dataset.notifications.map((n) => n.dedupKey);
    assert.strictEqual(dataset.notifications.length, 10);
    assert.strictEqual(new Set(keys).size, 10);
    dataset.notifications.forEach((n) => assert(studentIds.has(String(n.recipient))));
  });

  await test('11. Upload directory resolves to uploads_demo in demo mode without creating folder on disk', async () => {
    const demoDir = resolveUploadsBaseDir({ CAMPUS360_DB_MODE: 'campus360_demo' });
    const defaultDir = resolveUploadsBaseDir({});
    assert.strictEqual(path.basename(demoDir), 'uploads_demo');
    assert.strictEqual(path.basename(defaultDir), 'uploads');
    assert.strictEqual(fs.existsSync(demoDir), false, 'uploads_demo must not exist during dry-run prep');
  });

  await test('12. Guarded seeder & lifecycle abort on wrong DB/unexpected data, stay idempotent, never call dropDatabase', async () => {
    const fakeUri = 'mongodb+srv://u:p@cluster0.example.mongodb.net/test?retryWrites=true';

    // a) Reject non-demo target DB at post-connect barrier
    const badMock = buildMockConn({ dbName: 'test' });
    await assert.rejects(
      () => seedCampus360Demo({
        rawUri: fakeUri,
        demoPassword: 'ephemeral-dry-run-pass',
        mongooseLib: { createConnection: () => ({ asPromise: async () => badMock.conn }) },
      }),
      /DEMO DATABASE SAFETY GUARD BLOCKED.*got "test"/i
    );
    assert.strictEqual(badMock.getState().closed, true);
    assert.strictEqual(badMock.getState().dropped, false);

    // b) Abort on unexpected non-manifest user email
    const dirtyMock = buildMockConn({
      dbName: 'campus360_demo',
      existingUsers: [{ email: 'unexpected.real@sdit.ac.in' }],
    });
    await assert.rejects(
      () => seedCampus360Demo({
        rawUri: fakeUri,
        demoPassword: 'ephemeral-dry-run-pass',
        mongooseLib: { createConnection: () => ({ asPromise: async () => dirtyMock.conn }) },
      }),
      /Unexpected non-manifest user/
    );
    assert.strictEqual(dirtyMock.getState().dropped, false);

    // c) Idempotent exit when full manifest already exists
    const fullMock = buildMockConn({
      dbName: 'campus360_demo',
      existingUsers: dataset.users.map((u) => ({ email: u.email })),
    });
    const idemRes = await seedCampus360Demo({
      rawUri: fakeUri,
      demoPassword: 'ephemeral-dry-run-pass',
      mongooseLib: { createConnection: () => ({ asPromise: async () => fullMock.conn }) },
    });
    assert.strictEqual(idemRes.status, 'already_seeded');
    assert.deepStrictEqual(fullMock.getState().insertCounts, {});

    // d) Clean insert path invokes hooks on users, internalassessments, submissions
    const emptyMock = buildMockConn({ dbName: 'campus360_demo', existingUsers: [] });
    const seedRes = await seedCampus360Demo({
      rawUri: fakeUri,
      demoPassword: 'ephemeral-dry-run-pass',
      mongooseLib: { createConnection: () => ({ asPromise: async () => emptyMock.conn }) },
    });
    assert.strictEqual(seedRes.status, 'seeded');
    assert.strictEqual(seedRes.database, 'campus360_demo');
    assert.strictEqual(emptyMock.getState().dropped, false);
    assert.strictEqual(emptyMock.getState().insertCounts.User, 15);
    assert.strictEqual(emptyMock.getState().insertCounts.InternalAssessment, 4);
    assert.strictEqual(emptyMock.getState().insertCounts.Submission, 3);
    assert.strictEqual(emptyMock.getState().insertCounts.Attendance, 180);

    // e) Backup writes verified JSON & rollback deletes only 79 manifest documents without dropDatabase
    const tmpBackupDir = fs.mkdtempSync(path.join(os.tmpdir(), 'c360-dry-backup-'));
    try {
      const bMock = buildMockConn({ dbName: 'campus360_demo', existingCollectionNames: ['users', 'courses'] });
      const bRes = await backupDemoDatabase({
        rawUri: fakeUri,
        backupDir: tmpBackupDir,
        mongooseLib: { createConnection: () => ({ asPromise: async () => bMock.conn }) },
      });
      assert.strictEqual(bRes.collectionCount, 2);
      assert(bRes.sha256.length === 64);
      assert(fs.existsSync(bRes.backupPath));
      assert.strictEqual(bMock.getState().dropped, false);
    } finally {
      fs.rmSync(tmpBackupDir, { recursive: true, force: true });
    }

    const rbMock = buildMockConn({ dbName: 'campus360_demo' });
    const rbRes = await rollbackDemoSeededRecords({
      rawUri: fakeUri,
      mongooseLib: { createConnection: () => ({ asPromise: async () => rbMock.conn }) },
    });
    assert.strictEqual(rbRes.database, 'campus360_demo');
    assert.strictEqual(rbRes.removedTotal, 259);
    assert.strictEqual(rbMock.getState().dropped, false);
  });

  await test('13. Submission pre-save hook resolves Assignment on dedicated connection without global mongoose', async () => {
    const mongoose = require('mongoose');
    const dedicatedConn = mongoose.createConnection();
    const AssignSchema = require('../models/Assignment').schema;
    const SubSchema = require('../models/Submission').schema;

    const DedicatedAssignment = dedicatedConn.model('Assignment', AssignSchema);
    const DedicatedSubmission = dedicatedConn.model('Submission', SubSchema);

    let dedicatedFindCalls = 0;
    const sampleSub = dataset.submissions[0];
    DedicatedAssignment.findById = async (id) => {
      dedicatedFindCalls += 1;
      assert.strictEqual(String(id), String(sampleSub.assignment));
      return { _id: id, dueDate: new Date('2026-12-25T00:00:00Z'), maxMarks: 10 };
    };

    const doc = new DedicatedSubmission(sampleSub);
    assert.strictEqual(doc.constructor.db, dedicatedConn);
    const saveHooks = DedicatedSubmission.schema.s.hooks._pres.get('save') || [];
    assert(saveHooks.length >= 1, 'Expected Submission pre-save hook');
    for (const h of saveHooks) {
      await h.fn.call(doc);
    }
    assert.strictEqual(dedicatedFindCalls, 1);
    assert.strictEqual(doc.isLate, false);

    const lateDoc = new DedicatedSubmission({ ...sampleSub, submittedAt: new Date('2026-12-30T00:00:00Z') });
    for (const h of saveHooks) {
      await h.fn.call(lateDoc);
    }
    assert.strictEqual(lateDoc.isLate, true);

    await assert.rejects(
      async () => {
        const badDoc = new DedicatedSubmission({ ...sampleSub, marksObtained: 15 });
        for (const h of saveHooks) {
          await h.fn.call(badDoc);
        }
      },
      /cannot exceed maximum allowable marks/i
    );
  });

  console.log(`\nPhase 9 Dry-Run Suite Complete: ${passed} checks passed.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
