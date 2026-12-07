#!/usr/bin/env node
// Unit test of functions/api/events.js and of the mini-games block of
// functions/api/stats.js, no network:
//   node scripts/test-events-api.mjs
// Exits 1 on the first failure and prints how many checks ran.
//
// Two databases stand in for D1. A fake one written here, which knows the
// statements events.js sends and fails the way SQLite does on a missing
// column or a CHECK, runs everywhere. When this Node has node:sqlite (22.5
// and later) the same checks run again on a real SQLite, and so do the
// aggregate queries of /api/stats, which a fake cannot judge. The last line
// says which passes ran.
import { readdirSync, existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { onRequestGet, onRequestPost } from '../functions/api/events.js';
import { onRequestGet as statsGet } from '../functions/api/stats.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let checks = 0;
function ok(cond, what) {
  checks++;
  if (!cond) { console.error('FAIL: ' + what); process.exit(1); }
}

const BASE_COLS = ['id', 'event_type', 'puzzle_date', 'timestamp', 'country', 'lang', 'time_seconds', 'mistakes'];
const NEW_COLS = ['src', 'streak', 'game', 'mode', 'score', 'total'];
const OLD_CHECK = ['puzzle_start', 'puzzle_solve', 'puzzle_lost'];

// ---- A fake D1 for the statements events.js sends ---------------------------
// cols: the columns the table starts with. check: the CHECK on three event
// names the table was first created with.
function fakeDb({ cols = BASE_COLS, check = false } = {}) {
  const db = { kind: 'fake', cols: new Set(cols), check, rows: [], nextId: 1, alters: 0, rebuilds: 0 };
  const exec = (sql, args) => {
    const s = sql.replace(/\s+/g, ' ').trim();
    let m;
    if ((m = s.match(/^INSERT INTO events \(([^)]+)\) VALUES/i))) {
      const names = m[1].split(',').map(x => x.trim());
      for (const n of names) if (!db.cols.has(n)) throw new Error('D1_ERROR: table events has no column named ' + n + ': SQLITE_ERROR');
      const row = { id: db.nextId };
      for (const c of db.cols) if (c !== 'id') row[c] = null;
      names.forEach((n, i) => { row[n] = args[i] === undefined ? null : args[i]; });
      if (db.check && !OLD_CHECK.includes(row.event_type)) throw new Error('D1_ERROR: CHECK constraint failed: event_type: SQLITE_CONSTRAINT');
      db.nextId++;
      db.rows.push(row);
      return { success: true };
    }
    if ((m = s.match(/^ALTER TABLE events ADD COLUMN (\w+) (\w+)$/i))) {
      if (db.cols.has(m[1])) throw new Error('D1_ERROR: duplicate column name: ' + m[1]);
      db.cols.add(m[1]); db.alters++;
      db.rows.forEach(r => { r[m[1]] = null; });
      return { success: true };
    }
    if (/^SELECT sql FROM sqlite_master/i.test(s)) {
      return { sql: 'CREATE TABLE events (id INTEGER PRIMARY KEY AUTOINCREMENT, event_type TEXT NOT NULL' + (db.check ? " CHECK(event_type IN ('puzzle_start','puzzle_solve','puzzle_lost'))" : '') + ', ...)' };
    }
    throw new Error('unexpected SQL: ' + s.slice(0, 80));
  };
  db.prepare = sql => {
    const st = { sql, args: [], bind: (...a) => { st.args = a; return st; }, run: async () => exec(sql, st.args), first: async () => exec(sql, st.args), all: async () => ({ results: [] }) };
    return st;
  };
  // The only batch events.js sends is the rebuild without the CHECK: rows and
  // ids kept, the copy naming every column, which must all exist by then.
  db.batch = async list => {
    const sqls = list.map(st => st.sql.replace(/\s+/g, ' ').trim());
    const copy = sqls.find(s => /^INSERT INTO events_rebuild/i.test(s));
    if (!copy || !sqls.some(s => /^DROP TABLE events$/i.test(s)) || !sqls.some(s => /RENAME TO events$/i.test(s))) throw new Error('unexpected batch');
    const names = copy.match(/\(([^)]+)\)/)[1].split(',').map(x => x.trim());
    for (const n of names) if (!db.cols.has(n)) throw new Error('D1_ERROR: no such column: ' + n);
    const created = sqls.find(s => /^CREATE TABLE events_rebuild/i.test(s));
    for (const n of names) if (!new RegExp('\\b' + n + '\\b').test(created)) throw new Error('rebuild drops column ' + n);
    if (/CHECK/i.test(created)) throw new Error('rebuild keeps a CHECK');
    db.check = false; db.rebuilds++;
    return list.map(() => ({ success: true }));
  };
  db.all = () => db.rows.map(r => ({ ...r }));
  db.columns = () => [...db.cols];
  return db;
}

// ---- The same interface over a real SQLite, when this Node has one ----------
let DatabaseSync = null;
try { ({ DatabaseSync } = await import('node:sqlite')); } catch (e) { /* older Node */ }
function sqliteDb({ cols = BASE_COLS, check = false } = {}) {
  const sq = new DatabaseSync(':memory:');
  const TYPES = { id: 'INTEGER PRIMARY KEY AUTOINCREMENT', event_type: 'TEXT NOT NULL' + (check ? " CHECK(event_type IN ('puzzle_start','puzzle_solve','puzzle_lost'))" : ''), puzzle_date: 'TEXT NOT NULL', timestamp: 'INTEGER NOT NULL', time_seconds: 'INTEGER', mistakes: 'INTEGER', score: 'INTEGER', total: 'INTEGER' };
  sq.exec('CREATE TABLE events (' + cols.map(c => c + ' ' + (TYPES[c] || 'TEXT')).join(', ') + ')');
  const db = { kind: 'sqlite', sq };
  db.prepare = sql => {
    const st = { sql, args: [], bind: (...a) => { st.args = a; return st; } };
    st.run = async () => { sq.prepare(sql).run(...st.args); return { success: true }; };
    st.first = async () => sq.prepare(sql).get(...st.args) ?? null;
    st.all = async () => ({ results: sq.prepare(sql).all(...st.args) });
    return st;
  };
  db.batch = async list => {
    sq.exec('BEGIN');
    try { for (const st of list) sq.prepare(st.sql).run(...st.args); sq.exec('COMMIT'); } catch (e) { sq.exec('ROLLBACK'); throw e; }
    return list.map(() => ({ success: true }));
  };
  db.all = () => sq.prepare('SELECT * FROM events ORDER BY id').all().map(r => ({ ...r }));
  db.columns = () => sq.prepare('PRAGMA table_info(events)').all().map(r => r.name);
  return db;
}

let ipN = 0;
function req(body, { headers = {}, ip, method = 'POST' } = {}) {
  const h = { 'cf-connecting-ip': ip || ('10.1.' + ((++ipN) >> 8) + '.' + (ipN & 255)), 'cf-ipcountry': 'US', 'content-type': 'application/json', ...headers };
  for (const k of Object.keys(h)) if (h[k] === null) delete h[k];
  return new Request('https://statedoku.com/api/events', { method, headers: h, body: method === 'POST' ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined });
}
const post = (env, body, opts) => onRequestPost({ request: req(body, opts), env });
const today = new Date().toISOString().slice(0, 10);
const last = db => { const r = db.all(); return r[r.length - 1]; };

// ---- The list of games is the list of game pages ---------------------------
const src = readFileSync(path.join(ROOT, 'functions/api/events.js'), 'utf8');
const GAMES = JSON.parse('[' + src.match(/const GAMES = \[([^\]]+)\]/)[1].replace(/'/g, '"') + ']');
for (const lang of ['', 'fr/', 'es/']) {
  const dirs = readdirSync(path.join(ROOT, lang, 'play')).filter(d => existsSync(path.join(ROOT, lang, 'play', d, 'index.html'))).sort();
  ok(dirs.join() === GAMES.slice().sort().join(), 'the game slugs of events.js are the game pages under /' + lang + 'play/ (' + dirs.length + ' pages, ' + GAMES.length + ' slugs)');
}
ok(GAMES.length === 21 && new Set(GAMES).size === 21, '21 different slugs');
// The kit posts exactly the fields the function reads.
const kit = readFileSync(path.join(ROOT, 'js/play-kit.js'), 'utf8');
ok(/event_type: type, game: d\.game, lang: lang, mode: modeNow\(d\.mode\),\s+score: small\(d\.score\), total: small\(d\.total\), src: SRC/.test(kit), 'play-kit.js sends event_type, game, lang, mode, score, total, src and nothing else');
ok(/sendBeacon\('\/api\/events', new Blob\(\[body\], \{ type: 'application\/json' \}\)\)/.test(kit), 'play-kit.js posts JSON to /api/events');
ok(!/localStorage\.setItem\([^)]*(uid|client|visitor|device)/i.test(kit) && !/crypto\.randomUUID|getRandomValues/.test(kit), 'play-kit.js creates no identifier');

async function suite(make) {
  const kind = make().kind;
  const t = what => kind + ': ' + what;
  let db = make({ cols: [...BASE_COLS, 'src', 'streak'] });   // the table as it is in production today
  const env = { STATS_DB: db };
  let r;

  // -- Gates
  r = await onRequestGet({ request: req(null, { method: 'GET' }), env });
  ok(r.status === 200 && (await r.text()) === 'ok', t('GET is the health check'));
  r = await post({}, { event_type: 'play_start', game: 'time-zones' });
  ok(r.status === 503, t('503 without the database'));
  for (const [h, want] of [[{ origin: 'https://evil.example' }, 403], [{ origin: 'https://statedoku.com.evil.example' }, 403], [{ 'sec-fetch-site': 'cross-site' }, 403],
    [{ origin: 'https://statedoku.com' }, 204], [{ origin: 'https://www.statedoku.com', 'sec-fetch-site': 'same-origin' }, 204]]) {
    r = await post(env, { event_type: 'play_start', game: 'time-zones' }, { headers: h });
    ok(r.status === want, t('origin ' + JSON.stringify(h) + ' answers ' + want + ' (' + r.status + ')'));
  }
  for (const ct of ['text/plain', 'application/x-www-form-urlencoded', 'multipart/form-data', null]) {
    r = await post(env, { event_type: 'play_start', game: 'time-zones' }, { headers: { 'content-type': ct } });
    ok(r.status === 415, t('content-type ' + ct + ' is refused (' + r.status + ')'));
  }
  r = await post(env, { event_type: 'play_start', game: 'time-zones' }, { headers: { 'content-type': 'application/json; charset=utf-8' } });
  ok(r.status === 204, t('application/json with a charset is accepted'));
  const before = db.all().length;
  r = await post(env, '{"event_type":"play_start","game":"time-zones","pad":"' + 'x'.repeat(1100) + '"}');
  ok(r.status === 413, t('a body over 1 KB is refused'));
  r = await post(env, '{not json');
  ok(r.status === 400, t('invalid JSON is refused'));
  for (const bad of [null, [], 'x', 7, {}, { event_type: 'play_end', game: 'time-zones' }, { event_type: 'next_game_click', game: 'time-zones' },
    { event_type: 'play_start' }, { event_type: 'play_start', game: 'tetris' }, { event_type: 'play_start', game: 'time-zones/../x' },
    { event_type: 'play_complete', game: ['time-zones'] }, { event_type: 'play_retry', game: "time-zones' OR 1=1 --" }, { event_type: 'play_start', game: 'TIME-ZONES' },
    { event_type: 'puzzle_solve', game: 'time-zones' }, { event_type: 'puzzle_start', puzzle_date: '2026-13-40' }]) {
    r = await post(env, bad);
    ok(r.status === 400, t('refused: ' + JSON.stringify(bad) + ' (' + r.status + ')'));
    const body = await r.text();
    ok(!/SQL|D1_|stack|at /.test(body) && body.length < 40, t('generic error body "' + body + '"'));
  }
  ok(db.all().length === before, t('nothing refused was stored'));

  // -- Every game, every event
  for (const g of GAMES) for (const ev of ['play_start', 'play_complete', 'play_retry']) {
    r = await post(env, { event_type: ev, game: g, lang: 'en', mode: 'default', score: 3, total: 10, src: 'direct' });
    ok(r.status === 204 && last(db).game === g && last(db).event_type === ev, t(ev + ' accepted for ' + g));
  }
  ok(NEW_COLS.every(c => db.columns().includes(c)), t('game, mode, score and total were added to the table by the first game event'));

  // -- What a row holds
  r = await post(env, { event_type: 'play_start', game: 'place-the-state', lang: 'fr', mode: 'hard', score: 9, total: 15, src: 'search',
    time_seconds: 12, mistakes: 2, streak: '4-7', puzzle_date: '2026-11-01' }, { ip: '203.0.113.77', headers: { 'cf-ipcountry': 'FR' } });
  let row = last(db);
  ok(r.status === 204 && row.event_type === 'play_start' && row.game === 'place-the-state' && row.lang === 'fr' && row.mode === 'hard' && row.src === 'search' && row.country === 'FR', t('play_start row ' + JSON.stringify(row)));
  ok(row.score === null && row.total === null, t('play_start carries no score'));
  ok(row.time_seconds === null && row.mistakes === null && row.streak === null, t('a game row carries none of the puzzle fields'));
  ok(row.puzzle_date === today, t('the date of a game row is the day it was received, not the client\'s (' + row.puzzle_date + ')'));
  ok(Math.abs(row.timestamp - Date.now()) < 5000, t('timestamp is now'));
  r = await post(env, { event_type: 'play_complete', game: 'place-the-state', lang: 'es', mode: 'all', score: 47, total: 50, src: 'ai' });
  row = last(db);
  ok(row.score === 47 && row.total === 50 && row.mode === 'all' && row.lang === 'es' && row.src === 'ai', t('play_complete row ' + JSON.stringify(row)));
  r = await post(env, { event_type: 'play_retry', game: 'state-mottos', lang: 'en', mode: 'default', score: 2, total: 4, src: 'guide' });
  row = last(db);
  ok(row.event_type === 'play_retry' && row.total === 4 && row.score === null, t('play_retry keeps the number retried and no score'));
  for (const [sent, want] of [[{ score: 11, total: 10 }, [null, null]], [{ score: 5, total: 0 }, [null, null]], [{ score: 5 }, [null, null]], [{ score: '5', total: '10' }, [null, null]],
    [{ score: 5.5, total: 10 }, [null, 10]], [{ score: -1, total: 10 }, [null, 10]], [{ score: 5, total: 101 }, [null, null]], [{ score: 0, total: 8 }, [0, 8]],
    [{ score: 100, total: 100 }, [100, 100]], [{ score: 1e9, total: 1e9 }, [null, null]], [{ score: null, total: null }, [null, null]], [{ score: {}, total: [] }, [null, null]]]) {
    r = await post(env, { event_type: 'play_complete', game: 'time-zones', ...sent });
    row = last(db);
    ok(r.status === 204 && row.score === want[0] && row.total === want[1], t('score ' + JSON.stringify(sent) + ' stored as ' + JSON.stringify([row.score, row.total])));
  }
  for (const [sent, want] of [[{ mode: 'nightmare' }, null], [{ mode: 'd' }, null], [{ mode: 7 }, null], [{}, null], [{ mode: 'random' }, 'random'], [{ mode: 'easy' }, 'easy']]) {
    r = await post(env, { event_type: 'play_start', game: 'state-capitals-match', ...sent });
    ok(last(db).mode === want, t('mode ' + JSON.stringify(sent) + ' stored as ' + want));
  }
  r = await post(env, { event_type: 'play_start', game: 'time-zones', lang: 'de', src: 'https://example.com/?q=me' }, { headers: { 'cf-ipcountry': null } });
  row = last(db);
  ok(row.lang === 'en' && row.src === null && row.country === null, t('unknown language, source and no country: en, null, null'));

  // -- Nothing that identifies anybody
  r = await post(env, { event_type: 'play_complete', game: 'time-zones', score: 1, total: 2, email: 'someone@example.com', name: 'Someone', id: 'u-123', uid: 'abc', ip: '198.51.100.9', ua: 'Mozilla', referrer: 'https://example.com/private' },
    { ip: '198.51.100.9', headers: { 'user-agent': 'Mozilla/5.0 TestBrowser', referer: 'https://statedoku.com/play/time-zones/?utm_source=x', cookie: 'sid=secret' } });
  row = last(db);
  ok(Object.keys(row).sort().join() === [...BASE_COLS, ...NEW_COLS].sort().join(), t('a row has these columns and no other: ' + Object.keys(row).sort().join()));
  const flat = JSON.stringify(db.all());
  ok(!/198\.51\.100\.9|203\.0\.113\.77|10\.1\.|someone@|Someone|u-123|TestBrowser|secret|utm_source|example\.com/.test(flat), t('no IP, address, name, id, user agent, cookie or URL anywhere in the table'));

  // -- The daily game's events are stored as before
  r = await post(env, { event_type: 'puzzle_solve', puzzle_date: today, lang: 'fr', time_seconds: 95, mistakes: 2, streak: '2-3', src: 'share', game: 'time-zones', score: 3, total: 9, mode: 'hard' });
  row = last(db);
  ok(r.status === 204 && row.event_type === 'puzzle_solve' && row.puzzle_date === today && row.time_seconds === 95 && row.mistakes === 2 && row.streak === '2-3' && row.src === 'share' && row.lang === 'fr', t('puzzle_solve row ' + JSON.stringify(row)));
  ok(row.game === null && row.mode === null && row.score === null && row.total === null, t('a puzzle row carries none of the game fields'));
  for (const ev of ['puzzle_start', 'puzzle_first_move', 'puzzle_hint', 'puzzle_lost']) {
    r = await post(env, { event_type: ev, puzzle_date: today });
    ok(r.status === 204, t(ev + ' still accepted'));
  }
  for (const d of ['2025-12-31', '2099-01-01', 'today', '', null, 20261207]) {
    r = await post(env, { event_type: 'puzzle_start', puzzle_date: d });
    ok(r.status === 400, t('puzzle date ' + JSON.stringify(d) + ' refused'));
  }

  // -- Rate limit: 120 a minute for one address, then 429; another address is not held back
  let n204 = 0, n429 = 0;
  const flood = kind === 'fake' ? '192.0.2.50' : '192.0.2.60';   // the limiter's memory outlives a suite
  for (let i = 0; i < 130; i++) { r = await post(env, { event_type: 'play_start', game: 'time-zones' }, { ip: flood }); if (r.status === 204) n204++; else if (r.status === 429) n429++; }
  ok(n204 === 120 && n429 === 10, t('rate limit: 120 accepted, 10 refused of 130 (' + n204 + ', ' + n429 + ')'));
  r = await post(env, { event_type: 'play_start', game: 'time-zones' }, { ip: kind === 'fake' ? '192.0.2.51' : '192.0.2.61' });
  ok(r.status === 204, t('another address still passes'));

  // -- Older tables are repaired by the first event that needs it
  db = make({ cols: BASE_COLS });                               // before 29 October: no src, no streak
  r = await post({ STATS_DB: db }, { event_type: 'puzzle_start', puzzle_date: today, src: 'direct' });
  ok(r.status === 204 && [...BASE_COLS, ...NEW_COLS].every(c => db.columns().includes(c)) && last(db).src === 'direct', t('a table with none of the added columns gets all six on a puzzle event'));
  r = await post({ STATS_DB: db }, { event_type: 'play_complete', game: 'swing-states', score: 7, total: 7 });
  ok(r.status === 204 && last(db).score === 7 && db.all().length === 2 && db.all()[0].event_type === 'puzzle_start', t('then a game event, the first row kept'));

  db = make({ cols: BASE_COLS, check: true });                  // the first schema: CHECK on three event names
  r = await post({ STATS_DB: db }, { event_type: 'puzzle_start', puzzle_date: today });
  ok(r.status === 204, t('table with the CHECK: an event the CHECK allows passes'));
  const idBefore = db.all()[0].id;
  r = await post({ STATS_DB: db }, { event_type: 'play_start', game: 'border-states', lang: 'es' });
  const rows = db.all();
  ok(r.status === 204 && rows.length === 2 && rows[0].id === idBefore && rows[0].event_type === 'puzzle_start' && rows[1].event_type === 'play_start' && rows[1].game === 'border-states', t('a game event on the table with the CHECK: table rebuilt, rows and ids kept ' + JSON.stringify(rows.map(x => [x.id, x.event_type]))));
  r = await post({ STATS_DB: db }, { event_type: 'puzzle_hint', puzzle_date: today });
  ok(r.status === 204 && db.all().length === 3, t('and the CHECK is gone for good'));

  // -- A database that fails for another reason: a generic 500, nothing leaked
  const broken = { prepare: () => ({ bind: () => ({ run: async () => { throw new Error('D1_ERROR: disk I/O error at /secret/path'); } }) }) };
  r = await post({ STATS_DB: broken }, { event_type: 'play_start', game: 'time-zones' });
  ok(r.status === 500 && (await r.text()) === 'Internal error', t('database failure: generic 500'));
}

await suite(fakeDb);
const fakeChecks = checks;

// ---- /api/stats: the mini-games block, on a real SQLite ---------------------
let sqliteChecks = 0;
if (DatabaseSync) {
  await suite(sqliteDb);
  const db = sqliteDb({ cols: [...BASE_COLS, 'src', 'streak'] });
  const env = { STATS_DB: db, STATS_ADMIN_KEY: 'k-test' };
  const stats = async (key = 'k-test') => statsGet({ request: new Request('https://statedoku.com/api/stats', { headers: { 'x-admin-key': key, 'cf-connecting-ip': '10.9.0.' + (++ipN % 250) } }), env });
  let r = await stats('wrong');
  ok(r.status === 403, 'stats: wrong key refused');
  // Between the deploy and the first event the table has no game column:
  // play is null and the rest answers. The first event of any kind adds it.
  r = await stats(); let j = await r.json();
  ok(r.status === 200 && j.play === null && Array.isArray(j.daily) && Array.isArray(j.totals), 'stats on the table of before the deploy: play is null, the rest answers');
  await post(env, { event_type: 'puzzle_start', puzzle_date: today, lang: 'en', src: 'direct' });
  r = await stats(); j = await r.json();
  ok(r.status === 200 && j.play && j.play.games.length === 0 && j.daily.length === 1 && j.daily[0].starts === 1, 'stats before any game event: an empty play block, the daily table answers');
  const DAY = 86400000;
  // age in days, event, game, extra
  const seed = [
    [1, 'play_start', 'place-the-state', { lang: 'en', src: 'search' }], [1, 'play_start', 'place-the-state', { lang: 'en' }], [2, 'play_start', 'place-the-state', { lang: 'fr' }],
    [1, 'play_complete', 'place-the-state', { lang: 'en', score: 8, total: 10 }], [2, 'play_complete', 'place-the-state', { lang: 'fr', score: 5, total: 10 }],
    [1, 'play_retry', 'place-the-state', { lang: 'en', total: 2 }],
    [9, 'play_start', 'place-the-state', { lang: 'en' }], [10, 'play_complete', 'place-the-state', { lang: 'en', score: 2, total: 10 }],
    [3, 'play_start', 'time-zones', { lang: 'es' }], [12, 'play_start', 'time-zones', { lang: 'es' }], [12, 'play_retry', 'time-zones', { lang: 'es', total: 3 }],
    [20, 'play_start', 'state-flags', { lang: 'en' }],                       // older than 14 days: out of both windows
    [1, 'puzzle_solve', null, { puzzle_date: today, lang: 'fr', time_seconds: 60, mistakes: 1 }]
  ];
  for (const [age, ev, game, extra] of seed) {
    r = await post(env, { event_type: ev, game: game || undefined, ...extra }, { headers: { 'cf-ipcountry': game ? 'CA' : 'FR' } });
    ok(r.status === 204, 'stats seed ' + ev + ' ' + game);
    db.sq.prepare('UPDATE events SET timestamp = ? WHERE id = (SELECT MAX(id) FROM events)').run(Date.now() - age * DAY - 3600000);
  }
  r = await stats(); j = await r.json();
  ok(r.status === 200 && j.play && Array.isArray(j.play.games), 'stats answers with a play block');
  const g = Object.fromEntries(j.play.games.map(x => [x.game, x]));
  ok(JSON.stringify(g['place-the-state']) === JSON.stringify({ game: 'place-the-state', starts_7d: 3, finishes_7d: 2, retries_7d: 1, starts_prev_7d: 1, finishes_prev_7d: 1, retries_prev_7d: 0, avg_score_pct_7d: 65, avg_score_pct_prev_7d: 20 }), 'stats place-the-state ' + JSON.stringify(g['place-the-state']));
  ok(g['time-zones'].starts_7d === 1 && g['time-zones'].starts_prev_7d === 1 && g['time-zones'].retries_prev_7d === 1 && g['time-zones'].finishes_7d === 0 && g['time-zones'].avg_score_pct_7d === null, 'stats time-zones ' + JSON.stringify(g['time-zones']));
  ok(!g['state-flags'], 'stats: an event older than 14 days is in neither window');
  ok(j.play.games[0].game === 'place-the-state', 'stats: games sorted by starts of the last 7 days');
  const bl = Object.fromEntries(j.play.by_lang.map(x => [x.lang + ' ' + x.event_type, x]));
  ok(bl['en play_start'].last_7d === 2 && bl['en play_start'].prev_7d === 1 && bl['fr play_complete'].last_7d === 1 && bl['es play_retry'].prev_7d === 1, 'stats by language ' + JSON.stringify(j.play.by_lang));
  // The daily game's cuts do not move.
  ok(j.daily.length === 1 && j.daily[0].puzzle_date === today && j.daily[0].starts === 1 && j.daily[0].solves === 1, 'stats: the daily table counts puzzle events only ' + JSON.stringify(j.daily));
  ok(j.countries.length === 2 && !j.countries.some(c => c.country === 'CA'), 'stats: countries are the daily game\'s ' + JSON.stringify(j.countries));
  ok(j.langs.reduce((a, x) => a + x.n, 0) === 2, 'stats: languages are the daily game\'s ' + JSON.stringify(j.langs));
  ok(j.unique_puzzles_30d === 1, 'stats: distinct puzzles count puzzle rows only');
  ok(j.totals.find(x => x.event_type === 'play_start').n === 7 && j.totals.find(x => x.event_type === 'puzzle_solve').n === 1, 'stats: totals by event type include the games');
  ok(j.by_source.some(x => x.event_type === 'play_start' && x.src === 'search' && x.last_7d === 1), 'stats: by_source carries the game events');
  const text = JSON.stringify(j);
  ok(!/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/.test(text) && !/@/.test(text), 'stats: counts only, no address of any kind');
  sqliteChecks = checks - fakeChecks;
}

console.log('events API: ' + checks + ' checks passed (' + fakeChecks + ' on the fake D1' +
  (DatabaseSync ? ', ' + sqliteChecks + ' more on a real SQLite, /api/stats included)' : '; real SQLite pass and /api/stats SKIPPED: this Node has no node:sqlite, needs 22.5 or later)'));
