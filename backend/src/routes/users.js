/** Admin-only user management (the admin role's extra powers beyond staff). */
const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');
const realtime = require('../realtime');
const { schemas, parse, parseId } = require('../lib/validation');
const { toUser } = require('../lib/mappers');
const { HttpError, notFound } = require('../lib/errors');

const router = express.Router();

// GET /api/v1/users
router.get('/', async (_req, res) => {
  const { rows } = await db.query('SELECT id, name, email, role, created_at FROM users ORDER BY created_at ASC');
  res.json({ data: rows.map(toUser) });
});

// POST /api/v1/users — create an account with any role (e.g. a staff member)
router.post('/', async (req, res) => {
  const b = parse(schemas.createUser, req.body);
  const hash = await bcrypt.hash(b.password, 10);
  try {
    const { rows } = await db.query(
      `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4)
       RETURNING id, name, email, role, created_at`,
      [b.name, b.email, hash, b.role],
    );
    res.status(201).json({ data: toUser(rows[0]) });
  } catch (err) {
    if (err.code === '23505') throw new HttpError(409, 'EMAIL_TAKEN', 'An account with this email already exists');
    throw err;
  }
});

// PATCH /api/v1/users/:id/role
router.patch('/:id/role', async (req, res) => {
  const id = parseId(req.params.id, 'user id');
  const { role } = parse(schemas.changeRole, req.body);
  if (id === req.user.id) throw new HttpError(409, 'SELF_ROLE_CHANGE', 'Admins cannot change their own role');
  const { rows } = await db.query(
    'UPDATE users SET role = $2 WHERE id = $1 RETURNING id, name, email, role, created_at', [id, role],
  );
  if (!rows[0]) throw notFound('User');
  // Kick the user's live connections so they rejoin rooms that match the new role.
  realtime.disconnectUser(id);
  res.json({ data: toUser(rows[0]) });
});

module.exports = router;
