/**
 * Reservation rules, shared by the midterm routes (/events/:id/reservations, /reservations)
 * and the final-exam contract (/bookings), so both enforce exactly the same behaviour.
 */
const db = require('../db');
const cache = require('../cache');
const realtime = require('../realtime');
const { toReservation, toSeatsChanged } = require('../lib/mappers');
const { notFound, forbidden, conflict } = require('../lib/errors');
const { canTransition, ALLOWED } = require('../lib/transitions');
const { isStaff } = require('../middleware/auth');

const SELECT_JOINED = `
  SELECT r.*, e.title AS event_title, e.starts_at AS event_starts_at,
         e.ends_at AS event_ends_at, e.venue AS event_venue,
         u.name AS student_name, u.email AS student_email
    FROM reservations r
    JOIN events e ON e.id = r.event_id
    JOIN users  u ON u.id = r.student_id`;

/**
 * Give free seats to waiting students, oldest entry first. An entry that needs more seats than
 * are free is skipped, so one large group does not block everyone behind it.
 * Must run in the transaction that freed the seats, with the event row already locked.
 */
async function promoteWaitlist(client, event) {
  const { rows: waiting } = await client.query(
    `SELECT w.* FROM waitlist w JOIN events e ON e.id = w.event_id
      WHERE w.event_id = $1 AND e.starts_at > now() ORDER BY w.created_at, w.id`, [event.id],
  );
  let free = event.capacity - event.seats_reserved;
  for (const entry of waiting.filter(() => free > 0)) {
    if (entry.seats > free) continue;
    free -= entry.seats;
    await client.query('DELETE FROM waitlist WHERE id = $1', [entry.id]);
    await client.query(
      'INSERT INTO reservations (event_id, student_id, seats, from_waitlist) VALUES ($1, $2, $3, true)',
      [event.id, entry.student_id, entry.seats],
    );
  }
  const { rows } = await client.query(
    'UPDATE events SET seats_reserved = capacity - $2 WHERE id = $1 RETURNING *', [event.id, free],
  );
  return rows[0];
}

/** Reserve seats for a student. Throws 409 NO_SEATS_LEFT when the event cannot fit them. */
async function createReservation(user, eventId, seats) {
  const { reservation, event } = await db.withTransaction(async (client) => {
    // Atomic capacity check-and-claim: the row lock taken by this UPDATE serialises concurrent
    // bookings for the same event, and the WHERE clause is re-evaluated after the lock is
    // acquired, so two students can never both get the last seat.
    const { rows: claimed } = await client.query(
      `UPDATE events SET seats_reserved = seats_reserved + $2, updated_at = now()
        WHERE id = $1 AND seats_reserved + $2 <= capacity AND starts_at > now()
        RETURNING *`,
      [eventId, seats],
    );
    if (!claimed[0]) {
      // Use the database clock (same now() as the UPDATE above) to decide why it failed.
      const { rows } = await client.query('SELECT *, starts_at <= now() AS started FROM events WHERE id = $1', [eventId]);
      const ev = rows[0];
      if (!ev) throw notFound('Event');
      if (ev.started) {
        throw conflict('EVENT_STARTED', 'This event has already started; reservations are closed');
      }
      throw conflict('NO_SEATS_LEFT', 'No seats left', {
        requested: seats, seatsAvailable: ev.capacity - ev.seats_reserved,
      });
    }
    const { rows } = await client.query(
      `INSERT INTO reservations (event_id, student_id, seats) VALUES ($1, $2, $3) RETURNING *`,
      [eventId, user.id, seats],
    );
    return { reservation: rows[0], event: claimed[0] };
  });

  // Side effects only AFTER commit: invalidate cache, then push live updates.
  await cache.invalidateCatalogue();
  const dto = toReservation({
    ...reservation,
    event_title: event.title,
    event_starts_at: event.starts_at,
    event_ends_at: event.ends_at,
    event_venue: event.venue,
    student_name: user.name,
    student_email: user.email,
  });
  realtime.emitSeatsChanged(toSeatsChanged(event, 'reservation.created'));
  realtime.emitReservationUpdated(dto, { previousStatus: null, reason: 'reservation.created' });
  return dto;
}

/** Move a reservation forward (staff) or cancel it (owner). */
async function changeStatus(user, id, target) {
  const staff = isStaff(user);

  const result = await db.withTransaction(async (client) => {
    const { rows } = await client.query('SELECT * FROM reservations WHERE id = $1 FOR UPDATE', [id]);
    const current = rows[0];
    if (!current) throw notFound('Reservation');

    if (!staff) {
      if (current.student_id !== user.id) throw forbidden('You can only change your own reservations');
      if (target !== 'cancelled') throw forbidden('Students can only cancel a reservation');
    }
    if (!canTransition(current.status, target)) {
      throw conflict('INVALID_TRANSITION', `Cannot move a reservation from "${current.status}" to "${target}"`, {
        from: current.status, to: target, allowed: ALLOWED[current.status],
      });
    }

    const { rows: upd } = await client.query(
      'UPDATE reservations SET status = $2, updated_at = now() WHERE id = $1 RETURNING *', [id, target],
    );
    let event = null;
    if (target === 'cancelled') {
      // Release the seats back to the event.
      const { rows: ev } = await client.query(
        `UPDATE events SET seats_reserved = seats_reserved - $2, updated_at = now() WHERE id = $1 RETURNING *`,
        [current.event_id, current.seats],
      );
      event = await promoteWaitlist(client, ev[0]);
    } else {
      const { rows: ev } = await client.query('SELECT * FROM events WHERE id = $1', [current.event_id]);
      event = ev[0];
    }
    return { previous: current.status, reservation: upd[0], event };
  });

  const { rows: joined } = await db.query(`${SELECT_JOINED} WHERE r.id = $1`, [id]);
  const dto = toReservation(joined[0] || result.reservation);

  if (target === 'cancelled') {
    // Seat count changed → catalogue cache is stale and everyone must see the new availability.
    await cache.invalidateCatalogue();
    realtime.emitSeatsChanged(toSeatsChanged(result.event, 'reservation.cancelled'));
  }
  realtime.emitReservationUpdated(dto, { previousStatus: result.previous, reason: `reservation.${target}` });
  return dto;
}

module.exports = { SELECT_JOINED, createReservation, changeStatus, promoteWaitlist };
