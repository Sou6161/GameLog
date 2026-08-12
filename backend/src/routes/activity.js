const express = require('express');
const { query } = require('../db/pool');
const { requireAuth } = require('../middleware/auth');
const { getStreak } = require('../lib/activity');

const router = express.Router();

function serialize(row) {
  return {
    id: row.id,
    type: row.type,
    gameId: row.game_id || undefined,
    gameName: row.game_name || '',
    gameCover: row.game_cover || '',
    meta: row.meta || '',
    date: row.created_at,
  };
}

// GET /api/activity?userId=&limit=  — a user's recent activity. Defaults to the
// caller; a userId can be passed to view someone else's public timeline.
router.get('/', requireAuth, async (req, res) => {
  try {
    const userId = req.query.userId || req.user.id;
    const limit = Math.min(parseInt(req.query.limit, 10) || 30, 100);
    const { rows } = await query(
      `SELECT * FROM activity_events WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2`,
      [userId, limit]
    );
    return res.json({ activity: rows.map(serialize) });
  } catch (err) {
    console.error('List activity error:', err);
    return res.status(500).json({ error: 'Failed to fetch activity' });
  }
});

// GET /api/activity/feed — activity from people the caller follows (respecting
// their "show activity" privacy setting), newest first, with the actor's info.
router.get('/feed', requireAuth, async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit, 10) || 40, 100);
    const { rows } = await query(
      `SELECT a.*, u.username, u.avatar_url
         FROM activity_events a
         JOIN follows f ON f.following_id = a.user_id AND f.follower_id = $1
         JOIN users u ON u.id = a.user_id
        WHERE COALESCE(u.profile_private, false) = false
          AND COALESCE(u.show_activity, true) = true
        ORDER BY a.created_at DESC
        LIMIT $2`,
      [req.user.id, limit]
    );
    return res.json({
      feed: rows.map((r) => ({
        id: r.id,
        userId: r.user_id,
        username: r.username,
        userAvatar: r.avatar_url || '',
        type: r.type,
        gameId: r.game_id || undefined,
        gameName: r.game_name || '',
        gameCover: r.game_cover || '',
        meta: r.meta || '',
        date: r.created_at,
      })),
    });
  } catch (err) {
    console.error('Feed error:', err);
    return res.status(500).json({ error: 'Failed to fetch feed' });
  }
});

// GET /api/activity/streak — the caller's real current day-streak.
router.get('/streak', requireAuth, async (req, res) => {
  try {
    return res.json({ streak: await getStreak(req.user.id) });
  } catch (err) {
    console.error('Streak error:', err);
    return res.status(500).json({ error: 'Failed to compute streak' });
  }
});

module.exports = router;
