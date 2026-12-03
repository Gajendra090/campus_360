const mongoose = require('mongoose');

// =============================================================================
// FeePayment Schema: Student Fee Ledger, Transactions & Receipt Tracking
// =============================================================================
const feePaymentSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    studentName: String,
    collegeId: String,
    department: String,
    semester: Number,

    academicYear: {
      type: String,
      default: '2024-2025',
    },

    receiptNumber: {
      type: String,
      unique: true,
      required: true,
      index: true,
    },

    totalTuitionFee: {
      type: Number,
      required: true,
      min: [0, 'Total fee cannot be negative'],
      default: 0,
    },

    scholarshipOrConcession: {
      type: Number,
      min: [0, 'Scholarship cannot be negative'],
      default: 0,
    },

    scholarshipType: {
      type: String,
      enum: ['None', 'SSP Karnataka', 'SNQ Quota', 'Merit Waiver', 'Sports Concession', 'Management Quota', 'Institutional'],
      default: 'None',
    },

    additionalCharges: {
      type: Number,
      min: [0, 'Additional charges cannot be negative'],
      default: 0,
    },

    additionalChargesReason: {
      type: String,
      trim: true,
      default: '',
    },

    lateFeeCharged: {
      type: Number,
      min: [0, 'Late fee cannot be negative'],
      default: 0,
    },

    netPayable: {
      type: Number,
      required: true,
      min: [0, 'Net payable cannot be negative'],
    },

    amountPaid: {
      type: Number,
      required: true,
      min: [0, 'Amount paid cannot be negative'],
      default: 0,
    },

    balancePending: {
      type: Number,
      required: true,
      min: [0, 'Balance pending cannot be negative'],
      default: 0,
    },

    paymentStatus: {
      type: String,
      enum: ['PAID', 'PARTIALLY PAID', 'UNPAID', 'PARTIAL', 'PENDING', 'OVERDUE'],
      default: 'UNPAID',
      index: true,
    },

    isIndividualAssignment: {
      type: Boolean,
      default: false,
      index: true,
    },

    dueDate: {
      type: Date,
      required: true,
    },

    auditHistory: [
      {
        actionType: {
          type: String,
          enum: ['INDIVIDUAL_ASSIGN', 'BULK_ASSIGN', 'INDIVIDUAL_MODIFY', 'SCHOLARSHIP_UPDATE'],
          required: true,
        },
        previousTotalFee: { type: Number, default: 0 },
        updatedTotalFee: { type: Number, default: 0 },
        previousScholarship: { type: Number, default: 0 },
        updatedScholarship: { type: Number, default: 0 },
        previousAdditionalCharges: { type: Number, default: 0 },
        updatedAdditionalCharges: { type: Number, default: 0 },
        previousNetPayable: { type: Number, default: 0 },
        updatedNetPayable: { type: Number, default: 0 },
        modifiedAt: { type: Date, default: Date.now },
        modifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        modifiedByName: { type: String, default: '' },
        reason: { type: String, trim: true, default: '' },
      },
    ],

    transactions: [
      {
        transactionId: {
          type: String,
          required: true,
        },
        amount: {
          type: Number,
          required: true,
        },
        paymentDate: {
          type: Date,
          default: Date.now,
        },
        paymentMethod: {
          type: String,
          enum: ['ONLINE_GATEWAY', 'UPI', 'NET_BANKING', 'DEMAND_DRAFT', 'CASH'],
          default: 'ONLINE_GATEWAY',
        },
        gatewayReference: String,
        status: {
          type: String,
          enum: ['SUCCESS', 'PENDING', 'FAILED'],
          default: 'SUCCESS',
        },
        recordedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
        notes: String,
      },
    ],
  },
  {
    timestamps: true,
  }
);

feePaymentSchema.index({ student: 1, semester: 1 });
feePaymentSchema.index({ student: 1, academicYear: 1, semester: 1 }, { unique: true });
feePaymentSchema.index({ department: 1, semester: 1, academicYear: 1, paymentStatus: 1 });

module.exports = mongoose.model('FeePayment', feePaymentSchema);
