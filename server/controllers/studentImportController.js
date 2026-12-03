const crypto = require('crypto');
const path = require('path');
const { Readable } = require('stream');
const multer = require('multer');
const ExcelJS = require('exceljs');
const User = require('../models/User');
const FeePayment = require('../models/FeePayment');
const { isDemoAccountEmail } = require('../config/demoAccounts');
const { computeFeeTotals } = require('./feeController');
const { hashPasswordsBatch } = require('../utils/parallelBcrypt');

// =============================================================================
// Constants & Limits
// =============================================================================
const MAX_IMPORT_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const MAX_IMPORT_ROWS = 500;

const VALID_STUDENT_DEPARTMENTS = new Set([
  'CSE',
  'ISE',
  'AIML',
  'ECE',
  'ME',
  'CIVIL',
  'MBA',
  'MCA',
  'BASIC',
]);

const EMAIL_REGEX = User.EMAIL_REGEX;
const USN_REGEX = /^[A-Z0-9_-]{3,25}$/;
const SECTION_REGEX = /^[A-Z0-9]{1,3}$/;
const ACADEMIC_YEAR_REGEX = /^\d{4}-\d{4}$/;

const TEMPLATE_COLUMNS = [
  { header: 'USN', key: 'usn', width: 18 },
  { header: 'Student Name', key: 'name', width: 26 },
  { header: 'Email', key: 'email', width: 30 },
  { header: 'Phone', key: 'phone', width: 18 },
  { header: 'Department', key: 'department', width: 15 },
  { header: 'Semester', key: 'semester', width: 12 },
  { header: 'Section', key: 'section', width: 12 },
  { header: 'Academic Year', key: 'academicYear', width: 16 },
  { header: 'Admission Year', key: 'admissionYear', width: 16 },
  { header: 'Date of Birth', key: 'dateOfBirth', width: 16 },
  { header: 'Gender', key: 'gender', width: 14 },
  { header: 'Total Fees', key: 'totalFees', width: 16 },
  { header: 'Scholarship', key: 'scholarship', width: 16 },
  { header: 'Additional Charges', key: 'additionalCharges', width: 20 },
];

const HEADER_ALIASES = {
  usn: 'usn',
  collegeid: 'usn',
  studentusn: 'usn',
  studentname: 'name',
  name: 'name',
  fullname: 'name',
  email: 'email',
  emailaddress: 'email',
  phone: 'phone',
  phonenumber: 'phone',
  mobile: 'phone',
  department: 'department',
  dept: 'department',
  semester: 'semester',
  sem: 'semester',
  section: 'section',
  sec: 'section',
  academicyear: 'academicYear',
  admissionyear: 'admissionYear',
  dateofbirth: 'dateOfBirth',
  dob: 'dateOfBirth',
  gender: 'gender',
  totalfees: 'totalFees',
  totalacademicfees: 'totalFees',
  totaltuitionfee: 'totalFees',
  scholarship: 'scholarship',
  concession: 'scholarship',
  additionalcharges: 'additionalCharges',
  extracharges: 'additionalCharges',
};

const REQUIRED_FIELDS = [
  { key: 'usn', label: 'USN' },
  { key: 'name', label: 'Student Name' },
  { key: 'email', label: 'Email' },
  { key: 'department', label: 'Department' },
  { key: 'semester', label: 'Semester' },
];

// =============================================================================
// Multer Memory Upload Config (Strict XLSX & CSV Only)
// =============================================================================
const ALLOWED_IMPORT_EXTS = new Set(['.xlsx', '.csv']);
const ALLOWED_IMPORT_MIMES = new Set([
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/csv',
  'application/csv',
  'application/vnd.ms-excel',
  'text/plain',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMPORT_FILE_SIZE,
    files: 1,
  },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const mime = (file.mimetype || '').toLowerCase();

    if (!ALLOWED_IMPORT_EXTS.has(ext)) {
      return cb(
        new Error(`Unsupported file extension '${ext || 'unknown'}'. Only .xlsx and .csv files are permitted.`)
      );
    }

    // Reject CSV spoofed with binary MIME or XLSX spoofed with text MIME
    if (ext === '.xlsx' && !mime.includes('spreadsheetml') && mime !== 'application/octet-stream') {
      return cb(new Error('Invalid MIME type for .xlsx Excel workbook.'));
    }
    if (ext === '.csv' && !ALLOWED_IMPORT_MIMES.has(mime)) {
      return cb(new Error('Invalid MIME type for .csv file.'));
    }

    return cb(null, true);
  },
});

const handleImportFileUpload = (req, res, next) => {
  upload.single('file')(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({
        success: false,
        message: 'File exceeds maximum allowed size of 5 MB.',
      });
    }
    return res.status(400).json({
      success: false,
      message: err.message || 'Invalid upload file.',
    });
  });
};

// =============================================================================
// Spreadsheet Extraction & Parsing Helpers
// =============================================================================
const normalizeHeaderKey = (rawHeader) =>
  String(rawHeader || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

const extractCellValue = (raw) => {
  if (raw === undefined || raw === null) return '';
  if (raw instanceof Date) return raw;
  if (typeof raw === 'object') {
    if (raw.result !== undefined) return extractCellValue(raw.result);
    if (raw.text !== undefined) return String(raw.text);
    if (Array.isArray(raw.richText)) {
      return raw.richText.map((part) => part.text || '').join('');
    }
    if (raw.hyperlink !== undefined) {
      return String(raw.text || raw.hyperlink).replace(/^mailto:/i, '');
    }
  }
  return raw;
};

const formatDateValue = (val) => {
  if (val === undefined || val === null || val === '') return '';
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.toISOString().slice(0, 10);
  }
  return String(val).trim();
};

const parseMonetaryInput = (rawVal) => {
  if (rawVal === undefined || rawVal === null || String(rawVal).trim() === '') {
    return { provided: false, value: 0, error: null };
  }
  if (typeof rawVal === 'number') {
    if (!Number.isFinite(rawVal) || rawVal < 0) {
      return { provided: true, value: null, error: 'must be a non-negative number' };
    }
    return { provided: true, value: Math.round(rawVal * 100) / 100, error: null };
  }
  const cleaned = String(rawVal)
    .replace(/[₹,\s]/g, '')
    .trim();
  if (!cleaned || !/^-?\d+(\.\d+)?$/.test(cleaned)) {
    return { provided: true, value: null, error: 'must be a valid numeric amount' };
  }
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 0) {
    return { provided: true, value: null, error: 'cannot be negative' };
  }
  return { provided: true, value: Math.round(num * 100) / 100, error: null };
};

const parseDateOfBirth = (rawVal) => {
  if (rawVal === undefined || rawVal === null || String(rawVal).trim() === '') {
    return { provided: false, date: null, display: '', error: null };
  }

  let parsedDate = null;
  if (rawVal instanceof Date) {
    parsedDate = rawVal;
  } else if (typeof rawVal === 'number' && Number.isFinite(rawVal)) {
    // Excel serial date epoch (1899-12-30)
    parsedDate = new Date(Math.round((rawVal - 25569) * 86400 * 1000));
  } else {
    const str = String(rawVal).trim();
    const dmyMatch = str.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (dmyMatch) {
      const [, dd, mm, yyyy] = dmyMatch;
      parsedDate = new Date(Date.UTC(Number(yyyy), Number(mm) - 1, Number(dd)));
    } else if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
      parsedDate = new Date(str.slice(0, 10) + 'T00:00:00Z');
    } else {
      parsedDate = new Date(str);
    }
  }

  if (!parsedDate || Number.isNaN(parsedDate.getTime())) {
    return { provided: true, date: null, display: String(rawVal).trim(), error: 'Invalid Date of Birth format (use YYYY-MM-DD)' };
  }

  const now = new Date();
  if (parsedDate > now || parsedDate.getUTCFullYear() < 1950) {
    return {
      provided: true,
      date: null,
      display: parsedDate.toISOString().slice(0, 10),
      error: 'Date of Birth must be between 1950 and today',
    };
  }

  return {
    provided: true,
    date: parsedDate,
    display: parsedDate.toISOString().slice(0, 10),
    error: null,
  };
};

const validateMagicBytes = (file) => {
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (ext === '.xlsx') {
    const isZipHeader =
      file.buffer.length >= 4 &&
      file.buffer[0] === 0x50 &&
      file.buffer[1] === 0x4b &&
      file.buffer[2] === 0x03 &&
      file.buffer[3] === 0x04;
    if (!isZipHeader) {
      throw new Error('Uploaded .xlsx file is corrupted or is not a valid OpenXML Excel workbook.');
    }
  } else if (ext === '.csv') {
    if (file.buffer.includes(0)) {
      throw new Error('Uploaded .csv file contains binary null bytes and was rejected.');
    }
  }
};

const parseSpreadsheetFile = async (file) => {
  if (!file || !file.buffer || file.buffer.length === 0) {
    throw new Error('Please upload a non-empty .xlsx or .csv file.');
  }

  validateMagicBytes(file);

  const ext = path.extname(file.originalname || '').toLowerCase();
  const workbook = new ExcelJS.Workbook();
  let worksheet;

  if (ext === '.xlsx') {
    await workbook.xlsx.load(file.buffer);
    worksheet = workbook.getWorksheet('Students') || workbook.worksheets[0];
  } else {
    // Strip UTF-8 BOM if present so header 1 is parsed accurately
    let csvText = file.buffer.toString('utf8');
    if (csvText.charCodeAt(0) === 0xfeff) {
      csvText = csvText.slice(1);
    }
    worksheet = await workbook.csv.read(Readable.from([csvText]));
  }

  if (!worksheet || worksheet.rowCount < 1) {
    throw new Error('The uploaded spreadsheet is empty.');
  }

  // Extract column mapping from Row 1
  const headerRow = worksheet.getRow(1);
  const colIndexToKey = {};
  const foundKeys = new Set();

  headerRow.eachCell({ includeEmpty: false }, (cell, colNumber) => {
    const normalized = normalizeHeaderKey(extractCellValue(cell.value));
    const mappedKey = HEADER_ALIASES[normalized];
    if (mappedKey) {
      colIndexToKey[colNumber] = mappedKey;
      foundKeys.add(mappedKey);
    }
  });

  const missingHeaders = REQUIRED_FIELDS.filter((f) => !foundKeys.has(f.key)).map((f) => f.label);
  if (missingHeaders.length > 0) {
    throw new Error(
      `Missing required column headers: ${missingHeaders.join(', ')}. Please download and use the official Excel template.`
    );
  }

  const extractedRows = [];
  for (let rowNum = 2; rowNum <= worksheet.rowCount; rowNum++) {
    const row = worksheet.getRow(rowNum);
    const record = { rowNumber: rowNum };
    let hasAnyValue = false;

    Object.entries(colIndexToKey).forEach(([colIdxStr, key]) => {
      const colIdx = Number(colIdxStr);
      const rawVal = extractCellValue(row.getCell(colIdx).value);
      if (rawVal !== undefined && rawVal !== null && String(rawVal).trim() !== '') {
        hasAnyValue = true;
      }
      record[key] = rawVal;
    });

    if (!hasAnyValue) continue;

    if (extractedRows.length >= MAX_IMPORT_ROWS) {
      throw new Error(
        `Row count limit exceeded: maximum ${MAX_IMPORT_ROWS} student records are allowed per upload.`
      );
    }

    extractedRows.push(record);
  }

  if (extractedRows.length === 0) {
    throw new Error('No student data rows found below the header row.');
  }

  return extractedRows;
};

// =============================================================================
// Core Validation Engine (Shared by Validate & Confirm Endpoints)
// =============================================================================
const getDefaultAcademicYear = () => {
  const now = new Date();
  const yr = now.getFullYear();
  return now.getMonth() >= 5 ? `${yr}-${yr + 1}` : `${yr - 1}-${yr}`;
};

const normalizeRawRowForPreview = (rawRow) => {
  const totalRes = parseMonetaryInput(rawRow.totalFees);
  const schRes = parseMonetaryInput(rawRow.scholarship);
  const addRes = parseMonetaryInput(rawRow.additionalCharges);
  const hasFeeInfo = totalRes.provided || schRes.provided || addRes.provided;

  return {
    rowNumber: Number(rawRow.rowNumber),
    usn: String(rawRow.usn || '').trim().toUpperCase(),
    name: String(rawRow.name || '').trim(),
    email: String(rawRow.email || '').trim().toLowerCase(),
    phone: String(rawRow.phone || '').trim(),
    department: String(rawRow.department || '').trim().toUpperCase(),
    semester: rawRow.semester !== undefined && rawRow.semester !== null ? String(rawRow.semester).trim() : '',
    section: String(rawRow.section || 'A').trim().toUpperCase() || 'A',
    academicYear: String(rawRow.academicYear || getDefaultAcademicYear()).trim(),
    admissionYear:
      rawRow.admissionYear !== undefined && rawRow.admissionYear !== null && String(rawRow.admissionYear).trim() !== ''
        ? String(rawRow.admissionYear).trim()
        : String(new Date().getFullYear()),
    dateOfBirth: formatDateValue(rawRow.dateOfBirth),
    gender: String(rawRow.gender || 'unspecified').trim().toLowerCase() || 'unspecified',
    totalFees: totalRes.provided ? (totalRes.error ? String(rawRow.totalFees) : totalRes.value) : '',
    scholarship: schRes.provided ? (schRes.error ? String(rawRow.scholarship) : schRes.value) : '',
    additionalCharges: addRes.provided ? (addRes.error ? String(rawRow.additionalCharges) : addRes.value) : '',
    hasFeeInfo,
  };
};

const validateImportRows = async (rawRows) => {
  // Collect normalized USNs and Emails for single batched MongoDB lookup
  const candidateUsns = new Set();
  const candidateEmails = new Set();

  rawRows.forEach((r) => {
    const usn = String(r.usn || '').trim().toUpperCase();
    const email = String(r.email || '').trim().toLowerCase();
    if (usn) candidateUsns.add(usn);
    if (email) candidateEmails.add(email);
  });

  const existingUsers = await User.find({
    $or: [
      { collegeId: { $in: Array.from(candidateUsns) } },
      { email: { $in: Array.from(candidateEmails) } },
    ],
  }).select('email collegeId name role');

  const existingByUsn = new Map();
  const existingByEmail = new Map();
  existingUsers.forEach((u) => {
    if (u.collegeId) existingByUsn.set(u.collegeId.toUpperCase(), u);
    if (u.email) existingByEmail.set(u.email.toLowerCase(), u);
  });

  const seenUsnsInFile = new Map();
  const seenEmailsInFile = new Map();
  const currentYear = new Date().getFullYear();

  const evaluatedRows = rawRows.map((raw) => {
    const reasons = [];
    let isDuplicate = false;

    const usn = String(raw.usn || '').trim().toUpperCase();
    const name = String(raw.name || '').trim();
    const email = String(raw.email || '').trim().toLowerCase();
    const rawPhone = raw.phone !== undefined && raw.phone !== null ? String(raw.phone).trim() : '';
    const department = String(raw.department || '').trim().toUpperCase();
    const rawSem = raw.semester !== undefined && raw.semester !== null ? String(raw.semester).trim() : '';
    const section = String(raw.section || '').trim().toUpperCase() || 'A';
    const academicYear = String(raw.academicYear || '').trim() || getDefaultAcademicYear();
    const rawAdmissionYear =
      raw.admissionYear !== undefined && raw.admissionYear !== null ? String(raw.admissionYear).trim() : '';
    const rawGender = String(raw.gender || '').trim().toLowerCase();

    // 1. Required fields check
    if (!usn) reasons.push('USN is required');
    if (!name) reasons.push('Student Name is required');
    if (!email) reasons.push('Email is required');
    if (!department) reasons.push('Department is required');
    if (!rawSem) reasons.push('Semester is required');

    if (name && name.length > 100) {
      reasons.push('Student Name cannot exceed 100 characters');
    }

    // 2. USN format & duplicate check
    if (usn && !USN_REGEX.test(usn)) {
      reasons.push('USN must be 3-25 alphanumeric characters (e.g. 4SH24CS001)');
    }
    if (usn) {
      if (existingByUsn.has(usn)) {
        isDuplicate = true;
        reasons.push(`USN '${usn}' already exists in database`);
      } else if (seenUsnsInFile.has(usn)) {
        isDuplicate = true;
        reasons.push(`Duplicate USN '${usn}' in file (first seen at row ${seenUsnsInFile.get(usn)})`);
      } else {
        seenUsnsInFile.set(usn, raw.rowNumber);
      }
    }

    // 3. Email format, demo check & duplicate check
    if (email) {
      if (!EMAIL_REGEX.test(email)) {
        reasons.push('Invalid email format');
      } else if (isDemoAccountEmail(email)) {
        reasons.push('Demo/reserved account emails cannot be imported');
      }
      if (existingByEmail.has(email)) {
        isDuplicate = true;
        reasons.push(`Email '${email}' already exists in database`);
      } else if (seenEmailsInFile.has(email)) {
        isDuplicate = true;
        reasons.push(`Duplicate email '${email}' in file (first seen at row ${seenEmailsInFile.get(email)})`);
      } else {
        seenEmailsInFile.set(email, raw.rowNumber);
      }
    }

    // 4. Phone validation (if provided)
    let normalizedPhone = '';
    if (rawPhone) {
      const compactPhone = rawPhone.replace(/[\s()-]/g, '');
      if (!/^\+?[0-9]{10,15}$/.test(compactPhone)) {
        reasons.push('Invalid phone number (must contain 10-15 digits)');
      } else {
        normalizedPhone = compactPhone;
      }
    }

    // 5. Department validation
    if (department && !VALID_STUDENT_DEPARTMENTS.has(department)) {
      reasons.push(
        `Unsupported department '${department}'. Allowed: ${Array.from(VALID_STUDENT_DEPARTMENTS).join(', ')}`
      );
    }

    // 6. Semester & Section validation
    let parsedSem = null;
    if (rawSem) {
      const semNum = Number(rawSem);
      if (!Number.isInteger(semNum) || semNum < 1 || semNum > 8) {
        reasons.push('Semester must be an integer between 1 and 8');
      } else {
        parsedSem = semNum;
      }
    }

    if (!SECTION_REGEX.test(section)) {
      reasons.push('Section must be 1-3 alphanumeric characters (e.g. A, B, C)');
    }

    // 7. Academic Year & Admission Year validation
    if (!ACADEMIC_YEAR_REGEX.test(academicYear)) {
      reasons.push('Academic Year must follow YYYY-YYYY format (e.g. 2026-2027)');
    }

    let parsedAdmissionYear = currentYear;
    if (rawAdmissionYear) {
      const yrNum = Number(rawAdmissionYear);
      if (!Number.isInteger(yrNum) || yrNum < 1990 || yrNum > currentYear + 1) {
        reasons.push(`Admission Year must be an integer between 1990 and ${currentYear + 1}`);
      } else {
        parsedAdmissionYear = yrNum;
      }
    }

    // 8. Date of Birth validation
    const dobResult = parseDateOfBirth(raw.dateOfBirth);
    if (dobResult.error) {
      reasons.push(dobResult.error);
    }

    // 9. Gender validation
    let normalizedGender = 'unspecified';
    if (rawGender) {
      const genderAlias = { m: 'male', f: 'female', o: 'other' }[rawGender] || rawGender;
      if (!['male', 'female', 'other', 'unspecified'].includes(genderAlias)) {
        reasons.push("Gender must be 'male', 'female', 'other', or 'unspecified'");
      } else {
        normalizedGender = genderAlias;
      }
    }

    // 10. Monetary Fee Fields validation
    const totalRes = parseMonetaryInput(raw.totalFees);
    const schRes = parseMonetaryInput(raw.scholarship);
    const addRes = parseMonetaryInput(raw.additionalCharges);
    const hasFeeInfo = totalRes.provided || schRes.provided || addRes.provided;

    if (totalRes.error) reasons.push(`Total Fees ${totalRes.error}`);
    if (schRes.error) reasons.push(`Scholarship ${schRes.error}`);
    if (addRes.error) reasons.push(`Additional Charges ${addRes.error}`);

    let netFees = 0;
    if (hasFeeInfo && !totalRes.error && !schRes.error && !addRes.error) {
      if (schRes.value > totalRes.value + addRes.value) {
        reasons.push('Scholarship cannot exceed Total Fees plus Additional Charges');
      } else {
        netFees = Math.round((totalRes.value - schRes.value + addRes.value) * 100) / 100;
      }
    }

    const rowStatus =
      reasons.length === 0 ? 'VALID' : isDuplicate ? 'DUPLICATE' : 'INVALID';

    return {
      rowNumber: Number(raw.rowNumber),
      usn,
      name,
      email,
      phone: normalizedPhone || rawPhone,
      department,
      semester: parsedSem ?? rawSem,
      section,
      academicYear,
      admissionYear: parsedAdmissionYear,
      dateOfBirth: dobResult.display,
      dateOfBirthObj: dobResult.date,
      gender: normalizedGender,
      totalFees: totalRes.value,
      scholarship: schRes.value,
      additionalCharges: addRes.value,
      netFees,
      hasFeeInfo,
      rowStatus,
      errors: reasons,
      reasonText: reasons.join('; '),
    };
  });

  const summary = {
    totalRows: evaluatedRows.length,
    validCount: evaluatedRows.filter((r) => r.rowStatus === 'VALID').length,
    duplicateCount: evaluatedRows.filter((r) => r.rowStatus === 'DUPLICATE').length,
    invalidCount: evaluatedRows.filter((r) => r.rowStatus === 'INVALID').length,
    withFeeCount: evaluatedRows.filter((r) => r.hasFeeInfo).length,
  };

  return { summary, rows: evaluatedRows };
};

// =============================================================================
// @desc    Download Official .xlsx Student Import Template
// @route   GET /api/users/import/template
// @access  Private (Admin only)
// =============================================================================
const downloadImportTemplate = async (req, res) => {
  try {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Campus360 SDIT Mangalore';
    workbook.created = new Date();

    const sheet = workbook.addWorksheet('Students', {
      views: [{ state: 'frozen', ySplit: 1 }],
    });
    sheet.columns = TEMPLATE_COLUMNS;

    const headerRow = sheet.getRow(1);
    headerRow.height = 24;
    headerRow.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF1E293B' },
      };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
    });

    // Apply helpful data-validation dropdowns on rows 2..501 without adding sample rows
    for (let r = 2; r <= 501; r++) {
      sheet.getCell(`E${r}`).dataValidation = {
        type: 'list',
        allowBlank: true,
        formulae: ['"CSE,ISE,AIML,ECE,ME,CIVIL,MBA,MCA,BASIC"'],
      };
      sheet.getCell(`F${r}`).dataValidation = {
        type: 'list',
        allowBlank: true,
        formulae: ['"1,2,3,4,5,6,7,8"'],
      };
      sheet.getCell(`K${r}`).dataValidation = {
        type: 'list',
        allowBlank: true,
        formulae: ['"male,female,other,unspecified"'],
      };
      sheet.getCell(`J${r}`).numFmt = '@';
      sheet.getCell(`D${r}`).numFmt = '@';
    }

    const guide = workbook.addWorksheet('Instructions');
    guide.columns = [
      { header: 'Column / Rule', key: 'field', width: 26 },
      { header: 'Requirement / Accepted Format', key: 'desc', width: 70 },
    ];
    guide.getRow(1).font = { bold: true };
    guide.addRows([
      { field: 'USN (Required)', desc: 'Unique student USN (3-25 alphanumeric characters, e.g., 4SH24CS001).' },
      { field: 'Student Name (Required)', desc: 'Full name of the student (max 100 characters).' },
      { field: 'Email (Required)', desc: 'Unique institutional or personal email address.' },
      { field: 'Phone (Optional)', desc: 'Valid 10 to 15 digit contact number.' },
      { field: 'Department (Required)', desc: 'One of: CSE, ISE, AIML, ECE, ME, CIVIL, MBA, MCA, BASIC.' },
      { field: 'Semester (Required)', desc: 'Integer from 1 to 8.' },
      { field: 'Section (Optional)', desc: 'Defaults to A if left blank (e.g., A, B, C).' },
      { field: 'Academic Year (Optional)', desc: 'Format YYYY-YYYY (e.g., 2026-2027). Defaults to current cycle.' },
      { field: 'Admission Year (Optional)', desc: '4-digit year (e.g., 2024). Defaults to current year.' },
      { field: 'Date of Birth (Optional)', desc: 'Format YYYY-MM-DD (e.g., 2005-06-15).' },
      { field: 'Gender (Optional)', desc: 'male, female, other, or unspecified.' },
      { field: 'Total Fees / Scholarship / Additional Charges', desc: 'Non-negative numeric values (optional). If provided, creates individual student fee assignment automatically.' },
      { field: 'Limits', desc: 'Max 500 student rows per upload, max file size 5 MB (.xlsx or .csv).' },
    ]);

    const buffer = await workbook.xlsx.writeBuffer();
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="Campus360_Student_Import_Template.xlsx"'
    );
    return res.send(Buffer.from(buffer));
  } catch (error) {
    console.error('Download Import Template Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to generate Excel import template.',
    });
  }
};

// =============================================================================
// @desc    Preview Uploaded Excel / CSV Student Rows
// @route   POST /api/users/import/preview
// @access  Private (Admin only)
// =============================================================================
const previewImportFile = async (req, res) => {
  try {
    const rawRows = await parseSpreadsheetFile(req.file);
    const rows = rawRows.map(normalizeRawRowForPreview);
    const summary = {
      totalRows: rows.length,
      withFeeCount: rows.filter((r) => r.hasFeeInfo).length,
    };

    return res.status(200).json({
      success: true,
      message: `Parsed ${rows.length} student row(s) from '${req.file.originalname}'.`,
      fileName: req.file.originalname,
      summary,
      rows,
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message || 'Failed to preview uploaded spreadsheet.',
    });
  }
};

// =============================================================================
// @desc    Validate Uploaded Excel / CSV Against Rules & Existing DB Records
// @route   POST /api/users/import/validate
// @access  Private (Admin only)
// =============================================================================
const validateImportFile = async (req, res) => {
  try {
    const rawRows = req.file
      ? await parseSpreadsheetFile(req.file)
      : Array.isArray(req.body?.rows)
      ? req.body.rows
      : null;

    if (!rawRows || rawRows.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please upload a valid .xlsx or .csv file first.',
      });
    }

    if (rawRows.length > MAX_IMPORT_ROWS) {
      return res.status(400).json({
        success: false,
        message: `Maximum ${MAX_IMPORT_ROWS} rows are allowed per import.`,
      });
    }

    const { summary, rows } = await validateImportRows(rawRows);
    const safeRows = rows.map(({ dateOfBirthObj, ...rest }) => rest);

    return res.status(200).json({
      success: true,
      message: `Validation complete: ${summary.validCount} valid, ${summary.duplicateCount} duplicate, ${summary.invalidCount} invalid.`,
      summary,
      rows: safeRows,
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message || 'Failed to validate uploaded student records.',
    });
  }
};

// =============================================================================
// @desc    Confirm & Execute Bulk Student Import + Individual Fee Assignments
// @route   POST /api/users/import/confirm
// @access  Private (Admin only)
// =============================================================================
const confirmStudentImport = async (req, res) => {
  try {
    const rawRows = req.file
      ? await parseSpreadsheetFile(req.file)
      : Array.isArray(req.body?.rows)
      ? req.body.rows
      : null;

    if (!rawRows || rawRows.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No student spreadsheet or records provided for import.',
      });
    }

    if (rawRows.length > MAX_IMPORT_ROWS) {
      return res.status(400).json({
        success: false,
        message: `Maximum ${MAX_IMPORT_ROWS} rows are allowed per import.`,
      });
    }

    // Re-validate live against database right before writing
    const { rows: evaluatedRows } = await validateImportRows(rawRows);

    let duplicateCount = 0;
    let failedCount = 0;
    const validRows = [];
    const errorRows = [];

    for (const row of evaluatedRows) {
      if (row.rowStatus === 'DUPLICATE') {
        duplicateCount++;
        errorRows.push({
          rowNumber: row.rowNumber,
          usn: row.usn,
          name: row.name,
          email: row.email,
          department: row.department,
          semester: row.semester,
          status: 'DUPLICATE',
          reason: row.reasonText,
        });
      } else if (row.rowStatus === 'INVALID') {
        failedCount++;
        errorRows.push({
          rowNumber: row.rowNumber,
          usn: row.usn,
          name: row.name,
          email: row.email,
          department: row.department,
          semester: row.semester,
          status: 'INVALID',
          reason: row.reasonText,
        });
      } else {
        validRows.push(row);
      }
    }

    // 1. Pre-hash random initial passwords in parallel across worker threads (cost=10 preserved)
    const rawPasswords = validRows.map(() => crypto.randomBytes(16).toString('base64url'));
    const hashedPasswords = await hashPasswordsBatch(rawPasswords, 10);

    const userDocsToInsert = validRows.map((row, idx) => ({
      name: row.name,
      email: row.email,
      collegeId: row.usn,
      password: hashedPasswords[idx],
      role: 'student',
      department: row.department,
      semester: Number(row.semester),
      section: row.section || 'A',
      phone: row.phone || '',
      dateOfBirth: row.dateOfBirthObj || null,
      gender: row.gender || 'unspecified',
      admissionYear: Number(row.admissionYear) || new Date().getFullYear(),
      isActive: true,
    }));

    // 2. Bulk insert users via ordered:false (using raw collection or pre-hashed docs cleanly; User.insertMany skips pre-save re-hashing ONLY if middleware isn't triggered - note Mongoose insertMany does NOT trigger pre('save')!)
    let insertedUsers = [];
    const failedInsertIndexErrors = new Map();

    if (userDocsToInsert.length > 0) {
      try {
        insertedUsers = await User.insertMany(userDocsToInsert, { ordered: false });
      } catch (bulkErr) {
        if (Array.isArray(bulkErr.insertedDocs)) {
          insertedUsers = bulkErr.insertedDocs;
        }
        const writeErrors = bulkErr.writeErrors || [];
        writeErrors.forEach((we) => {
          const idx = we.index;
          const isDup = we.code === 11000;
          failedInsertIndexErrors.set(idx, {
            isDup,
            message: isDup
              ? 'Student email or USN already exists in database'
              : we.errmsg || 'Database write failed',
          });
        });
      }
    }

    // Map inserted users by email for O(1) reconciliation
    const insertedByEmail = new Map();
    insertedUsers.forEach((u) => {
      if (u?.email) insertedByEmail.set(u.email.toLowerCase(), u);
    });

    const feeDocsToInsert = [];
    const rowByInsertedUserId = new Map();
    const defaultDueDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    validRows.forEach((row, idx) => {
      const inserted = insertedByEmail.get(row.email.toLowerCase());
      if (!inserted) {
        const errInfo = failedInsertIndexErrors.get(idx) || {
          isDup: false,
          message: 'Database write failed',
        };
        if (errInfo.isDup) duplicateCount++;
        else failedCount++;
        errorRows.push({
          rowNumber: row.rowNumber,
          usn: row.usn,
          name: row.name,
          email: row.email,
          department: row.department,
          semester: row.semester,
          status: errInfo.isDup ? 'DUPLICATE' : 'FAILED',
          reason: errInfo.message,
        });
        return;
      }

      rowByInsertedUserId.set(String(inserted._id), row);

      if (row.hasFeeInfo) {
        const totalTuitionFee = row.totalFees || 0;
        const scholarshipOrConcession = row.scholarship || 0;
        const additionalCharges = row.additionalCharges || 0;
        const { netPayable, balancePending, paymentStatus } = computeFeeTotals({
          totalTuitionFee,
          scholarshipOrConcession,
          additionalCharges,
          lateFeeCharged: 0,
          amountPaid: 0,
        });

        const yearPrefix = String(row.academicYear || new Date().getFullYear()).slice(0, 4);
        const tag = (inserted.collegeId || String(inserted._id).slice(-6))
          .replace(/[^A-Za-z0-9]/g, '')
          .toUpperCase();
        const receiptNumber = `RCP-${yearPrefix}-${tag}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

        feeDocsToInsert.push({
          student: inserted._id,
          studentName: inserted.name,
          collegeId: inserted.collegeId || 'N/A',
          department: inserted.department,
          semester: Number(row.semester),
          academicYear: row.academicYear,
          receiptNumber,
          totalTuitionFee,
          scholarshipOrConcession,
          scholarshipType: scholarshipOrConcession > 0 ? 'Institutional' : 'None',
          additionalCharges,
          additionalChargesReason:
            additionalCharges > 0 ? 'Additional charges from Bulk Student Import' : '',
          lateFeeCharged: 0,
          netPayable,
          amountPaid: 0,
          balancePending,
          paymentStatus,
          isIndividualAssignment: true,
          dueDate: defaultDueDate,
          transactions: [],
          auditHistory: [
            {
              actionType: 'INDIVIDUAL_ASSIGN',
              previousTotalFee: 0,
              updatedTotalFee: totalTuitionFee,
              previousScholarship: 0,
              updatedScholarship: scholarshipOrConcession,
              previousAdditionalCharges: 0,
              updatedAdditionalCharges: additionalCharges,
              previousNetPayable: 0,
              updatedNetPayable: netPayable,
              modifiedAt: new Date(),
              modifiedBy: req.user._id,
              modifiedByName: req.user.name,
              reason: 'Initial student fee assignment via Excel Bulk Student Import',
            },
          ],
        });
      }
    });

    // 3. Bulk insert newly created individual FeePayment records
    let feeAssignedCount = 0;
    const netFeeByStudentId = new Map();
    if (feeDocsToInsert.length > 0) {
      const insertedFees = await FeePayment.insertMany(feeDocsToInsert, { ordered: false });
      feeAssignedCount = insertedFees.length;
      insertedFees.forEach((f) => {
        netFeeByStudentId.set(String(f.student), f.netPayable);
      });
    }

    const importedStudents = insertedUsers.map((stu) => {
      const row = rowByInsertedUserId.get(String(stu._id));
      const sid = String(stu._id);
      return {
        rowNumber: row?.rowNumber,
        _id: stu._id,
        usn: stu.collegeId,
        name: stu.name,
        email: stu.email,
        department: stu.department,
        semester: stu.semester,
        section: stu.section,
        feeAssigned: netFeeByStudentId.has(sid),
        netFees: netFeeByStudentId.has(sid) ? netFeeByStudentId.get(sid) : null,
      };
    });
    const importedCount = importedStudents.length;

    return res.status(200).json({
      success: true,
      message: `Import complete: ${importedCount} imported, ${failedCount} failed, ${duplicateCount} duplicate.`,
      summary: {
        totalRows: evaluatedRows.length,
        importedCount,
        failedCount,
        duplicateCount,
        feeAssignedCount,
      },
      importedStudents,
      errorRows,
    });
  } catch (error) {
    console.error('Confirm Student Import Error:', error);
    return res.status(400).json({
      success: false,
      message: error.message || 'Failed to complete student bulk import.',
    });
  }
};

// =============================================================================
// @desc    Download Excel Error Report (.xlsx) for Failed / Duplicate Rows
// @route   POST /api/users/import/error-report
// @access  Private (Admin only)
// =============================================================================
const sanitizeFormulaCell = (val) => {
  if (val === undefined || val === null) return '';
  const str = String(val);
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
};

const downloadErrorReport = async (req, res) => {
  try {
    const { errorRows = [] } = req.body || {};
    if (!Array.isArray(errorRows) || errorRows.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No error or duplicate rows provided to export.',
      });
    }
    if (errorRows.length > MAX_IMPORT_ROWS) {
      return res.status(400).json({
        success: false,
        message: `Error report export is limited to ${MAX_IMPORT_ROWS} rows per request.`,
      });
    }

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Campus360 Student Import';
    const sheet = workbook.addWorksheet('Import Error Report', {
      views: [{ state: 'frozen', ySplit: 1 }],
    });

    sheet.columns = [
      { header: 'Excel Row', key: 'rowNumber', width: 12 },
      { header: 'USN', key: 'usn', width: 18 },
      { header: 'Student Name', key: 'name', width: 26 },
      { header: 'Email', key: 'email', width: 30 },
      { header: 'Department', key: 'department', width: 14 },
      { header: 'Semester', key: 'semester', width: 12 },
      { header: 'Status', key: 'status', width: 14 },
      { header: 'Failure Reason', key: 'reason', width: 56 },
    ];

    const headerRow = sheet.getRow(1);
    headerRow.height = 24;
    headerRow.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF991B1B' },
      };
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
    });

    errorRows.forEach((row) => {
      const reasonRaw =
        row.reason || row.reasonText || (Array.isArray(row.errors) ? row.errors.join('; ') : '');
      sheet.addRow({
        rowNumber: Number(row.rowNumber) || '',
        usn: sanitizeFormulaCell(row.usn),
        name: sanitizeFormulaCell(row.name),
        email: sanitizeFormulaCell(row.email),
        department: sanitizeFormulaCell(row.department),
        semester: Number.isFinite(Number(row.semester)) ? Number(row.semester) : sanitizeFormulaCell(row.semester),
        status: sanitizeFormulaCell(row.status || row.rowStatus || 'INVALID'),
        reason: sanitizeFormulaCell(reasonRaw),
      });
    });

    const buffer = await workbook.xlsx.writeBuffer();
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="Campus360_Import_Error_Report_${Date.now()}.xlsx"`
    );
    return res.send(Buffer.from(buffer));
  } catch (error) {
    console.error('Download Error Report Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to generate Excel error report.',
    });
  }
};

module.exports = {
  handleImportFileUpload,
  downloadImportTemplate,
  previewImportFile,
  validateImportFile,
  confirmStudentImport,
  downloadErrorReport,
};
