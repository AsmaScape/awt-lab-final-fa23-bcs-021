// Rule: "B moves forward only: pending then confirmed then completed, or cancelled."
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { bootServer, makeUser, makeEvent } = require('./helpers');
const { canTransition } = require('../src/lib/transitions');

let ctx, staff, alice, bob, ev;
before(async () => {
  ctx = await bootServer();
  staff = await makeUser(ctx, 'staff');
  alice = await makeUser(ctx, 'student');
  bob = await makeUser(ctx, 'student');
  ev = await makeEvent(ctx, staff.token, { capacity: 50 });
});
after(async () => { await ctx.shutdown(); });

const auth = (u) => ({ Authorization: `Bearer ${u.token}` });
const book = async (u, seats = 1) =>
  (await ctx.api().post(`/api/v1/events/${ev.id}/reservations`).set(auth(u)).send({ seats })).body.data;
const setStatus = (u, id, status) => ctx.api().patch(`/api/v1/reservations/${id}`).set(auth(u)).send({ status });
const seatsAvailable = async () => (await ctx.api().get(`/api/v1/events/${ev.id}`).set(auth(staff))).body.data.seatsAvailable;

test('transition table (unit)', () => {
  const all = ['pending', 'confirmed', 'completed', 'cancelled'];
  const allowed = new Set(['pending>confirmed', 'pending>cancelled', 'confirmed>completed', 'confirmed>cancelled']);
  for (const from of all) for (const to of all) {
    assert.equal(canTransition(from, to), allowed.has(`${from}>${to}`), `${from} → ${to}`);
  }
});

test('happy path: pending → confirmed → completed (staff)', async () => {
  const r = await book(alice);
  const c = await setStatus(staff, r.id, 'confirmed');
  assert.equal(c.status, 200);
  assert.equal(c.body.data.status, 'confirmed');
  const done = await setStatus(staff, r.id, 'completed');
  assert.equal(done.body.data.status, 'completed');
});

test('backwards / skipping / reopening is rejected with 409 INVALID_TRANSITION', async () => {
  const r = await book(alice);
  const skip = await setStatus(staff, r.id, 'completed');
  assert.equal(skip.status, 409, 'pending → completed skips confirmed');
  assert.equal(skip.body.error.code, 'INVALID_TRANSITION');
  await setStatus(staff, r.id, 'confirmed');
  await setStatus(staff, r.id, 'completed');
  assert.equal((await setStatus(staff, r.id, 'cancelled')).status, 409, 'completed is terminal');
  assert.equal((await setStatus(staff, r.id, 'confirmed')).status, 409, 'cannot go backwards');
  const pendingBody = await ctx.api().patch(`/api/v1/reservations/${r.id}`).set(auth(staff)).send({ status: 'pending' });
  assert.equal(pendingBody.status, 400, '"pending" is never a valid target');
});

test('student can cancel their own reservation; seats are released', async () => {
  const before = await seatsAvailable();
  const r = await book(alice, 4);
  assert.equal(await seatsAvailable(), before - 4);
  const res = await setStatus(alice, r.id, 'cancelled');
  assert.equal(res.status, 200);
  assert.equal(res.body.data.status, 'cancelled');
  assert.equal(await seatsAvailable(), before);
  assert.equal((await setStatus(alice, r.id, 'cancelled')).status, 409, 'cancelled is terminal (no double release)');
  assert.equal(await seatsAvailable(), before);
});

test('student can cancel a confirmed reservation too', async () => {
  const r = await book(alice);
  await setStatus(staff, r.id, 'confirmed');
  assert.equal((await setStatus(alice, r.id, 'cancelled')).status, 200);
});

test('student cannot confirm/complete (403) or touch another student\'s reservation (403)', async () => {
  const r = await book(alice);
  assert.equal((await setStatus(alice, r.id, 'confirmed')).status, 403);
  assert.equal((await setStatus(bob, r.id, 'cancelled')).status, 403);
  const check = await ctx.api().get(`/api/v1/reservations/${r.id}`).set(auth(alice));
  assert.equal(check.body.data.status, 'pending', 'nothing changed');
});

test('staff cancel releases seats as well', async () => {
  const before = await seatsAvailable();
  const r = await book(bob, 2);
  await setStatus(staff, r.id, 'cancelled');
  assert.equal(await seatsAvailable(), before);
});
