/**
 * Redis cache-aside for the event catalogue (resource A) — the most frequent read.
 *
 * Keys
 *   events:ver                 integer generation counter for the catalogue
 *   events:v{ver}:list         JSON of GET /api/v1/events
 *   events:v{ver}:item:{id}    JSON of GET /api/v1/events/:id
 *
 * Invalidation = INCR events:ver after any committed write that changes what the catalogue
 * shows (event create/update/delete, reservation create/cancel because seatsAvailable changes).
 * Readers always build keys from the *current* version, so all older entries become unreachable
 * at once and simply expire via TTL. This also closes the classic cache-aside race where a slow
 * reader writes stale data back into the cache after a writer has invalidated it: that reader
 * writes under the old version number, which nobody reads any more.
 *
 * The cache is an optimisation only: if Redis is down every call falls through to PostgreSQL.
 * The 409 capacity check NEVER reads from the cache — it runs inside a DB transaction.
 */
const { createClient } = require('redis');
const config = require('./config');

let client = null;
let ready = false;
const stats = { hits: 0, misses: 0, errors: 0, invalidations: 0 };

async function connectCache(url = config.redisUrl) {
  if (!url) return null; // no Redis configured: every read goes to PostgreSQL
  client = createClient({ url, socket: { reconnectStrategy: (retries) => Math.min(retries * 200, 3000) } });
  client.on('ready', async () => {
    // Invalidations are skipped while Redis is unreachable, so anything cached before an
    // outage may be stale. Bumping the version on every (re)connect discards all of it.
    try { await client.incr('events:ver'); } catch { stats.errors++; }
    ready = true;
  });
  client.on('end', () => { ready = false; });
  client.on('error', (err) => {
    if (ready) console.warn('[cache] redis error, falling back to database:', err.message);
    ready = false;
  });
  try {
    await client.connect();
  } catch (err) {
    console.warn('[cache] redis unavailable, running without cache:', err.message);
  }
  return client;
}

async function disconnectCache() {
  if (client) {
    try { await client.quit(); } catch { /* already closed */ }
  }
  client = null;
  ready = false;
}

async function currentVersion() {
  const v = await client.get('events:ver');
  return v || '0';
}

/**
 * Cache-aside read. Returns { value, hit }.
 * @param {string} suffix  'list' or `item:${id}`
 * @param {() => Promise<any>} loader  reads from PostgreSQL on a miss
 */
async function getOrLoad(suffix, loader) {
  if (!ready) {
    stats.misses++;
    return { value: await loader(), hit: false };
  }
  let key;
  try {
    key = `events:v${await currentVersion()}:${suffix}`;
    const cached = await client.get(key);
    if (cached !== null) {
      stats.hits++;
      return { value: JSON.parse(cached), hit: true };
    }
  } catch (err) {
    stats.errors++;
    return { value: await loader(), hit: false };
  }
  stats.misses++;
  const value = await loader();
  // Do not cache "not found" results; a newly created event must appear immediately.
  if (value !== null && value !== undefined) {
    try {
      await client.setEx(key, config.cacheTtlSeconds, JSON.stringify(value));
    } catch {
      stats.errors++;
    }
  }
  return { value, hit: false };
}

/** Invalidate the whole catalogue. Call AFTER the DB transaction commits. */
async function invalidateCatalogue() {
  stats.invalidations++;
  if (!ready) return;
  try {
    await client.incr('events:ver');
  } catch {
    stats.errors++;
  }
}

async function flushForTests() {
  if (ready) await client.flushDb();
  Object.assign(stats, { hits: 0, misses: 0, errors: 0, invalidations: 0 });
}

module.exports = {
  connectCache,
  disconnectCache,
  getOrLoad,
  invalidateCatalogue,
  flushForTests,
  stats,
  isReady: () => ready,
  rawClient: () => client,
};
