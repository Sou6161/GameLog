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

// Current + longest day-streak, both derived from the distinct days a user was
// active. Longest is the biggest run of consecutive active days ever.
async function getStreakInfo(userId) {
  const { rows } = await query(
    `SELECT DISTINCT (created_at AT TIME ZONE 'UTC')::date AS day
       FROM activity_events WHERE user_id = $1
       ORDER BY day DESC`,
    [userId]
  );
  if (rows.length === 0) return { current: 0, longest: 0 };

  const oneDay = 24 * 60 * 60 * 1000;
  const startOfDay = (d) => {
    const x = new Date(d);
    return new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate()));
  };
  const days = rows.map((r) => startOfDay(r.day));
  const todayUtc = startOfDay(new Date());

  // Current streak: only counts if the latest activity was today or yesterday.
  let current = 0;
  if (Math.round((todayUtc - days[0]) / oneDay) <= 1) {
    current = 1;
    for (let i = 1; i < days.length; i++) {
      if (Math.round((days[i - 1] - days[i]) / oneDay) === 1) current += 1;
      else break;
    }
  }

  // Longest streak: scan all runs of consecutive days.
  let longest = 1;
  let run = 1;
  for (let i = 1; i < days.length; i++) {
    if (Math.round((days[i - 1] - days[i]) / oneDay) === 1) run += 1;
    else run = 1;
    if (run > longest) longest = run;
  }

  return { current, longest };
}

module.exports = { logActivity, getStreak, getStreakInfo };
