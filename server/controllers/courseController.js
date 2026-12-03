const Course = require('../models/Course');
const User = require('../models/User');
const { escapeRegex } = require('../middleware/mongoSanitize');

// =============================================================================
// @desc    Get all courses with search and filtering
// @route   GET /api/courses
// @access  Private (All authenticated users)
// =============================================================================
const getCourses = async (req, res) => {
  try {
    const { department, semester, faculty, type, search } = req.query;

    const query = {};

    // Filter by department
    if (department && department !== 'ALL') {
      query.department = department.toUpperCase();
    }

    // Filter by semester
    if (semester && semester !== 'ALL') {
      query.semester = Number(semester);
    }

    // Filter by assigned faculty
    if (faculty) {
      if (faculty === 'unassigned') {
        query.faculty = null;
      } else {
        query.faculty = faculty;
      }
    }

    // Filter by course type (theory, lab, etc.)
    if (type && type !== 'ALL') {
      query.type = type.toLowerCase();
    }

    // Search by subject name or subject code
    if (search && search.trim() !== '') {
      const searchRegex = new RegExp(escapeRegex(search.trim()), 'i');
      query.$or = [{ name: searchRegex }, { code: searchRegex }];
    }

    // Fetch courses and populate faculty details (name, email, collegeId)
    const courses = await Course.find(query)
      .populate('faculty', 'name email collegeId department')
      .sort({ semester: 1, code: 1 });

    const total = await Course.countDocuments(query);

    return res.status(200).json({
      success: true,
      count: courses.length,
      total,
      data: courses,
    });
  } catch (error) {
    console.error('Get Courses Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error retrieving courses.',
    });
  }
};

// =============================================================================
// @desc    Get single course by ID
// @route   GET /api/courses/:id
// @access  Private
// =============================================================================
const getCourseById = async (req, res) => {
  try {
    const course = await Course.findById(req.params.id).populate(
      'faculty',
      'name email collegeId department'
    );

    if (!course) {
      return res.status(404).json({
        success: false,
        message: 'Course not found.',
      });
    }

    return res.status(200).json({
      success: true,
      data: course,
    });
  } catch (error) {
    console.error('Get Course By ID Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error retrieving course details.',
    });
  }
};

// =============================================================================
// @desc    Create a new course / subject
// @route   POST /api/courses
// @access  Private (Admin & HOD)
// =============================================================================
const createCourse = async (req, res) => {
  try {
    const { name, code, department, semester, credits, type, faculty, description } = req.body;

    // 1. Validate required fields
    if (!name || !code || !department || !semester) {
      return res.status(400).json({
        success: false,
        message: 'Please provide course name, code, department, and semester.',
      });
    }

    // If HOD is creating, restrict department to their own department
    if (req.user.role === 'hod' && department.toUpperCase() !== req.user.department) {
      return res.status(403).json({
        success: false,
        message: `HOD can only create courses for their own department (${req.user.department}).`,
      });
    }

    // 2. Check for duplicate course code
    const existing = await Course.findOne({ code: code.trim().toUpperCase() });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: `A course with code '${code.trim().toUpperCase()}' already exists.`,
      });
    }

    // 3. If faculty is specified, verify that the user exists and has a teacher/HOD role
    let assignedFacultyId = null;
    if (faculty && faculty.trim() !== '') {
      const facultyUser = await User.findById(faculty);
      if (!facultyUser) {
        return res.status(400).json({
          success: false,
          message: 'Selected faculty member was not found.',
        });
      }
      assignedFacultyId = facultyUser._id;
    }

    // 4. Create the course in MongoDB
    const course = await Course.create({
      name: name.trim(),
      code: code.trim().toUpperCase(),
      department: department.toUpperCase(),
      semester: Number(semester),
      credits: Number(credits) || 3,
      type: type || 'theory',
      faculty: assignedFacultyId,
      description: description ? description.trim() : undefined,
    });

    const populatedCourse = await Course.findById(course._id).populate(
      'faculty',
      'name email collegeId department'
    );

    return res.status(201).json({
      success: true,
      message: `Course '${course.code} - ${course.name}' created successfully.`,
      data: populatedCourse,
    });
  } catch (error) {
    console.error('Create Course Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error creating course.',
    });
  }
};

// =============================================================================
// @desc    Update course details or assign faculty
// @route   PUT /api/courses/:id
// @access  Private (Admin & HOD)
// =============================================================================
const updateCourse = async (req, res) => {
  try {
    const course = await Course.findById(req.params.id);

    if (!course) {
      return res.status(404).json({
        success: false,
        message: 'Course not found.',
      });
    }

    // If HOD, verify course belongs to HOD's department and cannot move it to another department
    if (req.user.role === 'hod' && course.department !== req.user.department) {
      return res.status(403).json({
        success: false,
        message: 'You can only modify courses belonging to your own department.',
      });
    }

    const { name, department, semester, credits, type, faculty, description, isActive } = req.body;

    if (
      req.user.role === 'hod' &&
      department !== undefined &&
      String(department).trim().toUpperCase() !== req.user.department
    ) {
      return res.status(403).json({
        success: false,
        message: `HOD cannot move courses to another department (${String(department).trim().toUpperCase()}).`,
      });
    }

    if (name) course.name = name.trim();
    if (department) course.department = department.toUpperCase();
    if (semester !== undefined) course.semester = Number(semester);
    if (credits !== undefined) course.credits = Number(credits);
    if (type) course.type = type;
    if (description !== undefined) course.description = description.trim();
    if (typeof isActive === 'boolean') course.isActive = isActive;

    // Faculty allocation / re-assignment
    if (faculty !== undefined) {
      if (!faculty || faculty === '' || faculty === 'unassigned') {
        course.faculty = null;
      } else {
        const facultyUser = await User.findById(faculty);
        if (!facultyUser) {
          return res.status(400).json({
            success: false,
            message: 'Assigned faculty member not found.',
          });
        }
        course.faculty = facultyUser._id;
      }
    }

    await course.save();

    const updated = await Course.findById(course._id).populate(
      'faculty',
      'name email collegeId department'
    );

    return res.status(200).json({
      success: true,
      message: `Course '${course.code}' updated successfully.`,
      data: updated,
    });
  } catch (error) {
    console.error('Update Course Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error updating course.',
    });
  }
};

// =============================================================================
// @desc    Delete a course
// @route   DELETE /api/courses/:id
// @access  Private (Admin only)
// =============================================================================
const deleteCourse = async (req, res) => {
  try {
    const course = await Course.findById(req.params.id);

    if (!course) {
      return res.status(404).json({
        success: false,
        message: 'Course not found.',
      });
    }

    await Course.findByIdAndDelete(req.params.id);

    return res.status(200).json({
      success: true,
      message: `Course '${course.code} - ${course.name}' deleted successfully.`,
    });
  } catch (error) {
    console.error('Delete Course Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error deleting course.',
    });
  }
};

module.exports = {
  getCourses,
  getCourseById,
  createCourse,
  updateCourse,
  deleteCourse,
};
