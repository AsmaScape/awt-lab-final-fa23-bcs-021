/** Final contract — public catalogue. Resource A = Event. */
const express = require('express');
const db = require('../db');
const cache = require('../cache');
const { schemas, parse, likePattern } = require('../lib/validation');
const { toEvent } = require('../lib/mappers');
const { notFound } = require('../lib/errors');

// Fixed SQL fragments; the query string only chooses between them.
const ORDER = { date: 'starts_at ASC', seats: 'capacity - seats_reserved DESC', title: 'title ASC' };

const router = express.Router();

// GET /api/v1/resources?page=&limit=&q=&category=&sort=&available=
router.get('/', async (req, res) => {
  const { page, limit, q, category, sort, available } = parse(schemas.resourceQuery, req.query, 422);
  // Only events that can still be booked; a started event stays reachable by its own URL.
  const where = `WHERE starts_at > now() AND (title ILIKE $1 OR venue ILIKE $1 OR description ILIKE $1)
    AND ($2::text IS NULL OR category = $2) AND (NOT $3 OR seats_reserved < capacity)`;
  const filters = [likePattern(q), category ?? null, Boolean(available)];
  const [{ rows: count }, { rows }] = await Promise.all([
    db.query(`SELECT COUNT(*)::int AS total FROM events ${where}`, filters),
    db.query(`SELECT * FROM events ${where} ORDER BY ${ORDER[sort]}, id ASC LIMIT $4 OFFSET $5`, [...filters, limit, (page - 1) * limit]),
  ]);
  const { total } = count[0];
  res.json({ data: rows.map(toEvent), meta: { page, limit, total, totalPages: Math.ceil(total / limit) } });
});

// GET /api/v1/resources/:id — a malformed id cannot exist, so it is a 404 as well
router.get('/:id', async (req, res) => {
  if (!schemas.uuid.safeParse(req.params.id).success) throw notFound('Event');
  const { value } = await cache.getOrLoad(`item:${req.params.id}`, async () => {
    const { rows } = await db.query('SELECT * FROM events WHERE id = $1', [req.params.id]);
    return rows[0] ? toEvent(rows[0]) : null;
  });
  if (!value) throw notFound('Event');
  res.json({ data: value });
});

module.exports = router;
