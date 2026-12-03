const express = require('express');
const router = express.Router();
const {
  getExamTimetable,
  getStudentHallTicket,
  getSemesterResults,
  applyForRevaluation,
  getAllExamSchedules,
  createExamSchedule,
  updateExamSchedule,
  deleteExamSchedule,
  getResultCandidates,
  getAllSemesterResults,
  createSemesterResult,
  updateSemesterResult,
  toggleSemesterResultPublish,
  deleteSemesterResult,
  getExamRegistrationCandidates,
  getAllExamRegistrations,
  createExamRegistrations,
  updateExamRegistration,
  toggleHallTicketIssuance,
  batchIssueHallTickets,
  deleteExamRegistration,
} = require('../controllers/examController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.use(protect);

// Existing Student / Shared Read & Revaluation Routes
router.get('/timetable', getExamTimetable);
router.get('/hall-ticket', getStudentHallTicket);
router.get('/hall-ticket/:id', getStudentHallTicket);
router.get('/my-results', authorize('student'), getSemesterResults);
router.post('/revaluation', authorize('student'), applyForRevaluation);

// Admin Exam Timetable Authoring Routes
router.get('/schedules', authorize('admin'), getAllExamSchedules);
router.post('/schedule', authorize('admin'), createExamSchedule);
router.put('/schedule/:id', authorize('admin'), updateExamSchedule);
router.delete('/schedule/:id', authorize('admin'), deleteExamSchedule);

// Admin Semester Result Publishing & Read-Only Dept View Routes
router.get('/results/candidates', authorize('admin'), getResultCandidates);
router.get('/results', authorize('admin', 'hod', 'faculty'), getAllSemesterResults);
router.post('/results', authorize('admin'), createSemesterResult);
router.put('/results/:id', authorize('admin'), updateSemesterResult);
router.patch('/results/:id/publish', authorize('admin'), toggleSemesterResultPublish);
router.delete('/results/:id', authorize('admin'), deleteSemesterResult);

// Admin Exam Registration & Hall Ticket Management Routes
router.get('/registrations/candidates', authorize('admin'), getExamRegistrationCandidates);
router.get('/registrations', authorize('admin'), getAllExamRegistrations);
router.post('/registrations', authorize('admin'), createExamRegistrations);
router.patch('/registrations/batch-issue', authorize('admin'), batchIssueHallTickets);
router.put('/registrations/:id', authorize('admin'), updateExamRegistration);
router.patch('/registrations/:id/issue', authorize('admin'), toggleHallTicketIssuance);
router.delete('/registrations/:id', authorize('admin'), deleteExamRegistration);

module.exports = router;
