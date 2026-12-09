const axios = require('axios');
const { igdb, escapeQuery } = require('./igdb');

const STEAM_OPENID = 'https://steamcommunity.com/openid/login';
const CLAIMED_ID_RE = /^https?:\/\/steamcommunity\.com\/openid\/id\/(\d{17})$/;

// `identifier_select` lets the user pick their identity; Steam returns it in the callback.
function buildOpenIdUrl(returnTo, realm) {
  const params = new URLSearchParams({
    'openid.ns': 'http://specs.openid.net/auth/2.0',
    'openid.mode': 'checkid_setup',
    'openid.return_to': returnTo,
    'openid.realm': realm,
    'openid.identity': 'http://specs.openid.net/auth/2.0/identifier_select',
    'openid.claimed_id': 'http://specs.openid.net/auth/2.0/identifier_select',
  });
  return `${STEAM_OPENID}?${params.toString()}`;
}

// Verify the callback with Steam so a forged one can't link an arbitrary SteamID. Returns SteamID64 or null.
async function verifyOpenId(queryParams) {
  const claimed = queryParams['openid.claimed_id'];
  if (!claimed) return null;

  const body = new URLSearchParams();
  for (const [key, value] of Object.entries(queryParams)) {
    if (key.startsWith('openid.')) body.append(key, value);
  }
  body.set('openid.mode', 'check_authentication');

  const { data } = await axios.post(STEAM_OPENID, body.toString(), {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    timeout: 10000,
  });

  if (!/is_valid\s*:\s*true/i.test(String(data))) return null;

  const match = CLAIMED_ID_RE.exec(claimed);
  return match ? match[1] : null;
}

function apiKey() {
  const key = process.env.STEAM_API_KEY;
  if (!key) throw new Error('STEAM_API_KEY is not set');
  return key;
}

async function getOwnedGames(steamId) {
  const { data } = await axios.get(
    'https://api.steampowered.com/IPlayerService/GetOwnedGames/v0001/',
    {
      params: {
        key: apiKey(),
        steamid: steamId,
        include_appinfo: true,
        include_played_free_games: true,
        format: 'json',
      },
      timeout: 20000,
    }
  );
  return data?.response?.games || [];
}

async function getPlayerSummary(steamId) {
  try {
    const { data } = await axios.get(
      'https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v0002/',
      { params: { key: apiKey(), steamids: steamId }, timeout: 10000 }
    );
    return data?.response?.players?.[0] || null;
  } catch {
    return null;
  }
}

const EDITION_SUFFIXES = [
  'game of the year edition', 'goty edition', 'definitive edition', 'complete edition',
  'deluxe edition', 'ultimate edition', 'enhanced edition', 'special edition',
  'gold edition', 'premium edition', 'anniversary edition', 'remastered', 'remake',
  'directors cut', "director's cut", 'standard edition', 'legendary edition',
];

// Steam titles carry junk IGDB doesn't have: "Elden Ring™ - Deluxe Edition".
function cleanTitle(raw) {
  let name = String(raw || '')
    .replace(/[™®©]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  for (const suffix of EDITION_SUFFIXES) {
    const re = new RegExp(`[\\s:\\-–]*\\b${suffix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b\\s*$`, 'i');
    name = name.replace(re, '').trim();
  }
  return name.replace(/[\s:\-–]+$/, '').trim();
}

const normalize = (s) =>
  String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// Non-games (demos, betas, servers, SDKs, soundtracks, tools) never match IGDB, so drop them up front.
const NON_GAME_RE =
  /\b(demo|beta|playtest|public test|dedicated server|server|sdk|benchmark|soundtrack|ost|trailer|artbook|art book|wallpaper|editor|mod tool|toolkit|authoring tools|movie|videos?)\b/i;
const NON_GAME_EXACT = new Set(['source filmmaker', 'steamvr', 'steam controller']);

function isProbablyNotAGame(name) {
  const n = String(name || '').trim();
  if (!n) return true;
  if (NON_GAME_EXACT.has(n.toLowerCase())) return true;
  return NON_GAME_RE.test(n);
}

const IGDB_FIELDS = 'fields name, cover.url, first_release_date, genres.name;';

function coverUrl(game) {
  return game?.cover?.url ? `https:${game.cover.url.replace('t_thumb', 't_cover_big')}` : '';
}

function toMatch(game) {
  return {
    igdbId: game.id,
    name: game.name,
    coverUrl: coverUrl(game),
    genre: game.genres?.[0]?.name || '',
  };
}

// Match Steam titles to IGDB: batched exact-name passes first, then bounded-concurrency fuzzy search for leftovers.
async function matchGamesToIgdb(steamGames, onProgress) {
  const skipped = steamGames.filter((g) => isProbablyNotAGame(g.name));
  const candidates = steamGames.filter((g) => !isProbablyNotAGame(g.name));

  const cleaned = candidates.map((g) => ({ steam: g, title: cleanTitle(g.name) }));
  const results = new Map(); // steam appid -> igdb match
  let done = 0;

  // Index by normalized name, preferring the earliest release among IGDB duplicates.
  const indexByName = (games) => {
    const byName = new Map();
    for (const g of games) {
      const key = normalize(g.name);
      const existing = byName.get(key);
      if (!existing || (g.first_release_date || Infinity) < (existing.first_release_date || Infinity)) {
        byName.set(key, g);
      }
    }
    return byName;
  };

  const batchPass = async (pending, buildWhere, chunkSize) => {
    for (let i = 0; i < pending.length; i += chunkSize) {
      const chunk = pending.slice(i, i + chunkSize);
      const names = [...new Set(chunk.map((c) => escapeQuery(c.title)).filter(Boolean))];
      if (names.length === 0) continue;
      try {
        const games = await igdb(`${IGDB_FIELDS} where ${buildWhere(names)}; limit 500;`);
        const byName = indexByName(games);
        for (const c of chunk) {
          const hit = byName.get(normalize(c.title));
          if (hit) results.set(c.steam.appid, toMatch(hit));
        }
      } catch (err) {
        console.error('IGDB batch match failed:', err.message);
      }
      done += chunk.length;
      onProgress?.(done, cleaned.length);
    }
  };

  const stillMissing = () => cleaned.filter((c) => !results.has(c.steam.appid));

  // Pass 1: exact list match, cheap but case-sensitive.
  await batchPass(cleaned, (names) => `name = (${names.map((n) => `"${n}"`).join(',')})`, 60);

  // Pass 2: case-insensitive `~` match (no list support, so OR'd and slower) for the leftovers.
  await batchPass(stillMissing(), (names) => `(${names.map((n) => `name ~ "${n}"`).join(' | ')})`, 40);

  // Pass 3: fuzzy search for whatever both batch passes missed.
  const leftovers = stillMissing();
  const CONCURRENCY = 4;
  for (let i = 0; i < leftovers.length; i += CONCURRENCY) {
    const batch = leftovers.slice(i, i + CONCURRENCY);
    await Promise.all(
      batch.map(async (c) => {
        if (!c.title) return;
        try {
          const games = await igdb(
            `${IGDB_FIELDS} search "${escapeQuery(c.title)}"; where version_parent = null; limit 5;`
          );
          if (!games.length) return;
          // Accept only if normalized names match or the IGDB name prefixes the Steam title.
          const target = normalize(c.title);
          const hit =
            games.find((g) => normalize(g.name) === target) ||
            games.find((g) => target.startsWith(normalize(g.name)) && normalize(g.name).length >= 4);
          if (hit) results.set(c.steam.appid, toMatch(hit));
        } catch (err) {
          console.error('IGDB fuzzy match failed:', err.message);
        }
      })
    );
  }

  const matched = [];
  const unmatched = [];
  for (const c of cleaned) {
    const hit = results.get(c.steam.appid);
    if (hit) matched.push({ steam: c.steam, igdb: hit });
    else unmatched.push(c.steam);
  }
  // `skipped` (non-games) is reported apart from `unmatched`.
  return { matched, unmatched, skipped };
}

module.exports = {
  buildOpenIdUrl,
  verifyOpenId,
  getOwnedGames,
  getPlayerSummary,
  cleanTitle,
  matchGamesToIgdb,
};
