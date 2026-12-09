const express = require('express');
const { query } = require('../db/pool');
const { requireAuth } = require('../middleware/auth');
const { syncAchievements } = require('../lib/achievements');

const router = express.Router();

// Also syncs, so opening the profile unlocks anything already earned.
router.get('/', requireAuth, async (req, res) => {
  try {
    const result = await syncAchievements(req.user.id);
    return res.json(result);
  } catch (err) {
    console.error('Get achievements error:', err);
    return res.status(500).json({ error: 'Failed to fetch achievements' });
  }
});

// Recompute after an action and return `newlyUnlocked` for the unlock modal.
router.post('/sync', requireAuth, async (req, res) => {
  try {
    const result = await syncAchievements(req.user.id);
    return res.json(result);
  } catch (err) {
    console.error('Sync achievements error:', err);
    return res.status(500).json({ error: 'Failed to sync achievements' });
  }
});

// Clear unlocks; they are re-earned on the next sync from real data.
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
