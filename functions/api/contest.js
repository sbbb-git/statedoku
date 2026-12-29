// Statedoku, /api/contest (30 December 2026): the points of the candidates'
// contest, step 1 of the hiring process (owner's request). Page: /contest/.
//
// GET                 { open, ends, rules }
// GET ?board=1        the ranking: rank, nickname, points, grids, wins, friends
// POST { action }     JSON, same site only
//   join  { name }            a candidate: { token, code }
//   join  { invite }          a friend, never ranked and never named: { token }
//   me    { token }           points, rank, friends' progress, grids counted
//   grid  { token, date, won, picks }   one finished grid
//   leave { token }           deletes the player, their grids and their link
//
// A win is checked: nine different states, each one accepted by its cell
// (functions/_shared/picks-cells.js). A loss is the page's word, so it is worth
// little and DAY_CAP bounds it. Stored: a nickname, a random code, the hash of
// a random token, the grids. No email, no IP, nothing about the application:
// candidates send their nickname by email. PURGE deletes everything (the
// check after each deploy reads the ranking, so it happens without a visitor).
// Bindings: STATS_DB (D1).

import { rateLimit, getClientIp } from '../_shared/ratelimit.js';
import { FROM, CELLS } from '../_shared/picks-cells.js';

export const RULES = { finished: 10, won: 15, friend: 50, friendGrids: 3, maxFriends: 3, dayCap: 5, top: 50 };
export const ENDS = Date.parse('2027-01-10T23:59:59-05:00');   // 11:59 PM in New York
export const PURGE = Date.parse('2027-04-01T00:00:00-04:00');
const MIN_GAP = 20_000;   // two grids less than 20 s apart are not two games
const MAX_BODY = 600;

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS contest_players (
     code TEXT PRIMARY KEY, token_hash TEXT NOT NULL UNIQUE, name TEXT, name_key TEXT UNIQUE,
     invited_by TEXT, created INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS contest_grids (
     code TEXT NOT NULL, puzzle_date TEXT NOT NULL, day TEXT NOT NULL, won INTEGER NOT NULL, at INTEGER NOT NULL,
     PRIMARY KEY (code, puzzle_date))`,
];

const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
const no = (error, status = 400) => json({ error }, status);
const hex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join('');
const random = n => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha = async s => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))));
const nyDay = t => new Date(t - 5 * 3600_000).toISOString().slice(0, 10);   // winter time throughout

function cellsOf(date, now) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date < FROM) return null;
  const t = Date.parse(date + 'T00:00:00Z');
  if (Number.isNaN(t) || t > now + 86400_000) return null;   // tomorrow's date only where it has begun
  const row = CELLS[Math.round((t - Date.parse(FROM + 'T00:00:00Z')) / 86400_000)];
  return row ? row.split(',').map(run => run.match(/../g) || []) : null;
}

function isWin(cells, picks) {
  return Array.isArray(picks) && picks.length === 9 && new Set(picks).size === 9
    && picks.every((id, i) => typeof id === 'string' && cells[i].includes(id));
}

const pointsOf = (played, won, friends) =>
  played * RULES.finished + won * RULES.won + Math.min(friends, RULES.maxFriends) * RULES.friend;

async function ranking(db) {
  const [players, friends] = await db.batch([
    db.prepare(`SELECT p.code, p.name, COUNT(g.puzzle_date) AS played, COALESCE(SUM(g.won), 0) AS won
                FROM contest_players p LEFT JOIN contest_grids g ON g.code = p.code
                WHERE p.invited_by IS NULL GROUP BY p.code, p.name`),
    db.prepare(`SELECT invited_by AS code, COUNT(*) AS n FROM (
                  SELECT p.invited_by, p.code FROM contest_players p JOIN contest_grids g ON g.code = p.code
                  WHERE p.invited_by IS NOT NULL GROUP BY p.invited_by, p.code HAVING COUNT(*) >= ${RULES.friendGrids})
                GROUP BY invited_by`),
  ]);
  const f = Object.fromEntries(friends.results.map(r => [r.code, r.n]));
  const rows = players.results.map(r => {
    const n = Math.min(f[r.code] || 0, RULES.maxFriends);
    return { code: r.code, name: r.name, played: r.played, won: r.won, friends: n, points: pointsOf(r.played, r.won, n) };
  }).sort((a, b) => b.points - a.points || b.won - a.won || (a.name < b.name ? -1 : 1));
  // Same points, same rank.
  rows.forEach((r, i) => { r.rank = i && rows[i - 1].points === r.points ? rows[i - 1].rank : i + 1; });
  return rows;
}

const find = async (db, token) => (typeof token === 'string' && /^[0-9a-f]{32}$/.test(token))
  ? db.prepare(`SELECT code, name, invited_by FROM contest_players WHERE token_hash = ?`).bind(await sha(token)).first() : null;

async function me(db, p, now) {
  const { results: grids } = await db.prepare(`SELECT puzzle_date, day, won FROM contest_grids WHERE code = ?`).bind(p.code).all();
  const out = { open: now <= ENDS, played: grids.length, won: grids.filter(g => g.won).length,
    today: grids.filter(g => g.day === nyDay(now)).length, dates: grids.map(g => g.puzzle_date) };
  if (p.invited_by) return { ...out, friend: true };
  const { results: fr } = await db.prepare(`SELECT COUNT(g.puzzle_date) AS n FROM contest_players p
    LEFT JOIN contest_grids g ON g.code = p.code WHERE p.invited_by = ? GROUP BY p.code ORDER BY n DESC LIMIT 20`).bind(p.code).all();
  const rows = await ranking(db);
  const mine = rows.find(r => r.code === p.code);
  return { ...out, name: p.name, code: p.code, friends: fr.map(r => r.n), points: mine.points, rank: mine.rank, players: rows.length };
}

async function join(db, b, now) {
  const token = random(16), code = random(4);
  let name = null, key = null, by = null;
  if (b.invite !== undefined) {
    by = typeof b.invite === 'string' && /^[0-9a-f]{8}$/.test(b.invite)
      ? await db.prepare(`SELECT code FROM contest_players WHERE code = ? AND invited_by IS NULL`).bind(b.invite).first() : null;
    if (!by) return no('invite');
    by = by.code;
  } else {
    name = typeof b.name === 'string' ? b.name.normalize('NFKC').trim().replace(/\s+/g, ' ') : '';
    if (!/^[\p{L}\p{N}][\p{L}\p{N} _.-]{1,19}$/u.test(name)) return no('name');
    key = name.toLowerCase();
    if (await db.prepare(`SELECT code FROM contest_players WHERE name_key = ?`).bind(key).first()) return no('taken', 409);
  }
  await db.prepare(`INSERT INTO contest_players (code, token_hash, name, name_key, invited_by, created) VALUES (?, ?, ?, ?, ?, ?)`)
    .bind(code, await sha(token), name, key, by, now).run();
  return json({ token, code, name, friend: !!by });
}

async function grid(db, p, b, now) {
  const cells = cellsOf(b.date, now);
  if (!cells) return no('date');
  if (typeof b.won !== 'boolean') return no('result');
  if (b.won && !isWin(cells, b.picks)) return no('picks');
  const day = nyDay(now);
  const s = await db.prepare(`SELECT COALESCE(SUM(puzzle_date = ?), 0) AS same, COALESCE(SUM(day = ?), 0) AS today, COALESCE(MAX(at), 0) AS last
    FROM contest_grids WHERE code = ?`).bind(b.date, day, p.code).first();
  let counted = 'yes';
  if (s.same) counted = 'already';
  else if (s.today >= RULES.dayCap) counted = 'cap';
  else if (now - s.last < MIN_GAP) counted = 'fast';
  else {
    // The limits are tested again inside the insert: two requests at once cannot pass both.
    const r = await db.prepare(`INSERT OR IGNORE INTO contest_grids (code, puzzle_date, day, won, at)
      SELECT ?1, ?2, ?3, ?4, ?5 WHERE (SELECT COUNT(*) FROM contest_grids WHERE code = ?1 AND day = ?3) < ${RULES.dayCap}`)
      .bind(p.code, b.date, day, b.won ? 1 : 0, now).run();
    if (!r.meta || !r.meta.changes) counted = 'already';
  }
  const gained = counted === 'yes' ? RULES.finished + (b.won ? RULES.won : 0) : 0;
  return json({ counted, gained, ...(await me(db, p, now)) });
}

async function withTables(db, fn) {
  try { return await fn(); } catch (e) {
    if (!/no such table/i.test(String(e && e.message))) throw e;
    for (const sql of SCHEMA) await db.prepare(sql).run();
    return fn();
  }
}

export async function handle(request, env, now) {
  const db = env.STATS_DB;
  const open = now <= ENDS;
  if (request.method === 'GET') {
    if (new URL(request.url).searchParams.get('board') === null) return json({ open, ends: new Date(ENDS).toISOString(), rules: RULES });
    if (!db) return no('unavailable', 503);
    if (!rateLimit('contest-get:' + getClientIp(request), 60, 60_000).ok) return no('slow', 429);
    return withTables(db, async () => {
      if (now > PURGE) { await db.batch([db.prepare(`DELETE FROM contest_grids`), db.prepare(`DELETE FROM contest_players`)]); return json({ open, players: 0, rows: [] }); }
      const rows = await ranking(db);
      return json({ open, players: rows.length, rows: rows.slice(0, 100).map(({ code, ...r }) => r) });
    });
  }
  if (!db) return no('unavailable', 503);
  const origin = request.headers.get('origin');
  if ((origin && !/^https:\/\/(www\.)?statedoku\.com$/.test(origin)) || request.headers.get('sec-fetch-site') === 'cross-site') return no('origin', 403);
  if (!/^application\/json\b/i.test(request.headers.get('content-type') || '')) return no('type', 415);
  const ip = getClientIp(request);
  if (!rateLimit('contest:' + ip, 40, 60_000).ok) return no('slow', 429);
  let b;
  try { const t = await request.text(); if (t.length > MAX_BODY) return no('size', 413); b = JSON.parse(t); } catch { return no('json'); }
  if (!b || typeof b !== 'object') return no('json');
  if (!['join', 'me', 'grid', 'leave'].includes(b.action)) return no('action');
  return withTables(db, async () => {
    if (b.action === 'join') {
      if (!open) return no('closed', 403);
      if (!rateLimit('contest-join:' + ip, 6, 600_000).ok) return no('slow', 429);
      return join(db, b, now);
    }
    const p = await find(db, b.token);
    if (!p) return no('unknown', 404);
    if (b.action === 'leave') {
      // The friends stay (their grids are theirs) but point to nobody.
      await db.batch([db.prepare(`DELETE FROM contest_grids WHERE code = ?`).bind(p.code), db.prepare(`DELETE FROM contest_players WHERE code = ?`).bind(p.code)]);
      return json({ left: true });
    }
    if (b.action === 'grid') return open ? grid(db, p, b, now) : no('closed', 403);
    return json(await me(db, p, now));
  });
}

const safe = async ({ request, env }) => { try { return await handle(request, env, Date.now()); } catch { return no('internal', 500); } };
export const onRequestGet = safe;
export const onRequestPost = safe;
