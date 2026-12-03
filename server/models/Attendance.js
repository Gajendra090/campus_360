const mongoose = require('mongoose');

// =============================================================================
// Attendance Schema: Blueprint for Class & Daily Attendance in Campus360 (SDIT)
// Reuses User, Course, and Timetable models
// Complies with Visvesvaraya Technological University (VTU) 75% Attendance Norms
// =============================================================================

// Configurable attendance thresholds (VTU Regulations)
const ATTENDANCE_CONFIG = {
  // Mandatory minimum attendance required for VTU semester exam eligibility
  DEFAULT_THRESHOLD: 75,
  // Condonation limit on medical / authorized grounds (Principal / Dean approval)
  CONDONATION_THRESHOLD: 65,
  // Critical shortage boundary triggering automated parent / mentor alerts
  CRITICAL_THRESHOLD: 60,
};

// =============================================================================
// Audit Sub-Schema: Tracks attendance corrections for accountability
// =============================================================================
const attendanceAuditSchema = new mongoose.Schema(
  {
    modifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    modifiedAt: {
      type: Date,
      default: Date.now,
    },
    previousStatus: {
      type: String,
      required: true,
      enum: ['Present', 'Absent', 'Late', 'On Duty'],
    },
    newStatus: {
      type: String,
      required: true,
      enum: ['Present', 'Absent', 'Late', 'On Duty'],
    },
    reason: {
      type: String,
      required: [true, 'Please provide a reason for the attendance correction'],
      trim: true,
      maxlength: [300, 'Reason cannot exceed 300 characters'],
    },
  },
  { _id: false }
);

// =============================================================================
// Main Attendance Schema
// =============================================================================
const attendanceSchema = new mongoose.Schema(
  {
    // The student whose attendance is being recorded
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Student reference is required'],
      index: true,
    },

    // Faculty member who conducted the class / marked the attendance
    faculty: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Faculty reference is required'],
      index: true,
    },

    // Course / Subject reference (mandatory for period-wise academic attendance)
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: function () {
        return this.attendanceType === 'period';
      },
      index: true,
    },

    // Optional reference to the specific timetable schedule slot
    timetable: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Timetable',
      default: null,
    },

    // Department offering the course (CSE, ECE, ISE, AIML, ME, CIVIL, MBA, MCA, BASIC)
    department: {
      type: String,
      required: [true, 'Please specify the department'],
      enum: {
        values: [
          'CSE',
          'ISE',
          'AIML',
          'ECE',
          'ME',
          'CIVIL',
          'MBA',
          'MCA',
          'BASIC',
          'ADMIN',
        ],
        message: '{VALUE} is not a valid department',
      },
      uppercase: true,
      index: true,
    },

    // Academic Semester (1 to 8)
    semester: {
      type: Number,
      required: [true, 'Please specify the semester'],
      min: [1, 'Semester must be between 1 and 8'],
      max: [8, 'Semester must be between 1 and 8'],
      index: true,
    },

    // Class Section (A, B, C, etc.)
    section: {
      type: String,
      required: [true, 'Please specify the section'],
      trim: true,
      uppercase: true,
      default: 'A',
      index: true,
    },

    // Academic Year (e.g. "2026-2027")
    academicYear: {
      type: String,
      required: [true, 'Please specify the academic year'],
      default: '2026-2027',
      trim: true,
    },

    // Attendance Date (normalized to midnight UTC: 00:00:00.000Z)
    date: {
      type: Date,
      required: [true, 'Attendance date is required'],
      set: (d) => {
        if (!d) return d;
        const dateObj = new Date(d);
        dateObj.setUTCHours(0, 0, 0, 0);
        return dateObj;
      },
      index: true,
    },

    // Class Period number:
    // 1 to 7 for regular period-wise classes
    // 0 for full-day / daily institutional attendance
    period: {
      type: Number,
      required: [true, 'Period number is required (1-7 for period, 0 for daily)'],
      min: [0, 'Period must be 0 (daily) or between 1 and 7'],
      max: [7, 'Period cannot exceed 7'],
      default: 1,
    },

    // Mode of attendance: period-wise or daily
    attendanceType: {
      type: String,
      enum: {
        values: ['period', 'daily'],
        message: '{VALUE} is not a valid attendance type',
      },
      default: 'period',
    },

    // Attendance Status
    status: {
      type: String,
      required: [true, 'Attendance status is required'],
      enum: {
        values: ['Present', 'Absent', 'Late', 'On Duty'],
        message: '{VALUE} is not a valid status (Present, Absent, Late, On Duty)',
      },
      default: 'Present',
    },

    // User who originally recorded or finalized this record
    markedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Marked by user reference is required'],
    },

    // Topic or syllabus unit covered during this lecture period
    topicCovered: {
      type: String,
      trim: true,
      maxlength: [200, 'Topic covered cannot exceed 200 characters'],
      default: '',
    },

    // Optional remarks or notes for this student
    remarks: {
      type: String,
      trim: true,
      maxlength: [200, 'Remarks cannot exceed 200 characters'],
      default: '',
    },

    // Audit trail for any attendance corrections made by Faculty or HOD
    auditLog: [attendanceAuditSchema],
  },
  {
    timestamps: true, // Auto-generates createdAt and updatedAt
  }
);

// =============================================================================
// Compound Unique Index: Prevent duplicate attendance records
// For any student in a given course, on a given date and period, only 1 record can exist
// =============================================================================
attendanceSchema.index(
  { student: 1, course: 1, date: 1, period: 1 },
  { unique: true, name: 'unique_student_course_date_period' }
);

// High-performance query indexes
// 1. Student subject aggregate queries (for student portal & 75% calculator)
attendanceSchema.index({ student: 1, course: 1, status: 1 });

// 2. Class-wide session queries (when faculty opens a period to view/edit)
attendanceSchema.index({ course: 1, date: 1, period: 1, section: 1 });

// 3. Departmental & Semester shortage reporting (for HOD / Admin dashboards)
attendanceSchema.index({ department: 1, semester: 1, section: 1, date: 1 });

// 4. Faculty teaching attendance history
attendanceSchema.index({ faculty: 1, date: 1 });

// =============================================================================
// Pre-Validation Middleware: Normalize date to midnight UTC (00:00:00.000Z)
// Ensures identical calendar days always match in uniqueness checks
// =============================================================================
attendanceSchema.pre('validate', function () {
  if (this.date) {
    const d = new Date(this.date);
    d.setUTCHours(0, 0, 0, 0);
    this.date = d;
  }
});

// =============================================================================
// Static Configuration & Helper Utilities
// =============================================================================
attendanceSchema.statics.CONFIG = ATTENDANCE_CONFIG;

/**
 * Evaluates whether a student meets the configured VTU attendance threshold
 * @param {number} percentage - The calculated percentage (0 - 100)
 * @param {number} threshold - Configurable cutoff (defaults to 75%)
 * @returns {boolean}
 */
attendanceSchema.statics.isEligible = function (
  percentage,
  threshold = ATTENDANCE_CONFIG.DEFAULT_THRESHOLD
) {
  return percentage >= threshold;
};

/**
 * Returns categorical status for a given attendance percentage
 * @param {number} percentage
 * @param {object} customThresholds
 * @returns {string} 'Eligible' | 'Condonation Required' | 'Critical Shortage'
 */
attendanceSchema.statics.getShortageStatus = function (
  percentage,
  customThresholds = ATTENDANCE_CONFIG
) {
  const defaultMin = customThresholds.DEFAULT_THRESHOLD || ATTENDANCE_CONFIG.DEFAULT_THRESHOLD;
  const condonationMin = customThresholds.CONDONATION_THRESHOLD || ATTENDANCE_CONFIG.CONDONATION_THRESHOLD;

  if (percentage >= defaultMin) {
    return 'Eligible';
  } else if (percentage >= condonationMin) {
    return 'Condonation Required';
  } else {
    return 'Critical Shortage';
  }
};

/**
 * Calculates comprehensive attendance statistics including recovery metrics
 * @param {number} totalClasses
 * @param {number} attendedClasses
 * @param {number} threshold
 * @returns {object}
 */
attendanceSchema.statics.calculateStats = function (
  totalClasses,
  attendedClasses,
  threshold = ATTENDANCE_CONFIG.DEFAULT_THRESHOLD
) {
  if (!totalClasses || totalClasses === 0) {
    return {
      total: 0,
      attended: 0,
      absent: 0,
      percentage: 100,
      status: 'Eligible',
      isEligible: true,
      classesNeeded: 0,
      classesCanMiss: 0,
    };
  }

  const absent = totalClasses - attendedClasses;
  const percentage = Math.round((attendedClasses / totalClasses) * 10000) / 100;
  const isEligible = percentage >= threshold;
  const status = this.getShortageStatus(percentage, { DEFAULT_THRESHOLD: threshold });

  let classesNeeded = 0;
  let classesCanMiss = 0;

  if (!isEligible) {
    // Formula to reach target threshold T%: (attended + x) / (total + x) >= T / 100
    // => x * (1 - T/100) >= (T/100 * total) - attended
    // => x = ceil((threshold * total - 100 * attended) / (100 - threshold))
    classesNeeded = Math.max(
      0,
      Math.ceil((threshold * totalClasses - 100 * attendedClasses) / (100 - threshold))
    );
  } else {
    // Formula for safe cuts: attended / (total + y) >= T / 100
    // => y = floor((100 * attended - threshold * total) / threshold)
    classesCanMiss = Math.max(
      0,
      Math.floor((100 * attendedClasses - threshold * totalClasses) / threshold)
    );
  }

  return {
    total: totalClasses,
    attended: attendedClasses,
    absent,
    percentage,
    status,
    isEligible,
    classesNeeded,
    classesCanMiss,
  };
};

const Attendance = mongoose.model('Attendance', attendanceSchema);

module.exports = Attendance;
