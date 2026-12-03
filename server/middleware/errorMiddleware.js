/**
 * Centralized Production Error Handling Middleware
 * Shree Devi Institute of Technology (SDIT), Mangalore
 * 
 * Intercepts all unhandled errors, formats clean client responses,
 * suppresses stack traces and raw database internals in production.
 */

// 1. 404 Not Found Handler for unmatched API routes
const notFoundHandler = (req, res, next) => {
  res.status(404).json({
    success: false,
    message: `API endpoint not found: [${req.method}] ${req.originalUrl}`,
  });
};

// 2. Centralized Error Handler
const centralizedErrorHandler = (err, req, res, next) => {
  let statusCode = res.statusCode === 200 || !res.statusCode ? 500 : res.statusCode;
  if (err.statusCode) statusCode = err.statusCode;
  if (err.status && typeof err.status === 'number') statusCode = err.status;

  let message = err.message || 'An internal server error occurred.';

  // Handle Mongoose Bad ObjectId (CastError)
  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid identifier format: ${err.value}`;
  }

  // Handle Mongoose Validation Errors
  if (err.name === 'ValidationError') {
    statusCode = 400;
    const errors = Object.values(err.errors || {}).map((val) => val.message);
    message = errors.length > 0 ? errors.join(', ') : 'Database validation failed.';
  }

  // Handle MongoDB Duplicate Key (E11000)
  if (err.code === 11000) {
    statusCode = 400;
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    message = `Duplicate value entered for ${field}. A record with this value already exists.`;
  }

  // Handle JWT Malformed / Expired
  if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Authentication failed: Invalid session token.';
  }

  if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Authentication failed: Session token has expired. Please log in again.';
  }

  // Handle Multer Upload Limits & Upload Validation Errors
  if (err.code === 'LIMIT_FILE_SIZE') {
    statusCode = 413;
    message = 'Uploaded file exceeds the maximum allowed size limit.';
  } else if (err.name === 'MulterError') {
    statusCode = 400;
    message = err.message || 'Invalid file upload request.';
  }

  const isProduction = process.env.NODE_ENV === 'production';

  // In production, mask raw 500 server crash details
  const clientMessage =
    isProduction && statusCode === 500
      ? 'An internal server error occurred. Please contact SDIT Administration.'
      : message;

  // Log on server for diagnostics
  if (statusCode >= 500) {
    console.error(`\n🚨 [SERVER ERROR] ${new Date().toISOString()} [${req.method}] ${req.originalUrl}`);
    console.error(`   Message: ${err.message}`);
    if (err.stack) console.error(err.stack);
  }

  res.status(statusCode).json({
    success: false,
    message: clientMessage,
    ...(isProduction || err.isUploadValidationError || err.name === 'MulterError'
      ? {}
      : { stack: err.stack }),
  });
};

module.exports = {
  notFoundHandler,
  centralizedErrorHandler,
};
