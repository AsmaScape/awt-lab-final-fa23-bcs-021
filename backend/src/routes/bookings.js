/** Final contract — Booking B = Reservation. Every route here is behind `authenticate`. */
const express = require('express');
const db = require('../db');
const { schemas, parse, likePattern } = require('../lib/validation');
const { toReservation } = require('../lib/mappers');
const { notFound, conflict } = require('../lib/errors');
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
router.get('/', staffOnly, async (req, res) => {
  const { page, limit, q, status } = parse(schemas.bookingQuery, req.query, 422);
  const where = `WHERE ($1::reservation_status IS NULL OR r.status = $1)
    AND (e.title ILIKE $2 OR u.name ILIKE $2 OR r.ticket_code ILIKE $2)`;
  const filters = [status ?? null, likePattern(q)];
  const [{ rows: count }, { rows }] = await Promise.all([
    db.query(`SELECT COUNT(*)::int AS total FROM (${SELECT_JOINED} ${where}) t`, filters),
    db.query(`${SELECT_JOINED} ${where} ORDER BY r.created_at DESC, r.id LIMIT $3 OFFSET $4`, [...filters, limit, (page - 1) * limit]),
  ]);
  const { total } = count[0];
  res.json({ data: rows.map(toReservation).map(toBooking), meta: { page, limit, total, totalPages: Math.ceil(total / limit) } });
});

// POST /api/v1/bookings/check-in { code } — staff scan a ticket at the door
const NOT_ADMITTED = {
  pending: 'This booking has not been confirmed yet.',
  completed: 'This ticket has already been used.',
  cancelled: 'This booking was cancelled.',
};
router.post('/check-in', staffOnly, async (req, res) => {
  const { code } = parse(schemas.checkIn, req.body, 422);
  const { rows } = await db.query('SELECT id, status FROM reservations WHERE ticket_code = $1', [code]);
  if (!rows[0]) throw notFound('Ticket');
  if (rows[0].status !== 'confirmed') throw conflict('NOT_ADMITTED', NOT_ADMITTED[rows[0].status]);
  // changeStatus locks the row, so two scans at the same moment cannot both succeed.
  res.json({ data: toBooking(await changeStatus(req.user, rows[0].id, 'completed')) });
});

// GET /api/v1/bookings/:id — the student's own booking (404 for anyone else's)
router.get('/:id', authorize('student'), async (req, res) => {
  if (!schemas.uuid.safeParse(req.params.id).success) throw notFound('Booking');
  const { rows } = await db.query(`${SELECT_JOINED} WHERE r.id = $1 AND r.student_id = $2`, [req.params.id, req.user.id]);
  if (!rows[0]) throw notFound('Booking');
  res.json({ data: toBooking(toReservation(rows[0])) });
});

// DELETE /api/v1/bookings/:id — a student cancels their own booking; the seats are released
router.delete('/:id', authorize('student'), async (req, res) => {
  if (!schemas.uuid.safeParse(req.params.id).success) throw notFound('Booking');
  res.json({ data: toBooking(await changeStatus(req.user, req.params.id, 'cancelled')) });
});

// PATCH /api/v1/bookings/:id/status { status } — forward only, 409 INVALID_TRANSITION otherwise
router.patch('/:id/status', staffOnly, async (req, res) => {
  if (!schemas.uuid.safeParse(req.params.id).success) throw notFound('Booking');
  const { status } = parse(schemas.changeStatus, req.body, 422);
  res.json({ data: toBooking(await changeStatus(req.user, req.params.id, status)) });
});

module.exports = router;
