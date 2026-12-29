// Rule: "Booking changes are pushed live. A student receives only their own booking updates.
//        Everyone sees availability changes."   Live event name (variant 1): seats:changed
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { bootServer, makeUser, makeEvent, connectSocket, wait } = require('./helpers');

let ctx, staff, alice, bob, sAlice, sBob, sStaff;
before(async () => {
  ctx = await bootServer();
  staff = await makeUser(ctx, 'staff');
  alice = await makeUser(ctx, 'student', 'Alice');
  bob = await makeUser(ctx, 'student', 'Bob');
  sAlice = await connectSocket(ctx, alice.token);
  sBob = await connectSocket(ctx, bob.token);
  sStaff = await connectSocket(ctx, staff.token);
});
after(async () => {
  [sAlice, sBob, sStaff].forEach((s) => s.socket.close());
  await ctx.shutdown();
});

const auth = (u) => ({ Authorization: `Bearer ${u.token}` });
const clear = () => [sAlice, sBob, sStaff].forEach((s) => { s.received.length = 0; });
const named = (s, name) => s.received.filter((e) => e.name === name);

test('socket without a token or with a bad token is rejected', async () => {
  await assert.rejects(connectSocket(ctx, null), /UNAUTHORIZED/);
  await assert.rejects(connectSocket(ctx, 'bad.token.value'), /UNAUTHORIZED/);
});

test('a reservation broadcasts seats:changed to EVERYONE with the new availability', async () => {
  const ev = await makeEvent(ctx, staff.token, { capacity: 10 });
  clear();
  await ctx.api().post(`/api/v1/events/${ev.id}/reservations`).set(auth(alice)).send({ seats: 3 });
  await wait(200);
  for (const s of [sAlice, sBob, sStaff]) {
    const evts = named(s, 'seats:changed');
    assert.equal(evts.length, 1);
    assert.equal(evts[0].payload.eventId, ev.id);
    assert.equal(evts[0].payload.seatsAvailable, 7);
    assert.equal(evts[0].payload.reason, 'reservation.created');
  }
});

test('reservation:updated reaches ONLY the owning student and staff', async () => {
  const ev = await makeEvent(ctx, staff.token);
  clear();
  const r = (await ctx.api().post(`/api/v1/events/${ev.id}/reservations`).set(auth(alice)).send({})).body.data;
  await wait(200);
  assert.equal(named(sAlice, 'reservation:updated').length, 1);
  assert.equal(named(sStaff, 'reservation:updated').length, 1);
  assert.equal(named(sBob, 'reservation:updated').length, 0, 'Bob must not see Alice\'s booking');

  clear();
  await ctx.api().patch(`/api/v1/reservations/${r.id}`).set(auth(staff)).send({ status: 'confirmed' });
  await wait(200);
  const upd = named(sAlice, 'reservation:updated');
  assert.equal(upd.length, 1);
  assert.equal(upd[0].payload.reservation.status, 'confirmed');
  assert.equal(upd[0].payload.previousStatus, 'pending');
  assert.equal(named(sBob, 'reservation:updated').length, 0);
  assert.equal(named(sBob, 'seats:changed').length, 0, 'confirming does not change availability');
});

test('cancel pushes the status change to the owner and seats:changed to everyone', async () => {
  const ev = await makeEvent(ctx, staff.token, { capacity: 4 });
  const r = (await ctx.api().post(`/api/v1/events/${ev.id}/reservations`).set(auth(bob)).send({ seats: 2 })).body.data;
  await wait(100);
  clear();
  await ctx.api().patch(`/api/v1/reservations/${r.id}`).set(auth(bob)).send({ status: 'cancelled' });
  await wait(200);
  assert.equal(named(sBob, 'reservation:updated')[0].payload.reservation.status, 'cancelled');
  assert.equal(named(sAlice, 'reservation:updated').length, 0);
  assert.equal(named(sAlice, 'seats:changed')[0].payload.seatsAvailable, 4);
});

test('a rejected (409) booking pushes nothing', async () => {
  const ev = await makeEvent(ctx, staff.token, { capacity: 1 });
  await ctx.api().post(`/api/v1/events/${ev.id}/reservations`).set(auth(alice)).send({});
  await wait(100);
  clear();
  const res = await ctx.api().post(`/api/v1/events/${ev.id}/reservations`).set(auth(bob)).send({});
  assert.equal(res.status, 409);
  await wait(200);
  assert.equal(sBob.received.length + sAlice.received.length + sStaff.received.length, 0);
});

test('staff catalogue changes are broadcast as seats:changed', async () => {
  clear();
  const ev = await makeEvent(ctx, staff.token, { capacity: 12 });
  await ctx.api().patch(`/api/v1/events/${ev.id}`).set(auth(staff)).send({ capacity: 15 });
  await ctx.api().delete(`/api/v1/events/${ev.id}`).set(auth(staff));
  await wait(200);
  const reasons = named(sBob, 'seats:changed').map((e) => e.payload.reason);
  assert.deepEqual(reasons, ['event.created', 'event.updated', 'event.deleted']);
  assert.equal(named(sBob, 'seats:changed')[1].payload.seatsAvailable, 15);
});
