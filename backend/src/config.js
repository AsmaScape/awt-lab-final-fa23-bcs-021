require('dotenv').config({ quiet: true });

const config = {
  port: Number(process.env.PORT || 4000),
  databaseUrl: process.env.DATABASE_URL || 'postgres://booking:booking@localhost:5441/booking_final',
  // Redis is optional: it is off on Vercel, or when REDIS_URL is empty.
  redisUrl: process.env.REDIS_URL ?? (process.env.VERCEL ? '' : 'redis://localhost:6391/0'),
  logLevel: process.env.LOG_LEVEL || (process.env.NODE_ENV === 'test' ? 'silent' : 'info'),
  jwtSecret: process.env.JWT_SECRET || 'dev-only-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '2h',
  // Cache TTL for the event catalogue (seconds). Invalidation on writes keeps it fresh;
  // the TTL is only a safety net.
  cacheTtlSeconds: Number(process.env.CACHE_TTL_SECONDS || 60),
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
};

if (process.env.NODE_ENV === 'production' && config.jwtSecret === 'dev-only-secret-change-me') {
  throw new Error('JWT_SECRET must be set in production');
}

module.exports = config;
