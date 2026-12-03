const mongoose = require('mongoose');

// =============================================================================
// Material Schema: Course Notes & Study Resources Repository for Campus360
// Shree Devi Institute of Technology (SDIT), Mangalore
// Supports VTU Syllabus Module tagging (Modules 1 to 5) and resource categorization
// =============================================================================

const materialSchema = new mongoose.Schema(
  {
    // Material title (e.g., "Module 1: Relational Algebra & ER Modeling")
    title: {
      type: String,
      required: [true, 'Please provide a title for the study material'],
      trim: true,
      maxlength: [180, 'Title cannot exceed 180 characters'],
    },

    // Detailed description / syllabus topic coverage
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
      default: '',
    },

    // Associated Subject / Course reference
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

    // Faculty member who uploaded this material
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Uploader faculty reference is required'],
      index: true,
    },

    // VTU Syllabus Module tagging (Modules 1 to 5, or 0 for Full Syllabus / General)
    vtuModule: {
      type: Number,
      default: 1,
      min: 0,
      max: 5,
    },

    // Category of resource
    category: {
      type: String,
      enum: {
        values: [
          'lecture_notes',
          'lab_manual',
          'question_bank',
          'syllabus',
          'model_paper',
          'presentation',
          'other',
        ],
        message: '{VALUE} is not a recognized material category',
      },
      default: 'lecture_notes',
      index: true,
    },

    // Uploaded file metadata
    file: {
      fileName: {
        type: String,
        required: [true, 'File name is required'],
        trim: true,
      },
      originalName: {
        type: String,
        required: [true, 'Original file name is required'],
        trim: true,
      },
      fileUrl: {
        type: String,
        required: [true, 'File URL or path is required'],
        trim: true,
      },
      fileSize: {
        type: Number,
        default: 0, // in bytes
      },
      mimeType: {
        type: String,
        default: 'application/pdf',
      },
    },

    // Visibility status (published to students or draft/hidden)
    visibility: {
      type: String,
      enum: ['published', 'hidden', 'archived'],
      default: 'published',
      index: true,
    },

    // Analytics: Download and view count
    downloadCount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true, // Automatically manages createdAt and updatedAt
  }
);

// Compound indexes for rapid catalog lookup
materialSchema.index({ course: 1, visibility: 1, vtuModule: 1 });
materialSchema.index({ department: 1, semester: 1, visibility: 1 });

const Material = mongoose.model('Material', materialSchema);

module.exports = Material;
