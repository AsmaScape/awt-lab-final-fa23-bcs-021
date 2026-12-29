/**
 * Waitlist for full events. Students only (enforced in app.js).
 * When seats are released, promoteWaitlist() turns the oldest fitting entries into bookings.
 */
const express = require('express');
const db = require('../db');
const { schemas, parse } = require('../lib/validation');
const { notFound, conflict } = require('../lib/errors');

const router = express.Router();

const SELECT = `
  SELECT w.id, w.event_id AS "resourceId", w.seats, w.created_at AS "createdAt",
         e.title AS "eventTitle", e.starts_at AS "eventStartsAt",
         (SELECT COUNT(*)::int FROM waitlist o
           WHERE o.event_id = w.event_id AND (o.created_at, o.id) <= (w.created_at, w.id)) AS position
    FROM waitlist w JOIN events e ON e.id = w.event_id`;

// GET /api/v1/waitlist/mine
router.get('/mine', async (req, res) => {
  const { rows } = await db.query(`${SELECT} WHERE w.student_id = $1 AND e.starts_at > now() ORDER BY e.starts_at`, [req.user.id]);
  res.json({ data: rows });
});

// POST /api/v1/waitlist { resourceId, seats }
router.post('/', async (req, res) => {
  const { resourceId, seats } = parse(schemas.createBooking, req.body, 422);
  const id = await db.withTransaction(async (client) => {
    // Lock the event so seats cannot be released between this check and the insert.
    const { rows } = await client.query('SELECT *, starts_at <= now() AS started FROM events WHERE id = $1 FOR UPDATE', [resourceId]);
    const event = rows[0];
    if (!event) throw notFound('Event');
    if (event.started) throw conflict('EVENT_STARTED', 'This event has already started');
    if (seats > event.capacity) throw conflict('OVER_CAPACITY', `This event only has ${event.capacity} seats in total`);
    if (seats <= event.capacity - event.seats_reserved) {
      throw conflict('SEATS_AVAILABLE', 'Seats are available, so you can book them now');
    }
    const { rows: added } = await client.query(
      `INSERT INTO waitlist (event_id, student_id, seats) VALUES ($1, $2, $3)
       ON CONFLICT (event_id, student_id) DO NOTHING RETURNING id`, [resourceId, req.user.id, seats],
    );
    if (!added[0]) throw conflict('ALREADY_WAITING', 'You are already on the waitlist for this event');
    return added[0].id;
  });
  const { rows } = await db.query(`${SELECT} WHERE w.id = $1`, [id]);
  res.status(201).json({ data: rows[0] });
});

// DELETE /api/v1/waitlist/:id
router.delete('/:id', async (req, res) => {
  if (!schemas.uuid.safeParse(req.params.id).success) throw notFound('Waitlist entry');
  const { rowCount } = await db.query('DELETE FROM waitlist WHERE id = $1 AND student_id = $2', [req.params.id, req.user.id]);
  if (!rowCount) throw notFound('Waitlist entry');
  res.json({ data: { id: req.params.id } });
});

module.exports = router;
