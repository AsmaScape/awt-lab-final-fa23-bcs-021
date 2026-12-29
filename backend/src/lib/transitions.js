/**
 * Reservation lifecycle — "B moves forward only":
 *
 *   pending ──► confirmed ──► completed
 *      │            │
 *      └──► cancelled ◄┘
 *
 * completed and cancelled are terminal. Anything else (going backwards, skipping
 * pending→completed, re-opening a cancelled reservation) is rejected with 409 INVALID_TRANSITION.
 */
const ALLOWED = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};

/** Statuses that occupy seats (everything except cancelled). */
const SEAT_HOLDING = ['pending', 'confirmed', 'completed'];
/** Statuses that are still "live" (block deleting the event). */
const ACTIVE = ['pending', 'confirmed'];

function canTransition(from, to) {
  return (ALLOWED[from] || []).includes(to);
}

module.exports = { ALLOWED, SEAT_HOLDING, ACTIVE, canTransition };
