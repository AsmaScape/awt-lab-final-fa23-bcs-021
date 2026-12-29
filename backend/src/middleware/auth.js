const jwt = require('jsonwebtoken');
const config = require('../config');
const db = require('../db');
const { unauthorized, forbidden } = require('../lib/errors');

function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role, name: user.name }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
}

/**
 * Authentication: verify the Bearer JWT, then load the user from the DB so that a role change
 * or a deleted account takes effect immediately (the token's role claim is not trusted blindly).
 */
async function authenticate(req, _res, next) {
  const header = req.get('authorization') || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) return next(unauthorized());
  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret);
  } catch {
    return next(unauthorized('Invalid or expired token'));
  }
  const { rows } = await db.query('SELECT id, name, email, role, created_at FROM users WHERE id = $1', [payload.sub]);
  if (!rows[0]) return next(unauthorized('User no longer exists'));
  req.user = rows[0];
  return next();
}

/** Authorization (RBAC): allow only the listed roles. */
const authorize = (...roles) => (req, _res, next) =>
  roles.includes(req.user.role) ? next() : next(forbidden(`Requires role: ${roles.join(' or ')}`));

const isStaff = (user) => user.role === 'staff' || user.role === 'admin';

module.exports = { signToken, authenticate, authorize, isStaff };
