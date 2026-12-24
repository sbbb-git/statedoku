#!/usr/bin/env node
// Puts the winter series (winter.json, from make-winter.cjs) into
// data/videos.json, one a day from 24 December 2026; the videos that were
// there move twenty days later. Idempotent. Re-run after build-bank.cjs,
// add-experiments.cjs or reorder-queue.py, which know nothing of it.
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..', '..'), P = path.join(ROOT, 'data/videos.json'), FROM = '2026-12-24';
const rows = JSON.parse(fs.readFileSync(path.join(__dirname, 'winter.json'), 'utf8')), bank = JSON.parse(fs.readFileSync(P, 'utf8'));
bank.videos = bank.videos.filter(v => !rows.some(r => r.slug === v.slug));
const at = Math.round((Date.parse(FROM) - Date.parse(bank.shorts_epoch)) / 86400000);
bank.videos.splice(at, 0, ...rows.map((v, i) => {
  for (const d of ['media/videos', 'media/videos/tiktok']) if (!fs.existsSync(path.join(ROOT, d, v.slug + '.mp4'))) throw new Error('missing ' + d + '/' + v.slug + '.mp4');
  return { n: 201 + i, format: v.format, slug: v.slug, text: v.post, url: `https://statedoku.com/media/videos/${v.slug}.mp4`, tiktok: v.tiktok, vertical_url: `https://statedoku.com/media/videos/tiktok/${v.slug}.mp4`, youtube: v.youtube };
}));
bank.note_winter = 'y01 to y20: the winter series, 24 December 2026 to 12 January 2027 (scripts/video/make-winter.cjs, add-winter.cjs).';
for (const k of ['n', 'slug', 'text', 'tiktok']) if (new Set(bank.videos.map(v => v[k])).size !== bank.videos.length) throw new Error('duplicate ' + k);
fs.writeFileSync(P, JSON.stringify(bank, null, 1) + '\n');
bank.videos.slice(at - 1, at + 22).forEach((v, i) => console.log(new Date(Date.parse(bank.shorts_epoch) + (at - 1 + i) * 86400000).toISOString().slice(0, 10), v.slug));
console.log(bank.videos.length, 'videos, the last on', new Date(Date.parse(bank.shorts_epoch) + (bank.videos.length - 1) * 86400000).toISOString().slice(0, 10));
