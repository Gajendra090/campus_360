const mongoose = require('mongoose');
const crypto = require('crypto');

// =============================================================================
// Event Registration Subdocument Schema
// Shree Devi Institute of Technology (SDIT), Mangalore
// Tracks participant registration, ticket pass, and physical check-in attendance
// =============================================================================
const eventRegistrationSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Student reference is required'],
    },
    registeredAt: {
      type: Date,
      default: Date.now,
    },
    ticketCode: {
      type: String,
      default: function () {
        return `SDIT-EVT-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      },
    },
    status: {
      type: String,
      enum: {
        values: ['registered', 'attended', 'cancelled'],
        message: '{VALUE} is not a valid registration status',
      },
      default: 'registered',
    },
    attendedAt: {
      type: Date,
      default: null,
    },
    teamName: {
      type: String,
      trim: true,
      default: '',
    },
    feedback: {
      rating: {
        type: Number,
        min: 1,
        max: 5,
      },
      comments: {
        type: String,
        trim: true,
        maxlength: 1000,
      },
      submittedAt: {
        type: Date,
      },
    },
  },
  { _id: true }
);

// =============================================================================
// Event Schema: Campus Events, Cultural Fests, Workshops & Hackathons
// =============================================================================
const eventSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Please provide an event title'],
      trim: true,
      maxlength: [150, 'Event title cannot exceed 150 characters'],
    },

    description: {
      type: String,
      required: [true, 'Please provide an event description'],
      trim: true,
      maxlength: [5000, 'Event description cannot exceed 5000 characters'],
    },

    category: {
      type: String,
      enum: {
        values: [
          'technical',
          'cultural',
          'workshop',
          'hackathon',
          'seminar',
          'sports',
          'guest_lecture',
          'other',
        ],
        message: '{VALUE} is not a valid event category',
      },
      default: 'technical',
      index: true,
    },

    eventType: {
      type: String,
      enum: ['individual', 'team'],
      default: 'individual',
    },

    venue: {
      type: String,
      required: [true, 'Please specify an event venue'],
      trim: true,
      maxlength: [150, 'Venue cannot exceed 150 characters'],
    },

    startDate: {
      type: Date,
      required: [true, 'Please provide event start date & time'],
      index: true,
    },

    endDate: {
      type: Date,
      required: [true, 'Please provide event end date & time'],
      validate: {
        validator: function (val) {
          return val >= this.startDate;
        },
        message: 'End date must be greater than or equal to start date',
      },
    },

    registrationDeadline: {
      type: Date,
      required: [true, 'Please provide a registration deadline'],
    },

    maxCapacity: {
      type: Number,
      default: 0, // 0 = unlimited capacity
      min: [0, 'Maximum capacity cannot be negative'],
    },

    // Department Audience Scoping
    targetDepartments: {
      type: [String],
      enum: [
        'CSE',
        'ISE',
        'AIML',
        'ECE',
        'ME',
        'CIVIL',
        'MBA',
        'MCA',
        'BASIC',
        'ALL',
      ],
      default: ['ALL'],
      uppercase: true,
    },

    // Semester Scoping (Empty array = all semesters 1-8)
    targetSemesters: {
      type: [Number],
      validate: {
        validator: function (sems) {
          return sems.every((s) => s >= 1 && s <= 8);
        },
        message: 'Target semesters must be numbers between 1 and 8',
      },
      default: [],
    },

    // Faculty or Staff Organizer
    coordinator: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Event coordinator reference is required'],
      index: true,
    },

    organizingDepartment: {
      type: String,
      enum: [
        'CSE',
        'ISE',
        'AIML',
        'ECE',
        'ME',
        'CIVIL',
        'MBA',
        'MCA',
        'CENTRAL',
        'ALL',
      ],
      default: 'CENTRAL',
      uppercase: true,
    },

    bannerUrl: {
      type: String,
      trim: true,
      default: '',
    },

    status: {
      type: String,
      enum: {
        values: ['draft', 'published', 'ongoing', 'completed', 'cancelled'],
        message: '{VALUE} is not a valid event status',
      },
      default: 'published',
      index: true,
    },

    isFeatured: {
      type: Boolean,
      default: false,
    },

    // Embedded participant roster with check-in status
    registrations: [eventRegistrationSchema],
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Virtual: Number of active registered participants
eventSchema.virtual('registeredCount').get(function () {
  if (!this.registrations) return 0;
  return this.registrations.filter((r) => r.status !== 'cancelled').length;
});

// Virtual: Check if event registration is still open
eventSchema.virtual('isRegistrationOpen').get(function () {
  if (this.status !== 'published') return false;
  if (new Date() > this.registrationDeadline) return false;
  if (this.maxCapacity > 0 && this.registeredCount >= this.maxCapacity) return false;
  return true;
});

// Virtual: Check if event is fully booked
eventSchema.virtual('isFull').get(function () {
  if (this.maxCapacity === 0) return false;
  return this.registeredCount >= this.maxCapacity;
});

// Static method: Check if user is targeted for an event
eventSchema.statics.isUserTargeted = function (event, user) {
  if (!event || !user) return false;
  if (user.role === 'admin') return true;

  // Department match
  const deptMatch =
    event.targetDepartments.includes('ALL') ||
    event.targetDepartments.includes(user.department);
  if (!deptMatch) return false;

  // Semester match for students
  if (user.role === 'student' && event.targetSemesters && event.targetSemesters.length > 0) {
    if (user.semester && !event.targetSemesters.includes(user.semester)) {
      return false;
    }
  }

  return true;
};

// Compound Indexes for queries
eventSchema.index({ status: 1, startDate: 1 });
eventSchema.index({ targetDepartments: 1, status: 1 });
eventSchema.index({ 'registrations.student': 1 });

const Event = mongoose.model('Event', eventSchema);

module.exports = Event;
