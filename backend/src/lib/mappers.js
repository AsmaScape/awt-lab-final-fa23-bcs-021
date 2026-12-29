// Convert snake_case DB rows into the camelCase JSON shapes documented in the API contract.

const toUser = (r) => r && { id: r.id, name: r.name, email: r.email, ...(r.username && { username: r.username }), role: r.role, createdAt: r.created_at };

const toEvent = (r) =>
  r && {
    id: r.id,
    title: r.title,
    description: r.description,
    category: r.category,
    venue: r.venue,
    startsAt: r.starts_at,
    endsAt: r.ends_at,
    capacity: r.capacity,
    seatsReserved: r.seats_reserved,
    seatsAvailable: r.capacity - r.seats_reserved,
    createdBy: r.created_by,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };

const toReservation = (r) =>
  r && {
    id: r.id,
    eventId: r.event_id,
    studentId: r.student_id,
    seats: r.seats,
    status: r.status,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    ticketCode: r.ticket_code,
    fromWaitlist: r.from_waitlist,
    ...(r.event_venue !== undefined && { eventVenue: r.event_venue, eventEndsAt: r.event_ends_at }),
    ...(r.event_title !== undefined && { eventTitle: r.event_title, eventStartsAt: r.event_starts_at }),
    ...(r.student_name !== undefined && { studentName: r.student_name, studentEmail: r.student_email }),
  };

/** Payload for the public `seats:changed` live event. */
const toSeatsChanged = (eventRow, reason) => ({
  eventId: eventRow.id,
  capacity: eventRow.capacity,
  seatsReserved: eventRow.seats_reserved,
  seatsAvailable: eventRow.capacity - eventRow.seats_reserved,
  reason,
  at: new Date().toISOString(),
});

module.exports = { toUser, toEvent, toReservation, toSeatsChanged };
