const express = require('express');
const { query } = require('../db/pool');
const { requireAuth } = require('../middleware/auth');
const { syncAchievements } = require('../lib/achievements');

const router = express.Router();

// GET /api/achievements — current unlock state + real stats. Also runs a sync,
// so simply opening the profile unlocks anything already earned.
router.get('/', requireAuth, async (req, res) => {
  try {
    const result = await syncAchievements(req.user.id);
    return res.json(result);
  } catch (err) {
    console.error('Get achievements error:', err);
    return res.status(500).json({ error: 'Failed to fetch achievements' });
  }
});

// POST /api/achievements/sync — recompute after an action (review/add/list) and
// return `newlyUnlocked` so the app can pop the unlock modal.
router.post('/sync', requireAuth, async (req, res) => {
  try {
    const result = await syncAchievements(req.user.id);
    return res.json(result);
  } catch (err) {
    console.error('Sync achievements error:', err);
    return res.status(500).json({ error: 'Failed to sync achievements' });
  }
});

// POST /api/achievements/reset — clear this user's unlocks (they re-earn on the
// next sync, since achievements reflect real data).
router.post('/reset', requireAuth, async (req, res) => {
  try {
    await query('DELETE FROM achievements_unlocked WHERE user_id = $1', [req.user.id]);
    return res.json({ success: true });
  } catch (err) {
    console.error('Reset achievements error:', err);
    return res.status(500).json({ error: 'Failed to reset achievements' });
  }
});

module.exports = router;
