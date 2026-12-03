const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { isDemoAccountEmail } = require('../config/demoAccounts');

/**
 * Middleware: protect
 * Ensures that incoming requests carry a valid JWT token.
 * Attaches the authenticated user to `req.user`.
 */
const protect = async (req, res, next) => {
  let token;

  // Check if authorization header exists and starts with "Bearer" (never accept JWT in URL query strings)
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (token) {
    try {
      // Verify token signature with our secret key
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      // Find the user in MongoDB by the ID stored in the token payload
      // Exclude password from the query for security
      const user = await User.findById(decoded.id).select('-password');

      if (!user) {
        return res.status(401).json({
          success: false,
          message: 'The user belonging to this token no longer exists.',
        });
      }

      // Reject demo/test accounts and disabled role tokens
      if (isDemoAccountEmail(user.email)) {
        return res.status(403).json({
          success: false,
          message: 'Demo/test account access has been disabled.',
        });
      }

      if (['accountant', 'placement_officer'].includes(user.role)) {
        return res.status(403).json({
          success: false,
          message: 'This role access has been removed.',
        });
      }

      // Check if user account has been deactivated
      if (!user.isActive) {
        return res.status(403).json({
          success: false,
          message: 'Your account has been deactivated. Please contact administration.',
        });
      }

      // Check tokenVersion revocation (invalidates old JWTs after password reset/change)
      if ((decoded.tv ?? 0) !== (user.tokenVersion ?? 0)) {
        return res.status(401).json({
          success: false,
          message: 'Your session is no longer valid. Please sign in again.',
        });
      }

      // Attach user document to the request object so subsequent controllers can use it
      req.user = user;
      next(); // Proceed to the next middleware or controller
    } catch (error) {
      console.error('JWT Verification Error:', error.message);
      return res.status(401).json({
        success: false,
        message: 'Not authorized, token is invalid or has expired.',
      });
    }
  }

  // If no token was provided in the headers
  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Access denied. No authentication token provided.',
    });
  }
};

/**
 * Middleware: authorize
 * Restricts route access to specific roles.
 * Example usage: authorize('admin', 'hod')
 */
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'User authentication required.',
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden: Role '${req.user.role}' is not authorized to access this resource.`,
      });
    }

    next();
  };
};

module.exports = {
  protect,
  authorize,
};
