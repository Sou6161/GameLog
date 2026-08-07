# Deployment Guide

Production setup: **Render** (backend) · **Neon** (managed Postgres) · **Cloudinary** (media). Once deployed, the app works for anyone, anywhere — not just on your LAN.

The database schema has already been applied to Neon, so the steps below are just the Render deploy + wiring the env vars.

---

## 1. Push the repo to GitHub

Render deploys from a Git repo. Ensure `backend/render.yaml` is committed (it is).

## 2. Create the Blueprint on Render

1. Render dashboard → **New → Blueprint**.
2. Select this repository. Render reads [`backend/render.yaml`](backend/render.yaml) and proposes the **web service** `gamelog-backend`.
3. It prompts for the secret env vars (`sync: false`). Fill them in:

   | Variable | Value |
   |---|---|
   | `DATABASE_URL` | Your Neon **pooled** connection string (`postgresql://…-pooler.…neon.tech/neondb?sslmode=require`) |
   | `IGDB_CLIENT_ID` / `IGDB_CLIENT_SECRET` | https://dev.twitch.tv/console/apps |
   | `STEAM_API_KEY` | https://steamcommunity.com/dev/apikey |
   | `CLOUDINARY_CLOUD_NAME` | `jagu5jfy` |
   | `CLOUDINARY_API_KEY` | your Cloudinary API key |
   | `CLOUDINARY_API_SECRET` | your Cloudinary API secret |
   | `PUBLIC_BASE_URL` | leave blank for now (step 4) |

   `JWT_SECRET` is generated automatically by Render.

4. Click **Apply**. Render runs `npm install`, applies the schema (`npm run db:init`, idempotent — safe against the already-set-up Neon DB), and starts the server.

## 3. Verify

```bash
curl https://<your-service>.onrender.com/health
# → {"status":"ok"}
```

## 4. Set `PUBLIC_BASE_URL` (required for Steam)

After the first deploy you know the service URL. In the service's **Environment** tab set:

```
PUBLIC_BASE_URL = https://<your-service>.onrender.com
```

Steam redirects the in-app login WebView to this URL, so it must be the public backend URL. Save → Render redeploys.

## 5. App → backend URL (dev vs. production)

The app picks its backend URL by Expo mode, so dev and shipped builds differ automatically:

- **`.env.development`** → your local/LAN backend (used by `npm run dev`). Gitignored — it holds your machine's LAN IP.
- **`.env.production`** → the deployed URL (used by production builds / `expo export`). Committed, since it's just a public URL.

So local development keeps using your fast local backend, while any **APK/production build automatically targets Render** — no manual switching. Update the URL in `.env.production` if the service URL ever changes.

---

## Notes & gotchas

- **Neon SSL** is handled automatically — `pool.js` enables SSL for any non-localhost `DATABASE_URL`. Use Neon's **pooled** endpoint (the host contains `-pooler`) so serverless connections are managed well.
- **Free Render services sleep** after inactivity and cold-start on the next request (a few seconds). Fine for a demo.
- **Rotate leaked keys** before going fully public: Neon (reset the role password in the console), Cloudinary (regenerate the API secret), Steam (revoke/reissue).
- **CORS**: `render.yaml` sets `CORS_ORIGINS="*"`. Tighten to your web origin if you ship a fixed-domain web build.
- **Schema changes** apply automatically on each deploy (`db:init` uses `CREATE TABLE IF NOT EXISTS` / `ADD COLUMN IF NOT EXISTS`).
