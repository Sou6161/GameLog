const { Pool } = require('pg');

if (!process.env.DATABASE_URL) {
  console.warn('⚠️  DATABASE_URL is not set. Set it in backend/.env (see .env.example).');
}

// Hosted Postgres (Render/Supabase/Neon/Railway) requires SSL; local dev does
// not. Auto-enable SSL for any non-localhost connection so a deploy doesn't fail
// on a forgotten flag, with an explicit DATABASE_SSL override if ever needed.
const url = process.env.DATABASE_URL || '';
// Local Postgres (with or without credentials in the URL) doesn't do SSL.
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
