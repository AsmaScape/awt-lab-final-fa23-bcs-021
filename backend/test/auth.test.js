const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { bootServer } = require('./helpers');

let ctx;
before(async () => { ctx = await bootServer(); });
after(async () => { await ctx.shutdown(); });

test('register always creates a student and returns a JWT', async () => {
  const res = await ctx.api().post('/api/v1/auth/register')
    .send({ name: 'Asma', email: 'Asma@Test.cui.edu.pk', password: 'Password123!', role: 'admin' });
  assert.equal(res.status, 201);
  assert.equal(res.body.user.role, 'student', 'role in the body must be ignored');
  assert.equal(res.body.user.email, 'asma@test.cui.edu.pk');
  assert.ok(res.body.token);
  assert.equal(res.body.user.password_hash, undefined, 'never leak the hash');
});

test('duplicate email → 409 EMAIL_TAKEN', async () => {
  const res = await ctx.api().post('/api/v1/auth/register')
    .send({ name: 'Asma', email: 'asma@test.cui.edu.pk', password: 'Password123!' });
  assert.equal(res.status, 409);
  assert.equal(res.body.error.code, 'EMAIL_TAKEN');
});

test('invalid registration body → 400 with field details', async () => {
  const res = await ctx.api().post('/api/v1/auth/register').send({ name: 'A', email: 'nope', password: '1' });
  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, 'VALIDATION_ERROR');
  assert.ok(res.body.error.details.length >= 3);
});

test('login: correct password → 200 + token; wrong password → 401', async () => {
  const ok = await ctx.api().post('/api/v1/auth/login').send({ email: 'asma@test.cui.edu.pk', password: 'Password123!' });
  assert.equal(ok.status, 200);
  const me = await ctx.api().get('/api/v1/auth/me').set('Authorization', `Bearer ${ok.body.token}`);
  assert.equal(me.status, 200);
  assert.equal(me.body.user.email, 'asma@test.cui.edu.pk');

  const bad = await ctx.api().post('/api/v1/auth/login').send({ email: 'asma@test.cui.edu.pk', password: 'wrong-password' });
  assert.equal(bad.status, 401);
  const unknown = await ctx.api().post('/api/v1/auth/login').send({ email: 'ghost@test.cui.edu.pk', password: 'whatever1' });
  assert.equal(unknown.status, 401);
  assert.equal(unknown.body.error.message, bad.body.error.message, 'same message: do not reveal which emails exist');
});

test('protected routes: no token → 401, forged token → 401', async () => {
  assert.equal((await ctx.api().get('/api/v1/events')).status, 401);
  const forged = await ctx.api().get('/api/v1/events').set('Authorization', 'Bearer abc.def.ghi');
  assert.equal(forged.status, 401);
});

test('malformed JSON → 400, unknown route → 404', async () => {
  const res = await ctx.api().post('/api/v1/auth/login').set('Content-Type', 'application/json').send('{bad json');
  assert.equal(res.status, 400);
  assert.equal((await ctx.api().get('/api/v1/nope')).status, 404);
});
