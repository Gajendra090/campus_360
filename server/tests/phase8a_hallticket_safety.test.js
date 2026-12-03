const assert = require('assert');
const mongoose = require('mongoose');
const ExamRegistration = require('../models/ExamRegistration');
const User = require('../models/User');
const {
  getStudentHallTicket,
  applyForRevaluation,
  toggleHallTicketIssuance,
  deleteExamRegistration,
} = require('../controllers/examController');

function mockRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

const oid = (hexSuffix) => new mongoose.Types.ObjectId('6b100000000000000000' + hexSuffix);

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
  const stuAId = oid('aa01');
  const stuBId = oid('bb02');
  const regId = oid('cc03');
  const course1 = oid('dd04');

  // Restore originals between stubs safely
  const origFindById = ExamRegistration.findById;
  const origFindOne = ExamRegistration.findOne;
  const origUserFindById = User.findById;

  try {
    // 1. Admin can delete an unissued draft registration (HTTP 200)
    await test('1. Admin can delete an unissued draft registration (HTTP 200)', async () => {
      let deleteCalled = false;
      ExamRegistration.findById = async () => ({
        _id: regId,
        hallTicketIssued: false,
        deleteOne: async () => { deleteCalled = true; },
      });
      const res = mockRes();
      await deleteExamRegistration({ params: { id: String(regId) } }, res);
      assert.strictEqual(res.statusCode, 200);
      assert.strictEqual(res.body.success, true);
      assert.strictEqual(deleteCalled, true);
    });

    // 2. Admin cannot delete an already-issued registration -> HTTP 409 Conflict
    await test('2. Admin cannot delete an issued registration (HTTP 409)', async () => {
      let deleteCalled = false;
      ExamRegistration.findById = async () => ({
        _id: regId,
        hallTicketIssued: true,
        deleteOne: async () => { deleteCalled = true; },
      });
      const res = mockRes();
      await deleteExamRegistration({ params: { id: String(regId) } }, res);
      assert.strictEqual(res.statusCode, 409);
      assert.strictEqual(res.body.success, false);
      assert.strictEqual(deleteCalled, false);
    });

    // 3 & 6. Draft & Revoked hall tickets remain hidden from students (queries strictly { hallTicketIssued: true })
    await test('3 & 6. Student hall ticket query strictly enforces { hallTicketIssued: true } hiding drafts & revoked tickets', async () => {
      let capturedQuery = null;
      User.findById = () => ({
        select: async () => ({ _id: stuAId, role: 'student', department: 'CSE', semester: 5 }),
      });
      ExamRegistration.findOne = (q) => {
        capturedQuery = q;
        return {
          sort: () => ({
            populate: async () => null, // Simulated hidden draft/revoked doc
          }),
        };
      };
      const res = mockRes();
      await getStudentHallTicket({ user: { _id: stuAId, role: 'student' }, params: {}, query: {} }, res);
      assert.strictEqual(res.statusCode, 200);
      assert.strictEqual(capturedQuery.hallTicketIssued, true);
      assert.strictEqual(res.body.data.hallTicket, null);
    });

    // 4. Revoking & reissuing a registration updates hallTicketIssued & issueDate safely
    await test('4. Revoking and reissuing a registration transitions state safely', async () => {
      const doc = {
        _id: regId,
        hallTicketIssued: true,
        issueDate: new Date('2026-01-01T00:00:00Z'),
        save: async () => {},
      };
      ExamRegistration.findById = (id) => {
        // First call returns doc directly, second call (populate chain) returns query chain
        if (typeof id === 'string') {
          return Object.assign(Promise.resolve(doc), {
            populate: () => ({ populate: async () => doc }),
          });
        }
        return { populate: () => ({ populate: async () => doc }) };
      };

      const resRevoke = mockRes();
      await toggleHallTicketIssuance({ params: { id: String(regId) }, body: { hallTicketIssued: false } }, resRevoke);
      assert.strictEqual(resRevoke.statusCode, 200);
      assert.strictEqual(doc.hallTicketIssued, false);

      const resReissue = mockRes();
      await toggleHallTicketIssuance({ params: { id: String(regId) }, body: { hallTicketIssued: true } }, resReissue);
      assert.strictEqual(resReissue.statusCode, 200);
      assert.strictEqual(doc.hallTicketIssued, true);
    });

    // 5. Students can view only their own hall tickets; cross-student :id or ?studentId returns 403
    await test('5. Cross-student hall ticket access returns HTTP 403 with zero data leaked', async () => {
      const resParam = mockRes();
      await getStudentHallTicket(
        { user: { _id: stuAId, role: 'student' }, params: { id: String(stuBId) }, query: {} },
        resParam
      );
      assert.strictEqual(resParam.statusCode, 403);
      assert.strictEqual(resParam.body.data, undefined);

      const resQuery = mockRes();
      await getStudentHallTicket(
        { user: { _id: stuAId, role: 'student' }, params: {}, query: { studentId: String(stuBId) } },
        resQuery
      );
      assert.strictEqual(resQuery.statusCode, 403);
      assert.strictEqual(resQuery.body.data, undefined);
    });

    // 7. Revaluation matches student + hallTicketIssued:true + subjects.course + examSession
    await test('7. Revaluation enforces student, issued status, courseId, and examSession matching', async () => {
      let capturedQuery = null;
      let savedReval = false;
      ExamRegistration.findOne = (q) => {
        capturedQuery = q;
        return {
          sort: async () => ({
            revaluationRequests: [],
            save: async () => { savedReval = true; },
          }),
        };
      };
      const res = mockRes();
      await applyForRevaluation(
        {
          user: { _id: stuAId, role: 'student' },
          body: { courseId: String(course1), examSession: 'Dec 2026 / Jan 2027', remarks: 'Recheck Q4' },
        },
        res
      );
      assert.strictEqual(res.statusCode, 200);
      assert.strictEqual(savedReval, true);
      assert.strictEqual(String(capturedQuery.student), String(stuAId));
      assert.strictEqual(capturedQuery.hallTicketIssued, true);
      assert.strictEqual(capturedQuery['subjects.course'], String(course1));
      assert.strictEqual(capturedQuery.examSession, 'Dec 2026 / Jan 2027');

      // Duplicate pending request blocked 409
      ExamRegistration.findOne = () => ({
        sort: async () => ({
          revaluationRequests: [{ course: course1, status: 'pending' }],
        }),
      });
      const resDup = mockRes();
      await applyForRevaluation(
        { user: { _id: stuAId, role: 'student' }, body: { courseId: String(course1), examSession: 'Dec 2026 / Jan 2027' } },
        resDup
      );
      assert.strictEqual(resDup.statusCode, 409);
    });
  } finally {
    ExamRegistration.findById = origFindById;
    ExamRegistration.findOne = origFindOne;
    User.findById = origUserFindById;
  }

  console.log(`\nHALL-TICKET SAFETY OFFLINE SUITE: ${passed}/6 TEST GROUPS PASSED (COVERING ALL 7 BEHAVIORS)`);
}

main();
