const path = require('path');
const dotenv = require('dotenv');
dotenv.config({ path: path.join(__dirname, '../.env') });
const mongoose = require('mongoose');

const InternalAssessment = require('../models/InternalAssessment');
const Course = require('../models/Course');
const User = require('../models/User');

/**
 * seedMarksData
 * Seeds realistic VTU Internal Assessment (IA) test records for SDIT Mangalore.
 * Only touches `InternalAssessment` documents for demo courses.
 * NEVER modifies users, subjects/courses, timetables, or attendance records.
 */
const seedMarksData = async () => {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Development seedMarksData() is disabled when NODE_ENV=production.');
  }
  console.log('================================================================');
  console.log('  SDIT Mangalore - Module 6: IA Marks Seed Data Generator       ');
  console.log('================================================================');

  // Ensure DB connection if run standalone
  if (mongoose.connection.readyState !== 1) {
    if (!process.env.MONGODB_URI) {
      throw new Error('MONGODB_URI is not defined in environment variables.');
    }
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB Atlas');
  }

  // 1. Fetch Students (CSE 5th Sem)
  const students = await User.find({
    role: 'student',
    department: 'CSE',
    semester: 5,
  }).sort({ collegeId: 1 });

  if (students.length === 0) {
    throw new Error('No CSE Semester 5 students found. Seed users first.');
  }

  const rahul = students.find((s) => s.email.includes('rahul')) || students[0];
  const studentDemoTwo = students.find((s) => s.email.includes('student001@example.test') || s.collegeId === 'DEMO-CS-001') || students[1] || students[0];

  console.log(`Found Students:`);
  console.log(` - Student 1: ${rahul.name} (${rahul.collegeId || rahul.email})`);
  console.log(` - Student 2: ${studentDemoTwo.name} (${studentDemoTwo.collegeId || studentDemoTwo.email})`);

  // 2. Fetch Faculty & HOD
  const faculty = await User.findOne({ role: 'faculty', department: 'CSE' });
  const hod = await User.findOne({ role: 'hod', department: 'CSE' });

  if (!faculty || !hod) {
    throw new Error('Required CSE Faculty or HOD not found in database.');
  }

  console.log(`Staff Members:`);
  console.log(` - Faculty: ${faculty.name} (${faculty.email})`);
  console.log(` - HOD: ${hod.name} (${hod.email})`);

  // 3. Fetch Courses
  const dbms = await Course.findOne({ code: '21CS53' });
  const networks = await Course.findOne({ code: '21CS52' });
  const automata = await Course.findOne({ code: '21CS54' });
  const dbmsLab = await Course.findOne({ code: '21CSL55' });

  if (!dbms || !networks || !automata || !dbmsLab) {
    throw new Error('Required CSE Courses (21CS53, 21CS52, 21CS54, 21CSL55) not found.');
  }

  console.log(`Target Courses:`);
  console.log(` - 21CS53: ${dbms.name} (Theory)`);
  console.log(` - 21CS52: ${networks.name} (Theory)`);
  console.log(` - 21CS54: ${automata.name} (Theory)`);
  console.log(` - 21CSL55: ${dbmsLab.name} (Lab)`);

  // 4. Safely remove ONLY existing assessment sheets for these 4 course offerings
  const courseIds = [dbms._id, networks._id, automata._id, dbmsLab._id];
  const deleteResult = await InternalAssessment.deleteMany({
    course: { $in: courseIds },
    department: 'CSE',
    semester: 5,
    section: 'A',
    academicYear: '2026-2027',
  });
  console.log(`🧹 Cleared ${deleteResult.deletedCount} old IA assessment documents for CSE 5 'A'`);

  // 5. Build Assessment Sheets
  const assessmentDocs = [];

  // ---------------------------------------------------------------------------
  // SHEET 1: 21CS53 - Database Management Systems (Status: 'published')
  // ---------------------------------------------------------------------------
  const dbmsSheet = new InternalAssessment({
    course: dbms._id,
    department: 'CSE',
    semester: 5,
    section: 'A',
    academicYear: '2026-2027',
    faculty: faculty._id,
    assessmentType: 'theory',
    status: 'published',
    submittedAt: new Date('2026-11-03T16:00:00Z'),
    submittedBy: faculty._id,
    approvedAt: new Date('2026-11-04T10:30:00Z'),
    approvedBy: hod._id,
    publishedAt: new Date('2026-11-04T11:00:00Z'),
    publishedBy: hod._id,
    config: {
      maxMarksIA: 30,
      maxMarksAssignment: 20,
      totalCieMax: 50,
      passingMin: 20,
      calculationMethod: 'best_two',
    },
    examSchedules: {
      ia1: { date: new Date('2026-09-15'), portion: 'Modules 1 & 2: Introduction & ER Modeling' },
      ia2: { date: new Date('2026-10-18'), portion: 'Modules 3 & 4: Relational Algebra & Normalization' },
      ia3: { date: new Date('2026-11-02'), portion: 'Module 5: Concurrency Control & Indexing' },
    },
    auditLog: [
      {
        action: 'DRAFT_SAVED',
        performedBy: faculty._id,
        timestamp: new Date('2026-11-01T09:00:00Z'),
        comments: 'Initial assessment draft created with IA1 and IA2 marks',
      },
      {
        action: 'SUBMITTED_TO_HOD',
        performedBy: faculty._id,
        timestamp: new Date('2026-11-03T16:00:00Z'),
        comments: 'Marks finalized and forwarded to HOD for scrutiny',
      },
      {
        action: 'APPROVED_BY_HOD',
        performedBy: hod._id,
        timestamp: new Date('2026-11-04T10:30:00Z'),
        comments: 'Approved after verification of bluebooks and assignment rubrics',
      },
      {
        action: 'PUBLISHED_TO_STUDENTS',
        performedBy: hod._id,
        timestamp: new Date('2026-11-04T11:00:00Z'),
        comments: 'Published to Student Academic Portal',
      },
    ],
    entries: [
      {
        student: rahul._id,
        ia1: { marks: 28, isAbsent: false },
        ia2: { marks: 26, isAbsent: false },
        ia3: { marks: 29, isAbsent: false },
        assignment1: { marks: 10, isAbsent: false },
        assignment2: { marks: 9.5, isAbsent: false },
        remarks: 'Excellent grasp of Relational Algebra and BCNF normalization.',
      },
      {
        student: studentDemoTwo._id,
        ia1: { marks: 21, isAbsent: false },
        ia2: { marks: 23, isAbsent: false },
        ia3: { marks: 19, isAbsent: false },
        assignment1: { marks: 8, isAbsent: false },
        assignment2: { marks: 8, isAbsent: false },
        remarks: 'Good performance. Practice complex multi-table SQL queries.',
      },
    ],
  });
  assessmentDocs.push(dbmsSheet);

  // ---------------------------------------------------------------------------
  // SHEET 2: 21CS52 - Computer Networks and Security (Status: 'approved')
  // ---------------------------------------------------------------------------
  const networksSheet = new InternalAssessment({
    course: networks._id,
    department: 'CSE',
    semester: 5,
    section: 'A',
    academicYear: '2026-2027',
    faculty: faculty._id,
    assessmentType: 'theory',
    status: 'approved',
    submittedAt: new Date('2026-11-04T15:00:00Z'),
    submittedBy: faculty._id,
    approvedAt: new Date('2026-11-05T14:00:00Z'),
    approvedBy: hod._id,
    config: {
      maxMarksIA: 30,
      maxMarksAssignment: 20,
      totalCieMax: 50,
      passingMin: 20,
      calculationMethod: 'best_two',
    },
    examSchedules: {
      ia1: { date: new Date('2026-09-17'), portion: 'Application Layer & Socket Programming' },
      ia2: { date: new Date('2026-10-20'), portion: 'Transport Layer & TCP Congestion Control' },
      ia3: { date: new Date('2026-11-04'), portion: 'Network Layer, Routing & Cryptography' },
    },
    auditLog: [
      {
        action: 'SUBMITTED_TO_HOD',
        performedBy: faculty._id,
        timestamp: new Date('2026-11-04T15:00:00Z'),
        comments: 'Submitted for HOD scrutiny',
      },
      {
        action: 'APPROVED_BY_HOD',
        performedBy: hod._id,
        timestamp: new Date('2026-11-05T14:00:00Z'),
        comments: 'Verified test marks against answer booklets',
      },
    ],
    entries: [
      {
        student: rahul._id,
        ia1: { marks: 26, isAbsent: false },
        ia2: { marks: 28, isAbsent: false },
        ia3: { marks: 25, isAbsent: false },
        assignment1: { marks: 9, isAbsent: false },
        assignment2: { marks: 9, isAbsent: false },
        remarks: 'Solid understanding of OSI reference model and subnetting.',
      },
      {
        student: studentDemoTwo._id,
        ia1: { marks: 16, isAbsent: false },
        ia2: { marks: 15, isAbsent: false },
        ia3: { marks: 17, isAbsent: false },
        assignment1: { marks: 7, isAbsent: false },
        assignment2: { marks: 7.5, isAbsent: false },
        remarks: 'Satisfactory. Focus on CIDR notation and cryptographic algorithms.',
      },
    ],
  });
  assessmentDocs.push(networksSheet);

  // ---------------------------------------------------------------------------
  // SHEET 3: 21CS54 - Automata Theory & Computability (Status: 'submitted')
  // Demonstrating: Absentee Student + VTU CIE Failure / Detention Risk (< 20 marks)
  // ---------------------------------------------------------------------------
  const automataSheet = new InternalAssessment({
    course: automata._id,
    department: 'CSE',
    semester: 5,
    section: 'A',
    academicYear: '2026-2027',
    faculty: faculty._id,
    assessmentType: 'theory',
    status: 'submitted',
    submittedAt: new Date('2026-11-05T17:00:00Z'),
    submittedBy: faculty._id,
    config: {
      maxMarksIA: 30,
      maxMarksAssignment: 20,
      totalCieMax: 50,
      passingMin: 20,
      calculationMethod: 'best_two',
    },
    examSchedules: {
      ia1: { date: new Date('2026-09-18'), portion: 'Finite Automata & Regular Expressions' },
      ia2: { date: new Date('2026-10-21'), portion: 'Context-Free Grammars & Pushdown Automata' },
      ia3: { date: new Date('2026-11-05'), portion: 'Turing Machines & Decidability' },
    },
    auditLog: [
      {
        action: 'SUBMITTED_TO_HOD',
        performedBy: faculty._id,
        timestamp: new Date('2026-11-05T17:00:00Z'),
        comments: 'Submitted with absentee records noted for IA-3',
      },
    ],
    entries: [
      {
        student: rahul._id,
        ia1: { marks: 24, isAbsent: false },
        ia2: { marks: 23, isAbsent: false },
        ia3: { marks: 25, isAbsent: false },
        assignment1: { marks: 8.5, isAbsent: false },
        assignment2: { marks: 9, isAbsent: false },
        remarks: 'Great proofs on pumping lemma and context-free grammars.',
      },
      {
        student: studentDemoTwo._id,
        ia1: { marks: 10, isAbsent: false },
        ia2: { marks: 8, isAbsent: false },
        ia3: { marks: 0, isAbsent: true }, // ABSENT on IA-3
        assignment1: { marks: 4, isAbsent: false },
        assignment2: { marks: 4, isAbsent: false },
        remarks: 'CIE Shortage Warning: Total CIE < 20. Remedial IA and coaching required.',
      },
    ],
  });
  assessmentDocs.push(automataSheet);

  // ---------------------------------------------------------------------------
  // SHEET 4: 21CSL55 - DBMS Laboratory (Status: 'published', Lab Component)
  // ---------------------------------------------------------------------------
  const dbmsLabSheet = new InternalAssessment({
    course: dbmsLab._id,
    department: 'CSE',
    semester: 5,
    section: 'A',
    academicYear: '2026-2027',
    faculty: faculty._id,
    assessmentType: 'lab',
    status: 'published',
    submittedAt: new Date('2026-11-03T17:00:00Z'),
    submittedBy: faculty._id,
    approvedAt: new Date('2026-11-04T10:45:00Z'),
    approvedBy: hod._id,
    publishedAt: new Date('2026-11-04T11:00:00Z'),
    publishedBy: hod._id,
    config: {
      maxMarksIA: 20, // Lab Test
      maxMarksAssignment: 30, // Continuous journal write-up
      totalCieMax: 50,
      passingMin: 20,
    },
    auditLog: [
      {
        action: 'SUBMITTED_TO_HOD',
        performedBy: faculty._id,
        timestamp: new Date('2026-11-03T17:00:00Z'),
        comments: 'Submitted with lab journal marks and model exam scores',
      },
      {
        action: 'APPROVED_BY_HOD',
        performedBy: hod._id,
        timestamp: new Date('2026-11-04T10:45:00Z'),
        comments: 'Lab journals verified',
      },
      {
        action: 'PUBLISHED_TO_STUDENTS',
        performedBy: hod._id,
        timestamp: new Date('2026-11-04T11:00:00Z'),
        comments: 'Published to Student Portal',
      },
    ],
    entries: [
      {
        student: rahul._id,
        labContinuous: { marks: 28, isAbsent: false }, // Max 30
        labInternalTest: { marks: 19, isAbsent: false }, // Max 20
        remarks: 'Flawless execution of PL/SQL procedures, triggers, and transactions.',
      },
      {
        student: studentDemoTwo._id,
        labContinuous: { marks: 22, isAbsent: false }, // Max 30
        labInternalTest: { marks: 15, isAbsent: false }, // Max 20
        remarks: 'Good work on indexing and triggers. Complete remaining viva practice.',
      },
    ],
  });
  assessmentDocs.push(dbmsLabSheet);

  // 6. Save all documents (Hooks automatically compute Best-of-Two, CIE totals & VTU grades)
  console.log('\n💾 Saving and computing Best-of-Two VTU grades for all 4 sheets...');
  for (const doc of assessmentDocs) {
    await doc.save();
    const course = [dbms, networks, automata, dbmsLab].find((c) => c._id.equals(doc.course));
    console.log(
      ` ✅ [${course.code}] ${course.name.padEnd(42)} | Status: ${doc.status.toUpperCase().padEnd(9)} | Type: ${doc.assessmentType.toUpperCase()}`
    );
    doc.entries.forEach((entry) => {
      const studentObj = [rahul, studentDemoTwo].find((s) => s._id.equals(entry.student));
      const sName = studentObj ? studentObj.name : 'Student';
      const sUsn = studentObj ? (studentObj.collegeId || studentObj.email) : 'N/A';
      console.log(
        `    └─ ${sName} (${sUsn}): Best-2=${entry.iaAverage.toFixed(1)}/30, Assign/Lab=${entry.assignmentTotal.toFixed(1)}, Total CIE=${entry.totalCieMarks.toFixed(1)}/50, Grade=${entry.gradeLetter} (${entry.gradePoint} pts), Result=${entry.isPassing ? 'PASS' : 'FAIL (SHORTAGE)'}`
      );
    });
  }

  console.log('\n✨ Module 6 Seed Data generated successfully!');
  console.log('   - Database integrity: Users, Courses, Timetables, and Attendance records were completely untouched.');
  return {
    success: true,
    count: assessmentDocs.length,
    sheets: assessmentDocs.map((d) => ({
      courseId: d.course,
      status: d.status,
      type: d.assessmentType,
      studentCount: d.entries.length,
    })),
  };
};

// Execute if run directly from CLI
if (require.main === module) {
  seedMarksData()
    .then(() => {
      console.log('🚀 Standalone seed script finished.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('❌ Error seeding marks:', err);
      process.exit(1);
    });
}

module.exports = seedMarksData;
