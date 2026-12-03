const express = require('express');
const router = express.Router();

const {
  registerUser,
  loginUser,
  getCurrentUser,
  getSetupStatus,
  setupFirstAdmin,
  forgotPassword,
  verifyResetToken,
  resetPassword,
} = require('../controllers/authController');

const { protect } = require('../middleware/authMiddleware');
const { authLimiter, passwordResetLimiter } = require('../middleware/rateLimiter');

// Public routes
router.post('/register', authLimiter, registerUser);
router.post('/login', loginUser);
router.get('/setup-status', getSetupStatus);
router.post('/setup-admin', authLimiter, setupFirstAdmin);
router.post('/forgot-password', passwordResetLimiter, forgotPassword);
router.get('/reset-password/verify', authLimiter, verifyResetToken);
router.post('/reset-password', passwordResetLimiter, resetPassword);

// Protected routes (require valid JWT token)
router.get('/me', protect, getCurrentUser);

module.exports = router;
