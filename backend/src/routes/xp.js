const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { getXp } = require('../lib/xp');

const router = express.Router();

router.get('/', requireAuth, async (req, res) => {
  try {
    return res.json(await getXp(req.user.id));
  } catch (err) {
    console.error('Get XP error:', err);
    return res.status(500).json({ error: 'Failed to fetch XP' });
  }
});

// No award endpoint by design: the server awards XP itself when the real event happens.

module.exports = router;
