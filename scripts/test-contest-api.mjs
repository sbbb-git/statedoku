#!/usr/bin/env node
// Unit test of functions/api/contest.js on a real SQLite (node:sqlite), no network:
//   node scripts/test-contest-api.mjs
import { mkdtempSync, cpSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { handle, readPost, RULES, ENDS, PURGE } from '../functions/api/contest.js';
import { onRequestGet as adminGet, onRequestPost as adminPost } from '../functions/api/admin/contest.js';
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
  let m = (await call({ action: 'me', token: a.token })).j; ok(m.points === 110 + 300 * f, 'two grids are not enough');
  await play(g.token, 2);
  m = (await call({ action: 'me', token: a.token })).j; ok(m.points === 110 + 300 * (f + 1), 'a friend counts at three grids, with no limit of friends');
  ok((await call({ action: 'join', invite: g.code })).j.error === 'invite', 'a friend cannot invite');
}
ok((await call({ action: 'join', invite: "' OR 1=1" })).j.error === 'invite', 'bad invite');
await play(b.token, 0);
// The ranking is the owner's: nothing public tells a rank, a nickname or a number of players.
r = await call(null, { q: '?board=1' }); ok(Object.keys(r.j).sort().join() === 'ends,open,rules', 'no public ranking');
r = await call({ action: 'me', token: a.token }); ok(!('rank' in r.j) && !('players' in r.j) && !JSON.stringify(r.j).includes('Bo'), 'a candidate sees only their own score');
// Posts: one per network, never the same link twice, the owner can refuse one.
const post = (token, url) => call({ action: 'post', token, url });
for (const bad of ['', 'https://facebook.com/x/posts/123456789', 'https://x.com/home', 'https://evil.test/x.com/a/status/12345678', 'https://x.com.evil.test/a/status/12345678', 'javascript:alert(1)', 'https://instagram.com/stories/me/12345678'])
  ok((await post(a.token, bad)).j.error === 'link', 'refused link ' + bad);
r = await post(a.token, 'https://twitter.com/Ada/status/1234567890?s=20'); ok(r.j.gained === 100 && r.j.points === 1410 && r.j.posts[0].url === 'https://x.com/ada/status/1234567890', 'a post is 100');
ok((await post(b.token, 'x.com/ada/status/1234567890/')).j.error === 'seen', 'the same post counts once for everybody');
ok((await post(a.token, 'https://x.com/ada/status/999999999')).j.error === 'network', 'one post per network');
for (const u of ['https://www.linkedin.com/posts/ada-l_statedoku-activity-7280000000000000000-AbCd?utm_source=share', 'https://www.tiktok.com/@ada.l/video/7450000000000000000?lang=en', 'https://www.instagram.com/reel/DXabc_12-3/']) ok((await post(a.token, u)).j.gained === 100, 'counted ' + u);
ok(readPost('https://www.linkedin.com/feed/update/urn%3Ali%3Aactivity%3A7280000000000000000/').network === 'linkedin', 'encoded LinkedIn link');
const adm = async (m, body, key = 'k'.repeat(20)) => m({ env: { ...env, ADMIN_API_KEY: 'k'.repeat(20) }, request: new Request('https://statedoku.com/api/admin/contest', { method: body ? 'POST' : 'GET', headers: { 'x-admin-key': key, 'cf-connecting-ip': '10.9.9.' + (++ip) }, body: body ? JSON.stringify(body) : undefined }) });
ok((await adm(adminGet, null, 'wrong')).status === 403, 'admin key needed');
{ const d = (await (await adm(adminGet)).json()).rows;
  ok(d.length === 2 && d[0].name === 'Ada L' && d[0].rank === 1 && d[0].links.length === 4 && d[1].points === 25, 'the owner sees the ranking and the posts, friends not listed');
  ok(!JSON.stringify(d).includes(a.code), 'no code in it'); }
// The email to the candidates: queued by the owner, sent once each by email-worker/.
ok((await adm(adminPost, { mail: [{ name: 'Ann', email: 'ann@example.com' }] }, 'wrong')).status === 403, 'only the owner queues emails');
ok((await adm(adminPost, { mail: [{ name: '<b>', email: 'ann@example.com' }] })).status === 400 && (await adm(adminPost, { mail: [{ name: 'Ann', email: 'ann@x' }] })).status === 400, 'a bad line refuses the list');
for (let i = 0; i < 2; i++) r = await (await adm(adminPost, { mail: [{ name: 'Ann', email: 'Ann@example.com' }, { name: 'Bob', email: 'bob@example.com' }] })).json();
ok(r.mail.queued === 2 && r.mail.sent === 0 && !JSON.stringify(r).includes('@example'), 'two queued, never twice, no address shown');
{ const dir = mkdtempSync(join(tmpdir(), 'cm-')); writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
  cpSync(new URL('../email-worker/src/contest-mail.js', import.meta.url), join(dir, 'm.js'));
  const { sendContestMail, MAIL_ENDS } = await import(pathToFileURL(join(dir, 'm.js'))), out = [], real = globalThis.fetch; let down = true;
  globalThis.fetch = async (u, o) => { const m = JSON.parse(o.body); if (down && m.to[0].startsWith('bob')) return { ok: false, status: 500 }; out.push(m); return { ok: true }; };
  const err = console.error; console.error = () => {};
  ok((await sendContestMail(env, MAIL_ENDS + 1)).sent === 0, 'nothing after the end'); await sendContestMail(env, 1000); down = false; await sendContestMail(env, 2000); await sendContestMail(env, 3000);
  globalThis.fetch = real; console.error = err;
  ok(out.map(m => m.to[0]).join() === 'ann@example.com,bob@example.com', 'one email each, a failure is tried again');
  ok(out.every(m => /contact@statedoku\.com/.test(m.from) && /for=candidates/.test(m.html) && /for=candidates/.test(m.text) && !/undefined|[\u2012-\u2014]/.test(m.html + m.text + m.subject)) && out[0].html.includes('Hi Ann,'), 'clean email');
  ok(sq.prepare('SELECT COUNT(*) n FROM contest_mail WHERE email IS NOT NULL').get().n === 0, 'the addresses are forgotten once sent');
  if (process.argv[2]) writeFileSync(process.argv[2], '<meta charset=utf-8><body style="margin:0">' + out[0].html); }
await adm(adminPost, { url: 'https://x.com/ada/status/1234567890', ok: false });
ok((await call({ action: 'me', token: a.token })).j.points === 1610, 'a refused post loses its points');
ok((await post(a.token, 'https://x.com/ada/status/1234567890')).j.error === 'seen', 'a refused link stays refused');
ok((await post(a.token, 'https://x.com/ada/status/777777777')).j.points === 1710, 'another post may replace it');
const fr = (await call({ action: 'join', invite: a.code })).j; ok((await post(fr.token, 'https://x.com/fr/status/55555555')).s === 403, 'a friend has no post');

now = Date.parse('2026-12-31T05:30:00Z');
r = await play(a.token, 5); ok(r.j.counted === 'yes' && r.j.today === 1, 'a new day starts at midnight in New York');
now = ENDS - 70000; r = await play(a.token, 6); ok(r.j.counted === 'yes', 'last minute counts');
now = ENDS + 1000;
ok((await call({ action: 'grid', token: a.token, date: day(7), won: false })).j.error === 'closed', 'closed after the deadline');
ok((await call({ action: 'join', name: 'Late' })).j.error === 'closed', 'no late entry');
ok((await call({ action: 'me', token: a.token })).j.points === 1760, 'the score stays readable');
ok((await post(a.token, 'https://x.com/ada/status/888888888')).j.error === 'closed', 'no late post');
ok((await call({ action: 'leave', token: b.token })).j.left && (await (await adm(adminGet)).json()).rows.length === 1, 'leaving deletes');
now = PURGE + 1000; await call();
ok(sq.prepare('SELECT COUNT(*) n FROM contest_players').get().n === 0 && sq.prepare('SELECT COUNT(*) n FROM contest_grids').get().n === 0 && sq.prepare('SELECT COUNT(*) n FROM contest_posts').get().n === 0, 'purged');
console.log(`contest API: ${checks} checks passed (${RULES.dayCap} grids a day)`);
