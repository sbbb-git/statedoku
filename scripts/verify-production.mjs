#!/usr/bin/env node
// Checks statedoku.com right after a deploy (Coincheur's practice): exits 1 when
// something a visitor or a crawler would hit is broken. Node 18+ only, no
// dependency. Prints how many things it checked, never "all clear" on nothing.
//
//   - every URL of the live sitemap answers 200, with no redirect;
//   - http:// and www. redirect with a 301 to https://statedoku.com/;
//   - every rule of _redirects answers a 301 to its target;
//   - an unknown path answers a real 404;
//   - the security headers are on the homepage;
//   - the homepage serves the asset versions of this commit, and they load;
//   - /api/events, /manifest.json, /data/states.json and the IndexNow key answer.
//
// Usage: node scripts/verify-production.mjs [https://statedoku.com]

import { readFileSync } from 'node:fs';

const BASE = (process.argv[2] || 'https://statedoku.com').replace(/\/$/, '');
const UA = 'statedoku-deploy-check (+https://statedoku.com)';
let failures = 0;
const fail = m => { failures++; if (failures <= 30) console.log('FAIL', m); };

async function get(url, opts = {}) {
  for (let i = 0; i < 3; i++) {
    try {
      return await fetch(url, { redirect: 'manual', headers: { 'user-agent': UA }, signal: AbortSignal.timeout(20000), ...opts });
    } catch (e) {
      if (i === 2) throw e;
      await new Promise(r => setTimeout(r, 1500 * (i + 1)));
    }
  }
}

// 1. Sitemap
const sm = await get(BASE + '/sitemap.xml');
const xml = sm.status === 200 ? await sm.text() : '';
const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1].trim());
if (urls.length < 100) fail(`sitemap lists ${urls.length} URLs (status ${sm.status})`);
let ok = 0, i = 0, late = 0;
// A page uploaded seconds ago can answer 404 at one edge while Cloudflare spreads
// the deploy (23 December 2026, one new page of ten): ask again, 20 s apart, three
// times. A page that is really missing still fails.
async function getPage(u) {
  let r = await get(u, { method: 'GET' });
  for (let n = 0; n < 3 && r.status === 404; n++) {
    await r.arrayBuffer().catch(() => {});
    if (!n) late++;
    await new Promise(s => setTimeout(s, 20000));
    r = await get(u, { method: 'GET' });
  }
  return r;
}
async function worker() {
  while (i < urls.length) {
    const u = urls[i++];
    try {
      const r = await getPage(u);
      if (r.status === 200) ok++; else fail(`${u} answered ${r.status}`);
      await r.arrayBuffer().catch(() => {});
    } catch (e) { fail(`${u} did not answer (${e.name})`); }
  }
}
await Promise.all(Array.from({ length: 8 }, worker));
console.log(`sitemap: ${urls.length} URLs checked, ${ok} answered 200${late ? `, ${late} only after a wait` : ''}`);

// 2. Redirects
const host = new URL(BASE).host;
const redirects = [[`http://${host}/`, `${BASE}/`], [`https://www.${host}/`, `${BASE}/`], [`http://www.${host}/learn/`, `${BASE}/learn/`]];
for (const [from, to] of redirects) {
  // Permanent hops only (http to https, then www to the bare domain), at most 3.
  try {
    let url = from, hops = [];
    while (url !== to && hops.length < 3) {
      const r = await get(url);
      const loc = r.headers.get('location');
      if (r.status !== 301 && r.status !== 308) break;
      hops.push(r.status); url = new URL(loc, url).href;
    }
    if (url !== to || !hops.length) fail(`${from} ends at ${url} after ${hops.join(',') || 'no'} redirect(s), expected ${to}`);
  } catch (e) { fail(`${from} did not answer`); }
}
console.log(`redirects: ${redirects.length} checked`);

// 2b. Every rule of _redirects answers a 301 to its target. A rule Cloudflare
// skips is silent: on 17 November 2026, 822 of 924 answered 404 because the
// dynamic rules came first. Placeholders are filled with a sample value.
const SAMPLE = { game: 'state-flags', state: 'ohio' };
const rules = readFileSync(new URL('../_redirects', import.meta.url), 'utf8').split('\n')
  .filter(l => l.trim() && !l.startsWith('#')).map(l => l.trim().split(/\s+/))
  .filter(([from, , code]) => code === '301' && !from.includes('*'))
  .map(([from, to]) => [from, to].map(p => p.replace(/:(\w+)/g, (_, k) => SAMPLE[k] || 'x')));
let ruleOk = 0, ri = 0;
async function ruleWorker() {
  while (ri < rules.length) {
    const [from, to] = rules[ri++];
    try {
      const r = await get(BASE + from);
      const loc = r.headers.get('location') || '';
      if (r.status === 301 && new URL(loc, BASE).pathname === to) ruleOk++;
      else fail(`${from} answered ${r.status} ${loc}, expected 301 to ${to}`);
      await r.arrayBuffer().catch(() => {});
    } catch (e) { fail(`${from} did not answer`); }
  }
}
await Promise.all(Array.from({ length: 8 }, ruleWorker));
console.log(`_redirects: ${rules.length} rules checked, ${ruleOk} answered 301 to their target`);

// 3. Real 404
const missing = await get(`${BASE}/no-such-page-${Date.now()}/`);
if (missing.status !== 404) fail(`unknown path answered ${missing.status}, not 404`);

// 4. Headers and 5. versions on the homepage. A fresh deploy can take a few
// seconds to reach every edge: up to six tries, ten seconds apart.
const local = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const assets = [...new Set([...local.matchAll(/(?:src|href)="(\/[^"]+\?v=\d+)"/g)].map(m => m[1]))];
let home, html = '';
for (let t = 0; t < 6; t++) {
  home = await get(BASE + '/?deploy-check=' + Date.now());
  html = home.status === 200 ? await home.text() : '';
  if (assets.every(a => html.includes(a))) break;
  await new Promise(r => setTimeout(r, 10000));
}
if (home.status !== 200) fail(`homepage answered ${home.status}`);
const headers = ['strict-transport-security', 'content-security-policy', 'x-content-type-options', 'referrer-policy'];
for (const h of headers) if (!home.headers.get(h)) fail(`homepage misses the ${h} header`);
console.log(`headers: ${headers.length} checked on the homepage`);

let assetOk = 0;
for (const a of assets) {
  if (!html.includes(a)) fail(`homepage does not reference ${a} yet (deploy not live?)`);
  const r = await get(BASE + a);
  if (r.status === 200) assetOk++; else fail(`${a} answered ${r.status}`);
  await r.arrayBuffer().catch(() => {});
}
console.log(`assets: ${assets.length} versioned files of this commit checked, ${assetOk} load`);

// 6. Endpoints and data
const ev = await get(BASE + '/api/events');
if (ev.status !== 200) fail(`/api/events health answered ${ev.status}`);
const man = await get(BASE + '/manifest.json');
try { const m = await man.json(); if (!Array.isArray(m.icons) || !m.icons.length) fail('manifest has no icons'); }
catch (e) { fail(`/manifest.json is not JSON (status ${man.status})`); }
const st = await get(BASE + '/data/states.json');
try { const s = await st.json(); if (!Array.isArray(s) || s.length !== 50) fail(`states.json holds ${s && s.length} states`); }
catch (e) { fail(`/data/states.json is not JSON (status ${st.status})`); }
const key = await get(BASE + '/a7844e0c0770e4f1a297158b783450d7.txt');
if (key.status !== 200) fail(`IndexNow key file answered ${key.status}`);
// Players' ratings: the health check, and a refused body (no row written).
const fb = await get(BASE + '/api/feedback');
if (fb.status !== 200) fail(`/api/feedback health answered ${fb.status}`);
const fbBad = await get(BASE + '/api/feedback', { method: 'POST', headers: { 'user-agent': UA, 'content-type': 'application/json' }, body: '{"rating":9}' });
if (fbBad.status !== 400) fail(`/api/feedback accepted an invalid rating (status ${fbBad.status})`);
// /api/apply (22 November 2026): the health answer says whether the careers form
// can send; a POST for a role that does not exist is refused either way, and no
// real application is ever sent from here.
const ap = await get(BASE + '/api/apply');
let apReady = null;
if (ap.status !== 200) fail(`/api/apply health answered ${ap.status}`);
else { try { apReady = JSON.parse(await ap.text()).ready; } catch { fail('/api/apply health is not JSON'); } }
const apBad = await get(BASE + '/api/apply', { method: 'POST', headers: { 'user-agent': UA, 'content-type': 'application/json' }, body: '{"role":"nope"}' });
if (![400, 503].includes(apBad.status)) fail(`/api/apply answered ${apBad.status} to an unknown role`);
// /api/picks (7 December 2026): the health answer, and a date before the first
// counted grid refused; no pick is ever written from here.
const pk = await get(BASE + '/api/picks');
if (pk.status !== 200 || (await pk.text()).trim() !== 'ok') fail(`/api/picks health answered ${pk.status}`);
const pkBad = await get(BASE + '/api/picks?date=2020-01-01');
if (pkBad.status !== 400) fail(`/api/picks answered ${pkBad.status} to a date before the first counted grid`);
// /api/contest (30 December 2026): the rules answer and say nothing of the
// players, an unknown player is refused; nothing is written. The GET also runs the purge once its day comes.
const ct = await get(BASE + '/api/contest?board=1');
const ctj = await ct.json().catch(() => ({}));
if (ct.status !== 200 || !ctj.rules || ctj.rows || ctj.players !== undefined) fail(`/api/contest answered ${ct.status}, or shows the ranking`);
const ctBad = await get(BASE + '/api/contest', { method: 'POST', headers: { 'user-agent': UA, 'content-type': 'application/json' }, body: '{"action":"me","token":"nope"}' });
if (ctBad.status !== 404) fail(`/api/contest answered ${ctBad.status} to an unknown player`);
// HEAD on the sitemap and the public API answers like GET (7 December 2026: it was a 404).
for (const u of ['/sitemap.xml', '/api/states']) {
  const hd = await get(BASE + u, { method: 'HEAD', headers: { 'user-agent': UA } });
  if (hd.status !== 200) fail(`HEAD ${u} answered ${hd.status}`);
}
// The mini-games' count (7 December 2026): a game that does not exist is refused
// by name and a body that is not JSON is refused unread; no row is written.
{
  const evGame = await get(BASE + '/api/events', { method: 'POST', headers: { 'user-agent': UA, 'content-type': 'application/json' }, body: '{"event_type":"play_start","game":"verify-production"}' });
  if (evGame.status !== 400 || (await evGame.text()).trim() !== 'Invalid game') fail(`/api/events answered ${evGame.status} to a game that does not exist`);
  const evText = await get(BASE + '/api/events', { method: 'POST', headers: { 'user-agent': UA, 'content-type': 'text/plain' }, body: '{"event_type":"play_start","game":"time-zones"}' });
  if (evText.status !== 415) fail(`/api/events accepted a text/plain body (status ${evText.status})`);
}
// Site search (7 December 2026): the three indexes the search box fetches.
for (const l of ['en', 'fr', 'es']) {
  const si = await get(BASE + `/data/search-${l}.json`);
  if (si.status !== 200) fail(`/data/search-${l}.json answered ${si.status}`);
  else { try { const j = await si.json(); if (!j || !(Array.isArray(j) ? j.length : (j.pages || j.items || Object.keys(j)).length)) fail(`/data/search-${l}.json is empty`); } catch { fail(`/data/search-${l}.json is not JSON`); } }
}
console.log(`endpoints: 19 checked (/api/contest twice, /api/events, manifest, states.json, IndexNow key, /api/feedback twice, /api/apply twice, /api/picks twice, three search indexes, HEAD on the sitemap and /api/states, /api/events twice for the games); careers form ${apReady ? 'ready' : 'not ready (no RESEND_API_KEY on the Pages project, or no opening): the pages show the email address'}`);

if (failures) { console.log(`${failures} failure(s)`); process.exit(1); }
console.log('production check passed');
