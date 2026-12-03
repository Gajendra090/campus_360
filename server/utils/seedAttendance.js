const path = require('path');
const dotenv = require('dotenv');
dotenv.config({ path: path.join(__dirname, '../.env') });
const mongoose = require('mongoose');

const Attendance = require('../models/Attendance');
const Course = require('../models/Course');
const User = require('../models/User');

const seedAttendanceData = async () => {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Development seedAttendanceData() is disabled when NODE_ENV=production.');
  }
  console.log('--- Seeding Realistic Academic Attendance for SDIT Mangalore ---');

  // 1. Fetch Students
  const students = await User.find({
    role: 'student',
    department: 'CSE',
    semester: 5,
  }).select('_id name collegeId department semester section');

  if (students.length === 0) {
    throw new Error('No CSE Semester 5 students found. Please ensure users are seeded.');
  }

  // 2. Fetch Faculty
  const cseFaculty = await User.findOne({
    role: 'faculty',
    department: 'CSE',
  });
  if (!cseFaculty) {
    throw new Error('No CSE Faculty found.');
  }

  // 3. Fetch CSE 5th Sem Courses
  const dbmsCourse = await Course.findOne({ code: '21CS53' });
  const cnCourse = await Course.findOne({ code: '21CS52' });
  const atcCourse = await Course.findOne({ code: '21CS54' });

  if (!dbmsCourse || !cnCourse || !atcCourse) {
    throw new Error('Required CSE Semester 5 courses (21CS53, 21CS52, 21CS54) not found.');
  }

  console.log(`Found ${students.length} students: ${students.map((s) => s.name).join(', ')}`);
  console.log(`Courses: DBMS (${dbmsCourse.code}), Networks (${cnCourse.code}), ATC (${atcCourse.code})`);

  // Clear existing attendance records to ensure clean reproducible test state
  const deletedCount = await Attendance.deleteMany({
    course: { $in: [dbmsCourse._id, cnCourse._id, atcCourse._id] },
  });
  console.log(`Cleared ${deletedCount.deletedCount} old attendance records.`);

  const student1 = students[0]; // Synthetic Student 1
  const student2 = students[1] || students[0]; // Synthetic Student 2

  const recordsToInsert = [];

  // Helper to build dates for past N weeks (weekdays only)
  const getPastDates = (count) => {
    const dates = [];
    let current = new Date('2026-11-05T00:00:00.000Z');
    while (dates.length < count) {
      const day = current.getUTCDay();
      // 1: Mon, 2: Tue, 3: Wed, 4: Thu, 5: Fri, 6: Sat
      if (day >= 1 && day <= 6) {
        dates.push(new Date(current));
      }
      current.setUTCDate(current.getUTCDate() - 1);
    }
    return dates.reverse(); // Chronological order
  };

  // =========================================================================
  // SUBJECT 1: 21CS53 - Database Management Systems (20 classes)
  // Target:
  // - Student 1 (Synthetic): 17/20 = 85.0% (Eligible - Above 75%)
  // - Student 2 (Synthetic): 13/20 = 65.0% (Condonation range - 65% to 74%)
  // =========================================================================
  const dbmsTopics = [
    'Introduction to Database Systems & 3-Tier Architecture',
    'ER Modeling: Entities, Attributes and Relationships',
    'Enhanced ER: Specialization, Generalization & Aggregation',
    'Relational Model Concepts and Relational Integrity Constraints',
    'Relational Algebra Operations: Select, Project, Join, Division',
    'SQL Fundamentals: DDL (CREATE, ALTER, DROP) & Constraints',
    'SQL Data Manipulation: INSERT, UPDATE, DELETE & Transactions',
    'Complex SQL: Nested Queries, Correlated Subqueries & Views',
    'SQL Aggregate Functions, GROUP BY, HAVING and Joins',
    'Informal Design Guidelines for Relation Schemas',
    'Functional Dependencies: Inference Rules and Minimal Cover',
    'Normal Forms: First, Second and Third Normal Form (1NF, 2NF, 3NF)',
    'Boyce-Codd Normal Form (BCNF) Decomposition Algorithm',
    'Multi-Valued Dependencies and 4NF / Join Dependencies',
    'Transaction Concepts, ACID Properties and State Diagram',
    'Schedules: Serializability, Conflict & View Serializability',
    'Concurrency Control Protocols: Two-Phase Locking (2PL)',
    'Strict 2PL, Rigorous 2PL and Timestamp Ordering Protocol',
    'Deadlock Prevention, Detection and Recovery Strategies',
    'Database Recovery Techniques: Write-Ahead Logging & Checkpointing',
  ];

  const dbmsDates = getPastDates(20);

  // Student 1 missed classes: indices 5, 11, 17 (3 absences -> 17 attended)
  // Student 2 missed classes: indices 2, 4, 7, 9, 11, 14, 18 (7 absences -> 13 attended)
  dbmsDates.forEach((date, i) => {
    const topic = dbmsTopics[i] || 'Database Lecture';

    // Student 1 status
    let s1Status = 'Present';
    let s1Remarks = '';
    if (i === 5) {
      s1Status = 'Absent';
      s1Remarks = 'Unexcused absence';
    } else if (i === 11) {
      s1Status = 'Late';
      s1Remarks = 'Arrived 10 mins late due to city bus delay';
    } else if (i === 17) {
      s1Status = 'Absent';
      s1Remarks = 'Sick leave';
    } else if (i === 8) {
      s1Status = 'On Duty';
      s1Remarks = 'VTU Zonal Sports Meet participation';
    }

    recordsToInsert.push({
      student: student1._id,
      faculty: cseFaculty._id,
      course: dbmsCourse._id,
      department: 'CSE',
      semester: 5,
      section: 'A',
      academicYear: '2026-2027',
      date,
      period: 1,
      attendanceType: 'period',
      status: s1Status,
      markedBy: cseFaculty._id,
      topicCovered: topic,
      remarks: s1Remarks,
    });

    if (student2._id.toString() !== student1._id.toString()) {
      let s2Status = 'Present';
      let s2Remarks = '';
      if ([2, 4, 7, 9, 14, 18].includes(i)) {
        s2Status = 'Absent';
        s2Remarks = 'Absent from morning lecture';
      } else if (i === 11) {
        s2Status = 'Late';
        s2Remarks = 'Late entry permitted';
      }

      recordsToInsert.push({
        student: student2._id,
        faculty: cseFaculty._id,
        course: dbmsCourse._id,
        department: 'CSE',
        semester: 5,
        section: 'A',
        academicYear: '2026-2027',
        date,
        period: 1,
        attendanceType: 'period',
        status: s2Status,
        markedBy: cseFaculty._id,
        topicCovered: topic,
        remarks: s2Remarks,
      });
    }
  });

  // =========================================================================
  // SUBJECT 2: 21CS52 - Computer Networks and Security (18 classes)
  // Target:
  // - Student 1 (Rahul): 14/18 = 77.78% (Eligible)
  // - Student 2 (Synthetic): 9/18 = 50.0% (Critical Shortage - Below 65%!)
  // =========================================================================
  const cnTopics = [
    'Introduction to Computer Networks and Network Topologies',
    'OSI Reference Model vs. TCP/IP Architecture',
    'Physical Layer: Transmission Media, Bandwidth and Latency',
    'Data Link Layer: Framing, Bit Stuffing and Byte Stuffing',
    'Error Detection and Correction: Parity, Checksum and CRC',
    'Sliding Window Protocols: Stop-and-Wait, Go-Back-N, Selective Repeat',
    'Medium Access Control: ALOHA, CSMA/CD and CSMA/CA',
    'Ethernet Standards (802.3) and Switching Hubs vs Bridges',
    'Network Layer Services: IPv4 Addressing, Subnetting & CIDR',
    'Routing Algorithms: Shortest Path Dijkstra & Bellman-Ford',
    'Distance Vector Routing and Link State Routing (OSPF)',
    'Border Gateway Protocol (BGP) & Hierarchical Routing',
    'IPv6 Architecture, Header Format and Address Transition',
    'Transport Layer: UDP Datagram Structure and Applications',
    'TCP Connection Management: Three-Way Handshake & Teardown',
    'TCP Congestion Control: Slow Start, Congestion Avoidance, Fast Retransmit',
    'Application Layer Protocols: DNS Resolution Process and HTTP/2',
    'Network Security Fundamentals: Cryptography, Symmetric and Asymmetric',
  ];

  const cnDates = getPastDates(18);

  cnDates.forEach((date, i) => {
    const topic = cnTopics[i] || 'Networks Lecture';

    // Student 1: 14 attended out of 18 (4 absences: indices 3, 7, 12, 16)
    let s1Status = [3, 7, 12, 16].includes(i) ? 'Absent' : 'Present';
    if (i === 9) s1Status = 'Late';

    recordsToInsert.push({
      student: student1._id,
      faculty: cseFaculty._id,
      course: cnCourse._id,
      department: 'CSE',
      semester: 5,
      section: 'A',
      academicYear: '2026-2027',
      date,
      period: 3,
      attendanceType: 'period',
      status: s1Status,
      markedBy: cseFaculty._id,
      topicCovered: topic,
      remarks: s1Status === 'Absent' ? 'Absent without prior permission' : '',
    });

    if (student2._id.toString() !== student1._id.toString()) {
      // Student 2: 9 attended out of 18 (9 absences -> 50%)
      let s2Status = [1, 3, 5, 7, 9, 11, 13, 15, 17].includes(i) ? 'Absent' : 'Present';
      recordsToInsert.push({
        student: student2._id,
        faculty: cseFaculty._id,
        course: cnCourse._id,
        department: 'CSE',
        semester: 5,
        section: 'A',
        academicYear: '2026-2027',
        date,
        period: 3,
        attendanceType: 'period',
        status: s2Status,
        markedBy: cseFaculty._id,
        topicCovered: topic,
        remarks: s2Status === 'Absent' ? 'Repeated absence noticed' : '',
      });
    }
  });

  // =========================================================================
  // SUBJECT 3: 21CS54 - Automata Theory & Computability (16 classes)
  // Target:
  // - Student 1 (Rahul): 11/16 = 68.75% (Condonation Range - 65% to 74%)
  // - Student 2 (Synthetic): 14/16 = 87.5% (Eligible)
  // =========================================================================
  const atcTopics = [
    'Central Concepts of Automata: Alphabets, Strings and Languages',
    'Deterministic Finite Automata (DFA) Definition and Transition Diagrams',
    'DFA Construction for Pattern Matching and Modulo Arithmetic',
    'Nondeterministic Finite Automata (NFA) Formal Definition and Power',
    'Equivalence of NFA and DFA: Subset Construction Algorithm',
    'NFA with Epsilon Transitions (ε-NFA) and ε-Closure',
    'Regular Expressions: Operators, Precedence and Equivalence to Finite Automata',
    'Converting Regular Expressions to Finite Automata (Thompson Construction)',
    'Converting Finite Automata to Regular Expressions (State Elimination)',
    'Pumping Lemma for Regular Languages and Proofs of Non-Regularity',
    'Closure Properties of Regular Languages (Union, Intersection, Complement)',
    'Minimization of DFAs: Table-Filling Algorithm (Hopcroft Algorithm)',
    'Context-Free Grammars (CFG): Derivations, Parse Trees and Ambiguity',
    'Simplification of CFGs: Eliminating Useless Symbols, ε-Productions, Unit Productions',
    'Chomsky Normal Form (CNF) and Greibach Normal Form (GNF)',
    'Pushdown Automata (PDA) Definition and Acceptance by Final State vs Empty Stack',
  ];

  const atcDates = getPastDates(16);

  atcDates.forEach((date, i) => {
    const topic = atcTopics[i] || 'Automata Lecture';

    // Student 1: 11 attended out of 16 (5 absences: indices 1, 4, 8, 12, 14 -> 68.75%)
    let s1Status = [1, 4, 8, 12, 14].includes(i) ? 'Absent' : 'Present';
    if (i === 6) s1Status = 'On Duty';

    recordsToInsert.push({
      student: student1._id,
      faculty: cseFaculty._id,
      course: atcCourse._id,
      department: 'CSE',
      semester: 5,
      section: 'A',
      academicYear: '2026-2027',
      date,
      period: 5,
      attendanceType: 'period',
      status: s1Status,
      markedBy: cseFaculty._id,
      topicCovered: topic,
      remarks: s1Status === 'On Duty' ? 'Inter-college Hackathon participation' : '',
    });

    if (student2._id.toString() !== student1._id.toString()) {
      // Student 2: 14 attended out of 16 (2 absences: indices 5, 10 -> 87.5%)
      let s2Status = [5, 10].includes(i) ? 'Absent' : 'Present';
      recordsToInsert.push({
        student: student2._id,
        faculty: cseFaculty._id,
        course: atcCourse._id,
        department: 'CSE',
        semester: 5,
        section: 'A',
        academicYear: '2026-2027',
        date,
        period: 5,
        attendanceType: 'period',
        status: s2Status,
        markedBy: cseFaculty._id,
        topicCovered: topic,
        remarks: '',
      });
    }
  });

  // Batch insert into MongoDB
  const inserted = await Attendance.insertMany(recordsToInsert);
  console.log(`Successfully seeded ${inserted.length} realistic attendance records across 3 subjects.`);

  return {
    success: true,
    count: inserted.length,
    studentsSeeded: students.length,
    coursesSeeded: 3,
  };
};

// If run directly from terminal
if (require.main === module) {
  (async () => {
    try {
      await mongoose.connect(process.env.MONGODB_URI);
      const res = await seedAttendanceData();
      console.log('Seed Result:', res);
      await mongoose.disconnect();
      process.exit(0);
    } catch (err) {
      console.error('Seeding error:', err);
      process.exit(1);
    }
  })();
}

module.exports = { seedAttendanceData };
