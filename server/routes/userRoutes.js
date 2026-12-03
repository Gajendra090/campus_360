const express = require('express');
const router = express.Router();

const {
  getUsers,
  getUserById,
  createUser,
  updateUser,
  toggleUserStatus,
  deleteUser,
  getStudent360Profile,
  updateStudent360Profile,
} = require('../controllers/userController');

const {
  handleImportFileUpload,
  downloadImportTemplate,
  previewImportFile,
  validateImportFile,
  confirmStudentImport,
  downloadErrorReport,
} = require('../controllers/studentImportController');

const { protect, authorize } = require('../middleware/authMiddleware');

// All user management routes require the user to be logged in
router.use(protect);

// Bulk Student Excel Import Routes (Admin only)
router.get('/import/template', authorize('admin'), downloadImportTemplate);
router.post('/import/preview', authorize('admin'), handleImportFileUpload, previewImportFile);
router.post('/import/validate', authorize('admin'), handleImportFileUpload, validateImportFile);
router.post('/import/confirm', authorize('admin'), handleImportFileUpload, confirmStudentImport);
router.post('/import/error-report', authorize('admin'), downloadErrorReport);

// 360° Consolidated Student Profile Routes (Student views own; Faculty/HOD/Admin can inspect)
router.get('/student-360-profile', getStudent360Profile);
router.get('/student-360-profile/:id', getStudent360Profile);
router.put('/student-360-profile', updateStudent360Profile);

// GET /api/users - Admin can view all; HOD can view their department
router.get('/', authorize('admin', 'hod'), getUsers);

// GET /api/users/:id - View single user profile
router.get('/:id', authorize('admin', 'hod'), getUserById);

// POST /api/users - Create new student / faculty / hod / admin (Admin only)
router.post('/', authorize('admin'), createUser);

// PUT /api/users/:id - Update user details (Admin only)
router.put('/:id', authorize('admin'), updateUser);

// PATCH /api/users/:id/toggle-status - Deactivate / Activate account (Admin only)
router.patch('/:id/toggle-status', authorize('admin'), toggleUserStatus);

// DELETE /api/users/:id - Permanently delete account (Admin only)
router.delete('/:id', authorize('admin'), deleteUser);

module.exports = router;
