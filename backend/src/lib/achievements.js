const { query } = require('../db/pool');
const { getStreakInfo } = require('./activity');
const { award, XP_RULES } = require('./xp');

// Achievement thresholds. These mirror the client's display definitions
// (title/icon/color live on the client) — here we only need the unlock rule.
const RULES = [
  { id: 'first_review', type: 'review_count', target: 1 },
  { id: 'review_master_5', type: 'review_count', target: 5 },
  { id: 'review_master_20', type: 'review_count', target: 20 },
  { id: 'review_master_50', type: 'review_count', target: 50 },
  { id: 'first_list', type: 'list_count', target: 1 },
  { id: 'list_creator', type: 'list_count', target: 5 },
  { id: 'list_master', type: 'list_count', target: 10 },
  { id: 'game_explorer_10', type: 'game_count', target: 10 },
  { id: 'game_collector_50', type: 'game_count', target: 50 },
  { id: 'game_enthusiast_100', type: 'game_count', target: 100 },
  { id: 'streak_3', type: 'streak_count', target: 3 },
  { id: 'streak_7', type: 'streak_count', target: 7 },
  { id: 'streak_30', type: 'streak_count', target: 30 },
  { id: 'perfectionist', type: 'rating_count', target: 10 },
];

// Compute a user's real stats from their actual data (single round trip).
async function computeStats(userId) {
  const { rows } = await query(
    `SELECT
       (SELECT COUNT(*)::int FROM reviews        WHERE user_id = $1) AS review_count,
       (SELECT COUNT(*)::int FROM library_games  WHERE user_id = $1) AS game_count,
       (SELECT COUNT(*)::int FROM game_lists     WHERE user_id = $1) AS list_count,
       -- reviews are on a 0–10 scale; 9–10 maps to a 5-star rating.
       (SELECT COUNT(*)::int FROM reviews        WHERE user_id = $1 AND rating >= 9) AS five_star_count`,
    [userId]
  );
  const base = rows[0];

  const { current, longest } = await getStreakInfo(userId);

  // Favorite genres from the library (top by frequency).
  const genreRows = await query(
    `SELECT genre, COUNT(*)::int AS n
       FROM library_games
      WHERE user_id = $1 AND genre <> ''
      GROUP BY genre ORDER BY n DESC LIMIT 5`,
    [userId]
  );

  return {
    reviewCount: base.review_count,
    gameCount: base.game_count,
    listCount: base.list_count,
    fiveStarCount: base.five_star_count,
    currentStreak: current,
    longestStreak: longest,
    favoriteGenres: genreRows.rows.map((r) => r.genre),
  };
}

// Evaluate rules against real stats, persist any newly-unlocked achievements
// (idempotent), award their XP, and return the full unlocked set + what's new.
async function syncAchievements(userId) {
  const stats = await computeStats(userId);
  const metric = {
    review_count: stats.reviewCount,
    list_count: stats.listCount,
    game_count: stats.gameCount,
    streak_count: stats.currentStreak,
    rating_count: stats.fiveStarCount,
  };

  const existing = await query(
    'SELECT achievement_id FROM achievements_unlocked WHERE user_id = $1',
    [userId]
  );
  const already = new Set(existing.rows.map((r) => r.achievement_id));

  const newlyUnlocked = RULES
    .filter((r) => !already.has(r.id) && (metric[r.type] ?? 0) >= r.target)
    .map((r) => r.id);

  if (newlyUnlocked.length > 0) {
    const params = [];
    const values = newlyUnlocked
      .map((id) => {
        params.push(userId, id);
        return `($${params.length - 1}, $${params.length})`;
      })
      .join(',');
    await query(
      `INSERT INTO achievements_unlocked (user_id, achievement_id)
       VALUES ${values} ON CONFLICT DO NOTHING`,
      params
    );
    // The server owns achievement XP too (keyed by achievement id, idempotent).
    for (const id of newlyUnlocked) {
      await award(userId, 'achievement', id, XP_RULES.achievement);
    }
  }

  const unlocked = await query(
    'SELECT achievement_id, unlocked_at FROM achievements_unlocked WHERE user_id = $1',
    [userId]
  );

  return {
    stats,
    newlyUnlocked,
    unlocked: unlocked.rows.map((r) => ({ id: r.achievement_id, unlockedAt: r.unlocked_at })),
  };
}

module.exports = { RULES, computeStats, syncAchievements };
