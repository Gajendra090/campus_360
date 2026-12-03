const mongoose = require('mongoose');
const User = require('../models/User');
const { isDemoAccountEmail } = require('../config/demoAccounts');
const { escapeRegex } = require('../middleware/mongoSanitize');

// =============================================================================
// @desc    Get all users with search and filtering
// @route   GET /api/users
// @access  Private (Admin: all users, HOD: department users)
// =============================================================================
const getUsers = async (req, res) => {
  try {
    const { search, role, department, semester } = req.query;

    // Build flexible query filter
    const query = {};

    // If logged in as HOD, restrict to their department only
    if (req.user.role === 'hod') {
      query.department = req.user.department;
    } else if (department && department !== 'ALL') {
      // If admin specified a department filter
      query.department = department.toUpperCase();
    }

    // Role filter
    if (role && role !== 'ALL') {
      query.role = role.toLowerCase();
    }

    // Semester filter (for students)
    if (semester && semester !== 'ALL') {
      query.semester = Number(semester);
    }

    // Text search by name, email, or collegeId (USN / Employee ID)
    if (search && search.trim() !== '') {
      const searchRegex = new RegExp(escapeRegex(search.trim()), 'i');
      query.$or = [
        { name: searchRegex },
        { email: searchRegex },
        { collegeId: searchRegex },
      ];
    }

    const total = await User.countDocuments(query);
    const pageNum = req.query.page ? Math.max(1, parseInt(req.query.page, 10) || 1) : null;
    const limitNum = req.query.limit
      ? Math.min(500, Math.max(1, parseInt(req.query.limit, 10) || 25))
      : null;

    // Fetch users sorted by newest first (excluding password)
    let userQuery = User.find(query).sort({ createdAt: -1 });
    if (pageNum && limitNum) {
      userQuery = userQuery.skip((pageNum - 1) * limitNum).limit(limitNum);
    }
    const users = await userQuery;

    return res.status(200).json({
      success: true,
      count: users.length,
      total,
      ...(pageNum && limitNum
        ? {
            page: pageNum,
            limit: limitNum,
            totalPages: Math.max(1, Math.ceil(total / limitNum)),
          }
        : {}),
      data: users,
    });
  } catch (error) {
    console.error('Get Users Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error retrieving users.',
    });
  }
};

// =============================================================================
// @desc    Get single user by ID
// @route   GET /api/users/:id
// @access  Private (Admin & HOD)
// =============================================================================
const getUserById = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    // HOD can only view users within their own department
    if (req.user.role === 'hod' && user.department !== req.user.department) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: User belongs to another department.',
      });
    }

    return res.status(200).json({
      success: true,
      data: user,
    });
  } catch (error) {
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: `Invalid identifier format: ${req.params.id}`,
      });
    }
    return next(error);
  }
};

// =============================================================================
// @desc    Create a new user (Student, Faculty, HOD, or Admin)
// @route   POST /api/users
// @access  Private (Admin only)
// =============================================================================
const createUser = async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      role,
      department,
      collegeId,
      semester,
      section,
    } = req.body;

    // 1. Validation
    if (!name || !email || !department) {
      return res.status(400).json({
        success: false,
        message: 'Please provide name, email, and department.',
      });
    }

    if (
      typeof role === 'string' &&
      ['accountant', 'placement_officer'].includes(role.toLowerCase().trim())
    ) {
      return res.status(400).json({
        success: false,
        message: 'This role creation is disabled.',
      });
    }

    if (isDemoAccountEmail(email)) {
      return res.status(400).json({
        success: false,
        message: 'Demo/test account emails cannot be created.',
      });
    }

    // 2. Check for duplicate email
    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'A user with this email address already exists.',
      });
    }

    // 3. Require explicit password (never fall back to a hardcoded default password)
    if (!password || typeof password !== 'string' || password.trim().length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Please provide an initial password of at least 6 characters.',
      });
    }
    const userPassword = password.trim();

    // 4. Create user (password gets hashed automatically by pre-save hook in User model)
    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password: userPassword,
      role: role || 'student',
      department: department.toUpperCase(),
      collegeId: collegeId ? collegeId.trim().toUpperCase() : undefined,
      semester: role === 'student' ? Number(semester) || 1 : undefined,
      section: role === 'student' ? (section || 'A').toUpperCase() : undefined,
    });

    // 5. Exclude password from response
    const createdUser = user.toObject();
    delete createdUser.password;

    return res.status(201).json({
      success: true,
      message: `${user.role.toUpperCase()} account created successfully.`,
      data: createdUser,
    });
  } catch (error) {
    console.error('Create User Error:', error);
    if (error?.name === 'ValidationError') {
      const messages = Object.values(error.errors || {}).map((e) => e.message);
      return res.status(400).json({
        success: false,
        message: messages.length > 0 ? messages.join(', ') : 'Validation failed.',
      });
    }
    if (error?.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'A user with this email or college ID already exists.',
      });
    }
    return res.status(500).json({
      success: false,
      message: 'Server error creating user.',
    });
  }
};

// =============================================================================
// @desc    Update user details
// @route   PUT /api/users/:id
// @access  Private (Admin only)
// =============================================================================
const updateUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    const {
      name,
      role,
      department,
      collegeId,
      semester,
      section,
      isActive,
      password,
    } = req.body;

    // Apply updates if fields are provided
    if (role && ['accountant', 'placement_officer'].includes(role.toLowerCase().trim())) {
      return res.status(400).json({
        success: false,
        message: 'This role is disabled.',
      });
    }
    if (name) user.name = name.trim();
    if (role) user.role = role.toLowerCase();
    if (department) user.department = department.toUpperCase();
    if (collegeId !== undefined) user.collegeId = collegeId ? collegeId.trim().toUpperCase() : '';
    if (semester !== undefined) user.semester = Number(semester);
    if (section !== undefined) user.section = section.toUpperCase();
    if (typeof isActive === 'boolean') user.isActive = isActive;

    // If admin sets a new password, assign it (pre-save hook will hash it) and revoke old sessions
    if (password && password.trim().length >= 6) {
      user.password = password.trim();
      user.tokenVersion = (user.tokenVersion || 0) + 1;
    }

    await user.save();

    const updatedUser = user.toObject();
    delete updatedUser.password;

    return res.status(200).json({
      success: true,
      message: 'User details updated successfully.',
      data: updatedUser,
    });
  } catch (error) {
    console.error('Update User Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error updating user.',
    });
  }
};

// =============================================================================
// @desc    Toggle user active/inactive status
// @route   PATCH /api/users/:id/toggle-status
// @access  Private (Admin only)
// =============================================================================
const toggleUserStatus = async (req, res) => {
  try {
    // Prevent an admin from disabling their own account
    if (req.user._id.toString() === req.params.id) {
      return res.status(400).json({
        success: false,
        message: 'You cannot deactivate your own administrative account.',
      });
    }

    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    user.isActive = !user.isActive;
    if (!user.isActive) {
      user.tokenVersion = (user.tokenVersion || 0) + 1;
    }
    await user.save();

    return res.status(200).json({
      success: true,
      message: `User account has been ${user.isActive ? 'activated' : 'deactivated'}.`,
      data: {
        _id: user._id,
        isActive: user.isActive,
      },
    });
  } catch (error) {
    console.error('Toggle Status Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error toggling user status.',
    });
  }
};

// =============================================================================
// @desc    Delete user account
// @route   DELETE /api/users/:id
// @access  Private (Admin only)
// =============================================================================
const deleteUser = async (req, res) => {
  try {
    // Prevent an admin from deleting their own account
    if (req.user._id.toString() === req.params.id) {
      return res.status(400).json({
        success: false,
        message: 'You cannot delete your own administrative account.',
      });
    }

    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    await User.findByIdAndDelete(req.params.id);

    return res.status(200).json({
      success: true,
      message: `User account '${user.name}' has been permanently deleted.`,
    });
  } catch (error) {
    console.error('Delete User Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error deleting user.',
    });
  }
};

// =============================================================================
// @desc    Get Consolidated 360° Student Profile
// @route   GET /api/users/student-360-profile/:id?
// @access  Private (Student: own profile, Faculty/HOD/Admin: specified student)
// =============================================================================
const getStudent360Profile = async (req, res) => {
  try {
    let targetStudentId = req.user._id;
    const requestedStudentId = req.params.id || req.query.studentId;

    if (req.user.role === 'student') {
      if (requestedStudentId && String(requestedStudentId).trim() !== String(req.user._id)) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: Students can only view their own 360° profile.',
        });
      }
    } else if (requestedStudentId) {
      targetStudentId = String(requestedStudentId).trim();
    }

    if (!mongoose.Types.ObjectId.isValid(targetStudentId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid student identifier format.',
      });
    }

    const student = await User.findById(targetStudentId).select('-password');
    if (!student || student.role !== 'student') {
      return res.status(404).json({
        success: false,
        message: 'Student profile not found.',
      });
    }

    // Strict Department & Faculty Course Authorization
    if (req.user.role === 'hod' && student.department !== req.user.department) {
      return res.status(403).json({
        success: false,
        message: `Access denied: HOD can only inspect students within ${req.user.department}.`,
      });
    }

    // Lazy load models to avoid circular dependencies
    const Attendance = require('../models/Attendance');
    const InternalAssessment = require('../models/InternalAssessment');
    const Course = require('../models/Course');
    const Timetable = require('../models/Timetable');

    if (req.user.role === 'faculty') {
      const sameDept = student.department === req.user.department;
      const [teachesCourse, teachesSlot] = await Promise.all([
        Course.exists({
          faculty: req.user._id,
          department: student.department,
          semester: student.semester,
          isActive: true,
        }),
        Timetable.exists({
          department: student.department,
          semester: student.semester,
          'slots.faculty': req.user._id,
        }),
      ]);
      if (!sameDept || (!teachesCourse && !teachesSlot)) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: Faculty can only view Student 360 profiles for assigned classes within their department.',
        });
      }
    }

    let Backlog = null;
    let FeePayment = null;
    try {
      Backlog = require('../models/Backlog');
    } catch (e) {}
    try {
      FeePayment = require('../models/FeePayment');
    } catch (e) {}

    // 1. Fetch Attendance Aggregates
    const courses = await Course.find({
      department: student.department,
      semester: student.semester,
      isActive: true,
    }).select('code name credits type');

    const attendanceRecords = await Attendance.find({ student: targetStudentId });
    let totalClasses = attendanceRecords.length;
    let attendedClasses = attendanceRecords.filter((r) =>
      ['Present', 'Late', 'On Duty'].includes(r.status)
    ).length;
    let attendancePercentage =
      totalClasses > 0 ? Number(((attendedClasses / totalClasses) * 100).toFixed(1)) : 0;

    // 2. Fetch Internal Assessment (CIE) Aggregates
    const cieRecords = await InternalAssessment.find({
      'entries.student': targetStudentId,
      status: 'published',
    }).populate('course', 'code name credits type');

    const academicCieSummary = cieRecords.map((sheet) => {
      const entry = (sheet.entries || []).find(
        (s) => s.student && s.student.toString() === targetStudentId.toString()
      );
      return {
        courseCode: sheet.course?.code,
        courseName: sheet.course?.name,
        totalCieMarks: entry ? entry.totalCieMarks : 0,
        isEligible: entry ? entry.isPassing : true,
      };
    });

    // 3. Fetch Academic Backlog Summary
    let backlogData = { activeBacklogs: 0, totalBacklogsHistory: 0 };
    if (Backlog) {
      const [activeBacklogs, totalBacklogsHistory] = await Promise.all([
        Backlog.countDocuments({ student: targetStudentId, status: 'active' }),
        Backlog.countDocuments({ student: targetStudentId }),
      ]);
      backlogData = { activeBacklogs, totalBacklogsHistory };
    }

    // 4. Fetch Fee Summary (Admin & Student own profile only; hidden from Faculty/HOD)
    let feeData = null;
    if (FeePayment && (req.user.role === 'admin' || req.user.role === 'student')) {
      const fRecord = await FeePayment.findOne({ student: targetStudentId });
      if (fRecord) {
        feeData = {
          netPayable: fRecord.netPayable,
          amountPaid: fRecord.amountPaid,
          balancePending: fRecord.balancePending,
          paymentStatus: fRecord.paymentStatus,
          scholarshipType: fRecord.scholarshipType,
          receiptNumber: fRecord.receiptNumber,
          dueDate: fRecord.dueDate,
        };
      }
    }

    return res.status(200).json({
      success: true,
      data: {
        personal: {
          _id: student._id,
          name: student.name,
          email: student.email,
          collegeId: student.collegeId,
          role: student.role,
          department: student.department,
          semester: student.semester,
          section: student.section,
          phone: student.phone || '',
          dateOfBirth: student.dateOfBirth,
          gender: student.gender || 'unspecified',
          bloodGroup: student.bloodGroup || '',
          address: student.address || {},
          parentDetails: student.parentDetails || {},
          admissionYear: student.admissionYear,
          academicStatus: student.academicStatus || 'regular',
          isActive: student.isActive,
          createdAt: student.createdAt,
        },
        academicMetrics: {
          totalCourses: courses.length,
          attendancePercentage,
          totalClassesConducted: totalClasses,
          totalClassesAttended: attendedClasses,
          isAttendanceEligible: attendancePercentage >= 75,
          cieAssessmentsCount: cieRecords.length,
          cieSubjectScores: academicCieSummary,
        },
        backlogMetrics: backlogData,
        feeMetrics: feeData,
      },
    });
  } catch (error) {
    console.error('Get Student 360 Profile Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error retrieving student 360 profile.',
      error: error.message,
    });
  }
};

// =============================================================================
// @desc    Update Student Personal Profile Details
// @route   PUT /api/users/student-360-profile
// @access  Private (Student can update own profile, Admin can update any)
// =============================================================================
const updateStudent360Profile = async (req, res) => {
  try {
    const studentId = req.user._id;
    const { phone, dateOfBirth, gender, bloodGroup, address, parentDetails } = req.body;

    const student = await User.findById(studentId);
    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'Student account not found.',
      });
    }

    if (phone !== undefined) student.phone = phone;
    if (dateOfBirth !== undefined) student.dateOfBirth = dateOfBirth;
    if (gender !== undefined) student.gender = gender;
    if (bloodGroup !== undefined) student.bloodGroup = bloodGroup;
    if (address !== undefined) {
      student.address = {
        street: address.street || student.address?.street || '',
        city: address.city || student.address?.city || '',
        state: address.state || student.address?.state || '',
        pincode: address.pincode || student.address?.pincode || '',
      };
    }
    if (parentDetails !== undefined) {
      student.parentDetails = {
        fatherName: parentDetails.fatherName || student.parentDetails?.fatherName || '',
        motherName: parentDetails.motherName || student.parentDetails?.motherName || '',
        guardianPhone: parentDetails.guardianPhone || student.parentDetails?.guardianPhone || '',
        guardianEmail: parentDetails.guardianEmail || student.parentDetails?.guardianEmail || '',
      };
    }

    await student.save();

    return res.status(200).json({
      success: true,
      message: 'Student personal profile updated successfully.',
      data: student,
    });
  } catch (error) {
    console.error('Update Student Profile Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error updating student profile.',
      error: error.message,
    });
  }
};

module.exports = {
  getUsers,
  getUserById,
  createUser,
  updateUser,
  toggleUserStatus,
  deleteUser,
  getStudent360Profile,
  updateStudent360Profile,
};
