const fs = require('fs');
const path = require('path');
const User = require('../models/User');
const Course = require('../models/Course');
const Material = require('../models/Material');
const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const { UPLOADS_BASE_DIR } = require('../middleware/uploadMiddleware');

/**
 * Generates a valid minimal PDF buffer with embedded text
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
 * Seeds realistic study materials, assignments, and student submissions for CSE Sem 5
 */
async function seedMaterialsData() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Development seedMaterialsData() is disabled when NODE_ENV=production.');
  }
  console.log('🌱 Starting Module 7 Seed Process: Study Materials & Assignments...');

  // Ensure directories exist
  const materialsDir = path.join(UPLOADS_BASE_DIR, 'materials');
  const assignmentsDir = path.join(UPLOADS_BASE_DIR, 'assignments');
  const submissionsDir = path.join(UPLOADS_BASE_DIR, 'submissions');
  [materialsDir, assignmentsDir, submissionsDir].forEach((dir) => {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  });

  // 1. Fetch Actors
  const facultyAnitha = await User.findOne({ email: 'anitha.faculty@sdit.ac.in' });
  const studentRahul = await User.findOne({ email: 'rahul.student@sdit.ac.in' });
  const studentDemoTwo = await User.findOne({ email: 'student001@example.test' });

  if (!facultyAnitha || !studentRahul || !studentDemoTwo) {
    throw new Error('Required seed users (faculty, student1, student2) not found in DB.');
  }

  // 2. Fetch Courses
  const dbmsCourse = await Course.findOne({ code: '21CS53' });
  const cnCourse = await Course.findOne({ code: '21CS52' });
  const automataCourse = await Course.findOne({ code: '21CS54' });
  const dbmsLabCourse = await Course.findOne({ code: '21CSL55' });

  if (!dbmsCourse || !cnCourse || !automataCourse) {
    throw new Error('Required CSE Sem 5 courses not found in DB.');
  }

  // 3. Clean up previously seeded demo materials, assignments & submissions
  await Material.deleteMany({ academicYear: '2026-2027', department: 'CSE', semester: 5 });
  const oldAssignments = await Assignment.find({ academicYear: '2026-2027', department: 'CSE', semester: 5 });
  const oldAssignIds = oldAssignments.map((a) => a._id);
  await Submission.deleteMany({ assignment: { $in: oldAssignIds } });
  await Assignment.deleteMany({ _id: { $in: oldAssignIds } });

  console.log('🧹 Purged previous Module 7 seed entries.');

  // Helper to save a file to disk
  const saveDiskFile = (dir, filename, title, content) => {
    const filePath = path.join(dir, filename);
    const buf = createPdfBuffer(title, content);
    fs.writeFileSync(filePath, buf);
    return {
      fileName: filename,
      fileSize: buf.length,
      mimeType: 'application/pdf',
    };
  };

  // -------------------------------------------------------------
  // Seed Study Materials
  // -------------------------------------------------------------
  const materialsToSeed = [
    // DBMS Materials (Modules 1 - 5 + Question Bank)
    {
      title: 'VTU Module 1 Notes: Relational Model & ER Diagrams',
      description: 'Entity-Relationship modeling, weak entities, mapping ER to relational schemas.',
      course: dbmsCourse._id,
      department: 'CSE',
      semester: 5,
      section: 'ALL',
      academicYear: '2026-2027',
      uploadedBy: facultyAnitha._id,
      vtuModule: 1,
      category: 'lecture_notes',
      diskName: 'DBMS_Module1_ER_Relational_Notes.pdf',
      origName: '21CS53_Module1_ER_Diagrams.pdf',
      fileDesc: 'VTU 21CS53 DBMS Module 1: ER Concepts & Relational Schema',
    },
    {
      title: 'VTU Module 2 Notes: SQL Queries, Triggers & Views',
      description: 'SQL DDL, DML, complex joins, nested subqueries, views, triggers, and assertions.',
      course: dbmsCourse._id,
      department: 'CSE',
      semester: 5,
      section: 'ALL',
      academicYear: '2026-2027',
      uploadedBy: facultyAnitha._id,
      vtuModule: 2,
      category: 'lecture_notes',
      diskName: 'DBMS_Module2_SQL_Triggers_Notes.pdf',
      origName: '21CS53_Module2_SQL_Queries.pdf',
      fileDesc: 'VTU 21CS53 DBMS Module 2: Complete SQL Syntax & Examples',
    },
    {
      title: 'VTU Module 3 Notes: Normalization (1NF, 2NF, 3NF & BCNF)',
      description: 'Functional dependencies, Armstrong axioms, loss-less join, and BCNF decomposition.',
      course: dbmsCourse._id,
      department: 'CSE',
      semester: 5,
      section: 'ALL',
      academicYear: '2026-2027',
      uploadedBy: facultyAnitha._id,
      vtuModule: 3,
      category: 'lecture_notes',
      diskName: 'DBMS_Module3_Normalization_Notes.pdf',
      origName: '21CS53_Module3_Normalization.pdf',
      fileDesc: 'VTU 21CS53 DBMS Module 3: Database Normalization Guide',
    },
    {
      title: 'VTU Module 4 Notes: Transaction Management & Concurrency Control',
      description: 'ACID properties, serializability, lock-based protocols, 2PL, and deadlocks.',
      course: dbmsCourse._id,
      department: 'CSE',
      semester: 5,
      section: 'ALL',
      academicYear: '2026-2027',
      uploadedBy: facultyAnitha._id,
      vtuModule: 4,
      category: 'lecture_notes',
      diskName: 'DBMS_Module4_Transactions_Notes.pdf',
      origName: '21CS53_Module4_Transactions.pdf',
      fileDesc: 'VTU 21CS53 DBMS Module 4: ACID & Two-Phase Locking',
    },
    {
      title: 'VTU Module 5 Notes: Storage Systems, B-Trees & Hashing',
      description: 'RAID levels, file organization, dense/sparse indexing, B+ Trees, dynamic hashing.',
      course: dbmsCourse._id,
      department: 'CSE',
      semester: 5,
      section: 'ALL',
      academicYear: '2026-2027',
      uploadedBy: facultyAnitha._id,
      vtuModule: 5,
      category: 'lecture_notes',
      diskName: 'DBMS_Module5_BTrees_Indexing_Notes.pdf',
      origName: '21CS53_Module5_Indexing.pdf',
      fileDesc: 'VTU 21CS53 DBMS Module 5: Storage & Indexing Structures',
    },
    {
      title: 'DBMS Question Bank: VTU 5-Year Solved Examination Papers',
      description: 'Model question papers with step-by-step schema normalization solutions.',
      course: dbmsCourse._id,
      department: 'CSE',
      semester: 5,
      section: 'ALL',
      academicYear: '2026-2027',
      uploadedBy: facultyAnitha._id,
      vtuModule: 0,
      category: 'question_bank',
      diskName: 'DBMS_VTU_Solved_Question_Bank.pdf',
      origName: 'DBMS_VTU_QuestionBank_Solved.pdf',
      fileDesc: 'VTU Solved Model Papers for 21CS53',
    },

    // Computer Networks Materials
    {
      title: 'VTU Module 1 Notes: Application Layer Protocols (HTTP, DNS, SMTP)',
      description: 'Principles of network applications, socket programming, HTTP 1.1/2, DNS architecture.',
      course: cnCourse._id,
      department: 'CSE',
      semester: 5,
      section: 'ALL',
      academicYear: '2026-2027',
      uploadedBy: facultyAnitha._id,
      vtuModule: 1,
      category: 'lecture_notes',
      diskName: 'CN_Module1_ApplicationLayer_Notes.pdf',
      origName: '21CS52_Module1_AppLayer.pdf',
      fileDesc: 'VTU 21CS52 Networks: Application Layer Protocols',
    },
    {
      title: 'VTU Module 2 Notes: Transport Layer (TCP, UDP, Congestion Control)',
      description: 'Multiplexing, reliable data transfer principles, TCP segment structure, flow control.',
      course: cnCourse._id,
      department: 'CSE',
      semester: 5,
      section: 'ALL',
      academicYear: '2026-2027',
      uploadedBy: facultyAnitha._id,
      vtuModule: 2,
      category: 'lecture_notes',
      diskName: 'CN_Module2_TransportLayer_Notes.pdf',
      origName: '21CS52_Module2_TransportLayer.pdf',
      fileDesc: 'VTU 21CS52 Networks: TCP vs UDP & Congestion Control',
    },

    // Automata Theory Materials
    {
      title: 'VTU Module 1 Notes: Finite Automata (DFA, NFA & E-NFA)',
      description: 'Formal language definitions, DFA construction, NFA to DFA equivalence, minimization.',
      course: automataCourse._id,
      department: 'CSE',
      semester: 5,
      section: 'ALL',
      academicYear: '2026-2027',
      uploadedBy: facultyAnitha._id,
      vtuModule: 1,
      category: 'lecture_notes',
      diskName: 'ATC_Module1_FiniteAutomata_Notes.pdf',
      origName: '21CS54_Module1_FiniteAutomata.pdf',
      fileDesc: 'VTU 21CS54 Automata: DFA and NFA Constructions',
    },

    // DBMS Lab Manual
    ...(dbmsLabCourse
      ? [
          {
            title: 'DBMS Laboratory Manual: 10 VTU Experiments with SQL Scripts',
            description: 'Official SDIT lab manual for 21CSL55 with ER modeling, DDL/DML, and viva questions.',
            course: dbmsLabCourse._id,
            department: 'CSE',
            semester: 5,
            section: 'ALL',
            academicYear: '2026-2027',
            uploadedBy: facultyAnitha._id,
            vtuModule: 0,
            category: 'lab_manual',
            diskName: 'DBMS_Lab_Manual_21CSL55.pdf',
            origName: '21CSL55_DBMS_Lab_Manual_SDIT.pdf',
            fileDesc: 'SDIT VTU DBMS Laboratory Manual Experiments 1-10',
          },
        ]
      : []),
  ];

  for (const m of materialsToSeed) {
    const fileMeta = saveDiskFile(materialsDir, m.diskName, m.title, m.fileDesc);
    const doc = new Material({
      title: m.title,
      description: m.description,
      course: m.course,
      department: m.department,
      semester: m.semester,
      section: m.section,
      academicYear: m.academicYear,
      uploadedBy: m.uploadedBy,
      vtuModule: m.vtuModule,
      category: m.category,
      file: {
        fileName: fileMeta.fileName,
        originalName: m.origName,
        fileUrl: `/api/materials/download/${fileMeta.fileName}`,
        fileSize: fileMeta.fileSize,
        mimeType: 'application/pdf',
      },
      visibility: 'published',
      downloadCount: Math.floor(Math.random() * 25) + 5,
    });
    await doc.save();
  }

  console.log(`✅ Seeded ${materialsToSeed.length} study materials.`);

  // -------------------------------------------------------------
  // Seed Assignments (Past & Active Deadlines)
  // -------------------------------------------------------------
  const now = Date.now();
  const pastDueDate = new Date(now - 3 * 24 * 60 * 60 * 1000); // 3 days ago
  const activeDueDate = new Date(now + 6 * 24 * 60 * 60 * 1000); // 6 days from now
  const cnDueDate = new Date(now + 4 * 24 * 60 * 60 * 1000); // 4 days from now

  // Assignment 1 Attachment
  const a1FileMeta = saveDiskFile(
    assignmentsDir,
    'DBMS_Assignment1_Problem_Statement.pdf',
    'CIE Assignment 1: 3NF Relational Schema Design',
    'Design an ER Model for an Airline Reservation System and decompose to 3NF.'
  );

  const assignment1 = new Assignment({
    title: 'CIE Assignment 1: 3NF Relational Schema Design & SQL Queries',
    description: 'Design an ER diagram for an Airline Reservation System, map it to relational schema, decompose into 3NF, and write 5 complex SQL queries.',
    course: dbmsCourse._id,
    department: 'CSE',
    semester: 5,
    section: 'A',
    academicYear: '2026-2027',
    faculty: facultyAnitha._id,
    dueDate: pastDueDate,
    maxMarks: 10,
    allowLateSubmission: true,
    category: 'cie_assignment_1',
    attachments: [
      {
        fileName: a1FileMeta.fileName,
        originalName: 'DBMS_Assignment1_Questions.pdf',
        fileUrl: `/api/assignments/download/${a1FileMeta.fileName}`,
        fileSize: a1FileMeta.fileSize,
        mimeType: 'application/pdf',
      },
    ],
    status: 'published',
  });
  await assignment1.save();

  // Assignment 2 Attachment
  const a2FileMeta = saveDiskFile(
    assignmentsDir,
    'DBMS_Assignment2_Transactions_Brief.pdf',
    'CIE Assignment 2: Transaction Concurrency & 2PL',
    'Analyze serializability schedules and implement two-phase locking protocols.'
  );

  const assignment2 = new Assignment({
    title: 'CIE Assignment 2: Transaction Concurrency & Deadlock Prevention',
    description: 'Solve conflict serializability schedules, draw precedence graphs, and illustrate deadlock prevention using Wait-Die and Wound-Wait policies.',
    course: dbmsCourse._id,
    department: 'CSE',
    semester: 5,
    section: 'A',
    academicYear: '2026-2027',
    faculty: facultyAnitha._id,
    dueDate: activeDueDate,
    maxMarks: 10,
    allowLateSubmission: true,
    category: 'cie_assignment_2',
    attachments: [
      {
        fileName: a2FileMeta.fileName,
        originalName: 'DBMS_Assignment2_Problem_Sheet.pdf',
        fileUrl: `/api/assignments/download/${a2FileMeta.fileName}`,
        fileSize: a2FileMeta.fileSize,
        mimeType: 'application/pdf',
      },
    ],
    status: 'published',
  });
  await assignment2.save();

  // Assignment 3 (Computer Networks)
  const assignment3 = new Assignment({
    title: 'CIE Assignment 1: Wireshark Packet Analysis & Socket Programming',
    description: 'Capture HTTP/DNS packets using Wireshark and write a client-server TCP chat application in Python/C.',
    course: cnCourse._id,
    department: 'CSE',
    semester: 5,
    section: 'A',
    academicYear: '2026-2027',
    faculty: facultyAnitha._id,
    dueDate: cnDueDate,
    maxMarks: 10,
    allowLateSubmission: true,
    category: 'cie_assignment_1',
    status: 'published',
  });
  await assignment3.save();

  // Assignment 4 (Automata - Homework)
  const assignment4 = new Assignment({
    title: 'Homework 1: DFA Minimization & NFA Conversion',
    description: 'Construct minimum state DFAs using the table-filling method and convert given epsilon-NFAs to equivalent DFAs.',
    course: automataCourse._id,
    department: 'CSE',
    semester: 5,
    section: 'A',
    academicYear: '2026-2027',
    faculty: facultyAnitha._id,
    dueDate: pastDueDate,
    maxMarks: 10,
    allowLateSubmission: true,
    category: 'homework',
    status: 'published',
  });
  await assignment4.save();

  console.log('✅ Seeded 4 assignments across CSE subjects.');

  // -------------------------------------------------------------
  // Seed Student Submissions
  // -------------------------------------------------------------
  // 1. Rahul on Assignment 1 (DBMS) - On-time & Graded
  const sub1File = saveDiskFile(
    submissionsDir,
    'Rahul_Shetty_DBMS_Assign1_Solution.pdf',
    'Rahul Shetty (4SD22CS045) - DBMS Assignment 1 Solution',
    '3NF Airline schema decomposition and 5 nested SQL queries executed successfully.'
  );

  const sub1 = new Submission({
    assignment: assignment1._id,
    student: studentRahul._id,
    textContent: 'Attached complete 3NF airline schema diagrams and verified SQL query results.',
    files: [
      {
        fileName: sub1File.fileName,
        originalName: 'Rahul_DBMS_Assignment1.pdf',
        fileUrl: `/api/submissions/download/${sub1File.fileName}`,
        fileSize: sub1File.fileSize,
        mimeType: 'application/pdf',
      },
    ],
    submittedAt: new Date(pastDueDate.getTime() - 24 * 60 * 60 * 1000), // Submitted 1 day before deadline
    isLate: false,
    status: 'graded',
    marksObtained: 9.5,
    feedback: 'Outstanding work on 3NF functional dependencies and SQL joins. Very neat presentation!',
    gradedBy: facultyAnitha._id,
    gradedAt: new Date(pastDueDate.getTime() + 12 * 60 * 60 * 1000),
  });
  await sub1.save();

  // 2. Rahul on Assignment 2 (DBMS) - Active, Submitted (Pending Evaluation)
  const sub2 = new Submission({
    assignment: assignment2._id,
    student: studentRahul._id,
    textContent: 'Completed precedence graphs and deadlock prevention wait-die analysis. Ready for review.',
    submittedAt: new Date(),
    isLate: false,
    status: 'submitted',
  });
  await sub2.save();

  // 3. Synthetic Student 2 on Assignment 4 (Automata) - Late & Graded
  const demoTwoSubFile = saveDiskFile(
    submissionsDir,
    'Demo_Student_001_ATC_Homework1_Late.pdf',
    'Synthetic Student One (DEMO-CS-001) - Automata Homework 1',
    'DFA Minimization and state transition table.'
  );

  const sub3 = new Submission({
    assignment: assignment4._id,
    student: studentDemoTwo._id,
    textContent: 'Submitted late due to medical leave. DFA minimization table included.',
    files: [
      {
        fileName: demoTwoSubFile.fileName,
        originalName: 'Demo_Student_001_Automata_Homework1.pdf',
        fileUrl: `/api/submissions/download/${demoTwoSubFile.fileName}`,
        fileSize: demoTwoSubFile.fileSize,
        mimeType: 'application/pdf',
      },
    ],
    submittedAt: new Date(pastDueDate.getTime() + 36 * 60 * 60 * 1000), // Submitted 1.5 days past deadline
    isLate: true,
    status: 'graded',
    marksObtained: 7.0,
    feedback: 'DFA state reduction steps are accurate, but 1 mark deducted for late submission without prior intimation.',
    gradedBy: facultyAnitha._id,
    gradedAt: new Date(),
  });
  await sub3.save();

  console.log('✅ Seeded 3 student submissions (on-time, pending, and late graded).');

  return {
    materialsCount: materialsToSeed.length,
    assignmentsCount: 4,
    submissionsCount: 3,
  };
}

// Allow direct CLI execution: node server/utils/seedMaterials.js
if (require.main === module) {
  const mongoose = require('mongoose');
  require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

  mongoose
    .connect(process.env.MONGODB_URI)
    .then(async () => {
      console.log('🔌 Connected to MongoDB Atlas.');
      const result = await seedMaterialsData();
      console.log('\n🎉 Module 7 Seed completed successfully:', result);
      await mongoose.disconnect();
      process.exit(0);
    })
    .catch((err) => {
      console.error('❌ Seeding error:', err);
      process.exit(1);
    });
}

module.exports = seedMaterialsData;
