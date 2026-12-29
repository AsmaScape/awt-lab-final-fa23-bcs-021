// Applies db/schema.sql (idempotent). Usage: npm run db:migrate
const fs = require('fs');
const path = require('path');
const { pool } = require('../src/db');

async function migrate() {
  const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await pool.query(sql);
}

if (require.main === module) {
  migrate()
    .then(() => { console.log('Schema applied.'); return pool.end(); })
    .catch((err) => { console.error(err); process.exit(1); });
}

module.exports = { migrate };
