const express = require('express');
const bcrypt = require('bcryptjs');
const { query } = require('../db/pool');
const { signToken } = require('../lib/jwt');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// Answers are compared case-insensitively and trimmed, so "Fluffy" == "  fluffy ".
const normalizeAnswer = (a) => String(a || '').trim().toLowerCase();

function publicUser(row) {
  return {
    id: row.id,
    email: row.email,
    username: row.username,
    avatarUrl: row.avatar_url || '',
    profilePrivate: row.profile_private ?? false,
    showReviews: row.show_reviews ?? true,
    showActivity: row.show_activity ?? true,
    createdAt: row.created_at,
  };
}

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { email, password, username, securityQuestion, securityAnswer } = req.body || {};
    if (!email || !password || !username) {
      return res.status(400).json({ error: 'email, password and username are required' });
    }
    if (String(password).length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }
    if (!securityQuestion || !String(securityAnswer || '').trim()) {
      return res.status(400).json({ error: 'A security question and answer are required (used to recover your password)' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = await query('SELECT id FROM users WHERE email = $1', [normalizedEmail]);
    if (existing.rowCount > 0) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    const passwordHash = await bcrypt.hash(String(password), 10);
    const answerHash = await bcrypt.hash(normalizeAnswer(securityAnswer), 10);
    const { rows } = await query(
      `INSERT INTO users (email, username, password_hash, security_question, security_answer_hash)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [normalizedEmail, String(username).trim(), passwordHash, String(securityQuestion), answerHash]
    );

    const user = rows[0];
    const token = signToken({ sub: user.id, email: user.email, username: user.username });
    return res.status(201).json({ token, user: publicUser(user) });
  } catch (err) {
    console.error('Register error:', err);
    return res.status(500).json({ error: 'Failed to register' });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'email and password are required' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const { rows } = await query('SELECT * FROM users WHERE email = $1', [normalizedEmail]);
    const user = rows[0];
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const ok = await bcrypt.compare(String(password), user.password_hash);
    if (!ok) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = signToken({ sub: user.id, email: user.email, username: user.username });
    return res.json({ token, user: publicUser(user) });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Failed to log in' });
  }
});

// GET /api/auth/me
router.get('/me', requireAuth, async (req, res) => {
  try {
    const { rows } = await query('SELECT * FROM users WHERE id = $1', [req.user.id]);
    const user = rows[0];
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    return res.json({ user: publicUser(user) });
  } catch (err) {
    console.error('Me error:', err);
    return res.status(500).json({ error: 'Failed to fetch current user' });
  }
});

// PATCH /api/auth/me — update the current user's profile (avatar, username).
router.patch('/me', requireAuth, async (req, res) => {
  try {
    const b = req.body || {};
    const sets = [];
    const params = [];
    if (b.avatarUrl !== undefined) {
      params.push(String(b.avatarUrl));
      sets.push(`avatar_url = $${params.length}`);
    }
    if (b.username !== undefined && String(b.username).trim()) {
      params.push(String(b.username).trim());
      sets.push(`username = $${params.length}`);
    }
    // Privacy settings.
    for (const [key, column] of [
      ['profilePrivate', 'profile_private'],
      ['showReviews', 'show_reviews'],
      ['showActivity', 'show_activity'],
    ]) {
      if (b[key] !== undefined) {
        params.push(!!b[key]);
        sets.push(`${column} = $${params.length}`);
      }
    }
    if (sets.length === 0) {
      const { rows } = await query('SELECT * FROM users WHERE id = $1', [req.user.id]);
      return res.json({ user: publicUser(rows[0]) });
    }
    sets.push('updated_at = now()');
    params.push(req.user.id);
    const { rows } = await query(
      `UPDATE users SET ${sets.join(', ')} WHERE id = $${params.length} RETURNING *`,
      params
    );
    return res.json({ user: publicUser(rows[0]) });
  } catch (err) {
    console.error('Update profile error:', err);
    return res.status(500).json({ error: 'Failed to update profile' });
  }
});

// POST /api/auth/change-password — verify the current password, set a new one.
router.post('/change-password', requireAuth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current and new password are required' });
    }
    if (String(newPassword).length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters' });
    }

    const { rows } = await query('SELECT * FROM users WHERE id = $1', [req.user.id]);
    const user = rows[0];
    if (!user) return res.status(404).json({ error: 'User not found' });

    const ok = await bcrypt.compare(String(currentPassword), user.password_hash);
    if (!ok) return res.status(401).json({ error: 'Current password is incorrect' });

    const hash = await bcrypt.hash(String(newPassword), 10);
    await query('UPDATE users SET password_hash = $1, updated_at = now() WHERE id = $2', [hash, req.user.id]);
    return res.json({ success: true });
  } catch (err) {
    console.error('Change password error:', err);
    return res.status(500).json({ error: 'Failed to change password' });
  }
});

// POST /api/auth/security-question { email } — returns the account's security
// question so the user can answer it to reset. Email-free password recovery.
router.post('/security-question', async (req, res) => {
  try {
    const email = String((req.body || {}).email || '').trim().toLowerCase();
    if (!email) return res.status(400).json({ error: 'Email is required' });

    const { rows } = await query(
      'SELECT security_question FROM users WHERE email = $1',
      [email]
    );
    const user = rows[0];
    if (!user || !user.security_question) {
      return res.status(404).json({ error: 'No recoverable account found for that email.' });
    }
    return res.json({ question: user.security_question });
  } catch (err) {
    console.error('Security question error:', err);
    return res.status(500).json({ error: 'Failed to fetch security question' });
  }
});

// POST /api/auth/reset-password { email, answer, newPassword } — verify the
// security answer, then set a new password.
router.post('/reset-password', async (req, res) => {
  try {
    const { answer, newPassword } = req.body || {};
    const email = String((req.body || {}).email || '').trim().toLowerCase();
    if (!email || !answer || !newPassword) {
      return res.status(400).json({ error: 'Email, answer and new password are required' });
    }
    if (String(newPassword).length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters' });
    }

    const { rows } = await query(
      'SELECT id, security_answer_hash FROM users WHERE email = $1',
      [email]
    );
    const user = rows[0];
    if (!user || !user.security_answer_hash) {
      return res.status(404).json({ error: 'No recoverable account found for that email.' });
    }

    const ok = await bcrypt.compare(normalizeAnswer(answer), user.security_answer_hash);
    if (!ok) return res.status(400).json({ error: 'That answer is incorrect.' });

    const hash = await bcrypt.hash(String(newPassword), 10);
    await query('UPDATE users SET password_hash = $1, updated_at = now() WHERE id = $2', [hash, user.id]);
    return res.json({ success: true });
  } catch (err) {
    console.error('Reset password error:', err);
    return res.status(500).json({ error: 'Failed to reset password' });
  }
});

// POST /api/auth/logout — stateless JWT, so this is a no-op the client can call.
router.post('/logout', (_req, res) => {
  return res.json({ success: true });
});

module.exports = router;
