const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const { uploadMaterial } = require('../middleware/uploadMiddleware');
const {
  createMaterial,
  getMaterials,
  getMaterialById,
  updateMaterial,
  deleteMaterial,
  downloadMaterial,
} = require('../controllers/materialController');

// All study material routes require authenticated token
router.use(protect);

// 1. Download file stream (must come before /:id)
router.get('/download/:idOrFilename', downloadMaterial);

// 2. Material collection endpoints
router
  .route('/')
  .get(getMaterials)
  .post(
    authorize('faculty', 'hod', 'admin'),
    uploadMaterial.single('file'),
    createMaterial
  );

// 3. Single material resource endpoints
router
  .route('/:id')
  .get(getMaterialById)
  .put(
    authorize('faculty', 'hod', 'admin'),
    uploadMaterial.single('file'),
    updateMaterial
  )
  .delete(authorize('faculty', 'hod', 'admin'), deleteMaterial);

module.exports = router;
