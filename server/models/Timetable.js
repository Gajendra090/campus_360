const mongoose = require('mongoose');

// =============================================================================
// Slot Sub-Schema: Represents a single class period during the week
// =============================================================================
const slotSchema = new mongoose.Schema(
  {
    // Day of the week
    day: {
      type: String,
      required: [true, 'Please specify the day of the week'],
      enum: {
        values: [
          'Monday',
          'Tuesday',
          'Wednesday',
          'Thursday',
          'Friday',
          'Saturday',
        ],
        message: '{VALUE} is not a valid academic day',
      },
    },

    // Period sequence number (1 to 7 in standard SDIT schedule)
    period: {
      type: Number,
      required: [true, 'Please provide the period number (1 to 7)'],
      min: [1, 'Period number must be between 1 and 7'],
      max: [7, 'Period number must be between 1 and 7'],
    },

    // Start time in 24-hr or 12-hr format (e.g. "09:00", "11:15", "14:00")
    startTime: {
      type: String,
      required: [true, 'Please provide the slot start time'],
      trim: true,
      match: [
        /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/,
        'Please provide a valid time in HH:MM format (e.g. 09:00, 14:00)',
      ],
    },

    // End time in 24-hr or 12-hr format (e.g. "10:00", "12:15", "15:00")
    endTime: {
      type: String,
      required: [true, 'Please provide the slot end time'],
      trim: true,
      match: [
        /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/,
        'Please provide a valid time in HH:MM format (e.g. 10:00, 15:00)',
      ],
    },

    // Subject / Course reference (e.g. 21CS53 DBMS)
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: [true, 'Please link a course to this period slot'],
    },

    // Faculty reference (teacher taking this specific period)
    faculty: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Please assign a faculty member to this period slot'],
    },

    // Classroom or Laboratory venue (e.g. "LH-204", "LAB-2", "SEMINAR-1")
    classroom: {
      type: String,
      required: [true, 'Please specify a classroom or laboratory'],
      trim: true,
      uppercase: true,
      maxlength: [50, 'Classroom identifier cannot exceed 50 characters'],
    },

    // Flag indicating laboratory / practical session (often spans 2 periods)
    isLab: {
      type: Boolean,
      default: false,
    },
  },
  {
    _id: true, // Keep unique ID for each slot for easy editing and deletion
  }
);

// =============================================================================
// Master Timetable Schema: Class schedule per Department, Semester & Section
// =============================================================================
const timetableSchema = new mongoose.Schema(
  {
    // Academic Department at SDIT Mangalore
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

    // Semester (1 to 8)
    semester: {
      type: Number,
      required: [true, 'Please specify the semester'],
      min: [1, 'Semester must be between 1 and 8'],
      max: [8, 'Semester must be between 1 and 8'],
    },

    // Section (e.g. 'A', 'B', 'C')
    section: {
      type: String,
      required: [true, 'Please specify the section'],
      trim: true,
      uppercase: true,
      default: 'A',
    },

    // Academic Year (e.g. "2026-2027")
    academicYear: {
      type: String,
      required: [true, 'Please specify academic year (e.g. 2026-2027)'],
      trim: true,
      default: '2026-2027',
    },

    // All scheduled class period slots for the week
    slots: [slotSchema],

    // Active status
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// Compound Unique Index: Exactly one master timetable per Department + Semester + Section + Academic Year
timetableSchema.index(
  { department: 1, semester: 1, section: 1, academicYear: 1 },
  { unique: true }
);

// Performance Indexes for fast multi-dimensional conflict detection
timetableSchema.index({ 'slots.faculty': 1, 'slots.day': 1, 'slots.period': 1 });
timetableSchema.index({ 'slots.classroom': 1, 'slots.day': 1, 'slots.period': 1 });

const Timetable = mongoose.model('Timetable', timetableSchema);

module.exports = Timetable;
