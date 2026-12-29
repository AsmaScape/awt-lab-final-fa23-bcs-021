const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db');
const { schemas, parse } = require('../lib/validation');
const { toUser } = require('../lib/mappers');
const { HttpError, unauthorized } = require('../lib/errors');
const { signToken, authenticate } = require('../middleware/auth');

const router = express.Router();
// Hash of a random value, compared against when the email is unknown (timing equalisation).
const DUMMY_HASH = bcrypt.hashSync(require('crypto').randomBytes(16).toString('hex'), 10);

// POST /api/v1/auth/register — public self-registration. Always creates a STUDENT.
// (Staff/admin accounts are created by an admin via /api/v1/users.)
router.post('/register', async (req, res) => {
  const body = parse(schemas.register, req.body);
  const hash = await bcrypt.hash(body.password, 10);
  try {
    const { rows } = await db.query(
      `INSERT INTO users (name, email, password_hash, role, username) VALUES ($1, $2, $3, 'student', $4)
       RETURNING id, name, email, username, role, created_at`,
      [body.name, body.email, hash, body.username ?? null],
    );
    const user = toUser(rows[0]);
    res.status(201).json({ user, token: signToken(user) });
  } catch (err) {
    if (err.constraint === 'users_username_key') throw new HttpError(409, 'USERNAME_TAKEN', 'This username is already taken');
    if (err.code === '23505') throw new HttpError(409, 'EMAIL_TAKEN', 'An account with this email already exists');
    throw err;
  }
});

// POST /api/v1/auth/login
router.post('/login', async (req, res) => {
  const body = parse(schemas.login, req.body);
  const { rows } = body.username
    ? await db.query('SELECT * FROM users WHERE username = $1', [body.username])
    : await db.query('SELECT * FROM users WHERE email = $1', [body.email]);
  const row = rows[0];
  // Same message AND the same bcrypt work for unknown email and wrong password, so neither the
  // response nor its timing reveals which accounts exist.
  const ok = await bcrypt.compare(body.password, row ? row.password_hash : DUMMY_HASH);
  if (!row || !ok) {
    throw unauthorized(`Invalid ${body.username ? 'username' : 'email'} or password`);
  }
  const user = toUser(row);
  const accessToken = signToken(user);
  res.json({ accessToken, user, token: accessToken }); // `token` kept for the midterm client
});

// GET /api/v1/auth/me
router.get('/me', authenticate, (req, res) => {
  res.json({ user: toUser(req.user) });
});

module.exports = router;
