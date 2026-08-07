const { query } = require('../db/pool');

// Record a user action on their timeline. Best-effort: a logging failure must
// never break the underlying action, so callers await this but it swallows errors.
async function logActivity(userId, type, fields = {}) {
  if (!userId || !type) return;
  try {
    await query(
      `INSERT INTO activity_events (user_id, type, game_id, game_name, game_cover, meta)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [
        userId,
        type,
        fields.gameId ? String(fields.gameId) : null,
        fields.gameName || '',
        fields.gameCover || '',
        fields.meta || '',
      ]
    );
  } catch (err) {
    console.error('logActivity failed:', err.message);
  }
}

// Current day-streak: consecutive days (up to today or yesterday) on which the
// user had at least one activity event. Real data — not a device-local counter.
async function getStreak(userId) {
  const { rows } = await query(
    `SELECT DISTINCT (created_at AT TIME ZONE 'UTC')::date AS day
       FROM activity_events WHERE user_id = $1
       ORDER BY day DESC`,
    [userId]
  );
  if (rows.length === 0) return 0;

  const days = rows.map((r) => new Date(r.day));
  const oneDay = 24 * 60 * 60 * 1000;
  const today = new Date();
  const startOfDay = (d) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const todayUtc = startOfDay(today);

  // The streak is only "live" if the most recent activity was today or yesterday.
  const gapFromToday = Math.round((todayUtc - startOfDay(days[0])) / oneDay);
  if (gapFromToday > 1) return 0;

  let streak = 1;
  for (let i = 1; i < days.length; i++) {
    const diff = Math.round((startOfDay(days[i - 1]) - startOfDay(days[i])) / oneDay);
    if (diff === 1) streak += 1;
    else break;
  }
  return streak;
}

module.exports = { logActivity, getStreak };
