const Timetable = require('../models/Timetable');
const Course = require('../models/Course');
const User = require('../models/User');

const PERIOD_TIMINGS = {
  1: { startTime: '09:00', endTime: '10:00' },
  2: { startTime: '10:00', endTime: '11:00' },
  3: { startTime: '11:15', endTime: '12:15' },
  4: { startTime: '12:15', endTime: '13:15' },
  5: { startTime: '14:00', endTime: '15:00' },
  6: { startTime: '15:00', endTime: '16:00' },
  7: { startTime: '16:00', endTime: '17:00' },
};

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/**
 * Smart Auto-Scheduling Engine for SDIT Campus360
 * Generates conflict-free weekly timetables adhering to VTU guidelines.
 */
async function generateConflictFreeTimetable({
  department,
  semester,
  section = 'A',
  academicYear = '2026-2027',
  lectureHalls = ['LH-204', 'LH-205', 'LH-206'],
  labVenues = ['LAB-2', 'LAB-1'],
  overwrite = false,
  detectConflictsFn,
}) {
  const dept = department.toUpperCase();
  const sem = Number(semester);
  const sec = section.toUpperCase();

  // 1. Check if a timetable already exists
  const existingTimetable = await Timetable.findOne({
    department: dept,
    semester: sem,
    section: sec,
    academicYear,
  });

  if (existingTimetable && !overwrite) {
    throw new Error(
      `A timetable for ${dept} Sem ${sem} Sec '${sec}' already exists. Enable overwrite to regenerate.`
    );
  }

  // 2. Fetch all active curriculum courses for this department and semester
  const courses = await Course.find({ department: dept, semester: sem, isActive: true });

  if (!courses || courses.length === 0) {
    throw new Error(
      `No active courses found for ${dept} Semester ${sem}. Please add courses in Module 3 first.`
    );
  }

  // 3. Ensure all courses have a faculty assigned, or fall back to department faculty
  const deptFaculty = await User.find({
    department: dept,
    role: { $in: ['faculty', 'hod'] },
    isActive: true,
  });

  if (deptFaculty.length === 0) {
    throw new Error(
      `No active faculty found in department ${dept}. Please add faculty in Module 2.`
    );
  }

  // Map courses with resolved faculty
  const coursesWithFaculty = [];
  let facultyRotator = 0;

  for (const c of courses) {
    let facultyId = c.faculty;
    if (!facultyId) {
      // Auto-assign available department faculty
      facultyId = deptFaculty[facultyRotator % deptFaculty.length]._id;
      facultyRotator++;
    }
    coursesWithFaculty.push({
      _id: c._id,
      code: c.code,
      name: c.name,
      credits: c.credits || 3,
      type: c.type || 'theory',
      facultyId,
    });
  }

  // 4. Map external college-wide busy schedules (Other classes already scheduled)
  const otherTimetables = await Timetable.find({
    isActive: true,
    ...(existingTimetable ? { _id: { $ne: existingTimetable._id } } : {}),
  });

  const busyFaculty = new Set();
  const busyClassroom = new Set();

  otherTimetables.forEach((tt) => {
    tt.slots.forEach((s) => {
      if (s.faculty) {
        busyFaculty.add(`${s.faculty.toString()}_${s.day}_${s.period}`);
      }
      if (s.classroom) {
        busyClassroom.add(`${s.classroom.toUpperCase()}_${s.day}_${s.period}`);
      }
    });
  });

  // 5. Build Lecture Session Pool to place
  // Theory: 1 credit = 1 period/week (up to 4 hours)
  // Lab: 1 session of 2 consecutive periods per week
  const theorySessions = [];
  const labSessions = [];

  coursesWithFaculty.forEach((course) => {
    if (course.type === 'lab') {
      labSessions.push(course);
    } else {
      // Theory hours based on credits (typically 3 or 4)
      const hours = Math.min(Math.max(course.credits, 2), 4);
      for (let h = 0; h < hours; h++) {
        theorySessions.push(course);
      }
    }
  });

  // Track slots generated for this section
  const scheduledSlots = [];
  const occupiedClassPeriods = new Set(); // Key: `${day}_${period}`
  const dailySubjectCount = {}; // Key: `${day}_${courseId}` -> prevents 2 theory periods of same course on same day

  // 6. Place Laboratory Sessions First (Require 2 consecutive periods: e.g. 5 & 6, and Lab venue)
  for (const lab of labSessions) {
    let placed = false;

    // Search weekdays for 2 consecutive lab periods (Periods 5 & 6)
    for (const day of ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']) {
      const p1 = 5;
      const p2 = 6;

      // Check if section is free
      if (occupiedClassPeriods.has(`${day}_${p1}`) || occupiedClassPeriods.has(`${day}_${p2}`)) {
        continue;
      }

      // Check if faculty is free in both periods
      const f1Key = `${lab.facultyId.toString()}_${day}_${p1}`;
      const f2Key = `${lab.facultyId.toString()}_${day}_${p2}`;
      if (busyFaculty.has(f1Key) || busyFaculty.has(f2Key)) {
        continue;
      }

      // Find available lab venue
      let selectedLabVenue = null;
      for (const venue of labVenues) {
        const v1Key = `${venue.toUpperCase()}_${day}_${p1}`;
        const v2Key = `${venue.toUpperCase()}_${day}_${p2}`;
        if (!busyClassroom.has(v1Key) && !busyClassroom.has(v2Key)) {
          selectedLabVenue = venue.toUpperCase();
          break;
        }
      }

      if (selectedLabVenue) {
        // Place Period 5
        scheduledSlots.push({
          day,
          period: p1,
          startTime: PERIOD_TIMINGS[p1].startTime,
          endTime: PERIOD_TIMINGS[p1].endTime,
          course: lab._id,
          faculty: lab.facultyId,
          classroom: selectedLabVenue,
          isLab: true,
        });

        // Place Period 6
        scheduledSlots.push({
          day,
          period: p2,
          startTime: PERIOD_TIMINGS[p2].startTime,
          endTime: PERIOD_TIMINGS[p2].endTime,
          course: lab._id,
          faculty: lab.facultyId,
          classroom: selectedLabVenue,
          isLab: true,
        });

        occupiedClassPeriods.add(`${day}_${p1}`);
        occupiedClassPeriods.add(`${day}_${p2}`);
        busyFaculty.add(f1Key);
        busyFaculty.add(f2Key);
        busyClassroom.add(`${selectedLabVenue}_${day}_${p1}`);
        busyClassroom.add(`${selectedLabVenue}_${day}_${p2}`);

        placed = true;
        break;
      }
    }

    if (!placed) {
      throw new Error(
        `Auto-scheduler unable to find a conflict-free 2-period slot for Laboratory '${lab.code} - ${lab.name}'.`
      );
    }
  }

  // 7. Place Theory Sessions across Days & Periods
  // Candidate slots ordered logically: morning lectures (1, 2, 3, 4) followed by afternoon (5)
  const candidatePeriods = [1, 2, 3, 4, 5];

  for (const theory of theorySessions) {
    let placed = false;

    // Search across Monday through Saturday
    for (const day of DAYS) {
      // Saturday is half-day (periods 1 to 4 only)
      const allowedPeriods = day === 'Saturday' ? [1, 2, 3, 4] : candidatePeriods;

      // Check max 1 period of same theory subject per day rule
      const dayCourseKey = `${day}_${theory._id.toString()}`;
      if ((dailySubjectCount[dayCourseKey] || 0) >= 1) {
        continue;
      }

      for (const period of allowedPeriods) {
        const classSlotKey = `${day}_${period}`;
        if (occupiedClassPeriods.has(classSlotKey)) {
          continue;
        }

        // Check if faculty is free
        const facKey = `${theory.facultyId.toString()}_${day}_${period}`;
        if (busyFaculty.has(facKey)) {
          continue;
        }

        // Find available lecture hall
        let chosenRoom = null;
        for (const room of lectureHalls) {
          const roomKey = `${room.toUpperCase()}_${day}_${period}`;
          if (!busyClassroom.has(roomKey)) {
            chosenRoom = room.toUpperCase();
            break;
          }
        }

        if (chosenRoom) {
          scheduledSlots.push({
            day,
            period,
            startTime: PERIOD_TIMINGS[period].startTime,
            endTime: PERIOD_TIMINGS[period].endTime,
            course: theory._id,
            faculty: theory.facultyId,
            classroom: chosenRoom,
            isLab: false,
          });

          occupiedClassPeriods.add(classSlotKey);
          busyFaculty.add(facKey);
          busyClassroom.add(`${chosenRoom}_${day}_${period}`);
          dailySubjectCount[dayCourseKey] = (dailySubjectCount[dayCourseKey] || 0) + 1;

          placed = true;
          break;
        }
      }

      if (placed) break;
    }

    if (!placed) {
      throw new Error(
        `Auto-scheduler could not place '${theory.code} - ${theory.name}' without causing teacher or classroom clashes.`
      );
    }
  }

  // 8. MANDATORY VERIFICATION: Run Conflict Detection Engine on Every Single Slot!
  const excludeTimetableId = existingTimetable ? existingTimetable._id : null;

  for (const slot of scheduledSlots) {
    const conflicts = await detectConflictsFn({
      day: slot.day,
      period: slot.period,
      facultyId: slot.faculty,
      classroom: slot.classroom,
      excludeTimetableId,
    });

    if (conflicts.length > 0) {
      throw new Error(
        `Auto-scheduler safety check failed: Generated slot has a conflict: ${conflicts[0].message}`
      );
    }
  }

  // 9. Save to MongoDB
  let finalTimetable;
  if (existingTimetable) {
    existingTimetable.slots = scheduledSlots;
    await existingTimetable.save();
    finalTimetable = existingTimetable;
  } else {
    finalTimetable = await Timetable.create({
      department: dept,
      semester: sem,
      section: sec,
      academicYear,
      slots: scheduledSlots,
    });
  }

  const populated = await Timetable.findById(finalTimetable._id)
    .populate('slots.course', 'code name type credits')
    .populate('slots.faculty', 'name email collegeId department');

  return {
    timetable: populated,
    totalSlotsScheduled: scheduledSlots.length,
    theoryHours: theorySessions.length,
    labHours: labSessions.length * 2,
    verifiedConflictFree: true,
  };
}

module.exports = {
  generateConflictFreeTimetable,
};
