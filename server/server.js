const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const dotenv = require('dotenv');
const path = require('path');
const fs = require('fs');

// Load environment variables from server/.env file
dotenv.config({ path: path.join(__dirname, '.env') });

// Startup environment validation
const validateEnv = require('./config/envValidator');
validateEnv();

const connectDB = require('./config/db');
const mongoSanitize = require('./middleware/mongoSanitize');
const { globalLimiter, authLimiter } = require('./middleware/rateLimiter');
const { notFoundHandler, centralizedErrorHandler } = require('./middleware/errorMiddleware');

const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const courseRoutes = require('./routes/courseRoutes');
const timetableRoutes = require('./routes/timetableRoutes');
const attendanceRoutes = require('./routes/attendanceRoutes');
const marksRoutes = require('./routes/marksRoutes');
const materialRoutes = require('./routes/materialRoutes');
const assignmentRoutes = require('./routes/assignmentRoutes');
const submissionRoutes = require('./routes/submissionRoutes');
const oversightRoutes = require('./routes/oversightRoutes');
const noticeRoutes = require('./routes/noticeRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const eventRoutes = require('./routes/eventRoutes');
const backlogRoutes = require('./routes/backlogRoutes');
const examRoutes = require('./routes/examRoutes');
const feeRoutes = require('./routes/feeRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

// Trust reverse proxy (e.g. Nginx, Cloudflare, AWS ALB) for client IP detection in rate limiter & logs
app.set('trust proxy', 1);

// Connect to MongoDB Atlas
connectDB();

// 1. Secure HTTP Headers with Helmet
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// 2. Strict CORS Configuration
const allowedOrigins = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:5000',
  'http://127.0.0.1:5000',
];
if (process.env.CLIENT_ORIGIN) {
  process.env.CLIENT_ORIGIN.split(',').forEach((origin) => {
    const trimmed = origin.trim();
    if (trimmed && !allowedOrigins.includes(trimmed)) {
      allowedOrigins.push(trimmed);
    }
  });
}

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow internal tools / non-browser requests (Postman, curl, backend scripts)
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin) || process.env.NODE_ENV !== 'production') {
        return callback(null, true);
      }
      const corsErr = new Error(`CORS blocked: Origin ${origin} is not allowed.`);
      corsErr.statusCode = 403;
      return callback(corsErr);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept'],
    exposedHeaders: ['Content-Disposition'],
  })
);

// 3. Body parsers with payload size limits
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 4. NoSQL Query Injection Sanitizer
app.use(mongoSanitize);

// 5. Global API Rate Limiter
app.use('/api', globalLimiter);

// 6. Targeted Auth Rate Limiter on login
app.use('/api/auth/login', authLimiter);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    message: 'Welcome to Campus360 API (SDIT Mangalore)',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/timetables', timetableRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/marks', marksRoutes);
app.use('/api/materials', materialRoutes);
app.use('/api/assignments', assignmentRoutes);
app.use('/api/submissions', submissionRoutes);
app.use('/api/repository-oversight', oversightRoutes);
app.use('/api/notices', noticeRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/backlogs', backlogRoutes);
app.use('/api/exams', examRoutes);
app.use('/api/fees', feeRoutes);

// 7. Static SPA Serving & Routing Fallback (for single-tier or production artifact serving)
const clientDistPath = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
  app.use((req, res, next) => {
    // For GET requests that are not API calls, serve the SPA index.html
    if (req.method === 'GET' && !req.path.startsWith('/api')) {
      return res.sendFile(path.join(clientDistPath, 'index.html'));
    }
    next();
  });
}

// 8. Unmatched API routes (404 Not Found)
app.use(notFoundHandler);

// 9. Centralized Production Error Handler
app.use(centralizedErrorHandler);

// Start listening for requests
const server = app.listen(PORT, () => {
  console.log(`===============================================`);
  console.log(`🚀 Campus360 Server running on port ${PORT}`);
  console.log(`🌐 Health check: http://localhost:${PORT}/api/health`);
  console.log(`🔒 Security: Helmet, Rate Limiter, CORS, MongoSanitize active`);
  console.log(`===============================================`);
  if (process.send) {
    process.send('ready');
  }
});

// Graceful Shutdown Handling (SIGTERM, SIGINT)
const handleGracefulShutdown = (signal) => {
  console.log(`\n🛑 [SHUTDOWN] Received ${signal}. Starting graceful shutdown...`);

  // Stop accepting new incoming requests
  server.close(async () => {
    console.log('🛑 [SHUTDOWN] HTTP listener closed. Disconnecting database...');
    try {
      const mongoose = require('mongoose');
      await mongoose.connection.close(false);
      console.log('🛑 [SHUTDOWN] MongoDB connection closed cleanly. Process exiting.');
      process.exit(0);
    } catch (err) {
      console.error('❌ [SHUTDOWN ERROR] Database disconnection failed:', err);
      process.exit(1);
    }
  });

  // Force close after 10 seconds if connections are hanging
  setTimeout(() => {
    console.error('⚠️ [SHUTDOWN TIMEOUT] Forced process exit after 10s.');
    process.exit(1);
  }, 10000).unref();
};

process.on('SIGTERM', () => handleGracefulShutdown('SIGTERM'));
process.on('SIGINT', () => handleGracefulShutdown('SIGINT'));
process.on('unhandledRejection', (reason) => {
  console.error('❌ [UNHANDLED REJECTION]:', reason?.message || reason);
});
process.on('uncaughtException', (err) => {
  console.error('❌ [UNCAUGHT EXCEPTION]:', err?.message || err);
  handleGracefulShutdown('uncaughtException');
});
