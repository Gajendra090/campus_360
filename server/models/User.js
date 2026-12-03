const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const STANDARD_EMAIL_REGEX = /^[a-zA-Z0-9_%+-]+(?:\.[a-zA-Z0-9_%+-]+)*@(?:[a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}$/;

// =============================================================================
// User Schema: The blueprint for all users in Campus360 (SDIT Mangalore)
// =============================================================================
const userSchema = new mongoose.Schema(
  {
    // Full Name of the User (e.g., "Dr. Suresh Kumar" or "Ananya Rao")
    name: {
      type: String,
      required: [true, 'Please provide a name'],
      trim: true,
      maxlength: [100, 'Name cannot exceed 100 characters'],
    },

    // Institutional / Personal Email - must be unique
    email: {
      type: String,
      required: [true, 'Please provide an email address'],
      unique: true,
      trim: true,
      lowercase: true,
      match: [
        STANDARD_EMAIL_REGEX,
        'Please provide a valid email address',
      ],
    },

    // College ID: USN for students (e.g. 4SD22CS001), Employee ID for faculty/HOD
    collegeId: {
      type: String,
      trim: true,
      uppercase: true,
    },

    // Password - stored as a secure bcrypt hash (never plain text)
    password: {
      type: String,
      required: [true, 'Please provide a password'],
      minlength: [6, 'Password must be at least 6 characters long'],
      select: false, // Prevents password from being returned in standard queries by default
    },

    // Role: Determines what permissions the user has across Campus360
    role: {
      type: String,
      enum: {
        values: ['student', 'faculty', 'hod', 'admin'],
        message: '{VALUE} is not a valid role. Allowed roles: student, faculty, hod, admin',
      },
      default: 'student',
    },

    // Department at SDIT Mangalore
    department: {
      type: String,
      required: [true, 'Please specify a department'],
      enum: {
        values: [
          'CSE',    // Computer Science & Engineering
          'ISE',    // Information Science & Engineering
          'AIML',   // AI & Machine Learning
          'ECE',    // Electronics & Communication Engineering
          'ME',     // Mechanical Engineering
          'CIVIL',  // Civil Engineering
          'MBA',    // Master of Business Administration
          'MCA',    // Master of Computer Applications
          'BASIC',  // Basic Sciences (Physics, Chemistry, Maths)
          'ADMIN',  // Administrative staff
        ],
        message: '{VALUE} is not a supported department',
      },
      uppercase: true,
    },

    // Academic Details for Students
    semester: {
      type: Number,
      min: [1, 'Semester must be between 1 and 8'],
      max: [8, 'Semester must be between 1 and 8'],
      required: function () {
        return this.role === 'student'; // Only required if the user is a student
      },
    },

    section: {
      type: String,
      trim: true,
      uppercase: true,
      default: 'A',
    },

    // Extended Student & Faculty Personal Information
    phone: {
      type: String,
      trim: true,
      default: '',
    },

    dateOfBirth: {
      type: Date,
      default: null,
    },

    gender: {
      type: String,
      enum: ['male', 'female', 'other', 'unspecified'],
      default: 'unspecified',
    },

    bloodGroup: {
      type: String,
      trim: true,
      default: '',
    },

    address: {
      street: { type: String, trim: true, default: '' },
      city: { type: String, trim: true, default: 'Mangalore' },
      state: { type: String, trim: true, default: 'Karnataka' },
      pincode: { type: String, trim: true, default: '' },
    },

    parentDetails: {
      fatherName: { type: String, trim: true, default: '' },
      motherName: { type: String, trim: true, default: '' },
      guardianPhone: { type: String, trim: true, default: '' },
      guardianEmail: { type: String, trim: true, default: '' },
    },

    admissionYear: {
      type: Number,
      default: () => new Date().getFullYear(),
    },

    academicStatus: {
      type: String,
      enum: ['regular', 'lateral_entry', 'alumni'],
      default: 'regular',
    },

    // Account status: Allows admin/HOD to disable an account if needed
    isActive: {
      type: Boolean,
      default: true,
    },

    // Single-use password reset token (stored as SHA-256 hash) & 15-min expiry
    resetPasswordToken: {
      type: String,
      select: false,
      default: null,
    },

    resetPasswordExpires: {
      type: Date,
      select: false,
      default: null,
    },

    lastPasswordResetRequestedAt: {
      type: Date,
      select: false,
      default: null,
    },

    // Token revocation counter: incremented on password reset or password change
    tokenVersion: {
      type: Number,
      default: 0,
    },
  },
  {
    // Automatically creates `createdAt` and `updatedAt` timestamps
    timestamps: true,
  }
);

// =============================================================================
// PRE-SAVE HOOK: Automatically hash password before saving to the database
// =============================================================================
// This runs whenever a user is created or when their password is updated.
userSchema.pre('save', async function () {
  // If the password was not modified, don't re-hash it
  if (!this.isModified('password')) {
    return;
  }

  // Generate a 'salt' (random data added to the password to make it impossible to reverse)
  const salt = await bcrypt.genSalt(10);

  // Hash the password with the salt
  this.password = await bcrypt.hash(this.password, salt);
});

// =============================================================================
// HELPER METHOD: Compare entered password with hashed password in database
// =============================================================================
// Called during login: user.matchPassword("enteredPlainPassword")
userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

userSchema.index(
  { collegeId: 1 },
  {
    unique: true,
    partialFilterExpression: { collegeId: { $type: 'string', $gt: '' } },
  }
);
userSchema.index({ role: 1, department: 1, semester: 1, section: 1, isActive: 1 });

userSchema.statics.EMAIL_REGEX = STANDARD_EMAIL_REGEX;

const User = mongoose.model('User', userSchema);

module.exports = User;
