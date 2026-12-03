const Timetable = require('../models/Timetable');
const Course = require('../models/Course');
const User = require('../models/User');
const { generateConflictFreeTimetable } = require('../utils/autoScheduler');

// Standard SDIT period timing templates
const PERIOD_TIMINGS = {
  1: { startTime: '09:00', endTime: '10:00' },
  2: { startTime: '10:00', endTime: '11:00' },
  3: { startTime: '11:15', endTime: '12:15' },
  4: { startTime: '12:15', endTime: '13:15' },
  5: { startTime: '14:00', endTime: '15:00' },
  6: { startTime: '15:00', endTime: '16:00' },
  7: { startTime: '16:00', endTime: '17:00' },
};

// =============================================================================
// HELPER: Conflict Detection Engine
// Detects Faculty Clashes and Classroom Double-Bookings across the entire college
// =============================================================================
const detectConflicts = async ({
  day,
  period,
  facultyId,
  classroom,
  excludeTimetableId = null,
  excludeSlotId = null,
}) => {
  const conflicts = [];

  // 1. Check Faculty Clash: Is the faculty member already teaching in any class during this (day, period)?
  if (facultyId) {
    const facultyConflictTimetable = await Timetable.findOne({
      ...(excludeTimetableId ? { _id: { $ne: excludeTimetableId } } : {}),
      isActive: true,
      slots: {
        $elemMatch: {
          day,
          period,
          faculty: facultyId,
          ...(excludeSlotId ? { _id: { $ne: excludeSlotId } } : {}),
        },
      },
    })
      .populate('slots.course', 'code name')
      .populate('slots.faculty', 'name');

    if (facultyConflictTimetable) {
      const clashingSlot = facultyConflictTimetable.slots.find(
        (s) =>
          s.day === day &&
          s.period === Number(period) &&
          s.faculty?._id?.toString() === facultyId.toString() &&
          (!excludeSlotId || s._id.toString() !== excludeSlotId.toString())
      );

      const facultyUser = await User.findById(facultyId).select('name');
      const facultyName = facultyUser ? facultyUser.name : 'Faculty member';

      conflicts.push({
        type: 'FACULTY_CLASH',
        message: `${facultyName} is already scheduled to teach in ${facultyConflictTimetable.department} Sem ${facultyConflictTimetable.semester} Sec '${facultyConflictTimetable.section}' (Room: ${clashingSlot?.classroom || 'N/A'}) on ${day} Period ${period}.`,
        details: {
          department: facultyConflictTimetable.department,
          semester: facultyConflictTimetable.semester,
          section: facultyConflictTimetable.section,
          classroom: clashingSlot?.classroom,
          course: clashingSlot?.course?.code,
        },
      });
    }
  }

  // 2. Check Classroom Clash: Is the classroom already booked by another class on this (day, period)?
  if (classroom && classroom.trim() !== '') {
    const cleanRoom = classroom.trim().toUpperCase();

    const roomConflictTimetable = await Timetable.findOne({
      ...(excludeTimetableId ? { _id: { $ne: excludeTimetableId } } : {}),
      isActive: true,
      slots: {
        $elemMatch: {
          day,
          period,
          classroom: cleanRoom,
          ...(excludeSlotId ? { _id: { $ne: excludeSlotId } } : {}),
        },
      },
    }).populate('slots.course', 'code name');

    if (roomConflictTimetable) {
      conflicts.push({
        type: 'CLASSROOM_CLASH',
        message: `Classroom/Lab '${cleanRoom}' is already booked by ${roomConflictTimetable.department} Sem ${roomConflictTimetable.semester} Sec '${roomConflictTimetable.section}' on ${day} Period ${period}.`,
        details: {
          department: roomConflictTimetable.department,
          semester: roomConflictTimetable.semester,
          section: roomConflictTimetable.section,
          classroom: cleanRoom,
        },
      });
    }
  }

  return conflicts;
};

// =============================================================================
// @desc    Get all master timetables
// @route   GET /api/timetables
// @access  Private (All authenticated users)
// =============================================================================
const getTimetables = async (req, res) => {
  try {
    const { department, semester, section, academicYear } = req.query;
    const query = {};

    if (req.user.role === 'hod') {
      query.department = req.user.department;
    } else if (department && department !== 'ALL') {
      query.department = department.toUpperCase();
    }

    if (semester && semester !== 'ALL') query.semester = Number(semester);
    if (section && section !== 'ALL') query.section = section.toUpperCase();
    if (academicYear) query.academicYear = academicYear;

    const timetables = await Timetable.find(query)
      .populate('slots.course', 'code name type credits')
      .populate('slots.faculty', 'name email collegeId department')
      .sort({ department: 1, semester: 1, section: 1 });

    return res.status(200).json({
      success: true,
      count: timetables.length,
      data: timetables,
    });
  } catch (error) {
    console.error('Get Timetables Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error retrieving timetables.',
    });
  }
};

// =============================================================================
// @desc    Get single timetable by Department, Semester and Section
// @route   GET /api/timetables/class
// @access  Private
// =============================================================================
const getTimetableByClass = async (req, res) => {
  try {
    const { department, semester, section, academicYear } = req.query;

    if (!department || !semester) {
      return res.status(400).json({
        success: false,
        message: 'Please provide both department and semester.',
      });
    }

    const query = {
      department: department.toUpperCase(),
      semester: Number(semester),
      section: (section || 'A').toUpperCase(),
      academicYear: academicYear || '2026-2027',
    };

    const timetable = await Timetable.findOne(query)
      .populate('slots.course', 'code name type credits')
      .populate('slots.faculty', 'name email collegeId department');

    if (!timetable) {
      return res.status(200).json({
        success: true,
        data: null,
        message: `No timetable configured yet for ${query.department} Sem ${query.semester} Sec '${query.section}'.`,
      });
    }

    return res.status(200).json({
      success: true,
      data: timetable,
    });
  } catch (error) {
    console.error('Get Class Timetable Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error retrieving class timetable.',
    });
  }
};

// =============================================================================
// @desc    Get single timetable by ID
// @route   GET /api/timetables/:id
// @access  Private
// =============================================================================
const getTimetableById = async (req, res) => {
  try {
    const timetable = await Timetable.findById(req.params.id)
      .populate('slots.course', 'code name type credits')
      .populate('slots.faculty', 'name email collegeId department');

    if (!timetable) {
      return res.status(404).json({
        success: false,
        message: 'Timetable not found.',
      });
    }

    return res.status(200).json({
      success: true,
      data: timetable,
    });
  } catch (error) {
    console.error('Get Timetable By ID Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error retrieving timetable.',
    });
  }
};

// =============================================================================
// @desc    Create a new master timetable for a class
// @route   POST /api/timetables
// @access  Private (Admin & HOD)
// =============================================================================
const createTimetable = async (req, res) => {
  try {
    const { department, semester, section, academicYear, slots } = req.body;

    if (!department || !semester) {
      return res.status(400).json({
        success: false,
        message: 'Please provide department and semester.',
      });
    }

    // HOD restriction check
    if (req.user.role === 'hod' && department.toUpperCase() !== req.user.department) {
      return res.status(403).json({
        success: false,
        message: `HOD can only create timetables for their own department (${req.user.department}).`,
      });
    }

    const sec = (section || 'A').toUpperCase();
    const year = academicYear || '2026-2027';

    // Check if timetable already exists for this class
    const existing = await Timetable.findOne({
      department: department.toUpperCase(),
      semester: Number(semester),
      section: sec,
      academicYear: year,
    });

    if (existing) {
      return res.status(400).json({
        success: false,
        message: `A timetable for ${department.toUpperCase()} Sem ${semester} Sec '${sec}' already exists.`,
      });
    }

    // Validate any initial slots for conflicts
    const validatedSlots = slots || [];
    for (const slot of validatedSlots) {
      const conflicts = await detectConflicts({
        day: slot.day,
        period: slot.period,
        facultyId: slot.faculty,
        classroom: slot.classroom,
      });

      if (conflicts.length > 0) {
        return res.status(400).json({
          success: false,
          message: conflicts[0].message,
          conflicts,
        });
      }
    }

    const timetable = await Timetable.create({
      department: department.toUpperCase(),
      semester: Number(semester),
      section: sec,
      academicYear: year,
      slots: validatedSlots,
    });

    const populated = await Timetable.findById(timetable._id)
      .populate('slots.course', 'code name type credits')
      .populate('slots.faculty', 'name email collegeId department');

    return res.status(201).json({
      success: true,
      message: `Timetable for ${timetable.department} Sem ${timetable.semester} Sec '${timetable.section}' created successfully.`,
      data: populated,
    });
  } catch (error) {
    console.error('Create Timetable Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error creating timetable.',
    });
  }
};

// =============================================================================
// @desc    Add or Update a period slot in a timetable (with strict conflict checking)
// @route   POST /api/timetables/:id/slots
// @access  Private (Admin & HOD)
// =============================================================================
const addOrUpdateSlot = async (req, res) => {
  try {
    const timetable = await Timetable.findById(req.params.id);

    if (!timetable) {
      return res.status(404).json({
        success: false,
        message: 'Timetable not found.',
      });
    }

    if (req.user.role === 'hod' && timetable.department !== req.user.department) {
      return res.status(403).json({
        success: false,
        message: 'You can only modify timetables belonging to your own department.',
      });
    }

    const { day, period, course: courseId, faculty: facultyId, classroom, isLab, slotId } = req.body;

    if (!day || !period || !courseId || !facultyId || !classroom) {
      return res.status(400).json({
        success: false,
        message: 'Please provide day, period, course, faculty, and classroom.',
      });
    }

    const periodNum = Number(period);
    const timings = PERIOD_TIMINGS[periodNum] || { startTime: '09:00', endTime: '10:00' };

    // 1. RUN CONFLICT DETECTION ENGINE
    const conflicts = await detectConflicts({
      day,
      period: periodNum,
      facultyId,
      classroom,
      excludeTimetableId: timetable._id,
      excludeSlotId: slotId || null,
    });

    if (conflicts.length > 0) {
      return res.status(400).json({
        success: false,
        message: conflicts[0].message,
        conflicts,
      });
    }

    // 2. Check if a slot already exists in this same timetable for this (day, period)
    const existingSlotIndex = timetable.slots.findIndex(
      (s) =>
        s.day === day &&
        s.period === periodNum &&
        (!slotId || s._id.toString() !== slotId.toString())
    );

    const slotPayload = {
      day,
      period: periodNum,
      startTime: timings.startTime,
      endTime: timings.endTime,
      course: courseId,
      faculty: facultyId,
      classroom: classroom.trim().toUpperCase(),
      isLab: Boolean(isLab),
    };

    if (slotId) {
      // Editing existing slot by ID
      const targetIndex = timetable.slots.findIndex((s) => s._id.toString() === slotId.toString());
      if (targetIndex !== -1) {
        timetable.slots[targetIndex] = { ...timetable.slots[targetIndex].toObject(), ...slotPayload };
      } else {
        timetable.slots.push(slotPayload);
      }
    } else if (existingSlotIndex !== -1) {
      // Overwrite / replace existing slot in this period
      timetable.slots[existingSlotIndex] = {
        ...timetable.slots[existingSlotIndex].toObject(),
        ...slotPayload,
      };
    } else {
      // Append new slot
      timetable.slots.push(slotPayload);
    }

    await timetable.save();

    const updated = await Timetable.findById(timetable._id)
      .populate('slots.course', 'code name type credits')
      .populate('slots.faculty', 'name email collegeId department');

    return res.status(200).json({
      success: true,
      message: `Period ${periodNum} on ${day} scheduled successfully.`,
      data: updated,
    });
  } catch (error) {
    console.error('Add Slot Error:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error scheduling period slot.',
    });
  }
};

// =============================================================================
// @desc    Delete a specific slot from a timetable
// @route   DELETE /api/timetables/:id/slots/:slotId
// @access  Private (Admin & HOD)
// =============================================================================
const deleteSlot = async (req, res) => {
  try {
    const timetable = await Timetable.findById(req.params.id);

    if (!timetable) {
      return res.status(404).json({
        success: false,
        message: 'Timetable not found.',
      });
    }

    if (req.user.role === 'hod' && timetable.department !== req.user.department) {
      return res.status(403).json({
        success: false,
        message: 'You can only modify timetables in your department.',
      });
    }

    timetable.slots = timetable.slots.filter(
      (s) => s._id.toString() !== req.params.slotId.toString()
    );

    await timetable.save();

    return res.status(200).json({
      success: true,
      message: 'Period slot removed successfully.',
    });
  } catch (error) {
    console.error('Delete Slot Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error removing period slot.',
    });
  }
};

// =============================================================================
// @desc    Delete an entire timetable
// @route   DELETE /api/timetables/:id
// @access  Private (Admin only)
// =============================================================================
const deleteTimetable = async (req, res) => {
  try {
    const timetable = await Timetable.findById(req.params.id);

    if (!timetable) {
      return res.status(404).json({
        success: false,
        message: 'Timetable not found.',
      });
    }

    await Timetable.findByIdAndDelete(req.params.id);

    return res.status(200).json({
      success: true,
      message: `Timetable for ${timetable.department} Sem ${timetable.semester} Sec '${timetable.section}' deleted successfully.`,
    });
  } catch (error) {
    console.error('Delete Timetable Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error deleting timetable.',
    });
  }
};

// =============================================================================
// @desc    Independent Real-time Conflict Check API (Used by frontend UI modals)
// @route   POST /api/timetables/check-conflict
// @access  Private
// =============================================================================
const checkConflictAPI = async (req, res) => {
  try {
    const { day, period, faculty, classroom, timetableId, slotId } = req.body;

    const conflicts = await detectConflicts({
      day,
      period: Number(period),
      facultyId: faculty,
      classroom,
      excludeTimetableId: timetableId || null,
      excludeSlotId: slotId || null,
    });

    return res.status(200).json({
      success: true,
      hasConflict: conflicts.length > 0,
      conflicts,
    });
  } catch (error) {
    console.error('Conflict Check Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error checking conflicts.',
    });
  }
};

// =============================================================================
// @desc    Get weekly teaching schedule for a specific faculty member
// @route   GET /api/timetables/faculty/:facultyId
// @access  Private (Faculty, HOD, Admin)
// =============================================================================
const getFacultySchedule = async (req, res) => {
  try {
    const facultyId = req.params.facultyId || req.user._id;

    // Search across all timetables for slots assigned to this teacher
    const timetables = await Timetable.find({
      isActive: true,
      'slots.faculty': facultyId,
    })
      .populate('slots.course', 'code name type credits')
      .populate('slots.faculty', 'name email department');

    // Extract only slots belonging to this faculty
    const facultySchedule = [];

    timetables.forEach((tt) => {
      tt.slots.forEach((slot) => {
        if (slot.faculty?._id?.toString() === facultyId.toString()) {
          facultySchedule.push({
            slotId: slot._id,
            day: slot.day,
            period: slot.period,
            startTime: slot.startTime,
            endTime: slot.endTime,
            classroom: slot.classroom,
            isLab: slot.isLab,
            course: slot.course,
            classInfo: {
              department: tt.department,
              semester: tt.semester,
              section: tt.section,
              academicYear: tt.academicYear,
            },
          });
        }
      });
    });

    // Sort by Day sequence and period
    const dayOrder = { Monday: 1, Tuesday: 2, Wednesday: 3, Thursday: 4, Friday: 5, Saturday: 6 };
    facultySchedule.sort((a, b) => {
      if (dayOrder[a.day] !== dayOrder[b.day]) {
        return dayOrder[a.day] - dayOrder[b.day];
      }
      return a.period - b.period;
    });

    return res.status(200).json({
      success: true,
      count: facultySchedule.length,
      data: facultySchedule,
    });
  } catch (error) {
    console.error('Get Faculty Schedule Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error retrieving faculty schedule.',
    });
  }
};

// =============================================================================
// @desc    Get timetable for the currently logged-in student
// @route   GET /api/timetables/my-schedule
// @access  Private (Student)
// =============================================================================
const getStudentSchedule = async (req, res) => {
  try {
    const student = req.user;

    if (!student.department || !student.semester) {
      return res.status(400).json({
        success: false,
        message: 'Your student profile does not have a registered department or semester.',
      });
    }

    const timetable = await Timetable.findOne({
      department: student.department,
      semester: student.semester,
      section: student.section || 'A',
      isActive: true,
    })
      .populate('slots.course', 'code name type credits')
      .populate('slots.faculty', 'name email collegeId department');

    if (!timetable) {
      return res.status(404).json({
        success: false,
        message: `No active timetable found for ${student.department} Semester ${student.semester} Section '${student.section || 'A'}'.`,
      });
    }

    return res.status(200).json({
      success: true,
      data: timetable,
    });
  } catch (error) {
    console.error('Get Student Schedule Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error retrieving student schedule.',
    });
  }
};

// =============================================================================
// @desc    Smart Auto-Generate conflict-free weekly timetable
// @route   POST /api/timetables/auto-generate
// @access  Private (Admin & HOD)
// =============================================================================
const autoGenerateTimetable = async (req, res) => {
  try {
    const { department, semester, section, academicYear, lectureHalls, labVenues, overwrite } = req.body;

    if (!department || !semester) {
      return res.status(400).json({
        success: false,
        message: 'Please provide both department and semester.',
      });
    }

    if (req.user.role === 'hod' && department.toUpperCase() !== req.user.department) {
      return res.status(403).json({
        success: false,
        message: `HOD can only auto-schedule for their own department (${req.user.department}).`,
      });
    }

    const result = await generateConflictFreeTimetable({
      department,
      semester,
      section: section || 'A',
      academicYear: academicYear || '2026-2027',
      lectureHalls,
      labVenues,
      overwrite: Boolean(overwrite),
      detectConflictsFn: detectConflicts,
    });

    return res.status(200).json({
      success: true,
      message: `Conflict-free timetable automatically generated for ${department.toUpperCase()} Sem ${semester} Sec '${section || 'A'}'.`,
      data: result.timetable,
      metrics: {
        totalSlotsScheduled: result.totalSlotsScheduled,
        theoryHours: result.theoryHours,
        labHours: result.labHours,
        verifiedConflictFree: result.verifiedConflictFree,
      },
    });
  } catch (error) {
    console.error('Auto Schedule Error:', error);
    return res.status(400).json({
      success: false,
      message: error.message || 'Error generating timetable.',
    });
  }
};

module.exports = {
  getTimetables,
  getTimetableByClass,
  getTimetableById,
  createTimetable,
  addOrUpdateSlot,
  deleteSlot,
  deleteTimetable,
  checkConflictAPI,
  getFacultySchedule,
  getStudentSchedule,
  autoGenerateTimetable,
};
