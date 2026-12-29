/** Final contract — Booking B = Reservation. Every route here is behind `authenticate`. */
const express = require('express');
const db = require('../db');
const { schemas, parse } = require('../lib/validation');
const { toReservation } = require('../lib/mappers');
const { notFound } = require('../lib/errors');
const { authorize } = require('../middleware/auth');
const { SELECT_JOINED, createReservation, changeStatus } = require('../services/reservations');

const router = express.Router();
const staffOnly = authorize('staff', 'admin');
const toBooking = ({ eventId, ...rest }) => ({ ...rest, resourceId: eventId });

// POST /api/v1/bookings { resourceId, seats } → 201 | 409 No seats left | 422 invalid
router.post('/', authorize('student'), async (req, res) => {
  const { resourceId, seats } = parse(schemas.createBooking, req.body, 422);
  const booking = await createReservation(req.user, resourceId, seats);
  res.status(201).json({ data: toBooking(booking) });
});

// GET /api/v1/bookings/mine
router.get('/mine', authorize('student'), async (req, res) => {
  const { rows } = await db.query(`${SELECT_JOINED} WHERE r.student_id = $1 ORDER BY r.created_at DESC`, [req.user.id]);
  res.json({ data: rows.map(toReservation).map(toBooking) });
});

// GET /api/v1/bookings — addition to the contract: staff need to see bookings to change their status
router.get('/', staffOnly, async (_req, res) => {
  const { rows } = await db.query(`${SELECT_JOINED} ORDER BY r.created_at DESC LIMIT 200`);
  res.json({ data: rows.map(toReservation).map(toBooking) });
});

// PATCH /api/v1/bookings/:id/status { status } — forward only, 409 INVALID_TRANSITION otherwise
router.patch('/:id/status', staffOnly, async (req, res) => {
  if (!schemas.uuid.safeParse(req.params.id).success) throw notFound('Booking');
  const { status } = parse(schemas.changeStatus, req.body, 422);
  res.json({ data: toBooking(await changeStatus(req.user, req.params.id, status)) });
});

module.exports = router;
