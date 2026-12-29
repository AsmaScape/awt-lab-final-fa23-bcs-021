// Test harness: a separate database (booking_final_test) and Redis DB index 1, so tests never touch demo data.
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || 'postgres://booking:booking@localhost:5441/booking_final_test';
process.env.REDIS_URL = process.env.TEST_REDIS_URL || 'redis://localhost:6391/1';
process.env.CORS_ORIGIN = '*';
process.env.LOG_LEVEL = 'silent';

const { Client } = require('pg');
const request = require('supertest');
const { io: ioClient } = require('socket.io-client');

async function ensureTestDatabase() {
  const admin = new Client({ connectionString: 'postgres://booking:booking@localhost:5441/booking_final' });
  await admin.connect();
  const { rows } = await admin.query("SELECT 1 FROM pg_database WHERE datname = 'booking_final_test'");
  if (!rows[0]) await admin.query('CREATE DATABASE booking_final_test');
  await admin.end();
}

/** Boot a fresh server on a random port with empty tables and an empty cache. */
async function bootServer() {
  await ensureTestDatabase();
  const { start } = require('../src/server');
  const { pool } = require('../src/db');
  const cache = require('../src/cache');
  const srv = await start({ port: 0 });
  await pool.query('TRUNCATE waitlist, reservations, events, users RESTART IDENTITY CASCADE');
  await cache.flushForTests();
  const base = `http://localhost:${srv.port}`;
  const api = () => request(base);
  return {
    ...srv,
    base,
    api,
    pool,
    cache,
    async shutdown() {
      await srv.stop();
      await pool.end();
    },
  };
}

let counter = 0;
/** Create a user with the given role directly in the DB and return { user, token }. */
async function makeUser(ctx, role, name) {
  counter += 1;
  const bcrypt = require('bcryptjs');
  const { signToken } = require('../src/middleware/auth');
  const email = `${role}${counter}.${Date.now()}@test.cui.edu.pk`;
  const { rows } = await ctx.pool.query(
    'INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id, name, email, role',
    [name || `${role} ${counter}`, email, await bcrypt.hash('Password123!', 4), role],
  );
  return { user: rows[0], token: signToken(rows[0]), email };
}

const future = (days, hours = 0) => new Date(Date.now() + days * 86400000 + hours * 3600000).toISOString();

async function makeEvent(ctx, staffToken, overrides = {}) {
  const res = await ctx.api()
    .post('/api/v1/events')
    .set('Authorization', `Bearer ${staffToken}`)
    .send({ title: 'Test Event', venue: 'Hall 1', startsAt: future(2), endsAt: future(2, 2), capacity: 5, ...overrides });
  if (res.status !== 201) throw new Error(`makeEvent failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.data;
}

/** Connect a Socket.IO client and record every event it receives. */
function connectSocket(ctx, token) {
  return new Promise((resolve, reject) => {
    const socket = ioClient(ctx.base, { auth: token ? { token } : {}, transports: ['websocket'], reconnection: false });
    const received = [];
    socket.onAny((name, payload) => received.push({ name, payload }));
    socket.on('connected', () => resolve({ socket, received }));
    socket.on('connect_error', (err) => reject(err));
  });
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = { bootServer, makeUser, makeEvent, connectSocket, future, wait };
