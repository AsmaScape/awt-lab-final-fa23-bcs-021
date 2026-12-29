/**
 * Socket.IO real-time hub.
 *
 * Every socket must present a valid JWT in the handshake (`auth: { token }`).
 * On connect it is placed in rooms:
 *   user:{id}     — private room, only that user's sockets
 *   role:staff    — staff and admin sockets (they manage all reservations)
 *
 * Events emitted by the server (clients never emit domain events; all writes go through REST):
 *   seats:changed        → broadcast to everyone (availability is public to all signed-in users)
 *   reservation:updated  → user:{studentId} + role:staff only
 *                          (a student receives ONLY their own booking updates)
 */
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const config = require('./config');
const db = require('./db');

let io = null;

function attachRealtime(httpServer) {
  io = new Server(httpServer, { cors: { origin: config.corsOrigin } });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('UNAUTHORIZED'));
      const payload = jwt.verify(token, config.jwtSecret);
      const { rows } = await db.query('SELECT id, role FROM users WHERE id = $1', [payload.sub]);
      if (!rows[0]) return next(new Error('UNAUTHORIZED'));
      socket.data.user = rows[0];
      socket.data.exp = payload.exp; // seconds since epoch
      return next();
    } catch {
      return next(new Error('UNAUTHORIZED'));
    }
  });

  io.on('connection', (socket) => {
    const { id, role } = socket.data.user;
    socket.join(`user:${id}`);
    if (role === 'staff' || role === 'admin') socket.join('role:staff');

    // A socket must not outlive the token it was opened with.
    if (socket.data.exp) {
      const ms = socket.data.exp * 1000 - Date.now();
      const timer = setTimeout(() => socket.disconnect(true), Math.max(ms, 0));
      socket.on('disconnect', () => clearTimeout(timer));
    }
    socket.emit('connected', { userId: id, role });
  });

  return io;
}

/**
 * Force a user's sockets to reconnect (e.g. after a role change) so room membership is
 * recomputed from the database; otherwise a demoted staff member would stay in role:staff.
 */
function disconnectUser(userId) {
  if (io) io.in(`user:${userId}`).disconnectSockets(true);
}

/** Public availability change for one event. */
function emitSeatsChanged(payload) {
  if (io) io.emit('seats:changed', payload);
}

/** Private booking update: the owning student + staff/admin only. */
function emitReservationUpdated(reservation, { previousStatus = null, reason }) {
  if (!io) return;
  io.to(`user:${reservation.studentId}`).to('role:staff').emit('reservation:updated', {
    reservation,
    previousStatus,
    reason,
    at: new Date().toISOString(),
  });
}

async function closeRealtime() {
  if (io) await io.close();
  io = null;
}

module.exports = { attachRealtime, emitSeatsChanged, emitReservationUpdated, disconnectUser, closeRealtime };
