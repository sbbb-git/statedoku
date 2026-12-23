# Content queue

Read by the daily content session (`scripts/content/DAILY.md`), first `todo`
first. Evidence is Bing (impressions over 90 days, not a week, from `bing-keywords-2026-10-31.json`,
page figures from `bing-2026-10-31.json`), the only engine sending traffic:
Bing, Yahoo, DuckDuckGo and Ecosia, all on Bing's index, made 4,120 of the
4,509 organic sessions in the 28 days to 30 October; Google made 57.

Status: `todo`, `done YYYY-MM-DD <commit>`, `dropped (<reason>)`.

## Current

**Refreshes the news articles need** (`scripts/news/build-news.py`; fact-check each):
- from 4 January 2027: `us-senators-by-state` (Morrison seated for Minnesota) and `us-governors-list` as terms begin; Tennessee's Senate appointee from 16 January.
- 11 January: `2026-heat-records-by-state` with NOAA's full-year figures (re-run `build-news-data.py`, change the title and the December section).
- first votes of the new Congress on daylight saving time and on DC or Puerto Rico: `permanent-daylight-saving-time`, `51st-state`.
- March and April: New York's wage proposal; Lake Powell's release and the three-state deal.
- 1 July: Alaska, Oregon and DC wage rates.

Timely units (DAILY.md, "Current events"). An "update until" item takes
priority over the rest of the queue while it runs.

C1. `running` **2026 midterm elections**, `/learn/2026-midterm-elections/`,
    `/fr/learn/elections-mi-mandat-2026/`, `/es/learn/elecciones-intermedias-2026/`,
    published 4 November 2026 the day after the vote. Update until every Senate
    and governor race is called, then once more after the states certify
    (December) and when the new Congress is sworn in (3 January 2027). Each
    update: re-check every `not_called` row and the House counts (AP calls as
    reported by AP articles, NBC News, CNN or the state's election office, read
    normally, see DAILY.md), change only rows AP has called, with a second
    outlet in `sources`, move `as_of_utc`, rebuild, run the fact-checker on the
    changed rows. On 4 November at 08:27 UTC: Senate AK, MS, NE and governors
    AK, KS, NV, OR not called; House 81 seats not called (80 counting, Louisiana
    5th to a runoff). An independent winner would be counted apart from both
    caucuses until he or she says which one to join.
    Update 4 November, data read 09:18 UTC (736f50d2c): Nebraska Senate
    (Ricketts, R) and Oregon governor (Kotek, D) called by AP. Still not called:
    Senate AK, MS; governors AK, KS, NV (Alaska goes to ranked-choice tabulation
    on 18 November). The House tally stays dated 08:27 UTC: AP's JSON refuses
    automated reads (403) and no other page gave AP's count; the builder now
    prints the House date apart (`house_control.as_of_utc`). Next update: find an
    AP House count (AP wire copy, or NBC/CNN pages that state AP's numbers),
    then the five open races.
    Update 5 November, data read 09:15 UTC (8d676bae7): Nevada governor (Ford,
    D, a flip) called by AP. Still not called: Senate AK, MS; governors AK, KS
    (AP's list at 4 p.m. ET on 4 November). The House tally is still the one of
    4 November 08:27 UTC: AP's article gave 59 uncalled seats where control is at
    stake, with no party split. Next update: an AP House count by party, first.
    6 November, 09:13 UTC: no change. CNN still shows the four races open (AK
    Senate and governor, MS Senate, KS governor); no AP House count by party
    could be read (search results gave conflicting second-hand tallies), so
    nothing was edited and the day's unit went to item 1.
    8 November, 09:13 UTC: no change (four races still open on CNN; Kansas
    reported uncalled by local outlets on 6 November).
    9 November, 09:14 UTC: no change on CNN for the four open races.
    10 November, 09:13 UTC: no change.
    11 November, 09:13 UTC: no change.
    12 November, data read 09:15 UTC (f6d89fd18): Mississippi Senate (Colom,
    D, a flip) called by AP on 11 November (NPR, Time, CNBC; CNN agrees).
    Still not called: Senate AK; governors AK, KS (Alaska ranked-choice
    tabulation on 18 November; Kansas: MultiState and Poliwave show a call,
    AP-based reports and CNN, NBC do not, kept uncalled). The builder now
    writes the singular when one race is left.
    13 November, data read 09:15 UTC (479ca5b66): Kansas governor (Holscher,
    D, kept) called by AP on 12 November (AP wire copy, CNN agrees). Still not
    called: Senate AK, governor AK (CNN's own desk and MultiState call it for
    Kreiss-Tomkins, above 50% of first choices; no AP call read, Alaska Public
    Media said none at 04:21 UTC on 13 November). Next: Alaska, then the House
    count by party, then certification in December.
    15 November, data read 09:15 UTC (26b6140bd): Alaska governor
    (Kreiss-Tomkins, D, a flip) called by AP on 13 November (Alaska Public
    Media, NPR; CNN agrees). All 36 governor races called. Only the Alaska
    Senate race is open (ranked-choice tabulation on 18 November if no one
    passes 50%). Then the House count by party.
    16 November: no change (Alaska Senate still uncalled on CNN).
    17 November: no change.
    18 November, data read 09:15 UTC (69446d98a): Alaska Senate (Peltola, D, a
    flip) called by AP on 17 November. Every Senate and governor race is
    called (Democratic caucus 56, Republicans 44). Left: the House count by
    party (still dated 4 November), then certification in December and the
    swearing-in on 3 January 2027 (C3).
    19 November: nothing to update (House count by party still not found).
    22 November (f7b5f4771): House count by party, AP as of 18 November: 257 D,
    171 R, 7 uncalled (Al Jazeera citing AP; NYT via WRAL). AP's own feeds
    refuse automated reads. Left: the last House calls (Louisiana 5 and 6 go to
    a 12 December runoff), certification in December, then C3.
    Update 23 December: final. House 260 D, 175 R (Louisiana 5 and 6 to the
    Republicans on 12 December, Minnesota 1 to the Democrats after a recount),
    Senate 56 to 44, governors 24 and 12 of the 36 races. Left: C3 on 3 January.
C2. `done 2026-12-23` (rankings EN, FR, ES, two new pages, 100 state pages; scripts/population/) (late December 2026) **Census Bureau state population estimates
    (Vintage 2026)**: update the population rankings on
    `/learn/states-by-population/` and its translations
    (`/learn/most-populous-states/` is retired, noindex, since 4 November) the week the release is out. Check the date on census.gov.
C3. `todo` (3 January 2027) **The 120th Congress**: the House and Senate
    delegations by state as sworn in, on the midterms pages.
C4. `todo` (January 2027) **New governors take office**: inauguration dates
    by state on the midterms pages.
C5. `done 2026-12-23` (dates 2027 to 2031, the states that do not change and the
    bill before Congress, on the three time zone pages; before 14 March 2027
    check whether the Senate has voted).

Refill this section from the calendar: a dated official release or event
about the states, two to four weeks ahead, one at a time.

## Maps the titles already promise

Three ranking pages say "map" in their title and carry none. These come first:
the pages are already shown, the queries already exist, nothing new competes.

1. `done 2026-11-06 54306fac7` (the pages already drew the 13 on a JS map of the whole country, which the "no map" check had missed: it greps for `<svg`; added a regional East Coast map, `img/maps/13-colonies-regions.svg` from `scripts/build-13-colonies-map.py`, legend per language, a note on the borders that differ; fact-checker 15 claims, 0 wrong) **13 colonies map** on `/learn/13-colonies/`, then `/fr/learn/13-colonies/`
   and `/es/learn/13-colonies/`. Title "13 Original Colonies in Order: Full List,
   Map, Dates", no map on the page. Demand: "13 colonies" 12,411, "13 colonies
   map" 10,035. Page: 3,231 impressions a week, position 6, 31 clicks. Map of the
   13 on modern outlines, with a plain note on what differs (Maine inside
   Massachusetts, Vermont claimed by New York and New Hampshire, the western
   claims), and the three regional groups (New England, Middle, Southern).
2. `done 2026-11-10 5ea894865` (ES: same SVG, Spanish legend and 50-row table, Tennessee, Idaho and Oregón list lines corrected; fact-checker 81 claims, 0 wrong. FR `done 2026-11-09 1be46c3bd`, same SVG, French legend and 50-row table, the Idaho, Oregon and Kentucky/Tennessee lines of the old split list corrected; EN `done 2026-11-08 7404d3680`: `img/maps/us-time-zones.svg` from `scripts/build-time-zone-map.py`, a 50-row "what time zone is each state in" table, Nebraska, Tennessee and Idaho wording fixed against 49 CFR 71; FR and ES are the next units, same SVG, legend and table translated; their "south-east corner" for Malheur County is loose) **US time zone map** on `/learn/states-by-time-zone/`, then
   `/fr/learn/fuseaux-horaires-etats-unis/` and `/es/learn/zonas-horarias-eeuu/`.
   Demand: "time zone map" 28,598, "time zones" 27,197, "us time zones" 12,538,
   "us time zone map" 7,954, "time zone map usa" 7,146, and per state "arizona
   time zone" 10,238, "california" 9,919, "texas" 9,912, "central time zone"
   9,350, "eastern time zone" 9,243, "chicago" 8,425, "ohio" 7,702, "michigan"
   6,743, "colorado" 6,291, "indiana" 6,174, "pacific" 5,679, "florida" 5,420,
   "hawaii" 5,386, "utah" 5,271. Map coloured by zone with the 14 split states
   marked, and one table row per state answering "what time zone is X in"
   (split states named with the part on each side). One page, not 50.
3. `done 2026-11-11 b532e7be3` (the hubs already drew a JS map that left the page on the first tap and, on `/es/states/`, sent readers to the English pages; `js/us-map.js` now takes `data-base` and `data-info`: a tap, click or Enter shows name, code, capital and a link under the map, keyboard reachable, Spanish links to `/es/states/`; the lead and the region lists came with R3 on 4 November; fact-checker 303 claims, 0 wrong) **Interactive map of the 50 states** on `/states/` (and `/es/states/`).
   Title "All 50 States in the USA (Map, Capitals, Facts)", 322 words, no map.
   Demand: "us map" 139,654, "us map of states" 49,989, "interactive us map"
   14,861, "us state map" 11,946, "map of us states" 7,398, "50 states map"
   5,340. The hub is weak on Bing (2,769 impressions, 8 clicks in 4 weeks). A
   map where each state links to its page, with name, code and capital, plus
   a lead that answers "how many states" and the regions. The head terms are
   out of reach; the long tail ("us map with states", "interactive") is not.

## New pages with demand and no page

4. `done 2026-11-19 5aa1abaf4` (ES at `/es/learn/estados-del-misisipi/`, hreflang across the three; EN `done 2026-11-16 0ac320165`: `/learn/mississippi-river-states/`, map `img/maps/mississippi-river-states.svg`, linked from the learn hub and the rivers page; fact-checker 63 claims, 3 wrong fixed before push, then 1 more on re-check; FR `done 2026-11-17 83df92fd5` at `/fr/learn/etats-du-mississippi/`; ES next) **Mississippi River states**, new, EN then FR and ES. "Which states
   does the Mississippi River border?" The ten states (Minnesota, Wisconsin,
   Iowa, Illinois, Missouri, Kentucky, Tennessee, Arkansas, Mississippi,
   Louisiana), which bank each is on, source and mouth, length, the main
   tributaries, the river as a state border. Demand: "mississippi river" 11,485.
   It is also a clue of the daily grid (`on_mississippi`): link the game.
   Check `/learn/longest-rivers-in-each-state/` first; it has one section on the
   river and must link to the new page, not compete with it.
5. `done 2026-11-25 ecfce6252` (ES `done 2026-11-25 ecfce6252`: `/es/learn/bandera-de-estados-unidos/`, same script, hreflang en/fr/es on the three, linked from the Spanish hub and `/es/learn/banderas-de-estados/`, fact-checker 63 claims, 0 wrong; EN `done 2026-11-23 829b339e2`: `/learn/us-flag/`, built by `scripts/build-us-flag-page.py`, 27 versions computed from the admission dates; linked from the learn hub and `/learn/state-flags/`; fact-checker 85 claims, 1 wrong and 1 wording fixed; FR `done 2026-11-24 6f937ec08`: `/fr/learn/drapeau-americain/`, same script, hreflang en/fr, linked from the French hub and `/fr/learn/drapeaux-des-etats/`, fact-checker 34 claims, 1 typography fix) **The US flag**, new, EN then FR and ES. Why 50 stars and 13 stripes,
   the 27 versions and the state whose admission added each star, the 1818
   Flag Act, the current flag since 4 July 1960. Demand: "us flag" 9,986,
   "flag of the united states" 6,994. `/learn/state-flags/` covers the 50 state
   flags; link both ways, do not repeat it.
6. `done 2026-11-26 (by hand, the owner's request for more articles; a fourth new page that week)` (EN at `/learn/colorado-river-states/`, built by `scripts/build-colorado-river-page.py`, which asserts the five river states against the grid's `colorado_river` set; map `img/maps/colorado-river-states.svg` by `scripts/build-colorado-river-map.py`, the river from Natural Earth 1:50m; linked from the learn hub and the rivers page; fact-checker 57 claims, 2 wrong fixed: Glen Canyon Dam completed 1963, New Mexico also through the Gila; two older pages corrected on the way: Hoover Dam completed 1936 on the Nevada geography page, Lees Ferry on the Arizona one) **Colorado River states**, new, EN. The seven basin states, the upper
   and lower basins, the 1922 compact, Hoover and Glen Canyon dams, the river
   reaching Mexico. Demand: "colorado river" 5,708. Same check against the
   rivers page as item 4.

11. `done 2026-11-20 ee2e8de60` **Missouri River length, one figure site-wide.** USGS 2,540 mi (4,088 km), measured from Red Rock Creek, on the 6 pages in EN, FR, ES; "longest in North America" confirmed (NPS); fact-check 9 claims, 1 wrong fixed. Left open: "named after the Illinois River" for Illinois, unchecked. The site says 2,341 mi
    (3,767 km) and "longest in North America" on `learn/longest-rivers-in-each-state/`,
    `states/missouri/geography/` and `states/missouri/fun-facts/`; USGS
    (OFR 87-242) gives 2,540 mi, NPS says about 100 miles longer than the
    Mississippi; `es/learn/rios-mas-importantes-por-estado/` still says
    Misisipi ~3,730 km (fixed 19 Nov on that page and on `es/learn/rios-mas-largos-eeuu/`,
    now 3,766 km like EN and FR). Choose one source (USGS), state it on every page in the
    three languages, check "longest in North America" (found 17 Nov 2026 by
    the fact-check of the French Mississippi page). Also: "named after the
    Illinois River" is unproven for Illinois.

6b. `todo` (demand weak on 28 Nov: "rio colorado" 109 in the English keyword tool; keep for a week with a free new-page slot) **Colorado River states, FR and ES**, the same script with a French and a Spanish
    text, hreflang en/fr/es both ways, linked from the French and Spanish learn hubs and rivers
    pages. Demand to check first in the Saturday reading (rio colorado, fleuve colorado).
12. `done 2026-12-07` (28 Nov reading, `--volumes`: east coast states 1,105, most expensive states to live in 831, west coast states 625, commonwealth states 432, sales tax by state 420, pacific northwest 161; every climate topic 0, so no climate page. 29 Nov `35660d76a`: east and west coast answered on `/learn/states-with-oceans/`, retitled, not a new page. 30 Nov `f67558edc`: most expensive states to live in answered on `/learn/most-expensive-states/`, retitled. 1 Dec `57e2dab01`: commonwealth states answered on `/learn/us-territories/` (new section). 2 Dec `6e287bd0d`: Pacific Northwest answered on `/regions/pacific/`. 7 Dec f7b64dc34: sales tax by state at `/learn/sales-tax-by-state/` (new page; Bing on 5 Dec: sales tax rate by state 640, states with no sales tax 844, sales tax by state 413), Tax Foundation midyear 2026 table, ten state rates checked against the revenue departments, built by `scripts/build-sales-tax-page.py`. Re-run it on the Tax Foundation's January 2027 edition. The rest of the gaps are under 60 searches, so the item is done) (after the reading of 28 November 2026) **Competitor gaps with demand.** Run
    `python3 scripts/seo/competitor-gaps.py --volumes` and take the topics with real Bing demand.
    The likely first one is one page on the climate of the states (coldest, hottest, snowiest,
    driest, wettest), computed from NOAA data like the House-seats page, never one page per
    ranking. Then the coast groups (Gulf Coast, West Coast, Pacific Northwest states) if they show
    demand. A gap with no demand stays out.

## Deepen what already ranks

13b. `done 2026-12-07` (ES checked on 7 Dec: the page says on every figure that it uses BEA regional price parities for 2023, so it stays as the item said; EN `done 2026-12-04 563137d15`: `/learn/cheapest-states-to-live/` on MERIC Q3 2026, checked by `build-cost-of-living.py`; FR `done 2026-12-06 b54f9c19a`: `/fr/learn/etats-moins-chers-vivre/` on MERIC Q3 2026, its two tables written by the same script with each row's note kept; left: the Spanish page that uses BEA RPP 2023 and names another cheapest state, to be labelled clearly or moved to the same data) **The other cost-of-living pages on the same data.** `/learn/cheapest-states-to-live/`
    still calls Mississippi the cheapest (84.6) and Hawaii "about 189"; MERIC Q3 2026 has Oklahoma
    83.8, Mississippi 86.6, Hawaii 186.0 (fact-check of 3 Dec). `/fr/learn/etats-moins-chers-vivre/`
    quotes the 2025 annual figures (labelled, so not false, but NY and AK ranked the other way round).
    Point both at `meric-2026q3.json` and extend `build-cost-of-living.py` to check them. The Spanish
    page uses BEA RPP 2023, a different measure, and stays.

13. `done 2026-12-03` (both pages now quote MERIC Q3 2026 only, read from meric.mo.gov and saved in `scripts/data/cost-of-living/meric-2026q3.json`; `scripts/build-cost-of-living.py` writes the three tables and checks every state figure in the prose against the data; follow-up 13b) **Cost-of-living pages, one dataset.** `/learn/states-by-cost-of-living/` contradicts
    `/learn/most-expensive-states/` (fact-check of 30 Nov 2026): NY 4th ~135 vs AK above NY in the
    2025 annual average, MA ~146 vs 148.5, CA ~138 vs 143.1, Mississippi called the cheapest vs
    Oklahoma 84.7, Oregon and New Hampshire in its top 10. Take one table (C2ER 2025 annual average
    as published by MERIC, primary read; the archive was unreachable on 30 Nov) for all 50 states,
    put it on `states-by-cost-of-living` and make `most-expensive-states` quote the same figures;
    the bottom five (OK, MS, WV, AL, KS) and Vermont 113.5 are unverified. Then link the two pages.

7. `done 2026-11-26 bc3ed9b42` (`img/maps/great-lakes-states.svg` by `scripts/build-great-lakes-map.py`, lakes from Natural Earth 1:50m projected with the map's Albers; fact-checker 30 claims, 0 wrong; FR and ES Great Lakes pages, if any, not touched) **Great Lakes map** on `/learn/states-with-great-lakes/`: the eight
   states and which lakes each touches, on a map. Demand: "great lakes map" 6,572.
8. `done 2026-11-27 2ce45359b` (`img/maps/national-parks-by-state.svg` by `scripts/build-national-parks-map.py`, 64 parks asserted; the count moved from 63 to 64 on the four parks pages and the hub after Chiricahua, 20 October 2026; fact-checker 24 claims, 0 wrong, 2 stale sentences fixed) **National parks map** on `/learn/national-parks-by-state/`: parks per
   state on a map. Demand: "national parks map" 5,336.
9. `dropped 2026-12-23` (5 left on 18 December: regions, flags, federal system, abbreviations, 13 colonies, all last crawled between July and September, before their rewrites; they need a recrawl, not more text, and are on the reindex list) **French pages Google crawled and refused.** Google indexes 4 of the 33
   indexable `fr/learn/` pages (gsc-index-2026-10-31). Take the French pages
   marked "Crawled, currently not indexed", most impressions first, and give
   each a direct answer in its first paragraph and a section the English page
   does not have. One page per unit.
10. `dropped 2026-11-08` (the 7 November reading found the game block before the first table used by nobody on the four English articles and on this very page; the Saturday session took the blocks off, 18c08ec6a) **Next step from `/es/learn/state-abbreviations/`**: 269 entrances in
    28 days, 7% go on to a second page (behavior-2026-10-31). Put the matching
    Spanish game and the daily grid before the first table, as was done on the
    four English articles on 17 October.

## From the full review of 4 November 2026

Verified by the three review passes of that day; the clear factual errors were
fixed the same day (Las Vegas, French Electoral College heading, Texas state
tree, Wyoming women's vote, Lake of the Woods, the Jackson marker sentence).
Take these as deepening units, one a day, fact-checker on each:

R1. `done 2026-11-04` (verified table applied to 107 pages, the tweet bank
    and the relief figures; `scripts/check-highpoints.py`: 663 figures, 0 differ)
    **Highpoint elevations disagree between pages**: Mount Hood 11,239
    vs 11,249 ft, Borah Peak 12,668 vs 12,662, Humphreys 12,633 vs 12,637,
    Wheeler 13,167 vs 13,161, Black Mesa 4,975 vs 4,973, Mansfield 4,395 vs
    4,393, Hawkeye Point 1,671 vs 1,670, Boundary Peak and Black Elk Peak in
    metres. One survey (USGS / NGS), one figure per peak, on every page and in
    the three languages (`learn/highest-mountain-in-each-state/`,
    `learn/states-with-mountains/`, the state pages, FR and ES equivalents).
R2. `done 2026-11-04 3ac26f54a` **Andrew Jackson's birth state**: the FR and ES presidents pages count
    him for North Carolina as settled; make all three say it is disputed, as
    `/states/south-carolina/people/` does, and check the counts that follow.
R3. `done 2026-11-04 5d2e6f6ef` (region lists and quiz traps; the
    interactive map stays item 3) **Thin hubs Google has indexed**: `/quiz/` (166 words), `/states/`
    (316) and `/es/states/` (246). A real intro that leads with the answer
    (the 50 states by region, how many, what each page holds). Pair with Q3.
R4. `done 2026-11-04 f18ef35bb` **French and Spanish copy a native reader would notice**: "Tous les
    états" (18 pages, États), "streak conservé entre les jours" (18 play pages),
    "Mid-Atlantic" and "au lieu de Mountain" left in English, "3 branches"
    (trois pouvoirs), "Un grizzly (espèce éteinte)" (sous-espèce disparue),
    straight quotes; Spanish "en lugar de Mountain", "Guerra Revolucionaria"
    (Guerra de Independencia), "3 ramas" (3 poderes), "oso pardo (extinguido)";
    "New Hampshire" against "Nouveau-Hampshire" / "Nuevo Hampshire".
R5. `done 2026-11-04 7fbcf5cd7` **Duplicates Google crawled and refused**: `fr/learn/fleuves-des-etats-unis/`
    (duplicates `fleuves-par-etat-americain`), `fr/learn/montagnes-des-etats-unis/`,
    `es/learn/montanas-mas-altas-eeuu/`, `learn/most-populous-states/` (same
    intent as `states-by-population`): noindex and point their links to the
    page that covers the intent, the way the 5 October retirements were done.
R6. `dropped (false alarm: data/states.json holds the corrected values;
    STATE_FIXES in js/puzzle.js keep the old ones for grids dated before the
    cut-overs, so /api/states already serves corrected data)` **The public API serves the raw data**: `/api/states` reads
    `data/states.json`, which keeps the pre-correction values for old grids
    (CLAUDE.md, Facts on the page). Apply the `STATE_FIXES` corrections there,
    or document that it is the game's raw file.
R7. `done 2026-11-04 b044b1789` (security, small) Rate-limit `/api/stats` and the admin endpoints
    like `/api/admin/verify`; send the address in the body when deleting a
    subscriber (it is in the URL); clamp `limit`; refuse cross-origin posts to
    `/api/events`.

## Done

(none yet)
