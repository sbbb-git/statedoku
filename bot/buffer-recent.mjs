// The last posts Buffer handled, per channel, with the error of those that
// failed. Run by the "check" mode of the bot workflow. Public logs: service,
// time, status, first words of the text and Buffer's own error, with anything
// that looks like an address, an id or a link masked. Never fails the job.
const token = (process.env.BUFFER_TOKEN || '').trim();
const clean = (s) => String(s || '').replace(/https?:\/\/\S+/g, '<link>').replace(/\S+@\S+/g, '<email>').replace(/\b[0-9a-f]{16,}\b/gi, '<id>').replace(/\s+/g, ' ');
async function gql(query) {
  const r = await fetch('https://api.buffer.com', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ query }) });
  const j = await r.json();
  if (j.errors?.length) throw new Error(j.errors.map((e) => e.message).join('; '));
  return j.data;
}
try {
  const org = (await gql('query { account { organizations { id } } }')).account.organizations[0].id;
  const since = new Date(Date.now() - 12 * 86400e3).toISOString();
  for (const [status, withError] of [['error', true], ['scheduled', false], ['sent', false]]) {
    const d = await gql(`query { posts(first: 60, input: { organizationId: ${JSON.stringify(org)}, filter: { status: [${status}] }, sort: [{ field: dueAt, direction: desc }] }) { edges { node { status dueAt channelService text ${withError ? 'error { message }' : ''} } } } }`);
    const rows = d.posts.edges.map((e) => e.node).filter((n) => !n.dueAt || n.dueAt > since);
    console.log(`${status}: ${rows.length} post(s) in the last 12 days (or ahead)`);
    for (const n of rows) console.log(`  ${n.dueAt} ${n.channelService} | ${clean(n.text).slice(0, 60)}${n.error ? ' | ' + clean(n.error.message).slice(0, 300) : ''}`);
  }
} catch (e) { console.log('::warning::could not read the recent Buffer posts: ' + clean(e.message).slice(0, 600)); }
// Why a channel may refuse a post without leaving an error behind (28 and 29
// December 2026: no YouTube Short, nothing in Buffer): its connection state
// and what is left of its daily limit. One query each, so an unknown field
// only loses its own line.
try {
  const org = (await gql('query { account { organizations { id } } }')).account.organizations[0].id;
  const chans = (await gql(`query { channels(input: { organizationId: ${JSON.stringify(org)} }) { id service } }`)).channels;
  for (const f of ['isDisconnected', 'isLocked', 'isQueuePaused']) {
    try { const d = await gql(`query { channels(input: { organizationId: ${JSON.stringify(org)} }) { service ${f} } }`); console.log(`${f}: ` + d.channels.map((c) => `${c.service} ${c[f]}`).join(', ')); }
    catch (e) { console.log(`${f}: ${clean(e.message).slice(0, 200)}`); }
  }
  for (const day of [0, 1]) {
    const date = new Date(Date.now() + day * 86400e3).toISOString();
    try { const d = await gql(`query { dailyPostingLimits(input: { channelIds: ${JSON.stringify(chans.map((c) => c.id))}, date: ${JSON.stringify(date)} }) { channelId sent scheduled limit isAtLimit } }`);
      for (const l of d.dailyPostingLimits) console.log(`limit ${date.slice(0, 10)}: ${chans.find((c) => c.id === l.channelId)?.service} sent ${l.sent}, scheduled ${l.scheduled}, limit ${l.limit}, at limit ${l.isAtLimit}`); }
    catch (e) { console.log(`limit: ${clean(e.message).slice(0, 300)}`); }
  }
} catch (e) { console.log('::warning::could not read the channels: ' + clean(e.message).slice(0, 300)); }
