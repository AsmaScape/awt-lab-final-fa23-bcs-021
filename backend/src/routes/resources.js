/** Final contract — public catalogue. Resource A = Event. */
const express = require('express');
const db = require('../db');
const cache = require('../cache');
const { schemas, parse } = require('../lib/validation');
const { toEvent } = require('../lib/mappers');
const { notFound } = require('../lib/errors');

const router = express.Router();

// GET /api/v1/resources?page=&limit=&q=
router.get('/', async (req, res) => {
  const { page, limit, q } = parse(schemas.resourceQuery, req.query, 422);
  const pattern = `%${q.replace(/[\\%_]/g, '\\$&')}%`; // treat % and _ in the search text literally
  // Only events that can still be booked; a started event stays reachable by its own URL.
  const where = 'WHERE starts_at > now() AND (title ILIKE $1 OR venue ILIKE $1 OR description ILIKE $1)';
  const [{ rows: count }, { rows }] = await Promise.all([
    db.query(`SELECT COUNT(*)::int AS total FROM events ${where}`, [pattern]),
    db.query(`SELECT * FROM events ${where} ORDER BY starts_at ASC, id ASC LIMIT $2 OFFSET $3`, [pattern, limit, (page - 1) * limit]),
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
