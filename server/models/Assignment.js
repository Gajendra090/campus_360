const mongoose = require('mongoose');

// =============================================================================
// Assignment Schema: Coursework & Homework Management for Campus360
// Shree Devi Institute of Technology (SDIT), Mangalore
// Integrates with VTU CIE Assignment criteria & deadline enforcement
// =============================================================================

const assignmentAttachmentSchema = new mongoose.Schema(
  {
    fileName: { type: String, required: true },
    originalName: { type: String, required: true },
    fileUrl: { type: String, required: true },
    fileSize: { type: Number, default: 0 },
    mimeType: { type: String, default: 'application/pdf' },
  },
  { _id: true }
);

const assignmentSchema = new mongoose.Schema(
  {
    // Assignment Title (e.g. "Assignment 1: Relational Schema Normalization")
    title: {
      type: String,
      required: [true, 'Please provide an assignment title'],
      trim: true,
      maxlength: [180, 'Title cannot exceed 180 characters'],
    },

    // Detailed homework instructions and guidelines
    description: {
      type: String,
      required: [true, 'Please provide assignment instructions or questions'],
      trim: true,
      maxlength: [5000, 'Instructions cannot exceed 5000 characters'],
    },

    // Subject / Course reference
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: [true, 'Course reference is required'],
      index: true,
    },

    // Academic Offering context
    department: {
      type: String,
      required: [true, 'Department is required'],
      enum: {
        values: ['CSE', 'ISE', 'AIML', 'ECE', 'ME', 'CIVIL', 'MBA', 'MCA', 'BASIC'],
        message: '{VALUE} is not a valid department',
      },
      uppercase: true,
      index: true,
    },

    semester: {
      type: Number,
      required: [true, 'Semester is required'],
      min: [1, 'Semester must be between 1 and 8'],
      max: [8, 'Semester must be between 1 and 8'],
      index: true,
    },

    section: {
      type: String,
      default: 'ALL',
      enum: ['A', 'B', 'C', 'ALL'],
      uppercase: true,
    },

    academicYear: {
      type: String,
      required: [true, 'Academic year is required'],
      default: '2026-2027',
      trim: true,
    },

    // Faculty member who created this assignment
    faculty: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Faculty reference is required'],
      index: true,
    },

    // Due Date / Submission Deadline
    dueDate: {
      type: Date,
      required: [true, 'Submission due date is required'],
      index: true,
    },

    // Maximum Marks (aligned with VTU Assignment component e.g. 10 or 20 marks)
    maxMarks: {
      type: Number,
      required: [true, 'Maximum marks is required'],
      min: [1, 'Maximum marks must be at least 1'],
      max: [100, 'Maximum marks cannot exceed 100'],
      default: 10,
    },

    // Whether students can submit after the due date (marked as late)
    allowLateSubmission: {
      type: Boolean,
      default: true,
    },

    // Attached reference files / assignment question sheet
    attachments: [assignmentAttachmentSchema],

    // Lifecycle status of the assignment
    status: {
      type: String,
      enum: {
        values: ['draft', 'published', 'closed'],
        message: '{VALUE} is not a valid assignment status',
      },
      default: 'published',
      index: true,
    },

    // Assignment category (e.g. CIE Assignment 1, CIE Assignment 2, Homework, Mini Project)
    category: {
      type: String,
      enum: ['cie_assignment_1', 'cie_assignment_2', 'homework', 'mini_project', 'lab_record', 'other'],
      default: 'cie_assignment_1',
    },
  },
  {
    timestamps: true,
  }
);

// Virtual property to check if assignment is currently overdue
assignmentSchema.virtual('isPastDue').get(function () {
  return new Date() > this.dueDate;
});

// Compound indexes for rapid student dashboard & faculty queries
assignmentSchema.index({ department: 1, semester: 1, section: 1, status: 1 });
assignmentSchema.index({ course: 1, status: 1, dueDate: 1 });

const Assignment = mongoose.model('Assignment', assignmentSchema);

module.exports = Assignment;
