// Statedoku, /api/picks (7 December 2026): how often each state was chosen
// for each cell of a grid, shown to a player once the game is over.
//
// POST { date: 'YYYY-MM-DD', picks: [nine entries, a state code or null] }
//   sent once per device and grid when a game ends (js/game.js keeps that in
//   localStorage; nothing here identifies a device). Adds one to the count of
//   each state placed, then answers like GET.
// GET ?date=YYYY-MM-DD
//   { date, players, cells: [ { MO: 4, NE: 2 }, ... nine of them ] }
//
// Counts only: no IP, no identifier, no country, no language, no timestamp of
// a player. A state is counted only for a cell it fits (functions/_shared/
// picks-cells.js, generated from js/puzzle.js), so a forged request cannot put
// a wrong answer on anyone's screen. Grids from 27 October 2026 only: before
// it most cells accepted one state and there was nothing to compare.
// Bindings: STATS_DB (D1), the same database as /api/events.

import { rateLimit, getClientIp } from '../_shared/ratelimit.js';
import { FROM, CELLS } from '../_shared/picks-cells.js';

const MAX_BODY = 512;
const STATES = new Set(('AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY').split(' '));

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS picks (
     puzzle_date TEXT NOT NULL,
     cell INTEGER NOT NULL,
     state TEXT NOT NULL,
     n INTEGER NOT NULL DEFAULT 0,
     PRIMARY KEY (puzzle_date, cell, state))`,
];

// A real calendar date from the first grid counted to tomorrow (UTC), so a
// time zone ahead of UTC still counts and nothing else pads the table.
function _validDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const t = Date.parse(s + 'T00:00:00Z');
  if (Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== s) return false;
  return s >= FROM && t <= Date.now() + 2 * 86400000;
}

// The states each cell of that grid accepts, or null past the generated table
// (then any of the fifty states is counted and the page filters what it shows).
function _cellsOf(date) {
  const i = Math.round((Date.parse(date + 'T00:00:00Z') - Date.parse(FROM + 'T00:00:00Z')) / 86400000);
  const row = CELLS[i];
  if (!row) return null;
  return row.split(',').map(run => { const set = new Set(); for (let k = 0; k < run.length; k += 2) set.add(run.slice(k, k + 2)); return set; });
}

function _json(obj, status, cache) {
  return new Response(JSON.stringify(obj), { status: status || 200,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': cache || 'no-store', 'x-content-type-options': 'nosniff' } });
}

async function _read(db, date) {
  const out = { date, players: 0, cells: [{}, {}, {}, {}, {}, {}, {}, {}, {}] };
  let res;
  try {
    res = await db.prepare(`SELECT cell, state, n FROM picks WHERE puzzle_date = ?`).bind(date).all();
  } catch (e) {
    if (/no such table/i.test(String(e && e.message))) return out;   // nobody has finished a grid yet
    throw e;
  }
  const allowed = _cellsOf(date);
  for (const r of (res && res.results) || []) {
    if (r.cell === -1) { out.players = r.n; continue; }
    if (!Number.isInteger(r.cell) || r.cell < 0 || r.cell > 8 || !STATES.has(r.state)) continue;
    if (allowed && !allowed[r.cell].has(r.state)) continue;
    out.cells[r.cell][r.state] = r.n;
  }
  return out;
}

function _sameSite(request) {
  const origin = request.headers.get('origin');
  return !((origin && !/^https:\/\/(www\.)?statedoku\.com$/.test(origin)) || request.headers.get('sec-fetch-site') === 'cross-site');
}

export async function onRequestGet({ request, env }) {
  const date = new URL(request.url).searchParams.get('date');
  // Without a date: the health check of scripts/verify-production.mjs.
  if (date === null) return new Response('ok', { status: 200, headers: { 'cache-control': 'no-store' } });
  if (!env.STATS_DB) return new Response('Service unavailable', { status: 503 });
  if (!_validDate(date)) return new Response('Invalid date', { status: 400 });
  const rl = rateLimit('picks-get:' + getClientIp(request), 60, 60_000);
  if (!rl.ok) return new Response(null, { status: 429 });
  try {
    return _json(await _read(env.STATS_DB, date), 200, 'public, max-age=60');
  } catch (e) {
    return new Response('Internal error', { status: 500 });
  }
}

export async function onRequestPost({ request, env }) {
  if (!env.STATS_DB) return new Response('Service unavailable', { status: 503 });
  // Only the site's own pages may write (same rule as /api/events), and only
  // as JSON, which forces a CORS preflight on any cross-site attempt.
  if (!_sameSite(request)) return new Response(null, { status: 403 });
  if (!/^application\/json\b/i.test(request.headers.get('content-type') || '')) {
    return new Response('Unsupported media type', { status: 415 });
  }
  const rl = rateLimit('picks:' + getClientIp(request), 12, 60_000);
  if (!rl.ok) return new Response(null, { status: 429 });
  if (Number(request.headers.get('content-length') || 0) > MAX_BODY) return new Response('Payload too large', { status: 413 });

  let b;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY) return new Response('Payload too large', { status: 413 });
    b = JSON.parse(text);
  } catch {
    return new Response('Invalid JSON', { status: 400 });
  }
  if (!b || typeof b !== 'object') return new Response('Invalid body', { status: 400 });
  if (!_validDate(b.date)) return new Response('Invalid date', { status: 400 });
  if (!Array.isArray(b.picks) || b.picks.length !== 9) return new Response('Invalid picks', { status: 400 });

  // Keep a state only where it fits, and only once in the grid, as the game does.
  const allowed = _cellsOf(b.date);
  const seen = new Set();
  const kept = [];
  b.picks.forEach((id, cell) => {
    if (typeof id !== 'string' || !STATES.has(id) || seen.has(id)) return;
    if (allowed && !allowed[cell].has(id)) return;
    seen.add(id);
    kept.push([cell, id]);
  });
  if (!kept.length) return new Response('Invalid picks', { status: 400 });

  const db = env.STATS_DB;
  const up = `INSERT INTO picks (puzzle_date, cell, state, n) VALUES (?, ?, ?, 1)
              ON CONFLICT(puzzle_date, cell, state) DO UPDATE SET n = n + 1`;
  // One batch, which D1 runs as a transaction. Cell -1 counts the players.
  const write = () => db.batch([
    db.prepare(up).bind(b.date, -1, '*'),
    ...kept.map(([cell, id]) => db.prepare(up).bind(b.date, cell, id)),
  ]);
  try {
    await write();
  } catch (e) {
    // First grid ever finished: the table does not exist yet.
    if (!/no such table/i.test(String(e && e.message))) return new Response('Internal error', { status: 500 });
    try {
      for (const sql of SCHEMA) await db.prepare(sql).run();
      await write();
    } catch (e2) {
      return new Response('Internal error', { status: 500 });
    }
  }
  try {
    return _json(await _read(db, b.date));
  } catch (e) {
    return new Response('Internal error', { status: 500 });
  }
}
