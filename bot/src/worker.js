// ─────────────────────────────────────────────────────────────────────────
// Statedoku — Twitter bot
//
// Tweets come from a pre-generated two-slot bank at /data/tweets.json, written
// once and served from the site. Nothing calls an LLM at runtime.
//
// Each day posts one tweet from each slot: the 13:00 UTC run takes from "game"
// and links to the puzzle, the 23:00 run takes from "page" and links to the
// page that tweet is actually about. The game list runs 200 days before it
// wraps, the page list 400, and they advance independently so a missed run
// cannot desynchronise them.
//
// Cost note. X is pay-per-use as of 2026 and a post containing a link costs
// materially more than a plain one. Both slots carry links by design, so if the
// bill matters, the lever is posting once a day rather than twice, not stripping
// the links, since the links are the entire point of the account.
//
// Required secrets (set with `wrangler secret put NAME`):
//   - TWITTER_API_KEY            (X consumer key)
//   - TWITTER_API_SECRET         (X consumer secret)
//   - TWITTER_ACCESS_TOKEN       (X user access token)
//   - TWITTER_ACCESS_TOKEN_SECRET
//   - MANUAL_TRIGGER_KEY         (random string for testing via URL)
//
// ANTHROPIC_API_KEY is no longer needed and can be deleted with
// `wrangler secret delete ANTHROPIC_API_KEY`.
// ─────────────────────────────────────────────────────────────────────────

const SITE_URL = 'https://statedoku.com';
const TWEET_BANK_URL = SITE_URL + '/data/tweets.json';

// Day zero for indexing into the bank. Advancing one slot per scheduled run
// keeps the sequence stable and resumable across worker restarts.
const BANK_EPOCH = '2026-08-09';

// Which slot each cron fires. The 13:00 UTC run posts the game link, the 23:00
// run posts the content link, so every day goes out exactly one of each.
const PAGE_SLOT_FROM_UTC_HOUR = 15;

// On a day that has one, the 13:00 UTC run posts a short video from
// /data/videos.json instead of the game tweet, through Buffer only: the file
// is hosted on the site and Buffer fetches it from its URL. The account keeps
// two posts a day and no third cron is needed. Day 0 of that list is its own
// "epoch"; once the list is used up the run posts the game tweet again rather
// than repeat a video, since X forbids duplicate posts. Added 4 November 2026.
const VIDEO_BANK_URL = SITE_URL + '/data/videos.json';

// ⚙️ FLIP THIS WHEN YOU LAUNCH THE PUZZLE
// "prelaunch" → 2 tweets/day, no statedoku.com link, no #Statedoku hashtag (yet)
// "launch"    → 1 tweet/day, promoting the daily puzzle with link
const PHASE = 'launch';
// ───── OAuth 1.0a (Twitter) ──────────────────────────────────────────────
function percentEncode(str) {
  return encodeURIComponent(str)
    .replace(/!/g, '%21').replace(/\*/g, '%2A')
    .replace(/'/g, '%27').replace(/\(/g, '%28').replace(/\)/g, '%29');
}
async function hmacSha1Base64(key, message) {
  const enc = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    'raw', enc.encode(key),
    { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', cryptoKey, enc.encode(message));
  return btoa(String.fromCharCode(...new Uint8Array(sig)));
}
async function postTweet(text, env) {
  const url = 'https://api.twitter.com/2/tweets';
  const method = 'POST';
  const oauth = {
    oauth_consumer_key: env.TWITTER_API_KEY,
    oauth_nonce: crypto.randomUUID().replace(/-/g, ''),
    oauth_signature_method: 'HMAC-SHA1',
    oauth_timestamp: Math.floor(Date.now() / 1000).toString(),
    oauth_token: env.TWITTER_ACCESS_TOKEN,
    oauth_version: '1.0',
  };
  const paramString = Object.keys(oauth).sort()
    .map(k => `${percentEncode(k)}=${percentEncode(oauth[k])}`).join('&');
  const signingBase = `${method}&${percentEncode(url)}&${percentEncode(paramString)}`;
  const signingKey = `${percentEncode(env.TWITTER_API_SECRET)}&${percentEncode(env.TWITTER_ACCESS_TOKEN_SECRET)}`;
  oauth.oauth_signature = await hmacSha1Base64(signingKey, signingBase);
  const authHeader = 'OAuth ' + Object.keys(oauth).sort()
    .map(k => `${percentEncode(k)}="${percentEncode(oauth[k])}"`).join(', ');

  const response = await fetch(url, {
    method,
    headers: { 'Authorization': authHeader, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text }),
  });
  const body = await response.text();
  return { ok: response.ok, status: response.status, body };
}
// ───── Buffer -> X (free route) ──────────────────────────────────────────
// Posting to X through the X API costs 0.20 USD per post containing a link.
// Buffer publishes to X through its own approved X app, so no X developer
// account and no per-post charge: the Buffer free plan covers it.
//
// Buffer's free plan caps a channel queue at 10 scheduled posts. We never come
// near it, because each cron run schedules a single post a couple of minutes
// out and Buffer publishes it almost immediately. Queue depth stays at 1.
//
// Needs BUFFER_TOKEN (publish.buffer.com/settings/api) and BUFFER_CHANNEL_ID.
// Run the worker with ?buffer_channels=1 and the X-Trigger-Key header once to
// list channel ids.
const BUFFER_API = 'https://api.buffer.com';
const BUFFER_LEAD_MS = 3 * 60 * 1000;
// On the next quarter hour, so the time is the same to the millisecond every
// day. Buffer's Free plan takes one YouTube Short per 24 hours (December 2026):
// with now + 3 minutes, a run a few milliseconds earlier than the day before
// was "over the daily posting limit", and 16, 18 and 20 December were lost.
export function bufferDueAt(nowMs) {
  const q = 15 * 60 * 1000;
  return new Date(Math.ceil((nowMs + BUFFER_LEAD_MS) / q) * q).toISOString();
}

async function bufferGraphQL(query, env) {
  const resp = await fetch(BUFFER_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + env.BUFFER_TOKEN },
    body: JSON.stringify({ query }),
  });
  const body = await resp.text();
  let json = null;
  try { json = JSON.parse(body); } catch { /* keep raw body for the error path */ }
  return { ok: resp.ok, status: resp.status, json, body: body.slice(0, 600) };
}

// opts.channelId posts to another Buffer channel than the X one, and
// opts.metadata is the service block of createPost, already in GraphQL syntax
// (see shortsMetadata).
async function postBuffer(text, env, nowMs, videoUrl = null, opts = {}) {
  const dueAt = bufferDueAt(nowMs);
  const channelId = opts.channelId || env.BUFFER_CHANNEL_ID;
  const metadata = opts.metadata ? `,\n      metadata: ${opts.metadata}` : '';
  // GraphQL strings need their quotes and newlines escaped; the tweets contain both.
  const safe = JSON.stringify(text);
  // Buffer takes no upload: a video goes in as a public URL it fetches at post time.
  const assets = videoUrl ? `,\n      assets: [{ video: { url: ${JSON.stringify(videoUrl)} } }]` : '';
  const q = `mutation {
    createPost(input: {
      text: ${safe},
      channelId: ${JSON.stringify(channelId)},
      schedulingType: automatic,
      mode: customScheduled,
      dueAt: ${JSON.stringify(dueAt)}${assets}${metadata}
    }) {
      ... on PostActionSuccess { post { id dueAt } }
      ... on MutationError { message }
    }
  }`;
  const r = await bufferGraphQL(q, env);

  // A GraphQL endpoint answers 200 even when the mutation failed, so the
  // transport status alone is not a success signal.
  const payload = r.json?.data?.createPost;
  const gqlErr = r.json?.errors?.[0]?.message || payload?.message || null;
  return {
    ok: r.ok && !gqlErr && !!payload?.post?.id,
    status: r.status,
    dueAt,
    postId: payload?.post?.id || null,
    body: gqlErr || r.body,
  };
}

async function listBufferChannels(env) {
  const orgs = await bufferGraphQL('query { account { organizations { id name } } }', env);
  const orgId = orgs.json?.data?.account?.organizations?.[0]?.id;
  if (!orgId) return { ok: false, step: 'organizations', detail: orgs.body };
  const ch = await bufferGraphQL(
    `query { channels(input: { organizationId: ${JSON.stringify(orgId)} }) { id name service } }`, env);
  return { ok: !!ch.json?.data?.channels, organizationId: orgId, channels: ch.json?.data?.channels || ch.body };
}

// ───── Bluesky (AT Protocol) ─────────────────────────────────────────────
// Free to post. Needs BLUESKY_HANDLE and BLUESKY_APP_PASSWORD, the latter made
// at Settings > App Passwords, not the account password.
//
// Bluesky does not detect links on its own. A URL with no matching facet is
// posted as dead plain text, so the whole point of the post is lost. Facet
// offsets are indices into the UTF-8 BYTES of the text, not into the JS string,
// and these tweets carry emoji, so the offsets have to be computed on the
// encoded bytes or every link lands in the wrong place.
function _linkFacets(text) {
  const bytes = new TextEncoder().encode(text);
  const facets = [];
  const rx = /https?:\/\/[^\s]+/g;
  let m;
  while ((m = rx.exec(text)) !== null) {
    let uri = m[0];
    while (/[.,;:!?)\]]$/.test(uri)) uri = uri.slice(0, -1); // trailing punctuation is not part of the URL
    const before = new TextEncoder().encode(text.slice(0, m.index)).length;
    const len = new TextEncoder().encode(uri).length;
    facets.push({
      index: { byteStart: before, byteEnd: before + len },
      features: [{ $type: 'app.bsky.richtext.facet#link', uri }],
    });
  }
  return { facets, byteLength: bytes.length };
}

async function postBluesky(text, env) {
  const host = env.BLUESKY_HOST || 'https://bsky.social';
  const auth = await fetch(host + '/xrpc/com.atproto.server.createSession', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: env.BLUESKY_HANDLE, password: env.BLUESKY_APP_PASSWORD }),
  });
  if (!auth.ok) return { ok: false, status: auth.status, body: await auth.text() };
  const session = await auth.json();

  const { facets, byteLength } = _linkFacets(text);
  // Bluesky caps a post at 300 graphemes, measured well above our 280.
  const resp = await fetch(host + '/xrpc/com.atproto.repo.createRecord', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + session.accessJwt },
    body: JSON.stringify({
      repo: session.did,
      collection: 'app.bsky.feed.post',
      record: {
        $type: 'app.bsky.feed.post',
        text,
        facets,
        createdAt: new Date().toISOString(),
        langs: ['en'],
      },
    }),
  });
  return { ok: resp.ok, status: resp.status, body: await resp.text(), facets: facets.length, bytes: byteLength };
}

// ───── Mastodon ──────────────────────────────────────────────────────────
// Free to post. Needs MASTODON_HOST (e.g. https://mastodon.social) and
// MASTODON_TOKEN from Preferences > Development > New application, scope
// write:statuses. Mastodon linkifies URLs itself, so no facets needed.
async function postMastodon(text, env) {
  const resp = await fetch(env.MASTODON_HOST + '/api/v1/statuses', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + env.MASTODON_TOKEN,
      'Idempotency-Key': `statedoku-${text.length}-${new Date().toISOString().slice(0, 13)}`,
    },
    body: JSON.stringify({ status: text, visibility: 'public', language: 'en' }),
  });
  return { ok: resp.ok, status: resp.status, body: (await resp.text()).slice(0, 400) };
}

function fallbackTweet() {
  if (PHASE === 'prelaunch') {
    const teasers = [
      'Something is coming for state-heads 🇺🇸',
      'Stay tuned 🇺🇸 a new daily ritual is brewing',
      'If you know your US states, you\'re going to want to be here soon 🇺🇸',
      'Quietly building something for people who love US geography 🇺🇸',
      'Almost there 🇺🇸 something\'s landing soon',
    ];
    return teasers[Math.floor(Math.random() * teasers.length)];
  }
  const date = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  return `🇺🇸 Today's Statedoku is live\n\n${date}\n\nSolve the 3x3 US states grid in 5 mistakes or fewer.\n\n${SITE_URL}\n\n#Statedoku`;
}

// Deterministic scrub applied to every tweet before it goes out, whether it
// came from the bank or from ?text=. Strips the punctuation and phrasing that
// reads as machine-written: unicode dashes, ALL-CAPS emphasis, cliche openers,
// app-store emoji. The bank is already written to these rules, so this is a
// backstop rather than the main defence.
function humanize(text) {
  let t = text;

  // Em-dash, en-dash, spaced-hyphen pauses → comma. Handles all common
  // unicode dash codepoints (U+2014, U+2013, U+2012, U+2015, U+2212, ...).
  t = t.replace(/[‒–—―−]/g, ',');
  t = t.replace(/ - /g, ', ');
  t = t.replace(/—/g, ',').replace(/–/g, ',');

  // Cleanup: double commas, comma-before-punct, leading comma.
  t = t.replace(/, *,/g, ',').replace(/,([.!?])/g, '$1').replace(/^,\s*/, '');

  // ALL-CAPS single words used for emphasis (3+ letters, AND/BUT/OR/NOT/etc.).
  // Down-case them. We keep proper acronyms like USA, NYC by skipping 2-letter
  // and known acronym tokens.
  const KEEP_CAPS = new Set(['USA','US','NYC','LA','DC','SF','UK','EU','AI','TV','NFL','NBA','MLB','NHL','NYT','MIT','UCLA','USC','NASA','FBI','CIA','LSU','OK']);
  t = t.replace(/\b([A-Z]{3,})\b/g, (m) => KEEP_CAPS.has(m) ? m : m.toLowerCase());
  // 2-letter common emphasis words (not real acronyms) downcased.
  t = t.replace(/\b(OR|IF|NO|SO|UP)\b/g, (m) => m.toLowerCase());

  // Banned opener phrases: drop them if they lead the tweet.
  const BAD_OPENERS = [
    /^let's be honest,?\s*/i,
    /^honestly,?\s*/i,
    /^yeah,?\s*basically,?\s*/i,
    /^plot twist:?\s*/i,
    /^fun fact:?\s*/i,
    /^did you know:?\s*/i,
    /^picture this:?\s*/i,
    /^imagine if\s+/i,
  ];
  for (const re of BAD_OPENERS) t = t.replace(re, '');

  // Cliché / app emojis → strip.
  t = t.replace(/[\u{1F9E9}\u{2728}\u{1F3AF}\u{1F680}\u{1F4A1}\u{1F4AF}\u{1F525}]/gu, '');

  // Collapse horizontal whitespace only. The line breaks are deliberate: the
  // bank puts the link on its own line after a blank one, and a blanket \s+
  // collapse flattens that, jamming the URL onto the end of the last sentence.
  t = t.replace(/[ \t]+/g, ' ')
       .replace(/[ \t]*\n[ \t]*/g, '\n')
       .replace(/\n{3,}/g, '\n\n')
       .replace(/[ \t]+([.!?,])/g, '$1')
       .trim();

  return t;
}

// ───── Tweet bank ───────────────────────────────────────────────────────

// Which day we are on and which of the two daily slots this run is. Indexing by
// day rather than by elapsed slot means the two lists advance independently, so
// a missed run never desynchronises them.
function _daySlot(nowMs) {
  const epoch = Date.parse(BANK_EPOCH + 'T00:00:00Z');
  const day = Math.max(0, Math.floor((nowMs - epoch) / 86400000));
  const slot = new Date(nowMs).getUTCHours() >= PAGE_SLOT_FROM_UTC_HOUR ? 'page' : 'game';
  return { day, slot };
}

// The video of the day, or null when the list has not started or is used up.
async function pickVideo(nowMs) {
  const resp = await fetch(VIDEO_BANK_URL, { cf: { cacheTtl: 3600, cacheEverything: true } });
  if (!resp.ok) throw new Error('video bank fetch ' + resp.status);
  const bank = await resp.json();
  const epoch = Date.parse(bank.epoch + 'T00:00:00Z');
  const idx = Math.floor((nowMs - epoch) / 86400000);
  const v = idx >= 0 ? (bank.videos || [])[idx] : null;
  return v ? { text: v.text, url: v.url, meta: { slot: 'video', idx, of: bank.videos.length, slug: v.slug } } : null;
}

// TikTok and YouTube Shorts (from 5 November 2026). The evening run, 23:00 UTC,
// the end of the afternoon in the US, posts one video a day there, counted from
// the list's shorts_epoch, in the safe-zone version (vertical_url) whose
// subtitles stay clear of the platforms' overlays, with each platform's own
// text: a TikTok caption with no link (not clickable there), a YouTube title
// and description. Category 27 is Education; madeForKids false (general
// audience, see scripts/video/youtube/README.md); TikTok gets the AI-generated
// label, the voice being synthetic. Each platform is on only when its channel
// id is set, and one failing never stops the other or the X post.
async function pickShort(nowMs) {
  const resp = await fetch(VIDEO_BANK_URL, { cf: { cacheTtl: 3600, cacheEverything: true } });
  if (!resp.ok) throw new Error('video bank fetch ' + resp.status);
  const bank = await resp.json();
  if (!bank.shorts_epoch) return null;
  // shorts_from pauses the evening shorts until that day, for the days whose
  // videos were scheduled in Buffer by hand (bot/buffer-post.mjs with POST_AT).
  if (bank.shorts_from && nowMs < Date.parse(bank.shorts_from + 'T00:00:00Z')) return null;
  const idx = Math.floor((nowMs - Date.parse(bank.shorts_epoch + 'T00:00:00Z')) / 86400000);
  const v = idx >= 0 ? (bank.videos || [])[idx] : null;
  if (!v || !v.vertical_url || !v.tiktok || !v.youtube) return null;
  return { v, meta: { slot: 'shorts', idx, of: bank.videos.length, slug: v.slug } };
}

function shortsMetadata(service, v) {
  if (service === 'tiktok') return '{ tiktok: { isAiGenerated: true } }';
  return `{ youtube: { title: ${JSON.stringify(v.youtube.title)}, categoryId: "27", madeForKids: false, notifySubscribers: true } }`;
}

async function postShorts(env, now, dryRun) {
  const targets = [['tiktok', env.BUFFER_TIKTOK_CHANNEL_ID], ['youtube', env.BUFFER_YOUTUBE_CHANNEL_ID], ['x', env.BUFFER_CHANNEL_ID]].filter(([, id]) => id);
  if (!targets.length || !env.BUFFER_TOKEN) return null;
  const s = await pickShort(now).catch(e => { console.error('[Statedoku Bot] shorts list unavailable:', e.message); return null; });
  if (!s) return { skipped: 'no short for this day' };
  const out = { meta: s.meta, video: s.v.vertical_url, results: {} };
  for (const [service, channelId] of targets) {
    // X gets the video's own post text (with its link) and the plain 9:16 version.
    const text = service === 'tiktok' ? s.v.tiktok : service === 'youtube' ? s.v.youtube.description : humanize(s.v.text);
    if (dryRun) { out.results[service] = { dry_run: true, text, metadata: service === 'x' ? null : shortsMetadata(service, s.v) }; continue; }
    try { out.results[service] = service === 'x' ? await postBuffer(text, env, now, s.v.url)
      : await postBuffer(text, env, now, s.v.vertical_url, { channelId, metadata: shortsMetadata(service, s.v) }); }
    catch (e) { out.results[service] = { ok: false, status: 0, body: e.message }; }
  }
  return out;
}

async function pickFromBank(env, nowMs) {
  const resp = await fetch(TWEET_BANK_URL, { cf: { cacheTtl: 3600, cacheEverything: true } });
  if (!resp.ok) throw new Error('bank fetch ' + resp.status);
  const bank = await resp.json();
  if (!bank.slots) throw new Error('bank is not v2 (no slots)');

  const { day, slot } = _daySlot(nowMs);
  const pool = (bank.slots[slot] || {}).tweets || [];
  if (!pool.length) throw new Error('slot ' + slot + ' empty');

  const idx = day % pool.length;
  const picked = pool[idx];
  return {
    text: picked.text,
    meta: { slot, day, idx, of: pool.length, angle: picked.angle, url: picked.url, page: picked.page || null },
  };
}

// ───── Worker entry points ──────────────────────────────────────────────
async function _runOnce(env, { dryRun = false, customText = null, now = Date.now() } = {}) {
  let tweet;
  let source = 'bank';
  let meta = null;

  // Until 11 November 2026 the game run posted a video to X. Since then the
  // owner wants one video a day: the evening run posts it to TikTok, YouTube
  // and X at once (postShorts) and the game run is the game tweet again.
  const v = null;
  if (v) {
    const text = humanize(v.text);
    if (dryRun) return { dry_run: true, phase: PHASE, source: 'video', meta: v.meta, tweet: text, video: v.url };
    const results = {};
    if (env.BUFFER_TOKEN && env.BUFFER_CHANNEL_ID) {
      try { results.buffer = await postBuffer(text, env, now, v.url); }
      catch (e) { results.buffer = { ok: false, status: 0, body: e.message }; }
    }
    return { phase: PHASE, source: 'video', meta: v.meta, tweet: text, video: v.url, networks: Object.keys(results), results };
  }

  if (customText) {
    tweet = humanize(customText);
    source = 'custom';
  } else {
    try {
      const picked = await pickFromBank(env, now);
      tweet = humanize(picked.text);
      meta = picked.meta;
    } catch (e) {
      // The bank is a static JSON file on the same origin, so this should only
      // fire during a deploy blip. The fallback keeps the streak alive.
      console.error('[Statedoku Bot] bank unavailable, using fallback:', e.message);
      tweet = fallbackTweet();
      source = 'fallback';
    }
  }

  const shorts = !customText && _daySlot(now).slot === 'page' ? await postShorts(env, now, dryRun) : null;
  if (dryRun) return { dry_run: true, phase: PHASE, source, meta, tweet, networks: _enabledNetworks(env), shorts };

  // Post to every network that has credentials configured. One network failing
  // must not stop the others, so each is settled independently.
  const nets = _enabledNetworks(env);
  const results = {};
  for (const net of nets) {
    try {
      // The evening page tweet gives way to the day's video on X.
      if (net === 'buffer' && !shorts?.results?.x?.ok) results.buffer = await postBuffer(tweet, env, now);
      if (net === 'x')        results.x = await postTweet(tweet, env);
      if (net === 'bluesky')  results.bluesky = await postBluesky(tweet, env);
      if (net === 'mastodon') results.mastodon = await postMastodon(tweet, env);
    } catch (e) {
      results[net] = { ok: false, status: 0, body: e.message };
    }
  }
  if (shorts?.results) for (const [service, res] of Object.entries(shorts.results)) results[service] = res;
  return { phase: PHASE, source, meta, tweet, networks: nets, results, shorts: shorts?.meta || shorts?.skipped || null };
}

// A network is on when its secrets are present, so switching route is a matter
// of adding or deleting secrets, with no code change.
//
// The paid X path is the one exception: leftover TWITTER_* secrets are not
// enough to turn it on, because that would mean an ordering slip during setup
// silently bills 0.20 USD a post. It also needs X_PAID_ENABLED set to "true",
// which nothing sets by default.
//
// buffer and x both end up on the same X account, so buffer wins when both are
// somehow live. Nothing double-posts.
function _enabledNetworks(env) {
  const nets = [];
  const viaBuffer = env.BUFFER_TOKEN && env.BUFFER_CHANNEL_ID;
  const paidX = env.X_PAID_ENABLED === 'true' && env.TWITTER_API_KEY && env.TWITTER_ACCESS_TOKEN;
  if (viaBuffer) nets.push('buffer');
  else if (paidX) nets.push('x');
  if (env.BLUESKY_HANDLE && env.BLUESKY_APP_PASSWORD) nets.push('bluesky');
  if (env.MASTODON_HOST && env.MASTODON_TOKEN) nets.push('mastodon');
  return nets;
}

function _keyMatches(given, expected) {
  if (!expected || typeof given !== 'string') return false;
  const a = new TextEncoder().encode(given), b = new TextEncoder().encode(expected);
  let diff = a.length ^ b.length;
  for (let i = 0; i < b.length; i++) diff |= (a[i % (a.length || 1)] ?? 0) ^ b[i];
  return diff === 0;
}

export default {
  // Cron — schedule set in wrangler.toml.
  // prelaunch: fires twice a day (morning + evening UTC).
  // launch:    fires once a day.
  async scheduled(event, env, ctx) {
    try {
      const r = await _runOnce(env);
      const line = Object.entries(r.results || {})
        .map(([net, res]) => `${net}:${res.ok ? 'ok' : 'FAIL ' + res.status}`).join(' ');
      console.log('[Statedoku Bot]', r.meta?.slot || '?', r.skipped || line || 'no network configured', '|', (r.tweet || '').split('\n')[0]);
    } catch (e) {
      console.error('[Statedoku Bot] Exception:', e.message);
    }
  },

  // Manual trigger / preview. Supports optional ?text= for custom-content
  // announcements (gated by the X-Trigger-Key header + humanize()'s scrub).
  async fetch(request, env) {
    const url = new URL(request.url);
    // Key in a header only (query strings land in logs), compared in constant time.
    if (!_keyMatches(request.headers.get('x-trigger-key') || '', env.MANUAL_TRIGGER_KEY)) {
      return new Response('Forbidden\n', { status: 403, headers: { 'content-type': 'text/plain' } });
    }

    // One-off helper: list Buffer channel ids so BUFFER_CHANNEL_ID can be set.
    if (url.searchParams.get('buffer_channels') === '1') {
      return new Response(JSON.stringify(await listBufferChannels(env), null, 2),
        { headers: { 'content-type': 'application/json' } });
    }

    const dryRun = url.searchParams.get('dry') === '1';
    const customText = url.searchParams.get('text') || null;
    // ?at=<ISO time> previews what a run at that time would post (dry runs only).
    const at = dryRun && url.searchParams.get('at') ? Date.parse(url.searchParams.get('at')) : NaN;
    const result = await _runOnce(env, { dryRun, customText, now: Number.isFinite(at) ? at : Date.now() });

    return new Response(JSON.stringify(result, null, 2), {
      headers: { 'content-type': 'application/json' }
    });
  },
};
