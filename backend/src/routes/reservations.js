/**
 * Resource B — Reservations.
 *   GET   /reservations        student: only their own · staff/admin: all
 *   GET   /reservations/:id    student: only their own (403 otherwise) · staff/admin: any
 *   PATCH /reservations/:id    { status } — forward-only lifecycle
 *                              student: may only set "cancelled" on their own reservation
 *                              staff/admin: confirmed / completed / cancelled
 * (Creation lives under the nested URI POST /events/:id/reservations.)
 */
const express = require('express');
const db = require('../db');
const { schemas, parse, parseId } = require('../lib/validation');
const { toReservation } = require('../lib/mappers');
const { notFound, forbidden } = require('../lib/errors');
const { isStaff } = require('../middleware/auth');
const { SELECT_JOINED, changeStatus } = require('../services/reservations');

const router = express.Router();

// GET /api/v1/reservations
router.get('/', async (req, res) => {
  const { status, eventId } = parse(schemas.reservationFilter, req.query);
  // Ownership scoping happens in SQL, not in the client: a student's query is ALWAYS filtered.
  const studentFilter = isStaff(req.user) ? null : req.user.id;
  const { rows } = await db.query(
    `${SELECT_JOINED}
      WHERE ($1::uuid IS NULL OR r.student_id = $1)
        AND ($2::reservation_status IS NULL OR r.status = $2)
        AND ($3::uuid IS NULL OR r.event_id = $3)
      ORDER BY r.created_at DESC`,
    [studentFilter, status ?? null, eventId ?? null],
  );
  res.json({ data: rows.map(toReservation) });
});

// GET /api/v1/reservations/:id
router.get('/:id', async (req, res) => {
  const id = parseId(req.params.id, 'reservation id');
  const { rows } = await db.query(`${SELECT_JOINED} WHERE r.id = $1`, [id]);
  const row = rows[0];
  if (!row) throw notFound('Reservation');
  if (!isStaff(req.user) && row.student_id !== req.user.id) throw forbidden('You can only view your own reservations');
  res.json({ data: toReservation(row) });
});

// PATCH /api/v1/reservations/:id   { "status": "confirmed" | "completed" | "cancelled" }
router.patch('/:id', async (req, res) => {
  const id = parseId(req.params.id, 'reservation id');
  const { status: target } = parse(schemas.changeStatus, req.body);
  const dto = await changeStatus(req.user, id, target);
  res.json({ data: dto });
});

module.exports = router;
