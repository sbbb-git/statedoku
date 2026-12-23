import { LASTMOD } from './_sitemap-lastmod.js';

// Sitemap of the indexable, self-canonical pages, built from the entries below.

// Eight reference pages in three languages. They were once released on a drip
// schedule by this file and by three functions/*/learn/[slug]/_middleware.js
// files that rewrote noindex to index at the edge. Every date passed in May 2026
// and the middlewares were removed on 22 October 2026, because one of them would
// have silently re-indexed any of these pages retired with noindex later.
const LONGTAIL_SLUGS = [
  'state-abbreviations', 'states-and-capitals', '13-colonies', 'landlocked-states',
  'states-bordering-mexico', 'states-bordering-canada', 'largest-states', 'no-income-tax',
];

function buildEntry(loc, opts = {}) {
  const cf = opts.changefreq || 'monthly';
  const pri = opts.priority != null ? opts.priority : 0.7;
  // hreflang is declared on the pages themselves, reciprocally. Ten entries
  // here also carried it, eight of them differing from their page (no
  // x-default, no regional variant), and two sources that disagree are worse
  // than one, so the sitemap no longer emits any. opts.alternates is ignored.
  const alts = '';
  // lastmod is the main signal Google uses to decide what to re-crawl, and this
  // sitemap carried none. The dates come from git history, walking past commits
  // that only move an asset ?v=N, so a cache-bust pass does not stamp 2,000
  // pages as freshly written. Regenerate with scripts/build-sitemap-lastmod.py
  // after any content change. A page with no entry emits no lastmod rather than
  // a guessed one.
  const lm = LASTMOD[loc.replace(/^https?:\/\/[^/]+/, '')];
  const lastmod = lm ? `    <lastmod>${lm}</lastmod>\n` : '';
  return `  <url>
    <loc>${loc}</loc>
${lastmod}${alts}    <changefreq>${cf}</changefreq>
    <priority>${pri}</priority>
  </url>`;
}

export async function onRequestGet({ request }) {
  const BASE = 'https://statedoku.com';

  // Static evergreen URLs (always in sitemap)
  const evergreen = [
    [`${BASE}/`, { changefreq: 'daily', priority: 1.0, alternates: [['en', `${BASE}/`], ['fr', `${BASE}/fr/`], ['es', `${BASE}/es/`], ['x-default', `${BASE}/`]] }],
    [`${BASE}/fr/`, { changefreq: 'daily', priority: 0.9 }],
    [`${BASE}/es/`, { changefreq: 'daily', priority: 0.9 }],
    [`${BASE}/archive/`, { changefreq: 'daily', priority: 0.9, alternates: [['en', `${BASE}/archive/`], ['fr', `${BASE}/fr/archive/`], ['es', `${BASE}/es/archive/`]] }],
    [`${BASE}/fr/archive/`, { changefreq: 'daily', priority: 0.8 }],
    [`${BASE}/es/archive/`, { changefreq: 'daily', priority: 0.8 }],
    [`${BASE}/facts/`, { priority: 0.85 }],
    [`${BASE}/learn/`, { priority: 0.9, alternates: [['en', `${BASE}/learn/`], ['fr', `${BASE}/fr/learn/`], ['es', `${BASE}/es/learn/`]] }],
    [`${BASE}/fr/learn/`, { priority: 0.8 }],
    [`${BASE}/es/learn/`, { priority: 0.8 }],
    [`${BASE}/learn/state-capitals/`, { priority: 0.85 }],
    [`${BASE}/learn/us-regions/`, { priority: 0.85 }],
    [`${BASE}/quiz/`, { priority: 0.8 }],
    [`${BASE}/states/`, { priority: 0.85 }],
    [`${BASE}/about/`, { priority: 0.7, alternates: [['en', `${BASE}/about/`], ['fr', `${BASE}/fr/about/`], ['es', `${BASE}/es/about/`]] }],
    [`${BASE}/fr/about/`, { priority: 0.6 }],
    [`${BASE}/es/about/`, { priority: 0.6 }],
    // Paid internships, from 22 November 2026 (scripts/careers/build-careers.py).
    // A filled or expired opening leaves this list the day its page is removed.
    [`${BASE}/careers/`, { priority: 0.6, changefreq: 'weekly' }],
    [`${BASE}/careers/seo-geo-intern/`, { priority: 0.6, changefreq: 'weekly' }],
    [`${BASE}/careers/seo-geo-specialist/`, { priority: 0.6, changefreq: 'weekly' }],
    [`${BASE}/how-to-play/`, { priority: 0.8, alternates: [['en', `${BASE}/how-to-play/`], ['fr', `${BASE}/fr/how-to-play/`], ['es', `${BASE}/es/how-to-play/`]] }],
    [`${BASE}/fr/how-to-play/`, { priority: 0.7 }],
    [`${BASE}/es/how-to-play/`, { priority: 0.7 }],
    [`${BASE}/faq/`, { priority: 0.8, alternates: [['en', `${BASE}/faq/`], ['fr', `${BASE}/fr/faq/`], ['es', `${BASE}/es/faq/`]] }],
    [`${BASE}/fr/faq/`, { priority: 0.7 }],
    [`${BASE}/es/faq/`, { priority: 0.7 }],
    [`${BASE}/privacy/`, { priority: 0.3 }],
    [`${BASE}/terms/`, { priority: 0.3 }],
  ];

  // 50 state pages
  const stateSlugs = [
    'alabama','alaska','arizona','arkansas','california','colorado','connecticut',
    'delaware','florida','georgia','hawaii','idaho','illinois','indiana','iowa',
    'kansas','kentucky','louisiana','maine','maryland','massachusetts','michigan',
    'minnesota','mississippi','missouri','montana','nebraska','nevada','new-hampshire',
    'new-jersey','new-mexico','new-york','north-carolina','north-dakota','ohio',
    'oklahoma','oregon','pennsylvania','rhode-island','south-carolina','south-dakota',
    'tennessee','texas','utah','vermont','virginia','washington','west-virginia',
    'wisconsin','wyoming'
  ];
  const stateEntries = stateSlugs.map(slug => [`${BASE}/states/${slug}/`, { priority: 0.7 }]);

  // 50 ES state overview pages (LATAM target)
  const esStateEntries = [[`${BASE}/es/states/`, { priority: 0.8 }]];
  for (const slug of stateSlugs) esStateEntries.push([`${BASE}/es/states/${slug}/`, { priority: 0.65 }]);

  // Per-state subtopics. A topic is listed here only after it clears the
  // uniqueness gate in tmp/reindex-expanded.py, which measures the median
  // pairwise 5-gram overlap across all 50 states for that topic.
  //
  // Word count alone is not the test and was what misled an earlier pass:
  // /history/ averaged 1,063 words and still shared 61% of its 5-grams
  // across states, which is the template pattern that triggered the AdSense
  // low-value-content flag. Rewritten /symbols/ measures 7.9% and
  // /fun-facts/ 7.5%, so those two are in.
  //
  // Measured overlap after the Aug rewrite, was 55-62% before:
  // geography 4.0%   people 3.9%   history 3.6%
  // symbols   7.9%   fun-facts 7.5%
  // Geography is the highest-value of these: "minnesota geography" alone is
  // 987 AI citations plus 797 impressions at position 6.6.
  //
  // Permanently out: map and sports (no citation evidence, the state hub
  // covers the intent), plus economy, food, weather, travel and elections
  // (138-237 words, no demand worth the rewrite).
  const INDEXED_SUBTOPICS = ['symbols', 'fun-facts', 'geography', 'people', 'history'];
  const stateSubpageEntries = [];
  for (const slug of stateSlugs) {
    for (const t of INDEXED_SUBTOPICS) {
      stateSubpageEntries.push([`${BASE}/states/${slug}/${t}/`, { priority: 0.6 }]);
    }
  }

  // Abbreviation and disambiguation pages created from the Aug 7 query data.
  // Only codes with individual query evidence get a page, rather than all 50,
  // since blanket generation is what produced the doorway problem.
  const EN_ABBREV = ['pa','hi','md','mo','nj','ga','mi','nm','ma','sc','va','nc','az','tx','nv','il','nh','fl'];
  const ES_ABBREV = ['pa','nj','ga','nm','mo','va','az','tx','nv','il','nh','fl','hi','ma','md','mi','mn'];
  const gapEntries = [];
  for (const c of EN_ABBREV) gapEntries.push([`${BASE}/learn/what-state-is-${c}/`, { priority: 0.7 }]);
  for (const c of ES_ABBREV) gapEntries.push([`${BASE}/es/learn/estado-eeuu-abreviatura-${c}/`, { priority: 0.7 }]);
  // es/learn/<city>-es-un-estado retired 5 Oct 2026 (AdSense low-value content): noindexed, not listed.

  // Reference lists. "liste des 50 etats des Etats-Unis" already returns
  // Statedoku in 100% of AI answers it appears in, and the Spanish variant
  // in 82%, so both now have a dedicated page instead of leaning on the
  // capitals hub.
  gapEntries.push([`${BASE}/fr/learn/liste-des-50-etats/`, { priority: 0.9, changefreq: 'weekly' }]);
  gapEntries.push([`${BASE}/es/learn/lista-de-los-50-estados/`, { priority: 0.9, changefreq: 'weekly' }]);

  // 100 top US city pages
  const CITIES = ['new-york','los-angeles','chicago','houston','phoenix','philadelphia','san-antonio','san-diego','dallas','san-jose','austin','jacksonville','fort-worth','columbus','charlotte','san-francisco','indianapolis','seattle','denver','washington','boston','el-paso','nashville','detroit','oklahoma-city','portland','las-vegas','memphis','louisville','baltimore','milwaukee','albuquerque','tucson','fresno','sacramento','mesa','kansas-city','atlanta','omaha','colorado-springs','raleigh','miami','long-beach','virginia-beach','oakland','minneapolis','tulsa','arlington','new-orleans','wichita','cleveland','tampa','bakersfield','aurora','honolulu','anaheim','santa-ana','corpus-christi','riverside','lexington','stockton','henderson','saint-paul','st-louis','cincinnati','pittsburgh','greensboro','anchorage','plano','lincoln','orlando','irvine','newark','durham','chula-vista','toledo','fort-wayne','st-petersburg','laredo','jersey-city','chandler','madison','lubbock','scottsdale','reno','buffalo','gilbert','glendale','north-las-vegas','winston-salem','chesapeake','norfolk','fremont','garland','irving','hialeah','richmond','boise','spokane','baton-rouge','tacoma'];
  // Only the hub. The 101 per-city pages are noindexed (102-122 words each,
  // ranking position 55-70 for tourism queries that Wikipedia and travel
  // sites own), so listing them here submitted 101 URLs to Google that then
  // told it not to index them. Conflicting signal plus wasted crawl budget.
  const cityEntries = [[`${BASE}/cities/`, { priority: 0.8 }]];

  // 30 /learn/ deep dives
  const LEARN_NEW = ['state-mottos','state-nicknames','state-flags','state-birds','state-flowers','state-trees','state-songs','state-capitals-pronunciation','state-license-plates','state-quarters','states-by-statehood-year','states-by-time-zone','states-by-population','electoral-college','swing-states','states-presidents-born','states-largest-cities','states-without-capital-largest','states-with-oceans','states-with-great-lakes','states-with-mountains','states-with-deserts','states-with-national-parks','cheapest-states-to-live','most-expensive-states','sales-tax-by-state','best-states-for-retirees','states-by-region-list','us-territories','states-confederate','state-sport'];
  const learnNewEntries = LEARN_NEW.map(slug => [`${BASE}/learn/${slug}/`, { priority: 0.7 }]);

  // 13 region pages
  const REGION_HUB = [[`${BASE}/regions/`, { priority: 0.8 }]];
  const REGIONS = ['northeast','south','midwest','west','new-england','mid-atlantic','south-atlantic','east-south-central','west-south-central','east-north-central','west-north-central','mountain','pacific'];
  for (const r of REGIONS) REGION_HUB.push([`${BASE}/regions/${r}/`, { priority: 0.7 }]);

  const scheduled = [];
  for (const slug of LONGTAIL_SLUGS) {
    for (const prefix of ['', '/fr', '/es']) scheduled.push([`${BASE}${prefix}/learn/${slug}/`, { priority: 0.8 }]);
  }

  // New: API hub + printable map page + crossword helpers + ES capitals hub
  const extras = [
    [`${BASE}/api/`, { priority: 0.7 }],
    [`${BASE}/learn/printable-us-states-map/`, { priority: 0.85 }],
    [`${BASE}/learn/crossword-helper/`, { priority: 0.8, alternates: [['en', `${BASE}/learn/crossword-helper/`], ['es', `${BASE}/es/learn/crucigrama-estados/`]] }],
    [`${BASE}/es/learn/crucigrama-estados/`, { priority: 0.8 }],
    [`${BASE}/es/learn/capitales-de-estados/`, { priority: 0.9 }],
    // LATAM SEO push pages (added after launch-day analytics showed
    // /es/learn/state-abbreviations/ capturing 13% of all J0 traffic).
    [`${BASE}/es/learn/regiones-de-eeuu/`, { priority: 0.9 }],
    [`${BASE}/es/learn/banderas-de-estados/`, { priority: 0.85 }],
    [`${BASE}/es/learn/colegio-electoral/`, { priority: 0.85 }],
    [`${BASE}/es/learn/estados-bisagra/`, { priority: 0.85 }],
    [`${BASE}/es/learn/territorios-eeuu/`, { priority: 0.85 }],
    [`${BASE}/es/learn/zonas-horarias-eeuu/`, { priority: 0.85 }],
    [`${BASE}/es/learn/apodos-de-estados/`, { priority: 0.85 }],
    [`${BASE}/es/learn/cinturones-eeuu/`, { priority: 0.8 }],
    // FR push pages (21% of launch-day traffic; FR cluster was underbuilt).
    [`${BASE}/fr/learn/liste-des-50-etats/`, { priority: 0.95 }],
    [`${BASE}/fr/learn/capitales-des-etats/`, { priority: 0.9 }],
    [`${BASE}/fr/learn/regions-des-etats-unis/`, { priority: 0.9 }],
    [`${BASE}/fr/learn/drapeaux-des-etats/`, { priority: 0.85 }],
    [`${BASE}/fr/learn/college-electoral/`, { priority: 0.85 }],
    [`${BASE}/fr/learn/territoires-americains/`, { priority: 0.85 }],
    // 2026 midterms, 4 November 2026, built by scripts/build-midterms-page.py
    [`${BASE}/learn/2026-midterm-elections/`, { priority: 0.9, changefreq: 'daily' }],
    [`${BASE}/fr/learn/elections-mi-mandat-2026/`, { priority: 0.85, changefreq: 'daily' }],
    [`${BASE}/es/learn/elecciones-intermedias-2026/`, { priority: 0.85, changefreq: 'daily' }],
    // Legal notice (LCEN art. 1-1), linked from every footer
    [`${BASE}/legal/`, { priority: 0.3, alternates: [['en', `${BASE}/legal/`], ['fr', `${BASE}/fr/mentions-legales/`], ['es', `${BASE}/es/aviso-legal/`]] }],
    [`${BASE}/fr/mentions-legales/`, { priority: 0.3 }],
    [`${BASE}/es/aviso-legal/`, { priority: 0.3 }],
    // Presidential election maps 1804-2024, built by scripts/elections/build-election-pages.py
    [`${BASE}/learn/presidential-election-maps/`, { priority: 0.9 }],
    [`${BASE}/fr/learn/cartes-elections-presidentielles/`, { priority: 0.85 }],
    [`${BASE}/es/learn/mapas-elecciones-presidenciales/`, { priority: 0.85 }],
    // House seats by state 1910-2020, built from Census apportionment data by scripts/build-house-seats-page.py
    [`${BASE}/learn/house-seats-by-state-1910-2020/`, { priority: 0.85, alternates: [['en', `${BASE}/learn/house-seats-by-state-1910-2020/`], ['fr', `${BASE}/fr/learn/sieges-chambre-par-etat-1910-2020/`], ['es', `${BASE}/es/learn/escanos-camara-por-estado-1910-2020/`]] }],
    [`${BASE}/fr/learn/sieges-chambre-par-etat-1910-2020/`, { priority: 0.85 }],
    [`${BASE}/es/learn/escanos-camara-por-estado-1910-2020/`, { priority: 0.85 }],
    [`${BASE}/fr/learn/fuseaux-horaires-etats-unis/`, { priority: 0.85 }],
    // "Best games" comparisons, 22 October 2026, built by scripts/build-games-articles.py
    [`${BASE}/learn/best-games-to-learn-the-50-states/`, { priority: 0.85 }],
    [`${BASE}/fr/learn/meilleurs-jeux-pour-apprendre-les-etats/`, { priority: 0.8 }],
    [`${BASE}/es/learn/mejores-juegos-para-aprender-los-estados/`, { priority: 0.8 }],
    [`${BASE}/learn/best-daily-geography-games/`, { priority: 0.85 }],
    [`${BASE}/fr/learn/meilleurs-jeux-de-geographie-quotidiens/`, { priority: 0.8 }],
    [`${BASE}/es/learn/mejores-juegos-diarios-de-geografia/`, { priority: 0.8 }],
    [`${BASE}/fr/learn/surnoms-des-etats/`, { priority: 0.85 }],
    // Batch 2 (June 4), 2 EN + 5 ES + 5 FR
    [`${BASE}/learn/state-nicknames-complete/`, { priority: 0.85 }],
    [`${BASE}/learn/us-cultural-belts/`, { priority: 0.85 }],
    [`${BASE}/es/learn/sistema-federal-eeuu/`, { priority: 0.85 }],
    [`${BASE}/es/learn/padres-fundadores/`, { priority: 0.85 }],
    [`${BASE}/es/learn/rios-mas-largos-eeuu/`, { priority: 0.85 }],
    [`${BASE}/es/learn/presidentes-por-estado/`, { priority: 0.85 }],
    [`${BASE}/fr/learn/systeme-federal-americain/`, { priority: 0.85 }],
    [`${BASE}/fr/learn/peres-fondateurs/`, { priority: 0.85 }],
    [`${BASE}/fr/learn/presidents-par-etat/`, { priority: 0.85 }],
    // Batch 3 (June 4), National parks + populous states trio
    [`${BASE}/learn/national-parks-by-state/`, { priority: 0.9 }],
    [`${BASE}/es/learn/parques-nacionales-eeuu/`, { priority: 0.9 }],
    [`${BASE}/es/learn/estados-mas-poblados/`, { priority: 0.9 }],
    [`${BASE}/fr/learn/parcs-nationaux-americains/`, { priority: 0.9 }],
    // World Cup 2026 mega-batch (June 4), peak search-volume opportunity
    // Tournament starts June 11, 2026, final July 19 at MetLife Stadium.
    // Priority 0.95 for hubs (highest in entire sitemap), these are the
    // most time-sensitive pages on the site for the next ~50 days.
    // WC mega-batch 2 (June 4), country & state pages (huge query volume)
    // WC mega-batch 3 (June 4), players, base camps, ceremonies, history
    // WC mega-batch 4 (June 4), more teams, players, stadium guides
    // GSC-driven mega-batch (June 19), 50 capital-de-X + 15 crossword answer pages
    [`${BASE}/es/learn/ciudad-arizona-cabecera-condado-pima/`, { priority: 0.9, changefreq: 'weekly' }],
    [`${BASE}/es/learn/estado-eeuu-2-letras-nc/`, { priority: 0.9, changefreq: 'weekly' }],
    [`${BASE}/es/learn/estado-eeuu-2-letras-sc/`, { priority: 0.9, changefreq: 'weekly' }],
    [`${BASE}/es/learn/estado-eeuu-abreviatura-hi/`, { priority: 0.9, changefreq: 'weekly' }],
    [`${BASE}/es/learn/estado-eeuu-abreviatura-md/`, { priority: 0.9, changefreq: 'weekly' }],
    [`${BASE}/es/learn/estado-eeuu-abreviatura-ma/`, { priority: 0.9, changefreq: 'weekly' }],
    [`${BASE}/es/learn/estado-eeuu-abreviatura-mi/`, { priority: 0.9, changefreq: 'weekly' }],
    [`${BASE}/es/learn/estado-eeuu-abreviatura-mn/`, { priority: 0.9, changefreq: 'weekly' }],
    // /play/ hub + games (Wave 1, June 19), 66 pages
    [`${BASE}/play/`, { priority: 0.95, changefreq: 'weekly' }],
    [`${BASE}/fr/play/`, { priority: 0.95, changefreq: 'weekly' }],
    [`${BASE}/es/play/`, { priority: 0.95, changefreq: 'weekly' }],
    [`${BASE}/play/place-the-state/`, { priority: 0.9, changefreq: 'weekly' }],
    [`${BASE}/fr/play/place-the-state/`, { priority: 0.9, changefreq: 'weekly' }],
    [`${BASE}/es/play/place-the-state/`, { priority: 0.9, changefreq: 'weekly' }],
    [`${BASE}/play/state-abbreviations/`, { priority: 0.9, changefreq: 'weekly' }],
    [`${BASE}/fr/play/state-abbreviations/`, { priority: 0.9, changefreq: 'weekly' }],
    [`${BASE}/es/play/state-abbreviations/`, { priority: 0.9, changefreq: 'weekly' }],
    [`${BASE}/play/state-capitals-match/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/fr/play/state-capitals-match/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/es/play/state-capitals-match/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/play/state-silhouettes/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/fr/play/state-silhouettes/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/es/play/state-silhouettes/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/play/states-connections/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/fr/play/states-connections/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/es/play/states-connections/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/play/state-capitals-typing/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/fr/play/state-capitals-typing/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/es/play/state-capitals-typing/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/play/biggest-cities/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/fr/play/biggest-cities/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/es/play/biggest-cities/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/play/state-flags/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/fr/play/state-flags/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/es/play/state-flags/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/play/thirteen-colonies/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/fr/play/thirteen-colonies/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/es/play/thirteen-colonies/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/play/state-admission-order/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/fr/play/state-admission-order/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/es/play/state-admission-order/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/play/confederate-states/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/fr/play/confederate-states/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/es/play/confederate-states/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/play/president-birth-states/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/fr/play/president-birth-states/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/es/play/president-birth-states/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/play/state-nicknames/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/fr/play/state-nicknames/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/es/play/state-nicknames/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/play/state-mottos/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/fr/play/state-mottos/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/es/play/state-mottos/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/play/state-symbols/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/fr/play/state-symbols/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/es/play/state-symbols/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/play/time-zones/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/fr/play/time-zones/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/es/play/time-zones/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/play/border-states/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/fr/play/border-states/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/es/play/border-states/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/play/rivers-mountains/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/fr/play/rivers-mountains/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/es/play/rivers-mountains/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/play/electoral-college/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/fr/play/electoral-college/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/es/play/electoral-college/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/play/swing-states/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/fr/play/swing-states/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/es/play/swing-states/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/play/no-income-tax-states/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/fr/play/no-income-tax-states/`, { priority: 0.7, changefreq: 'weekly' }],
    [`${BASE}/es/play/no-income-tax-states/`, { priority: 0.7, changefreq: 'weekly' }],
  ];

  // Disambiguation pages, "is {city} a state?" and "capital of {city}?"
  const IS_A_STATE = ['las-vegas','boston','atlanta','miami','minneapolis','philadelphia','charlotte','seattle','portland','phoenix'];
  for (const city of IS_A_STATE) extras.push([`${BASE}/learn/is-${city}-a-state/`, { priority: 0.75 }]);
  // learn/capital-of-<city> retired 5 Oct 2026 (AdSense low-value content): noindexed, not listed.

  // Press kit + FR/ES legal pages (were missing, flagged by Bing Webmaster Tools)
  extras.push([`${BASE}/press/`, { priority: 0.6 }]);
  extras.push([`${BASE}/fr/privacy/`, { priority: 0.3 }]);
  extras.push([`${BASE}/fr/terms/`, { priority: 0.3 }]);
  extras.push([`${BASE}/es/privacy/`, { priority: 0.3 }]);
  extras.push([`${BASE}/es/terms/`, { priority: 0.3 }]);

  // Embeddable widgets hub (backlink-attracting iframes for teachers)
  extras.push([`${BASE}/widgets/`,    { priority: 0.85, changefreq: 'monthly', alternates: [['en', `${BASE}/widgets/`], ['fr', `${BASE}/fr/widgets/`], ['es', `${BASE}/es/widgets/`], ['x-default', `${BASE}/widgets/`]] }]);
  extras.push([`${BASE}/fr/widgets/`, { priority: 0.8,  changefreq: 'monthly' }]);
  extras.push([`${BASE}/es/widgets/`, { priority: 0.8,  changefreq: 'monthly' }]);

  // Maps, state list and Census 2026 population (December 23)
  for (const s of ['learn/us-map', 'fr/learn/carte-des-etats-unis', 'es/learn/mapa-de-estados-unidos', 'learn/list-of-us-states', 'learn/states-losing-population', 'learn/2030-census-house-seats-projection', 'fr/learn/etats-par-population'])
    extras.push([`${BASE}/${s}/`, { priority: 0.9, changefreq: 'weekly' }]);

  // News articles (December 23, 2026), scripts/news/build-news.py
  for (const s of ['us-governors-list', 'us-senators-by-state', 'minimum-wage-by-state', 'permanent-daylight-saving-time', 'chiricahua-national-park', 'colorado-river-cuts-2027', 'illinois-indiana-border', 'redistricting-by-state-2026', '2026-heat-records-by-state', '51st-state'])
    extras.push([`${BASE}/learn/${s}/`, { priority: 0.9, changefreq: 'weekly' }]);

  // Shabbat push articles + game guides (June 26)
  const SHABBAT_EN = ['states-by-gdp-ranking','longest-rivers-in-each-state','mississippi-river-states','colorado-river-states','us-flag','highest-mountain-in-each-state','safest-states-to-live','states-with-most-immigrants','states-most-natural-disasters','states-by-college-attainment','states-by-cost-of-living'];
  const SHABBAT_ES = ['estados-por-pib','rios-mas-importantes-por-estado','estados-del-misisipi','bandera-de-estados-unidos','montana-mas-alta-por-estado','estados-mas-seguros','estados-con-mas-inmigrantes','estados-mas-baratos-vivir','estados-con-mas-desastres-naturales','estados-mas-educados'];
  const SHABBAT_FR = ['etats-par-pib','fleuves-par-etat-americain','etats-du-mississippi','drapeau-americain','montagne-plus-haute-par-etat','etats-les-plus-surs','etats-plus-d-immigrants','etats-moins-chers-vivre','etats-catastrophes-naturelles','etats-niveau-etudes'];
  for (const s of SHABBAT_EN) extras.push([`${BASE}/learn/${s}/`, { priority: 0.85, changefreq: 'weekly' }]);
  for (const s of SHABBAT_ES) extras.push([`${BASE}/es/learn/${s}/`, { priority: 0.85, changefreq: 'weekly' }]);
  for (const s of SHABBAT_FR) extras.push([`${BASE}/fr/learn/${s}/`, { priority: 0.85, changefreq: 'weekly' }]);
  const SHABBAT_GUIDES = ['place-the-state','state-capitals-typing','state-abbreviations','states-connections','state-silhouettes'];
  for (const g of SHABBAT_GUIDES) extras.push([`${BASE}/play/${g}/guide/`, { priority: 0.75, changefreq: 'monthly' }]);

  // NOTE: per-state launcher pages (/play/<game>/state/<slug>/) and printable
  // worksheet pages (/play/<game>/printable/) are intentionally EXCLUDED from
  // the sitemap. They are noindex,follow, internal utility pages, not
  // content pages. AdSense flagged the original launcher set as 'low-value
  // content' because 750 template-generated pages tripped Google's doorway
  // detection. Kept accessible via internal navigation for user UX.

  const all = [...evergreen, ...stateEntries, ...esStateEntries, ...stateSubpageEntries, ...cityEntries, ...learnNewEntries, ...REGION_HUB, ...extras, ...scheduled, ...gapEntries];

  // Dedupe by URL. Several lists above overlap by design (a page can be both
  // an ES learn page and part of an evidence-backed gap batch), and a
  // duplicated <loc> is a validation error in the sitemap spec. Keep the
  // first occurrence, which is the one carrying hreflang alternates when
  // there is one.
  const seen = new Set();
  const deduped = all.filter(([loc]) => {
    if (seen.has(loc)) return false;
    seen.add(loc);
    return true;
  });
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
${deduped.map(([loc, opts]) => buildEntry(loc, opts)).join('\n')}
</urlset>
`;

  return new Response(body, {
    headers: {
      'content-type': 'application/xml; charset=utf-8',
      'cache-control': 'public, max-age=3600',
    },
  });
}

// HEAD answers like GET without the body (7 December 2026): with only
// onRequestGet a HEAD fell through to the static files and answered 404, which
// is how link checkers, uptime monitors and some crawlers test a URL first.
export async function onRequestHead(context) {
  const r = await onRequestGet(context);
  return new Response(null, { status: r.status, headers: r.headers });
}
