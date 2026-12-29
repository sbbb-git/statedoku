#!/usr/bin/env node
// Unit test of functions/api/contest.js on a real SQLite (node:sqlite), no network:
//   node scripts/test-contest-api.mjs
import { handle, RULES, ENDS, PURGE } from '../functions/api/contest.js';
import { FROM, CELLS } from '../functions/_shared/picks-cells.js';
let DatabaseSync;
try { ({ DatabaseSync } = await import('node:sqlite')); }
catch { console.log('::warning::contest API not tested: this Node has no node:sqlite'); process.exit(0); }

let checks = 0;
const ok = (c, what) => { checks++; if (!c) { console.error('FAIL: ' + what); process.exit(1); } };
const sq = new DatabaseSync(':memory:');
const DB = {
  prepare(sql) {
    let args = [];
    const st = { bind: (...a) => { args = a; return st; },
      first: async () => sq.prepare(sql).get(...args) ?? null,
      all: async () => ({ results: sq.prepare(sql).all(...args) }),
      run: async () => ({ meta: { changes: Number(sq.prepare(sql).run(...args).changes) } }) };
    return st;
  },
  batch: async l => Promise.all(l.map(s => s.all())),
};
const env = { STATS_DB: DB };
let now = Date.parse('2026-12-30T17:00:00Z'), ip = 0;
const call = async (body, o = {}) => {
  const r = await handle(new Request('https://statedoku.com/api/contest' + (o.q || ''), { method: body ? 'POST' : 'GET',
    headers: { 'cf-connecting-ip': o.ip || '10.0.0.' + (++ip), 'content-type': 'application/json', ...(o.h || {}) },
    body: body ? JSON.stringify(body) : undefined }), o.env || env, now);
  return { s: r.status, j: await r.json() };
};
const day = i => new Date(Date.parse(FROM + 'T00:00:00Z') + i * 86400000).toISOString().slice(0, 10);
const solve = i => { const c = CELLS[i].split(',').map(x => x.match(/../g)), out = []; const bt = k => k === 9 || c[k].some(id => { if (out.includes(id)) return false; out[k] = id; if (bt(k + 1)) return true; out.length = k; return false; }); bt(0); return out; };
const play = async (token, i, won = true) => { now += 60000; return call({ action: 'grid', token, date: day(i), won, picks: won ? solve(i) : [] }); };

ok((await call()).j.open === true, 'open');
ok((await call({ action: 'join', name: '<b>x</b>' })).j.error === 'name', 'markup refused');
ok((await call({ action: 'join', name: 'a' })).j.error === 'name', 'one letter refused');
const a = (await call({ action: 'join', name: 'Ada L' })).j; ok(/^[0-9a-f]{32}$/.test(a.token), 'joined');
ok((await call({ action: 'join', name: 'ada l' })).s === 409, 'same nickname refused');
ok((await call({ action: 'join', name: 'Bo' }, { h: { origin: 'https://evil.test' } })).s === 403, 'other site refused');
ok((await call({ action: 'join', name: 'Bo' }, { h: { 'content-type': 'text/plain' } })).s === 415, 'not JSON refused');
ok((await call({ action: 'join', name: 'Bo' }, { env: {} })).s === 503, 'no database');
const b = (await call({ action: 'join', name: 'Bo' })).j;
ok((await call({ action: 'me', token: 'f'.repeat(32) })).s === 404, 'unknown token');

let r = await play(a.token, 0); ok(r.j.counted === 'yes' && r.j.gained === 25 && r.j.points === 25, 'a win is 25');
r = await play(a.token, 0); ok(r.j.counted === 'already' && r.j.points === 25, 'a grid counts once');
now += 60000;
ok((await call({ action: 'grid', token: a.token, date: day(1), won: true, picks: solve(0) })).j.error === 'picks', 'a false win is refused');
const dup = solve(1); dup[1] = dup[0];
ok((await call({ action: 'grid', token: a.token, date: day(1), won: true, picks: dup })).j.error === 'picks', 'a repeated state is refused');
ok((await call({ action: 'grid', token: a.token, date: '2026-10-01', won: false })).j.error === 'date', 'an old grid is refused');
ok((await call({ action: 'grid', token: a.token, date: '2027-01-05', won: false })).j.error === 'date', 'a future grid is refused');
r = await play(a.token, 1, false); ok(r.j.gained === 10 && r.j.points === 35, 'a loss is 10');
r = await call({ action: 'grid', token: a.token, date: day(2), won: true, picks: solve(2) }); ok(r.j.counted === 'fast', 'too fast');
for (const i of [2, 3, 4]) await play(a.token, i);
r = await play(a.token, 5); ok(r.j.counted === 'cap' && r.j.points === 110 && r.j.today === 5, 'five a day');

for (let f = 0; f < 4; f++) {
  const g = (await call({ action: 'join', invite: a.code })).j; ok(g.friend && !g.name, 'a friend joins');
  await play(g.token, 0); await play(g.token, 1, false);
  let m = (await call({ action: 'me', token: a.token })).j; ok(m.points === 110 + 50 * Math.min(f, 3), 'two grids are not enough');
  await play(g.token, 2);
  m = (await call({ action: 'me', token: a.token })).j; ok(m.points === 110 + 50 * Math.min(f + 1, 3), 'a friend counts at three grids, three friends at most');
  ok((await call({ action: 'join', invite: g.code })).j.error === 'invite', 'a friend cannot invite');
}
ok((await call({ action: 'join', invite: "' OR 1=1" })).j.error === 'invite', 'bad invite');
await play(b.token, 0);
r = await call(null, { q: '?board=1' });
ok(r.j.players === 2 && r.j.rows[0].name === 'Ada L' && r.j.rows[0].rank === 1 && r.j.rows[1].points === 25, 'ranking, friends not listed');
ok(!JSON.stringify(r.j).includes(a.code) && !JSON.stringify(r.j).includes(a.token), 'the ranking gives no code');
now = Date.parse('2026-12-31T05:30:00Z');
r = await play(a.token, 5); ok(r.j.counted === 'yes' && r.j.today === 1, 'a new day starts at midnight in New York');
now = ENDS - 70000; r = await play(a.token, 6); ok(r.j.counted === 'yes', 'last minute counts');
now = ENDS + 1000;
ok((await call({ action: 'grid', token: a.token, date: day(7), won: false })).j.error === 'closed', 'closed after the deadline');
ok((await call({ action: 'join', name: 'Late' })).j.error === 'closed', 'no late entry');
ok((await call({ action: 'me', token: a.token })).j.points === 310, 'the score stays readable');
ok((await call({ action: 'leave', token: b.token })).j.left && (await call(null, { q: '?board=1' })).j.players === 1, 'leaving deletes');
now = PURGE + 1000; await call(null, { q: '?board=1' });
ok(sq.prepare('SELECT COUNT(*) n FROM contest_players').get().n === 0 && sq.prepare('SELECT COUNT(*) n FROM contest_grids').get().n === 0, 'purged');
console.log(`contest API: ${checks} checks passed (${RULES.dayCap} grids a day, ${RULES.maxFriends} friends)`);
