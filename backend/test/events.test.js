// Rule: "Staff do full CRUD on A. Students can only read A."
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { bootServer, makeUser, makeEvent, future } = require('./helpers');

let ctx, staff, admin, student;
before(async () => {
  ctx = await bootServer();
  staff = await makeUser(ctx, 'staff');
  admin = await makeUser(ctx, 'admin');
  student = await makeUser(ctx, 'student');
});
after(async () => { await ctx.shutdown(); });

const auth = (u) => ({ Authorization: `Bearer ${u.token}` });

test('staff can create, read, update and delete an event', async () => {
  const create = await ctx.api().post('/api/v1/events').set(auth(staff))
    .send({ title: 'AWT Seminar', venue: 'Hall A', startsAt: future(3), endsAt: future(3, 2), capacity: 40 });
  assert.equal(create.status, 201);
  assert.match(create.headers.location, /\/api\/v1\/events\//);
  const ev = create.body.data;
  assert.equal(ev.seatsAvailable, 40);
  assert.equal(ev.seatsReserved, 0);

  const read = await ctx.api().get(`/api/v1/events/${ev.id}`).set(auth(staff));
  assert.equal(read.status, 200);
  assert.equal(read.body.data.title, 'AWT Seminar');

  const upd = await ctx.api().patch(`/api/v1/events/${ev.id}`).set(auth(staff)).send({ capacity: 60, venue: 'Hall B' });
  assert.equal(upd.status, 200);
  assert.equal(upd.body.data.capacity, 60);
  assert.equal(upd.body.data.venue, 'Hall B');
  assert.equal(upd.body.data.title, 'AWT Seminar', 'PATCH keeps unspecified fields');

  const del = await ctx.api().delete(`/api/v1/events/${ev.id}`).set(auth(staff));
  assert.equal(del.status, 204);
  assert.equal((await ctx.api().get(`/api/v1/events/${ev.id}`).set(auth(staff))).status, 404);
});

test('admin can also manage events', async () => {
  const ev = await makeEvent(ctx, admin.token);
  assert.equal((await ctx.api().delete(`/api/v1/events/${ev.id}`).set(auth(admin))).status, 204);
});

test('student can read events but every write is 403', async () => {
  const ev = await makeEvent(ctx, staff.token);
  assert.equal((await ctx.api().get('/api/v1/events').set(auth(student))).status, 200);
  assert.equal((await ctx.api().get(`/api/v1/events/${ev.id}`).set(auth(student))).status, 200);
  const post = await ctx.api().post('/api/v1/events').set(auth(student))
    .send({ title: 'Hack', venue: 'X', startsAt: future(1), endsAt: future(1, 1), capacity: 5 });
  assert.equal(post.status, 403);
  assert.equal((await ctx.api().patch(`/api/v1/events/${ev.id}`).set(auth(student)).send({ capacity: 1 })).status, 403);
  assert.equal((await ctx.api().delete(`/api/v1/events/${ev.id}`).set(auth(student))).status, 403);
});

test('validation: bad body → 400, bad id → 400, unknown id → 404', async () => {
  const bad = await ctx.api().post('/api/v1/events').set(auth(staff))
    .send({ title: 'T', venue: '', startsAt: future(2), endsAt: future(1), capacity: 0 });
  assert.equal(bad.status, 400);
  assert.equal((await ctx.api().get('/api/v1/events/not-a-uuid').set(auth(staff))).status, 400);
  assert.equal((await ctx.api().get('/api/v1/events/7c9e6679-7425-40de-944b-e07fc1f90ae7').set(auth(staff))).status, 404);
  const ev = await makeEvent(ctx, staff.token);
  const flip = await ctx.api().patch(`/api/v1/events/${ev.id}`).set(auth(staff)).send({ endsAt: future(1) });
  assert.equal(flip.status, 400, 'endsAt before startsAt is rejected on update too');
  assert.equal((await ctx.api().patch(`/api/v1/events/${ev.id}`).set(auth(staff)).send({})).status, 400);
});

test('capacity cannot drop below seats already reserved → 409', async () => {
  const ev = await makeEvent(ctx, staff.token, { capacity: 5 });
  const r = await ctx.api().post(`/api/v1/events/${ev.id}/reservations`).set(auth(student)).send({ seats: 3 });
  assert.equal(r.status, 201);
  const shrink = await ctx.api().patch(`/api/v1/events/${ev.id}`).set(auth(staff)).send({ capacity: 2 });
  assert.equal(shrink.status, 409);
  assert.equal(shrink.body.error.code, 'CAPACITY_BELOW_RESERVED');
  assert.equal((await ctx.api().patch(`/api/v1/events/${ev.id}`).set(auth(staff)).send({ capacity: 3 })).status, 200);
});

test('event with active reservations cannot be deleted → 409; allowed once they are cancelled', async () => {
  const ev = await makeEvent(ctx, staff.token);
  const r = await ctx.api().post(`/api/v1/events/${ev.id}/reservations`).set(auth(student)).send({});
  const del = await ctx.api().delete(`/api/v1/events/${ev.id}`).set(auth(staff));
  assert.equal(del.status, 409);
  assert.equal(del.body.error.code, 'EVENT_HAS_ACTIVE_RESERVATIONS');
  await ctx.api().patch(`/api/v1/reservations/${r.body.data.id}`).set(auth(student)).send({ status: 'cancelled' });
  assert.equal((await ctx.api().delete(`/api/v1/events/${ev.id}`).set(auth(staff))).status, 204);
});
