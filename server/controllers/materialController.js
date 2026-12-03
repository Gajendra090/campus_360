const fs = require('fs');
const path = require('path');
const Material = require('../models/Material');
const Course = require('../models/Course');
const Timetable = require('../models/Timetable');
const { UPLOADS_BASE_DIR } = require('../middleware/uploadMiddleware');

/**
 * Helper to verify faculty authorization for a given course
 */
const checkFacultyCourseAuthorization = async (user, courseId) => {
  if (user.role === 'admin') return true;
  const course = await Course.findById(courseId);
  if (!course) return false;

  if (user.role === 'hod') {
    return user.department === course.department;
  }

  if (user.role === 'faculty') {
    const assignedFacultyId = course.faculty?._id || course.faculty;
    if (assignedFacultyId && assignedFacultyId.toString() === user._id.toString()) {
      return true;
    }
    const hasSlot = await Timetable.exists({
      isActive: true,
      department: course.department,
      'slots.course': course._id,
      'slots.faculty': user._id,
    });
    return !!hasSlot;
  }

  return false;
};

// =============================================================================
// 1. POST /api/materials (Create Study Material)
// =============================================================================
exports.createMaterial = async (req, res) => {
  try {
    const {
      title,
      description,
      courseId,
      department,
      semester,
      section = 'ALL',
      academicYear = '2026-2027',
      vtuModule = 1,
      category = 'lecture_notes',
      visibility = 'published',
    } = req.body;

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Please attach a document or notes file to upload.',
      });
    }

    if (!title || !courseId) {
      // Remove uploaded file if validation fails
      if (req.file.path && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      return res.status(400).json({
        success: false,
        message: 'Material title and Course ID are required.',
      });
    }

    const course = await Course.findById(courseId);
    if (!course) {
      if (req.file.path && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      return res.status(404).json({
        success: false,
        message: 'Selected course not found.',
      });
    }

    // Role check: Faculty must be authorized
    const isAuthorized = await checkFacultyCourseAuthorization(req.user, courseId);
    if (!isAuthorized) {
      if (req.file.path && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      return res.status(403).json({
        success: false,
        message: `Access denied: You are not authorized to upload materials for ${course.code}.`,
      });
    }

    const material = new Material({
      title: title.trim(),
      description: description ? description.trim() : '',
      course: course._id,
      department: department ? department.toUpperCase() : course.department,
      semester: semester ? Number(semester) : course.semester,
      section: section.toUpperCase(),
      academicYear,
      uploadedBy: req.user._id,
      vtuModule: Number(vtuModule) || 1,
      category,
      visibility,
      file: {
        fileName: req.file.filename,
        originalName: req.file.originalname,
        fileUrl: `/api/materials/download/${req.file.filename}`,
        fileSize: req.file.size,
        mimeType: req.file.mimetype,
      },
    });

    await material.save();

    const populated = await Material.findById(material._id)
      .populate('course', 'code name')
      .populate('uploadedBy', 'name email');

    res.status(201).json({
      success: true,
      message: 'Study material uploaded successfully.',
      data: populated,
    });
  } catch (error) {
    if (req.file?.path && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    console.error('Error creating study material:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to upload study material.',
      error: error.message,
    });
  }
};

// =============================================================================
// 2. GET /api/materials (List Materials with Filters)
// =============================================================================
exports.getMaterials = async (req, res) => {
  try {
    const { courseId, department, semester, section, vtuModule, category } = req.query;

    const query = {};

    // 1. Role-specific scope
    if (req.user.role === 'student') {
      query.department = req.user.department;
      query.semester = req.user.semester;
      query.section = { $in: [req.user.section, 'ALL'] };
      query.visibility = 'published';
    } else if (req.user.role === 'hod' || req.user.role === 'faculty') {
      query.department = req.user.department;
    }

    // 2. Apply query filters (students cannot escape their semester/section scope)
    if (department && req.user.role === 'admin') query.department = department.toUpperCase();
    if (req.user.role !== 'student') {
      if (semester && semester !== 'ALL') query.semester = Number(semester);
      if (section && section !== 'ALL') query.section = { $in: [section.toUpperCase(), 'ALL'] };
    }
    if (courseId && courseId !== 'ALL') query.course = courseId;
    if (vtuModule !== undefined && vtuModule !== 'ALL') query.vtuModule = Number(vtuModule);
    if (category && category !== 'ALL') query.category = category;

    const materials = await Material.find(query)
      .populate('course', 'code name type credits')
      .populate('uploadedBy', 'name email collegeId')
      .sort({ vtuModule: 1, createdAt: -1 });

    res.status(200).json({
      success: true,
      count: materials.length,
      data: materials,
    });
  } catch (error) {
    console.error('Error listing materials:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve study materials.',
      error: error.message,
    });
  }
};

// =============================================================================
// 3. GET /api/materials/:id (Get Single Material)
// =============================================================================
exports.getMaterialById = async (req, res) => {
  try {
    const material = await Material.findById(req.params.id)
      .populate('course', 'code name type credits')
      .populate('uploadedBy', 'name email');

    if (!material) {
      return res.status(404).json({
        success: false,
        message: 'Study material not found.',
      });
    }

    // Student privacy check
    if (req.user.role === 'student') {
      if (
        material.department !== req.user.department ||
        material.semester !== req.user.semester ||
        material.visibility !== 'published'
      ) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: You are not enrolled in this course material.',
        });
      }
    }

    res.status(200).json({
      success: true,
      data: material,
    });
  } catch (error) {
    console.error('Error fetching material by ID:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve study material.',
      error: error.message,
    });
  }
};

// =============================================================================
// 4. PUT /api/materials/:id (Update Material Metadata / File)
// =============================================================================
exports.updateMaterial = async (req, res) => {
  try {
    const material = await Material.findById(req.params.id);
    if (!material) {
      if (req.file?.path && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      return res.status(404).json({
        success: false,
        message: 'Study material not found.',
      });
    }

    // Role check: Only author, HOD of dept, or Admin can update
    const isOwner = material.uploadedBy.toString() === req.user._id.toString();
    const isHod = req.user.role === 'hod' && req.user.department === material.department;
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isHod && !isAdmin) {
      if (req.file?.path && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      return res.status(403).json({
        success: false,
        message: 'Access denied: You do not have permission to edit this material.',
      });
    }

    const { title, description, vtuModule, category, visibility, section } = req.body;

    if (title) material.title = title.trim();
    if (description !== undefined) material.description = description.trim();
    if (vtuModule !== undefined) material.vtuModule = Number(vtuModule);
    if (category) material.category = category;
    if (visibility) material.visibility = visibility;
    if (section) material.section = section.toUpperCase();

    // If new file attached, replace old file safely
    if (req.file) {
      const oldFilePath = path.join(UPLOADS_BASE_DIR, 'materials', material.file.fileName);
      if (fs.existsSync(oldFilePath)) {
        try {
          fs.unlinkSync(oldFilePath);
        } catch (e) {
          console.warn('Could not remove previous file:', e.message);
        }
      }

      material.file = {
        fileName: req.file.filename,
        originalName: req.file.originalname,
        fileUrl: `/api/materials/download/${req.file.filename}`,
        fileSize: req.file.size,
        mimeType: req.file.mimetype,
      };
    }

    await material.save();

    res.status(200).json({
      success: true,
      message: 'Study material updated successfully.',
      data: material,
    });
  } catch (error) {
    if (req.file?.path && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    console.error('Error updating material:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update study material.',
      error: error.message,
    });
  }
};

// =============================================================================
// 5. DELETE /api/materials/:id (Delete Study Material)
// =============================================================================
exports.deleteMaterial = async (req, res) => {
  try {
    const material = await Material.findById(req.params.id);
    if (!material) {
      return res.status(404).json({
        success: false,
        message: 'Study material not found.',
      });
    }

    const isOwner = material.uploadedBy.toString() === req.user._id.toString();
    const isHod = req.user.role === 'hod' && req.user.department === material.department;
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isHod && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You do not have permission to delete this material.',
      });
    }

    // Safely remove file from disk
    if (material.file?.fileName) {
      const filePath = path.join(UPLOADS_BASE_DIR, 'materials', material.file.fileName);
      if (fs.existsSync(filePath)) {
        try {
          fs.unlinkSync(filePath);
        } catch (e) {
          console.warn('Could not remove file on deletion:', e.message);
        }
      }
    }

    await Material.findByIdAndDelete(material._id);

    res.status(200).json({
      success: true,
      message: 'Study material deleted successfully.',
    });
  } catch (error) {
    console.error('Error deleting material:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete study material.',
      error: error.message,
    });
  }
};

// =============================================================================
// 6. GET /api/materials/download/:idOrFilename (Authorized Secure File Stream)
// =============================================================================
exports.downloadMaterial = async (req, res) => {
  try {
    const target = req.params.idOrFilename;

    // Look up by Mongo ID or fileName
    let material;
    if (target.match(/^[0-9a-fA-F]{24}$/)) {
      material = await Material.findById(target);
    } else {
      material = await Material.findOne({ 'file.fileName': target });
    }

    if (!material) {
      return res.status(404).json({
        success: false,
        message: 'Material or file not found.',
      });
    }

    // Student access verification
    if (req.user.role === 'student') {
      if (
        material.department !== req.user.department ||
        material.semester !== req.user.semester ||
        material.visibility !== 'published'
      ) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: You are not authorized to download this material.',
        });
      }
    }

    const safeFileName = path.basename(material.file.fileName);
    const resolvedPath = path.resolve(UPLOADS_BASE_DIR, 'materials', safeFileName);

    // Path traversal verification
    if (!resolvedPath.startsWith(path.resolve(UPLOADS_BASE_DIR))) {
      return res.status(403).json({
        success: false,
        message: 'Invalid file path traversal attempt.',
      });
    }

    if (!fs.existsSync(resolvedPath)) {
      return res.status(404).json({
        success: false,
        message: 'File does not exist on storage disk.',
      });
    }

    // Increment download analytics
    await Material.findByIdAndUpdate(material._id, { $inc: { downloadCount: 1 } });

    res.download(resolvedPath, material.file.originalName);
  } catch (error) {
    console.error('Error downloading material:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to download file.',
      error: error.message,
    });
  }
};
