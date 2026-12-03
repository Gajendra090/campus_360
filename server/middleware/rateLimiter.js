/**
 * API Rate Limiting Middleware
 * Shree Devi Institute of Technology (SDIT), Mangalore
 * 
 * Protects endpoints from brute-force authentication attacks and API flooding.
 */

const { rateLimit } = require('express-rate-limit');

// 1. Global API Limiter: 1000 requests per 15 minutes per IP
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1000,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests from this IP address. Please try again after 15 minutes.',
  },
  skip: (req) => {
    // Skip health check from rate limiting (mounted under /api)
    return req.path === '/health' || req.originalUrl === '/api/health';
  },
});

// 2. Authentication Login Limiter: Max 30 attempts per 15 mins (only counts failed logins)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: {
    success: false,
    message: 'Too many failed authentication attempts from this IP address. Please try again in 15 minutes.',
  },
});

// 3. File Upload Limiter: Max 60 file uploads per 15 mins
const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'File upload rate limit reached. Please wait before uploading additional documents.',
  },
});

// 4. Password Reset Limiter: Max 5 reset requests per 15 mins per IP
const passwordResetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many password reset requests from this IP. Please try again after 15 minutes.',
  },
});

module.exports = {
  globalLimiter,
  authLimiter,
  uploadLimiter,
  passwordResetLimiter,
};
