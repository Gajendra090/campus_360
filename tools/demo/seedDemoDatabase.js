const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const dotenv = require('../../server/node_modules/dotenv');
const mongoose = require('../../server/node_modules/mongoose');
const {
  DEMO_DB_NAME,
  deriveDemoMongoUri,
  assertDemoDatabaseConnection,
} = require('../../server/config/demoDatabaseGuard');

const SERVER_DIR = path.resolve(__dirname, '..', '..', 'server');

// Load schemas explicitly without registering default global mongoose models
const MODEL_SPECS = [
  ['User', require('../../server/models/User').schema],
  ['Course', require('../../server/models/Course').schema],
  ['FeeStructure', require('../../server/models/FeeStructure').schema],
  ['Timetable', require('../../server/models/Timetable').schema],
  ['Attendance', require('../../server/models/Attendance').schema],
  ['InternalAssessment', require('../../server/models/InternalAssessment').schema],
  ['FeePayment', require('../../server/models/FeePayment').schema],
  ['Backlog', require('../../server/models/Backlog').schema],
  ['Notice', require('../../server/models/Notice').schema],
  ['Event', require('../../server/models/Event').schema],
  ['Material', require('../../server/models/Material').schema],
  ['Assignment', require('../../server/models/Assignment').schema],
  ['Submission', require('../../server/models/Submission').schema],
  ['ExamSchedule', require('../../server/models/ExamSchedule').schema],
  ['ExamRegistration', require('../../server/models/ExamRegistration').schema],
  ['SemesterResult', require('../../server/models/SemesterResult').schema],
  ['Notification', require('../../server/models/Notification').schema],
];

const EXPECTED_COUNTS = {
  users: 15,
  courses: 8,
  feestructures: 2,
  timetables: 2,
  attendances: 180,
  internalassessments: 4,
  feepayments: 8,
  backlogs: 2,
  notices: 4,
  events: 2,
  materials: 3,
  assignments: 2,
  submissions: 3,
  examschedules: 3,
  examregistrations: 6,
  semesterresults: 5,
  notifications: 10,
};

const deterministicId = (seedKey) => {
  const hex = crypto.createHash('sha256').update(`campus360-demo::${seedKey}`).digest('hex').slice(0, 24);
  return new mongoose.Types.ObjectId(hex);
};

const bindDemoModels = (conn) => {
  assertDemoDatabaseConnection(conn);
  const models = {};
  for (const [name, schema] of MODEL_SPECS) {
    models[name] = conn.models[name] || conn.model(name, schema);
  }
  return models;
};

const buildUsersAndCourses = (resolvePassword) => {
  const userSpecs = [
    { key: 'adm-1', name: 'Dr. Ramesh Rao (Demo Admin)', email: 'demo.admin@demo.sdit.ac.in', collegeId: 'DEMO-ADM-001', role: 'admin', department: 'ADMIN' },
    { key: 'hod-cse', name: 'Dr. Kavitha Pai (Demo HOD CSE)', email: 'demo.hod.cse@demo.sdit.ac.in', collegeId: 'DEMO-HOD-CSE', role: 'hod', department: 'CSE' },
    { key: 'hod-ece', name: 'Dr. Mohan Shenoy (Demo HOD ECE)', email: 'demo.hod.ece@demo.sdit.ac.in', collegeId: 'DEMO-HOD-ECE', role: 'hod', department: 'ECE' },
    { key: 'fac-cs1', name: 'Prof. Nikhil Bhat (Demo Faculty)', email: 'demo.fac.cs1@demo.sdit.ac.in', collegeId: 'DEMO-FAC-CS01', role: 'faculty', department: 'CSE' },
    { key: 'fac-cs2', name: 'Prof. Shreya Hegde (Demo Faculty)', email: 'demo.fac.cs2@demo.sdit.ac.in', collegeId: 'DEMO-FAC-CS02', role: 'faculty', department: 'CSE' },
    { key: 'fac-cs3', name: 'Prof. Arjun Alva (Demo Faculty)', email: 'demo.fac.cs3@demo.sdit.ac.in', collegeId: 'DEMO-FAC-CS03', role: 'faculty', department: 'CSE' },
    { key: 'fac-ec1', name: 'Prof. Divya Kamath (Demo Faculty)', email: 'demo.fac.ec1@demo.sdit.ac.in', collegeId: 'DEMO-FAC-EC01', role: 'faculty', department: 'ECE' },
    { key: 'stu-cs1', name: 'Aarav Acharya (Demo Student)', email: 'demo.stu.cs1@demo.sdit.ac.in', collegeId: '4SD24CS901', role: 'student', department: 'CSE', semester: 5, section: 'A', admissionYear: 2024 },
    { key: 'stu-cs2', name: 'Bhavana Shetty (Demo Student)', email: 'demo.stu.cs2@demo.sdit.ac.in', collegeId: '4SD24CS902', role: 'student', department: 'CSE', semester: 5, section: 'A', admissionYear: 2024 },
    { key: 'stu-cs3', name: 'Chirag Amin (Demo Student)', email: 'demo.stu.cs3@demo.sdit.ac.in', collegeId: '4SD24CS903', role: 'student', department: 'CSE', semester: 5, section: 'A', admissionYear: 2024 },
    { key: 'stu-cs4', name: 'Diya Kini (Demo Student)', email: 'demo.stu.cs4@demo.sdit.ac.in', collegeId: '4SD24CS904', role: 'student', department: 'CSE', semester: 5, section: 'A', admissionYear: 2024 },
    { key: 'stu-cs5', name: 'Eshan Poojary (Demo Student)', email: 'demo.stu.cs5@demo.sdit.ac.in', collegeId: '4SD24CS905', role: 'student', department: 'CSE', semester: 5, section: 'A', admissionYear: 2024 },
    { key: 'stu-cs6', name: 'Farhan Suvarna (Demo Student)', email: 'demo.stu.cs6@demo.sdit.ac.in', collegeId: '4SD24CS906', role: 'student', department: 'CSE', semester: 5, section: 'A', admissionYear: 2024 },
    { key: 'stu-ec1', name: 'Gouri Naik (Demo Student)', email: 'demo.stu.ec1@demo.sdit.ac.in', collegeId: '4SD24EC901', role: 'student', department: 'ECE', semester: 5, section: 'A', admissionYear: 2024 },
    { key: 'stu-ec2', name: 'Harsha Ullal (Demo Student)', email: 'demo.stu.ec2@demo.sdit.ac.in', collegeId: '4SD24EC902', role: 'student', department: 'ECE', semester: 5, section: 'A', admissionYear: 2024 },
  ];

  const users = userSpecs.map((u) => ({
    _id: deterministicId(`user-${u.key}`),
    name: u.name,
    email: u.email,
    collegeId: u.collegeId,
    password: resolvePassword(u),
    role: u.role,
    department: u.department,
    ...(u.semester ? { semester: u.semester, section: u.section, admissionYear: u.admissionYear } : {}),
    isActive: true,
  }));

  const byKey = Object.fromEntries(userSpecs.map((u, i) => [u.key, users[i]]));

  const courses = [
    { _id: deterministicId('course-BCS501'), name: 'Software Engineering & Project Management', code: 'BCS501', department: 'CSE', semester: 5, credits: 3, type: 'theory', faculty: byKey['fac-cs1']._id, isActive: true },
    { _id: deterministicId('course-BCS502'), name: 'Computer Networks', code: 'BCS502', department: 'CSE', semester: 5, credits: 4, type: 'theory', faculty: byKey['fac-cs2']._id, isActive: true },
    { _id: deterministicId('course-BCS503'), name: 'Database Management Systems', code: 'BCS503', department: 'CSE', semester: 5, credits: 4, type: 'theory', faculty: byKey['fac-cs3']._id, isActive: true },
    { _id: deterministicId('course-BCS504'), name: 'Theory of Computation', code: 'BCS504', department: 'CSE', semester: 5, credits: 4, type: 'theory', faculty: byKey['fac-cs1']._id, isActive: true },
    { _id: deterministicId('course-BCSL505'), name: 'DBMS & Web Technology Lab', code: 'BCSL505', department: 'CSE', semester: 5, credits: 2, type: 'lab', faculty: byKey['fac-cs2']._id, isActive: true },
    { _id: deterministicId('course-BCS304'), name: 'Data Structures & Applications (Arrear Ref)', code: 'BCS304', department: 'CSE', semester: 3, credits: 4, type: 'theory', faculty: byKey['fac-cs3']._id, isActive: true },
    { _id: deterministicId('course-BEC501'), name: 'Digital Signal Processing', code: 'BEC501', department: 'ECE', semester: 5, credits: 4, type: 'theory', faculty: byKey['fac-ec1']._id, isActive: true },
    { _id: deterministicId('course-BEC502'), name: 'Microcontrollers & Embedded Systems', code: 'BEC502', department: 'ECE', semester: 5, credits: 3, type: 'theory', faculty: byKey['fac-ec1']._id, isActive: true },
  ];
  const courseByCode = Object.fromEntries(courses.map((c) => [c.code, c]));

  return { users, byKey, courses, courseByCode };
};

const buildAttendanceRecords = (cseStudents, coreCourses, cseTimetableId) => {
  // Exact 10 sessions per course (k/10 => 10% increments) yielding planned overall rates across 30 sessions:
  // CS901: 9+9+9=27/30 (90.00% Eligible) | CS902: 8+8+8=24/30 (80.00% Eligible)
  // CS903: 8+8+7=23/30 (76.67% Eligible) | CS904: 10+8+6=24/30 (80.00% Eligible)
  // CS905: 7+7+7=21/30 (70.00% Condonation Required) | CS906: 6+6+6=18/30 (60.00% Critical Shortage)
  const presentMatrix = {
    '4SD24CS901': [9, 9, 9],
    '4SD24CS902': [8, 8, 8],
    '4SD24CS903': [8, 8, 7],
    '4SD24CS904': [10, 8, 6],
    '4SD24CS905': [7, 7, 7],
    '4SD24CS906': [6, 6, 6],
  };

  const baseDates = Array.from({ length: 10 }, (_, idx) =>
    new Date(Date.UTC(2026, 9, 5 + idx, 0, 0, 0, 0))
  );

  const attendances = [];
  coreCourses.forEach((course, cIdx) => {
    baseDates.forEach((sessionDate, sIdx) => {
      cseStudents.forEach((stu) => {
        const presentQuota = presentMatrix[stu.collegeId][cIdx];
        const status = sIdx < presentQuota ? 'Present' : 'Absent';
        attendances.push({
          _id: deterministicId(`att-${course.code}-s${sIdx}-${stu.collegeId}`),
          student: stu._id,
          faculty: course.faculty,
          course: course._id,
          timetable: cseTimetableId,
          department: 'CSE',
          semester: 5,
          section: 'A',
          academicYear: '2026-2027',
          date: sessionDate,
          period: cIdx + 1,
          attendanceType: 'period',
          status,
          markedBy: course.faculty,
        });
      });
    });
  });

  return attendances;
};

const buildDemoDataset = ({
  passwordProvider = () => crypto.randomBytes(12).toString('base64url'),
} = {}) => {
  const { users, byKey, courses, courseByCode } = buildUsersAndCourses(passwordProvider);
  const admin = byKey['adm-1'];
  const hodCse = byKey['hod-cse'];
  const facCs1 = byKey['fac-cs1'];
  const facCs2 = byKey['fac-cs2'];
  const facCs3 = byKey['fac-cs3'];
  const facEc1 = byKey['fac-ec1'];
  const cseStudents = [
    byKey['stu-cs1'], byKey['stu-cs2'], byKey['stu-cs3'],
    byKey['stu-cs4'], byKey['stu-cs5'], byKey['stu-cs6'],
  ];
  const eceStudents = [byKey['stu-ec1'], byKey['stu-ec2']];
  const allStudents = [...cseStudents, ...eceStudents];

  const due30 = new Date(Date.UTC(2026, 11, 20, 0, 0, 0, 0));

  // 3. Fee Structures (2)
  const feestructures = [
    {
      _id: deterministicId('feestruct-CSE-5'),
      department: 'CSE', semester: 5, academicYear: '2026-2027',
      tuitionFee: 165000, developmentFee: 15000, universityFee: 8500, labAndLibraryFee: 5000, examinationFee: 2500,
      totalAmount: 196000, dueDate: due30, lateFeePerDay: 50, createdBy: admin._id,
    },
    {
      _id: deterministicId('feestruct-ECE-5'),
      department: 'ECE', semester: 5, academicYear: '2026-2027',
      tuitionFee: 161000, developmentFee: 15000, universityFee: 8500, labAndLibraryFee: 5000, examinationFee: 2500,
      totalAmount: 192000, dueDate: due30, lateFeePerDay: 50, createdBy: admin._id,
    },
  ];

  // 4. Timetables (2)
  const cseTimetableId = deterministicId('tt-CSE-5-A');
  const eceTimetableId = deterministicId('tt-ECE-5-A');
  const timetables = [
    {
      _id: cseTimetableId,
      department: 'CSE', semester: 5, section: 'A', academicYear: '2026-2027', isActive: true,
      slots: [
        { day: 'Monday', period: 1, startTime: '09:00', endTime: '10:00', course: courseByCode.BCS501._id, faculty: facCs1._id, classroom: 'LH-301', isLab: false },
        { day: 'Monday', period: 2, startTime: '10:00', endTime: '11:00', course: courseByCode.BCS502._id, faculty: facCs2._id, classroom: 'LH-301', isLab: false },
        { day: 'Tuesday', period: 3, startTime: '11:15', endTime: '12:15', course: courseByCode.BCS503._id, faculty: facCs3._id, classroom: 'LH-301', isLab: false },
        { day: 'Wednesday', period: 4, startTime: '13:15', endTime: '14:15', course: courseByCode.BCS504._id, faculty: facCs1._id, classroom: 'LH-301', isLab: false },
        { day: 'Thursday', period: 5, startTime: '14:15', endTime: '16:15', course: courseByCode.BCSL505._id, faculty: facCs2._id, classroom: 'CSE-LAB-2', isLab: true },
      ],
    },
    {
      _id: eceTimetableId,
      department: 'ECE', semester: 5, section: 'A', academicYear: '2026-2027', isActive: true,
      slots: [
        { day: 'Monday', period: 1, startTime: '09:00', endTime: '10:00', course: courseByCode.BEC501._id, faculty: facEc1._id, classroom: 'LH-401', isLab: false },
        { day: 'Tuesday', period: 2, startTime: '10:00', endTime: '11:00', course: courseByCode.BEC502._id, faculty: facEc1._id, classroom: 'LH-401', isLab: false },
      ],
    },
  ];

  // 5. Attendance (180 records)
  const attendances = buildAttendanceRecords(
    cseStudents,
    [courseByCode.BCS501, courseByCode.BCS502, courseByCode.BCS503],
    cseTimetableId
  );

  // 6. Internal Assessments (4)
  const iaScoresByStudent = [
    { ia1: 28, ia2: 26, ia3: 24, a1: 9, a2: 9 },
    { ia1: 25, ia2: 23, ia3: 22, a1: 8, a2: 9 },
    { ia1: 24, ia2: 22, ia3: 20, a1: 8, a2: 8 },
    { ia1: 27, ia2: 25, ia3: 24, a1: 9, a2: 8 },
    { ia1: 18, ia2: 19, ia3: 17, a1: 7, a2: 7 },
    { ia1: 10, ia2: 12, ia3: 8, a1: 4, a2: 4 },
  ];
  const makeEntries = (offset = 0) =>
    cseStudents.map((stu, idx) => {
      const s = iaScoresByStudent[idx];
      return {
        student: stu._id,
        ia1: { marks: Math.max(0, Math.min(30, s.ia1 - offset)), isAbsent: false },
        ia2: { marks: Math.max(0, Math.min(30, s.ia2 - offset)), isAbsent: false },
        ia3: { marks: Math.max(0, Math.min(30, s.ia3 - offset)), isAbsent: false },
        assignment1: { marks: s.a1, isAbsent: false },
        assignment2: { marks: s.a2, isAbsent: false },
      };
    });

  const internalassessments = [
    { _id: deterministicId('ia-BCS501'), course: courseByCode.BCS501._id, faculty: facCs1._id, department: 'CSE', semester: 5, section: 'A', academicYear: '2026-2027', assessmentType: 'theory', status: 'published', publishedBy: facCs1._id, publishedAt: new Date('2026-11-20T10:00:00Z'), entries: makeEntries(0), auditLog: [{ action: 'PUBLISHED_TO_STUDENTS', performedBy: facCs1._id, comments: 'Demo published sheet' }] },
    { _id: deterministicId('ia-BCS502'), course: courseByCode.BCS502._id, faculty: facCs2._id, department: 'CSE', semester: 5, section: 'A', academicYear: '2026-2027', assessmentType: 'theory', status: 'published', publishedBy: facCs2._id, publishedAt: new Date('2026-11-21T10:00:00Z'), entries: makeEntries(1), auditLog: [{ action: 'PUBLISHED_TO_STUDENTS', performedBy: facCs2._id, comments: 'Demo published sheet' }] },
    { _id: deterministicId('ia-BCS503'), course: courseByCode.BCS503._id, faculty: facCs3._id, department: 'CSE', semester: 5, section: 'A', academicYear: '2026-2027', assessmentType: 'theory', status: 'published', publishedBy: facCs3._id, publishedAt: new Date('2026-11-22T10:00:00Z'), entries: makeEntries(0), auditLog: [{ action: 'PUBLISHED_TO_STUDENTS', performedBy: facCs3._id, comments: 'Demo published sheet' }] },
    { _id: deterministicId('ia-BCS504'), course: courseByCode.BCS504._id, faculty: facCs1._id, department: 'CSE', semester: 5, section: 'A', academicYear: '2026-2027', assessmentType: 'theory', status: 'draft', entries: makeEntries(2), auditLog: [{ action: 'DRAFT_SAVED', performedBy: facCs1._id, comments: 'Demo draft sheet' }] },
  ];

  // 7. Fee Payments (8 — distinct per student)
  const feePackages = [
    { stu: allStudents[0], tuition: 196000, schol: 0, scholType: 'None', addl: 5000, paid: 201000, method: 'UPI', status: 'PAID' },
    { stu: allStudents[1], tuition: 196000, schol: 25000, scholType: 'SSP Karnataka', addl: 0, paid: 85000, method: 'UPI', status: 'PARTIALLY PAID' },
    { stu: allStudents[2], tuition: 45000, schol: 0, scholType: 'SNQ Quota', addl: 2500, paid: 47500, method: 'DEMAND_DRAFT', status: 'PAID' },
    { stu: allStudents[3], tuition: 196000, schol: 40000, scholType: 'Merit Waiver', addl: 0, paid: 56000, method: 'CASH', status: 'PARTIALLY PAID' },
    { stu: allStudents[4], tuition: 245000, schol: 0, scholType: 'Management Quota', addl: 10000, paid: 0, method: 'CASH', status: 'UNPAID' },
    { stu: allStudents[5], tuition: 180000, schol: 30000, scholType: 'Sports Concession', addl: 0, paid: 75000, method: 'NET_BANKING', status: 'PARTIALLY PAID' },
    { stu: allStudents[6], tuition: 192000, schol: 0, scholType: 'None', addl: 0, paid: 192000, method: 'UPI', status: 'PAID' },
    { stu: allStudents[7], tuition: 188000, schol: 20000, scholType: 'SSP Karnataka', addl: 0, paid: 0, method: 'CASH', status: 'UNPAID' },
  ];
  const feepayments = feePackages.map((fp, i) => {
    const netPayable = fp.tuition - fp.schol + fp.addl;
    const balancePending = netPayable - fp.paid;
    return {
      _id: deterministicId(`fee-${fp.stu.collegeId}`),
      student: fp.stu._id,
      studentName: fp.stu.name,
      collegeId: fp.stu.collegeId,
      department: fp.stu.department,
      semester: fp.stu.semester,
      academicYear: '2026-2027',
      receiptNumber: `DEMO-RCP-2026-${String(i + 1).padStart(3, '0')}`,
      totalTuitionFee: fp.tuition,
      scholarshipOrConcession: fp.schol,
      scholarshipType: fp.scholType,
      additionalCharges: fp.addl,
      additionalChargesReason: fp.addl > 0 ? 'Lab & infrastructure charges (Synthetic Demo Data)' : '',
      lateFeeCharged: 0,
      netPayable,
      amountPaid: fp.paid,
      balancePending,
      paymentStatus: fp.status,
      isIndividualAssignment: true,
      dueDate: due30,
      auditHistory: [{
        actionType: 'INDIVIDUAL_ASSIGN',
        previousTotalFee: 0, updatedTotalFee: fp.tuition,
        previousScholarship: 0, updatedScholarship: fp.schol,
        previousAdditionalCharges: 0, updatedAdditionalCharges: fp.addl,
        previousNetPayable: 0, updatedNetPayable: netPayable,
        modifiedBy: admin._id, modifiedByName: admin.name,
        reason: 'Initial synthetic demo fee package',
      }],
      transactions: fp.paid > 0 ? [{
        transactionId: `DEMO-TXN-${String(i + 1).padStart(4, '0')}`,
        amount: fp.paid,
        paymentMethod: fp.method,
        status: 'SUCCESS',
        recordedBy: admin._id,
        notes: 'Synthetic demo counter receipt',
      }] : [],
    };
  });

  // 8. Backlogs (2)
  const backlogs = [
    {
      _id: deterministicId('backlog-CS905-BCS304'),
      student: byKey['stu-cs5']._id, course: courseByCode.BCS304._id, department: 'CSE',
      semesterFailed: 3, academicYear: '2025-2026', examType: 'regular', status: 'active',
      attemptsCount: 1,
      attempts: [{ attemptNumber: 1, examMonthYear: 'Dec-2025', externalMarksSecured: 14, totalMarks: 32, grade: 'F', status: 'failed', remarks: 'Synthetic active arrear record' }],
      loggedBy: hodCse._id,
    },
    {
      _id: deterministicId('backlog-CS902-BCS304'),
      student: byKey['stu-cs2']._id, course: courseByCode.BCS304._id, department: 'CSE',
      semesterFailed: 3, academicYear: '2025-2026', examType: 'supplementary', status: 'cleared',
      attemptsCount: 2,
      attempts: [
        { attemptNumber: 1, examMonthYear: 'Dec-2025', externalMarksSecured: 15, totalMarks: 33, grade: 'F', status: 'failed' },
        { attemptNumber: 2, examMonthYear: 'Jun-2026', externalMarksSecured: 34, totalMarks: 58, grade: 'B', status: 'cleared' },
      ],
      clearedInSemester: 4, clearedDate: new Date('2026-07-15T00:00:00Z'), loggedBy: hodCse._id,
    },
  ];

  // 9. Notices (4)
  const notices = [
    { _id: deterministicId('notice-1'), title: 'Demo Exam Schedule Published (Synthetic Demo Data)', content: 'CSE Semester 5 and Sem 3 Arrear timetables are live for Dec 2026 / Jan 2027.', category: 'examination', priority: 'high', isPinned: true, targetRoles: ['student', 'faculty', 'hod'], targetDepartments: ['CSE'], targetSemesters: [5], publishedBy: admin._id, status: 'published', auditLog: [{ action: 'published', performedBy: admin._id, details: 'Demo circular' }] },
    { _id: deterministicId('notice-2'), title: 'CIE Internal Assessment Verification', content: 'Review published IA marks in portal.', category: 'academic', priority: 'normal', targetRoles: ['student'], targetDepartments: ['CSE'], targetSemesters: [5], publishedBy: hodCse._id, status: 'published', auditLog: [{ action: 'published', performedBy: hodCse._id }] },
    { _id: deterministicId('notice-3'), title: 'Campus Fee Counter Timings', content: 'Accounts desk open 9:30 AM - 4:00 PM on working days.', category: 'administrative', priority: 'normal', targetRoles: ['all'], targetDepartments: ['ALL'], publishedBy: admin._id, status: 'published', auditLog: [{ action: 'published', performedBy: admin._id }] },
    { _id: deterministicId('notice-4'), title: 'Department Draft Circular', content: 'Pending HOD signoff.', category: 'general', priority: 'low', targetRoles: ['faculty'], targetDepartments: ['CSE'], publishedBy: hodCse._id, status: 'draft', auditLog: [{ action: 'created', performedBy: hodCse._id }] },
  ];

  // 10. Events (2)
  const events = [
    {
      _id: deterministicId('event-1'),
      title: 'SDIT HackSprint 2026 (Demo Event)', description: '24-hour CSE department innovation hackathon.', category: 'hackathon',
      venue: 'SDIT Main Auditorium', startDate: new Date('2026-12-22T09:00:00Z'), endDate: new Date('2026-12-23T09:00:00Z'),
      registrationDeadline: new Date('2026-12-19T23:59:00Z'), maxCapacity: 100,
      targetDepartments: ['CSE'], coordinator: facCs1._id, status: 'published',
      registrations: [
        { student: cseStudents[0]._id, status: 'registered', teamName: 'AlphaBits' },
        { student: cseStudents[1]._id, status: 'registered', teamName: 'AlphaBits' },
      ],
    },
    {
      _id: deterministicId('event-2'),
      title: 'Cloud & DevOps Seminar (Demo Event)', description: 'Technical talk on modern deployment pipelines.', category: 'seminar',
      venue: 'CSE Seminar Hall', startDate: new Date('2027-01-10T10:00:00Z'), endDate: new Date('2027-01-10T13:00:00Z'),
      registrationDeadline: new Date('2027-01-08T18:00:00Z'), maxCapacity: 120,
      targetDepartments: ['CSE', 'ECE'], coordinator: facCs2._id, status: 'published',
      registrations: [{ student: cseStudents[2]._id, status: 'registered' }],
    },
  ];

  // 11. Materials (3 — paths isolated to demo filename convention inside uploads_demo/)
  const materials = [
    { _id: deterministicId('mat-1'), title: 'BCS501 Module 1 Notes (Demo)', course: courseByCode.BCS501._id, department: 'CSE', semester: 5, section: 'ALL', academicYear: '2026-2027', uploadedBy: facCs1._id, vtuModule: 1, category: 'lecture_notes', visibility: 'published', file: { fileName: 'demo_bcs501_mod1.pdf', originalName: 'BCS501_Module1_Demo.pdf', fileUrl: '/api/materials/download/demo_bcs501_mod1.pdf', fileSize: 1024, mimeType: 'application/pdf' } },
    { _id: deterministicId('mat-2'), title: 'BCS502 TCP/IP Notes (Demo)', course: courseByCode.BCS502._id, department: 'CSE', semester: 5, section: 'ALL', academicYear: '2026-2027', uploadedBy: facCs2._id, vtuModule: 2, category: 'lecture_notes', visibility: 'published', file: { fileName: 'demo_bcs502_mod2.pdf', originalName: 'BCS502_Module2_Demo.pdf', fileUrl: '/api/materials/download/demo_bcs502_mod2.pdf', fileSize: 1024, mimeType: 'application/pdf' } },
    { _id: deterministicId('mat-3'), title: 'BCS503 Normalization Guide (Demo)', course: courseByCode.BCS503._id, department: 'CSE', semester: 5, section: 'ALL', academicYear: '2026-2027', uploadedBy: facCs3._id, vtuModule: 3, category: 'question_bank', visibility: 'published', file: { fileName: 'demo_bcs503_mod3.pdf', originalName: 'BCS503_Module3_Demo.pdf', fileUrl: '/api/materials/download/demo_bcs503_mod3.pdf', fileSize: 1024, mimeType: 'application/pdf' } },
  ];

  // 12. Assignments (2)
  const assign1Id = deterministicId('assign-1');
  const assign2Id = deterministicId('assign-2');
  const assignments = [
    { _id: assign1Id, title: 'Assignment 1: SDLC Case Study (Demo)', description: 'Compare agile and waterfall models on an ERP system.', course: courseByCode.BCS501._id, department: 'CSE', semester: 5, section: 'A', academicYear: '2026-2027', faculty: facCs1._id, dueDate: new Date('2026-12-01T18:00:00Z'), maxMarks: 10, status: 'published', category: 'cie_assignment_1' },
    { _id: assign2Id, title: 'Assignment 2: BCNF Normalization (Demo)', description: 'Decompose given relational schema to 3NF and BCNF.', course: courseByCode.BCS503._id, department: 'CSE', semester: 5, section: 'A', academicYear: '2026-2027', faculty: facCs3._id, dueDate: new Date('2026-12-20T18:00:00Z'), maxMarks: 10, status: 'published', category: 'cie_assignment_2' },
  ];

  // 13. Submissions (3)
  const submissions = [
    { _id: deterministicId('sub-1'), assignment: assign1Id, student: cseStudents[0]._id, textContent: 'Submitted SDLC comparative report (Demo).', status: 'graded', isLate: false, marksObtained: 9, feedback: 'Well structured.', gradedBy: facCs1._id, gradedAt: new Date('2026-11-28T10:00:00Z') },
    { _id: deterministicId('sub-2'), assignment: assign1Id, student: cseStudents[1]._id, textContent: 'Submitted agile case study (Demo).', status: 'graded', isLate: false, marksObtained: 8, feedback: 'Good coverage.', gradedBy: facCs1._id, gradedAt: new Date('2026-11-29T10:00:00Z') },
    { _id: deterministicId('sub-3'), assignment: assign2Id, student: cseStudents[2]._id, textContent: 'Pending faculty review (Demo).', status: 'submitted', isLate: false },
  ];

  // 14. Exam Schedules (3 — exact approved dates, explicitly labelled synthetic demo data)
  const MORNING = 'Morning (9:30 AM - 12:30 PM)';
  const AFTERNOON = 'Afternoon (2:00 PM - 5:00 PM)';
  const sem5Slots = [
    { course: courseByCode.BCS501._id, examDate: new Date('2026-12-07T00:00:00.000Z'), sessionTime: MORNING, maxMarks: 100, examBlock: 'SDIT Block A (Synthetic Demo Data)' },
    { course: courseByCode.BCS502._id, examDate: new Date('2026-12-09T00:00:00.000Z'), sessionTime: AFTERNOON, maxMarks: 100, examBlock: 'SDIT Block A (Synthetic Demo Data)' },
    { course: courseByCode.BCS503._id, examDate: new Date('2026-12-11T00:00:00.000Z'), sessionTime: MORNING, maxMarks: 100, examBlock: 'SDIT Block A (Synthetic Demo Data)' },
    { course: courseByCode.BCS504._id, examDate: new Date('2026-12-14T00:00:00.000Z'), sessionTime: AFTERNOON, maxMarks: 100, examBlock: 'SDIT Block A (Synthetic Demo Data)' },
    { course: courseByCode.BCSL505._id, examDate: new Date('2026-12-16T00:00:00.000Z'), sessionTime: MORNING, maxMarks: 100, examBlock: 'CSE Lab Wing (Synthetic Demo Data)' },
  ];
  const sem3ArrearSlots = [
    { course: courseByCode.BCS304._id, examDate: new Date('2026-12-18T00:00:00.000Z'), sessionTime: AFTERNOON, maxMarks: 100, examBlock: 'SDIT Block B Arrear Hall (Synthetic Demo Data)' },
  ];
  const eceSem5Slots = [
    { course: courseByCode.BEC501._id, examDate: new Date('2027-01-05T00:00:00.000Z'), sessionTime: MORNING, maxMarks: 100, examBlock: 'ECE Block (Synthetic Demo Data)' },
    { course: courseByCode.BEC502._id, examDate: new Date('2027-01-07T00:00:00.000Z'), sessionTime: AFTERNOON, maxMarks: 100, examBlock: 'ECE Block (Synthetic Demo Data)' },
  ];
  const examschedules = [
    { _id: deterministicId('es-CSE-5'), examSession: 'Dec 2026 / Jan 2027', academicYear: '2026-2027', department: 'CSE', semester: 5, status: 'published', slots: sem5Slots, publishedBy: admin._id },
    { _id: deterministicId('es-CSE-3'), examSession: 'Dec 2026 / Jan 2027', academicYear: '2026-2027', department: 'CSE', semester: 3, status: 'published', slots: sem3ArrearSlots, publishedBy: admin._id },
    { _id: deterministicId('es-ECE-5'), examSession: 'Dec 2026 / Jan 2027', academicYear: '2026-2027', department: 'ECE', semester: 5, status: 'draft', slots: eceSem5Slots, publishedBy: admin._id },
  ];

  // 15. Exam Registrations (6 — 5 issued, 1 draft; CS905 links BCS304 to CSE Sem 3 slot)
  const buildRegSubjects = (includeArrear) => {
    const reg = sem5Slots.map((slot) => {
      const course = courses.find((c) => String(c._id) === String(slot.course));
      return { course: course._id, courseCode: course.code, courseName: course.name, isBacklog: false, examDate: slot.examDate, sessionTime: slot.sessionTime };
    });
    if (includeArrear) {
      const arSlot = sem3ArrearSlots[0];
      const arCourse = courseByCode.BCS304;
      reg.push({ course: arCourse._id, courseCode: arCourse.code, courseName: arCourse.name, isBacklog: true, examDate: arSlot.examDate, sessionTime: arSlot.sessionTime });
    }
    return reg;
  };
  const examregistrations = cseStudents.map((stu, idx) => {
    const isDraft = idx === 5; // CS906 = draft
    const isBoth = idx === 4;  // CS905 = active BCS304 arrear
    return {
      _id: deterministicId(`reg-${stu.collegeId}`),
      student: stu._id,
      examSession: 'Dec 2026 / Jan 2027',
      semester: 5,
      department: 'CSE',
      registrationType: isBoth ? 'both' : 'regular',
      hallTicketNumber: `HT26-CSES5-${stu.collegeId}`,
      hallTicketIssued: !isDraft,
      subjects: buildRegSubjects(isBoth),
      revaluationRequests: idx === 0 ? [{ course: courseByCode.BCS503._id, feePaid: 500, status: 'pending', remarks: 'Demo scrutiny check' }] : [],
    };
  });

  // 16. Semester Results (5 of 6 CSE students: 4 published, 1 draft, CS906 no result)
  const resultProfiles = [
    { stu: cseStudents[0], sgpa: 9.0, cgpa: 8.85, cls: 'FIRST CLASS WITH DISTINCTION', published: true, see: [45, 44, 46, 42, 47], res: 'PASS' },
    { stu: cseStudents[1], sgpa: 8.2, cgpa: 8.05, cls: 'FIRST CLASS WITH DISTINCTION', published: true, see: [40, 39, 41, 38, 42], res: 'PASS' },
    { stu: cseStudents[2], sgpa: 7.5, cgpa: 7.45, cls: 'FIRST CLASS', published: true, see: [36, 35, 37, 34, 40], res: 'PASS' },
    { stu: cseStudents[3], sgpa: 8.4, cgpa: 8.3, cls: 'FIRST CLASS WITH DISTINCTION', published: true, see: [41, 40, 42, 39, 44], res: 'PASS' },
    { stu: cseStudents[4], sgpa: 6.2, cgpa: 6.4, cls: 'SECOND CLASS', published: false, see: [28, 30, 29, 27, 35], res: 'PASS' },
  ];
  const sem5Courses = [courseByCode.BCS501, courseByCode.BCS502, courseByCode.BCS503, courseByCode.BCS504, courseByCode.BCSL505];
  const gradeFor = (tot) => (tot >= 90 ? ['O', 10] : tot >= 80 ? ['A+', 9] : tot >= 70 ? ['A', 8] : tot >= 60 ? ['B+', 7] : tot >= 50 ? ['B', 6] : ['P', 4]);
  const semesterresults = resultProfiles.map((rp) => ({
    _id: deterministicId(`res-${rp.stu.collegeId}-sem5`),
    student: rp.stu._id,
    semester: 5,
    department: 'CSE',
    examSession: 'Dec 2026 / Jan 2027',
    academicYear: '2026-2027',
    subjects: sem5Courses.map((c, cIdx) => {
      const internal = 40;
      const external = rp.see[cIdx];
      const total = internal + external;
      const [g, gp] = gradeFor(total);
      return { course: c._id, code: c.code, name: c.name, credits: c.credits, internalMarks: internal, externalMarks: external, totalMarks: total, grade: g, gradePoints: gp, result: rp.res };
    }),
    totalCreditsRegistered: 17,
    totalCreditsEarned: 17,
    sgpa: rp.sgpa,
    cgpa: rp.cgpa,
    classAwarded: rp.cls,
    published: rp.published,
  }));

  // 17. Notifications (10 — valid synthetic recipients + unique dedupKeys)
  const notifications = [
    ...cseStudents.map((stu, i) => ({
      _id: deterministicId(`notif-n1-${stu.collegeId}`),
      recipient: stu._id, sender: admin._id, title: 'Exam Schedule Live (Demo)', message: 'CSE Sem 5 timetable published.',
      type: 'notice', notice: notices[0]._id, isRead: i < 2, dedupKey: `demo-notice1-${stu.collegeId}`,
    })),
    ...cseStudents.slice(0, 4).map((stu) => ({
      _id: deterministicId(`notif-a2-${stu.collegeId}`),
      recipient: stu._id, sender: facCs3._id, title: 'New DBMS Assignment (Demo)', message: 'Submit Assignment 2 before deadline.',
      type: 'assignment', assignment: assign2Id, isRead: false, dedupKey: `demo-assign2-${stu.collegeId}`,
    })),
  ];

  return {
    users, courses, feestructures, timetables, attendances, internalassessments,
    feepayments, backlogs, notices, events, materials, assignments, submissions,
    examschedules, examregistrations, semesterresults, notifications,
  };
};

/**
 * Pure offline dry-run verification against Mongoose schemas (zero Atlas connections or writes).
 */
const validateDemoDataset = (dataset) => {
  const errors = [];
  const counts = {};

  for (const [col, expected] of Object.entries(EXPECTED_COUNTS)) {
    const actual = Array.isArray(dataset[col]) ? dataset[col].length : -1;
    counts[col] = actual;
    if (actual !== expected) {
      errors.push(`Count mismatch on ${col}: expected ${expected}, got ${actual}`);
    }
  }

  // Validate every document via schema rules without touching any DB
  const tempConn = mongoose.createConnection();
  const models = {};
  for (const [name, schema] of MODEL_SPECS) {
    models[name] = tempConn.model(name, schema);
  }
  const mapColToModel = {
    users: models.User, courses: models.Course, feestructures: models.FeeStructure,
    timetables: models.Timetable, attendances: models.Attendance, internalassessments: models.InternalAssessment,
    feepayments: models.FeePayment, backlogs: models.Backlog, notices: models.Notice,
    events: models.Event, materials: models.Material, assignments: models.Assignment,
    submissions: models.Submission, examschedules: models.ExamSchedule,
    examregistrations: models.ExamRegistration, semesterresults: models.SemesterResult,
    notifications: models.Notification,
  };

  for (const [col, docs] of Object.entries(dataset)) {
    const Model = mapColToModel[col];
    docs.forEach((doc, idx) => {
      const m = new Model(doc);
      const err = m.validateSync();
      if (err) {
        errors.push(`Schema error ${col}[${idx}]: ${err.message}`);
      }
    });
  }

  return { valid: errors.length === 0, counts, errors };
};

const assertStrictDemoWriteTarget = (conn) => {
  assertDemoDatabaseConnection(conn);
  if (conn?.name !== DEMO_DB_NAME || conn?.db?.databaseName !== DEMO_DB_NAME) {
    throw new Error(
      `STRICT DEMO WRITE GUARD ABORTED: name="${conn?.name || 'missing'}", databaseName="${conn?.db?.databaseName || 'missing'}"`
    );
  }
};

/**
 * Guarded, idempotent seeder for Phase 9 execution ONLY.
 * Never mutates test, never uses default mongoose models, stops if unexpected records exist.
 */
const seedCampus360Demo = async ({
  envPath = path.join(SERVER_DIR, '.env'),
  demoPassword = process.env.DEMO_SEED_PASSWORD,
  mongooseLib = mongoose,
  rawUri,
} = {}) => {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Demo seeder seedCampus360Demo() is disabled when NODE_ENV=production.');
  }
  const fileEnv = fs.existsSync(envPath) ? dotenv.parse(fs.readFileSync(envPath)) : {};
  const demoUri = deriveDemoMongoUri(rawUri || process.env.MONGODB_URI || fileEnv.MONGODB_URI);

  const conn = await mongooseLib.createConnection(demoUri, { serverSelectionTimeoutMS: 8000 }).asPromise();
  try {
    assertStrictDemoWriteTarget(conn);
    const models = bindDemoModels(conn);
    const dataset = buildDemoDataset({
      passwordProvider: () => demoPassword || crypto.randomBytes(12).toString('base64url'),
    });

    const validation = validateDemoDataset(dataset);
    if (!validation.valid) {
      throw new Error(`Demo manifest validation failed: ${validation.errors.join(' | ')}`);
    }

    // Stop if unexpected records exist rather than overwriting or deleting
    const existingUserEmails = new Set(
      (await models.User.find({}).select('email -_id').lean()).map((u) => u.email)
    );
    const plannedEmails = new Set(dataset.users.map((u) => u.email));
    for (const email of existingUserEmails) {
      if (!plannedEmails.has(email)) {
        throw new Error(`Unexpected non-manifest user "${email}" exists in ${DEMO_DB_NAME}. Aborting.`);
      }
    }

    const existingCount = await models.User.countDocuments();
    if (existingCount === dataset.users.length) {
      return { status: 'already_seeded', database: conn.name, counts: EXPECTED_COUNTS };
    }
    if (existingCount > 0 && existingCount < dataset.users.length) {
      throw new Error(`Partial seed state detected in ${DEMO_DB_NAME} (${existingCount} users). Run controlled rollback first.`);
    }

    // Topological insertion using .create() on users & internalassessments so pre-save hooks run
    const writeOps = [
      async () => { for (const u of dataset.users) { assertStrictDemoWriteTarget(conn); await models.User.create(u); } },
      async () => models.Course.insertMany(dataset.courses),
      async () => models.FeeStructure.insertMany(dataset.feestructures),
      async () => models.Timetable.insertMany(dataset.timetables),
      async () => models.Attendance.insertMany(dataset.attendances),
      async () => { for (const ia of dataset.internalassessments) { assertStrictDemoWriteTarget(conn); await models.InternalAssessment.create(ia); } },
      async () => models.FeePayment.insertMany(dataset.feepayments),
      async () => models.Backlog.insertMany(dataset.backlogs),
      async () => models.Notice.insertMany(dataset.notices),
      async () => models.Event.insertMany(dataset.events),
      async () => models.Material.insertMany(dataset.materials),
      async () => models.Assignment.insertMany(dataset.assignments),
      async () => { for (const sub of dataset.submissions) { assertStrictDemoWriteTarget(conn); await models.Submission.create(sub); } },
      async () => models.ExamSchedule.insertMany(dataset.examschedules),
      async () => models.ExamRegistration.insertMany(dataset.examregistrations),
      async () => models.SemesterResult.insertMany(dataset.semesterresults),
      async () => models.Notification.insertMany(dataset.notifications),
    ];
    for (const op of writeOps) {
      assertStrictDemoWriteTarget(conn);
      await op();
    }

    return { status: 'seeded', database: conn.name, counts: EXPECTED_COUNTS };
  } finally {
    await conn.close();
  }
};

module.exports = {
  EXPECTED_COUNTS,
  deterministicId,
  bindDemoModels,
  buildDemoDataset,
  validateDemoDataset,
  seedCampus360Demo,
};
