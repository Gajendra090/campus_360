const mongoose = require('mongoose');

// =============================================================================
// SemesterResult Schema: Official VTU Semester End Results & Grade Sheet
// =============================================================================
const semesterResultSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    semester: {
      type: Number,
      required: true,
      min: 1,
      max: 8,
    },

    department: {
      type: String,
      required: true,
      uppercase: true,
    },

    examSession: {
      type: String,
      required: true,
      default: 'Dec 2025 / Jan 2026',
    },

    academicYear: {
      type: String,
      default: '2024-2025',
    },

    subjects: [
      {
        course: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Course',
          required: true,
        },
        code: String,
        name: String,
        credits: { type: Number, default: 3 },
        internalMarks: { type: Number, default: 0 },
        externalMarks: { type: Number, default: 0 },
        totalMarks: { type: Number, default: 0 },
        grade: { type: String, default: 'F' }, // O, A+, A, B+, B, C, P, F
        gradePoints: { type: Number, default: 0 },
        result: {
          type: String,
          enum: ['PASS', 'FAIL', 'ABSENT'],
          default: 'PASS',
        },
      },
    ],

    totalCreditsRegistered: {
      type: Number,
      default: 20,
    },

    totalCreditsEarned: {
      type: Number,
      default: 20,
    },

    sgpa: {
      type: Number,
      min: 0,
      max: 10,
      default: 8.0,
    },

    cgpa: {
      type: Number,
      min: 0,
      max: 10,
      default: 8.0,
    },

    classAwarded: {
      type: String,
      enum: [
        'FIRST CLASS WITH DISTINCTION',
        'FIRST CLASS',
        'SECOND CLASS',
        'PASS CLASS',
        'FAIL',
      ],
      default: 'FIRST CLASS',
    },

    publishedDate: {
      type: Date,
      default: Date.now,
    },

    published: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

semesterResultSchema.index({ student: 1, semester: 1 }, { unique: true });

module.exports = mongoose.model('SemesterResult', semesterResultSchema);
