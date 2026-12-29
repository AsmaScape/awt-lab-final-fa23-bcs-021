const http = require('http');
const config = require('./config');
const { createApp } = require('./app');
const { connectCache, disconnectCache } = require('./cache');
const { attachRealtime, closeRealtime } = require('./realtime');
const { migrate } = require('../db/migrate');
const { pool } = require('./db');

async function start({ port = config.port } = {}) {
  await migrate(); // idempotent schema setup
  await connectCache();
  const app = createApp();
  const server = http.createServer(app);
  attachRealtime(server);
  await new Promise((resolve) => server.listen(port, resolve));
  const stop = async () => {
    await closeRealtime();
    await new Promise((resolve) => server.close(resolve));
    await disconnectCache();
  };
  return { server, port: server.address().port, stop };
}

if (require.main === module) {
  start()
    .then(({ port, stop }) => {
      console.log(`API + Socket.IO listening on http://localhost:${port}`);
      const shutdown = async () => { await stop(); await pool.end(); process.exit(0); };
      process.on('SIGINT', shutdown);
      process.on('SIGTERM', shutdown);
    })
    .catch((err) => { console.error(err); process.exit(1); });
}

module.exports = { start };
