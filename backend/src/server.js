require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const authRoutes = require('./routes/auth');
const reviewRoutes = require('./routes/reviews');
const gameRoutes = require('./routes/games');
const twitchRoutes = require('./routes/twitch');
const uploadRoutes = require('./routes/uploads');
const userRoutes = require('./routes/users');
const libraryRoutes = require('./routes/library');
const steamRoutes = require('./routes/steam');
const xpRoutes = require('./routes/xp');
const listRoutes = require('./routes/lists');
const activityRoutes = require('./routes/activity');
const achievementRoutes = require('./routes/achievements');

const app = express();
const PORT = process.env.PORT || 3001;

// Behind a hosting proxy (Render/Railway/Fly), trust it so rate-limit and
// req.protocol (used to build the Steam callback URL) see the real client/scheme.
app.set('trust proxy', 1);

// Security headers. crossOriginResourcePolicy is relaxed because the Steam
// OpenID callback renders a tiny standalone page inside the app's WebView.
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

const corsOrigins = (process.env.CORS_ORIGINS || 'http://localhost:8081,http://localhost:3000,http://localhost:19006')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: corsOrigins,
  })
);
// Allow base64 image/media payloads.
app.use(express.json({ limit: '25mb' }));

app.get('/health', (_req, res) => res.json({ status: 'ok' }));

// Throttle auth endpoints so login/register can't be brute-forced: 20 attempts
// per IP per 15 minutes. Successful requests still count, which is fine here.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many attempts. Please wait a few minutes and try again.' },
});
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
app.use('/api/auth/security-question', authLimiter);
app.use('/api/auth/reset-password', authLimiter);
app.use('/api/auth/change-password', authLimiter);

app.use('/api/auth', authRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/games', gameRoutes);
app.use('/api/twitch', twitchRoutes);
app.use('/api/uploads', uploadRoutes);
app.use('/api/users', userRoutes);
app.use('/api/library', libraryRoutes);
app.use('/api/steam', steamRoutes);
app.use('/api/xp', xpRoutes);
app.use('/api/lists', listRoutes);
app.use('/api/activity', activityRoutes);
app.use('/api/achievements', achievementRoutes);

app.listen(PORT, () => {
  console.log(`GameLog backend running on port ${PORT}`);
});
