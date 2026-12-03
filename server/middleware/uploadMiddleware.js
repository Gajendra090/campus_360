const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

// Base uploads directory (isolated to server/uploads_demo strictly in campus360_demo mode)
const SUB_DIRS = ['materials', 'assignments', 'submissions', 'notices', 'resumes'];

const resolveUploadsBaseDir = (env = process.env) =>
  env?.NODE_ENV !== 'production' && env?.CAMPUS360_DB_MODE === 'campus360_demo'
    ? path.resolve(__dirname, '..', 'uploads_demo')
    : path.resolve(__dirname, '..', 'uploads');

const UPLOADS_BASE_DIR = resolveUploadsBaseDir();

const ensureUploadDir = (dirPath) => {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
};

// Only ensure normal dev/prod upload folders at require-time; demo folders initialize lazily on write
if (process.env.CAMPUS360_DB_MODE !== 'campus360_demo') {
  SUB_DIRS.forEach((subDir) => ensureUploadDir(path.join(UPLOADS_BASE_DIR, subDir)));
}

// Allowed file types: PDF, DOCX, PPTX, ZIP, PNG, JPG/JPEG
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-powerpoint',
  'application/zip',
  'application/x-zip-compressed',
  'image/png',
  'image/jpeg',
  'image/jpg',
]);

const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.docx',
  '.doc',
  '.pptx',
  '.ppt',
  '.zip',
  '.png',
  '.jpg',
  '.jpeg',
]);

/**
 * Configure disk storage for a specific module folder
 * @param {string} subFolder - 'materials' | 'assignments' | 'submissions'
 */
const createStorage = (subFolder) => {
  return multer.diskStorage({
    destination: (req, file, cb) => {
      const destPath = path.join(UPLOADS_BASE_DIR, subFolder);
      ensureUploadDir(destPath);
      cb(null, destPath);
    },
    filename: (req, file, cb) => {
      // 1. Sanitize original extension
      const ext = path.extname(file.originalname).toLowerCase();
      // 2. Generate unique collision-free cryptographic identifier
      const uniqueSuffix = `${Date.now()}_${crypto.randomBytes(8).toString('hex')}`;
      // 3. Clean basename (alphanumeric + underscore only) to prevent directory traversal
      const safeBase = path
        .basename(file.originalname, ext)
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .substring(0, 40);

      cb(null, `${safeBase}_${uniqueSuffix}${ext}`);
    },
  });
};

const createUploadError = (message, statusCode = 400) => {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.isUploadValidationError = true;
  return err;
};

/**
 * Strict file filter checking both extension and reported MIME type
 */
const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  const mime = file.mimetype.toLowerCase();

  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return cb(
      createUploadError(
        `File extension '${ext}' is not permitted. Allowed: PDF, DOCX, PPTX, ZIP, PNG, JPG.`
      ),
      false
    );
  }

  if (!ALLOWED_MIME_TYPES.has(mime)) {
    return cb(
      createUploadError(
        `File MIME type '${mime}' is not permitted. Only PDF, documents, presentations, archives, and images are supported.`
      ),
      false
    );
  }

  cb(null, true);
};

// 25 MB file size limit
const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25 MB in bytes

const createUploader = (subFolder) =>
  multer({
    storage: createStorage(subFolder),
    limits: {
      fileSize: MAX_FILE_SIZE,
      files: 5, // Maximum 5 files per batch
    },
    fileFilter,
  });

// Export upload middlewares for each context
module.exports = {
  uploadMaterial: createUploader('materials'),
  uploadAssignment: createUploader('assignments'),
  uploadSubmission: createUploader('submissions'),
  uploadNotice: createUploader('notices'),
  uploadResume: createUploader('resumes'),
  UPLOADS_BASE_DIR,
  resolveUploadsBaseDir,
  MAX_FILE_SIZE,
};
