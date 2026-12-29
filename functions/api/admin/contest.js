// The candidates' contest for the owner, on admin/dashboard/ (header X-Admin-Key):
//   GET               the ranking with each candidate's declared posts
//   POST { url, ok }  refuses a post (ok false) or takes it back (ok true)
// The links may carry a candidate's real name: they are never public.
import { keyMatches, adminKey } from '../../_shared/auth.js';
import { rateLimit, getClientIp } from '../../_shared/ratelimit.js';
import { ranking, withTables } from '../contest.js';

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

async function admin({ request, env }) {
  if (!rateLimit('admin:' + getClientIp(request), 30, 60_000).ok) return new Response(null, { status: 429 });
  const k = adminKey(request);
  if (!keyMatches(k, env.ADMIN_API_KEY) && !keyMatches(k, env.STATS_ADMIN_KEY)) return new Response('Forbidden', { status: 403 });
  const db = env.STATS_DB;
  if (!db) return new Response('Service unavailable', { status: 503 });
  try {
    return await withTables(db, async () => {
      if (request.method === 'POST') {
        const b = await request.clone().json().catch(() => null);
        if (!b || typeof b.url !== 'string' || typeof b.ok !== 'boolean') return new Response('Invalid body', { status: 400 });
        await db.prepare(`UPDATE contest_posts SET ok = ? WHERE url = ?`).bind(b.ok ? 1 : 0, b.url).run();
      }
      const rows = await ranking(db);
      const { results } = await db.prepare(`SELECT code, network, url, ok FROM contest_posts ORDER BY at`).all();
      return json({ rows: rows.map(({ code, ...r }) => ({ ...r, links: results.filter(l => l.code === code).map(({ network, url, ok }) => ({ network, url, ok: !!ok })) })) });
    });
  } catch { return new Response('Internal error', { status: 500 }); }
}
export const onRequestGet = admin;
export const onRequestPost = admin;
