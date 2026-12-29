import { getStore } from "@netlify/blobs";

/**
 * get-stats — single self-refreshing stats endpoint
 * ---------------------------------------------------------------------------
 * The website calls this. It serves cached stats and, when the cache is older
 * than MAX_AGE (or empty), refreshes from the CollegeFootballData (CFBD) API,
 * saves the result, and returns it. No scheduled job, no manual seeding — the
 * first visit after deploy fills the cache.
 *
 * Requires CFBD_API_KEY in Netlify → Site settings → Environment variables.
 * Get a free key at https://collegefootballdata.com/key (it is emailed to you).
 * A key is REQUIRED — without it this endpoint returns "Stats unavailable".
 *
 * CFBD free tier is a shared monthly quota across all athlete sites. With a
 * multi-athlete roster we refresh at most once per day, which keeps every site
 * well under the limit.
 * ---------------------------------------------------------------------------
 */

const CFBD_BASE = "https://api.collegefootballdata.com";
const TEAM = "Idaho State";
const PLAYER = "Jackson Daniels";
const STORE = "athlete-stats";
const KEY = "jackson-daniels";
const MAX_AGE_MS = 24 * 60 * 60 * 1000; // refresh at most once a day

// Optional: set to his CFBD numeric playerId for exact matching. Find it via
//   GET /player/search?searchTerm=Daniels&team=Idaho State
const PLAYER_ID = null;

function currentSeason(d = new Date()) {
  // CFB season spans Aug–Jan; Jan–Jul belongs to the prior year's season.
  return d.getUTCMonth() >= 7 ? d.getUTCFullYear() : d.getUTCFullYear() - 1;
}

async function cfbd(path, params, key) {
  const url = new URL(CFBD_BASE + path);
  for (const [k, v] of Object.entries(params)) {
    if (v != null) url.searchParams.set(k, v);
  }
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${key}`, Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`CFBD ${path} → ${res.status}: ${await res.text()}`);
  return res.json();
}

function pick(rows, category, statType) {
  const row = rows.find((x) => {
    const cat = String(x.category ?? "").toLowerCase();
    const type = String(x.statType ?? x.stat_type ?? "").toUpperCase();
    return cat === category.toLowerCase() && type === statType.toUpperCase();
  });
  return row ? Number(row.stat) : null;
}

function val(g, camel, snake) {
  return g[camel] ?? g[snake];
}

async function playerRows(season, key) {
  const all = await cfbd("/stats/player/season", { year: season, team: TEAM }, key);
  return all.filter((s) =>
    PLAYER_ID ? String(s.playerId) === String(PLAYER_ID) : s.player === PLAYER
  );
}

async function completedGames(season, key) {
  const games = await cfbd("/games", { year: season, team: TEAM, seasonType: "both" }, key);
  return games
    .filter((g) => val(g, "completed", "completed"))
    .sort(
      (a, b) =>
        new Date(val(b, "startDate", "start_date")) - new Date(val(a, "startDate", "start_date"))
    );
}

async function fetchFresh(key) {
  // Use the current season, but fall back to the previous season when the
  // player has no rows yet (offseason / very early in a new season). This keeps
  // his most recent real stats on the page year-round.
  let season = currentSeason();
  let rows = await playerRows(season, key);
  if (!rows.length) {
    const prev = season - 1;
    const prevRows = await playerRows(prev, key);
    if (prevRows.length) {
      season = prev;
      rows = prevRows;
    }
  }

  // Cornerback / defensive back stat set (Jackson)
  const totTackles = pick(rows, "defensive", "TOT");
  const soloTackles = pick(rows, "defensive", "SOLO");
  const tfl = pick(rows, "defensive", "TFL");
  const ints = pick(rows, "interceptions", "INT") ?? pick(rows, "defensive", "INT");
  const pd = pick(rows, "defensive", "PD");
  const krYds = pick(rows, "kickReturns", "YDS");

  const fmt = (v) => (v == null ? "—" : String(v));
  const line = [
    { label: "TACKLES", value: fmt(totTackles) },
    { label: "SOLO", value: fmt(soloTackles) },
    { label: "TFL", value: fmt(tfl) },
    { label: "INT", value: fmt(ints) },
    { label: "PASSES DEF", value: fmt(pd) },
    { label: "KR YDS", value: fmt(krYds) },
  ];

  // Last completed game — from the same season we used for stats; if that
  // season has no completed games yet, fall back one season.
  let completed = await completedGames(season, key);
  if (!completed.length) {
    completed = await completedGames(season - 1, key);
  }

  let lastGame = null;
  if (completed.length) {
    const g = completed[0];
    const home = val(g, "homeTeam", "home_team") === TEAM;
    const us = home ? val(g, "homePoints", "home_points") : val(g, "awayPoints", "away_points");
    const them = home ? val(g, "awayPoints", "away_points") : val(g, "homePoints", "home_points");
    const opp = home ? val(g, "awayTeam", "away_team") : val(g, "homeTeam", "home_team");
    lastGame = {
      result: us > them ? "W" : us < them ? "L" : "T",
      score: `${TEAM} ${us} — ${opp} ${them}`,
      date: new Date(val(g, "startDate", "start_date")).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }),
    };
  }

  return { updatedAt: new Date().toISOString(), season, scope: `${season} season`, line, lastGame };
}

function json(body) {
  return new Response(JSON.stringify(body), {
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "public, max-age=300, s-maxage=300",
      "Access-Control-Allow-Origin": "*",
    },
  });
}

export default async function handler() {
  const store = getStore(STORE);

  let cached = null;
  try {
    cached = await store.get(KEY, { type: "json" });
  } catch {
    /* cache empty */
  }

  const isFresh =
    cached?.updatedAt && Date.now() - new Date(cached.updatedAt).getTime() < MAX_AGE_MS;
  if (cached && isFresh) return json(cached);

  const key = process.env.CFBD_API_KEY;
  if (!key) {
    return json(cached ?? { scope: "Stats unavailable", line: [], lastGame: null });
  }

  try {
    const payload = await fetchFresh(key);
    await store.setJSON(KEY, payload);
    return json(payload);
  } catch (err) {
    console.error("Stats refresh failed:", err.message);
    // Serve the last good copy if we have one; otherwise a graceful fallback.
    return json(cached ?? { scope: "Stats updating…", line: [], lastGame: null });
  }
}
