# GameLog

A mobile app to track, review and discover video games, with Steam library import and an XP/level system.

Built with **Expo (React Native)** and a **Node.js + PostgreSQL** backend.

## Features

- **Discover games**: browse and search games using IGDB data
- **Reviews**: rate and review games, read community reviews, vote reviews as helpful
- **Library & lists**: keep a game library and create custom lists
- **Steam import**: connect a Steam account and import owned games with playtime
- **XP & levels**: earn XP for reviews, games, lists, achievements and Steam playtime
- **Social**: follow players, view public profiles and an activity feed
- **Media**: watch game trailers and live Twitch streams inside the app

## Tech Stack

| Part | Tech |
| --- | --- |
| Mobile app | Expo, React Native, Expo Router, Zustand, TanStack Query, NativeWind |
| Backend | Node.js, Express, PostgreSQL, JWT auth |
| External APIs | IGDB, Twitch, Steam Web API, Cloudinary |

## How It Works

```
Mobile app  ──►  Express API  ──►  PostgreSQL
                     │
                     └──►  IGDB · Twitch · Steam · Cloudinary
```

The app only talks to the backend. The backend handles the database and calls the external APIs, so API keys never ship in the app.

## Project Structure

```
app/          Screens (Expo Router)
components/   Reusable UI components
store/        App state (Zustand)
services/     API calls to the backend
hooks/        Custom React hooks
backend/      Express API and database schema
```

## Running Locally

**Backend**

```bash
cd backend
cp .env.example .env    # add database URL and API keys
npm install
npm run db:init         # create tables
npm run dev
```

**Mobile app**

```bash
cp .env.example .env    # set the backend URL
npm install
npm run dev
```

## Deployment

The backend is set up for Render using [`backend/render.yaml`](backend/render.yaml). See [DEPLOYMENT.md](DEPLOYMENT.md) for details.
