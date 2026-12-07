// Statedoku: GET /api/stats with header X-Admin-Key
// Returns aggregate analytics for the admin dashboard.
// Auth: header X-Admin-Key must equal env.STATS_ADMIN_KEY (constant-time).
// Bindings:
//   - STATS_DB (D1)
//   - STATS_ADMIN_KEY (env var)

import { keyMatches, adminKey } from '../_shared/auth.js';
import { rateLimit, getClientIp } from '../_shared/ratelimit.js';

export async function onRequestGet({ request, env }) {
  // Same per-IP limit as /api/admin/verify: the keys are the same.
  const rl = rateLimit('admin:' + getClientIp(request), 30, 60_000);
  if (!rl.ok) return new Response(null, { status: 429 });
  if (!keyMatches(adminKey(request), env.STATS_ADMIN_KEY)) {
    return new Response('Forbidden', { status: 403 });
  }
  if (!env.STATS_DB) return new Response('Service unavailable', { status: 503 });

  const since = Date.now() - 30 * 86400000;
  const all = {};

  // Total events
  const totals = await env.STATS_DB.prepare(
    `SELECT event_type, COUNT(*) as n FROM events GROUP BY event_type`
  ).all();
  all.totals = totals.results;

  // Daily breakdown (last 30 days)
  const daily = await env.STATS_DB.prepare(
    `SELECT puzzle_date,
            SUM(CASE WHEN event_type='puzzle_start' THEN 1 ELSE 0 END) AS starts,
            SUM(CASE WHEN event_type='puzzle_first_move' THEN 1 ELSE 0 END) AS first_moves,
            SUM(CASE WHEN event_type='puzzle_hint' THEN 1 ELSE 0 END) AS hints,
            SUM(CASE WHEN event_type='puzzle_solve' THEN 1 ELSE 0 END) AS solves,
            SUM(CASE WHEN event_type='puzzle_lost'  THEN 1 ELSE 0 END) AS losses,
            ROUND(AVG(CASE WHEN event_type='puzzle_solve' THEN time_seconds END)) AS avg_solve_sec
       FROM events
       WHERE timestamp > ? AND event_type LIKE 'puzzle_%'
       GROUP BY puzzle_date
       ORDER BY puzzle_date DESC
       LIMIT 30`
  ).bind(since).all();
  all.daily = daily.results;

  // Top countries. These cuts are the daily game's: from 7 December 2026 the
  // table also holds the mini-games' rows (play_*), kept out of them so that
  // countries, languages and the daily table do not jump that day. The games
  // have their own block below (play).
  const countries = await env.STATS_DB.prepare(
    `SELECT country, COUNT(*) AS n
       FROM events
       WHERE country IS NOT NULL AND timestamp > ? AND event_type LIKE 'puzzle_%'
       GROUP BY country
       ORDER BY n DESC
       LIMIT 25`
  ).bind(since).all();
  all.countries = countries.results;

  // Top languages
  const langs = await env.STATS_DB.prepare(
    `SELECT lang, COUNT(*) AS n
       FROM events
       WHERE timestamp > ? AND event_type LIKE 'puzzle_%'
       GROUP BY lang
       ORDER BY n DESC`
  ).bind(since).all();
  all.langs = langs.results;

  // Mistakes distribution on solves
  const mistakes = await env.STATS_DB.prepare(
    `SELECT mistakes, COUNT(*) AS n
       FROM events
       WHERE event_type='puzzle_solve' AND mistakes IS NOT NULL AND timestamp > ?
       GROUP BY mistakes
       ORDER BY mistakes`
  ).bind(since).all();
  all.mistakes_dist = mistakes.results;

  // Total unique puzzles played
  const uniq = await env.STATS_DB.prepare(
    `SELECT COUNT(DISTINCT puzzle_date) AS n FROM events WHERE timestamp > ? AND event_type LIKE 'puzzle_%'`
  ).bind(since).first();
  all.unique_puzzles_30d = uniq.n;

  // From 29 October 2026: plays by source of the visit, and the streak band at
  // the end of a grid, last 7 days against the 7 before. Null until the
  // columns exist (events.js adds them on the first event that carries them).
  const week = Date.now() - 7 * 86400000, prevWeek = Date.now() - 14 * 86400000;
  try {
    const bySrc = await env.STATS_DB.prepare(
      `SELECT COALESCE(src, 'unknown') AS src, event_type,
              SUM(CASE WHEN timestamp > ? THEN 1 ELSE 0 END) AS last_7d,
              SUM(CASE WHEN timestamp <= ? THEN 1 ELSE 0 END) AS prev_7d
         FROM events WHERE timestamp > ?
         GROUP BY src, event_type ORDER BY src, event_type`
    ).bind(week, week, prevWeek).all();
    all.by_source = bySrc.results;
    const byStreak = await env.STATS_DB.prepare(
      `SELECT COALESCE(streak, 'unknown') AS streak, event_type,
              SUM(CASE WHEN timestamp > ? THEN 1 ELSE 0 END) AS last_7d,
              SUM(CASE WHEN timestamp <= ? THEN 1 ELSE 0 END) AS prev_7d
         FROM events WHERE timestamp > ? AND event_type IN ('puzzle_solve', 'puzzle_lost')
         GROUP BY streak, event_type ORDER BY streak, event_type`
    ).bind(week, week, prevWeek).all();
    all.by_streak = byStreak.results;
  } catch (e) {
    all.by_source = null;
    all.by_streak = null;
  }

  // The 21 mini-games (from 7 December 2026, js/play-kit.js): starts, finishes
  // and retry rounds per game, last 7 days against the 7 before, with the
  // average share of right answers in finished games. Then the same counts by
  // language. by_source above carries the play_* events by source of the
  // visit. Null until the first game event has added the columns.
  try {
    const rows = await env.STATS_DB.prepare(
      `SELECT game, event_type,
              SUM(CASE WHEN timestamp > ? THEN 1 ELSE 0 END) AS last_7d,
              SUM(CASE WHEN timestamp <= ? THEN 1 ELSE 0 END) AS prev_7d,
              ROUND(AVG(CASE WHEN timestamp > ? AND total > 0 THEN 100.0 * score / total END)) AS pct_7d,
              ROUND(AVG(CASE WHEN timestamp <= ? AND total > 0 THEN 100.0 * score / total END)) AS pct_prev
         FROM events
         WHERE timestamp > ? AND game IS NOT NULL AND event_type IN ('play_start', 'play_complete', 'play_retry')
         GROUP BY game, event_type ORDER BY game, event_type`
    ).bind(week, week, week, week, prevWeek).all();
    const games = {};
    const KEY = { play_start: 'starts', play_complete: 'finishes', play_retry: 'retries' };
    for (const r of rows.results || []) {
      const g = games[r.game] || (games[r.game] = {
        game: r.game, starts_7d: 0, finishes_7d: 0, retries_7d: 0, starts_prev_7d: 0, finishes_prev_7d: 0, retries_prev_7d: 0,
        avg_score_pct_7d: null, avg_score_pct_prev_7d: null });
      const k = KEY[r.event_type];
      if (!k) continue;
      g[k + '_7d'] = r.last_7d || 0;
      g[k + '_prev_7d'] = r.prev_7d || 0;
      if (r.event_type === 'play_complete') { g.avg_score_pct_7d = r.pct_7d ?? null; g.avg_score_pct_prev_7d = r.pct_prev ?? null; }
    }
    const byLang = await env.STATS_DB.prepare(
      `SELECT lang, event_type,
              SUM(CASE WHEN timestamp > ? THEN 1 ELSE 0 END) AS last_7d,
              SUM(CASE WHEN timestamp <= ? THEN 1 ELSE 0 END) AS prev_7d
         FROM events
         WHERE timestamp > ? AND game IS NOT NULL AND event_type IN ('play_start', 'play_complete', 'play_retry')
         GROUP BY lang, event_type ORDER BY lang, event_type`
    ).bind(week, week, prevWeek).all();
    all.play = {
      games: Object.values(games).sort((a, b) => b.starts_7d - a.starts_7d || a.game.localeCompare(b.game)),
      by_lang: byLang.results || [],
    };
  } catch (e) {
    all.play = null;
  }

  // Players' ratings (from 18 November 2026, /api/feedback): counts and
  // averages only. The comments are visitors' free text and this payload is
  // committed to the public repo by the audience collector, so no text here;
  // the key holder reads them through /api/admin/feedback.
  try {
    const f = await env.STATS_DB.prepare(
      `SELECT COUNT(*) AS ratings, ROUND(AVG(rating), 2) AS average,
              SUM(CASE WHEN comment IS NOT NULL THEN 1 ELSE 0 END) AS comments,
              SUM(CASE WHEN created_at > ? THEN 1 ELSE 0 END) AS last_7d,
              SUM(CASE WHEN created_at > ? AND created_at <= ? THEN 1 ELSE 0 END) AS prev_7d
         FROM feedback`
    ).bind(week, prevWeek, week).first();
    const dist = await env.STATS_DB.prepare(
      `SELECT rating, COUNT(*) AS n FROM feedback GROUP BY rating ORDER BY rating DESC`
    ).all();
    const byPage = await env.STATS_DB.prepare(
      `SELECT page, COUNT(*) AS n, ROUND(AVG(rating), 2) AS average FROM feedback
        GROUP BY page ORDER BY n DESC LIMIT 80`
    ).all();
    all.ratings = { ...f, dist: dist.results, by_page: byPage.results };
  } catch (e) {
    all.ratings = { ratings: 0, average: null, comments: 0, dist: [], by_page: [] };
  }

  return new Response(JSON.stringify(all, null, 2), {
    headers: {
      'content-type': 'application/json',
      'cache-control': 'no-store'
    }
  });
}
