const mongoose = require('mongoose');

// =============================================================================
// Submission Schema: Student Assignment Submissions & Faculty Grading
// Shree Devi Institute of Technology (SDIT), Mangalore
// Automatic Late Submission Detection, Unique Student Submission Lock & Strict Marks Bounds
// =============================================================================

const submissionFileSchema = new mongoose.Schema(
  {
    fileName: { type: String, required: true },
    originalName: { type: String, required: true },
    fileUrl: { type: String, required: true },
    fileSize: { type: Number, default: 0 },
    mimeType: { type: String, default: 'application/pdf' },
  },
  { _id: true }
);

const submissionSchema = new mongoose.Schema(
  {
    // Assignment reference
    assignment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Assignment',
      required: [true, 'Assignment reference is required'],
      index: true,
    },

    // Student reference
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Student reference is required'],
      index: true,
    },

    // Optional text response or remarks submitted by student
    textContent: {
      type: String,
      trim: true,
      maxlength: [4000, 'Text content cannot exceed 4000 characters'],
      default: '',
    },

    // Submitted files / solutions (PDF, DOCX, ZIP, image, etc.)
    files: [submissionFileSchema],

    // Timestamp when student submitted
    submittedAt: {
      type: Date,
      default: Date.now,
    },

    // Evaluation & submission status
    status: {
      type: String,
      enum: {
        values: ['submitted', 'graded', 'resubmission_requested'],
        message: '{VALUE} is not a valid submission status',
      },
      default: 'submitted',
      index: true,
    },

    // Automated flag indicating whether student submitted after the assignment deadline
    isLate: {
      type: Boolean,
      default: false,
    },

    // Marks awarded by faculty (e.g. 9 / 10)
    marksObtained: {
      type: Number,
      min: [0, 'Marks obtained cannot be negative'],
      default: null,
    },

    // Qualitative feedback from faculty
    feedback: {
      type: String,
      trim: true,
      maxlength: [1000, 'Feedback cannot exceed 1000 characters'],
      default: '',
    },

    // Faculty member who evaluated and graded this submission
    gradedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },

    // Timestamp when grading was performed
    gradedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// =============================================================================
// Compound Unique Index: Prevents duplicate submissions per student per assignment
// =============================================================================
submissionSchema.index({ assignment: 1, student: 1 }, { unique: true });

// =============================================================================
// Pre-Save Middleware: Automatically determine late submission & validate marks
// =============================================================================
submissionSchema.pre('save', async function () {
  const dbConn = this.constructor && this.constructor.db;
  const Assignment =
    dbConn && typeof dbConn.model === 'function'
      ? dbConn.model('Assignment')
      : mongoose.model('Assignment');
  const assignmentDoc = await Assignment.findById(this.assignment);

  if (assignmentDoc) {
    // 1. Calculate late submission indicator against assignment due date
    const submissionTime = this.submittedAt || new Date();
    if (assignmentDoc.dueDate && submissionTime > assignmentDoc.dueDate) {
      this.isLate = true;
    } else {
      this.isLate = false;
    }

    // 2. Validate marksObtained does not exceed assignment maxMarks
    if (this.marksObtained !== null && this.marksObtained !== undefined) {
      if (this.marksObtained > assignmentDoc.maxMarks) {
        throw new Error(
          `Marks obtained (${this.marksObtained}) cannot exceed maximum allowable marks of ${assignmentDoc.maxMarks}.`
        );
      }
    }
  }
});

const Submission = mongoose.model('Submission', submissionSchema);

module.exports = Submission;
