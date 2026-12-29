// Rule: "Browsing A is the most frequent read, so it must be cached."
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { bootServer, makeUser, makeEvent } = require('./helpers');

let ctx, staff, student;
before(async () => {
  ctx = await bootServer();
  staff = await makeUser(ctx, 'staff');
  student = await makeUser(ctx, 'student');
});
after(async () => { await ctx.shutdown(); });

const auth = (u) => ({ Authorization: `Bearer ${u.token}` });
const list = () => ctx.api().get('/api/v1/events').set(auth(student));

test('catalogue list: first read MISS, second read HIT (served from Redis)', async () => {
  await makeEvent(ctx, staff.token);
  const a = await list();
  const b = await list();
  assert.equal(a.headers['x-cache'], 'MISS');
  assert.equal(b.headers['x-cache'], 'HIT');
  assert.deepEqual(a.body, b.body);
});

test('single event read is cached too', async () => {
  const ev = await makeEvent(ctx, staff.token);
  assert.equal((await ctx.api().get(`/api/v1/events/${ev.id}`).set(auth(student))).headers['x-cache'], 'MISS');
  assert.equal((await ctx.api().get(`/api/v1/events/${ev.id}`).set(auth(student))).headers['x-cache'], 'HIT');
});

test('a reservation invalidates the cache and the next read shows the new seat count', async () => {
  const ev = await makeEvent(ctx, staff.token, { capacity: 9 });
  await list(); await list(); // warm
  await ctx.api().post(`/api/v1/events/${ev.id}/reservations`).set(auth(student)).send({ seats: 4 });
  const after = await list();
  assert.equal(after.headers['x-cache'], 'MISS', 'stale entry must not be served');
  assert.equal(after.body.data.find((e) => e.id === ev.id).seatsAvailable, 5);
});

test('event create / update / delete each invalidate the catalogue', async () => {
  await list();
  const ev = await makeEvent(ctx, staff.token, { title: 'Brand New Event' });
  const l1 = await list();
  assert.equal(l1.headers['x-cache'], 'MISS');
  assert.ok(l1.body.data.some((e) => e.id === ev.id), 'new event visible immediately');

  await ctx.api().patch(`/api/v1/events/${ev.id}`).set(auth(staff)).send({ title: 'Renamed Event' });
  const l2 = await list();
  assert.equal(l2.headers['x-cache'], 'MISS');
  assert.equal(l2.body.data.find((e) => e.id === ev.id).title, 'Renamed Event');

  await ctx.api().delete(`/api/v1/events/${ev.id}`).set(auth(staff));
  const l3 = await list();
  assert.ok(!l3.body.data.some((e) => e.id === ev.id), 'deleted event gone immediately');
});

test('confirming a reservation does NOT invalidate (seat count unchanged)', async () => {
  const ev = await makeEvent(ctx, staff.token);
  const r = (await ctx.api().post(`/api/v1/events/${ev.id}/reservations`).set(auth(student)).send({})).body.data;
  await list();
  await ctx.api().patch(`/api/v1/reservations/${r.id}`).set(auth(staff)).send({ status: 'confirmed' });
  assert.equal((await list()).headers['x-cache'], 'HIT');
});

test('cache entries carry a TTL (safety net)', async () => {
  await list();
  const client = ctx.cache.rawClient();
  const ver = (await client.get('events:ver')) || '0';
  const ttl = await client.ttl(`events:v${ver}:list`);
  assert.ok(ttl > 0 && ttl <= 60, `ttl=${ttl}`);
});

test('if Redis goes down the API keeps working from PostgreSQL', async () => {
  await ctx.cache.disconnectCache();
  const res = await list();
  assert.equal(res.status, 200);
  assert.equal(res.headers['x-cache'], 'MISS');
  const health = await ctx.api().get('/api/v1/health');
  assert.equal(health.body.cache, 'down');
});
