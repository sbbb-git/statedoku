// The candidates' contest for the owner, on admin/dashboard/ (header X-Admin-Key):
//   GET               the ranking with each candidate's declared posts
//   POST { url, ok }  refuses a post (ok false) or takes it back (ok true)
//   POST { mail }     queues the email to the candidates: [{ name, email }], 60 at
//                     most; email-worker/ sends it from contact@statedoku.com at
//                     its next run (minute 5 of each hour), once per address
// The links may carry a candidate's real name: they are never public.
import { keyMatches, adminKey } from '../../_shared/auth.js';
import { rateLimit, getClientIp } from '../../_shared/ratelimit.js';
import { ranking, withTables, sha } from '../contest.js';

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
        if (b && Array.isArray(b.mail)) {
          const list = b.mail.map(m => ({ name: String((m && m.name) || '').trim(), email: String((m && m.email) || '').trim().toLowerCase() }));
          if (!list.length || list.length > 60 || list.some(m => !/^[\p{L}][\p{L} '.-]{0,39}$/u.test(m.name) || !/^[^\s@<>",;]{1,64}@[a-z0-9.-]+\.[a-z]{2,}$/.test(m.email))) return new Response('Invalid list', { status: 400 });
          for (const m of list) await db.prepare(`INSERT OR IGNORE INTO contest_mail (id, email, name, sent) VALUES (?, ?, ?, NULL)`).bind(await sha(m.email), m.email, m.name).run();
        } else if (!b || typeof b.url !== 'string' || typeof b.ok !== 'boolean') return new Response('Invalid body', { status: 400 });
        else await db.prepare(`UPDATE contest_posts SET ok = ? WHERE url = ?`).bind(b.ok ? 1 : 0, b.url).run();
      }
      const rows = await ranking(db);
      const { results } = await db.prepare(`SELECT code, network, url, ok FROM contest_posts ORDER BY at`).all();
      const mail = await db.prepare(`SELECT COUNT(*) AS queued, COUNT(sent) AS sent FROM contest_mail`).first();
      return json({ mail, rows: rows.map(({ code, ...r }) => ({ ...r, links: results.filter(l => l.code === code).map(({ network, url, ok }) => ({ network, url, ok: !!ok })) })) });
    });
  } catch { return new Response('Internal error', { status: 500 }); }
}
export const onRequestGet = admin;
export const onRequestPost = admin;
