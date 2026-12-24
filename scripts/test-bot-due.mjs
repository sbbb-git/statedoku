// The bot's posts leave at the same instant every day, whatever the cron's jitter.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const src = readFileSync(new URL('../bot/src/worker.js', import.meta.url), 'utf8');
const { bufferDueAt } = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
let n = 0;
for (const [h, want] of [['13:00', '13:15:00.000Z'], ['23:00', '23:15:00.000Z']]) for (let ms = 0; ms < 11 * 60e3; ms += 137) {
  assert.equal(bufferDueAt(Date.parse(`2026-12-24T${h}:00Z`) + ms), `2026-12-24T${want}`); n++; }
console.log(`bot due time: ${n} checks passed`);
