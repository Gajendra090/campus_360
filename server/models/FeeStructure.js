const mongoose = require('mongoose');

// =============================================================================
// FeeStructure Schema: Official Department & Semester-Wise Fee Matrix
// =============================================================================
const feeStructureSchema = new mongoose.Schema(
  {
    department: {
      type: String,
      required: true,
      uppercase: true,
      default: 'ALL',
      index: true,
    },

    semester: {
      type: Number,
      required: true,
      min: 1,
      max: 8,
      index: true,
    },

    academicYear: {
      type: String,
      required: true,
      default: '2024-2025',
    },

    tuitionFee: {
      type: Number,
      required: true,
      default: 65000,
    },

    developmentFee: {
      type: Number,
      default: 12000,
    },

    universityFee: {
      type: Number,
      default: 8000, // VTU registration, syllabus, sports
    },

    labAndLibraryFee: {
      type: Number,
      default: 5000,
    },

    examinationFee: {
      type: Number,
      default: 2500,
    },

    totalAmount: {
      type: Number,
      required: true,
      default: 92500,
    },

    dueDate: {
      type: Date,
      required: true,
      default: () => {
        const d = new Date();
        d.setDate(d.getDate() + 30); // 30 days deadline
        return d;
      },
    },

    lateFeePerDay: {
      type: Number,
      default: 50, // ₹50/day post deadline
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
  }
);

feeStructureSchema.index({ department: 1, semester: 1, academicYear: 1 }, { unique: true });

module.exports = mongoose.model('FeeStructure', feeStructureSchema);
