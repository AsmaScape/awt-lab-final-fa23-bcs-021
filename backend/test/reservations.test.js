// Rules: "A student creates B, and can read or cancel only their own B."
//        "Staff can list all B, and can list the B of one A through a nested URI."
//        "Breaking the capacity or conflict rule returns 409."
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { bootServer, makeUser, makeEvent, future } = require('./helpers');

let ctx, staff, admin, alice, bob;
before(async () => {
  ctx = await bootServer();
  staff = await makeUser(ctx, 'staff');
  admin = await makeUser(ctx, 'admin');
  alice = await makeUser(ctx, 'student', 'Alice');
  bob = await makeUser(ctx, 'student', 'Bob');
});
after(async () => { await ctx.shutdown(); });

const auth = (u) => ({ Authorization: `Bearer ${u.token}` });
const reserve = (u, eventId, seats) =>
  ctx.api().post(`/api/v1/events/${eventId}/reservations`).set(auth(u)).send(seats === undefined ? {} : { seats });

test('student reserves seats → 201 pending, seats are deducted', async () => {
  const ev = await makeEvent(ctx, staff.token, { capacity: 10 });
  const res = await reserve(alice, ev.id, 3);
  assert.equal(res.status, 201);
  assert.equal(res.body.data.status, 'pending');
  assert.equal(res.body.data.seats, 3);
  assert.equal(res.body.data.studentId, alice.user.id);
  const after = await ctx.api().get(`/api/v1/events/${ev.id}`).set(auth(alice));
  assert.equal(after.body.data.seatsAvailable, 7);
  assert.equal((await reserve(alice, ev.id)).body.data.seats, 1, 'seats defaults to 1');
});

test('staff and admin cannot create reservations (students only) → 403', async () => {
  const ev = await makeEvent(ctx, staff.token);
  assert.equal((await reserve(staff, ev.id, 1)).status, 403);
  assert.equal((await reserve(admin, ev.id, 1)).status, 403);
});

test('409 "No seats left" when the request exceeds remaining seats', async () => {
  const ev = await makeEvent(ctx, staff.token, { capacity: 3 });
  assert.equal((await reserve(alice, ev.id, 2)).status, 201);
  const res = await reserve(bob, ev.id, 2);
  assert.equal(res.status, 409);
  assert.equal(res.body.error.code, 'NO_SEATS_LEFT');
  assert.equal(res.body.error.message, 'No seats left');
  assert.deepEqual(res.body.error.details, { requested: 2, seatsAvailable: 1 });
  assert.equal((await reserve(bob, ev.id, 1)).status, 201, 'the last single seat is still bookable');
  assert.equal((await reserve(bob, ev.id, 1)).status, 409, 'event is now full');
});

test('concurrency: 25 simultaneous bookings for 5 seats → exactly 5 succeed, never overbooked', async () => {
  const ev = await makeEvent(ctx, staff.token, { capacity: 5 });
  const students = await Promise.all(Array.from({ length: 25 }, (_, i) => makeUser(ctx, 'student', `S${i}`)));
  const results = await Promise.all(students.map((s) => reserve(s, ev.id, 1)));
  const created = results.filter((r) => r.status === 201).length;
  const conflicts = results.filter((r) => r.status === 409).length;
  assert.equal(created, 5);
  assert.equal(conflicts, 20);
  const { rows } = await ctx.pool.query('SELECT seats_reserved, capacity FROM events WHERE id = $1', [ev.id]);
  assert.equal(rows[0].seats_reserved, 5);
  const { rows: count } = await ctx.pool.query(
    "SELECT COALESCE(SUM(seats),0)::int AS s FROM reservations WHERE event_id = $1 AND status <> 'cancelled'", [ev.id]);
  assert.equal(count[0].s, 5, 'counter matches the sum of seat-holding reservations');
});

test('reserving for an unknown event → 404; for an event that already started → 409', async () => {
  assert.equal((await reserve(alice, '7c9e6679-7425-40de-944b-e07fc1f90ae7', 1)).status, 404);
  const ev = await makeEvent(ctx, staff.token);
  await ctx.pool.query("UPDATE events SET starts_at = now() - interval '1 hour', ends_at = now() + interval '1 hour' WHERE id = $1", [ev.id]);
  const res = await reserve(alice, ev.id, 1);
  assert.equal(res.status, 409);
  assert.equal(res.body.error.code, 'EVENT_STARTED');
});

test('seats outside 1..10 → 400', async () => {
  const ev = await makeEvent(ctx, staff.token);
  assert.equal((await reserve(alice, ev.id, 0)).status, 400);
  assert.equal((await reserve(alice, ev.id, 11)).status, 400);
});

test('GET /reservations: a student sees only their own; staff sees all', async () => {
  const ev = await makeEvent(ctx, staff.token, { capacity: 20 });
  await reserve(alice, ev.id, 1);
  await reserve(bob, ev.id, 1);
  const mine = await ctx.api().get('/api/v1/reservations').set(auth(alice));
  assert.equal(mine.status, 200);
  assert.ok(mine.body.data.length > 0);
  assert.ok(mine.body.data.every((r) => r.studentId === alice.user.id), 'no other student\'s reservation leaks');
  const all = await ctx.api().get('/api/v1/reservations').set(auth(staff));
  const owners = new Set(all.body.data.map((r) => r.studentId));
  assert.ok(owners.has(alice.user.id) && owners.has(bob.user.id));
  // a student cannot widen the filter by passing someone else's query params
  const sneaky = await ctx.api().get(`/api/v1/reservations?eventId=${ev.id}`).set(auth(bob));
  assert.ok(sneaky.body.data.every((r) => r.studentId === bob.user.id));
});

test('GET /reservations/:id: owner 200, other student 403, staff 200', async () => {
  const ev = await makeEvent(ctx, staff.token);
  const r = (await reserve(alice, ev.id, 1)).body.data;
  assert.equal((await ctx.api().get(`/api/v1/reservations/${r.id}`).set(auth(alice))).status, 200);
  assert.equal((await ctx.api().get(`/api/v1/reservations/${r.id}`).set(auth(bob))).status, 403);
  assert.equal((await ctx.api().get(`/api/v1/reservations/${r.id}`).set(auth(staff))).status, 200);
});

test('nested URI GET /events/:id/reservations: staff/admin 200 (only that event), student 403', async () => {
  const ev1 = await makeEvent(ctx, staff.token);
  const ev2 = await makeEvent(ctx, staff.token);
  await reserve(alice, ev1.id, 1);
  await reserve(bob, ev1.id, 2);
  await reserve(bob, ev2.id, 1);
  const list = await ctx.api().get(`/api/v1/events/${ev1.id}/reservations`).set(auth(staff));
  assert.equal(list.status, 200);
  assert.equal(list.body.data.length, 2);
  assert.ok(list.body.data.every((r) => r.eventId === ev1.id));
  assert.ok(list.body.data[0].studentName, 'staff view includes student name');
  assert.equal((await ctx.api().get(`/api/v1/events/${ev1.id}/reservations`).set(auth(admin))).status, 200);
  assert.equal((await ctx.api().get(`/api/v1/events/${ev1.id}/reservations`).set(auth(alice))).status, 403);
  const filtered = await ctx.api().get(`/api/v1/events/${ev1.id}/reservations?status=confirmed`).set(auth(staff));
  assert.equal(filtered.body.data.length, 0);
});
