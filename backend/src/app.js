const { randomUUID } = require('crypto');
const express = require('express');
const pino = require('pino');
const cors = require('cors');
const config = require('./config');
const cache = require('./cache');
const db = require('./db');
const { authenticate, authorize } = require('./middleware/auth');
const { notFoundHandler, errorHandler } = require('./middleware/errors');

const logger = pino({ name: 'booking-api', level: config.logLevel });

function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: config.corsOrigin, exposedHeaders: ['X-Cache', 'Location'] }));

  // One structured line per request, carrying the correlation ID sent by the Next.js app.
  app.use((req, res, next) => {
    const incoming = req.get('x-correlation-id') || '';
    const correlationId = /^[\w.-]{1,64}$/.test(incoming) ? incoming : randomUUID();
    const started = Date.now();
    res.set('x-correlation-id', correlationId);
    res.on('finish', () => logger.info({
      correlationId, method: req.method, path: req.originalUrl.split('?')[0], status: res.statusCode, durationMs: Date.now() - started,
    }, 'api request'));
    next();
  });
  app.use(express.json({ limit: '100kb' }));

  const api = express.Router();
  api.get('/health', async (_req, res) => {
    const database = await db.query('SELECT 1').then(() => 'up', () => 'down');
    const ok = database === 'up';
    res.status(ok ? 200 : 503).json({ status: ok ? 'ok' : 'error', database, cache: cache.isReady() ? 'up' : 'down' });
  });
  api.use('/auth', require('./routes/auth'));
  // Final-exam contract: public catalogue, role checks per booking route.
  api.use('/resources', require('./routes/resources'));
  api.use('/bookings', authenticate, require('./routes/bookings'));
  api.use('/waitlist', authenticate, authorize('student'), require('./routes/waitlist'));
  api.use('/insights', authenticate, authorize('staff', 'admin'), require('./routes/insights'));
  // Everything below requires a valid JWT.
  api.use('/events', authenticate, require('./routes/events'));
  api.use('/reservations', authenticate, require('./routes/reservations'));
  api.use('/users', authenticate, authorize('admin'), require('./routes/users'));
  api.get('/cache/stats', authenticate, authorize('staff', 'admin'), (_req, res) => res.json({ data: cache.stats }));
  api.use(notFoundHandler);

  app.use('/api/v1', api);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
