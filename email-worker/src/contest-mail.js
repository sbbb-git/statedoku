// The email to the candidates: step 1 of the hiring process is the contest
// (owner, 30 December 2026: "depuis statedoku, pas shiftplanner"). The owner
// queues names and addresses on admin/dashboard/; the hourly run sends each one
// once, from contact@statedoku.com, then forgets the address (its hash stays, so
// the same person is never written to twice).
const F = 'font:16px/1.55 Arial,sans-serif;color:#334155';
const T = '<table cellpadding="0" cellspacing="0" role="presentation" ';
const LINK = 'https://statedoku.com/contest/?for=candidates';
export const MAIL_ENDS = Date.parse('2027-01-10T12:00:00-05:00');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const HELLO = 'Thank you for your application to Statedoku and for the time you put into it.';
const WHY = 'We want to work with people who understand the game, so the selection starts with a contest. It has two steps:';
const STEPS = [
  ['The contest, until January 10 at 11:59 PM (New York time)', 'Play Statedoku, invite your friends and score as many points as you can. The 50 best candidates receive a gift and go on to step 2.'],
  ['The interview', 'A video call with HR and the founder of the game: your experience, your ideas and what you thought of the puzzle.'],
];
const POINTS = [['Grid finished, won or lost', '10 points'], ['Grid won', '15 more points'], ['Each friend you invite who finishes 3 grids, no limit', '300 points'], ['Public post on X, LinkedIn, TikTok or Instagram, one per network', '100 points']];
const FOLLOW = 'Five grids count per day. You can follow your points and your friends live on the contest page. It also gives you your invitation link and a text for your posts.';
const NICK = ['Once you have joined, reply to this email with your nickname.', 'That is how we link your score to your application.'];
const HELP = 'These two steps replace the ones described in the job posting. If something keeps you from playing, a disability or a lack of time for example, just reply and we will find another way to assess your application.';

export function contestEmail(name) {
  const row = t => `<tr><td style="padding:0 32px 16px">${t}</td></tr>`;
  const step = ([t, d], i) => `<tr><td width="28" valign="top" style="padding:12px 0">${T}><tr><td width="28" height="28" align="center" bgcolor="#DC2626" style="border-radius:14px;font:bold 14px Arial;color:#ffffff">${i + 1}</td></tr></table></td><td style="padding:12px 0 12px 12px"><b style="color:#0F2147">${t}</b><br>${d}</td></tr>`;
  const pts = ([a, b], i, l) => { const s = i < l.length - 1 ? ';border-bottom:1px solid #e2e8f0' : ''; return `<tr><td style="padding:10px 0${s}">${a}</td><td align="right" nowrap style="padding:10px 0 10px 12px${s}"><b style="color:#0F2147">${b}</b></td></tr>`; };
  const html = `${T}width="100%" bgcolor="#eef2f8"><tr><td align="center" style="padding:24px 10px">${T}width="560" bgcolor="#ffffff" style="width:100%;max-width:560px;border-radius:12px;${F}">
<tr><td align="center" style="padding:28px 32px 22px;font:bold 26px/1.25 Arial,sans-serif;color:#0F2147"><img src="https://statedoku.com/logo-mark-192.png" width="48" height="48" alt="Statedoku" style="display:block;margin:0 auto 14px">Thank you for applying!<br>Step 1 is a game</td></tr>
${row(`Hi ${esc(name)},`)}${row(HELLO)}${row(WHY)}
<tr><td style="padding:0 32px 8px">${T}width="100%" style="${F}">${STEPS.map(step).join('')}</table></td></tr>
<tr><td style="padding:10px 32px 2px;font:bold 18px Arial,sans-serif;color:#0F2147">How you score</td></tr>
<tr><td style="padding:0 32px 22px">${T}width="100%" style="${F}">${POINTS.map(pts).join('')}</table></td></tr>
${row(FOLLOW)}
<tr><td align="center" style="padding:6px 32px 24px">${T}><tr><td bgcolor="#F59E0B" style="border-radius:8px"><a href="${LINK}" style="display:inline-block;padding:15px 34px;font:bold 17px Arial,sans-serif;color:#0F2147;text-decoration:none">Join the contest</a></td></tr></table></td></tr>
${row(`<b>${NICK[0]}</b> ${NICK[1]}`)}${row(HELP)}${row('Good luck, and see you on the grid,<br>The Statedoku team')}
</table></td></tr></table>`;
  const text = [`Hi ${name},`, HELLO, WHY, ...STEPS.map(([t, d], i) => `${i + 1}. ${t}\n${d}`), 'How you score\n' + POINTS.map(p => p.join(': ')).join('\n'), FOLLOW, `Join the contest: ${LINK}`, NICK.join(' '), HELP, 'Good luck, and see you on the grid,\nThe Statedoku team'].join('\n\n');
  return { subject: 'Your Statedoku application: step 1 is a game', html, text };
}

export async function sendContestMail(env, now = Date.now()) {
  if (now > MAIL_ENDS) return { sent: 0, failed: 0 };
  let results;
  try { ({ results } = await env.STATS_DB.prepare('SELECT id, email, name FROM contest_mail WHERE sent IS NULL LIMIT 40').all()); }
  catch { return { sent: 0, failed: 0 }; }   // no table: nothing was ever queued
  let sent = 0, failed = 0;
  for (const r of results || []) {
    const m = contestEmail(r.name);
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        // The key makes a second try within 24 hours harmless.
        headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json', 'idempotency-key': 'contest-' + r.id },
        body: JSON.stringify({ from: 'Statedoku <contact@statedoku.com>', reply_to: 'contact@statedoku.com', to: [r.email], ...m }),
      });
      if (!res.ok) throw new Error(`Resend ${res.status}`);
      await env.STATS_DB.prepare('UPDATE contest_mail SET sent = ?, email = NULL, name = NULL WHERE id = ?').bind(now, r.id).run();
      sent++;
    } catch (e) { console.error('[contest] send failed:', e.message); failed++; }
    await new Promise(r => setTimeout(r, 600));   // Resend takes two requests a second
  }
  return { sent, failed };
}
