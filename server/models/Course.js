const mongoose = require('mongoose');

// =============================================================================
// Course Schema: The blueprint for subjects and courses in Campus360 (SDIT)
// =============================================================================
const courseSchema = new mongoose.Schema(
  {
    // Subject Name (e.g. "Database Management Systems" or "Computer Networks")
    name: {
      type: String,
      required: [true, 'Please provide a subject name'],
      trim: true,
      maxlength: [120, 'Subject name cannot exceed 120 characters'],
    },

    // Course / Subject Code (e.g. "21CS53", "21CS52", "21CSL57")
    // Follows VTU Karnataka syllabus nomenclature
    code: {
      type: String,
      required: [true, 'Please provide a course code (e.g. 21CS53)'],
      unique: true,
      trim: true,
      uppercase: true,
    },

    // Department offering the course at SDIT Mangalore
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
        ],
        message: '{VALUE} is not a supported department',
      },
      uppercase: true,
    },

    // Semester (1 to 8 for engineering, 1 to 4 for MBA/MCA)
    semester: {
      type: Number,
      required: [true, 'Please provide the semester'],
      min: [1, 'Semester must be between 1 and 8'],
      max: [8, 'Semester must be between 1 and 8'],
    },

    // Academic credits awarded upon completion (typically 1 to 5 credits)
    credits: {
      type: Number,
      required: [true, 'Please specify credits'],
      min: [1, 'Credits must be at least 1'],
      max: [6, 'Credits cannot exceed 6'],
      default: 3,
    },

    // Subject type: Theory, Laboratory, Project, or Elective
    type: {
      type: String,
      enum: {
        values: ['theory', 'lab', 'project', 'elective'],
        message: '{VALUE} is not a valid course type',
      },
      default: 'theory',
    },

    // Faculty Assignment: Reference to the User model (Faculty or HOD assigned to teach this course)
    // If null/undefined, the course is marked as "Unallocated"
    faculty: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },

    // Syllabus / Course brief description (optional)
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
    },

    // Active status: Allows soft-disabling a subject if the syllabus changes
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    // Automatically creates `createdAt` and `updatedAt` timestamps
    timestamps: true,
  }
);

// Virtual index for faster queries by department and semester
courseSchema.index({ department: 1, semester: 1 });

const Course = mongoose.model('Course', courseSchema);

module.exports = Course;
