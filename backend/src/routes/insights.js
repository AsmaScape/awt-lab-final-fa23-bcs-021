/** Numbers for the staff insights page (staff/admin, enforced in app.js). */
const express = require('express');
const db = require('../db');

const router = express.Router();

// GET /api/v1/insights
router.get('/', async (_req, res) => {
  const [totals, events, daily] = await Promise.all([
    db.query(`
      SELECT (SELECT COUNT(*)::int FROM events WHERE starts_at > now()) AS "upcomingEvents",
             (SELECT COALESCE(SUM(seats_reserved), 0)::int FROM events WHERE starts_at > now()) AS "seatsReserved",
             (SELECT COALESCE(SUM(capacity), 0)::int FROM events WHERE starts_at > now()) AS "seatsTotal",
             (SELECT COUNT(*)::int FROM reservations WHERE status = 'pending') AS "pendingBookings",
             (SELECT COUNT(*)::int FROM waitlist w JOIN events e ON e.id = w.event_id WHERE e.starts_at > now()) AS "waiting"`),
    db.query(`
      SELECT id, title, capacity, seats_reserved AS "seatsReserved",
             (SELECT COUNT(*)::int FROM waitlist WHERE event_id = events.id) AS waiting
        FROM events WHERE starts_at > now()
       ORDER BY seats_reserved::float / capacity DESC, starts_at LIMIT 10`),
    // Every one of the last 14 days (Pakistan time), including days without bookings
    db.query(`
      SELECT to_char(d, 'YYYY-MM-DD') AS day, COUNT(r.id)::int AS bookings
        FROM generate_series((now() AT TIME ZONE 'Asia/Karachi')::date - 13, (now() AT TIME ZONE 'Asia/Karachi')::date, '1 day') d
        LEFT JOIN reservations r ON (r.created_at AT TIME ZONE 'Asia/Karachi')::date = d::date
       GROUP BY d ORDER BY d`),
  ]);
  res.json({ data: { totals: totals.rows[0], events: events.rows, daily: daily.rows } });
});

module.exports = router;
