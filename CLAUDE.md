# Statedoku

Daily US-geography puzzle at statedoku.com. Static site, no backend, no build
step: the HTML in this repo is what ships. Trilingual EN / FR / ES.

Solo project. Ship carefully, there is no staging and no one else to catch it.

## Deploy

`git push` on `main` triggers `.github/workflows/deploy.yml`, which runs
`wrangler pages deploy` against the Cloudflare Pages project `statedoku`.
Cloudflare is **not** connected to the repo directly; the workflow is the
pipeline. Live about a minute after the push.

Two gates, added on 29 October 2026 from the Coincheur review. Before the
upload, `node scripts/test-puzzles.cjs` must pass or nothing ships: grids
already played unchanged in four time zones (hashes in
`scripts/fixtures/past-grids.json`; rewrite it with `--write-fixture` only
after a deliberate cut-over), every grid from DATA_FIX3_FROM to 30 days past
the schedule with two answers or more per cell and a valid stored solution,
the same grid in five zones over the next 60 days, and a label in three
languages for every clue. After the upload, `node scripts/verify-production.mjs`
checks every sitemap URL in 200, the http and www redirects, a real 404, the
security headers, the asset versions of the commit live, `/api/events`, the
manifest, `states.json` and the IndexNow key; red there means the site went
live broken. Both print how many things they checked.

The Twitter bot in `bot/` is **not** in the site deploy. It is deployed from
the Actions tab, workflow "Posting bot (Buffer)" (`.github/workflows/bot.yml`):
`check` validates the `BUFFER_TOKEN` GitHub secret against Buffer, finds the X
channel and lists the worker's secret names without changing anything;
`deploy` also deploys `bot/` and copies `BUFFER_TOKEN` and the X channel id
into the worker's Cloudflare secrets. The worker reads Cloudflare secrets only,
which is why a key stored on GitHub does nothing until this runs. Logs are
public: `bot/buffer-check.mjs` prints counts, never a key or an id. By hand
still works: `cd bot && npx wrangler deploy`.

The reminder worker in `email-worker/` has its own workflow since 24 December
2026, "Reminder emails (worker)" (`.github/workflows/email-worker.yml`, modes
`check` and `deploy`), which first runs `scripts/test-email-worker.mjs`. On
25 December 2026 the daily email is the Christmas edition (`christmas.js`)
and on 2 January 2027 the New Year edition (`newyear.js`, greetings only,
owner's request of 1 January); subscribers only: no mass email to addresses
that never asked for one.

## History was rewritten on 8 October 2026

At the owner's request, `git filter-repo` removed `marketing/` and `tmp/` from
every commit (126 journalists' addresses), a third party's address and first
name, the owner's personal address and Mac paths, and his real name everywhere
except the three privacy pages, which carry it on purpose as data controller.
Authors became `sbbb-git <279963133+sbbb-git@users.noreply.github.com>`. The
final tree was byte-identical before and after. A clone older than that date
holds the old history: never pull, merge or push from it, re-clone or
`git fetch && git reset --hard origin/main`. Keep it that way: no personal
address, real name or third party in any commit, message or file.

## What ships and what does not

The repo holds more than the website. `wrangler pages deploy` has no exclude
flag, so the workflow copies the tree into a staging directory with
`--exclude-from=.deployignore` and deploys that. Anything listed there stays out
of statedoku.com.

This exists because it was not always so: `tmp/`, `marketing/`, `bot/` and
`email-worker/` were all served publicly, and `marketing/outreach-batch-3.md`
put 71 journalists' email addresses on the open web. robots.txt only asks
crawlers not to look, it does not stop anyone fetching the file.

The list is exclude-based on purpose. A new content directory ships by default;
only what is named is held back. The workflow fails the build if an excluded
directory reaches the deploy folder anyway.

`marketing/` and `tmp/` are gitignored and local-only. Reusable tooling goes in
`scripts/`, which stays in the repo but never deploys.

## The puzzle rule, which is not obvious

A cell is correct when the state **satisfies both visible clues**. Not when it
equals some intended answer. `js/game.js` calls `_isValidForCell(r, c, state)`
everywhere for this, and every place that judges correctness must use it:
scoring, cell rendering, the share grid, the share image, and the reload scrub
in `_loadProgress`.

Grids dated before 27 October 2026 have exactly one solution. From that date
(`DATA_FIX3_FROM`, see Facts on the page) every cell accepts at least two
states and a grid has at least one full solution, so several complete grids
can win. Either way the test is the same: both clues, nine different states.
An earlier version ran a solvability gate and rejected valid answers with a
"conflicts elsewhere" toast that could never be true. It refused 24.9% of
valid answers. Do not reintroduce it.

Because any valid answer is accepted, a player can spend a state another cell
needed. Filled cells are therefore editable and the picker has a Clear button.
Removing either brings back the dead end.

## Rules that bite

**Ads stay off.** `CONFIG.ADS_ENABLED` is `false` and stays false until AdSense
approves. Do not touch ad code, `/privacy/`, `/about/` or `/terms/` during a
review.
A third review was requested on 17 November 2026, after the thin pages were
consolidated (state GETTING_READY that evening). Auto ads are on at site level
and 570 pages load `adsbygoogle.js`, so an approval serves ads at once: the
homepages and `play/` must be excluded in the console, and the legal notice,
the consent message and `/privacy/` updated (below) before or as it lands.
It was refused on 19 November 2026, "Contenu à faible valeur informative"
again, with the maximum number of reviews reached: no new request before
26 November 2026. With the thin pages gone, what is left is Google's own view
of the site: 328 of 650 pages indexed on 16 November (188 "discovered, not
indexed", 97 "crawled, not indexed", mostly state subpages and play pages that
are 900 to 1,400 words of real content), and Google clicks almost all on the
brand. Resubmit only once Search Console shows the consolidation processed and
indexation up, not on the first allowed day. The About and privacy pages were
brought up to date the same day (the About page still described unique-solution
grids; the privacy policy now covers the consent banner, `/api/events` and the
ratings form, and says no ad is shown today).
Other networks, checked on 19 November 2026: Ezoic wants 250,000 monthly users
for new sites (since 19 February 2026); Journey by Mediavine 5,000 sessions a
month from US, UK, CA, AU, DE, FR or NL, measured through Google Analytics,
which since the consent banner sees about one visitor in five; Raptive 25,000
pageviews; Monumetric WordPress or Blogger only. Never a popunder or redirect
network (PropellerAds, Adsterra, PopAds, PopCash): the audience includes
pupils. Any network serving ads in the EEA needs a Google-certified CMP on
IAB TCF v2.3; the home-made banner does not qualify.
The owner asked on 19 November 2026 to try NitroPay and the others. NitroPay
(form at nitropay.com/publishers, pageview tiers from "below 50K", reviewed on
traffic, countries and content, "a LOT of non-gaming sites") bundles an
IAB-registered CMP for GDPR regions, pays net 7 through Trolley, and is
exclusive for programmatic ads: anything needing an ads.txt line or an ad
script breaches it, 12-month term, 90 days' notice. Signing it means removing
the AdSense tag; applying commits nothing. Its onboarding sets up Google MCM,
so Google still reviews the domain. Media.net has no small-publisher
programme any more. Real traffic for the forms: 8,541 sessions and 14,364
pageviews in the 28 days to 30 October (GA4 before the banner), about 62% of
sessions from the countries Journey counts. The forms ask for the owner's
name and email: he fills them, never this repo or a session.
NitroPay refused the site (owner, 22 November 2026). The 21 November index
reading had indexed pages down from 336 to 315 (old crawls re-judged), so the
AdSense request allowed from 26 November waits for indexation to rise. About
14 to 26% of GA4 sessions come from Singapore (and a few % from China), very
likely automated; networks review traffic location, so read that share before
the next application.

**Ad code lives only on pages with real content.** AdSense refused the site on
3 October 2026 (site state `NEEDS_ATTENTION`, no page-level policy issue). At
that point all 1,326 noindexed thin pages (play state launchers, state food,
economy, weather, travel, elections, map and sports pages, city stubs) loaded
`adsbygoogle.js` and most carried ad slots, and 760 links from indexable pages
led straight to them. `noindex` hides a page from Search, not from an AdSense
reviewer. So: a noindexed page carries no AdSense script and no `ad-slot`, an
indexable page never links to a noindexed one, and utility screens (archive,
widgets) carry no ads either. A new page that is not worth indexing is not
worth an ad.

On 5 October AdSense named the reason: "Contenu à faible valeur informative".
114 indexable pages were then retired the same way (noindex, no ads, out of the
sitemap, no inbound link): 44 World Cup 2026 pages in three languages, about an
event already over and off the site's subject; 50 `es/learn/capital-de-*`
pages, one template per state; 7 `learn/capital-of-<city>` pages answering a
question that has no answer; 7 Spanish crossword pages and 6 "X es un estado".
Together they had earned 14 Bing clicks since launch and none from Google.
Do not bring a family like these back to fill the hubs or chase a query.
The 71 indexable game pages under `play/`, `fr/play/` and `es/play/` carry no
ad code either, since 5 October: a game screen is the "screen without
publisher content" the AdSense policy names, ads must sit 150 px from a game,
and Google had indexed none of them. Ads belong on the articles and state
pages, never on a page whose main content is the game.
The three homepages are game screens too: since 7 October they carry no
`ad-slot` (two used to sit inside the solved and game-over banners). Since
1 December 2026, at the owner's choice after the SEO/GEO/AEO audit, they keep
only the `google-adsense-account` meta in the head, which verifies the site,
and load no `adsbygoogle.js`: about 270 KB and 0.8 s of main thread on a phone
for a screen that shows no ad, and without the script Auto ads cannot serve on
the game. `js/ads.js` loads the script only to fill an ad slot, and the
homepages have none, so `ADS_ENABLED` does not bring it back. If AdSense asks
to verify the site again, choose the meta tag method in the console; do not
put the script back on the homepages. Still exclude `play/` from Auto ads in
the console if they are switched on (the game pages carry no script either).
Nine more followed the same day, missed by the first filter because their slugs
said "mondial" or did not name the tournament: six French World Cup 2026 pages,
the Estadio Azteca history and the two USA-Mexico soccer rivalry pages, 6 Bing
clicks between them. The site is about US geography; soccer is off its subject.

**The site is signed with a pen name.** The About page, press kit and
`llms.txt` say Statedoku is made by Moses Tounby and say plainly that it is a
pen name for a solo developer based in France. The owner does not want his real
name on the site; only the privacy policies carry it, as the data controller.
Never present the pen name as a separate real person: no invented biography, no
photo, no nationality, no credentials.

**The legal notice depends on whether ads run.** `/legal/`,
`/fr/mentions-legales/` and `/es/aviso-legal/` (linked from every footer) use
the non-professional regime of LCEN article 1-1, II: pen name, contact address
and the hosting provider's details, the publisher's identity having been given
to the host. That holds only while no ad is served. A site showing ads counts
as published professionally, which requires article 1-1, I: real name,
address, telephone and a director of publication on the page. Before
`ADS_ENABLED` turns true, ask the owner for those details (he may use a
domiciliation address); never invent them, and never switch ads on without
the notice updated.

**Cloudflare Bot Fight Mode stays off.** It has blocked Google's ad crawlers
(Mediapartners-Google, Google-Display-Ads-Bot) on other sites during AdSense
review. The owner confirmed it off on 5 October 2026, and the three Google
user agents get a 200. `.github/workflows/cf-bot-check.yml` reports the zone
settings, but the deploy token cannot read the bot setting itself.

**The X API is never called.** It is pay-per-use with no free tier, and a post
containing a link costs 0.20 USD against 0.015. Two link-posts a day is about
12 USD a month. The worker posts through Buffer, which publishes to X on its own
approved app for free. The paid path additionally requires `X_PAID_ENABLED` to
be the string `true`, so leftover `TWITTER_*` secrets cannot silently bill.

**Never scrape or browser-automate X.** Its Developer Guidelines list non-API
automation under "There are no exceptions", penalty "permanent suspension",
extended to associated accounts.

**Cache-bust every asset edit.** `style.css`, `game.js`, `puzzle.js`, `i18n.js`
and `config.js` are loaded with `?v=N` on 2,000+ pages. Bump the number on
**every** page, not just the one you were looking at, with
`python3 scripts/bump-asset.py <path>` (since 7 December 2026): it rewrites
every tracked page and the page generators, which hardcode the numbers too,
and `--check` (a deploy warning) lists any asset on two versions. Versions once drifted so
far that French and Spanish players kept a `game.js` from before the puzzle fix
and went on being told their correct answers were wrong. The JSON under `/data/`
is fetched at runtime and versioned by `CONFIG.DATA_VERSION`; bump that when you
edit `translations.json` or `states.json`.

Cloudflare's zone Browser Cache TTL overrides the `no-cache` in `_headers`
(JS and CSS were served `max-age=14400`), so the `?v=` bump is what actually
reaches returning players. Every page now versions `config.js` too.

**No unicode dashes in anything a human reads.** No em dash, en dash or figure
dash in page copy, JSON-LD, JS strings, tweets or meta descriptions. Use a comma
or rewrite. Ordinary hyphens are fine. Code comments are exempt.

**Attribute regexes must not use `[^"']`.** A double-quoted attribute contains
apostrophes all the time in French and Spanish. That class stops at the first
one. It has already spliced boilerplate into the middle of twelve descriptions
and truncated others mid-word. Match `content="([^"]*)"` instead.

## Careers, from 22 November 2026

Real, paid internships, at the owner's request ("stages réels !! Et je veux
engager des américains"), confirmed with their budget (about $42,800 for four
interns over six months, Deel fees included). The first request was framed as
traffic for the site; job postings with no real opening behind them are not
published, whatever the traffic: Google takes away a site's job features for a
fictitious offer, a false location or CVs collected without hiring, and French
law forbids misleading job ads (Code du travail, L5331-3).

`scripts/careers/build-careers.py` builds `/careers/` and one page per opening
from `OPENINGS` (English only): $20 an hour, 20 hours a week, January to June
2027, fully remote for candidates living in New York State, independent
contractors paid through Deel, applications until 20 December 2026 through
the form on each page (`js/apply.js`, `functions/api/apply.js`).

The form follows the method the owner set up on his other site on 22 November
2026: answer engines send candidates who write without ever opening the site,
so the static pages name no email address (an assistant then gives the page's
link), and every application sent by the form gets an acknowledgement whose
links bring the candidate to the site through a Google search for the brand
(`https://www.google.com/search?q=statedoku`, the site first on "statedoku",
check the position monthly in Search Console) and to TikTok, YouTube and X.
A real person searching the brand by name, never a generic query, never an
automated click. `/api/apply` takes JSON only, the résumé as a base64 PDF
(4 MB, checked by its first bytes), stores nothing, emails the application to
`CAREERS_TO` or contact@statedoku.com with the PDF attached, then the
acknowledgement, whose failure never fails the application. It needs
`RESEND_API_KEY` on the Pages project: without it, GET `/api/apply` says not
ready and the script shows the email address instead of the form.
`verify-production.mjs` prints which. `directApply` stays false until the
form has worked in production. Roles and deadline reach the endpoint through
`functions/_shared/careers-roles.js`, written by the build script. Unit test
idea, used on 22 November: import the function in Node with a fake `fetch`;
the form was tested in Playwright with `page.route` serving the repo. Each job page carries a JobPosting (TELECOMMUTE,
`applicantLocationRequirements` New York, `baseSalary`, `validThrough`) whose
description is the page text; the hub carries none. Pay, hours, dates and
location are the owner's: never change them without his word. No ad code, no
date stamp (`stamp-page-dates.py` skips `/careers/`). The deploy runs
`build-careers.py --check`, which fails once the deadline has passed with
openings still listed. When an opening is filled, or the deadline passes
without the owner extending it: remove it from `OPENINGS`, re-run the script,
delete its page, add a 301 to `/careers/` in `_redirects` (static rules
first) and drop it from `functions/sitemap.xml.js`. The privacy policies
(section 1.7, EN, FR, ES) cover applications: used only to assess them,
deleted three months after the internships are filled, or kept two years at
most with consent. Paying interns is very likely a professional activity, so
the LCEN 1-1, I legal notice details asked for on 19 November are needed
anyway.

**Two SEO and GEO openings, from 14 December 2026** (owner: "offre de stage
seo geo intern avec comme demande pour candidater : quick win à réaliser par
vous", then "et une offre de cdi pour le même poste"). `seo-geo-intern`: the
same terms as the other internships, applications until 10 January 2027.
`seo-geo-specialist`: the owner's choices of that day, a full-time, permanent
job through Deel as employer of record (a CDI is French law; the candidates
live in New York State), $65,000 to $80,000 a year (New York law asks a
good-faith pay range on every posting for work in the state), start March
2027, applications until 31 January 2027, JobPosting `FULL_TIME` with a
yearly `baseSalary` range. Both ask, as their five lines, for one SEO or GEO
quick win on the site: the page, the exact change, why it helps. Each opening
now carries its own `deadline` (and `posted`), `careers-roles.js` exports
`DEADLINES` per role, `/api/apply` refuses a role past its day (503) and
`GET /api/apply?role=` answers for that role only, so the form disappears
from a closed page while the others stay open. `--check` fails per opening
past its day, and the meta description is held to 70 to 160 characters there.
The privacy policies (1.7) cover jobs as well as internships since that day.
The four first internships close on 20 December 2026: from the 21st the
deploy fails until they are removed (or extended by the owner).

**The candidates' contest, from 30 December 2026** (owner: "un concours de
parties", step 1 of the hiring process, as on his other site; step 2 is an
interview with HR and the founder). `/contest/` (noindex, no ads, linked from no
indexable page; the link is in the email to candidates) shows each candidate
their own points and invited friends only. The page is open to everyone since the public launch (owner, 30 December: "poste sur
les social médias qu'on lance le statedoku contest"); only `?for=candidates`, the link of
their email, shows the hiring steps and the gift. That email leaves from
contact@statedoku.com: the owner pastes names and addresses on `admin/dashboard/`,
`contest_mail` queues them, `email-worker/src/contest-mail.js` sends at minute 5 and
erases the address. Never put a candidate in the repo, a workflow input or a log.
The ranking is never public (owner:
"le classement doit pas être visible"): not on the page, not in the API, and no
rank or number of players either; the owner reads it on `admin/dashboard/`. `functions/api/contest.js`
holds the rules (`RULES`): 10 points a finished grid, 15 more when won, 300 per
invited friend who finishes 3 grids (no limit, owner's choice), 100 per public post
on X, LinkedIn, TikTok or Instagram (one per network, #contest required as the
FTC asks; never Facebook, whose rules forbid rewarding a timeline share), five grids a day,
grids from 27 October 2026 only, until 10 January 2027 at 11:59 PM New York time
(`ENDS`). A win is checked against `picks-cells.js`; a loss is the page's word.
The owner refuses a post on
`admin/dashboard/` (`/api/admin/contest`); the links never show in public. An invited
friend sees no word about hiring. Tables `contest_players`, `contest_grids` and
`contest_posts` in `STATS_DB`: a nickname and a
hashed random token, never an email, an IP or an application; candidates give
their nickname by email. `PURGE` (1 April 2027) empties them. game.js queues the
finished grid and loads `js/contest.js` only for a player who joined. Tests:
`scripts/test-contest-api.mjs`, in the deploy. The number of applications is
never overstated to candidates. After the contest: remove the page (301 to
`/careers/`), section 1.8 of the privacy pages, the API and the hook.

## SEO invariants

Re-check these after any bulk edit, and after every change to the script that
made it. Three audits, all must pass: `scripts/audit-local.py` (reads zero),
`scripts/audit-click-depth.py` (nothing deeper than 3 clicks, every learn hub
covers its section) and `node scripts/audit-sitemap.mjs` (sitemap equals the
indexable set). On 5 October a regex fix was shipped after the first two had
passed on the earlier version, and 79 pages went unreachable for a day.

- **hreflang is reciprocal.** If A declares B, B declares A. Repair pairwise,
  never by rebuilding clusters: the graph already contains clusters holding two
  pages of the same language, and a cluster rebuild would make both claim the
  same `hreflang`, which is invalid.
- **Translations are self-canonical.** A French or Spanish page with real
  content must never canonicalise to the English one. Google honours the
  canonical and drops the translation.
- **hreflang lives on the pages, not in the sitemap.** The sitemap used to
  annotate ten entries, eight of them differently from the page; it emits none
  now. Do not add `alternates` back.
- **The sitemap lists only indexable, self-canonical pages.** It is a Pages
  Function built from hardcoded entries in `functions/sitemap.xml.js` and cannot
  check the filesystem at runtime, so entries must be removed at source when a
  page is noindexed.
- **No orphans.** An indexable page needs at least one incoming internal link,
  usually from its own language hub.
- **No internal link to a path that does not exist.** Where nothing valid exists
  to point at, drop the anchor and keep the text rather than inventing a page.
- **Meta descriptions 70 to 160 characters**, balanced parentheses and quotes.

On 17 November 2026, with the owner's agreement after the analysis in
`seo-snapshots/thin-pages-2026-11-17.md`, 1,000 noindexed pages nobody had
reached in six months were deleted (404): the 750 game-by-state launchers
(`play/<game>/state/<state>/`, EN, FR, ES; 0 Bing clicks since May) and the
250 state subpages travel, food, elections, weather and economy (1 click).
No page linked to them from the index side. Do not regenerate them.

The same night, with the owner's go-ahead ("supprime et adapte tout ce que tu
veux, juste vérifie bien qu'il n'y ait pas de 404"), the remaining 453 thin
pages were folded into their best indexable equivalent by
`scripts/consolidate-thin-pages.py`: each deleted and given a 301 in
`_redirects` (state maps and sports pages to the state page, city stubs to
their state, printables to their game, the Spanish capital pages to the
Spanish state page, crossword answers to the crossword page, the World Cup
and soccer pages to their language's learn hub, the four retired top-10s to
the page that covers them), and pattern rules send the 1,000 deleted earlier
to the game or state page. The site now holds 650 indexable pages and five
noindexed admin screens and logos; nothing thin is left. Every internal link
must reach a shipped file: `python3 scripts/check-internal-links.py` (12,049
links on 17 November, 0 broken) joins the three audits. Keep `_redirects`
under Cloudflare's limits (2,000 static, 100 dynamic rules), **static rules
first**: Cloudflare counts every rule after the first dynamic one (`:name` or
`*`) as dynamic and silently skips everything past 100. The first version put
16 pattern rules on top, and 822 of 924 rules answered 404 for a night. The
link checker now fails on that order and runs in the deploy before the upload;
`verify-production.mjs` requests every rule after it and expects a 301 to the
target.

646 pages were indexable and 1,454 deliberately noindexed before that (4 November 2026:
four "top 10" pages Google had crawled and refused, whose intent a deeper page
already covers, were retired the 5 October way: `fr/learn/fleuves-des-etats-unis`,
`fr/learn/montagnes-des-etats-unis`, `es/learn/montanas-mas-altas-eeuu`,
`learn/most-populous-states`). Thin or
near-duplicate pages are noindexed on purpose, not deleted. Adding thin pages to
fix a broken link is a bad trade while AdSense is judging the site.

## Answer engines (GEO)

ChatGPT is the best-engaged source of visitors (54 engaged sessions out of 80
in the 13 October 2026 reading), and it sends them to the games: `/play/` and
`/play/place-the-state/` first. ChatGPT search and Copilot answer from Bing's
index, so what Bing knows is what they can cite.

- **llms.txt and llms-full.txt are generated.** `python3 scripts/build-llms.py`
  builds both from `data/states.json`, the ItemList on `/play/` and the listed
  pages' own titles and descriptions. It fails on a noindexed, missing or
  non-self-canonical link, on a list whose count differs from what the site
  says, and on a unicode dash. Never edit the two files by hand: the typed
  versions said three mistakes and five, midnight UTC and local, and carried
  invented state facts. Re-run after changing states.json, a game, or a listed
  page's title or description. The deploy warns when they are stale.
- **Every indexable page shows its date.** `scripts/stamp-page-dates.py`, which
  `build-sitemap-lastmod.py` runs at the end, writes a `data-page-dates` WebPage
  JSON-LD (datePublished from the first commit, dateModified from the sitemap
  lastmod, author the pen name linking to /about/) and a visible "Last updated"
  line before `</main>`, on 622 pages. Skipped: the homepages and archives
  (game screens), about, privacy, terms and legal. The stamp, and any
  dateModified value, are excluded from `reader_text`, so stamping never
  re-dates a page. After a content change: commit, run
  `python3 scripts/build-sitemap-lastmod.py`, commit the dates. The deploy
  warns when the stamps lag.
- **IndexNow runs on every deploy.** `scripts/indexnow.py` sends the indexable
  pages whose reader text changed in the push (and pages that left the index),
  never a cache-bust. The key file `a7844e0c0770e4f1a297158b783450d7.txt` at the
  root must keep deploying; it is public by design. A failed ping warns, it
  does not fail the deploy.
- **robots.txt names the AI crawlers inside the `*` group.** A named group does
  not inherit from `*`; giving a bot its own group would let it into `/api/`.
  On 15 October 2026 every one of them got a 200 from the edge.
- **Each play page previews as itself.** The 21 games and the hub, in three
  languages, used to share a "Memorize the 50 State Capitals" card. Now
  `scripts/build-game-og.cjs` renders `og/og-play-<slug>-<lang>.jpg` (title
  and first sentence from the page, the US map, the answer set lit for the five
  map games) and `scripts/set-game-og.py` points og:image, twitter:image and
  the Game JSON-LD at it. Re-run both after renaming a game or changing its
  answer set.
- **The game right after the table.** On 16 November 2026 the capitals page,
  which offers its capitals games right after its list, kept 19% of its
  visitors; the 13 colonies, Confederate states and abbreviations articles,
  whose game link sat near the foot, lost 89 to 98% (3% of visitors reach 90%
  of a long page). Since 17 November each of them (EN, FR, ES where they
  exist) carries an `after-table-cta` line after its first table. A new
  reference page with a matching game does the same.
- **Lead with the answer.** The pages that earn clicks open with a direct,
  checkable answer (states and capitals, 13 colonies, electoral college,
  abbreviations). A new reference page does the same.
- **Sources are linked, games are linked** (30 November 2026, SEO/GEO/AEO
  audit). `scripts/link-sources.py` links the first mention of each official
  source in a page's reading text (Census Bureau, USPS Publication 28, USGS,
  NGS, NPS, NOAA, BEA, BLS, MERIC, National Archives, MIT Election Lab, FEMA):
  346 links on 218 pages, marked `data-cite`. `scripts/link-games.py` puts one
  "Test yourself" line with two or three fitting games before the date on the
  100 EN and ES state pages, the 250 subpages and the articles that linked no
  game (935 links on 445 pages): on 28 November Google had indexed 3 of the
  63 game pages and never crawled `/play/`, and no state page linked a game.
  Both are idempotent; re-run them after adding pages, and after any page
  generator (`build-election-pages.py`, `build-house-seats-page.py`,
  `build-colorado-river-page.py`, `build-us-flag-page.py`...), which rewrites
  its pages whole and drops both. `reader_text` drops
  both (a `data-cite` link keeps its text, the game line between its
  `practice-games` markers goes), so neither re-dates a page. Never put new
  prose inside those markers.

## Facts on the page

Rankings "of the 50 states" are computed over the 50 states. The Census files
also rank DC and Puerto Rico, and a density rank taken straight from them once
told readers Alaska was "the 52nd most densely populated" of 50.

State highpoint elevations have one figure per peak, in
`scripts/data/highpoints/highpoints.json` (NAVD 88, Mauna Kea on local mean
sea level; every row checked on 4 November 2026 by an independent pass against
NGS datasheets, USGS 3DEP lidar and NCAT, which caught ten wrong rows in the
first draft, most of them from Wikipedia footnotes citing Peakbagger). Delaware
is "about 450 feet", beside the Ebright Azimuth marker, which is a few feet
lower. Mount Rainier stays 14,411 ft (USGS); the 2024 independent survey is not
adopted. `python3 scripts/check-highpoints.py` reads every page and data file
and must report 0 differences; run it after any edit that quotes a highpoint.

Data articles are generated, not hand-typed. `scripts/build-house-seats-page.py`
builds the three House-seats pages from the Census apportionment file in
`scripts/data/`, computes the figures its prose quotes and asserts the main
ones (36 asserts; on 1 December 2026 a fact-check found the seat changes,
Ohio's 15, California's growth, Florida's ratio and the South's range
computed but not asserted, all correct); edit the script, not the HTML, and
re-run it after the 2030 census.

On 5 October about 300 errors were corrected on the state subpages and 333 in
the learn articles, each one confirmed by a second, independent check before
it was applied. New copy gets the same treatment: a claim of "the only" or
"the first" is the most common way these pages were wrong. The agent in
`.claude/agents/fact-checker.md` is that second check: run it on the diff of
any content or clue change; it reports one verdict per claim with its source.

`data/states.json` drives the game. On 5 October an audit of every clue against
its label found about 50 wrong values (Salt Lake City missing from "capital
starts with S", Arizona still credited with an NHL team, New Hampshire a swing
state, Tennessee on Eastern time...) and 30 pop-culture clues whose answer set
no list can make complete (film settings, "has islands"). Correcting the data
would have changed every grid already played, so `js/puzzle.js` carries a
cut-over: `DATA_FIX_FROM` is 2026-10-07, `STATE_FIXES`, `LIST_FIXES` and
`PC_FIXES` hold both the old and the corrected values, and `RETIRED_FROM_FIX`
takes the open-ended clues out of the pool from that date. Grids dated before
it come out byte for byte as they were; this was checked on every date from
1 June 2026 to 31 March 2027, and the later grids were checked for a unique
solution and for cells that match the corrected data.

Glosses (`constraint_help`) describe the corrected data. On a grid dated
before the cut-over, `Puzzle.helpFitsDate` hides the gloss of any clue whose
answer set changed, so an archive grid never contradicts its own `?`.

The pop-culture clues load from `constraints-live.js`, injected by a script
tag. `getPuzzle` waits for it: a grid generated before it lands is built from a
smaller pool, differs from everyone else's and used to be cached that way.

`DATA_FIX2_FROM` (2026-10-24) is the second cut-over, in `STATE_FIXES2`:
Minnesota joined "double letter", and the day before a grid, whose row group
is avoided, is computed in UTC. It used to be local midnight, so east of UTC
(France, Spain) 23 of 304 grids differed from the Americas'. Before the date
every time zone keeps the grid it was shown; from it all zones share one.
`DATA_FIX3_FROM` (2026-10-27) changed how grids are made, at the owner's
request ("je suis pas fan du puzzle du jour"). The old pool of 150 clues held
fuzzy ones (Sun Belt, Deep South, swing state), trivia (Taylor Swift tour,
birthplace of two presidents) and disputed ones (name origins), and 65% of
cells accepted a single state. `V3_POOL` keeps clues that a map, a list or
the name itself settles, in families (regions, time zones, population,
coasts, borders, rivers, statehood eras, capitals, names), with at most two
name clues a grid, every cell between two and nine answers, and a full grid of
nine different states. On 25 October 2026 the owner asked for as many
original, Metrodoku-like clues as possible, guessable and educational first:
33 more joined (national parks, fourteeners, the flattest states, Yellowstone,
the Ohio, Colorado and Rio Grande, the Appalachian and Oregon trails, the Pony
Express, the Louisiana Purchase, the Mexican Cession, the Northwest Territory,
Civil War border states, former US capitals, Olympic hosts, the Ivy League,
NASA centers, three state birds, larger than the UK, more cows than people,
capital and name games), 94 in all. Their sets sit in
`V3_LISTS` with the edge case each gloss settles; every one was checked by a
second, independent pass ("was once part of another state" was dropped: the
standard lists disagree on Vermont; "once an independent country" too: no
column can meet three states with nothing else in common). Re-check the state birds after each
Florida session (a flamingo bill died in March 2026) and the national park
count when Congress adds one. The grids come from `V3_SCHEDULE`, twelve
characters a day (two per clue, an index in base 64, since the pool passed 64)
for two years, built by `node scripts/build-puzzle-schedule.cjs` with the
whole history in view: no set of six clues ever repeats, no clue of yesterday
is in today's grid, every clue's turn comes round. Past the schedule's end
(26 October 2028) a generator from the date takes over; rebuild before then.
Clues are only ever appended to `V3_POOL`: the schedule indexes it.
The next correction needs a fourth cut-over date, not an edit to these:
any change to states.json, `LIST_CONSTRAINTS` or constraints-live.js without
recording the old value for earlier dates rewrites grids people have played.

**Presidential election maps, from 13 November 2026** (owner: "une electoral
map des US... remonter plusieurs années en arrière"). `learn/presidential-election-maps/`
and its FR and ES versions show every election from 1804 (the first under the
12th Amendment; before it electors cast two votes for President) to 2024, each
state coloured by the candidate who won its electoral votes, with the popular
vote by state from 1976. The 50 English and 50 Spanish state pages carry a
"How <state> voted" section before their FAQ. Data: `data/elections/president.json`,
built by `scripts/elections/build-election-data.py` from the National Archives
pages (parsed by `parse-nara.py`, public domain) and MIT Election Lab's file
(CC0), both kept in `scripts/elections/sources/`; it asserts every state's
popular-vote winner against its electoral votes and the national totals. Pages:
`build-election-pages.py` (the figures in the prose computed, the main ones asserted)
and `add-state-voting.py` (idempotent, between `<!-- state-voting -->`
markers); the map is `js/election-map.js`. After the 2028 election: add the
year to the sources, re-run the three scripts. Step 2, agreed with the owner,
is a county view from 2000 (MIT Election Lab county file, CC0).

**Population 2026, maps and the state list, from 23 December 2026** (owner:
"améliorer significativement l'inbound et les visites organiques"). Three
families, all generated, never hand-edited; `sh scripts/rebuild-articles.sh`
rebuilds them and the source links, then commit and run
`build-sitemap-lastmod.py`. The shared page shell is `scripts/article_kit.py`.
- **Population**: `scripts/population/popdata.py` reads the Census file
  `scripts/data/population/NST-EST2026-ALLDATA.csv` (Vintage 2026, released
  17 December). `build-population.py` writes the rankings (EN, FR, ES),
  `/learn/states-losing-population/` and
  `/learn/2030-census-house-seats-projection/` (method of equal proportions,
  asserted against the real 2020 seats), two maps and a CSV;
  `add-state-population.py` writes the population and map sections, the
  title and the description of the 100 EN and ES state pages (Colorado EN and
  Wyoming ES keep their titles: they already rank). Each December: add the new
  file, change `YEAR`, fix the asserts and the prose they guard, fact-check.
  Since 30 December 2026 it also writes, right after `<!-- state-map -->`, a
  JSON-LD array of two ImageObject (the state map and the county map) with
  the licence, credit and creator of `/learn/us-map/`; `reader_text` drops it
  (`MAP_LICENCE` in `build-sitemap-lastmod.py`), so it never re-dates a page.
- **Maps**: `scripts/maps/build-state-maps.py` (50 state maps with cities and
  50 county maps, `img/maps/states/`) and `build-us-maps.py` (the country with
  names, capitals, abbreviations, blank, `img/maps/us/`), from Census
  boundaries, gazetteer and 2025 city and county estimates, and Natural Earth
  for the neighbors. The source files are not in the repo: the folder is the
  scripts' first argument. `/learn/us-map/` and its FR and ES versions offer
  them as PNG, SVG and PDF, free with credit: "us map" and its variants are
  the largest demand Bing showed that the site did not serve.
- **`/learn/list-of-us-states/`** (`scripts/build-state-list-page.py`): the
  list to copy or download (CSV, Excel, JSON in `data/us-states.*`), made for
  developers and teachers to link to.
- **Time zones**: `scripts/timezones/build-time-zone-maps.py` (National Weather
  Service county zones and the Department of Transportation's polygons, both
  public domain, in a folder given as argument) draws the country map on the
  real line, a county map of the 12 states it cuts, and
  `scripts/data/time-zones.json`; `add-time-zones.py` writes the time section,
  quick stat and FAQ answer of the 100 EN and ES state pages, and the clocks,
  city table and clock-change dates of the three time zone pages. `js/local-time.js`
  fills the live time; without it the UTC offsets stay. When Congress changes
  daylight saving time (the House passed a bill in July 2026) or a county
  moves (49 CFR part 71), edit there. The dates table covers 2027 to 2031.
- **Abbreviations**: `scripts/add-abbreviations.py`, from the USPS Historian's
  table (`scripts/data/state-abbreviations.json`, 1831 to 1963): the three
  list pages, the 18 `learn/what-state-is-*` pages, the state pages' answer.
`rebuild-articles.sh` runs both. PNG and PDF of a country map:
`node scripts/maps/render-us-maps.cjs <part of the name>`, then quantize to
128 colours.
- **News articles** (owner, 23 December 2026: "just post 10 new articles... about news"):
  ten English pages under `/learn/` (governors, senators and House seats, minimum
  wage, permanent daylight saving time, Chiricahua, Colorado River cuts, Illinois
  and Indiana, redistricting, 2026 heat records, the 51st state), all from
  `scripts/news/build-news.py`; its docstring and `scripts/content/QUEUE.md` list
  when each goes stale. `scripts/news/link-news.py` writes the one "In the news"
  line of the 50 state pages and 20 guides between `news-links` markers, which
  `reader_text` drops; re-run it after any page generator, and take a retired
  article out of its list. Political pages stay neutral: results, dates, sources.
**A keyword reading (`bing-keywords-*.json`) covers 90 days, not a week**: until
23 December 2026 the queue and the journal called its figures weekly, 13 times
too high.
A reading page's `.tbl-scroll` no longer scrolls on a phone (config.js): the
table itself does, or its first column was cut off.

Name clues (starts with, letter counts, "New", double letter...) read the
English name, so their French and Spanish labels say "(en anglais)" /
"(en inglés)": read on "Dakota du Nord" or "Nueva York", 29 of 55 French and
40 of 55 Spanish grids had a cell whose answers changed.

## Endpoints and keys

The repo is public, so nothing here may depend on an address or a key being
unknown.

- **Email sign-up is double opt-in.** `/api/subscribe` stores a new address
  inactive and mails a link to `/api/confirm`; only that turns it on. An active
  address is never changed by a new sign-up and an unsubscribed one never
  switches back on without a fresh confirmation, so nobody can subscribe a
  third party. The endpoint only takes `application/json`, which forces a CORS
  preflight. Unsubscribe deletes the row (erasure, not a flag), and both confirm
  and unsubscribe need a POST from a button, because mail scanners follow GET
  links. **Confirmation only happens when `RESEND_API_KEY` is set on the Pages
  project**, which it was not on 23 October 2026 (the reminder worker has its
  own key): until it is, a new address is switched on directly and no mail is
  sent. Refusing instead (503) turned every sign-up away, so do not.
- **Keys travel in headers, never in a URL.** `/api/stats` and the admin API
  read `x-admin-key`, the two workers read `x-trigger-key`, all compared in
  constant time (`functions/_shared/auth.js`). A key in a query string ends up
  in logs and browser history.
- **Admin pages keep the key in `sessionStorage`** and escape every value they
  render: a subscriber row is attacker-controlled text.
- **Click tracking names nobody in code.** The addresses whose email clicks are
  recorded come from the `CLICK_TRACK_EMAILS` secret (comma separated), in both
  the email worker and `/api/track/email-click`. Unset means none.
- **No secret ships to the browser.** Until 29 October 2026 `config.js` held
  `ADMIN_HASH`, an unsalted SHA-256 of the dev-panel password that any visitor
  could brute-force offline. The `#admin` panel now sends the key to
  `/api/admin/verify` (rate limited, constant-time, `ADMIN_API_KEY` or
  `STATS_ADMIN_KEY`), and the hash and `bin/set-admin-password.mjs` are gone.
- **Error bodies are generic.** Never return `e.message` from a function.
- **Rarity counts, `/api/picks`** (7 December 2026). When a grid dated
  27 October 2026 or later ends, the page POSTs its correctly placed states
  once per device (`statedoku_v1_picks_sent` in localStorage); the Function
  adds one to `(puzzle_date, cell, state, n)` in the D1 table `picks` of
  `STATS_DB` (cell -1, state `*` counts the players) and stores nothing else.
  It keeps a state only where it fits, from `functions/_shared/picks-cells.js`,
  generated by `node scripts/build-picks-cells.cjs` from js/puzzle.js: re-run
  it after any schedule rebuild, clue appended to `V3_POOL` or cut-over (the
  deploy runs `--check` and `scripts/test-picks-api.mjs`; a stale table only
  drops good picks). The IP is read for the in-memory rate limit only, as the
  privacy pages (1.4) say. Shares show from 5 players (`MIN_PLAYERS` in
  game.js), counted among the players who filled the cell.
- **Workflow actions are pinned to a commit SHA**, with the tag in a comment.

## Site chrome, search and the mini-games (7 December 2026)

**`config.js` draws the site's chrome on every page except the homepages,
admin and widgets**: a skip link, a search button (`/` key outside games), the
sections (a row from 900px, a menu below), the languages a page exists in
(read from its own hreflang), and on reading pages a folded "On this page"
list, phone-fitted tables and click-to-sort on columns that can only sort one
way (numbers, English dates, plain names). No page markup carries any of it,
so nothing was re-dated; a new page gets it by loading config.js. Never add a
header nav by editing 2,000 files. The search is `js/search.js` over
`data/search-{en,fr,es}.json`, built by `python3 scripts/build-search-index.py`
from the indexable pages (re-run after adding, removing or retitling a page;
`--check` warns in the deploy); it runs in the browser and sends nothing.
`ALIASES` there holds words from Bing's long questions. The 404 pages prefill
the search from the missing address.

**The 21 games share `js/play-kit.js` and `css/play.css`** (63 pages and the
3 hubs; bump both there on any edit). Each game calls `SDPlay.finish()` and
`SDPlay.miss()`: the result card reviews every miss with the right answer,
shows the personal best and a streak (`sds_play_<game>` in localStorage), and
Play again restarts in place instead of reloading. From 7 December the
behaviour report's same-page replays on games fall to zero (replays are extra
`play_start` events), `play_complete` carries `mode`, and the five map games
send `play_start` when the map is tapped first, so their start counts jump
that day. Start is on the first phone screen on all 63 pages. States
Connections deals 24 boards per language from
`scripts/play/build-connections-boards.py` (one solution each, `--check` in
the deploy; keep the "24" in its three articles in step). Place the State has
an All 50 level; Capitals Match keeps its classic ten states and adds a
random board. The game articles describe the mechanics in detail: any change
to a game's rules must be checked against its own article.

**Second pass, 7 December 2026.** Daily game: `Store` in game.js is the only
way it touches localStorage (memory fallback, so private mode plays);
`_checkDay` and `_syncFromStorage` handle midnight with the page open and two
tabs (a grid finished after midnight still moves the streak); a load-failure
message and retry replace an endless placeholder; the address decides the
language and a short script at the top of `index.html` sends an outside
arrival with a saved FR or ES choice to that homepage (keep `<meta charset>`
first in that head); Back closes the picker and dialogs through CloseWatcher,
never pushState; nothing opens by itself over a result (the email dialog no
longer does); "A random grid" on the result card and in the archive. "Your
progress" (`js/progress.js`, loaded on demand from the menu config.js draws
and from the stats dialog, versioned by `CONFIG.PROGRESS_VERSION`) reads only
the browser's storage and the search index's game list. `sw.js` keeps no
cache on purpose. Games: "Retry the N you missed" on 19 games (not
Connections or Capitals Match; 57 articles say so in `sdp-retry-note`),
never touching best scores; the click-all map games are playable with a
screen reader (named states and a list); the map is one tab stop with arrow
keys. The games now send `play_start`, `play_complete` and `play_retry` to
`/api/events` without a cookie (columns `game`, `mode`, `score`, `total`; the
21 slugs in `GAMES` in events.js must match `play/`); `/api/stats` returns
`play` per game, 7 days against 7. D1 game counts start on 7 December 2026:
compare D1 with D1. `/api/events` refuses non-JSON (415) and allows 120 a
minute per address. Tests: `scripts/test-events-api.mjs` in the deploy.

**State Flags shows real flags, from 7 December 2026.** It used to draw the
flags itself. The 50 current flags are WebP images in `img/flags/` (480 px,
446 KB in all), built from Wikimedia Commons by
`node scripts/play/build-flags.cjs` from `scripts/play/flags.json`, which holds
per state the Commons file, licence, the state's own source (law or official
page) showing it is the current flag, the date checked and a written
description in three languages. File names are hashes, never the state: the
image is on screen before the answer, so its name, its alt text ("A state
flag: which state is it?") and its description never give the state away
(the alt names it once answered). Levels Easy (10 of 20 distinctive flags),
Normal (15), All 50 (5 lives); wrong choices come from look-alike groups and
the same region; a slow (3 s) or failed image shows the description instead.
The script also writes `img/flags/CREDITS.md` and the flag pictures of the
three flags articles (`state-flags-gallery` markers, every `data-flag` img);
`--check` runs in the deploy. A flag changes (Maine, Massachusetts and
Illinois have had votes or commissions): check the state's source, edit its
line (`v` + 1, `checked`, the three descriptions), re-run, look at the image,
fact-check, and say so in the three articles.

## Weight

Do not inline the US map. `/data/us-map.svg` is 218 KB; inlined it cannot be
cached and is re-downloaded on every navigation. The 21 play pages fetch it and
build their game once it lands. That took them from 243 KB to 25 KB each.

## Layout

- `index.html`, `fr/`, `es/` are the three homepages, each running the daily game.
- `careers/` the hub and one page per open internship (22 November 2026).
- `states/` 301 pages, `learn/` 88, `play/` 27 (plus 22 each under `fr/play/` and `es/play/`), `cities/` 1 (the hub), `regions/` 14 (17 November 2026, after the consolidation).
- `js/` game logic: `game.js` loop, `puzzle.js` generation, `i18n.js`,
  `constraints-pending.js` and `constraints-approved.js` for the pop-culture pool,
  `play-a11y.js` shared by the 63 game pages (keyboard access to map states and
  tiles, live feedback, taps in the water next to the smallest states).
- `data/` `states.json`, `translations.json`, `tweets.json`, `us-map.svg`.
- `functions/` Cloudflare Pages Functions, including the sitemap.
- `bot/` the posting worker, `email-worker/` the reminder worker.
- `tmp/` and `marketing/` local only, gitignored, and absent from the whole history.

## Design

Navy `#0F2147`, red `#DC2626`, gold `#F59E0B`, green `#059669`, Inter
throughout. The grid follows Metrodoku: separated cards with a 10px gap and a
2px border each, flat fills rather than gradients, state carried on the border.
Not a bordered table.

On 25 October 2026 the owner found the site "trop AI slop" and asked for the
homepage to hold the game only, after metrodoku.fr. So: the three homepages
are a light page (`body.home`). Later the same day, "uniquement le jeu" and
"sur mobile c'est beaucoup trop lourd": one header line (the logo, a how-to-play
icon, a stats icon, the languages), the day on one line,
the grid with square cards, a small "give up" button and the mistakes as five
circles, then a single line of small links at the foot of the page (they keep
every hub one click from the homepage, which the click-depth audit needs).
The rules open once on a first visit, from a small inline script right after
their markup (since 30 November 2026: opened by game.js after the data loaded,
they were the homepage's Largest Contentful Paint at 4.6 s on a phone; 2.4 s
now); game.js finds the same key and leaves them alone. The end of a game is a plain card under
the grid, no confetti. No email banner, no card list, no text block: do not
bring them back. On a 390px phone the whole game fits one screen.
Each clue card shows one emoji above its label, at the owner's request
("mets des emoji dans les critères"): `CLUE_ICON` in game.js, drawn by the
grid and the picker only, hidden from screen readers; the labels themselves
stay plain text. Every clue a grid has ever used has one, the clues of the
grids before 27 October included, so the archive looks the same.
Site-wide the header is a white bar, no navy band. The owner then asked for the
brand back ("ajoute des drapeaux US, le logo Statedoku"): every header shows
the S filled with the flag (`logo-mark-192.png`, drawn by CSS as `::before` of
`.logo` and `.wordmark`, so no page's markup changed), then State in navy and
doku in red, as on the social card. On the homepages the empty top-left grid
card holds the US flag (`flag-us.svg`, 50 stars, official proportions) and the
win card shows it before its title. Decorative emoji in labels and arrows at
the ends of links were taken out of every page (`reader_text` ignores them,
so that dated no page). Keep it that way: no emoji to decorate a heading, a
chip or a link (the clue cards are the one exception); the flag is an image.

About 390 KB of the homepage's 808 KB on a phone (25 October 2026) was the
AdSense script and what it pulls in; it left the homepages on 1 December 2026
(above). GA4 is 178 KB more, after consent only. Our own files are about 190 KB.

**One hint per grid, from 17 November 2026** (owner's choice after the
16 November audit: 26% of finished grids won, 43% of shown grids got a first
move). The picker of a cell (empty, or holding a wrong state) shows a Hint
button: it places a state that fits both clues, is not used elsewhere and,
when one exists, still lets the grid be completed (`_hintFor`, using
`_isStillSolvable`); the cell gets a gold ring, the share text a bulb, the
progress keeps it (`hint`), D1 counts `puzzle_hint` (`/api/stats` daily
`hints`). The search shows states from 3 letters typed (it was 4). Compare the
win rate and the first-move rate from that date with the weeks before.

**The daily game, from 7 December 2026** (owner: "deep fix tout... ajoute des
features librement"; built by a parallel agent and re-tested before shipping).
Before the first move each empty cell shows a plus and one line, "Tap a cell,
then type a state", stands where Give up appears after it. The picker matches
from the first letter, on names in the player's language and in English, and
on the postal code from two letters; it always lists the fifty states, never
a cell's answers, marks a state already placed and a state already refused in
that cell ("Already tried here", costs nothing, kept in the saved game as
`tried`). A wrong pick names the clue the state misses, only where
`Puzzle.matches` reproduces the grid's cells (every grid from 27 October; the
older archive grids show the plain message). At the end: a lost grid shows an
answer in each empty cell, every accepted answer is listed per cell, the
rarity shares and a rarity score (sum of the nine shares, 900 at most) come
from `/api/picks`, a countdown to local midnight, a link to the latest
unfinished grid, richer stats (best streak, mistakes in won grids, the last
14 days). Share text dates read "Dec 7" in each language. The consent banner
waits behind an open dialog. Solve time counts time with the page in view
(`activeMs`). Compare `puzzle_first_move` and the win rate from this date.

**Players' ratings, from 18 November 2026** (owner: "ils ont la possibilité de
noter le jeu et laisser un commentaire ? Si non mets en place"; there was no
way before). `js/feedback.js`, loaded on the three homepages and the 63 game
pages, adds five stars and then an optional comment under the result of a
finished game: the solved and game-over cards of the daily game, the
`#g-result`, `#pts-result` or `#ab-result` card of a game. It needs no change
to game.js or the games, and injects its own CSS. One rating per device per
puzzle date (daily) or per page (games): a random id in localStorage makes a
second star or a comment update the same row. `/api/feedback` stores it in
the `feedback` table of `STATS_DB` (created by the first rating): stars, the
comment (600 characters at most, control and bidi characters stripped), page,
puzzle date, won or lost, language, country. No IP, no email field, and the
widget asks for none. Same origin and JSON-only rules as `/api/events`.
**The comments are visitors' free text and never enter the public repo**:
the owner reads them on `admin/dashboard/` ("Avis des joueurs", same key as the
stats, rendered as text only) through `/api/admin/feedback`; `/api/stats`, and
so `audience-snapshots/`, carries counts and averages only (`ratings`). The
privacy policies describe the form since 19 November 2026 (section 1.5).

Constraints that do not explain themselves carry a `?` opening a plain-language
gloss, from `constraint_help` in `translations.json`. Constraints like "Starts
with M" carry none, so the affordance means something when it appears. A gloss
must never name the states that satisfy a constraint, and the game must never
announce how many answers a cell accepts while it is being played. Once a grid
is over (won, lost or given up) the result card lists every state each cell
accepted (7 December 2026, below); that is the only place they appear.

## Tweets

`data/tweets.json` is a two-slot bank, version 2. The 13:00 UTC run posts from
`game` and links to the puzzle; the 23:00 run posts from `page` and links to the
page that tweet is about. 200 and 400 entries, indexed by day number, advancing
independently so a missed run cannot desynchronise them. Rebuild with
`python3 scripts/rebuild-tweet-bank.py`.

X forbids duplicative posts, which is why the bank has no repeated text.

From 5 November 2026 the 13:00 UTC run posts one short video instead of the
game tweet on every day the video list covers (no third cron: Cloudflare's free
plan counts cron triggers per account), through Buffer: `data/videos.json` lists them from its `epoch`, each with its
post text and the URL of its MP4 under `/media/videos/` (Buffer takes no
upload, it fetches the file from that URL when it posts, so the files must
stay deployed). The list is 100 videos long; once it is used up the run posts
the game tweet again rather than repeat a video. The videos are built by `scripts/video/`
(README there) from the game's corrected data only; every post text is unique.
Build a new batch, append it to the list with a later epoch or extend it, and
redeploy the bot only if `bot/` changed (workflow "Posting bot (Buffer)", mode
deploy).

From 5 November 2026 the same 100 videos also go to **TikTok (@statedoku) and
YouTube Shorts (@Statedoku)**, one a day in the 23:00 UTC run (late afternoon
in the US), counted from `shorts_epoch` in `data/videos.json` and not before
`shorts_from` (video 1 was posted by hand that day; 4 to 10 were scheduled by
hand in Buffer on 7 and 8 November, at the owner's request, with the epoch
moved back so the bot resumes with 11 on 9 November; `POST_AT` in the post
mode schedules a batch at given times). They use the safe-zone versions under
`media/videos/tiktok/` (subtitles raised above the platforms' overlay, built by
`scripts/video/make-tiktok-videos.sh`) and each platform's own text, stored in
`data/videos.json` by `scripts/video/make-tiktok-captions.py` (no link, TikTok
does not make it clickable; AI-generated label, the voice is synthetic) and
`scripts/video/make-youtube-shorts.py` (title, description, category
Education, not made for kids). Re-run both after `build-bank.cjs`, which would
drop those fields. The Buffer account is Statedoku's alone since 5 November
(X, TikTok, YouTube; Coincheur has its own): `bot/buffer-check.mjs` finds the
three channels and the deploy mode sets their ids on the worker. Mode `post`
of the bot workflow sends one post now (`bot/buffer-post.mjs`): text to X, or
a video of the list to TikTok and YouTube. The packs (profile, bio, banner,
settings) are in `scripts/video/tiktok/` and `scripts/video/youtube/`.

**Format tests, from 10 November 2026.** The quiz videos did not take off
(500 to 1,000 views a Short, next to nothing on TikTok) and the owner asked
for very different kinds of video, on TikTok and on X alike, then for
something "vraiment wow". Fourteen formats, one video each, sit in
`data/videos.json` with `exp: true` at the place the bot reads next: TikTok
and YouTube from 10 to 23 November, X from 11 to 24 November (its `epoch` was
moved for that). Ten are still slides (`scripts/video/make-experiments.cjs`:
NASA photos, puns, a time-lapse, blind ranking, three clues, upside-down
outlines, zoom out, wrong label, letters, one grid cell). Four are real
animation at 30 frames a second (`make-anim.cjs`, `anim.html`,
`render-anim.py`): rules knocking states off the map until one survives,
bouncing balls eliminating state tiles, the map assembling itself in
statehood order as a loop, a pen drawing a border. `add-experiments.cjs`
places them and must be re-run after `build-bank.cjs`.
The owner liked the animations and asked for thirty more the same day
(w05 to w34, two more scenes: a spinning outline, a missing state): they
follow in the list, TikTok and YouTube from 24 November to 23 December, X a
day later.
**One video a day from 11 November 2026** (owner: "1 vidéo par jour"): the
23:00 UTC run posts the day's video to TikTok, YouTube and X at once
(`postShorts` in `bot/src/worker.js`; on X the video replaces that evening's
page tweet), and the 13:00 run is the game tweet again. The `epoch` of
`data/videos.json` no longer drives anything; `shorts_epoch` does, so X now
gets the same video on the same day as the other two.
**Reordered on 16 November 2026** from the YouTube views (owner: "sélectionne
mieux, n'en génère pas de nouvelles"): `scripts/video/reorder-queue.py` keeps
the posted videos in place and puts the animations first (the map building
itself leads, 1.8K views), an untested slide format every fourth day, the old
quizzes last (from 24 December). Re-run it after `add-experiments.cjs`, and
after a new reading changes the ranking (its `SCENES` list); the calendar in
EXPERIMENTS.md no longer gives the dates.
**Winter series, 24 December 2026 to 12 January 2027** (owner: "relance les
vidéos... une série de Noël fin d'années hiver"): twenty animations, y01 to
y20, `make-winter.cjs` (texts, facts asserted, frames), `render-anim.py`
(voice), `add-winter.cjs` (into the list; re-run it after any script that
rebuilds or reorders `data/videos.json`). Six new scenes in `anim.html`:
`places` (guess the state of a real place), `lights`, `santa`, `therm` (NOAA
state records), `melt`, `fit`. The old quizzes resume on 13 January: read the
views before that and build more of what worked. Buffer's Free plan takes one
YouTube Short per 24 hours since December 2026: the bot posts on the quarter
hour (`bufferDueAt`), and never schedule a second Short by hand on the same
day. Mode `check` of the bot workflow lists the last posts and their errors
(`bot/buffer-recent.mjs`); look at it each Saturday.
**Duo series, from 28 December 2026** (owner: "ça tourne en rond", 100 videos
as different from one another as possible, no shared look). Each video is its
own world (`scripts/video/worlds/`, README there; `FETE=1` adds lights and snow
for the holidays). `scripts/video/duo.json` gives the day, texts and author
(`by`: claude or chatgpt, half each; the views compare them), `add-duo.cjs`
places them: re-run it after any script that rebuilds or reorders the list.
No people drawn in code: the owner refused them outright on 28 December.
People and realistic scenes come from an image generator, always invented
characters. A new video ships only after both authors reviewed it.
Real animation only (owner, 28 December 2026: "trop juste des illustrations"): in every
shot something or someone does a full action; a zoom on a still does not count. z12 to
z14, stills with camera moves, sit in `waiting` in `duo.json` until they are animated.
z19 (30 December) announces the contest: `page` in `duo.json` sends the three texts to that
page instead of the homepage.
News videos (US and Cuba, z04 to z11, 28 December 2026): `plain: true` in
`duo.json` drops the call to play. Each claim is attributed, dated on screen and
fact-checked; no footage of strikes, no side taken, no holiday lights.
`scripts/video/EXPERIMENTS.md` holds the calendar and how to read the result;
read it on 24 November and build more of what worked. Photos are NASA's only
(public domain, credits in `scripts/video/photos/CREDITS.md`).

Every footer links the three accounts (X, TikTok, YouTube, `rel="me"`) next to
the Reddit community, except the widget screens (about, privacy and terms
followed on 19 November 2026, after the third review); the homepages list them in `sameAs`.
The footer is boilerplate for `reader_text`, so this dated no page.

Every tweet carries one or two hashtags, in a rotation per angle rather than one
fixed block, which X reads as a spam signal when it repeats across hundreds of
scheduled posts. `scripts/add-tweet-hashtags.py` is idempotent and must be
re-run after a bank rebuild, which would otherwise drop the tags.

## Search performance readings

`.github/workflows/seo-snapshot.yml` runs every Friday at 17:17 UTC (and
`audience.yml` at 17:09) and commits raw JSON to `seo-snapshots/`. Read the
committed file; do not ask for a live API call. Until 5 December 2026 both ran
on Saturday at 01:09 and 01:17; GitHub started them later every week (07:00 on
31 October, 08:59 on 5 December) and the search snapshot landed after the
routine had begun on 28 November and 5 December. Files are named by the run
date, so the readings are now dated Friday.

The weekly SEO routine reads it on **Saturday at 09:00 UTC**, sixteen hours
later, running on Opus 5.5 in a persistent host session that carries the repo
(a routine that spawns a fresh session gets no repo and no push rights). It
appends a line to `seo-snapshots/JOURNAL.md` every week: the scheduler reports
success on delivery of the wake-up, not on the work, so the journal is the proof.

A **daily content session** (from 4 November 2026, at the owner's request)
runs Sunday to Friday at 10:13 Paris time in its own persistent session and
ships one content unit a day: a page that measured demand calls for, or a
real deepening of a page that already ranks. It follows `scripts/content/DAILY.md` and takes the
next item of `scripts/content/QUEUE.md`; at most three new pages a week, never
a family of template pages, nothing shipped when the fact-check or an audit
fails. Its journal lines are tagged `(daily content)`: read them on Saturday
before choosing the week's change, so the two sessions do not redo or undo
each other's work.

### The order of priorities

Without this order in mind you will build something that measures very well what
does not move. It is the trap of this kind of arrangement.

1. **Authority**, meaning inbound links from other sites. The dominant factor
   and the ceiling on almost any young site. You cannot lift it and must not
   try: no buying, no directories, no artificial exchanges. Say it once to the
   owner, clearly, then work on the rest.
2. **Indexation.** A page missing from the index cannot rank, however good the
   work done on it. It is measurable and almost nobody measures it, which is why
   `scripts/collect-gsc-index.mjs` exists.
3. **Depth on commercial intent.** Pages that answer an intent to act, not
   pages that inform.
4. **Trust signals.** About page, named author, complete legal notices. Never
   fill that gap by inventing a person, a background or a figure. Ask for the
   material.
5. **Technical and on-page.** Usually already done, and what one flogs out of
   habit because it is the easy part.

### What the readings hold

- `gsc-*.json` performance, six cuts including **query x page**, the one that
  says which page Google actually serves for a query. Cannibalisation and wrong
  internal targeting live there, and the manual CSV export does not contain it.
- `gsc-index-*.json` index coverage, one row per sitemap URL: verdict, coverage
  state, robots state, fetch state, and both canonicals. **Google's chosen
  canonical differing from the declared one is always a real defect** and is
  invisible from the page itself.
- `bing-*.json` performance and crawl anomalies, which Google does not report.
- `bing-keywords-*.json` keyword demand, independent of this site. Without it
  the analysis is a closed loop: performance data only ever reports queries the
  site already appears on, so it can improve what exists and can never find
  demand nobody serves.
- `bing-submitted.json` the register of URLs already pushed to Bing. Re-sending
  the same list burns the quota and teaches Bing nothing.

Collection is deliberately separate from analysis. The keys live as GitHub
secrets, readable by that action and nothing else, so a session that analyses
the data cannot leak a credential into a transcript or an error body. It also
turns the history into git: Search Console keeps sixteen months and only shows
deltas in its own UI, so once a week is archived, comparing two periods is a
diff.

`seo-snapshots/` is in `.deployignore` and in the deploy guard, and the deploy
trigger ignores it, so a weekly reading never republishes 2,000 pages. The same
three places hold `audience-snapshots/` back.

### Audience readings

Visitor paths (source, landing page, time, next page, exits, game funnels) are
summarised every Saturday in `audience-snapshots/behavior-*.md` by
`scripts/report-behavior.py`; the README there says how exits are estimated.
Microsoft Clarity (session replays, heatmaps) loads from `config.js`, now on
every page except the 63 print versions, the 3 widget pages, `admin/constraints`,
`api/` and `logos/`, **and only after consent** (below).

**Consent, since 30 October 2026.** Google Analytics and Clarity set cookies,
and the publisher is in France, so under the CNIL rules they load only after
the visitor clicks Accept in the banner `config.js` shows (FR/EN/ES, Accept
and Decline equally visible, the choice kept six months, a "Cookies" link
added to every footer to change it, cookies cleared on a withdrawal). The
inline GA block in each page's `<head>` no longer loads `gtag.js` itself; it
loads it only when `localStorage.statedoku_consent` says yes. Cloudflare Web
Analytics, Ahrefs Web Analytics and `/api/events` set no cookie and run for
everyone: they are the complete count. **From 30 October GA4 and Clarity see
only the visitors who accept** (Coincheur measured GA4 at about a quarter of
its cookieless count), so every GA4 figure drops that week: compare GA4 with
GA4 from that date only, and read volumes from D1 and Cloudflare. The banner
script is boilerplate for `reader_text` (the GA block is excluded there), so
it dated no page. The AdSense tag is untouched during the review; before ads
are switched on, the EEA and UK need a Google-certified consent platform
(TCF), not this banner.

The behaviour report counts entries, not views: every game's "Play again"
reloads the page, which GA4 records as a view whose referrer is the page
itself. On 13 October 2026 those replays were 427 of 2,620 transition views,
almost all on game pages, and had made every game look like a one-view exit.

**The visitor-path report is for the weekly routine, not for the owner.** He
said on 13 October 2026 that he will not read it: it exists so the Saturday
session uses it to decide what to change on the site. Every Saturday, after the
search readings, read this week's `behavior-*.md` and last week's, and weigh
what they show alongside the SEO findings when choosing the week's change. The
change can be behaviour-driven rather than SEO-driven when the data supports
it better. Where to look:

- **Pages with many entrances and a high exit rate** are where a reader needs a
  better next step (the capitals page: 86% left without a second page).
- **Games with many starts and few finishes** need their difficulty or
  interface looked at; **finishes with no next-game click** mean the
  end-of-game offer is not working.
- **The capitals quick quiz**: started and finished against page views.
- **The daily game**: started, won, lost, and the win rate week on week.
- **Sources with high engagement** (Classroom, Listdle, ChatGPT so far) and the
  page each one lands on: what to strengthen for them.

Week-on-week deltas only, and under about 20 events a figure is noise. Write
in `seo-snapshots/JOURNAL.md` which reading led to which change. Do not send
the owner these figures as a report. One exception, his request of
5 December 2026: at the end of each weekly routine, a short email to him with
the week's key figures only (AdSense status, Google indexed pages, Google and
Bing clicks, daily game grids, first moves, wins, rating) and the change made.
The routine's prompt carries the address; it never goes in this repo.

Event start dates, so a jump on that day is not mistaken for a trend:
`play_start`, `puzzle_start/solve/lost` and `classroom_share` from 12 October
2026; `capitals_teaser_*` and `next_game_click` from 13 October 2026. `puzzle_first_move` from
24 October 2026: `puzzle_start` fires when the grid renders, so it counts
everyone who saw it; the first pick, right or wrong, is what says someone
played. On 17 to 23 October 207 grids rendered and 48 games ended.
D1 holds no `puzzle_first_move` before 31 October 2026: the events table
still carried a CHECK on three event names and refused it with a 500;
`functions/api/events.js` drops that CHECK on the first refusal. GA4 has
the event from 24 October (after consent only, from 30 October). Before 12
October the five map games and States Connections sent `play_complete` once per
click after a game ended, so earlier finish counts there are inflated.
From 30 October 2026 the D1 events also carry `src`, a coarse class of where
the visit came from (direct, search, ai, social, share, classroom, directory,
guide, site, archive, pwa, other: `js/analytics.js`), and `puzzle_solve` and
`puzzle_lost` carry `streak`, the player's streak band (0, 1, 2-3, 4-7, 8-30,
31+, or archive). `/api/stats` returns `by_source` and `by_streak`, last 7
days against the 7 before; `guide` is the funnel from the learn pages to a
first move. The columns add themselves on the first event that carries them
(`functions/api/events.js`). A shared result now links to the same grid with
`?date=` plus `utm_source=share&utm_medium=<channel>`, and every link the X
bot posts carries `utm_source=x&utm_medium=social` (`data/tweets.json`, and
`scripts/rebuild-tweet-bank.py` writes it): arrivals from a share and from X
were invisible before.

Search data cannot say whether anyone played. A click on a reference page and a
solved puzzle are the same row to Search Console, which is how the site reached
roughly 600 Bing clicks a week with 70% landing on `learn/` and thirteen on the
homepage, where the game is. `scripts/collect-audience.mjs` closes that by
reading the site's own admin endpoints into `audience-snapshots/`, described in
its README.

**It writes counts and never a person.** `/api/admin/subscribers` returns the
subscriber table with addresses in it and this repo is public, so the collector
strips `email`, `token`, `subscribers` and `rows` at any depth, then re-reads
the finished payload and refuses to write it if an address survived. Keep both
checks: the first trusts the endpoint's shape and shapes change. Never add a
field to that file without asking whether it identifies somebody, and never
commit the subscriber list here whatever the reason.

Every collector warns and exits 0 when its secret is missing. That is on
purpose: a red cross every week stops being read.

### What to look at, in this order

- **Pages entering or leaving the index.** A page leaving is urgent.
- **Stale verdicts.** `python3 scripts/seo/reindex-list.py` (7 December 2026)
  writes `seo-snapshots/reindex-requests-<date>.md`: the hubs Google has not
  crawled and every page refused on a crawl older than its last text change
  (101 on 5 December, 71 of them last crawled between May and August, before
  the rewrites; Google crawls about 28 of 662 pages a week). The owner
  requests indexing by hand, about ten a day; run it each Saturday and put
  the count in the weekly email. `collect-gsc.mjs` also records the sitemap's
  status (`sitemaps`: last read, errors, URLs found) from that date.
- **query x page.** Which page is served, is it the right one, are two pages
  fighting over one query.
- **Queries between position 8 and 20.** The only band where work on a page
  moves anything. Past 30, position is noise.
- **A chosen canonical differing from the declared one.**
- **Bing crawl anomalies.**
- **The long questions** (`seo-snapshots/long-queries-<date>.md`, written each
  Saturday by `scripts/seo/long-queries.py` from the readings, from 15 November
  2026, after Coincheur): searches of 7 words or more, or phrased as a
  question, with impressions, clicks and the page Google served. Take one to
  three with impressions and few clicks. If the page shown (for Bing, the page
  that targets the query) already covers the subject, answer the question in
  one to three sentences at the top of it, under a heading that repeats the
  question when that reads naturally; if no page answers it, add it to
  `scripts/content/QUEUE.md`. A real answer, never keyword stuffing, and
  checked like any other copy. Bing's impressions are loose: weigh them by
  position and clicks.
- **The keyword reading**, to decide what to write from measured demand rather
  than intuition.
- **Competitor gaps** (from 23 November 2026, after a video the owner sent on
  reading competitors' sitemaps). `python3 scripts/seo/competitor-gaps.py`
  reads the public sitemaps of worldpopulationreview.com, 50states.com,
  statesymbolsusa.org and worldatlas.com (about 190,000 URLs, 120,000 about
  the states), turns each URL into a topic, drops what the site covers and
  writes `seo-snapshots/competitor-gaps-<date>.md` and
  `scripts/seo/competitor-seeds.json`: 40 search phrases, topics two sites
  cover on the site's subject first (coldest, snowiest, driest states, Gulf
  Coast, Pacific Northwest, contiguous states...), never law, health or
  religion, never a "<group> population by state" template. The keyword
  collector adds them to its seeds (cap 255), so each Saturday reading gives
  their Bing demand; `--volumes` lists them by volume. A gap goes to
  `scripts/content/QUEUE.md` only when that demand is real, and per-state
  families stay on the state pages, never one page per state. Re-run monthly;
  the first run's 9,902 gaps are mostly long tail, read the top of the table.
- **The visitor-path report** (`audience-snapshots/behavior-*.md`), to decide
  what to change for the people already arriving. See Audience readings.

Week-on-week deltas, never absolute values.

**Two things that turn this routine into commentary instead of work.** An
impression or two is noise; signal is a pattern repeated across several
queries. And a young site takes three to six months to settle. The routine
exists so nothing is missed and work keeps shipping, not to hurry Google.

**Do the work, do not propose it.** A routine that files a report every week and
never changes anything costs money and produces nothing.

**A check that finds nothing has verified nothing.** A regex matching no line,
then a loop announcing "all clear" over zero items, is false assurance. Always
print how many items were checked.

**Never conclude from an incomplete search.** Claiming a thing does not exist
requires having looked everywhere it could be.

**The two engines are not comparable.** A Bing impression is counted far more
loosely than a Google one, and partly artifactually: one query showed 42,844
impressions for 15 clicks. Judge Bing on clicks and position. Never put a Bing
total and a Google total in one sentence.

## Verify, do not assume

This site has 2,000+ pages and most bugs here are systematic. Measure before and
after, on the whole tree, not on the file you happened to open. When a change is
visible in a browser, open it and use it: play the game, click the wrong answer,
reload and check the state survived. Several bugs in this repo passed a code
reading and failed the first real click.
