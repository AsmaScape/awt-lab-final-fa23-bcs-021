// Features beyond the exam contract: sign-up, filters, cancelling, waitlist, check-in, insights.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { bootServer, makeUser, makeEvent } = require('./helpers');

let ctx, staff, ann, ben, cat;
before(async () => {
  ctx = await bootServer();
  staff = await makeUser(ctx, 'staff');
  [ann, ben, cat] = await Promise.all(['Ann', 'Ben', 'Cat'].map((n) => makeUser(ctx, 'student', n)));
});
after(async () => { await ctx.shutdown(); });

const call = (method, url, user, body) => {
  const req = ctx.api()[method](`/api/v1${url}`);
  if (user) req.set('Authorization', `Bearer ${user.token}`);
  return body ? req.send(body) : req;
};
const book = (user, ev, seats = 1) => call('post', '/bookings', user, { resourceId: ev.id, seats });
const wait = (user, ev, seats = 1) => call('post', '/waitlist', user, { resourceId: ev.id, seats });
const mine = async (user) => (await call('get', '/bookings/mine', user)).body.data;
const setStatus = (id, status) => call('patch', `/bookings/${id}/status`, staff, { status });

test('sign-up with a username, then log in with it; duplicates are refused', async () => {
  const body = { name: 'New Student', username: 'New.Student', email: 'new@test.pk', password: 'longenough' };
  const created = await call('post', '/auth/register', null, { ...body, role: 'staff' });
  assert.equal(created.status, 201);
  assert.equal(created.body.user.role, 'student', 'nobody can register as staff');
  assert.equal((await call('post', '/auth/login', null, { username: 'new.student', password: 'longenough' })).status, 200);
  assert.equal((await call('post', '/auth/register', null, { ...body, email: 'b@test.pk' })).body.error.code, 'USERNAME_TAKEN');
  assert.equal((await call('post', '/auth/register', null, { ...body, username: 'other' })).body.error.code, 'EMAIL_TAKEN');
});

test('filters: category, availability and sort order', async () => {
  const full = await makeEvent(ctx, staff.token, { title: 'Filter A', capacity: 1, category: 'Social' });
  await makeEvent(ctx, staff.token, { title: 'Filter B', capacity: 9, category: 'Career' });
  await book(ann, full);
  const titles = async (qs) => (await call('get', `/resources?q=Filter&${qs}`)).body.data.map((e) => e.title);
  assert.deepEqual(await titles('category=Social'), ['Filter A']);
  assert.deepEqual(await titles('available=1'), ['Filter B']);
  assert.deepEqual(await titles('sort=seats'), ['Filter B', 'Filter A']);
  assert.equal((await call('get', '/resources?sort=id;drop')).status, 422);
});

test('a student cancels only their own booking, and the seats come back', async () => {
  const ev = await makeEvent(ctx, staff.token, { capacity: 2 });
  const { body } = await book(ann, ev, 2);
  assert.equal((await call('get', `/bookings/${body.data.id}`, ben)).status, 404);
  assert.equal((await call('delete', `/bookings/${body.data.id}`, ben)).status, 403);
  assert.equal((await call('delete', `/bookings/${body.data.id}`, ann)).body.data.status, 'cancelled');
  assert.equal((await call('get', `/resources/${ev.id}`)).body.data.seatsAvailable, 2);
  assert.equal((await call('delete', `/bookings/${body.data.id}`, ann)).status, 409);
});

test('waitlist: join only when full, once, and see your position', async () => {
  const ev = await makeEvent(ctx, staff.token, { capacity: 2 });
  assert.equal((await wait(ben, ev)).body.error.code, 'SEATS_AVAILABLE');
  await book(ann, ev, 2);
  assert.equal((await wait(ben, ev, 3)).body.error.code, 'OVER_CAPACITY');
  assert.equal((await wait(ben, ev)).body.data.position, 1);
  assert.equal((await wait(ben, ev)).body.error.code, 'ALREADY_WAITING');
  const second = (await wait(cat, ev)).body.data;
  assert.equal(second.position, 2);
  assert.equal((await call('delete', `/waitlist/${second.id}`, ben)).status, 404, 'not your entry');
  assert.equal((await call('delete', `/waitlist/${second.id}`, cat)).status, 200);
  assert.equal((await wait(staff, ev)).status, 403);
});

test('waitlist: cancelling books the next student automatically, skipping groups that do not fit', async () => {
  const ev = await makeEvent(ctx, staff.token, { capacity: 2 });
  const first = (await book(ann, ev, 1)).body.data;
  await book(ann, ev, 1);
  await wait(ben, ev, 2); // needs 2, only 1 will be free
  await wait(cat, ev, 1);
  await call('delete', `/bookings/${first.id}`, ann);
  const promoted = (await mine(cat)).find((b) => b.resourceId === ev.id);
  assert.equal(promoted.status, 'pending');
  assert.equal(promoted.fromWaitlist, true);
  assert.equal((await mine(ben)).some((b) => b.resourceId === ev.id), false);
  assert.equal((await call('get', `/resources/${ev.id}`)).body.data.seatsAvailable, 0);
  // Raising the capacity lets Ben in as well
  await call('patch', `/events/${ev.id}`, staff, { capacity: 4 });
  assert.equal((await mine(ben)).find((b) => b.resourceId === ev.id).seats, 2);
  assert.equal((await call('get', `/resources/${ev.id}`)).body.data.seatsAvailable, 0);
});

test('check-in: only a confirmed ticket works, and only once', async () => {
  const ev = await makeEvent(ctx, staff.token);
  const { id, ticketCode: code } = (await book(ann, ev)).body.data;
  const scan = (c, user = staff) => call('post', '/bookings/check-in', user, { code: c });
  assert.equal((await scan(code)).status, 409, 'still pending');
  await setStatus(id, 'confirmed');
  assert.equal((await scan(code, ann)).status, 403);
  const both = await Promise.all([scan(code.toLowerCase()), scan(code)]);
  assert.deepEqual(both.map((r) => r.status).sort(), [200, 409], 'two scans at once admit one person');
  assert.match((await scan(code)).body.error.message, /already been used/);
  assert.equal((await scan('0000000000')).status, 404);
  assert.equal((await scan('nope')).status, 422);
});

test('staff booking list: search, status filter and paging', async () => {
  const res = await call('get', '/bookings?q=Cat&status=pending&limit=1', staff);
  assert.equal(res.status, 200);
  assert.ok(res.body.data.every((b) => b.studentName === 'Cat' && b.status === 'pending'));
  assert.equal(res.body.meta.limit, 1);
});

test('insights: staff only, 14 days, and totals that add up', async () => {
  assert.equal((await call('get', '/insights', ann)).status, 403);
  const { data } = (await call('get', '/insights', staff)).body;
  assert.equal(data.daily.length, 14);
  const { rows } = await ctx.pool.query('SELECT COUNT(*)::int AS n FROM reservations');
  assert.equal(data.daily.at(-1).bookings, rows[0].n);
  assert.ok(data.totals.seatsReserved <= data.totals.seatsTotal);
});
