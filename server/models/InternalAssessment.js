const mongoose = require('mongoose');

// =============================================================================
// Internal Assessment (IA) & Marks Schema for Campus360 (SDIT Mangalore)
// Follows Visvesvaraya Technological University (VTU) Continuous Internal Evaluation (CIE)
// Supports Theory & Practical assessments with flexible marks configurations
// =============================================================================

// Default VTU Academic Regulation Settings
const VTU_DEFAULT_CONFIG = {
  // Maximum marks for each IA test
  maxMarksIA: 30,
  // Maximum marks for assignments / continuous evaluation
  maxMarksAssignment: 20,
  // Total CIE Maximum Marks (VTU standard: 50 marks)
  totalCieMax: 50,
  // Minimum passing marks required in CIE to appear for VTU Semester End Exams (40% of 50 = 20)
  passingMin: 20,
  // Evaluation method: 'best_two' (VTU standard), 'average_all', or 'best_one'
  calculationMethod: 'best_two',
  // Scaled weightage contributions
  iaWeightage: 30,
  assignmentWeightage: 20,
};

// =============================================================================
// Component Sub-Schema: Tracks individual assessment scores and absence flags
// =============================================================================
const scoreComponentSchema = new mongoose.Schema(
  {
    marks: {
      type: Number,
      min: [0, 'Marks cannot be negative'],
      default: 0,
    },
    isAbsent: {
      type: Boolean,
      default: false,
    },
  },
  { _id: false }
);

// =============================================================================
// Audit Log Sub-Schema: Tracks all progressive lifecycle transitions
// =============================================================================
const iaAuditSchema = new mongoose.Schema(
  {
    action: {
      type: String,
      required: true,
      enum: [
        'DRAFT_SAVED',
        'SUBMITTED_TO_HOD',
        'APPROVED_BY_HOD',
        'REJECTED_BY_HOD',
        'PUBLISHED_TO_STUDENTS',
        'UNPUBLISHED',
        'MARKS_CORRECTED',
      ],
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
    comments: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { _id: false }
);

// =============================================================================
// Student Entry Sub-Schema: Individual student marks record within a course
// =============================================================================
const studentEntrySchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Student reference is required'],
    },

    // Theory Assessment Components
    ia1: { type: scoreComponentSchema, default: () => ({ marks: 0, isAbsent: false }) },
    ia2: { type: scoreComponentSchema, default: () => ({ marks: 0, isAbsent: false }) },
    ia3: { type: scoreComponentSchema, default: () => ({ marks: 0, isAbsent: false }) },
    assignment1: { type: scoreComponentSchema, default: () => ({ marks: 0, isAbsent: false }) },
    assignment2: { type: scoreComponentSchema, default: () => ({ marks: 0, isAbsent: false }) },

    // Laboratory Assessment Components (for lab courses)
    labContinuous: { type: scoreComponentSchema, default: () => ({ marks: 0, isAbsent: false }) },
    labInternalTest: { type: scoreComponentSchema, default: () => ({ marks: 0, isAbsent: false }) },

    // Auto-calculated computed fields
    iaAverage: {
      type: Number,
      default: 0,
    },
    assignmentTotal: {
      type: Number,
      default: 0,
    },
    totalCieMarks: {
      type: Number,
      default: 0,
    },
    percentage: {
      type: Number,
      default: 0,
    },
    isPassing: {
      type: Boolean,
      default: false,
    },
    gradePoint: {
      type: Number,
      default: 0,
    },
    gradeLetter: {
      type: String,
      default: 'F',
    },
    remarks: {
      type: String,
      trim: true,
      maxlength: [200, 'Remarks cannot exceed 200 characters'],
      default: '',
    },
  },
  { _id: false }
);

// =============================================================================
// Main InternalAssessment Schema
// =============================================================================
const internalAssessmentSchema = new mongoose.Schema(
  {
    // Course / Subject reference
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: [true, 'Course reference is required'],
      index: true,
    },

    // Faculty member in charge of marking
    faculty: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Faculty reference is required'],
      index: true,
    },

    // Department offering the course (CSE, ECE, ISE, AIML, ME, CIVIL, MBA, MCA, BASIC)
    department: {
      type: String,
      required: [true, 'Department is required'],
      uppercase: true,
      index: true,
    },

    // Semester (1 to 8)
    semester: {
      type: Number,
      required: [true, 'Semester is required'],
      min: [1, 'Semester must be between 1 and 8'],
      max: [8, 'Semester must be between 1 and 8'],
      index: true,
    },

    // Section (A, B, C)
    section: {
      type: String,
      required: [true, 'Section is required'],
      uppercase: true,
      trim: true,
      default: 'A',
      index: true,
    },

    // Academic Year (e.g. "2026-2027")
    academicYear: {
      type: String,
      required: [true, 'Academic year is required'],
      default: '2026-2027',
      trim: true,
    },

    // Assessment Type: theory or lab
    assessmentType: {
      type: String,
      enum: {
        values: ['theory', 'lab'],
        message: '{VALUE} is not a valid assessment type (theory or lab)',
      },
      default: 'theory',
    },

    // Flexible Configuration for this course's assessment
    config: {
      maxMarksIA: {
        type: Number,
        default: VTU_DEFAULT_CONFIG.maxMarksIA,
        min: 1,
      },
      maxMarksAssignment: {
        type: Number,
        default: VTU_DEFAULT_CONFIG.maxMarksAssignment,
        min: 0,
      },
      totalCieMax: {
        type: Number,
        default: VTU_DEFAULT_CONFIG.totalCieMax,
        min: 1,
      },
      passingMin: {
        type: Number,
        default: VTU_DEFAULT_CONFIG.passingMin,
        min: 1,
      },
      calculationMethod: {
        type: String,
        enum: ['best_two', 'average_all', 'best_one'],
        default: VTU_DEFAULT_CONFIG.calculationMethod,
      },
    },

    // 4-Stage Progressive Lifecycle
    status: {
      type: String,
      enum: {
        values: ['draft', 'submitted', 'approved', 'published'],
        message: '{VALUE} is not a valid status (draft, submitted, approved, published)',
      },
      default: 'draft',
      index: true,
    },

    // Lifecycle timestamps and actors
    submittedAt: { type: Date },
    submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    approvedAt: { type: Date },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    publishedAt: { type: Date },
    publishedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    rejectionReason: { type: String, trim: true, default: '' },

    // Exam syllabus / portion schedule details
    examSchedules: {
      ia1: { date: Date, portion: String },
      ia2: { date: Date, portion: String },
      ia3: { date: Date, portion: String },
    },

    // Roster of enrolled students and their scores
    entries: [studentEntrySchema],

    // Audit Trail
    auditLog: [iaAuditSchema],
  },
  {
    timestamps: true, // Auto-generates createdAt and updatedAt
  }
);

// =============================================================================
// Compound Unique Index: Prevent duplicate assessment registers
// Only one official IA record per course, department, semester, section, and academic year
// =============================================================================
internalAssessmentSchema.index(
  { course: 1, department: 1, semester: 1, section: 1, academicYear: 1 },
  { unique: true, name: 'unique_course_offering_ia' }
);

// Performance Indexes
internalAssessmentSchema.index({ department: 1, semester: 1, status: 1 });
internalAssessmentSchema.index({ faculty: 1, status: 1 });
internalAssessmentSchema.index({ 'entries.student': 1 });

// =============================================================================
// Static Mathematical Evaluation Engine
// Accurately computes Best-of-Two, Assignments, Total CIE, and VTU Grades
// =============================================================================
internalAssessmentSchema.statics.VTU_CONFIG = VTU_DEFAULT_CONFIG;

/**
 * Calculates derived IA metrics, total CIE marks, and VTU grade points for a single student entry
 * @param {object} entry - Raw student score entry
 * @param {object} config - Assessment configuration (maxMarks, method, passingMin)
 * @param {string} assessmentType - 'theory' or 'lab'
 * @returns {object} updated entry with calculated fields
 */
internalAssessmentSchema.statics.calculateStudentEntry = function (
  entry,
  config = VTU_DEFAULT_CONFIG,
  assessmentType = 'theory'
) {
  const maxIA = config.maxMarksIA || 30;
  const maxAssign = config.maxMarksAssignment || 20;
  const maxTotal = config.totalCieMax || 50;
  const passMin = config.passingMin || 20;
  const method = config.calculationMethod || 'best_two';

  if (assessmentType === 'lab') {
    // Laboratory assessment: Continuous Record / Conduction + Lab Test
    const labCont = entry.labContinuous?.isAbsent ? 0 : Number(entry.labContinuous?.marks || 0);
    const labTest = entry.labInternalTest?.isAbsent ? 0 : Number(entry.labInternalTest?.marks || 0);

    const totalCie = Math.round((labCont + labTest) * 100) / 100;
    const percentage = Math.round((totalCie / maxTotal) * 10000) / 100;
    const isPassing = totalCie >= passMin;

    return {
      ...entry,
      iaAverage: labTest,
      assignmentTotal: labCont,
      totalCieMarks: totalCie,
      percentage,
      isPassing,
      gradePoint: this.calculateGradePoint(percentage),
      gradeLetter: this.calculateGradeLetter(percentage),
    };
  }

  // Theory Assessment: IA1, IA2, IA3 + Assignments
  const s1 = entry.ia1?.isAbsent ? 0 : Math.min(maxIA, Math.max(0, Number(entry.ia1?.marks || 0)));
  const s2 = entry.ia2?.isAbsent ? 0 : Math.min(maxIA, Math.max(0, Number(entry.ia2?.marks || 0)));
  const s3 = entry.ia3?.isAbsent ? 0 : Math.min(maxIA, Math.max(0, Number(entry.ia3?.marks || 0)));

  let iaAverage = 0;
  if (method === 'best_two') {
    // Sort descending and average the top 2
    const sorted = [s1, s2, s3].sort((a, b) => b - a);
    iaAverage = (sorted[0] + sorted[1]) / 2;
  } else if (method === 'average_all') {
    iaAverage = (s1 + s2 + s3) / 3;
  } else if (method === 'best_one') {
    iaAverage = Math.max(s1, s2, s3);
  }

  // Round IA average to 2 decimal places
  iaAverage = Math.round(iaAverage * 100) / 100;

  // Assignments
  const a1 = entry.assignment1?.isAbsent ? 0 : Math.max(0, Number(entry.assignment1?.marks || 0));
  const a2 = entry.assignment2?.isAbsent ? 0 : Math.max(0, Number(entry.assignment2?.marks || 0));
  const assignmentTotal = Math.min(maxAssign, Math.round((a1 + a2) * 100) / 100);

  // Total Continuous Internal Evaluation (CIE) Marks
  const totalCieMarks = Math.min(maxTotal, Math.round((iaAverage + assignmentTotal) * 100) / 100);
  const percentage = Math.round((totalCieMarks / maxTotal) * 10000) / 100;
  const isPassing = totalCieMarks >= passMin;

  return {
    ...entry,
    iaAverage,
    assignmentTotal,
    totalCieMarks,
    percentage,
    isPassing,
    gradePoint: this.calculateGradePoint(percentage),
    gradeLetter: this.calculateGradeLetter(percentage),
  };
};

/**
 * VTU 10-Point Grading Scale converter
 * @param {number} percentage - Percentage score out of 100
 * @returns {number} Grade point (0 - 10)
 */
internalAssessmentSchema.statics.calculateGradePoint = function (percentage) {
  if (percentage >= 90) return 10;
  if (percentage >= 80) return 9;
  if (percentage >= 70) return 8;
  if (percentage >= 60) return 7;
  if (percentage >= 50) return 6;
  if (percentage >= 45) return 5;
  if (percentage >= 40) return 4;
  return 0; // Fail
};

/**
 * VTU Letter Grade converter
 * @param {number} percentage
 * @returns {string} Grade letter
 */
internalAssessmentSchema.statics.calculateGradeLetter = function (percentage) {
  if (percentage >= 90) return 'O';  // Outstanding
  if (percentage >= 80) return 'A+'; // Excellent
  if (percentage >= 70) return 'A';  // Very Good
  if (percentage >= 60) return 'B+'; // Good
  if (percentage >= 50) return 'B';  // Above Average
  if (percentage >= 45) return 'C';  // Average
  if (percentage >= 40) return 'P';  // Pass
  return 'F';                        // Fail
};

// =============================================================================
// Pre-Save Middleware: Automatically compute derived totals before saving
// =============================================================================
internalAssessmentSchema.pre('save', function () {
  if (Array.isArray(this.entries) && this.entries.length > 0) {
    const config = this.config || VTU_DEFAULT_CONFIG;
    const type = this.assessmentType || 'theory';

    this.entries = this.entries.map((entry) => {
      // Calculate derived fields
      const calculated = this.constructor.calculateStudentEntry(entry.toObject ? entry.toObject() : entry, config, type);
      return {
        ...entry,
        ...calculated,
      };
    });
  }
});

const InternalAssessment = mongoose.model(
  'InternalAssessment',
  internalAssessmentSchema
);

module.exports = InternalAssessment;
