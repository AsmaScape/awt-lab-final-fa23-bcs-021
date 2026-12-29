// Admin role: everything staff can do, plus user management.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { bootServer, makeUser } = require('./helpers');

let ctx, admin, staff, student;
before(async () => {
  ctx = await bootServer();
  admin = await makeUser(ctx, 'admin');
  staff = await makeUser(ctx, 'staff');
  student = await makeUser(ctx, 'student');
});
after(async () => { await ctx.shutdown(); });

const auth = (u) => ({ Authorization: `Bearer ${u.token}` });

test('only admin can list users', async () => {
  assert.equal((await ctx.api().get('/api/v1/users').set(auth(admin))).status, 200);
  assert.equal((await ctx.api().get('/api/v1/users').set(auth(staff))).status, 403);
  assert.equal((await ctx.api().get('/api/v1/users').set(auth(student))).status, 403);
});

test('admin creates a staff account, which can then log in', async () => {
  const res = await ctx.api().post('/api/v1/users').set(auth(admin))
    .send({ name: 'New Staff', email: 'new.staff@test.cui.edu.pk', password: 'Password123!', role: 'staff' });
  assert.equal(res.status, 201);
  assert.equal(res.body.data.role, 'staff');
  const login = await ctx.api().post('/api/v1/auth/login').send({ email: 'new.staff@test.cui.edu.pk', password: 'Password123!' });
  assert.equal(login.body.user.role, 'staff');
});

test('role change takes effect immediately, even for an existing token', async () => {
  const s = await makeUser(ctx, 'student');
  assert.equal((await ctx.api().get('/api/v1/events/x/reservations').set(auth(s))).status, 403);
  const res = await ctx.api().patch(`/api/v1/users/${s.user.id}/role`).set(auth(admin)).send({ role: 'staff' });
  assert.equal(res.status, 200);
  // same (old) token, role re-read from DB on every request
  const ev = await ctx.api().post('/api/v1/events').set(auth(s))
    .send({ title: 'Promoted', venue: 'Hall', startsAt: '2030-01-01T10:00:00Z', endsAt: '2030-01-01T12:00:00Z', capacity: 3 });
  assert.equal(ev.status, 201);
});

test('admin cannot change their own role (avoids locking out the last admin)', async () => {
  const res = await ctx.api().patch(`/api/v1/users/${admin.user.id}/role`).set(auth(admin)).send({ role: 'student' });
  assert.equal(res.status, 409);
});
