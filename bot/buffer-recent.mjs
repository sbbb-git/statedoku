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
  // How the daily limit is counted: the API's own description, then each channel's figures.
  const t = await gql('query { __schema { queryType { fields { name description args { name type { name ofType { name } } } type { name ofType { name ofType { name } } } } } } }');
  for (const f of t.__schema.queryType.fields.filter((x) => /limit/i.test(x.name))) {
    console.log('limits query: ' + JSON.stringify(f).slice(0, 500));
    for (const n of [f.args[0]?.type.ofType?.name, f.type.ofType?.ofType?.name, f.type.ofType?.name, f.type.name].filter(Boolean)) {
      const d = await gql(`query { __type(name: "${n}") { name fields { name description } inputFields { name description } } }`);
      console.log('  ' + JSON.stringify(d.__type).slice(0, 1200));
    }
  }
} catch (e) { console.log('::warning::could not read the recent Buffer posts: ' + clean(e.message).slice(0, 600)); }
