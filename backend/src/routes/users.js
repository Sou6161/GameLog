const express = require('express');
const { query } = require('../db/pool');
const { requireAuth, optionalAuth } = require('../middleware/auth');

const router = express.Router();

// DELETE /api/users/me — permanently delete the current user. Their reviews and
// review_votes are removed automatically via ON DELETE CASCADE.
router.delete('/me', requireAuth, async (req, res) => {
  try {
    await query('DELETE FROM users WHERE id = $1', [req.user.id]);
    return res.json({ success: true });
  } catch (err) {
    console.error('Delete account error:', err);
    return res.status(500).json({ error: 'Failed to delete account' });
  }
});

// POST /api/users/:id/follow — toggle following the given user.
router.post('/:id/follow', requireAuth, async (req, res) => {
  try {
    const target = req.params.id;
    if (target === req.user.id) {
      return res.status(400).json({ error: "You can't follow yourself" });
    }
    const exists = await query('SELECT id FROM users WHERE id = $1', [target]);
    if (exists.rows.length === 0) return res.status(404).json({ error: 'User not found' });

    const mine = await query(
      'SELECT 1 FROM follows WHERE follower_id = $1 AND following_id = $2',
      [req.user.id, target]
    );
    let following;
    if (mine.rows.length > 0) {
      await query('DELETE FROM follows WHERE follower_id = $1 AND following_id = $2', [req.user.id, target]);
      following = false;
    } else {
      await query(
        'INSERT INTO follows (follower_id, following_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [req.user.id, target]
      );
      following = true;
    }
    const cnt = await query('SELECT COUNT(*)::int AS n FROM follows WHERE following_id = $1', [target]);
    return res.json({ following, followers: cnt.rows[0].n });
  } catch (err) {
    console.error('Follow error:', err);
    return res.status(500).json({ error: 'Failed to update follow' });
  }
});

// GET /api/users/:id — public profile basics, with follow counts and whether the
// requester follows this user. Honors the "private profile" setting.
router.get('/:id', optionalAuth, async (req, res) => {
  try {
    const { rows } = await query(
      'SELECT id, username, avatar_url, profile_private, created_at FROM users WHERE id = $1',
      [req.params.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    const u = rows[0];
    const isSelf = req.user && req.user.id === u.id;
    const isPrivate = !!u.profile_private && !isSelf;

    const counts = await query(
      `SELECT
         (SELECT COUNT(*)::int FROM follows WHERE following_id = $1) AS followers,
         (SELECT COUNT(*)::int FROM follows WHERE follower_id = $1)  AS following`,
      [u.id]
    );
    let isFollowing = false;
    if (req.user && !isSelf) {
      const f = await query(
        'SELECT 1 FROM follows WHERE follower_id = $1 AND following_id = $2',
        [req.user.id, u.id]
      );
      isFollowing = f.rows.length > 0;
    }

    return res.json({
      user: {
        id: u.id,
        username: u.username,
        avatarUrl: isPrivate ? '' : (u.avatar_url || ''),
        createdAt: isPrivate ? undefined : u.created_at,
        private: isPrivate,
        followers: counts.rows[0].followers,
        following: counts.rows[0].following,
        isFollowing,
        isSelf: !!isSelf,
      },
    });
  } catch (err) {
    console.error('Get public user error:', err);
    return res.status(500).json({ error: 'Failed to fetch user' });
  }
});

module.exports = router;
