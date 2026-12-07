#!/usr/bin/env node
// Unit test of functions/api/picks.js with a fake D1, no network:
//   node scripts/test-picks-api.mjs
// Exits 1 on the first failure and prints how many checks ran.
import { onRequestGet, onRequestPost } from '../functions/api/picks.js';
import { FROM, CELLS } from '../functions/_shared/picks-cells.js';

let checks = 0;
function ok(cond, what) {
  checks++;
  if (!cond) { console.error('FAIL: ' + what); process.exit(1); }
}

// A D1 that understands the three statements the function sends.
function fakeDb({ noTable = true } = {}) {
  const db = { rows: new Map(), hasTable: !noTable, log: [] };
  const exec = (sql, args) => {
    db.log.push(sql.replace(/\s+/g, ' ').trim().slice(0, 40));
    if (/^CREATE TABLE/i.test(sql.trim())) { db.hasTable = true; return {}; }
    if (!db.hasTable) throw new Error('D1_ERROR: no such table: picks');
    if (/^INSERT INTO picks/i.test(sql.trim())) {
      const k = args.join('|');
      db.rows.set(k, (db.rows.get(k) || 0) + 1);
      return {};
    }
    if (/^SELECT cell, state, n FROM picks/i.test(sql.trim())) {
      const results = [];
      for (const [k, n] of db.rows) { const [d, cell, state] = k.split('|'); if (d === args[0]) results.push({ cell: Number(cell), state, n }); }
      return { results };
    }
    throw new Error('unexpected SQL: ' + sql);
  };
  db.prepare = sql => { const st = { sql, args: [], bind: (...a) => { st.args = a; return st; }, run: async () => exec(sql, st.args), all: async () => exec(sql, st.args) }; return st; };
  db.batch = async list => {
    // A transaction: nothing lands when one statement fails.
    const snapshot = new Map(db.rows);
    try { return list.map(st => exec(st.sql, st.args)); } catch (e) { db.rows = snapshot; throw e; }
  };
  return db;
}

let ipN = 0;
function req(method, { body, date, headers = {}, ip } = {}) {
  const h = { 'cf-connecting-ip': ip || ('10.0.0.' + (++ipN)), ...headers };
  if (method === 'POST' && !('content-type' in h)) h['content-type'] = 'application/json';
  if (h['content-type'] === null) delete h['content-type'];
  const url = 'https://statedoku.com/api/picks' + (date !== undefined ? '?date=' + date : '');
  return new Request(url, { method, headers: h, body: method === 'POST' ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined });
}

const cellsOf = i => CELLS[i].split(',').map(run => run.match(/../g));
const day = i => new Date(Date.parse(FROM + 'T00:00:00Z') + i * 86400000).toISOString().slice(0, 10);
const todayI = Math.floor((Date.now() - Date.parse(FROM + 'T00:00:00Z')) / 86400000);
ok(todayI >= 0 && todayI < CELLS.length, 'today is inside the generated table');
const D = day(todayI), C = cellsOf(todayI);

// A full valid grid: nine different states, one per cell (backtracking).
function solve(cells) {
  const out = [], used = new Set();
  const bt = k => { if (k === 9) return true; for (const id of cells[k]) { if (used.has(id)) continue; used.add(id); out[k] = id; if (bt(k + 1)) return true; used.delete(id); } return false; };
  return bt(0) ? out.slice() : null;
}
const full = solve(C);
ok(full && new Set(full).size === 9, 'a full grid exists for today');

// The table itself.
ok(CELLS.length >= 700, 'table covers the schedule (' + CELLS.length + ' grids)');
let badRows = 0;
CELLS.forEach(r => { const p = r.split(','); if (p.length !== 9 || p.some(x => x.length < 4 || x.length % 2)) badRows++; });
ok(badRows === 0, 'every grid has nine cells of two states or more');

const env = { STATS_DB: fakeDb() };

// GET
let r = await onRequestGet({ request: req('GET'), env });
ok(r.status === 200 && (await r.text()) === 'ok', 'GET without a date is the health check');
r = await onRequestGet({ request: req('GET', { date: D }), env });
let j = await r.json();
ok(r.status === 200 && j.players === 0 && j.cells.length === 9 && j.cells.every(c => Object.keys(c).length === 0), 'GET before any game: zeros, no table needed');
for (const bad of ['2026-10-26', '2020-01-01', '2026-13-01', 'x', '2099-01-01', "2026-12-07'--"]) {
  r = await onRequestGet({ request: req('GET', { date: encodeURIComponent(bad) }), env });
  ok(r.status === 400, 'GET refuses the date ' + bad);
}
r = await onRequestGet({ request: req('GET', { date: D }), env: {} });
ok(r.status === 503, 'GET without the database: 503');

// POST, first ever: creates the table, counts, answers with the totals.
r = await onRequestPost({ request: req('POST', { body: { date: D, picks: full } }), env });
j = await r.json();
ok(r.status === 200 && j.players === 1, 'first POST creates the table and counts one player');
ok(full.every((id, k) => j.cells[k][id] === 1), 'each of the nine picks is counted once');
ok(env.STATS_DB.log.some(s => /^CREATE TABLE/.test(s)), 'the table was created on the first refusal');

// Second player, a partial grid (a lost game).
const partial = full.map((id, k) => (k % 2 ? null : id));
r = await onRequestPost({ request: req('POST', { body: { date: D, picks: partial } }), env });
j = await r.json();
ok(j.players === 2 && j.cells[0][full[0]] === 2 && j.cells[1][full[1]] === 1, 'a partial grid adds only its filled cells');

// A state that does not fit its cell is dropped, the rest counted.
const all50 = 'AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' ');
const wrong0 = all50.find(id => !C[0].includes(id) && !full.includes(id));
const forged = full.slice(); forged[0] = wrong0;
r = await onRequestPost({ request: req('POST', { body: { date: D, picks: forged } }), env });
j = await r.json();
ok(r.status === 200 && j.players === 3 && j.cells[0][wrong0] === undefined && j.cells[0][full[0]] === 2, 'a state outside its cell is not counted');
ok(![...env.STATS_DB.rows.keys()].some(k => k.endsWith('|0|' + wrong0)), 'and is not stored');

// The same state twice counts once (the game allows nine different states).
const twiceId = C[0].find(id => C[1].includes(id));
if (twiceId) {
  const before = (await (await onRequestGet({ request: req('GET', { date: D }), env })).json());
  const dup = [twiceId, twiceId, null, null, null, null, null, null, null];
  r = await onRequestPost({ request: req('POST', { body: { date: D, picks: dup } }), env });
  j = await r.json();
  ok((j.cells[0][twiceId] || 0) === (before.cells[0][twiceId] || 0) + 1 && (j.cells[1][twiceId] || 0) === (before.cells[1][twiceId] || 0), 'a state repeated in the grid is counted once');
}

// Refusals.
const cases = [
  ['wrong content type', { body: { date: D, picks: full }, headers: { 'content-type': 'text/plain' } }, 415],
  ['no content type', { body: { date: D, picks: full }, headers: { 'content-type': null } }, 415],
  ['another origin', { body: { date: D, picks: full }, headers: { origin: 'https://evil.example' } }, 403],
  ['cross-site fetch', { body: { date: D, picks: full }, headers: { 'sec-fetch-site': 'cross-site' } }, 403],
  ['broken JSON', { body: '{"date":' }, 400],
  ['not an object', { body: '7' }, 400],
  ['date before the first grid counted', { body: { date: '2026-10-01', picks: full } }, 400],
  ['future date', { body: { date: '2099-01-01', picks: full } }, 400],
  ['eight picks', { body: { date: D, picks: full.slice(0, 8) } }, 400],
  ['picks not an array', { body: { date: D, picks: 'MO' } }, 400],
  ['nothing valid', { body: { date: D, picks: [null, null, null, null, null, null, null, null, null] } }, 400],
  ['only junk', { body: { date: D, picks: ['XX', 7, {}, '<b>', 'mo', null, null, null, null] } }, 400],
  ['oversized body', { body: JSON.stringify({ date: D, picks: full, pad: 'x'.repeat(600) }) }, 413],
];
const rowsBefore = JSON.stringify([...env.STATS_DB.rows]);
for (const [name, o, status] of cases) {
  r = await onRequestPost({ request: req('POST', o), env });
  ok(r.status === status, `POST refuses ${name} with ${status} (got ${r.status})`);
  const t = await r.text();
  ok(!/D1_ERROR|no such table|at \w+ \(/.test(t), `the refusal of ${name} carries no internal detail`);
}
ok(JSON.stringify([...env.STATS_DB.rows]) === rowsBefore, 'no refusal wrote anything');
r = await onRequestPost({ request: req('POST', { body: { date: D, picks: full }, headers: { origin: 'https://statedoku.com', 'sec-fetch-site': 'same-origin' } }), env });
ok(r.status === 200, 'the site itself is accepted');
r = await onRequestPost({ request: req('POST', { body: { date: D, picks: full } }), env: {} });
ok(r.status === 503, 'POST without the database: 503');

// A database error is not echoed.
const broken = { prepare: () => { const st = { bind: () => st, run: async () => { throw new Error('D1_ERROR: secret detail'); }, all: async () => { throw new Error('D1_ERROR: secret detail'); } }; return st; }, batch: async () => { throw new Error('D1_ERROR: secret detail'); } };
r = await onRequestPost({ request: req('POST', { body: { date: D, picks: full } }), env: { STATS_DB: broken } });
ok(r.status === 500 && !/secret/.test(await r.text()), 'a database error on POST answers 500 with a generic body');
r = await onRequestGet({ request: req('GET', { date: D }), env: { STATS_DB: broken } });
ok(r.status === 500 && !/secret/.test(await r.text()), 'a database error on GET answers 500 with a generic body');

// Rate limit: the 13th POST of a minute from one address is refused.
let last = 0;
for (let i = 0; i < 13; i++) last = (await onRequestPost({ request: req('POST', { body: { date: D, picks: full }, ip: '10.9.9.9' }), env })).status;
ok(last === 429, 'rate limit on POST');

// Rows already stored that no longer fit (a table rebuilt after a cut-over) are not shown.
env.STATS_DB.rows.set(`${D}|0|${wrong0}`, 5);
j = await (await onRequestGet({ request: req('GET', { date: D }), env })).json();
ok(j.cells[0][wrong0] === undefined, 'GET hides a stored state that does not fit its cell');

// Every grid of the table: the answer is nine objects and only fitting states.
const env2 = { STATS_DB: fakeDb({ noTable: false }) };
let grids = 0;
for (let i = Math.max(0, todayI - 40); i <= todayI; i++) {
  const s = solve(cellsOf(i));
  ok(!!s, 'grid ' + day(i) + ' has a full solution');
  r = await onRequestPost({ request: req('POST', { body: { date: day(i), picks: s } }), env: env2 });
  j = await r.json();
  ok(r.status === 200 && j.players === 1 && s.every((id, k) => j.cells[k][id] === 1), 'grid ' + day(i) + ' counted');
  grids++;
}

console.log(`picks API: ${checks} checks passed (${grids} grids posted, table of ${CELLS.length} grids)`);
