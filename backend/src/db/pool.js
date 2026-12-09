const { Pool } = require('pg');

if (!process.env.DATABASE_URL) {
  console.warn('⚠️  DATABASE_URL is not set. Set it in backend/.env (see .env.example).');
}

// Use SSL for any non-localhost database (hosted Postgres requires it); DATABASE_SSL overrides.
const url = process.env.DATABASE_URL || '';
const isLocal = /(localhost|127\.0\.0\.1|::1)/.test(url);
const useSsl =
  process.env.DATABASE_SSL === 'true' ||
  (process.env.DATABASE_SSL !== 'false' && !!url && !isLocal);

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: useSsl ? { rejectUnauthorized: false } : undefined,
});

pool.on('error', (err) => {
  console.error('Unexpected Postgres pool error:', err);
});

module.exports = {
  pool,
  query: (text, params) => pool.query(text, params),
};
