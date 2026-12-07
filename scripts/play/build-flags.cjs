#!/usr/bin/env node
/*
 * The 50 state flags of /play/state-flags/ (EN, FR, ES) and of the three
 * flags articles, from scripts/play/flags.json.
 *
 * For each flag: the SVG is downloaded from Wikimedia Commons (kept in
 * tmp/flags-cache/, which is gitignored), drawn by Chromium at twice the
 * final size and reduced to one WebP, 480 px wide, natural proportions, in
 * img/flags/. The file name is a hash of the state, the Commons file and its
 * "v", never the state's name: the game shows the image before the answer,
 * and a changed flag gets a new name, so no browser keeps the old one.
 *
 * Then, from the same list:
 *   img/flags/CREDITS.md               file, Commons page, licence, source, date
 *   the three game pages               the data between the flags-data markers
 *   the three flags articles           the gallery between its markers, and
 *                                      every <img data-flag="XX"> (src, size)
 *
 *   node scripts/play/build-flags.cjs            download what is missing, draw what changed, write everything
 *   node scripts/play/build-flags.cjs --refresh  download all 50 again: says which Commons files changed since they were drawn
 *   node scripts/play/build-flags.cjs --force    draw all 50 again
 *   node scripts/play/build-flags.cjs --pages    no network: CREDITS.md and the six pages only
 *   node scripts/play/build-flags.cjs --check    no network, writes nothing: fails if an image, CREDITS.md or a page is out of step
 *
 * A flag changed? Check the state's own source first (law, source in the
 * list), then edit its line: file if Commons uses another file, v + 1,
 * checked, desc in three languages. Run this script, look at the image.
 *
 * Needs Playwright with Chromium (CHROMIUM=/path if it is not the bundled
 * one) and ImageMagick's convert. --check and --pages need neither (the
 * deploy runs --check on a runner without them). Downloads go through curl, one every 1.5 s,
 * with a plain browser User-Agent and nothing else: Commons answers 429 to
 * faster or anonymous-looking clients.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..', '..');
const LIST = path.join(__dirname, 'flags.json');
const OUT = path.join(ROOT, 'img', 'flags');
const CACHE = path.join(ROOT, 'tmp', 'flags-cache');
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';
const DASH = /[‒-―−]/;
const args = new Set(process.argv.slice(2));
const CHECK = args.has('--check');
const PAGES_ONLY = args.has('--pages');
const REFRESH = args.has('--refresh');
const FORCE = args.has('--force');

const GAME_PAGES = { en: 'play/state-flags/index.html', fr: 'fr/play/state-flags/index.html', es: 'es/play/state-flags/index.html' };
const ARTICLES = { en: 'learn/state-flags/index.html', fr: 'fr/learn/drapeaux-des-etats/index.html', es: 'es/learn/banderas-de-estados/index.html' };
const GALLERY = {
  en: { h2: 'The 50 state flags in pictures',
        p: 'The flags in force in December 2026, in alphabetical order. Each name leads to its state page.',
        alt: (n) => `Flag of ${n}`, link: (slug) => `/states/${slug}/`,
        credit: 'Flag images: Wikimedia Commons, public domain (Mississippi: free use granted by the state).' },
  fr: { h2: 'Les 50 drapeaux en images',
        p: 'Les drapeaux en vigueur en décembre 2026, dans l’ordre alphabétique anglais des États.',
        alt: (n) => `Drapeau officiel : ${n}`, link: () => null,
        credit: 'Images des drapeaux : Wikimedia Commons, domaine public (Mississippi : libre usage accordé par l’État).' },
  es: { h2: 'Las 50 banderas en imágenes',
        p: 'Las banderas vigentes en diciembre de 2026, en el orden alfabético inglés de los estados. Cada nombre lleva a la página de su estado.',
        alt: (n) => `Bandera de ${n}`, link: (slug) => `/es/states/${slug}/`,
        credit: 'Imágenes de las banderas: Wikimedia Commons, dominio público (Misisipi: uso libre concedido por el estado).' },
};
const GALLERY_CSS = '.flag-grid{list-style:none;margin:14px 0 8px;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:14px 10px}' +
  '.flag-grid li{margin:0;padding:0;text-align:center;font-size:.8rem;font-weight:700;line-height:1.25}' +
  '.flag-grid a{color:inherit;text-decoration:none;display:block}.flag-grid a:hover span{text-decoration:underline}' +
  '.flag-grid .fb{display:flex;align-items:center;justify-content:center;height:72px;margin-bottom:5px}' +
  '.flag-grid img{display:block;max-width:100%;max-height:72px;width:auto;height:auto;border:1px solid #CBD5E1;background:#fff}' +
  '.flag-grid img.nb{border:0;background:none}' +
  '.flag-credit{font-size:.8rem;color:#64748B;margin:0 0 18px}';

function die(msg) { console.error('build-flags: ' + msg); process.exit(1); }
function sha1(buf) { return crypto.createHash('sha1').update(buf).digest('hex'); }
function idOf(f) { return sha1(`${f.code}|${f.file}|${f.v}`).slice(0, 8); }
function commonsUrl(file) {
  const u = file.replace(/ /g, '_');
  const h = crypto.createHash('md5').update(u).digest('hex');
  return `https://upload.wikimedia.org/wikipedia/commons/${h[0]}/${h.slice(0, 2)}/${encodeURIComponent(u).replace(/[()]/g, (c) => '%' + c.charCodeAt(0).toString(16))}`;
}
function commonsPage(file) { return 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(file.replace(/ /g, '_')); }
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

const list = JSON.parse(fs.readFileSync(LIST, 'utf8'));
const states = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'states.json'), 'utf8'));
const stateById = Object.fromEntries(states.map((s) => [s.id, s]));
const flags = list.flags;
const W = list.width;

// ---- The list itself -------------------------------------------------------
(function validate() {
  if (flags.length !== 50) die(`${flags.length} flags in the list, expected 50`);
  const codes = new Set(flags.map((f) => f.code));
  if (codes.size !== 50) die('a state appears twice in the list');
  for (const f of flags) {
    if (!stateById[f.code]) die(`${f.code} is not a state of data/states.json`);
    for (const k of ['file', 'v', 'licence', 'law', 'source', 'checked', 'desc']) if (!f[k]) die(`${f.code}: no "${k}"`);
    const names = Object.values(stateById[f.code].names);
    for (const lang of ['en', 'fr', 'es']) {
      const d = f.desc[lang];
      if (!d) die(`${f.code}: no description in ${lang}`);
      if (DASH.test(d)) die(`${f.code}: unicode dash in the ${lang} description`);
      // A description is read during play: it must never name the state.
      for (const n of names) if (d.toLowerCase().includes(n.toLowerCase())) die(`${f.code}: the ${lang} description names the state (${n})`);
    }
  }
  if (new Set(flags.map(idOf)).size !== 50) die('two flags hash to the same file name: bump a "v"');
  for (const c of list.easy) if (!codes.has(c)) die(`easy: ${c} is not a state`);
  if (new Set(list.easy).size !== list.easy.length || list.easy.length < 10) die('easy needs at least 10 different states');
  for (const g of list.lookalikes) for (const c of g) if (!codes.has(c)) die(`lookalikes: ${c} is not a state`);
})();

// ---- Images ----------------------------------------------------------------
function cachePath(f) { return path.join(CACHE, crypto.createHash('md5').update(f.file).digest('hex') + '.svg'); }
function isSvg(p) {
  if (!fs.existsSync(p)) return false;
  const head = fs.readFileSync(p).slice(0, 600).toString('utf8');
  return /<svg|<\?xml/.test(head) && !/<html/i.test(head);
}
async function download(f) {
  const p = cachePath(f);
  const tmp = p + '.part';
  for (let attempt = 1; attempt <= 3; attempt++) {
    let code = '';
    try {
      code = execFileSync('curl', ['-sS', '-L', '-A', UA, '--max-time', '90', '-o', tmp, '-w', '%{http_code}', commonsUrl(f.file)], { encoding: 'utf8' });
    } catch (e) { code = 'curl failed'; }
    if (code === '200' && isSvg(tmp)) { fs.renameSync(tmp, p); await sleep(1500); return; }
    if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
    if (attempt === 3) die(`${f.code}: could not download ${f.file} (${code}). A 404 usually means Commons renamed the file.`);
    await sleep(attempt * 20000);   // 429: wait and try again
  }
}

async function images() {
  fs.mkdirSync(CACHE, { recursive: true });
  fs.mkdirSync(OUT, { recursive: true });
  let fetched = 0, drawn = 0;
  const changed = [];
  for (const f of flags) {
    if (REFRESH || !isSvg(cachePath(f))) { await download(f); fetched++; }
  }
  let chromium;
  try { chromium = require('playwright').chromium; } catch (e) { chromium = require('/opt/node-tools/node_modules/playwright').chromium; }
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  const page = await browser.newPage({ viewport: { width: W * 2, height: W * 2 }, deviceScaleFactor: 1 });
  for (const f of flags) {
    const svg = fs.readFileSync(cachePath(f));
    const hash = sha1(svg);
    const out = path.join(OUT, idOf(f) + '.webp');
    if (f.sha1 && f.sha1 !== hash && fs.existsSync(out) && !FORCE) {
      // Same name on Commons, other content: somebody redrew the file, or the
      // flag changed. Never accepted silently.
      changed.push(f.code);
      continue;
    }
    if (!FORCE && f.sha1 === hash && fs.existsSync(out) && f.w && f.h) continue;
    await page.setContent(`<body style="margin:0;background:transparent"><img id="i" src="data:image/svg+xml;base64,${svg.toString('base64')}">`);
    const [nw, nh] = await page.evaluate(async () => { const i = document.getElementById('i'); await i.decode(); return [i.naturalWidth, i.naturalHeight]; });
    if (!nw || !nh) die(`${f.code}: Chromium could not read ${f.file}`);
    const h2 = Math.round(W * 2 * nh / nw);
    await page.setViewportSize({ width: W * 2, height: h2 });
    await page.evaluate(([w, h]) => { document.getElementById('i').style.cssText = `display:block;width:${w}px;height:${h}px`; }, [W * 2, h2]);
    const png = path.join(CACHE, f.code + '.png');
    await page.screenshot({ path: png, omitBackground: true, clip: { x: 0, y: 0, width: W * 2, height: h2 } });
    // Share of the picture that is see-through. A rectangle's is 0, or a few
    // hairlines where two shapes of the SVG meet (under 0.1%): flattened on
    // white. Ohio's swallowtail leaves a quarter of the box empty and keeps it.
    const clear = parseFloat(execFileSync('convert', [png, '-alpha', 'extract', '-negate', '-format', '%[fx:mean]', 'info:'], { encoding: 'utf8' }));
    const opaque = clear < 0.01;
    const h = Math.round(h2 / 2);
    execFileSync('convert', [png, ...(opaque ? ['-background', 'white', '-alpha', 'remove', '-alpha', 'off'] : []), '-resize', `${W}x${h}!`, '-quality', '82', '-define', 'webp:method=6', out]);
    fs.unlinkSync(png);
    f.w = W; f.h = h; f.sha1 = hash; f.opaque = opaque; f.bytes = fs.statSync(out).size;
    drawn++;
  }
  await browser.close();
  // Images no flag of the list uses any more (an earlier "v").
  const keep = new Set(flags.map((f) => idOf(f) + '.webp'));
  let removed = 0;
  for (const name of fs.readdirSync(OUT)) if (name.endsWith('.webp') && !keep.has(name)) { fs.unlinkSync(path.join(OUT, name)); removed++; }
  console.log(`images: ${fetched} downloaded, ${drawn} drawn, ${removed} old removed, ${flags.length} in img/flags/`);
  if (changed.length) {
    console.log(`\nThe Commons file changed since it was drawn for: ${changed.join(', ')}.`);
    console.log('Look at tmp/flags-cache/, check the state\'s own source, then bump "v" on those lines (or --force to accept as is) and run again.');
    process.exitCode = 2;
  }
}

// One flag per line, with spaces, so a line stays easy to edit by hand.
function ser(v) {
  if (Array.isArray(v)) return '[' + v.map(ser).join(', ') + ']';
  if (v && typeof v === 'object') return '{' + Object.entries(v).map(([k, x]) => JSON.stringify(k) + ': ' + ser(x)).join(', ') + '}';
  return JSON.stringify(v);
}
function saveList() {
  const out = ['{', '  "_about": ' + ser(list._about) + ',', `  "width": ${list.width},`, '  "easy": ' + ser(list.easy) + ',', '  "lookalikes": ['];
  list.lookalikes.forEach((g, i) => out.push('    ' + ser(g) + (i < list.lookalikes.length - 1 ? ',' : '')));
  out.push('  ],', '  "flags": [');
  flags.forEach((f, i) => out.push('    ' + ser(f) + (i < flags.length - 1 ? ',' : '')));
  out.push('  ]', '}', '');
  fs.writeFileSync(LIST, out.join('\n'));
}

// ---- What is written from the list ----------------------------------------
function credits() {
  const total = flags.reduce((n, f) => n + (f.bytes || 0), 0);
  const rows = flags.map((f) => {
    const n = stateById[f.code].names.en;
    return `| ${n} | [${f.file}](${commonsPage(f.file)}) | ${f.licence} | [${f.law}](${f.source}) | ${f.checked}, ${f.how} | ${idOf(f)}.webp, ${f.w}x${f.h}, ${f.bytes} bytes |`;
  });
  return [
    '# State flags: sources and licences', '',
    `The 50 images in this folder are the current official state flags, each drawn from a Wikimedia Commons SVG and stored as one WebP ${W} px wide (${total} bytes in all). They are used by the State Flags game (/play/state-flags/, /fr/play/state-flags/, /es/play/state-flags/) and by the three flags articles.`, '',
    'This file is written by `node scripts/play/build-flags.cjs` from `scripts/play/flags.json`. Do not edit it by hand: edit the list and run the script.', '',
    'Licence: the Commons licence tags of each file, as read on the file\'s Commons page on the date given. A flag in the public domain as a work can still be protected as an insignia: Commons marks all 50 with its "insignia" notice, which is about official use, not copyright.', '',
    'Current flag: the state\'s own page or statute that describes the flag in force, and how it was read on that date ("fetched": the page itself; "search index": the page refused automated readers and its text was read through a search engine\'s copy).', '',
    'File names say nothing about the state on purpose: the game shows the image before the answer.', '',
    '| State | Commons file | Licence | Current flag: source | Checked | Image |',
    '|---|---|---|---|---|---|',
    ...rows, '',
  ].join('\n');
}

function gameData(lang) {
  const F = {};
  for (const f of flags) F[f.code] = [idOf(f), f.w, f.h, f.desc[lang], f.opaque ? 1 : 0];
  const R = {};
  for (const s of states) R[s.id] = s.region[0];
  return '/* flags-data: written by scripts/play/build-flags.cjs from scripts/play/flags.json. Do not edit here. */\n' +
    `    const FLAGS = ${JSON.stringify(F)};\n` +
    `    const EASY = ${JSON.stringify(list.easy)};\n` +
    `    const LOOK = ${JSON.stringify(list.lookalikes)};\n` +
    `    const REGION = ${JSON.stringify(R)};\n` +
    '    /* /flags-data */';
}

function slug(code) { return stateById[code].names.en.toLowerCase().replace(/ /g, '-'); }
function gallery(lang) {
  const g = GALLERY[lang];
  const items = flags.map((f) => {
    const n = stateById[f.code].names[lang];
    const href = g.link(slug(f.code));
    if (href && !fs.existsSync(path.join(ROOT, href, 'index.html'))) die(`gallery ${lang}: ${href} does not exist`);
    const img = `<span class="fb"><img${f.opaque ? '' : ' class="nb"'} src="/img/flags/${idOf(f)}.webp" width="${f.w}" height="${f.h}" loading="lazy" decoding="async" alt="${esc(g.alt(n))}" data-flag="${f.code}"></span>`;
    const inner = `${img}<span>${esc(n)}</span>`;
    return `      <li>${href ? `<a href="${href}">${inner}</a>` : inner}</li>`;
  });
  return ['<!-- state-flags-gallery -->',
    `    <h2 id="all-50-flags">${g.h2}</h2>`,
    `    <p>${g.p}</p>`,
    `    <style>${GALLERY_CSS}</style>`,
    '    <ul class="flag-grid">', ...items, '    </ul>',
    `    <p class="flag-credit">${g.credit}</p>`,
    '    <!-- /state-flags-gallery -->'].join('\n');
}

// Every <img ... data-flag="XX"> of a page: src, width and height from the list.
function syncImgs(html, where) {
  let n = 0;
  const out = html.replace(/<img\b[^>]*\bdata-flag="([A-Z]{2})"[^>]*>/g, (tag, code) => {
    const f = flags.find((x) => x.code === code);
    if (!f) die(`${where}: data-flag="${code}" is not a state`);
    n++;
    return tag.replace(/\bsrc="[^"]*"/, `src="/img/flags/${idOf(f)}.webp"`)
      .replace(/\bwidth="[^"]*"/, `width="${f.w}"`).replace(/\bheight="[^"]*"/, `height="${f.h}"`);
  });
  return [out, n];
}
function between(html, open, close, block, where) {
  const i = html.indexOf(open), j = html.indexOf(close);
  if (i < 0 || j < i) die(`${where}: markers ${open} ... ${close} not found`);
  return html.slice(0, i) + block + html.slice(j + close.length);
}

function outputs() {
  const files = {};
  files['img/flags/CREDITS.md'] = credits();
  for (const [lang, rel] of Object.entries(GAME_PAGES)) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    files[rel] = between(src, '/* flags-data', '/* /flags-data */', gameData(lang), rel);
  }
  let imgs = 0;
  for (const [lang, rel] of Object.entries(ARTICLES)) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    const [synced, n] = syncImgs(between(src, '<!-- state-flags-gallery -->', '<!-- /state-flags-gallery -->', gallery(lang), rel), rel);
    if (n < 50) die(`${rel}: ${n} flag images, expected at least the 50 of the gallery`);
    imgs += n;
    files[rel] = synced;
  }
  for (const [rel, text] of Object.entries(files)) if (rel.endsWith('.md') && DASH.test(text)) die(`${rel}: unicode dash`);
  return [files, imgs];
}

// Width x height read from the WebP header itself: the deploy's runner has no
// ImageMagick, and --check runs there.
function webpSize(file) {
  const b = fs.readFileSync(file);
  if (b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WEBP') return 'not a WebP';
  const kind = b.toString('ascii', 12, 16);
  if (kind === 'VP8X') return `${1 + b.readUIntLE(24, 3)}x${1 + b.readUIntLE(27, 3)}`;
  if (kind === 'VP8 ') return `${b.readUInt16LE(26) & 0x3fff}x${b.readUInt16LE(28) & 0x3fff}`;
  if (kind === 'VP8L') { const v = b.readUInt32LE(21); return `${(v & 0x3fff) + 1}x${((v >> 14) & 0x3fff) + 1}`; }
  return 'unknown WebP chunk ' + kind;
}

(async () => {
  if (!CHECK && !PAGES_ONLY) { await images(); saveList(); }
  const missing = flags.filter((f) => !f.w || !f.h || !fs.existsSync(path.join(OUT, idOf(f) + '.webp')));
  if (missing.length) die(`no image for ${missing.map((f) => f.code).join(', ')}: run without --check or --pages`);
  for (const f of flags) {
    const dim = webpSize(path.join(OUT, idOf(f) + '.webp'));
    if (dim !== `${f.w}x${f.h}`) die(`${f.code}: the image is ${dim}, the list says ${f.w}x${f.h}`);
    f.bytes = fs.statSync(path.join(OUT, idOf(f) + '.webp')).size;
  }
  const stray = fs.readdirSync(OUT).filter((n) => n.endsWith('.webp') && !flags.some((f) => idOf(f) + '.webp' === n));
  if (stray.length) die(`img/flags/ holds images no flag uses: ${stray.join(', ')}`);
  const [files, imgs] = outputs();
  let stale = 0;
  for (const [rel, text] of Object.entries(files)) {
    const p = path.join(ROOT, rel);
    const old = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null;
    if (old === text) continue;
    stale++;
    if (CHECK) console.error(`out of step: ${rel}`); else fs.writeFileSync(p, text);
  }
  const total = flags.reduce((n, f) => n + f.bytes, 0);
  console.log(`build-flags: ${flags.length} flags, ${total} bytes of images, ${imgs} article images, ${Object.keys(files).length} files ${CHECK ? 'checked' : 'in step'}${stale ? `, ${stale} ${CHECK ? 'out of step' : 'rewritten'}` : ''}`);
  if (CHECK && stale) process.exit(1);
})().catch((e) => die(e.stack || e.message));
