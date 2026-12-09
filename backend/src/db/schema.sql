-- GameLog database schema (run against DATABASE_URL).

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email         TEXT NOT NULL UNIQUE,
  username      TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  avatar_url    TEXT,
  profile_private BOOLEAN NOT NULL DEFAULT false,
  show_reviews    BOOLEAN NOT NULL DEFAULT true,
  show_activity   BOOLEAN NOT NULL DEFAULT true,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Idempotent column additions for existing databases.
ALTER TABLE users ADD COLUMN IF NOT EXISTS profile_private BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS show_reviews    BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE users ADD COLUMN IF NOT EXISTS show_activity   BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE users ADD COLUMN IF NOT EXISTS steam_id             TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS steam_persona        TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS steam_avatar         TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS steam_connected_at   TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS steam_last_synced_at TIMESTAMPTZ;
CREATE UNIQUE INDEX IF NOT EXISTS users_steam_id_idx ON users (steam_id) WHERE steam_id IS NOT NULL;

-- Security question for email-free password reset.
ALTER TABLE users ADD COLUMN IF NOT EXISTS security_question    TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS security_answer_hash TEXT;

CREATE TABLE IF NOT EXISTS follows (
  follower_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  following_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (follower_id, following_id),
  CHECK (follower_id <> following_id)
);
CREATE INDEX IF NOT EXISTS follows_following_idx ON follows (following_id);

CREATE TABLE IF NOT EXISTS reviews (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  username    TEXT NOT NULL,
  user_avatar TEXT NOT NULL DEFAULT '',
  game_id     TEXT NOT NULL,
  game_name   TEXT NOT NULL,
  game_cover  TEXT NOT NULL DEFAULT '',
  status      TEXT NOT NULL DEFAULT 'completed',
  rating      INTEGER NOT NULL,
  review_text TEXT NOT NULL DEFAULT '',
  play_time   TEXT NOT NULL DEFAULT '',
  difficulty  TEXT NOT NULL DEFAULT '',
  platform    TEXT NOT NULL DEFAULT '',
  tags        TEXT NOT NULL DEFAULT '',
  is_public   BOOLEAN NOT NULL DEFAULT true,
  date        TEXT NOT NULL,
  verified    BOOLEAN NOT NULL DEFAULT false,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE reviews ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'completed';

CREATE INDEX IF NOT EXISTS reviews_game_id_idx ON reviews (game_id);
CREATE INDEX IF NOT EXISTS reviews_user_id_idx ON reviews (user_id);
CREATE INDEX IF NOT EXISTS reviews_public_date_idx ON reviews (is_public, date DESC);

CREATE TABLE IF NOT EXISTS review_votes (
  review_id  UUID NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (review_id, user_id)
);

CREATE INDEX IF NOT EXISTS review_votes_review_idx ON review_votes (review_id);

CREATE TABLE IF NOT EXISTS library_games (
  id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  game_id                TEXT NOT NULL,                      -- IGDB id
  game_name              TEXT NOT NULL,
  game_cover             TEXT NOT NULL DEFAULT '',
  genre                  TEXT NOT NULL DEFAULT '',
  status                 TEXT NOT NULL DEFAULT 'backlog',    -- backlog|playing|completed|dropped
  source                 TEXT NOT NULL DEFAULT 'manual',     -- manual|steam
  platform               TEXT NOT NULL DEFAULT '',
  steam_appid            TEXT,
  steam_playtime_minutes INTEGER,
  steam_playtime_updated TIMESTAMPTZ,
  added_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, game_id)
);

CREATE INDEX IF NOT EXISTS library_user_idx ON library_games (user_id, added_at DESC);

-- Per-user timeline; powers the profile Activity feed and day-streak.
CREATE TABLE IF NOT EXISTS activity_events (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type       TEXT NOT NULL,   -- reviewed | added_game | created_list | steam_sync
  game_id    TEXT,
  game_name  TEXT NOT NULL DEFAULT '',
  game_cover TEXT NOT NULL DEFAULT '',
  meta       TEXT NOT NULL DEFAULT '',  -- e.g. rating, or "N games"
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS activity_user_idx ON activity_events (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS game_lists (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS game_lists_user_idx ON game_lists (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS game_list_items (
  id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  list_id   UUID NOT NULL REFERENCES game_lists(id) ON DELETE CASCADE,
  game_id   TEXT NOT NULL,           -- IGDB id
  title     TEXT NOT NULL,
  cover_url TEXT NOT NULL DEFAULT '',
  genre     TEXT NOT NULL DEFAULT '',
  position  INTEGER NOT NULL DEFAULT 0,
  UNIQUE (list_id, game_id)
);

CREATE INDEX IF NOT EXISTS game_list_items_list_idx ON game_list_items (list_id, position);

-- One award per (kind, ref); never revoked on delete, and `amount` only moves up (see lib/xp.js).
CREATE TABLE IF NOT EXISTS xp_events (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind       TEXT NOT NULL,   -- review | game_added | list_created | achievement | playtime
  ref        TEXT NOT NULL,   -- review id / game id / achievement id / steam appid
  amount     INTEGER NOT NULL CHECK (amount >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, kind, ref)
);

CREATE INDEX IF NOT EXISTS xp_events_user_idx ON xp_events (user_id);

-- Unlocks are permanent; thresholds live in lib/achievements.js.
CREATE TABLE IF NOT EXISTS achievements_unlocked (
  user_id        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  achievement_id TEXT NOT NULL,
  unlocked_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, achievement_id)
);

-- Steam games with no confident IGDB match, kept for the user to review.
CREATE TABLE IF NOT EXISTS steam_unmatched_games (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  steam_appid      TEXT NOT NULL,
  name             TEXT NOT NULL,
  playtime_minutes INTEGER NOT NULL DEFAULT 0,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, steam_appid)
);
