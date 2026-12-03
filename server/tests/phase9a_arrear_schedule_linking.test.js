const assert = require('assert');
const mongoose = require('mongoose');
const Course = require('../models/Course');
const ExamSchedule = require('../models/ExamSchedule');
const ExamRegistration = require('../models/ExamRegistration');
const User = require('../models/User');
const Backlog = require('../models/Backlog');
const {
  getExamRegistrationCandidates,
  createExamRegistrations,
} = require('../controllers/examController');

function mockRes() {
  return {
    statusCode: 200,
    body: null,
    status(c) {
      this.statusCode = c;
      return this;
    },
    json(p) {
      this.body = p;
      return this;
    },
  };
}

const oid = (hex) => new mongoose.Types.ObjectId('6b200000000000000000' + hex);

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
  const stuId = oid('1001');
  const bcs503Id = oid('5003');
  const bcs504Id = oid('5004');
  const bcs304Id = oid('3004');

  const origCourseFind = Course.find;
  const origSchedFind = ExamSchedule.find;
  const origSchedFindOne = ExamSchedule.findOne;
  const origUserFind = User.find;
  const origRegFind = ExamRegistration.find;
  const origRegExists = ExamRegistration.exists;
  const origRegInsertMany = ExamRegistration.insertMany;
  const origBacklogFind = Backlog.find;

  const sem5Date = new Date('2026-12-18T00:00:00.000Z');
  const sem3ArrearDate = new Date('2026-12-28T00:00:00.000Z');
  const draftOnlyDate = new Date('2026-12-30T00:00:00.000Z');

  try {
    // 1. Regular (Sem 5) + Arrear (Sem 3) issued registration auto-links each course from its own published schedule
    await test('1. Regular Sem 5 and Arrear Sem 3 subjects auto-link exact dates from respective published schedules', async () => {
      let capturedScheduleQuery = null;
      let capturedInsertDocs = null;

      User.find = () => ({
        select: async () => [
          { _id: stuId, collegeId: '4SD24CS905', name: 'Demo Stu 5', department: 'CSE', semester: 5, role: 'student', isActive: true },
        ],
      });
      Course.find = async () => [
        { _id: bcs503Id, code: 'BCS503', name: 'DBMS', department: 'CSE', semester: 5, isActive: true },
        { _id: bcs504Id, code: 'BCS504', name: 'TOC', department: 'CSE', semester: 5, isActive: true },
        { _id: bcs304Id, code: 'BCS304', name: 'DSA', department: 'CSE', semester: 3, isActive: true },
      ];
      ExamSchedule.find = async (q) => {
        capturedScheduleQuery = q;
        return [
          {
            department: 'CSE',
            semester: 5,
            examSession: 'Dec 2026 / Jan 2027',
            status: 'published',
            slots: [{ course: bcs503Id, examDate: sem5Date, sessionTime: 'Morning (9:30 AM - 12:30 PM)' }],
            // Note: BCS504 intentionally omitted from Sem 5 schedule to prove no cross-course leakage!
          },
          {
            department: 'CSE',
            semester: 3,
            examSession: 'Dec 2026 / Jan 2027',
            status: 'published',
            slots: [{ course: bcs304Id, examDate: sem3ArrearDate, sessionTime: 'Afternoon (2:00 PM - 5:00 PM)' }],
          },
        ];
      };
      ExamRegistration.find = (q) => {
        if (q?.student) return { select: async () => [] };
        return {
          populate: () => ({ populate: async () => capturedInsertDocs }),
        };
      };
      ExamRegistration.exists = async () => false;
      ExamRegistration.insertMany = async (docs) => {
        capturedInsertDocs = docs.map((d, i) => ({ _id: oid(`900${i + 1}`), ...d }));
        return capturedInsertDocs;
      };

      const res = mockRes();
      await createExamRegistrations(
        {
          body: {
            studentId: String(stuId),
            department: 'CSE',
            semester: 5,
            examSession: 'Dec 2026 / Jan 2027',
            registrationType: 'both',
            hallTicketIssued: true,
            subjects: [
              { course: String(bcs503Id), isBacklog: false },
              { course: String(bcs504Id), isBacklog: false }, // no slot!
              { course: String(bcs304Id), isBacklog: true },
            ],
          },
        },
        res
      );

      assert.strictEqual(res.statusCode, 201);
      // Must query ONLY published schedules for issued registrations!
      assert.strictEqual(capturedScheduleQuery.status, 'published');
      assert.strictEqual(capturedScheduleQuery.$or.length, 2);

      const insertedSubjects = capturedInsertDocs[0].subjects;
      const s503 = insertedSubjects.find((s) => String(s.course) === String(bcs503Id));
      const s504 = insertedSubjects.find((s) => String(s.course) === String(bcs504Id));
      const s304 = insertedSubjects.find((s) => String(s.course) === String(bcs304Id));

      assert.strictEqual(s503.examDate.toISOString(), sem5Date.toISOString());
      assert.strictEqual(s503.sessionTime, 'Morning (9:30 AM - 12:30 PM)');
      // Unscheduled course must NOT inherit another course's date
      assert.strictEqual(s504.examDate, null);
      // Lower-semester arrear MUST get Sem 3 schedule slot date & afternoon timing
      assert.strictEqual(s304.isBacklog, true);
      assert.strictEqual(s304.examDate.toISOString(), sem3ArrearDate.toISOString());
      assert.strictEqual(s304.sessionTime, 'Afternoon (2:00 PM - 5:00 PM)');
    });

    // 2. Draft schedules are never used for issued registrations; explicit dates are preserved
    await test('2. Draft schedules excluded for issued registrations; explicit Admin date/session preserved', async () => {
      let capturedInsertDocs = null;
      const explicitDate = '2027-01-04T00:00:00.000Z';

      ExamSchedule.find = async (q) => {
        // Respect status filter: return draft schedule ONLY if status !== 'published'
        if (q.status === 'published') return [];
        return [
          {
            department: 'CSE',
            semester: 3,
            examSession: 'Dec 2026 / Jan 2027',
            status: 'draft',
            slots: [{ course: bcs304Id, examDate: draftOnlyDate, sessionTime: 'Afternoon (2:00 PM - 5:00 PM)' }],
          },
        ];
      };
      ExamRegistration.insertMany = async (docs) => {
        capturedInsertDocs = docs.map((d, i) => ({ _id: oid(`910${i + 1}`), ...d }));
        return capturedInsertDocs;
      };
      ExamRegistration.find = (q) => {
        if (q?.student) return { select: async () => [] };
        return { populate: () => ({ populate: async () => capturedInsertDocs }) };
      };

      const res = mockRes();
      await createExamRegistrations(
        {
          body: {
            studentId: String(stuId),
            department: 'CSE',
            semester: 5,
            examSession: 'Dec 2026 / Jan 2027',
            registrationType: 'both',
            hallTicketIssued: true,
            subjects: [
              { course: String(bcs304Id), isBacklog: true }, // only draft schedule exists -> must stay null!
              { course: String(bcs503Id), isBacklog: false, examDate: explicitDate, sessionTime: 'Afternoon (2:00 PM - 5:00 PM)' },
            ],
          },
        },
        res
      );

      assert.strictEqual(res.statusCode, 201);
      const subj304 = capturedInsertDocs[0].subjects.find((s) => String(s.course) === String(bcs304Id));
      const subj503 = capturedInsertDocs[0].subjects.find((s) => String(s.course) === String(bcs503Id));
      assert.strictEqual(subj304.examDate, null, 'Draft schedule must NOT leak into issued hall ticket');
      assert.strictEqual(subj503.examDate.toISOString(), explicitDate, 'Explicit date must be preserved');
      assert.strictEqual(subj503.sessionTime, 'Afternoon (2:00 PM - 5:00 PM)');
    });

    // 3. getExamRegistrationCandidates returns both Sem 5 published schedule and Sem 3 published arrearSchedules
    await test('3. getExamRegistrationCandidates returns matching published arrearSchedules for active backlogs', async () => {
      User.find = () => ({
        select: () => ({
          sort: async () => [{ _id: stuId, collegeId: '4SD24CS905', name: 'Demo Stu 5', department: 'CSE', semester: 5 }],
        }),
      });
      Course.find = () => ({
        sort: async () => [{ _id: bcs503Id, code: 'BCS503', department: 'CSE', semester: 5 }],
      });
      ExamRegistration.find = () => ({ select: async () => [] });
      ExamSchedule.findOne = () => ({
        populate: async () => ({ _id: oid('7005'), department: 'CSE', semester: 5, status: 'published', slots: [] }),
      });
      Backlog.find = () => ({
        populate: async () => [
          { _id: oid('8001'), student: stuId, status: 'active', course: { _id: bcs304Id, code: 'BCS304', department: 'CSE', semester: 3 } },
        ],
      });
      ExamSchedule.find = () => ({
        populate: async () => [{ _id: oid('7003'), department: 'CSE', semester: 3, status: 'published', slots: [{ course: bcs304Id }] }],
      });

      const res = mockRes();
      await getExamRegistrationCandidates(
        { query: { department: 'CSE', semester: '5', examSession: 'Dec 2026 / Jan 2027' } },
        res
      );

      assert.strictEqual(res.statusCode, 200);
      assert.strictEqual(res.body.data.schedule.semester, 5);
      assert.strictEqual(res.body.data.arrearSchedules.length, 1);
      assert.strictEqual(res.body.data.arrearSchedules[0].semester, 3);
    });
  } finally {
    Course.find = origCourseFind;
    ExamSchedule.find = origSchedFind;
    ExamSchedule.findOne = origSchedFindOne;
    User.find = origUserFind;
    ExamRegistration.find = origRegFind;
    ExamRegistration.exists = origRegExists;
    ExamRegistration.insertMany = origRegInsertMany;
    Backlog.find = origBacklogFind;
  }

  console.log(`\nPHASE 9A ARREAR SCHEDULE LINKING OFFLINE SUITE: ${passed}/3 TEST GROUPS PASSED`);
}

main();
