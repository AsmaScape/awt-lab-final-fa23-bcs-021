/**
 * Resource A — Events (catalogue).
 *   Staff/admin: full CRUD.  Students: read only.
 *   Reads are served cache-aside from Redis (see cache.js).
 *
 * Nested resource B under A:
 *   GET  /events/:id/reservations   staff/admin — list the reservations of one event
 *   POST /events/:id/reservations   student     — reserve seats (409 "No seats left")
 */
const express = require('express');
const db = require('../db');
const cache = require('../cache');
const realtime = require('../realtime');
const { schemas, parse, parseId } = require('../lib/validation');
const { toEvent, toReservation, toSeatsChanged } = require('../lib/mappers');
const { badRequest, notFound, conflict } = require('../lib/errors');
const { ACTIVE } = require('../lib/transitions');
const { authorize } = require('../middleware/auth');
const { createReservation, promoteWaitlist } = require('../services/reservations');

const router = express.Router();
const staffOnly = authorize('staff', 'admin');

// ---------------------------------------------------------------- reads (cached)

// GET /api/v1/events
router.get('/', async (_req, res) => {
  const { value, hit } = await cache.getOrLoad('list', async () => {
    const { rows } = await db.query('SELECT * FROM events ORDER BY starts_at ASC, id ASC');
    return rows.map(toEvent);
  });
  res.set('X-Cache', hit ? 'HIT' : 'MISS').json({ data: value });
});

// GET /api/v1/events/:id
router.get('/:id', async (req, res) => {
  const id = parseId(req.params.id, 'event id');
  const { value, hit } = await cache.getOrLoad(`item:${id}`, async () => {
    const { rows } = await db.query('SELECT * FROM events WHERE id = $1', [id]);
    return rows[0] ? toEvent(rows[0]) : null;
  });
  if (!value) throw notFound('Event');
  res.set('X-Cache', hit ? 'HIT' : 'MISS').json({ data: value });
});

// ---------------------------------------------------------------- writes (staff/admin)

// POST /api/v1/events
router.post('/', staffOnly, async (req, res) => {
  const b = parse(schemas.createEvent, req.body);
  const { rows } = await db.query(
    `INSERT INTO events (title, description, venue, starts_at, ends_at, capacity, created_by, category)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
    [b.title, b.description, b.venue, b.startsAt, b.endsAt, b.capacity, req.user.id, b.category],
  );
  const event = rows[0];
  await cache.invalidateCatalogue();
  realtime.emitSeatsChanged(toSeatsChanged(event, 'event.created'));
  res.status(201).location(`/api/v1/events/${event.id}`).json({ data: toEvent(event) });
});

// PATCH /api/v1/events/:id  (partial update)
router.patch('/:id', staffOnly, async (req, res) => {
  const id = parseId(req.params.id, 'event id');
  const b = parse(schemas.updateEvent, req.body);

  const event = await db.withTransaction(async (client) => {
    const { rows } = await client.query('SELECT * FROM events WHERE id = $1 FOR UPDATE', [id]);
    const current = rows[0];
    if (!current) throw notFound('Event');

    const startsAt = b.startsAt ? new Date(b.startsAt) : current.starts_at;
    const endsAt = b.endsAt ? new Date(b.endsAt) : current.ends_at;
    if (endsAt <= startsAt) throw badRequest('endsAt must be after startsAt');

    if (b.capacity !== undefined && b.capacity < current.seats_reserved) {
      throw conflict('CAPACITY_BELOW_RESERVED',
        `Capacity cannot be lower than the ${current.seats_reserved} seats already reserved`,
        { seatsReserved: current.seats_reserved, requestedCapacity: b.capacity });
    }

    const { rows: updated } = await client.query(
      `UPDATE events SET
         title = COALESCE($2, title), description = COALESCE($3, description), venue = COALESCE($4, venue),
         starts_at = $5, ends_at = $6, capacity = COALESCE($7, capacity),
         category = COALESCE($8, category), updated_at = now()
       WHERE id = $1 RETURNING *`,
      [id, b.title ?? null, b.description ?? null, b.venue ?? null, startsAt, endsAt, b.capacity ?? null, b.category ?? null],
    );
    return promoteWaitlist(client, updated[0]); // more seats may let waiting students in
  });

  await cache.invalidateCatalogue();
  realtime.emitSeatsChanged(toSeatsChanged(event, 'event.updated'));
  res.json({ data: toEvent(event) });
});

// DELETE /api/v1/events/:id
router.delete('/:id', staffOnly, async (req, res) => {
  const id = parseId(req.params.id, 'event id');
  await db.withTransaction(async (client) => {
    const { rows } = await client.query('SELECT id FROM events WHERE id = $1 FOR UPDATE', [id]);
    if (!rows[0]) throw notFound('Event');
    const { rows: active } = await client.query(
      'SELECT COUNT(*)::int AS n FROM reservations WHERE event_id = $1 AND status = ANY($2)', [id, ACTIVE],
    );
    if (active[0].n > 0) {
      throw conflict('EVENT_HAS_ACTIVE_RESERVATIONS',
        `Event has ${active[0].n} pending/confirmed reservation(s); cancel or complete them first`,
        { activeReservations: active[0].n });
    }
    // completed / cancelled history rows are removed with the event (ON DELETE CASCADE)
    await client.query('DELETE FROM events WHERE id = $1', [id]);
  });
  await cache.invalidateCatalogue();
  realtime.emitSeatsChanged({ eventId: id, deleted: true, reason: 'event.deleted', at: new Date().toISOString() });
  res.status(204).end();
});

// ---------------------------------------------------------------- nested reservations

// GET /api/v1/events/:id/reservations — staff/admin list the B of one A
router.get('/:id/reservations', staffOnly, async (req, res) => {
  const id = parseId(req.params.id, 'event id');
  const { status } = parse(schemas.reservationFilter, req.query);
  const exists = await db.query('SELECT 1 FROM events WHERE id = $1', [id]);
  if (!exists.rows[0]) throw notFound('Event');
  const { rows } = await db.query(
    `SELECT r.*, u.name AS student_name, u.email AS student_email, e.title AS event_title, e.starts_at AS event_starts_at
       FROM reservations r
       JOIN users u  ON u.id = r.student_id
       JOIN events e ON e.id = r.event_id
      WHERE r.event_id = $1 AND ($2::reservation_status IS NULL OR r.status = $2)
      ORDER BY r.created_at ASC`,
    [id, status ?? null],
  );
  res.json({ data: rows.map(toReservation) });
});

// POST /api/v1/events/:id/reservations — a student reserves seats
router.post('/:id/reservations', authorize('student'), async (req, res) => {
  const eventId = parseId(req.params.id, 'event id');
  const { seats } = parse(schemas.createReservation, req.body);

  const dto = await createReservation(req.user, eventId, seats);
  res.status(201).location(`/api/v1/reservations/${dto.id}`).json({ data: dto });
});

module.exports = router;
