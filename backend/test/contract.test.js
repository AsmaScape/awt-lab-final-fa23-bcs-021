// The final-exam API contract: /auth/login (username), /resources, /bookings.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { bootServer } = require('./helpers');

let ctx, student, staff;
const login = (username, password = 'pass1234') => ctx.api().post('/api/v1/auth/login').send({ username, password });
const bearer = (t) => ({ Authorization: `Bearer ${t}` });
const find = async (q) => (await ctx.api().get('/api/v1/resources').query({ q })).body.data[0];

before(async () => {
  ctx = await bootServer();
  await require('../db/seed').seed();
  await ctx.cache.flushForTests();
  student = (await login('student1')).body.accessToken;
  staff = (await login('staff1')).body.accessToken;
});
after(async () => { await ctx.shutdown(); });

test('login returns accessToken and user with role; wrong password → 401', async () => {
  const res = await login('student1');
  assert.equal(res.status, 200);
  assert.ok(res.body.accessToken);
  assert.equal(res.body.user.role, 'student');
  assert.equal((await login('student1', 'nope')).status, 401);
});

test('resources: public, paginated and searchable', async () => {
  const res = await ctx.api().get('/api/v1/resources?page=2&limit=5');
  assert.equal(res.status, 200);
  assert.equal(res.body.data.length, 5);
  assert.deepEqual(res.body.meta, { page: 2, limit: 5, total: 14, totalPages: 3 });
  assert.equal((await ctx.api().get('/api/v1/resources?q=database')).body.meta.total, 1);
  assert.equal((await ctx.api().get('/api/v1/resources?q=%25')).body.meta.total, 0, '% is matched literally');
  assert.equal((await ctx.api().get('/api/v1/resources?page=0')).status, 422);
});

test('resources: an event that has started is no longer listed, but its page still works', async () => {
  const ev = await find('Photography');
  await ctx.pool.query("UPDATE events SET starts_at = now() - interval '1 hour' WHERE id = $1", [ev.id]);
  assert.equal(await find('Photography'), undefined);
  assert.equal((await ctx.api().get(`/api/v1/resources/${ev.id}`)).status, 200);
});

test('resources/:id: 200, and 404 for unknown or malformed ids', async () => {
  const ev = await find('Quiz');
  assert.equal((await ctx.api().get(`/api/v1/resources/${ev.id}`)).body.data.title, 'Annual Tech Quiz');
  assert.equal((await ctx.api().get('/api/v1/resources/00000000-0000-4000-8000-000000000000')).status, 404);
  assert.equal((await ctx.api().get('/api/v1/resources/nope')).status, 404);
});

test('bookings: 201, then listed in /mine; 409 when full; 422 when invalid', async () => {
  const post = (body, t = student) => ctx.api().post('/api/v1/bookings').set(bearer(t)).send(body);
  const ev = await find('Career Fair');
  const ok = await post({ resourceId: ev.id, seats: 2 });
  assert.equal(ok.status, 201);
  assert.equal(ok.body.data.resourceId, ev.id);
  const mine = await ctx.api().get('/api/v1/bookings/mine').set(bearer(student));
  assert.deepEqual(mine.body.data.map((b) => b.id), [ok.body.data.id]);
  const full = await post({ resourceId: ev.id, seats: 2 });
  assert.equal(full.status, 409);
  assert.equal(full.body.error.message, 'No seats left');
  assert.equal((await post({ resourceId: ev.id, seats: 0 })).status, 422);
  assert.equal((await post({})).status, 422);
  assert.equal((await post({ resourceId: ev.id, seats: 1 }, staff)).status, 403);
  assert.equal((await ctx.api().post('/api/v1/bookings').send({})).status, 401);
});

test('status: staff only and forward only', async () => {
  const [b] = (await ctx.api().get('/api/v1/bookings/mine').set(bearer(student))).body.data;
  const patch = (status, t = staff) => ctx.api().patch(`/api/v1/bookings/${b.id}/status`).set(bearer(t)).send({ status });
  assert.equal((await patch('confirmed', student)).status, 403);
  assert.equal((await patch('confirmed')).body.data.status, 'confirmed');
  assert.equal((await patch('confirmed')).status, 409);
  assert.equal((await patch('nonsense')).status, 422);
  assert.equal((await patch('completed')).status, 200);
  assert.equal((await ctx.api().get('/api/v1/bookings').set(bearer(student))).status, 403);
});
