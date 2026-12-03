const crypto = require('crypto');
const User = require('../models/User');
const generateToken = require('../utils/generateToken');
const { DEMO_ACCOUNT_EMAILS, isDemoAccountEmail } = require('../config/demoAccounts');
const { sendPasswordResetEmail } = require('../utils/emailService');

const RESET_TOKEN_TTL_MS = 15 * 60 * 1000;
const RESET_REQUEST_COOLDOWN_MS = 60 * 1000;

const hashResetToken = (rawToken) =>
  crypto.createHash('sha256').update(String(rawToken)).digest('hex');

const validatePasswordStrength = (password) => {
  if (typeof password !== 'string' || password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (!/[A-Z]/.test(password)) {
    return 'Password must include at least one uppercase letter.';
  }
  if (!/[a-z]/.test(password)) {
    return 'Password must include at least one lowercase letter.';
  }
  if (!/[0-9]/.test(password)) {
    return 'Password must include at least one number.';
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    return 'Password must include at least one special character.';
  }
  return null;
};

const resolveClientBaseUrl = (req) => {
  if (process.env.CLIENT_URL && process.env.CLIENT_URL.trim()) {
    return process.env.CLIENT_URL.trim().replace(/\/$/, '');
  }
  const origin = req.headers.origin;
  const allowed = ['http://localhost:3000', 'http://127.0.0.1:3000'];
  if (process.env.CLIENT_ORIGIN) {
    process.env.CLIENT_ORIGIN.split(',').forEach((o) => {
      if (o.trim()) allowed.push(o.trim().replace(/\/$/, ''));
    });
  }
  if (origin && allowed.includes(origin.replace(/\/$/, ''))) {
    return origin.replace(/\/$/, '');
  }
  return 'http://localhost:3000';
};

const countRealAdmins = () =>
  User.countDocuments({
    role: 'admin',
    isActive: true,
    email: { $nin: DEMO_ACCOUNT_EMAILS },
  });

const handleAuthWriteError = (res, error, fallbackMessage) => {
  if (error?.name === 'ValidationError') {
    const messages = Object.values(error.errors || {}).map((e) => e.message);
    return res.status(400).json({
      success: false,
      message: messages.length > 0 ? messages.join(', ') : 'Validation failed.',
    });
  }
  if (error?.code === 11000) {
    return res.status(400).json({
      success: false,
      message: 'An account with this email or college ID already exists.',
    });
  }
  return res.status(500).json({
    success: false,
    message: fallbackMessage,
  });
};

// =============================================================================
// @desc    Register a new student user
// @route   POST /api/auth/register
// @access  Public (Student self-registration only; staff/admin roles disabled)
// =============================================================================
const registerUser = async (req, res) => {
  try {
    const { name, email, password, role, department, collegeId, semester, section } = req.body;

    // 1. Check if all required fields are provided
    if (
      !name || !email || !password || !department ||
      typeof email !== 'string' || typeof password !== 'string' || typeof name !== 'string'
    ) {
      return res.status(400).json({
        success: false,
        message: 'Please provide name, email, password, and department.',
      });
    }

    if (password.trim().length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long.',
      });
    }

    // 1b. Disable public registration of Admin, HOD, Faculty, and removed roles
    if (typeof role === 'string' && role.toLowerCase().trim() !== 'student') {
      return res.status(403).json({
        success: false,
        message: 'Public registration is restricted to student accounts. Staff and admin accounts must be created by an Administrator.',
      });
    }

    // 1c. Block registering reserved demo/test emails
    if (isDemoAccountEmail(email)) {
      return res.status(403).json({
        success: false,
        message: 'Demo/test account emails cannot be registered.',
      });
    }

    // 2. Check if user already exists
    const userExists = await User.findOne({ email: email.toLowerCase().trim() });
    if (userExists) {
      return res.status(400).json({
        success: false,
        message: 'A user with this email already exists.',
      });
    }

    // 3. Create the student user in MongoDB (force role = 'student')
    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password,
      role: 'student',
      department,
      collegeId,
      semester,
      section,
    });

    // 4. Return user info and JWT token (do not return password)
    return res.status(201).json({
      success: true,
      message: 'User registered successfully',
      data: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        department: user.department,
        collegeId: user.collegeId,
        semester: user.semester,
        section: user.section,
        token: generateToken(user._id, user.role, user.tokenVersion || 0),
      },
    });
  } catch (error) {
    console.error('Registration Error:', error);
    return handleAuthWriteError(res, error, 'Server error during registration');
  }
};

// =============================================================================
// @desc    Authenticate user & get token (Login)
// @route   POST /api/auth/login
// @access  Public
// =============================================================================
const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    // 1. Validate inputs (enforce strings to prevent NoSQL operator injection)
    if (!email || !password || typeof email !== 'string' || typeof password !== 'string' || !email.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Please provide both email and password.',
      });
    }

    // 2. Find user by email and explicitly select the password field (since select: false in schema)
    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    // 3. Block demo/test accounts, removed roles, and deactivated accounts
    if (isDemoAccountEmail(user.email)) {
      return res.status(403).json({
        success: false,
        message: 'Demo/test account login has been disabled. Please sign in with your institutional account.',
      });
    }

    if (['accountant', 'placement_officer'].includes(user.role)) {
      return res.status(403).json({
        success: false,
        message: 'This account role has been removed. Please sign in with an authorized account.',
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Your account is deactivated. Please contact administration.',
      });
    }

    // 4. Compare entered password with hashed password
    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    // 5. Success: return user details and newly generated JWT token
    return res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        department: user.department,
        collegeId: user.collegeId,
        semester: user.semester,
        section: user.section,
        token: generateToken(user._id, user.role, user.tokenVersion || 0),
      },
    });
  } catch (error) {
    console.error('Login Error:', error);
    let message = error.message || 'Server error during login';
    if (error.name === 'MongoNetworkError' || message.includes('SSL') || message.includes('timed out') || message.includes('whitelist')) {
      message = 'Database connection error. Please ensure your current IP address is whitelisted in MongoDB Atlas (Network Access).';
    }
    return res.status(500).json({
      success: false,
      message,
    });
  }
};

// =============================================================================
// @desc    Get current logged in user profile
// @route   GET /api/auth/me
// @access  Private (Requires valid JWT token)
// =============================================================================
const getCurrentUser = async (req, res) => {
  try {
    // req.user is already populated by protect middleware
    return res.status(200).json({
      success: true,
      data: req.user,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'Server error retrieving user profile',
    });
  }
};

// =============================================================================
// @desc    Check whether initial institutional Admin setup is required
// @route   GET /api/auth/setup-status
// @access  Public
// =============================================================================
const getSetupStatus = async (req, res) => {
  try {
    const adminCount = await countRealAdmins();
    return res.status(200).json({
      success: true,
      needsSetup: adminCount === 0,
    });
  } catch (error) {
    console.error('Setup Status Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to check setup status.',
    });
  }
};

// =============================================================================
// @desc    Create the institution's first real Admin account (one-time bootstrap)
// @route   POST /api/auth/setup-admin
// @access  Public ONLY when zero non-demo Admin accounts exist
// =============================================================================
const setupFirstAdmin = async (req, res) => {
  try {
    const adminCount = await countRealAdmins();
    if (adminCount > 0) {
      return res.status(403).json({
        success: false,
        message: 'An institutional Administrator already exists. Initial setup is permanently locked.',
      });
    }

    const { name, email, password, collegeId } = req.body;

    if (
      !name || !email || !password ||
      typeof name !== 'string' || typeof email !== 'string' || typeof password !== 'string'
    ) {
      return res.status(400).json({
        success: false,
        message: 'Please provide full name, institutional email, and password.',
      });
    }

    if (password.trim().length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Admin password must be at least 8 characters long.',
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    if (isDemoAccountEmail(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Demo/test email addresses cannot be used for the institutional Admin account.',
      });
    }

    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'An account with this email already exists.',
      });
    }

    const adminUser = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      role: 'admin',
      department: 'ADMIN',
      collegeId: collegeId ? String(collegeId).trim().toUpperCase() : 'ADMIN-001',
    });

    return res.status(201).json({
      success: true,
      message: 'First institutional Admin account created successfully.',
      data: {
        _id: adminUser._id,
        name: adminUser.name,
        email: adminUser.email,
        role: adminUser.role,
        department: adminUser.department,
        collegeId: adminUser.collegeId,
        token: generateToken(adminUser._id, adminUser.role, adminUser.tokenVersion || 0),
      },
    });
  } catch (error) {
    console.error('Setup Admin Error:', error);
    return handleAuthWriteError(res, error, 'Failed to create initial Admin account.');
  }
};

// =============================================================================
// @desc    Request password reset link (never reveals whether email exists)
// @route   POST /api/auth/forgot-password
// @access  Public (Rate-limited)
// =============================================================================
const forgotPassword = async (req, res) => {
  const genericResponse = {
    success: true,
    message:
      'If an account with that email exists, a password reset link has been sent. The link expires in 15 minutes.',
  };

  try {
    const { email } = req.body;
    if (!email || typeof email !== 'string' || !email.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid email address.',
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    if (isDemoAccountEmail(normalizedEmail)) {
      return res.status(200).json(genericResponse);
    }

    const user = await User.findOne({ email: normalizedEmail }).select(
      '+resetPasswordToken +resetPasswordExpires +lastPasswordResetRequestedAt'
    );

    if (
      !user ||
      !user.isActive ||
      ['accountant', 'placement_officer'].includes(user.role)
    ) {
      return res.status(200).json(genericResponse);
    }

    // Per-account cooldown prevents repeated reset requests/spam while keeping identical response
    if (
      user.lastPasswordResetRequestedAt &&
      Date.now() - new Date(user.lastPasswordResetRequestedAt).getTime() < RESET_REQUEST_COOLDOWN_MS
    ) {
      return res.status(200).json(genericResponse);
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    user.resetPasswordToken = hashResetToken(rawToken);
    user.resetPasswordExpires = new Date(Date.now() + RESET_TOKEN_TTL_MS);
    user.lastPasswordResetRequestedAt = new Date();

    await user.save({ validateModifiedOnly: true });

    const resetUrl = `${resolveClientBaseUrl(req)}/reset-password?token=${encodeURIComponent(rawToken)}`;

    try {
      await sendPasswordResetEmail({
        to: user.email,
        name: user.name,
        resetUrl,
      });
    } catch (mailError) {
      // Never log reset tokens or reset URLs; invalidate token if mail delivery failed
      console.error('Password reset email delivery error:', mailError.message);
      user.resetPasswordToken = null;
      user.resetPasswordExpires = null;
      await user.save({ validateModifiedOnly: true });
    }

    return res.status(200).json(genericResponse);
  } catch (error) {
    console.error('Forgot Password Error:', error.message);
    return res.status(200).json(genericResponse);
  }
};

// =============================================================================
// @desc    Verify whether a password reset token is valid and unexpired
// @route   GET /api/auth/reset-password/verify?token=...
// @access  Public
// =============================================================================
const verifyResetToken = async (req, res) => {
  try {
    const { token } = req.query;
    if (!token || typeof token !== 'string' || !token.trim()) {
      return res.status(400).json({
        success: false,
        valid: false,
        message: 'Password reset link is invalid or has expired.',
      });
    }

    const hashedToken = hashResetToken(token.trim());
    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: new Date() },
    }).select('email role isActive');

    if (
      !user ||
      !user.isActive ||
      isDemoAccountEmail(user.email) ||
      ['accountant', 'placement_officer'].includes(user.role)
    ) {
      return res.status(400).json({
        success: false,
        valid: false,
        message: 'Password reset link is invalid or has expired.',
      });
    }

    return res.status(200).json({
      success: true,
      valid: true,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      valid: false,
      message: 'Unable to verify reset link.',
    });
  }
};

// =============================================================================
// @desc    Complete password reset using valid single-use token
// @route   POST /api/auth/reset-password
// @access  Public (Rate-limited)
// =============================================================================
const resetPassword = async (req, res) => {
  try {
    const { token, password } = req.body;

    if (!token || typeof token !== 'string' || !token.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Password reset link is invalid or has expired.',
      });
    }

    const strengthError = validatePasswordStrength(password);
    if (strengthError) {
      return res.status(400).json({
        success: false,
        message: strengthError,
      });
    }

    const hashedToken = hashResetToken(token.trim());
    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: new Date() },
    }).select('+password +resetPasswordToken +resetPasswordExpires');

    if (
      !user ||
      !user.isActive ||
      isDemoAccountEmail(user.email) ||
      ['accountant', 'placement_officer'].includes(user.role)
    ) {
      return res.status(400).json({
        success: false,
        message: 'Password reset link is invalid or has expired.',
      });
    }

    // Update password (pre-save hook hashes via bcryptjs), invalidate reset token, and revoke active JWTs
    user.password = password;
    user.resetPasswordToken = null;
    user.resetPasswordExpires = null;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Password reset successful. You can now sign in with your new password.',
    });
  } catch (error) {
    console.error('Reset Password Error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to reset password. Please try again.',
    });
  }
};

module.exports = {
  registerUser,
  loginUser,
  getCurrentUser,
  getSetupStatus,
  setupFirstAdmin,
  forgotPassword,
  verifyResetToken,
  resetPassword,
};
