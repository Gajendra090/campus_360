const mongoose = require('mongoose');

// =============================================================================
// ExamSchedule Schema: Official VTU Semester End Examination Timetable
// =============================================================================
const examScheduleSchema = new mongoose.Schema(
  {
    examSession: {
      type: String,
      required: [true, 'Exam session is required (e.g. Dec 2025 / Jan 2026)'],
      trim: true,
    },

    academicYear: {
      type: String,
      required: true,
      default: '2024-2025',
    },

    department: {
      type: String,
      required: true,
      uppercase: true,
    },

    semester: {
      type: Number,
      required: true,
      min: 1,
      max: 8,
    },

    status: {
      type: String,
      enum: ['draft', 'published', 'archived'],
      default: 'published',
      index: true,
    },

    slots: [
      {
        course: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Course',
          required: true,
        },
        examDate: {
          type: Date,
          required: true,
        },
        sessionTime: {
          type: String,
          enum: [
            'Morning (9:30 AM - 12:30 PM)',
            'Afternoon (2:00 PM - 5:00 PM)',
          ],
          default: 'Morning (9:30 AM - 12:30 PM)',
        },
        maxMarks: {
          type: Number,
          default: 100,
        },
        examBlock: {
          type: String,
          default: 'Main Engineering Block - 3rd Floor',
        },
      },
    ],

    publishedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
  }
);

examScheduleSchema.index({ department: 1, semester: 1, examSession: 1 }, { unique: true });
examScheduleSchema.index({ department: 1, semester: 1, status: 1 });

module.exports = mongoose.model('ExamSchedule', examScheduleSchema);
