#!/usr/bin/env node
// Puts the duo series (duo.json: one world per video, no shared look) into
// data/videos.json at the fixed day of each entry. `by` names its author, for
// the comparison of views (owner, 28 December 2026). `drop` lists dated videos
// the series replaces. Idempotent. Re-run after any script that rebuilds or
// reorders the list. These files respect the safe zone themselves, so the same
// MP4 serves X, TikTok and YouTube.
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..', '..'), P = path.join(ROOT, 'data/videos.json');
const { drop, keep, videos } = JSON.parse(fs.readFileSync(path.join(__dirname, 'duo.json'), 'utf8')), bank = JSON.parse(fs.readFileSync(P, 'utf8'));
const day = d => Math.round((Date.parse(d) - Date.parse(bank.shorts_epoch)) / 86400000);
bank.videos = bank.videos.filter(v => !drop.includes(v.slug) && !videos.some(r => r.slug === v.slug));
// keep: dated videos of another series that must stay on their day.
const kept = keep.map(k => ({ ...k, entry: bank.videos.find(v => v.slug === k.slug) }));
bank.videos = bank.videos.filter(v => !keep.some(k => k.slug === v.slug));
for (const v of [...videos, ...kept].sort((a, b) => a.date < b.date ? -1 : 1)) {
  if (v.entry) { bank.videos.splice(day(v.date), 0, v.entry); continue; }
  if (!fs.existsSync(path.join(ROOT, 'media/videos', v.slug + '.mp4'))) throw new Error('missing ' + v.slug);
  const url = `https://statedoku.com/media/videos/${v.slug}.mp4`, tags = v.tags.map(t => '#' + t).join(' ');
  // plain: news and other serious subjects carry no call to play.
  const cta = v.plain ? '' : v.page ? `\n\nFree, no email: statedoku.com${v.page.replace(/\/$/, '')}` : '\n\nA new US map puzzle every day, free: link in bio.';
  bank.videos.splice(day(v.date), 0, { n: v.n, format: 'duo', by: v.by, slug: v.slug,
    text: `${v.text} ${tags}${v.plain ? '' : ` https://statedoku.com${v.page || '/'}?utm_source=x&utm_medium=video&utm_campaign=${v.slug.slice(4)}`}`, url,
    tiktok: `${v.text}${cta}\n\n${tags} ${v.plain ? "#usa" : "#usa #50states"}`, vertical_url: url,
    youtube: { title: v.title, description: `${v.text}\n\n${v.plain ? 'Statedoku: US geography, one map a day.' : v.page ? `Free, no email: statedoku.com${v.page.replace(/\/$/, '')}` : 'A new US map puzzle every day, free, no sign-up: statedoku.com (link on the channel page).'}\n\n#shorts ${tags}` } });
}
bank.note_duo = 'z01 onwards: the duo series from 28 December 2026 (scripts/video/duo.json, add-duo.cjs); `by` is the author.';
for (const k of ['n', 'slug', 'text', 'tiktok']) if (new Set(bank.videos.map(v => v[k])).size !== bank.videos.length) throw new Error('duplicate ' + k);
for (const v of [...videos, ...keep]) if (bank.videos[day(v.date)].slug !== v.slug) throw new Error(v.slug + ' is not on its day');
fs.writeFileSync(P, JSON.stringify(bank, null, 1) + '\n');
const a = day('2026-12-27'); bank.videos.slice(a, a + 12).forEach((v, i) => console.log(new Date(Date.parse(bank.shorts_epoch) + (a + i) * 86400000).toISOString().slice(0, 10), v.slug));
console.log(bank.videos.length, 'videos');
