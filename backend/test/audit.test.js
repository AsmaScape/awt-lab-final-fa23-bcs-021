// Edge cases found in the second audit (privacy of the live channel, token expiry, cache after a Redis outage).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const { bootServer, makeUser, makeEvent, connectSocket, wait } = require('./helpers');

let ctx, admin, staff, alice;
before(async () => {
  ctx = await bootServer();
  admin = await makeUser(ctx, 'admin');
  staff = await makeUser(ctx, 'staff');
  alice = await makeUser(ctx, 'student', 'Alice');
});
after(async () => { await ctx.shutdown(); });

const auth = (u) => ({ Authorization: `Bearer ${u.token}` });

test('a demoted staff member stops receiving other students\' reservation updates immediately', async () => {
  const exStaff = await makeUser(ctx, 'staff', 'Soon Student');
  const s = await connectSocket(ctx, exStaff.token);
  const ev = await makeEvent(ctx, staff.token);

  const res = await ctx.api().patch(`/api/v1/users/${exStaff.user.id}/role`).set(auth(admin)).send({ role: 'student' });
  assert.equal(res.status, 200);
  await wait(200);
  s.received.length = 0;

  await ctx.api().post(`/api/v1/events/${ev.id}/reservations`).set(auth(alice)).send({});
  await wait(250);
  const leaked = s.received.filter((e) => e.name === 'reservation:updated');
  assert.equal(leaked.length, 0, 'old staff-room membership must not survive a role change');
  s.socket.close();
});

test('a socket is disconnected when its JWT expires', async () => {
  const short = jwt.sign({ sub: alice.user.id, role: 'student', name: 'Alice' }, require('../src/config').jwtSecret, { expiresIn: 2 });
  const s = await connectSocket(ctx, short);
  const disconnected = new Promise((resolve) => s.socket.on('disconnect', resolve));
  const reason = await Promise.race([disconnected, wait(4000).then(() => 'still connected')]);
  assert.notEqual(reason, 'still connected');
  s.socket.close();
});

test('after Redis reconnects, entries cached before the outage are not served', async () => {
  const ev = await makeEvent(ctx, staff.token, { capacity: 10 });
  const list = () => ctx.api().get('/api/v1/events').set(auth(alice));
  await list(); // warm cache
  assert.equal((await list()).headers['x-cache'], 'HIT');

  await ctx.cache.disconnectCache(); // outage begins
  await ctx.api().post(`/api/v1/events/${ev.id}/reservations`).set(auth(alice)).send({ seats: 4 }); // invalidation skipped
  await ctx.cache.connectCache(); // outage ends
  await wait(100);

  const after = await list();
  assert.equal(after.body.data.find((e) => e.id === ev.id).seatsAvailable, 6, 'must not serve the pre-outage seat count');
});

test('login does the same bcrypt work for unknown and known emails (no timing oracle)', async () => {
  const time = async (email) => {
    const t = process.hrtime.bigint();
    await ctx.api().post('/api/v1/auth/login').send({ email, password: 'wrong-password' });
    return Number(process.hrtime.bigint() - t) / 1e6;
  };
  const bcrypt = require('bcryptjs');
  await ctx.pool.query("INSERT INTO users (name,email,password_hash,role) VALUES ('T','timing@test.cui.edu.pk',$1,'student')",
    [await bcrypt.hash('Password123!', 10)]);
  const known = []; const unknown = [];
  for (let i = 0; i < 3; i++) { known.push(await time('timing@test.cui.edu.pk')); unknown.push(await time(`ghost${i}@test.cui.edu.pk`)); }
  const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  assert.ok(avg(unknown) > avg(known) * 0.5, `unknown ${avg(unknown).toFixed(1)}ms vs known ${avg(known).toFixed(1)}ms`);
});

test('reserving for an event whose start time has passed reports EVENT_STARTED, decided by the DB clock', async () => {
  const ev = await makeEvent(ctx, staff.token);
  await ctx.pool.query("UPDATE events SET starts_at = now() - interval '1 second', ends_at = now() + interval '1 hour' WHERE id = $1", [ev.id]);
  const r = await ctx.api().post(`/api/v1/events/${ev.id}/reservations`).set(auth(alice)).send({});
  assert.equal(r.body.error.code, 'EVENT_STARTED');
});
