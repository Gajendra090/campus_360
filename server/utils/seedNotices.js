const fs = require('fs');
const path = require('path');
const User = require('../models/User');
const Notice = require('../models/Notice');
const Notification = require('../models/Notification');
const { UPLOADS_BASE_DIR } = require('../middleware/uploadMiddleware');

/**
 * Helper to generate a valid minimal PDF buffer
 */
function createPdfBuffer(title, content) {
  const contentStream = `BT /F1 12 Tf 50 750 Td (${title}) Tj 0 -25 Td (${content}) Tj ET`;
  const streamLength = Buffer.byteLength(contentStream);

  const pdf = `%PDF-1.4
1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj
2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj
3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj
4 0 obj << /Length ${streamLength} >>
stream
${contentStream}
endstream
endobj
5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj
xref
0 6
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000244 00000 n 
0000000300 00000 n 
trailer << /Size 6 /Root 1 0 R >>
startxref
368
%%EOF`;

  return Buffer.from(pdf);
}

/**
 * Seeds realistic college notices and in-app notifications for SDIT Mangalore
 */
async function seedNoticesData() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Development seedNoticesData() is disabled when NODE_ENV=production.');
  }
  console.log('🌱 Starting Module 8 Seed Process: Circulars & Notifications...');

  const noticesDir = path.join(UPLOADS_BASE_DIR, 'notices');
  if (!fs.existsSync(noticesDir)) {
    fs.mkdirSync(noticesDir, { recursive: true });
  }

  // 1. Identify primary publishers and students
  const admin = await User.findOne({ role: 'admin' });
  const cseHod = await User.findOne({ email: 'hod.cse@sdit.ac.in' });
  const facultyAnitha = await User.findOne({ email: 'anitha.faculty@sdit.ac.in' });
  const studentRahul = await User.findOne({ email: 'rahul.student@sdit.ac.in' });
  const studentDemoTwo = await User.findOne({ email: 'student001@example.test' });

  if (!admin || !cseHod || !facultyAnitha || !studentRahul || !studentDemoTwo) {
    throw new Error('Required college users not found. Please ensure initial user seeding is complete.');
  }

  console.log('👥 Target actors identified for notice publishing and alerts.');

  // 2. Prepare sample circular documents on disk
  const samplePdfs = [
    {
      fileName: 'DC_DK_Rain_Holiday_Order_2026.pdf',
      originalName: 'DC_DK_Rain_Holiday_Order.pdf',
      title: 'Dakshina Kannada District Administration Rain Order',
      content: 'Official holiday declaration due to red alert in coastal Karnataka.',
    },
    {
      fileName: 'VTU_Exam_TimeTable_NovDec2026.pdf',
      originalName: 'VTU_Exam_TimeTable_NovDec2026.pdf',
      title: 'VTU Belagavi Odd Semester Examination Timetable',
      content: 'Official VTU Belagavi schedule for 5th semester B.E. theory examinations.',
    },
    {
      fileName: 'Infosys_Campus_Hiring_Guidelines_2026.pdf',
      originalName: 'Infosys_Campus_Hiring_Guidelines.pdf',
      title: 'Infosys Special Specialist Programmer Recruitment',
      content: 'Placement brochure and eligibility guidelines for 2026 graduating batch.',
    },
    {
      fileName: 'Sambhrama2026_Fest_Rulebook.pdf',
      originalName: 'Sambhrama2026_Fest_Rulebook.pdf',
      title: 'SAMBHRAMA 2026 Cultural Fest Rulebook',
      content: 'Rules, event categories, and registrations for annual cultural day.',
    },
  ];

  samplePdfs.forEach((p) => {
    const diskPath = path.join(noticesDir, p.fileName);
    if (!fs.existsSync(diskPath)) {
      fs.writeFileSync(diskPath, createPdfBuffer(p.title, p.content));
    }
  });
  console.log('📄 Sample circular PDF documents verified in uploads/notices directory.');

  // 3. Define Realistic Notices
  const noticesToSeed = [
    // 1. Urgent Weather / Emergency Notice
    {
      title: '🔴 URGENT: Declaration of Holiday Due to Heavy Incessant Rain',
      content:
        'As per the directives issued by the Deputy Commissioner, Dakshina Kannada District, a holiday has been declared for all colleges on account of the Red Alert and continuous heavy downpour in the coastal region. All scheduled classes and internal assessments stand postponed. Revised dates will be announced shortly.',
      category: 'urgent_alert',
      priority: 'urgent',
      isPinned: true,
      targetRoles: ['all'],
      targetDepartments: ['ALL'],
      targetSemesters: [],
      targetSections: ['ALL'],
      publishedBy: admin._id,
      status: 'published',
      publishedAt: new Date(),
      effectiveDate: new Date(),
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
      attachments: [
        {
          fileName: 'DC_DK_Rain_Holiday_Order_2026.pdf',
          originalName: 'DC_DK_Rain_Holiday_Order.pdf',
          fileUrl: '/api/notices/download/DC_DK_Rain_Holiday_Order_2026.pdf',
          fileSize: 18450,
          mimeType: 'application/pdf',
        },
      ],
    },

    // 2. VTU Examination Schedule Notice
    {
      title: 'VTU Belagavi: Official Notification on 5th & 7th Semester B.E. Examinations',
      content:
        'Visvesvaraya Technological University (VTU), Belagavi has released the schedule for the upcoming 5th and 7th semester B.E. examinations for the 2026-2027 academic session. Students must verify their Form-A eligibility and complete examination fee submission at the college finance office on or before the prescribed due date.',
      category: 'examination',
      priority: 'high',
      isPinned: true,
      targetRoles: ['student', 'faculty', 'hod'],
      targetDepartments: ['ALL'],
      targetSemesters: [5, 7],
      targetSections: ['ALL'],
      publishedBy: admin._id,
      status: 'published',
      publishedAt: new Date(Date.now() - 24 * 60 * 60 * 1000), // 1 day ago
      effectiveDate: new Date(),
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
      attachments: [
        {
          fileName: 'VTU_Exam_TimeTable_NovDec2026.pdf',
          originalName: 'VTU_Exam_TimeTable_NovDec2026.pdf',
          fileUrl: '/api/notices/download/VTU_Exam_TimeTable_NovDec2026.pdf',
          fileSize: 24500,
          mimeType: 'application/pdf',
        },
      ],
    },

    // 3. Campus Recruitment Drive Announcement
    {
      title: 'Campus Recruitment Drive 2026-2027: Infosys Technologies & TCS Digital',
      content:
        'Department of Training & Placement is pleased to announce the upcoming on-campus recruitment drive for 2026-2027 by Infosys (Specialist Programmer & Digital Specialist Engineer roles) and TCS Digital. Eligible students with CGPA 6.50 and above across CSE, ISE, AIML, and ECE branches must register on the placement portal.',
      category: 'placement',
      priority: 'high',
      isPinned: false,
      targetRoles: ['student'],
      targetDepartments: ['CSE', 'ISE', 'AIML', 'ECE'],
      targetSemesters: [5, 7],
      targetSections: ['ALL'],
      publishedBy: admin._id,
      status: 'published',
      publishedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), // 2 days ago
      effectiveDate: new Date(),
      expiresAt: new Date(Date.now() + 20 * 24 * 60 * 60 * 1000),
      attachments: [
        {
          fileName: 'Infosys_Campus_Hiring_Guidelines_2026.pdf',
          originalName: 'Infosys_Campus_Hiring_Guidelines.pdf',
          fileUrl: '/api/notices/download/Infosys_Campus_Hiring_Guidelines_2026.pdf',
          fileSize: 22000,
          mimeType: 'application/pdf',
        },
      ],
    },

    // 4. Cultural Fest Announcement
    {
      title: '🎉 SAMBHRAMA 2026 — Annual National Level Cultural & Technical Fest',
      content:
        'Shree Devi Institute of Technology invites all students, faculty members, and departments to participate in "SAMBHRAMA 2026". The two-day extravaganza features dance battles, battle of bands, hackathons, robo-wars, and an open-air musical night. Auditions for college teams start this week in the college auditorium.',
      category: 'event',
      priority: 'normal',
      isPinned: false,
      targetRoles: ['all'],
      targetDepartments: ['ALL'],
      targetSemesters: [],
      targetSections: ['ALL'],
      publishedBy: admin._id,
      status: 'published',
      publishedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      effectiveDate: new Date(),
      expiresAt: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000),
      attachments: [
        {
          fileName: 'Sambhrama2026_Fest_Rulebook.pdf',
          originalName: 'Sambhrama2026_Fest_Rulebook.pdf',
          fileUrl: '/api/notices/download/Sambhrama2026_Fest_Rulebook.pdf',
          fileSize: 19800,
          mimeType: 'application/pdf',
        },
      ],
    },

    // 5. Departmental Symposium Notice
    {
      title: "Department of CSE: 'INFOTSAV 2026' National Technical Symposium & Hackathon",
      content:
        'The Department of Computer Science & Engineering is organizing "INFOTSAV 2026", a 24-hour national hackathon focused on AI and Full-Stack Engineering. Cash prizes worth Rs. 50,000 to be won. Teams must register with Prof. Anitha Shenoy or the CSE Student Council by Friday.',
      category: 'academic',
      priority: 'normal',
      isPinned: false,
      targetRoles: ['student', 'faculty'],
      targetDepartments: ['CSE', 'ISE', 'AIML'],
      targetSemesters: [5],
      targetSections: ['ALL'],
      publishedBy: cseHod._id,
      status: 'published',
      publishedAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000),
      effectiveDate: new Date(),
      expiresAt: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
    },

    // 6. Class-Specific Section A Lab Rescheduling Notice
    {
      title: 'CSE Sem 5 Sec A: DBMS & Network Laboratory Schedule Update',
      content:
        'This is to inform all students of CSE 5th Semester Section A that the Database Management Systems (21CSL55) and Computer Networks laboratory sessions for Friday afternoon will commence at 2:00 PM in Lab 3. Please bring updated lab records with Module 1-3 experiment signatures.',
      category: 'academic',
      priority: 'normal',
      isPinned: false,
      targetRoles: ['student'],
      targetDepartments: ['CSE'],
      targetSemesters: [5],
      targetSections: ['A'],
      publishedBy: facultyAnitha._id,
      status: 'published',
      publishedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
      effectiveDate: new Date(),
      expiresAt: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
    },

    // 7. Administrative Circular
    {
      title: 'Administrative Circular: VTU Examination Registration & Lab Journal Endorsement',
      content:
        'All engineering students are required to verify their subject codes and attendance records before final submission of VTU Examination applications. Lab journals must be duly signed by course instructors and endorsed by respective Heads of Departments by 10th of this month.',
      category: 'administrative',
      priority: 'low',
      isPinned: false,
      targetRoles: ['student'],
      targetDepartments: ['ALL'],
      targetSemesters: [],
      targetSections: ['ALL'],
      publishedBy: admin._id,
      status: 'published',
      publishedAt: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000),
      effectiveDate: new Date(),
      expiresAt: new Date(Date.now() + 12 * 24 * 60 * 60 * 1000),
    },

    // 8. Past / Archived Notice
    {
      title: 'Past Notice: Pre-CIE Orientation Session for CSE Students',
      content:
        'An orientation session covering VTU Best-of-Two assessment calculation and CIE Form-A verification was conducted in the Seminar Hall.',
      category: 'academic',
      priority: 'low',
      isPinned: false,
      targetRoles: ['student'],
      targetDepartments: ['CSE'],
      targetSemesters: [5],
      targetSections: ['ALL'],
      publishedBy: cseHod._id,
      status: 'archived',
      publishedAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
      effectiveDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
      expiresAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000), // expired 10 days ago
    },
  ];

  let seededNoticesCount = 0;
  const createdNoticeDocs = [];

  for (const nData of noticesToSeed) {
    let notice = await Notice.findOne({ title: nData.title });
    if (!notice) {
      notice = new Notice(nData);
      await notice.save();
      seededNoticesCount++;
    } else {
      // Update fields idempotently
      Object.assign(notice, nData);
      await notice.save();
    }
    createdNoticeDocs.push(notice);
  }

  console.log(`📢 Circulars verified: ${createdNoticeDocs.length} total notices (${seededNoticesCount} newly created).`);

  // 4. Seed Realistic Notifications for Students
  const notificationsToSeed = [
    {
      recipient: studentRahul._id,
      sender: admin._id,
      title: 'Notice: 🔴 URGENT: Declaration of Holiday Due to Heavy Rain',
      message: 'District Administration has declared a holiday for colleges tomorrow due to incessant heavy rain.',
      type: 'urgent_alert',
      notice: createdNoticeDocs[0]._id,
      link: '/notices',
      isRead: false,
      dedupKey: `seed_notif_rain_holiday_${studentRahul._id}`,
    },
    {
      recipient: studentRahul._id,
      sender: admin._id,
      title: 'Notice: VTU Belagavi Odd Semester Exam Schedule',
      message: 'VTU examination dates and Form-A registration deadlines are now available on the notice board.',
      type: 'notice',
      notice: createdNoticeDocs[1]._id,
      link: '/notices',
      isRead: false,
      dedupKey: `seed_notif_vtu_exam_${studentRahul._id}`,
    },
    {
      recipient: studentRahul._id,
      sender: cseHod._id,
      title: "Notice: Department of CSE: 'INFOTSAV 2026' Hackathon",
      message: 'Registrations are open for the 24-Hour AI & Full-Stack Hackathon with cash prizes worth Rs. 50,000.',
      type: 'notice',
      notice: createdNoticeDocs[4]._id,
      link: '/notices',
      isRead: true,
      readAt: new Date(Date.now() - 12 * 60 * 60 * 1000),
      dedupKey: `seed_notif_infotsav_${studentRahul._id}`,
    },
    {
      recipient: studentRahul._id,
      sender: facultyAnitha._id,
      title: 'Assignment Evaluated: Normalization 3NF/BCNF',
      message: 'Prof. Anitha Shenoy has evaluated your DBMS assignment submission. Marks Awarded: 19.0 / 20.0.',
      type: 'assignment',
      link: '/assignments',
      isRead: true,
      readAt: new Date(Date.now() - 24 * 60 * 60 * 1000),
      dedupKey: `seed_notif_dbms_graded_${studentRahul._id}`,
    },

    // Notifications for Synthetic Student 2
    {
      recipient: studentDemoTwo._id,
      sender: admin._id,
      title: 'Notice: 🔴 URGENT: Declaration of Holiday Due to Heavy Rain',
      message: 'District Administration has declared a holiday for colleges tomorrow due to incessant heavy rain.',
      type: 'urgent_alert',
      notice: createdNoticeDocs[0]._id,
      link: '/notices',
      isRead: false,
      dedupKey: `seed_notif_rain_holiday_${studentDemoTwo._id}`,
    },
    {
      recipient: studentDemoTwo._id,
      sender: admin._id,
      title: 'Notice: Campus Recruitment Drive 2026-2027: Infosys & TCS',
      message: 'Placement registration is open for eligible students. Please verify your CGPA on the portal.',
      type: 'notice',
      notice: createdNoticeDocs[2]._id,
      link: '/notices',
      isRead: false,
      dedupKey: `seed_notif_infosys_drive_${studentDemoTwo._id}`,
    },
  ];

  let seededNotifCount = 0;
  for (const notifData of notificationsToSeed) {
    let notif = await Notification.findOne({
      recipient: notifData.recipient,
      dedupKey: notifData.dedupKey,
    });
    if (!notif) {
      notif = new Notification(notifData);
      await notif.save();
      seededNotifCount++;
    } else {
      Object.assign(notif, notifData);
      await notif.save();
    }
  }

  console.log(`🔔 Notifications verified: ${notificationsToSeed.length} notifications (${seededNotifCount} newly created).`);
  console.log('✨ Module 8 Seed Process completed successfully.');

  return {
    noticesCount: createdNoticeDocs.length,
    notificationsCount: notificationsToSeed.length,
  };
}

if (require.main === module) {
  require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
  const mongoose = require('mongoose');
  mongoose
    .connect(process.env.MONGODB_URI)
    .then(async () => {
      console.log('Connected to MongoDB Atlas for manual seed execution.');
      await seedNoticesData();
      await mongoose.disconnect();
      console.log('MongoDB connection closed.');
    })
    .catch((err) => {
      console.error('Seed execution error:', err);
      process.exit(1);
    });
}

module.exports = { seedNoticesData };
