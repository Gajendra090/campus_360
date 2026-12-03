const mongoose = require('mongoose');

// =============================================================================
// ExamRegistration Schema: Exam Enrollment & Hall Ticket Generation
// =============================================================================
const examRegistrationSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    examSession: {
      type: String,
      required: true,
      default: 'Dec 2025 / Jan 2026',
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

    registrationType: {
      type: String,
      enum: ['regular', 'supplementary', 'both'],
      default: 'regular',
    },

    hallTicketNumber: {
      type: String,
      unique: true,
      required: true,
    },

    hallTicketIssued: {
      type: Boolean,
      default: true,
    },

    issueDate: {
      type: Date,
      default: Date.now,
    },

    subjects: [
      {
        course: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Course',
          required: true,
        },
        courseCode: String,
        courseName: String,
        isBacklog: {
          type: Boolean,
          default: false,
        },
        examDate: Date,
        sessionTime: String,
      },
    ],

    revaluationRequests: [
      {
        course: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Course',
          required: true,
        },
        requestDate: {
          type: Date,
          default: Date.now,
        },
        feePaid: {
          type: Number,
          default: 500, // standard VTU revaluation fee
        },
        status: {
          type: String,
          enum: ['pending', 'in_review', 'completed'],
          default: 'pending',
        },
        originalMarks: Number,
        revisedMarks: Number,
        remarks: String,
      },
    ],
  },
  {
    timestamps: true,
  }
);

examRegistrationSchema.index({ student: 1, examSession: 1 }, { unique: true });

module.exports = mongoose.model('ExamRegistration', examRegistrationSchema);
