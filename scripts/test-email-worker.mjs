// The reminder worker with a fake clock, database and Resend: which email goes
// out on which day, to whom, with a working unsubscribe link.
import { mkdtempSync, cpSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const dir = mkdtempSync(join(tmpdir(), 'email-'));
cpSync(new URL('../email-worker/src', import.meta.url), dir, { recursive: true });
writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
const worker = (await import(pathToFileURL(join(dir, 'worker.js')))).default;
const RealDate = Date;
const at = iso => { globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [iso])); } }; };
let checks = 0; const ok = (v, m) => { assert.ok(v, m); checks++; };
async function run(iso) {
  at(iso);
  const subs = ['en', 'fr', 'es'].map(lang => ({ email: `${lang}@example.com`, lang, token: `tok-${lang}`, hour: 16, last: null }));
  const mails = [];
  globalThis.fetch = async (u, o) => { mails.push(JSON.parse(o.body)); return { ok: true }; };
  const env = { RESEND_API_KEY: 'x', STATS_DB: { prepare: sql => ({ bind: (a, b) => ({
    all: async () => ({ results: subs.filter(s => s.hour === a && s.last !== b) }),
    run: async () => { ok(sql.startsWith('UPDATE'), sql); subs.find(s => s.email === b).last = a; } }) }) } };
  await worker.scheduled({}, env); await worker.scheduled({}, env);
  return mails;
}
const xmas = { en: 'Merry Christmas', fr: 'joyeux Noël', es: 'feliz Navidad' };
const newYear = { en: 'Happy New Year', fr: 'bonne année', es: 'feliz Año Nuevo' };
for (const [iso, isXmas, isNewYear] of [['2026-12-24T16:05:00Z', 0], ['2026-12-25T16:05:00Z', 1], ['2026-12-26T16:05:00Z', 0], ['2027-12-25T16:05:00Z', 0],
  ['2027-01-01T16:05:00Z', 0], ['2027-01-02T16:05:00Z', 0, 1], ['2027-01-03T16:05:00Z', 0], ['2028-01-02T16:05:00Z', 0]]) {
  const mails = await run(iso);
  ok(mails.length === 3, `${iso}: one email each, never two`);
  for (const m of mails) {
    const lang = m.to[0].slice(0, 2);
    ok(m.subject.includes(xmas[lang]) === !!isXmas, `${iso} ${lang}: ${m.subject}`);
    ok(m.html.includes('merry-christmas-2026.jpg') === !!isXmas, 'image');
    ok(m.subject.includes(newYear[lang]) === !!isNewYear, `${iso} ${lang}: ${m.subject}`);
    ok(m.html.includes('2027</td>') === !!isNewYear, 'new year heading');
    ok(isXmas || isNewYear || /grid|grille|cuadrícula/.test(m.subject), 'the plain reminder on an ordinary day');
    ok(m.html.includes(`/api/unsubscribe?token=tok-${lang}`), 'unsubscribe link');
    ok(m.headers['List-Unsubscribe'].includes(`tok-${lang}`), 'unsubscribe header');
    ok(!/undefined|[\u2012-\u2014]/.test(m.html + m.subject), 'clean text');
    if ((isXmas || isNewYear) && process.argv[2]) writeFileSync(join(process.argv[2], `mail-${isXmas ? 'christmas' : 'newyear'}-${lang}.html`), '<meta charset=utf-8>' + m.html);
  }
  ok((await run(iso.replace('T16', 'T15'))).length === 0, 'nobody outside their hour');
}
globalThis.Date = RealDate;
console.log(`email worker: ${checks} checks passed`);
