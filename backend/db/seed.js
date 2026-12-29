// Seeds the exam test users and events. Usage: npm run db:seed   (safe to re-run; resets demo data)
const bcrypt = require('bcryptjs');
const { pool } = require('../src/db');
const { migrate } = require('./migrate');

const PASSWORD = 'pass1234'; // required by the exam paper
const USERS = [
  { name: 'Staff One', username: 'staff1', role: 'staff' },
  { name: 'Student One', username: 'student1', role: 'student' },
  { name: 'Student Two', username: 'student2', role: 'student' },
];

/** `days` from today at `hour` o'clock Pakistan time (UTC+5). */
const at = (days, hour) => {
  const d = new Date(Date.now() + days * 86400000);
  d.setUTCHours(hour - 5, 0, 0, 0);
  return d.toISOString();
};

// [title, venue, description, days ahead, start hour, end hour, capacity]
const EVENTS = [
  ['Intro to Cloud Computing Seminar', 'Auditorium A', 'A guest talk on cloud-native applications, containers and what a first cloud job looks like.', 14, 10, 12, 80],
  ['Web Technologies Workshop', 'Lab 4, CS Block', 'Hands-on session: build and deploy a small React and Node.js application in one afternoon.', 17, 14, 17, 40],
  ['Career Fair Info Session', 'Seminar Hall', 'Meet recruiters before the career fair and get your CV reviewed. Very limited seats.', 20, 11, 13, 3],
  ['Final Year Project Clinic', 'Meeting Room 2', 'One-hour feedback slots with supervisors for final year project teams.', 22, 9, 11, 2],
  ['Database Tuning Masterclass', 'Lab 2, CS Block', 'Indexes, query plans and transactions in PostgreSQL, using a real slow query.', 26, 10, 13, 30],
  ['Mobile App Showcase', 'Auditorium B', 'Student teams demo the Android and iOS apps they built this semester.', 30, 15, 18, 120],
  ['Cyber Security Awareness Day', 'Auditorium A', 'Phishing, passwords and safe browsing, with a live capture-the-flag demo.', 34, 9, 13, 150],
  ['UI/UX Design Sprint', 'Design Studio', 'Take one campus problem from sketch to clickable prototype in a day.', 38, 9, 16, 24],
  ['Machine Learning Reading Group', 'Library Room 3', 'We read and discuss one paper a week. No prior experience needed.', 41, 16, 18, 15],
  ['Open Source Contribution Night', 'Lab 4, CS Block', 'Make your first pull request with mentors on hand.', 45, 17, 20, 35],
  ['Entrepreneurship Panel', 'Seminar Hall', 'Four alumni founders on starting a company straight after graduation.', 50, 11, 13, 90],
  ['Inter-University Programming Contest', 'Lab 1 and Lab 2', 'Teams of three, five hours, ten problems.', 57, 9, 15, 60],
  ['Photography Walk', 'Main Gate', 'A guided walk around campus at golden hour. Phones welcome.', 63, 16, 18, 20],
  ['Annual Tech Quiz', 'Auditorium B', 'Rapid-fire rounds on computing history, hardware and pop culture.', 70, 14, 16, 100],
];

const CATEGORY = {
  'Intro to Cloud Computing Seminar': 'Seminar',
  'Web Technologies Workshop': 'Workshop',
  'Career Fair Info Session': 'Career',
  'Final Year Project Clinic': 'Career',
  'Database Tuning Masterclass': 'Workshop',
  'Mobile App Showcase': 'Social',
  'Cyber Security Awareness Day': 'Seminar',
  'UI/UX Design Sprint': 'Workshop',
  'Machine Learning Reading Group': 'Social',
  'Open Source Contribution Night': 'Workshop',
  'Entrepreneurship Panel': 'Career',
  'Inter-University Programming Contest': 'Competition',
  'Photography Walk': 'Social',
  'Annual Tech Quiz': 'Competition',
};

async function seed() {
  await migrate();
  const hash = await bcrypt.hash(PASSWORD, 10);
  await pool.query('TRUNCATE waitlist, reservations, events, users RESTART IDENTITY CASCADE');
  const ids = {};
  for (const u of USERS) {
    const { rows } = await pool.query(
      'INSERT INTO users (name, username, email, password_hash, role) VALUES ($1, $2, $3, $4, $5) RETURNING id',
      [u.name, u.username, `${u.username}@cui.edu.pk`, hash, u.role],
    );
    ids[u.username] = rows[0].id;
  }
  for (const [title, venue, description, days, start, end, capacity] of EVENTS) {
    await pool.query(
      `INSERT INTO events (title, description, venue, starts_at, ends_at, capacity, created_by, category)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [title, description, venue, at(days, start), at(days, end), capacity, ids.staff1, CATEGORY[title]],
    );
  }
  // student2 already holds both clinic seats, so that event demonstrates "No seats left".
  await pool.query(
    `WITH e AS (UPDATE events SET seats_reserved = 2 WHERE title = 'Final Year Project Clinic' RETURNING id)
     INSERT INTO reservations (event_id, student_id, seats, status) SELECT id, $1, 2, 'confirmed' FROM e`,
    [ids.student2],
  );
  console.log(`Seeded ${EVENTS.length} events and users ${USERS.map((u) => u.username).join(', ')}.`);
}

if (require.main === module) {
  seed().then(() => pool.end()).catch((err) => { console.error(err); process.exit(1); });
}

module.exports = { seed, PASSWORD, CATEGORY };
