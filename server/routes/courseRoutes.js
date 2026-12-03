const express = require('express');
const router = express.Router();

const {
  getCourses,
  getCourseById,
  createCourse,
  updateCourse,
  deleteCourse,
} = require('../controllers/courseController');

const { protect, authorize } = require('../middleware/authMiddleware');

// All course routes require user to be authenticated
router.use(protect);

// GET /api/courses - List courses with search & filters (Students, Faculty, HOD, Admin)
router.get('/', getCourses);

// GET /api/courses/:id - Single course details
router.get('/:id', getCourseById);

// POST /api/courses - Create new course (Admin and HOD)
router.post('/', authorize('admin', 'hod'), createCourse);

// PUT /api/courses/:id - Update course or assign faculty (Admin and HOD)
router.put('/:id', authorize('admin', 'hod'), updateCourse);

// DELETE /api/courses/:id - Remove course (Admin only)
router.delete('/:id', authorize('admin'), deleteCourse);

module.exports = router;
