const User = require('../models/User');
const Event = require('../models/Event');

/**
 * Seeds realistic campus events and student registrations for SDIT Mangalore
 */
async function seedEventsData() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Development seedEventsData() is disabled when NODE_ENV=production.');
  }
  console.log('🌱 Starting Module 9 Seed Process: Campus Events & Registrations...');

  // 1. Identify primary coordinators and students
  const admin = await User.findOne({ role: 'admin' });
  const cseHod = await User.findOne({ email: 'hod.cse@sdit.ac.in' });
  const facultyAnitha = await User.findOne({ email: 'anitha.faculty@sdit.ac.in' });
  const studentRahul = await User.findOne({ email: 'rahul.student@sdit.ac.in' });
  const studentDemoTwo = await User.findOne({ email: 'student001@example.test' });

  if (!admin || !cseHod || !facultyAnitha || !studentRahul || !studentDemoTwo) {
    throw new Error('Required college users not found. Ensure initial user seeding is complete.');
  }

  const now = new Date();

  // Helper date generators
  const futureDays = (d) => new Date(now.getTime() + d * 24 * 60 * 60 * 1000);
  const futureHours = (base, h) => new Date(base.getTime() + h * 60 * 60 * 1000);

  // 2. Realistic Campus Events definitions
  const eventsToSeed = [
    {
      title: 'Sambhram 2026 - Annual SDIT State-Level Cultural Extravaganza',
      description: 'The premier annual cultural festival of Shree Devi Institute of Technology featuring classical and contemporary dance battles, inter-college music bands, theatrical drama, fashion shows, and celebrity musical concerts.',
      category: 'cultural',
      eventType: 'team',
      venue: 'SDIT Open Air Theatre & Main Campus Grounds',
      startDate: futureDays(14),
      endDate: futureHours(futureDays(14), 10),
      registrationDeadline: futureDays(11),
      maxCapacity: 500,
      targetDepartments: ['ALL'],
      targetSemesters: [],
      coordinator: facultyAnitha._id,
      organizingDepartment: 'CENTRAL',
      bannerUrl: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=800',
      status: 'published',
      isFeatured: true,
      initialRegistrations: [
        {
          student: studentRahul._id,
          ticketCode: 'SDIT-EVT-SAMBHRAM01',
          status: 'attended',
          attendedAt: new Date(),
          teamName: 'SDIT Melodia',
          feedback: { rating: 5, comments: 'Incredible acoustic setup and sound arrangement!' },
        },
        {
          student: studentDemoTwo._id,
          ticketCode: 'SDIT-EVT-SAMBHRAM02',
          status: 'registered',
          teamName: 'SDIT Natyashree',
        },
      ],
    },
    {
      title: 'Devathon 2026 - 24-Hour State Hackathon on AI & Cloud Computing',
      description: 'Intense 24-hour rapid prototyping hackathon where student teams develop real-world solutions tackling Smart Cities, Healthcare AI, AgriTech, and Sustainable Coastal Logistics.',
      category: 'hackathon',
      eventType: 'team',
      venue: 'CSE Department Advanced Computing Labs 1-4 & Innovation Hub',
      startDate: futureDays(21),
      endDate: futureHours(futureDays(21), 24),
      registrationDeadline: futureDays(18),
      maxCapacity: 60,
      targetDepartments: ['CSE', 'ISE', 'AIML'],
      targetSemesters: [5, 6, 7, 8],
      coordinator: facultyAnitha._id,
      organizingDepartment: 'CSE',
      bannerUrl: 'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?w=800',
      status: 'published',
      isFeatured: true,
      initialRegistrations: [
        {
          student: studentRahul._id,
          ticketCode: 'SDIT-EVT-DEVATHON01',
          status: 'registered',
          teamName: 'ByteBusters SDIT',
        },
      ],
    },
    {
      title: 'TechPulse 2026 - Cloud Microservices & Distributed Architecture Summit',
      description: 'Full-day technical symposium with industry keynote architects from Amazon Web Services (AWS) and Google Cloud exploring Kubernetes orchestration, event-driven architectures, and high-throughput databases.',
      category: 'technical',
      eventType: 'individual',
      venue: 'SDIT Central Seminar Hall 1',
      startDate: futureDays(7),
      endDate: futureHours(futureDays(7), 7),
      registrationDeadline: futureDays(5),
      maxCapacity: 120,
      targetDepartments: ['CSE', 'ISE', 'AIML', 'ECE'],
      targetSemesters: [5, 6, 7, 8],
      coordinator: cseHod._id,
      organizingDepartment: 'CSE',
      bannerUrl: 'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?w=800',
      status: 'published',
      isFeatured: false,
      initialRegistrations: [
        {
          student: studentDemoTwo._id,
          ticketCode: 'SDIT-EVT-TECHPULSE01',
          status: 'registered',
        },
      ],
    },
    {
      title: 'RoboKinetics - Hands-on Embedded IoT & Drone Robotics Workshop',
      description: 'Two-day intensive hardware development workshop with Arduino, Raspberry Pi 5, STM32, and Pixhawk autonomous flight controllers for sensor telemetry and drone navigation.',
      category: 'workshop',
      eventType: 'team',
      venue: 'ECE Hardware & Embedded Systems Laboratory',
      startDate: futureDays(28),
      endDate: futureHours(futureDays(28), 16),
      registrationDeadline: futureDays(25),
      maxCapacity: 40,
      targetDepartments: ['ECE', 'ME'],
      targetSemesters: [4, 5, 6],
      coordinator: admin._id,
      organizingDepartment: 'ECE',
      bannerUrl: 'https://images.unsplash.com/photo-1485827404703-89b55fcc595e?w=800',
      status: 'published',
      isFeatured: false,
      initialRegistrations: [],
    },
    {
      title: 'SDIT Premier League (SPL) 2026 - Annual Inter-Department Cricket Championship',
      description: 'The annual inter-branch T20 cricket tournament bringing together teams from all engineering and management branches competing for the prestigious SDIT Chairman Championship Trophy.',
      category: 'sports',
      eventType: 'team',
      venue: 'SDIT Sports Arena & Main Stadium',
      startDate: futureDays(35),
      endDate: futureHours(futureDays(35), 48),
      registrationDeadline: futureDays(30),
      maxCapacity: 160,
      targetDepartments: ['ALL'],
      targetSemesters: [],
      coordinator: admin._id,
      organizingDepartment: 'CENTRAL',
      bannerUrl: 'https://images.unsplash.com/photo-1531415074868-036b1c57e329?w=800',
      status: 'published',
      isFeatured: false,
      initialRegistrations: [
        {
          student: studentRahul._id,
          ticketCode: 'SDIT-EVT-SPL202601',
          status: 'registered',
          teamName: 'CSE Super Kings',
        },
      ],
    },
    {
      title: 'FinTech Disruptions & Algorithmic Trading - Executive Guest Lecture',
      description: 'Special guest session by VP of Quant Trading from Goldman Sachs on quantitative finance, risk hedging, algorithmic order books, and regulatory compliance.',
      category: 'seminar',
      eventType: 'individual',
      venue: 'SDIT Management Studies Seminar Hall (MBA Block)',
      startDate: futureDays(12),
      endDate: futureHours(futureDays(12), 4),
      registrationDeadline: futureDays(10),
      maxCapacity: 80,
      targetDepartments: ['MBA', 'MCA'],
      targetSemesters: [1, 2, 3, 4],
      coordinator: admin._id,
      organizingDepartment: 'MBA',
      bannerUrl: 'https://images.unsplash.com/photo-1590283603385-17ffb3a7f29f?w=800',
      status: 'published',
      isFeatured: false,
      initialRegistrations: [],
    },
  ];

  let seededCount = 0;
  for (const evtData of eventsToSeed) {
    const existing = await Event.findOne({ title: evtData.title });
    if (!existing) {
      const { initialRegistrations, ...eventFields } = evtData;
      const event = new Event({
        ...eventFields,
        registrations: initialRegistrations || [],
      });
      await event.save();
      seededCount++;
    }
  }

  const totalEvents = await Event.countDocuments();
  console.log(`✨ Campus Events Seed completed: ${totalEvents} total events (${seededCount} newly created).`);
  return totalEvents;
}

module.exports = { seedEventsData };
