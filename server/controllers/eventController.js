const Event = require('../models/Event');
const User = require('../models/User');
const Notification = require('../models/Notification');
const { escapeRegex } = require('../middleware/mongoSanitize');

// =============================================================================
// Helper: Broadcast In-App Notifications to Targeted Students
// =============================================================================
const broadcastEventNotifications = async (event) => {
  try {
    const userQuery = { isActive: { $ne: false }, role: 'student' };

    if (!event.targetDepartments.includes('ALL')) {
      userQuery.department = { $in: event.targetDepartments };
    }

    const matchingStudents = await User.find(userQuery).select('_id department semester');
    const targetStudents = matchingStudents.filter((u) => Event.isUserTargeted(event, u));

    if (targetStudents.length === 0) return;

    const notifDocs = targetStudents.map((u) => ({
      recipient: u._id,
      sender: event.coordinator,
      title: `Event: ${event.title.substring(0, 80)}`,
      message: `${event.category.toUpperCase()} • Date: ${new Date(event.startDate).toLocaleDateString('en-IN')} at ${event.venue}. ${event.description.substring(0, 150)}...`,
      type: 'event',
      event: event._id,
      link: '/events',
      dedupKey: `event_${event._id}_user_${u._id}`,
    }));

    await Notification.insertMany(notifDocs, { ordered: false }).catch(() => {});
  } catch (err) {
    console.error('Error broadcasting event notifications:', err.message);
  }
};

// =============================================================================
// 1. POST /api/events (Create Event)
// Allowed: admin, hod, faculty
// =============================================================================
exports.createEvent = async (req, res) => {
  try {
    const {
      title,
      description,
      category = 'technical',
      eventType = 'individual',
      venue,
      startDate,
      endDate,
      registrationDeadline,
      maxCapacity = 0,
      targetDepartments = ['ALL'],
      targetSemesters = [],
      organizingDepartment,
      bannerUrl = '',
      status = 'published',
      isFeatured = false,
    } = req.body;

    // Validation
    if (!title || !description || !venue || !startDate || !endDate || !registrationDeadline) {
      return res.status(400).json({
        success: false,
        message: 'Please provide all required fields (title, description, venue, startDate, endDate, registrationDeadline).',
      });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    const deadline = new Date(registrationDeadline);

    if (end < start) {
      return res.status(400).json({
        success: false,
        message: 'End date & time cannot be earlier than start date & time.',
      });
    }

    if (deadline > start) {
      return res.status(400).json({
        success: false,
        message: 'Registration deadline cannot be after the event start date.',
      });
    }

    // Role-based organizer department assignment
    const orgDept =
      organizingDepartment ||
      (req.user.role === 'admin' ? 'CENTRAL' : req.user.department || 'CENTRAL');

    // Parse target departments & semesters
    const parsedDepts = Array.isArray(targetDepartments)
      ? targetDepartments.map((d) => d.toUpperCase())
      : typeof targetDepartments === 'string'
      ? targetDepartments.split(',').map((d) => d.trim().toUpperCase())
      : ['ALL'];

    const parsedSemesters = Array.isArray(targetSemesters)
      ? targetSemesters.map(Number)
      : typeof targetSemesters === 'string' && targetSemesters !== 'ALL'
      ? targetSemesters.split(',').map((s) => Number(s.trim()))
      : [];

    const event = new Event({
      title: title.trim(),
      description: description.trim(),
      category,
      eventType,
      venue: venue.trim(),
      startDate: start,
      endDate: end,
      registrationDeadline: deadline,
      maxCapacity: Number(maxCapacity) || 0,
      targetDepartments: parsedDepts,
      targetSemesters: parsedSemesters,
      coordinator: req.user._id,
      organizingDepartment: orgDept,
      bannerUrl,
      status,
      isFeatured: isFeatured === 'true' || isFeatured === true,
      registrations: [],
    });

    await event.save();

    const populated = await Event.findById(event._id).populate(
      'coordinator',
      'name email role department collegeId'
    );

    // Broadcast notifications if event is published immediately
    if (event.status === 'published') {
      broadcastEventNotifications(populated);
    }

    res.status(201).json({
      success: true,
      message: 'Event created successfully.',
      data: populated,
    });
  } catch (error) {
    console.error('Error creating event:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create event.',
      error: error.message,
    });
  }
};

// =============================================================================
// 2. GET /api/events (List Events with Role-Aware Scoping & Filters)
// =============================================================================
exports.getEvents = async (req, res) => {
  try {
    const {
      category,
      department,
      status,
      search,
      upcomingOnly,
      limit = 50,
      page = 1,
    } = req.query;

    let query = {};

    // 1. Role-based scoping
    if (req.user.role === 'student') {
      // Students only see published events targeted to their department and semester
      query.status = 'published';
      const andConditions = [];

      andConditions.push({
        targetDepartments: { $in: ['ALL', req.user.department] },
      });

      if (req.user.semester) {
        andConditions.push({
          $or: [
            { targetSemesters: { $size: 0 } },
            { targetSemesters: req.user.semester },
          ],
        });
      }

      query.$and = andConditions;
    } else if (req.user.role === 'faculty') {
      // Faculty see published events, events in their dept, or events they coordinate
      query = {
        $or: [
          { status: 'published' },
          { coordinator: req.user._id },
          { organizingDepartment: { $in: [req.user.department, 'CENTRAL'] } },
        ],
      };
    } else if (req.user.role === 'hod') {
      // HOD see department events, campus-wide events, or events coordinated by faculty
      query = {
        $or: [
          { organizingDepartment: { $in: [req.user.department, 'CENTRAL', 'ALL'] } },
          { targetDepartments: { $in: [req.user.department, 'ALL'] } },
          { coordinator: req.user._id },
        ],
      };
    }
    // Admin sees everything (query = {})

    // 2. Additional filter query parameters
    if (category && category !== 'ALL') query.category = category;
    if (department && department !== 'ALL') {
      query.targetDepartments = { $in: [department.toUpperCase(), 'ALL'] };
    }
    if (status && status !== 'ALL' && req.user.role !== 'student') {
      query.status = status;
    }
    if (upcomingOnly === 'true' || upcomingOnly === true) {
      query.endDate = { $gte: new Date() };
    }

    // 3. Search query (escaped against ReDoS)
    if (search && search.trim()) {
      const q = escapeRegex(search.trim());
      const searchCondition = {
        $or: [
          { title: { $regex: q, $options: 'i' } },
          { description: { $regex: q, $options: 'i' } },
          { venue: { $regex: q, $options: 'i' } },
        ],
      };
      if (query.$and) {
        query.$and.push(searchCondition);
      } else if (query.$or) {
        query = { $and: [query, searchCondition] };
      } else {
        query = { ...query, ...searchCondition };
      }
    }

    const skip = (Number(page) - 1) * Number(limit);

    const [events, total] = await Promise.all([
      Event.find(query)
        .populate('coordinator', 'name email role department collegeId')
        .sort({ startDate: 1 })
        .skip(skip)
        .limit(Number(limit)),
      Event.countDocuments(query),
    ]);

    // 4. Annotate student-specific registration info
    const transformed = events.map((evt) => {
      const doc = evt.toObject({ virtuals: true });
      if (req.user.role === 'student') {
        const myReg = evt.registrations.find(
          (r) =>
            r.student.toString() === req.user._id.toString() &&
            r.status !== 'cancelled'
        );
        doc.isRegistered = !!myReg;
        doc.myRegistration = myReg
          ? {
              ticketCode: myReg.ticketCode,
              registeredAt: myReg.registeredAt,
              status: myReg.status,
              attendedAt: myReg.attendedAt,
              teamName: myReg.teamName,
            }
          : null;
        // Don't expose full participant list to individual students
        delete doc.registrations;
      }
      return doc;
    });

    res.status(200).json({
      success: true,
      count: transformed.length,
      total,
      data: transformed,
    });
  } catch (error) {
    console.error('Error fetching events:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve events.',
      error: error.message,
    });
  }
};

// =============================================================================
// 3. GET /api/events/:id (Single Event Details)
// =============================================================================
exports.getEventById = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id).populate(
      'coordinator',
      'name email role department collegeId'
    );

    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found.',
      });
    }

    // Student audience & publication status verification
    if (
      req.user.role === 'student' &&
      (event.status !== 'published' || !Event.isUserTargeted(event, req.user))
    ) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You are not targeted for this event.',
      });
    }

    const doc = event.toObject({ virtuals: true });

    if (req.user.role === 'student') {
      const myReg = event.registrations.find(
        (r) =>
          r.student.toString() === req.user._id.toString() &&
          r.status !== 'cancelled'
      );
      doc.isRegistered = !!myReg;
      doc.myRegistration = myReg
        ? {
            ticketCode: myReg.ticketCode,
            registeredAt: myReg.registeredAt,
            status: myReg.status,
            attendedAt: myReg.attendedAt,
            teamName: myReg.teamName,
          }
        : null;
      delete doc.registrations;
    }

    res.status(200).json({
      success: true,
      data: doc,
    });
  } catch (error) {
    console.error('Error fetching event details:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve event details.',
      error: error.message,
    });
  }
};

// =============================================================================
// 4. PUT /api/events/:id (Update Event)
// Allowed: admin, hod (same dept), coordinator faculty
// =============================================================================
exports.updateEvent = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found.',
      });
    }

    // Permission Check
    const isCoordinator = event.coordinator.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';
    const isDeptHod =
      req.user.role === 'hod' &&
      (event.organizingDepartment === req.user.department ||
        event.organizingDepartment === 'CENTRAL');

    if (!isAdmin && !isCoordinator && !isDeptHod) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You are not authorized to edit this event.',
      });
    }

    const {
      title,
      description,
      category,
      eventType,
      venue,
      startDate,
      endDate,
      registrationDeadline,
      maxCapacity,
      targetDepartments,
      targetSemesters,
      organizingDepartment,
      bannerUrl,
      status,
      isFeatured,
    } = req.body;

    if (title) event.title = title.trim();
    if (description) event.description = description.trim();
    if (category) event.category = category;
    if (eventType) event.eventType = eventType;
    if (venue) event.venue = venue.trim();
    if (startDate) event.startDate = new Date(startDate);
    if (endDate) event.endDate = new Date(endDate);
    if (registrationDeadline) event.registrationDeadline = new Date(registrationDeadline);
    if (maxCapacity !== undefined) event.maxCapacity = Number(maxCapacity);
    if (bannerUrl !== undefined) event.bannerUrl = bannerUrl;
    if (isFeatured !== undefined) event.isFeatured = isFeatured === 'true' || isFeatured === true;
    if (organizingDepartment) event.organizingDepartment = organizingDepartment;

    if (targetDepartments) {
      event.targetDepartments = Array.isArray(targetDepartments)
        ? targetDepartments.map((d) => d.toUpperCase())
        : targetDepartments.split(',').map((d) => d.trim().toUpperCase());
    }

    if (targetSemesters !== undefined) {
      event.targetSemesters = Array.isArray(targetSemesters)
        ? targetSemesters.map(Number)
        : targetSemesters === 'ALL'
        ? []
        : targetSemesters.split(',').map((s) => Number(s.trim()));
    }

    const prevStatus = event.status;
    if (status) event.status = status;

    await event.save();

    const updated = await Event.findById(event._id).populate(
      'coordinator',
      'name email role department collegeId'
    );

    // If newly transitioned to published, broadcast notifications
    if (prevStatus !== 'published' && event.status === 'published') {
      broadcastEventNotifications(updated);
    }

    res.status(200).json({
      success: true,
      message: 'Event updated successfully.',
      data: updated,
    });
  } catch (error) {
    console.error('Error updating event:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update event.',
      error: error.message,
    });
  }
};

// =============================================================================
// 5. DELETE /api/events/:id (Delete Event)
// Allowed: admin, hod (same dept), coordinator faculty
// =============================================================================
exports.deleteEvent = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found.',
      });
    }

    const isCoordinator = event.coordinator.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';
    const isDeptHod =
      req.user.role === 'hod' &&
      (event.organizingDepartment === req.user.department ||
        event.organizingDepartment === 'CENTRAL');

    if (!isAdmin && !isCoordinator && !isDeptHod) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You are not authorized to delete this event.',
      });
    }

    // Clean up notifications associated with this event
    await Notification.deleteMany({ event: event._id });

    await Event.findByIdAndDelete(event._id);

    res.status(200).json({
      success: true,
      message: 'Event deleted successfully.',
    });
  } catch (error) {
    console.error('Error deleting event:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete event.',
      error: error.message,
    });
  }
};

// =============================================================================
// 6. POST /api/events/:id/register (Student Event Registration)
// Allowed: student
// =============================================================================
exports.registerForEvent = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found.',
      });
    }

    // 1. Status Check
    if (event.status !== 'published') {
      return res.status(400).json({
        success: false,
        message: `Event is not open for registration (status: ${event.status}).`,
      });
    }

    // 2. Audience Check
    if (!Event.isUserTargeted(event, req.user)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You are not in the targeted audience for this event.',
      });
    }

    // 3. Deadline Check
    if (new Date() > event.registrationDeadline) {
      return res.status(400).json({
        success: false,
        message: 'Registration deadline for this event has passed.',
      });
    }

    // 4. Capacity Check
    if (event.maxCapacity > 0 && event.registeredCount >= event.maxCapacity) {
      return res.status(400).json({
        success: false,
        message: `Event capacity limit (${event.maxCapacity} participants) has been reached.`,
      });
    }

    // 5. Duplicate Check
    const existingIndex = event.registrations.findIndex(
      (r) => r.student.toString() === req.user._id.toString()
    );

    if (existingIndex !== -1 && event.registrations[existingIndex].status !== 'cancelled') {
      return res.status(400).json({
        success: false,
        message: 'You are already registered for this event.',
        ticketCode: event.registrations[existingIndex].ticketCode,
      });
    }

    const { teamName = '' } = req.body;

    let registrationEntry;
    if (existingIndex !== -1 && event.registrations[existingIndex].status === 'cancelled') {
      // Re-activate previously cancelled registration
      event.registrations[existingIndex].status = 'registered';
      event.registrations[existingIndex].registeredAt = new Date();
      event.registrations[existingIndex].teamName = teamName;
      registrationEntry = event.registrations[existingIndex];
    } else {
      // Create new registration entry
      event.registrations.push({
        student: req.user._id,
        teamName,
      });
      registrationEntry = event.registrations[event.registrations.length - 1];
    }

    await event.save();

    // 6. Send in-app confirmation notification to the student
    await Notification.create({
      recipient: req.user._id,
      sender: event.coordinator,
      title: `Registration Confirmed: ${event.title}`,
      message: `Your registration pass is confirmed! Ticket Code: ${registrationEntry.ticketCode}. Venue: ${event.venue} on ${new Date(event.startDate).toLocaleDateString('en-IN')}.`,
      type: 'event',
      event: event._id,
      link: '/events',
      dedupKey: `event_reg_${event._id}_user_${req.user._id}_${Date.now()}`,
    }).catch(() => {});

    res.status(200).json({
      success: true,
      message: 'Registration successful! Your digital ticket pass has been generated.',
      data: {
        ticketCode: registrationEntry.ticketCode,
        registeredAt: registrationEntry.registeredAt,
        status: registrationEntry.status,
        teamName: registrationEntry.teamName,
        eventTitle: event.title,
        venue: event.venue,
        startDate: event.startDate,
      },
    });
  } catch (error) {
    console.error('Error registering for event:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to complete event registration.',
      error: error.message,
    });
  }
};

// =============================================================================
// 7. DELETE /api/events/:id/register (Cancel Student Registration)
// Allowed: student
// =============================================================================
exports.cancelRegistration = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found.',
      });
    }

    const regIndex = event.registrations.findIndex(
      (r) =>
        r.student.toString() === req.user._id.toString() &&
        r.status === 'registered'
    );

    if (regIndex === -1) {
      return res.status(400).json({
        success: false,
        message: 'You do not have an active registration for this event.',
      });
    }

    event.registrations[regIndex].status = 'cancelled';
    await event.save();

    res.status(200).json({
      success: true,
      message: 'Event registration successfully cancelled.',
    });
  } catch (error) {
    console.error('Error cancelling registration:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to cancel registration.',
      error: error.message,
    });
  }
};

// =============================================================================
// 8. GET /api/events/:id/participants (Participant Roster)
// Allowed: admin, hod, faculty (coordinators)
// =============================================================================
exports.getEventParticipants = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id).populate({
      path: 'registrations.student',
      select: 'name email collegeId department semester section',
    });

    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found.',
      });
    }

    // Authorization
    const isCoordinator = event.coordinator.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';
    const isDeptHod =
      req.user.role === 'hod' &&
      (event.organizingDepartment === req.user.department ||
        event.organizingDepartment === 'CENTRAL');

    if (!isAdmin && !isCoordinator && !isDeptHod) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You are not authorized to view participant roster.',
      });
    }

    const participants = event.registrations
      .filter((r) => r.status !== 'cancelled')
      .map((r) => ({
        registrationId: r._id,
        ticketCode: r.ticketCode,
        student: r.student,
        registeredAt: r.registeredAt,
        status: r.status,
        attendedAt: r.attendedAt,
        teamName: r.teamName,
      }));

    res.status(200).json({
      success: true,
      count: participants.length,
      data: participants,
    });
  } catch (error) {
    console.error('Error fetching event participants:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve participant roster.',
      error: error.message,
    });
  }
};

// =============================================================================
// 9. PATCH /api/events/:id/attendance (Mark Physical Check-In Attendance)
// Allowed: admin, hod, faculty
// =============================================================================
exports.markEventAttendance = async (req, res) => {
  try {
    const { studentId, ticketCode } = req.body;

    if (!studentId && !ticketCode) {
      return res.status(400).json({
        success: false,
        message: 'Please provide either studentId or ticketCode to mark attendance.',
      });
    }

    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found.',
      });
    }

    // Authorization
    const isCoordinator = event.coordinator.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';
    const isDeptHod =
      req.user.role === 'hod' &&
      (event.organizingDepartment === req.user.department ||
        event.organizingDepartment === 'CENTRAL');

    if (!isAdmin && !isCoordinator && !isDeptHod) {
      return res.status(403).json({
        success: false,
        message: 'Access denied: You are not authorized to mark attendance for this event.',
      });
    }

    const reg = event.registrations.find((r) => {
      if (ticketCode && r.ticketCode.toUpperCase() === ticketCode.toUpperCase().trim()) return true;
      if (studentId && r.student.toString() === studentId.toString()) return true;
      return false;
    });

    if (!reg) {
      return res.status(404).json({
        success: false,
        message: 'No matching registration found for this event.',
      });
    }

    if (reg.status === 'cancelled') {
      return res.status(400).json({
        success: false,
        message: 'Cannot mark attendance for a cancelled registration.',
      });
    }

    reg.status = 'attended';
    reg.attendedAt = new Date();

    await event.save();

    res.status(200).json({
      success: true,
      message: 'Attendance check-in verified successfully.',
      data: {
        ticketCode: reg.ticketCode,
        status: reg.status,
        attendedAt: reg.attendedAt,
      },
    });
  } catch (error) {
    console.error('Error marking event attendance:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to record event attendance.',
      error: error.message,
    });
  }
};

// =============================================================================
// 10. GET /api/events/:id/stats (Event Registration & Attendance Analytics)
// =============================================================================
exports.getEventStats = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id).populate({
      path: 'registrations.student',
      select: 'department semester',
    });

    if (!event) {
      return res.status(404).json({
        success: false,
        message: 'Event not found.',
      });
    }

    const activeRegs = event.registrations.filter((r) => r.status !== 'cancelled');
    const attendedCount = activeRegs.filter((r) => r.status === 'attended').length;
    const totalRegistered = activeRegs.length;
    const attendancePercentage =
      totalRegistered > 0 ? ((attendedCount / totalRegistered) * 100).toFixed(1) : 0;

    // Department breakdown
    const deptDistribution = {};
    activeRegs.forEach((r) => {
      const dept = r.student?.department || 'OTHER';
      deptDistribution[dept] = (deptDistribution[dept] || 0) + 1;
    });

    res.status(200).json({
      success: true,
      data: {
        eventId: event._id,
        title: event.title,
        maxCapacity: event.maxCapacity,
        totalRegistered,
        attendedCount,
        attendancePercentage: Number(attendancePercentage),
        isFull: event.maxCapacity > 0 && totalRegistered >= event.maxCapacity,
        departmentDistribution: deptDistribution,
      },
    });
  } catch (error) {
    console.error('Error fetching event statistics:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve event statistics.',
      error: error.message,
    });
  }
};

// =============================================================================
// 11. GET /api/events/my-registrations (Student My Registrations)
// Allowed: student
// =============================================================================
exports.getMyRegistrations = async (req, res) => {
  try {
    const events = await Event.find({
      'registrations.student': req.user._id,
      'registrations.status': { $ne: 'cancelled' },
    })
      .populate('coordinator', 'name email department')
      .sort({ startDate: 1 });

    const myTickets = events.map((evt) => {
      const reg = evt.registrations.find(
        (r) =>
          r.student.toString() === req.user._id.toString() &&
          r.status !== 'cancelled'
      );
      return {
        eventId: evt._id,
        title: evt.title,
        category: evt.category,
        venue: evt.venue,
        startDate: evt.startDate,
        endDate: evt.endDate,
        coordinator: evt.coordinator,
        ticketCode: reg?.ticketCode,
        status: reg?.status,
        attendedAt: reg?.attendedAt,
        registeredAt: reg?.registeredAt,
        teamName: reg?.teamName,
      };
    });

    res.status(200).json({
      success: true,
      count: myTickets.length,
      data: myTickets,
    });
  } catch (error) {
    console.error('Error fetching my registrations:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve your registrations.',
      error: error.message,
    });
  }
};
