const CONFIG = {
  // Cache-buster for the JSON files under /data/. Those are fetched at runtime,
  // so without a version query a returning player keeps the copy their browser
  // cached and never sees updated translations or state data. Bump on edit.
  DATA_VERSION: '13',

  // Version of js/search.js, loaded on the first use of the search button.
  // The search index (data/search-<lang>.json) follows DATA_VERSION.
  SEARCH_VERSION: '1',

  // Version of js/progress.js ("Your progress"), loaded when the panel is
  // first opened, from the site menu or from the daily game's stats.
  PROGRESS_VERSION: '1',

  // Global feature flags
  ADS_ENABLED: false,                // false → no ads rendered. Toggle to true once AdSense approves + slot IDs are pasted into placeholders. See /ADS-ACTIVATION.md
  ADSENSE_PUBLISHER_ID: 'ca-pub-1481624152917622',  // real publisher ID (June 2026). Site verification snippet is in <head> of the 3 homepages.

  // Cloudflare Web Analytics token (server-side, complements GA4)
  // Get it at https://dash.cloudflare.com/?to=/:account/web-analytics
  // Paste the token from data-cf-beacon='{"token":"XXX"}' here, then commit + push.
  CF_ANALYTICS_TOKEN: '9aaf696fd1464b2191238f4787ceca5c',

  // Ahrefs Web Analytics, free, complements CF Analytics with SEO referrer data
  // (Google query keywords, backlink-driven traffic, etc.).
  // Get the data-key at https://app.ahrefs.com/web-analytics
  AHREFS_KEY: '2EFX1+9bkFd8gDk9CVLD4A',

  // Microsoft Clarity, free session replays + heatmaps + scroll maps.
  // Shows WHERE users click/rage-click and how far they scroll. Get the ID
  // at https://clarity.microsoft.com (project settings → tracking code).
  CLARITY_ID: 'wxvtsnx9h8',

  // The dev panel (#admin) asks /api/admin/verify, which checks the admin API
  // key on the server. No password hash ships to the browser any more.

  // i18n + storage
  DEFAULT_LANG: 'en',
  SUPPORTED_LANGS: ['en', 'fr', 'es'],
  GAME_NAME: 'Statedoku',
  VERSION: '1.0.0',
  STORAGE_KEY: 'statedoku_v1',
};

// 
// Cloudflare Web Analytics auto-loader.
// Injects the beacon only if a valid token is set.
// Skips /admin/* paths (internal dashboard pollutes stats) and localhost dev.
// 
(function() {
  const tok = CONFIG.CF_ANALYTICS_TOKEN;
  if (!tok || tok.startsWith('INSERT_')) return;

  // Skip admin pages, they're internal tooling, not real traffic.
  if (location.pathname.startsWith('/admin/') || location.pathname.startsWith('/admin')) return;

  // Skip local dev (localhost / 127.0.0.1 / *.local / file://).
  const host = location.hostname;
  if (host === 'localhost' || host === '127.0.0.1' || host.endsWith('.local') || location.protocol === 'file:') return;

  const s = document.createElement('script');
  s.defer = true;
  s.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  s.setAttribute('data-cf-beacon', JSON.stringify({ token: tok }));
  (document.head || document.documentElement).appendChild(s);
})();

// 
// Ahrefs Web Analytics auto-loader.
// Provides search-referrer + backlink-driven traffic data that CF doesn't.
// Same skip rules: no admin, no localhost.
// 
(function() {
  const key = CONFIG.AHREFS_KEY;
  if (!key || key.startsWith('INSERT_')) return;

  // Skip admin pages, internal tooling, shouldn't inflate SEO stats.
  if (location.pathname.startsWith('/admin/') || location.pathname.startsWith('/admin')) return;

  // Skip local dev.
  const host = location.hostname;
  if (host === 'localhost' || host === '127.0.0.1' || host.endsWith('.local') || location.protocol === 'file:') return;

  // Skip if the page already includes the Ahrefs inline snippet (home pages do
  // this so the Ahrefs install verifier finds the script in raw HTML).
  if (document.querySelector('script[src*="analytics.ahrefs.com"]')) return;

  const s = document.createElement('script');
  s.async = true;
  s.src = 'https://analytics.ahrefs.com/analytics.js';
  s.setAttribute('data-key', key);
  (document.head || document.documentElement).appendChild(s);
})();

//
// Consent (29 October 2026). Google Analytics and Microsoft Clarity set
// cookies, so under the CNIL rules that bind a publisher based in France they
// load only after the visitor accepts. Cloudflare Web Analytics, Ahrefs Web
// Analytics and the game's own counts (/api/events) set none and run for
// everyone: they are the complete count, GA4 only sees those who accepted.
// The choice is kept six months, then asked again. Refusing is one click, as
// is accepting, and the "Cookies" link added to every footer reopens it.
// The inline GA block in each page's <head> reads the same key and loads
// gtag.js only when it says yes.
//
const Consent = (() => {
  const KEY = 'statedoku_consent';
  const TTL = 182 * 86400000;
  const GA_ID = 'G-P7ZBQNYLS4';
  const TEXT = {
    en: { msg: 'Statedoku would like to use Google Analytics and Microsoft Clarity to see how the site is used. Both set cookies. Everything works the same either way.',
          yes: 'Accept', no: 'Decline', more: 'Privacy', link: 'Cookies', priv: '/privacy/' },
    fr: { msg: "Statedoku aimerait utiliser Google Analytics et Microsoft Clarity pour voir comment le site est utilisé. Tous deux déposent des cookies. Tout fonctionne pareil dans les deux cas.",
          yes: 'Accepter', no: 'Refuser', more: 'Confidentialité', link: 'Cookies', priv: '/fr/privacy/' },
    es: { msg: 'A Statedoku le gustaría usar Google Analytics y Microsoft Clarity para ver cómo se usa el sitio. Ambos usan cookies. Todo funciona igual en los dos casos.',
          yes: 'Aceptar', no: 'Rechazar', more: 'Privacidad', link: 'Cookies', priv: '/es/privacy/' },
  };

  function _skip() {
    const host = location.hostname;
    return location.pathname.startsWith('/admin') || host === 'localhost' || host === '127.0.0.1' ||
      host.endsWith('.local') || location.protocol === 'file:';
  }
  function get() {
    try {
      const c = JSON.parse(localStorage.getItem(KEY) || 'null');
      return c && (c.v === 'yes' || c.v === 'no') && Date.now() - c.t < TTL ? c.v : null;
    } catch (e) { return null; }
  }
  function _save(v) {
    try { localStorage.setItem(KEY, JSON.stringify({ v, t: Date.now() })); } catch (e) {}
  }

  function _loadAnalytics() {
    if (_skip()) return;
    if (!document.querySelector('script[src*="googletagmanager.com/gtag/js"]') && typeof window.gtag === 'function') {
      const g = document.createElement('script');
      g.async = true;
      g.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
      document.head.appendChild(g);
    }
    const id = CONFIG.CLARITY_ID;
    if (id && !window.clarity) {
      (function (c, l, a, r) {
        c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); };
        const t = l.createElement(r); t.async = 1; t.src = 'https://www.clarity.ms/tag/' + id + '?ref=bwt';
        const y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y);
      })(window, document, 'clarity', 'script');
      window.clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' });
    }
  }

  // Cookies already set by a past acceptance go with a refusal.
  function _clearCookies() {
    const host = location.hostname.replace(/^www\./, '');
    document.cookie.split(';').map(c => c.split('=')[0].trim())
      .filter(n => /^(_ga|_gid|_gat|_clck|_clsk|CLID|MUID)/.test(n))
      .forEach(n => {
        ['', '; domain=' + host, '; domain=.' + host].forEach(d => {
          document.cookie = n + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' + d;
        });
      });
  }

  function _style() {
    if (document.getElementById('consent-style')) return;
    const s = document.createElement('style');
    s.id = 'consent-style';
    s.textContent =
      '#consent{position:fixed;left:12px;right:12px;bottom:12px;z-index:2147483000;max-width:560px;margin:0 auto;' +
      'background:#fff;color:#1C232D;border:2px solid #1C232D;border-radius:4px;padding:12px 14px;' +
      'font:500 0.82rem/1.45 Inter,system-ui,sans-serif;box-shadow:0 6px 24px rgba(15,33,71,.18)}' +
      '#consent p{margin:0 0 10px}#consent .cs-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}' +
      '#consent button{font:700 0.85rem/1 Inter,system-ui,sans-serif;padding:10px 16px;border-radius:2px;cursor:pointer;' +
      'border:1.5px solid #0F2147;background:#fff;color:#0F2147;min-width:96px}' +
      '#consent button.cs-yes{background:#0F2147;color:#fff}' +
      '#consent a{color:#0F2147;margin-left:auto;font-size:0.8rem;padding:8px 4px}' +
      '#consent button:focus-visible,#consent a:focus-visible{outline:3px solid #F59E0B;outline-offset:2px}' +
      // The daily game's state picker is fixed at the bottom too: while it is
      // open the banner steps aside, or a new visitor types into a hidden box.
      'body:has(#search-panel.open) #consent{display:none}';
    document.head.appendChild(s);
  }

  function open() {
    if (_skip() || document.getElementById('consent')) return;
    const lang = (document.documentElement.lang || 'en').slice(0, 2);
    const T = TEXT[lang] || TEXT.en;
    _style();
    const box = document.createElement('div');
    box.id = 'consent';
    box.setAttribute('role', 'region');
    box.setAttribute('aria-label', T.link);
    const p = document.createElement('p');
    p.textContent = T.msg;
    const row = document.createElement('div');
    row.className = 'cs-row';
    const no = document.createElement('button');
    no.type = 'button'; no.className = 'cs-no'; no.textContent = T.no;
    const yes = document.createElement('button');
    yes.type = 'button'; yes.className = 'cs-yes'; yes.textContent = T.yes;
    const more = document.createElement('a');
    more.href = T.priv; more.textContent = T.more;
    row.append(no, yes, more);
    box.append(p, row);
    document.body.appendChild(box);
    const was = get();
    no.addEventListener('click', () => {
      _save('no'); box.remove(); _clearCookies();
      if (was === 'yes') location.reload();   // unloads the scripts already running
    });
    yes.addEventListener('click', () => { _save('yes'); box.remove(); _loadAnalytics(); });
  }

  // A "Cookies" link at the end of every footer reopens the choice.
  function _footerLink() {
    const foot = document.querySelector('footer');
    if (!foot || foot.querySelector('.consent-link')) return;
    const lang = (document.documentElement.lang || 'en').slice(0, 2);
    const a = document.createElement('a');
    a.href = '#cookies'; a.className = 'consent-link'; a.textContent = (TEXT[lang] || TEXT.en).link;
    a.addEventListener('click', e => { e.preventDefault(); open(); });
    const line = foot.querySelector('.foot-links');
    if (line) { line.append(' · ', a); return; }
    const p = document.createElement('p');
    p.style.margin = '8px 0 0';
    p.appendChild(a);
    foot.appendChild(p);
  }

  function init() {
    if (_skip()) return;
    const v = get();
    if (v === 'yes') _loadAnalytics();
    else if (v === null) open();
    _footerLink();
    if (location.hash === '#cookies') open();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  return { get, open };
})();

// A shared or archive grid (?date=) keeps its date when the player switches
// language: the homepages' language links are plain /, /fr/ and /es/.
(function () {
  const q = new URLSearchParams(location.search).get('date');
  if (!q || !/^\d{4}-\d{2}-\d{2}$/.test(q)) return;
  const go = () => document.querySelectorAll('a.lang-btn[href]').forEach(a => {
    const u = new URL(a.getAttribute('href'), location.origin);
    if (u.origin === location.origin && /^\/(fr\/|es\/)?$/.test(u.pathname)) { u.searchParams.set('date', q); a.setAttribute('href', u.pathname + u.search); }
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();

// 
// Helper: send a custom event to Cloudflare Web Analytics.
// Usage: window.cfTrack('puzzle_completed', { won: true, mistakes: 1 });
// Properties are stringified into a single label for CF's custom event slot.
// Safe to call even if the beacon hasn't loaded (no-ops).
// 
window.cfTrack = function cfTrack(name, props) {
  try {
    if (location.pathname.startsWith('/admin/')) return; // never track admin
    const beam = window.__cfBeacon || (window.cloudflare && window.cloudflare.beam);
    const label = props ? `${name}|${Object.entries(props).map(([k, v]) => `${k}=${v}`).join('&')}` : name;
    if (beam) {
      beam(label);
      return;
    }
    // Fallback: queue until beacon loads. CF's beacon picks up window.__cfBeacon if defined.
    (window.__cfQueue = window.__cfQueue || []).push(label);
  } catch (_) { /* swallow */ }
};

//
// "Your progress": a panel built from what the browser already keeps (the
// daily streak, the grids solved, the best score in each game). Its code is
// js/progress.js, fetched on the first opening, as the search is. The site
// menu below and the stats of the daily game both call this.
//
window.openProgress = (() => {
  let loading = null;
  return function openProgress() {
    if (window.SDProgress) { window.SDProgress.open(); return; }
    if (!loading) {
      loading = new Promise((ok, ko) => {
        const s = document.createElement('script');
        s.src = '/js/progress.js?v=' + CONFIG.PROGRESS_VERSION;
        s.onload = ok; s.onerror = () => { loading = null; s.remove(); ko(); };
        document.head.appendChild(s);
      });
    }
    loading.then(() => window.SDProgress.open(), () => {});
  };
})();

//
// Site chrome for every page but the game screens (7 December 2026). The
// header held the logo and one link back, on 661 pages, with no search, no
// way to another section and, on the articles and state pages, no way to the
// same page in another language. Done here, not in the markup, so that 2,000
// files keep their text (and their dates), and a page written tomorrow gets
// it without knowing. This script is the last thing in <body>, so the header
// and the article are already parsed when it runs.
//
//   - a "skip to content" link, first thing a keyboard reaches;
//   - a search button (js/search.js and data/search-<lang>.json load on the
//     first use; "/" opens it too, except on the games, which use the keys);
//   - the sections, in a row on a wide screen and behind a menu button on a
//     phone, and the languages this page exists in, read from its hreflang;
//   - on the reading pages: "On this page", a folded list of the sections of
//     a long article; tables that fit a phone more often, and say so when
//     they still scroll sideways.
//
// The homepages (body.home) are the game alone and get none of it.
//
const Site = (() => {
  const P = location.pathname;
  if (!document.body || document.body.classList.contains('home')) return {};
  if (/^\/admin|\/widgets\//.test(P)) return {};
  const header = document.querySelector('body > header');
  const lang = (document.documentElement.lang || 'en').slice(0, 2);
  const L = lang === 'fr' || lang === 'es' ? lang : 'en';
  const isGame = /^\/((fr|es)\/)?play\/./.test(P);
  const isReading = /^\/((fr|es)\/)?(learn|states|regions|cities|facts|quiz|faq|press|api)\//.test(P);
  const T = {
    en: { skip: 'Skip to content', search: 'Search', menu: 'Menu', toc: 'On this page', scroll: 'Table, scrolls sideways', progress: 'Your progress',
          langs: 'Languages', nav: [['/', "Today's puzzle"], ['/play/', 'Games'], ['/states/', 'States'], ['/learn/', 'Learn']],
          more: [['/regions/', 'Regions'], ['/archive/', 'Puzzle archive'], ['/faq/', 'FAQ']] },
    fr: { skip: 'Aller au contenu', search: 'Rechercher', menu: 'Menu', toc: 'Sur cette page', scroll: 'Tableau, défile sur le côté', progress: 'Ta progression',
          langs: 'Langues', nav: [['/fr/', 'Puzzle du jour'], ['/fr/play/', 'Jeux'], ['/fr/learn/', 'Apprendre']],
          more: [['/states/', 'Les 50 États (en anglais)'], ['/fr/archive/', 'Archives'], ['/fr/faq/', 'FAQ']] },
    es: { skip: 'Saltar al contenido', search: 'Buscar', menu: 'Menú', toc: 'En esta página', scroll: 'Tabla, se desplaza hacia un lado', progress: 'Tu progreso',
          langs: 'Idiomas', nav: [['/es/', 'Puzzle de hoy'], ['/es/play/', 'Juegos'], ['/es/states/', 'Estados'], ['/es/learn/', 'Aprender']],
          more: [['/es/archive/', 'Archivo'], ['/es/faq/', 'FAQ']] },
  }[L];
  const LANG_NAME = { en: 'English', fr: 'Français', es: 'Español' };

  const css = document.createElement('style');
  css.id = 'sd-style';
  css.textContent =
    '.sd-skip{position:absolute;left:8px;top:-80px;z-index:2147482000;background:#0F2147;color:#fff;padding:12px 16px;border-radius:4px;font:700 .9rem/1 Inter,system-ui,sans-serif;text-decoration:none}' +
    '.sd-skip:focus{top:8px;outline:3px solid #F59E0B;outline-offset:2px}' +
    'header .sd-btn{width:40px;height:40px;flex:0 0 auto;border:0;padding:0;background:transparent;color:#0F2147;border-radius:8px;display:inline-flex;align-items:center;justify-content:center;cursor:pointer}' +
    'header .sd-btn:hover{background:#F1F5F9}' +
    'header .sd-btn svg{width:21px;height:21px}' +
    'header .sd-btn:focus-visible,.sd-nav a:focus-visible,.sd-langs a:focus-visible,.sd-panel a:focus-visible,.sd-toc summary:focus-visible,.sd-toc a:focus-visible{outline:3px solid #F59E0B;outline-offset:2px}' +
    'header .nav-actions{gap:4px;min-width:0}' +
    'header .nav-actions>a{padding:11px 6px;margin-right:0!important;white-space:nowrap}' +
    'header .lang-btn{padding:12px 6px}' +
    '.sd-nav,.sd-langs{display:none;align-items:center}' +
    '.sd-nav a{color:#0F2147;text-decoration:none;font:700 .88rem/1 Inter,system-ui,sans-serif;padding:12px 10px;border-radius:8px;white-space:nowrap}' +
    '.sd-nav a:hover,.sd-nav button:hover,.sd-panel button:hover{background:#F1F5F9}' +
    '.sd-nav button{border:0;background:transparent;cursor:pointer;color:#0F2147;font:700 .88rem/1 Inter,system-ui,sans-serif;padding:12px 10px;border-radius:8px;white-space:nowrap}' +
    '.sd-panel button{display:block;width:100%;border:0;background:transparent;cursor:pointer;text-align:left;padding:13px 14px;border-radius:8px;color:#0F2147;font:700 .95rem/1.2 Inter,system-ui,sans-serif}' +
    '.sd-nav button:focus-visible,.sd-panel button:focus-visible{outline:3px solid #F59E0B;outline-offset:2px}' +
    '.sd-nav a[aria-current]{box-shadow:inset 0 -3px 0 #DC2626;border-radius:0}' +
    '.sd-langs{margin-left:6px;padding-left:8px;border-left:1px solid #DCE2EA}' +
    '.sd-langs a{color:#525252;text-decoration:none;font:600 .74rem/1 Inter,system-ui,sans-serif;letter-spacing:.08em;padding:12px 6px}' +
    '.sd-langs a:hover{color:#0F2147}' +
    '.sd-langs a[aria-current]{color:#0F2147;text-decoration:underline;text-underline-offset:5px}' +
    '.sd-panel{display:none;position:absolute;top:100%;right:8px;margin-top:6px;min-width:230px;max-width:calc(100vw - 16px);max-height:calc(100dvh - 80px);overflow-y:auto;' +
    'background:#fff;border:1px solid #C9D2DE;border-radius:10px;box-shadow:0 12px 32px rgba(15,33,71,.18);padding:6px;z-index:30}' +
    '.sd-panel.open{display:block}' +
    '.sd-panel a{display:block;padding:13px 14px;border-radius:8px;color:#0F2147;text-decoration:none;font:700 .95rem/1.2 Inter,system-ui,sans-serif}' +
    '.sd-panel a:hover{background:#F1F5F9}' +
    '.sd-panel a[aria-current]{box-shadow:inset 3px 0 0 #DC2626}' +
    '.sd-panel hr{border:0;border-top:1px solid #E5E5E5;margin:6px 8px}' +
    '.sd-panel .sd-p-langs{display:flex;gap:4px;padding:2px 6px}' +
    '.sd-panel .sd-p-langs a{font-weight:600;font-size:.88rem;color:#525252;padding:11px 8px}' +
    '.sd-panel .sd-p-langs a[aria-current]{color:#0F2147;box-shadow:none;text-decoration:underline;text-underline-offset:5px}' +
    '@media (min-width:900px){.sd-nav,.sd-langs{display:flex}header .sd-menu-btn,header .sd-back,.sd-panel{display:none!important}}' +
    '@media (max-width:899px){header.sd-tight .sd-back,header.sd-tight .lang-switcher{display:none}}' +
    '.sd-toc{margin:22px 0 8px;border:1px solid #DCE2EA;border-radius:10px;background:#fff;font-size:.95rem;line-height:1.4;text-align:left}' +
    '.sd-toc summary{cursor:pointer;padding:13px 16px;font-weight:700;color:#0F2147;list-style:none;display:flex;justify-content:space-between;align-items:center;gap:12px;border-radius:10px}' +
    '.sd-toc summary::-webkit-details-marker{display:none}' +
    '.sd-toc summary::after{content:"+";font-weight:800;color:#B45309;font-size:1.15rem;line-height:1}' +
    '.sd-toc details[open] summary::after{transform:rotate(45deg)}' +
    '.sd-toc ol{margin:0;padding:0 16px 10px 38px}' +
    '.sd-toc li{margin:0;padding:0}' +
    '.sd-toc a{display:block;padding:7px 0;color:#0F2147;text-decoration:none;font-weight:600}' +
    '.sd-toc a:hover{text-decoration:underline}' +
    'main h2[id],main h3[id]{scroll-margin-top:72px}' +
    'footer a{min-width:24px;text-align:center}' +
    'main[tabindex="-1"]:focus{outline:0}' +
    '@media (max-width:600px){.sd-reading main table:not(.sc) th,.sd-reading main table:not(.sc) td{padding:8px 6px;font-size:.86rem;line-height:1.4}' +
    '.sd-reading main table:not(.sc) th{font-size:.74rem;letter-spacing:.02em}' +
    '.sd-reading main .tbl-scroll{overflow:visible}.sd-reading main table.sd-bleed{width:auto;max-width:none;margin-left:-14px;margin-right:-14px}}' +
    'main table.sd-wide{background:linear-gradient(to right,#FAFAF9 40%,rgba(250,250,249,0)) 0 0/36px 100% no-repeat local,' +
    'linear-gradient(to left,#FAFAF9 40%,rgba(250,250,249,0)) 100% 0/36px 100% no-repeat local,' +
    'linear-gradient(to right,rgba(15,33,71,.22),rgba(15,33,71,0)) 0 0/10px 100% no-repeat scroll,' +
    'linear-gradient(to left,rgba(15,33,71,.22),rgba(15,33,71,0)) 100% 0/10px 100% no-repeat scroll}' +
    'main table.sd-wide:focus-visible{outline:3px solid #F59E0B;outline-offset:2px}' +
    'th .sd-sort{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:4px;min-height:24px;font:inherit;color:inherit;letter-spacing:inherit;text-transform:inherit;text-align:inherit}' +
    'th .sd-sort::after{content:"";flex:0 0 auto;width:0;height:0;border-left:4px solid transparent;border-right:4px solid transparent;border-top:5px solid currentColor;opacity:.35}' +
    'th[aria-sort] .sd-sort::after{opacity:1}' +
    '@media (max-width:600px){th:not([aria-sort]) .sd-sort::after{display:none}}' +
    'th[aria-sort="ascending"] .sd-sort::after{border-top:0;border-bottom:5px solid currentColor}' +
    'th .sd-sort:hover{text-decoration:underline}' +
    'th .sd-sort:focus-visible{outline:3px solid #F59E0B;outline-offset:2px}' +
    '@media print{.sd-skip,.sd-toc,.sd-panel,header .sd-btn,.sd-nav,.sd-langs,th .sd-sort::after{display:none!important}}';
  document.head.appendChild(css);
  if (isReading) document.body.classList.add('sd-reading');

  const el = (tag, attrs, text) => {
    const n = document.createElement(tag);
    for (const k in attrs || {}) n.setAttribute(k, attrs[k]);
    if (text) n.textContent = text;
    return n;
  };
  const here = href => href === P;

  // Skip link.
  const main = document.querySelector('main');
  if (main && header) {
    if (!main.id) main.id = 'main-content';
    const skip = el('a', { href: '#' + main.id, class: 'sd-skip' }, T.skip);
    // main takes focus only for the jump: left focusable, a click anywhere in
    // a game would move focus to it.
    skip.addEventListener('click', e => {
      e.preventDefault();
      main.setAttribute('tabindex', '-1');
      main.focus({ preventScroll: true });
      main.scrollIntoView();
      main.addEventListener('blur', () => main.removeAttribute('tabindex'), { once: true });
    });
    document.body.insertBefore(skip, document.body.firstChild);
  }

  // Search, loaded on first use.
  let searchLoading = null;
  function openSearch() {
    if (window.SiteSearch) { window.SiteSearch.open(); return; }
    if (!searchLoading) {
      searchLoading = new Promise((ok, ko) => {
        const s = document.createElement('script');
        s.src = '/js/search.js?v=' + CONFIG.SEARCH_VERSION;
        s.onload = ok; s.onerror = () => { searchLoading = null; ko(); };
        document.head.appendChild(s);
      });
    }
    searchLoading.then(() => window.SiteSearch.open(), () => {});
  }

  // The languages this page exists in, from its own hreflang links.
  function alternates() {
    const out = [];
    ['en', 'fr', 'es'].forEach(l => {
      const link = document.querySelector('link[rel="alternate"][hreflang="' + l + '"]');
      if (!link) return;
      try {
        const u = new URL(link.getAttribute('href'), location.origin);
        out.push([l, u.pathname]);
      } catch (e) {}
    });
    return out.length > 1 && out.some(a => a[0] === L) ? out : [];
  }

  if (header) {
    let nav = header.querySelector('.nav-actions');
    if (!nav) { nav = el('nav', { class: 'nav-actions' }); header.appendChild(nav); }
    const back = [...nav.children].find(a => a.tagName === 'A' && /^\s*\u2190/.test(a.textContent));
    if (back) back.classList.add('sd-back');
    const alts = nav.querySelector('.lang-switcher') ? [] : alternates();

    const row = el('div', { class: 'sd-nav' });
    T.nav.forEach(([href, label]) => {
      const a = el('a', { href }, label);
      if (here(href)) a.setAttribute('aria-current', 'page');
      row.appendChild(a);
    });
    // "Your progress" opens a dialog, so it is a button, after the links.
    const pgRow = el('button', { type: 'button', class: 'sd-progress-btn', 'aria-haspopup': 'dialog' }, T.progress);
    pgRow.addEventListener('click', () => window.openProgress());
    row.appendChild(pgRow);
    nav.appendChild(row);

    const sb = el('button', { type: 'button', class: 'sd-btn sd-search-btn', 'aria-label': T.search, title: T.search, 'aria-haspopup': 'dialog' });
    sb.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';
    sb.addEventListener('click', openSearch);
    nav.appendChild(sb);

    if (alts.length) {
      const ls = el('div', { class: 'sd-langs', role: 'group', 'aria-label': T.langs });
      alts.forEach(([l, href]) => {
        const a = el('a', { href, lang: l, hreflang: l, title: LANG_NAME[l] }, l.toUpperCase());
        if (l === L) a.setAttribute('aria-current', 'true');
        ls.appendChild(a);
      });
      nav.appendChild(ls);
    }

    const mb = el('button', { type: 'button', class: 'sd-btn sd-menu-btn', 'aria-label': T.menu, title: T.menu, 'aria-expanded': 'false', 'aria-controls': 'sd-panel' });
    mb.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
    nav.appendChild(mb);

    const panel = el('nav', { id: 'sd-panel', class: 'sd-panel', 'aria-label': T.menu });
    const add = (href, label) => {
      const a = el('a', { href }, label);
      if (here(href)) a.setAttribute('aria-current', 'page');
      panel.appendChild(a);
    };
    T.nav.concat(T.more).forEach(([href, label]) => add(href, label));
    const pgMenu = el('button', { type: 'button', class: 'sd-progress-btn', 'aria-haspopup': 'dialog' }, T.progress);
    // Focus goes to the menu button first: the dialog hands it back there when it closes.
    pgMenu.addEventListener('click', () => { setOpen(false); mb.focus(); window.openProgress(); });
    panel.appendChild(pgMenu);
    if (alts.length) {
      panel.appendChild(el('hr'));
      const pl = el('div', { class: 'sd-p-langs', role: 'group', 'aria-label': T.langs });
      alts.forEach(([l, href]) => {
        const a = el('a', { href, lang: l, hreflang: l }, LANG_NAME[l]);
        if (l === L) a.setAttribute('aria-current', 'true');
        pl.appendChild(a);
      });
      panel.appendChild(pl);
    }
    header.appendChild(panel);

    const setOpen = on => {
      panel.classList.toggle('open', on);
      mb.setAttribute('aria-expanded', on ? 'true' : 'false');
    };
    mb.addEventListener('click', () => {
      const on = !panel.classList.contains('open');
      setOpen(on);
      if (on) { const first = panel.querySelector('a, button'); if (first) first.focus(); }
    });
    document.addEventListener('click', e => {
      if (panel.classList.contains('open') && !panel.contains(e.target) && !mb.contains(e.target)) setOpen(false);
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && panel.classList.contains('open')) { setOpen(false); mb.focus(); }
    });
    panel.addEventListener('focusout', e => {
      if (e.relatedTarget && !panel.contains(e.relatedTarget) && e.relatedTarget !== mb) setOpen(false);
    });

    // A long way back ("Todos los estados") next to two buttons does not fit
    // a 390px phone: it moves to the top of the menu.
    const fit = () => {
      header.classList.remove('sd-tight');
      // The header wraps below 900px (css/style.css), so "does not fit" shows
      // as the links dropping to a second line, not as a wider header.
      const logo = header.firstElementChild;
      if (header.scrollWidth > header.clientWidth + 1 ||
          (logo && nav.getBoundingClientRect().top >= logo.getBoundingClientRect().bottom - 2)) {
        header.classList.add('sd-tight');
        if (back && !panel.querySelector('.sd-p-back')) {
          const a = el('a', { href: back.getAttribute('href'), class: 'sd-p-back' }, back.textContent.trim());
          panel.insertBefore(a, panel.firstChild);
        }
      }
    };
    fit();
    addEventListener('resize', fit);

    // "/" opens the search, as on most reference sites. Not on a game, where
    // keys belong to the game, and never while typing.
    if (!isGame) {
      document.addEventListener('keydown', e => {
        if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
        const t = e.target;
        if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
        e.preventDefault();
        openSearch();
      });
    }
  }

  if (isReading && main) {
    // Sections of a long page, folded, before its first heading.
    const taken = new Set([...document.querySelectorAll('[id]')].map(n => n.id));
    const slug = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036F]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'section';
    const heads = [...main.querySelectorAll('h2')].filter(h =>
      h.offsetParent !== null && h.textContent.trim() && !h.closest('.cta-card, dialog, .sd-toc, aside, [hidden]'));
    // Not where the page brings its own list (the three learn hubs).
    if (heads.length >= 4 && document.documentElement.scrollHeight > 2600 && !main.querySelector('nav.toc')) {
      const ol = el('ol');
      heads.forEach(h => {
        if (!h.id) {
          let id = slug(h.textContent), n = 2;
          while (taken.has(id)) id = slug(h.textContent) + '-' + n++;
          h.id = id; taken.add(id);
        }
        const li = el('li');
        li.appendChild(el('a', { href: '#' + h.id }, h.textContent.trim()));
        ol.appendChild(li);
      });
      const toc = el('nav', { class: 'sd-toc', 'aria-label': T.toc });
      const det = el('details');
      det.appendChild(el('summary', null, T.toc));
      det.appendChild(ol);
      toc.appendChild(det);
      // Before the first heading of the article itself. A first heading
      // inside a box (the answer box of a state page) is not the place: the
      // list goes after that box, so the answer stays first.
      let at = heads[0];
      while (at.parentNode !== main && heads.filter(h => at.parentNode.contains(h)).length < heads.length / 2) at = at.parentNode;
      at.parentNode.insertBefore(toc, at === heads[0] ? at : at.nextSibling);
      // An address that names a section this script has just labelled.
      if (location.hash.length > 1) {
        let target = null;
        try { target = document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch (e) {}
        if (target && heads.includes(target)) target.scrollIntoView();
      }
    }

    // A table wider than its box scrolls sideways (css/style.css): give it an
    // edge shadow, a name and keyboard focus so the hidden columns are found.
    const mark = () => main.querySelectorAll('table').forEach(t => {
      // On a phone a table a little too wide first takes the page's side
      // margins (28px); only if that is not enough does it scroll.
      t.classList.remove('sd-bleed');
      if (innerWidth <= 600 && t.scrollWidth > t.clientWidth + 1 && !t.classList.contains('sc')
          && getComputedStyle(t.parentElement).overflowX === 'visible')  /* a scrolling wrapper would cut the first column */ t.classList.add('sd-bleed');
      const wide = t.scrollWidth > t.clientWidth + 1;
      t.classList.toggle('sd-wide', wide);
      if (wide) {
        t.setAttribute('tabindex', '0');
        if (!t.getAttribute('aria-label') && !t.querySelector('caption')) t.setAttribute('aria-label', T.scroll);
      } else if (t.getAttribute('aria-label') === T.scroll) {
        t.removeAttribute('tabindex'); t.removeAttribute('aria-label');
      }
    });
    mark();
    addEventListener('resize', mark);
    addEventListener('load', mark);

    // Reference tables sort on a click of a column heading: the capitals A to
    // Z, the states by year of admission. Only where the order cannot come
    // out wrong: a column of numbers, of English dates, or of plain names. A
    // column mixing words and figures ("7 décembre 1787", "1 (1912)") gets no
    // button. Tables with merged cells, or that already sort themselves, are
    // left alone.
    const num = t => {
      const m = t.replace(/[\s\u00A0\u202F]/g, '').match(/^[#$\u20AC]?(-?\d[\d.,]*)(%|st|nd|rd|th|e|er|º|ª)?$/i);
      if (!m) return NaN;
      let v = m[1];
      if (L === 'en') v = v.replace(/,/g, '');
      else if (/,\d{1,2}$/.test(v)) v = v.replace(/\./g, '').replace(',', '.');
      else v = v.replace(/[.,](?=\d{3}(\D|$))/g, '');
      return /^-?\d+(\.\d+)?$/.test(v) ? parseFloat(v) : NaN;
    };
    const SORT = { en: 'Sort by ', fr: 'Trier par ', es: 'Ordenar por ' }[L];
    main.querySelectorAll('table').forEach(t => {
      const head = t.tHead && t.tHead.rows.length === 1 ? t.tHead.rows[0] : null;
      const body = t.tBodies.length === 1 ? t.tBodies[0] : null;
      if (!head || !body || body.rows.length < 10 || body.id || t.querySelector('[colspan],[rowspan],th[onclick],th[data-sort],th button,th[role]')) return;
      if ([...head.cells].some(c => getComputedStyle(c).cursor === 'pointer')) return;
      const rows = [...body.rows];
      const n = head.cells.length;
      if (rows.some(r => r.cells.length !== n)) return;
      [...head.cells].forEach((th, i) => {
        const label = th.textContent.trim();
        if (!label) return;
        const cells = rows.map(r => r.cells[i].textContent.trim());
        let key = null;
        const nums = cells.map(num);
        if (nums.every(v => !isNaN(v))) key = k => nums[k];
        else if (L === 'en' && cells.every(c => /^[A-Z][a-z]+ \d{1,2}, \d{4}$/.test(c))) { const d = cells.map(c => Date.parse(c)); if (d.every(v => !isNaN(v))) key = k => d[k]; }
        else if (cells.every(c => c && !/\d/.test(c))) key = k => cells[k];
        if (!key || new Set(cells).size < 2) return;
        const btn = el('button', { type: 'button', class: 'sd-sort', 'aria-label': SORT + label });
        while (th.firstChild) btn.appendChild(th.firstChild);
        th.appendChild(btn);
        btn.addEventListener('click', () => {
          const dir = th.getAttribute('aria-sort') === 'ascending' ? -1 : 1;
          [...head.cells].forEach(c => c.removeAttribute('aria-sort'));
          th.setAttribute('aria-sort', dir === 1 ? 'ascending' : 'descending');
          const order = rows.map((r, k) => k).sort((x, y) => {
            const a = key(x), b = key(y);
            const c = typeof a === 'number' ? a - b : a.localeCompare(b, L, { sensitivity: 'base' });
            return (c || x - y) * dir;
          });
          order.forEach(k => body.appendChild(rows[k]));
        });
      });
    });
  }

  return { openSearch };
})();
