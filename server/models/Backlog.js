const mongoose = require('mongoose');

// =============================================================================
// Backlog Schema: Official Academic Backlog & Remedial History (VTU System)
// =============================================================================
const backlogSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Student reference is required'],
      index: true,
    },

    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: [true, 'Course reference is required'],
      index: true,
    },

    department: {
      type: String,
      required: [true, 'Department is required'],
      uppercase: true,
      index: true,
    },

    semesterFailed: {
      type: Number,
      required: [true, 'Semester in which subject failed is required'],
      min: 1,
      max: 8,
    },

    academicYear: {
      type: String,
      required: [true, 'Academic year is required (e.g. 2024-2025)'],
      trim: true,
      default: '2024-2025',
    },

    examType: {
      type: String,
      enum: ['regular', 'supplementary', 'makeup'],
      default: 'regular',
    },

    status: {
      type: String,
      enum: ['active', 'cleared'],
      default: 'active',
      index: true,
    },

    // Total number of examination attempts taken for this subject
    attemptsCount: {
      type: Number,
      default: 1,
      min: 1,
    },

    attempts: [
      {
        attemptNumber: {
          type: Number,
          required: true,
        },
        examDate: {
          type: Date,
          default: Date.now,
        },
        examMonthYear: {
          type: String,
          trim: true,
          default: 'Dec-2025',
        },
        externalMarksSecured: {
          type: Number,
          default: 0,
        },
        totalMarks: {
          type: Number,
          default: 100,
        },
        grade: {
          type: String,
          default: 'F',
        },
        status: {
          type: String,
          enum: ['failed', 'cleared', 'absent'],
          default: 'failed',
        },
        remarks: {
          type: String,
          trim: true,
          default: '',
        },
      },
    ],

    clearedInSemester: {
      type: Number,
      default: null,
    },

    clearedDate: {
      type: Date,
      default: null,
    },

    loggedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
  }
);

// Compound index to ensure uniqueness per student and course
backlogSchema.index({ student: 1, course: 1 }, { unique: true });
backlogSchema.index({ department: 1, status: 1, semesterFailed: 1 });

module.exports = mongoose.model('Backlog', backlogSchema);
