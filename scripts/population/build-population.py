#!/usr/bin/env python3
"""Builds the population articles, their maps and the open CSV from the Census file.

  /learn/states-by-population/            EN, and FR /fr/learn/etats-par-population/,
                                          ES /es/learn/estados-mas-poblados/
  /learn/states-losing-population/        EN: who grew, who shrank, and why
  /learn/2030-census-house-seats-projection/  EN: seats if the count were today
  /data/us-state-population-2020-2026.csv
  img/maps/population-change-2026.svg, img/maps/house-seats-2030-projection.svg

Every figure is computed in popdata.py; the claims the prose makes in words are
asserted below, so a new vintage that breaks one stops the build.
    python3 scripts/population/build-population.py
"""
import csv, html, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
sys.path.insert(0, str(Path(__file__).resolve().parent))
from article_kit import *
from popdata import *

ID = {n: BY_NAME[n]['id'] for n in P}
NBSP = '\u00a0'
def num(v, lang='en'):
    s = f'{abs(v):,}'
    return s if lang == 'en' else s.replace(',', NBSP if lang == 'fr' else '.')
def sg(v, lang='en'):
    return ('+' if v > 0 else '-' if v < 0 else '') + num(v, lang)
def pc(v, lang='en', nd=2, sign=True):
    s = f'{v:+.{nd}f}' if sign else f'{v:.{nd}f}'
    return s + '%' if lang == 'en' else s.replace('.', ',') + NBSP + '%'
def mil(v, lang='en', nd=1):
    s = f'{v / 1e6:.{nd}f}'
    return s if lang == 'en' else s.replace('.', ',')
def link(n, lang='en', text=None):
    nm = BY_NAME[n]['names'][lang]
    return f'<a href="{"/es" if lang == "es" else ""}/states/{SLUG[n]}/">{text or nm}</a>'
def lst(ns, lang='en', links=False):
    ns = [link(n, lang) if links else BY_NAME[n]['names'][lang] if n in BY_NAME else n for n in ns]
    a = {'en': ' and ', 'fr': ' et ', 'es': ' y '}[lang]
    return ', '.join(ns[:-1]) + a + ns[-1] if len(ns) > 1 else ns[0]

us = US['pop'][YEAR]
CA, TX, FL, NY, WY = (P[n]['pop'][YEAR] for n in ('California', 'Texas', 'Florida', 'New York', 'Wyoming'))
cum = lambda k: sum(P[n]['pop'][YEAR] for n in ORDER[:k])
small = lambda k: sum(P[n]['pop'][YEAR] for n in ORDER[-k:])

# ---- what the prose says in words ----
assert len(LOSERS) == 17 and LOSERS[:3] == ['California', 'New York', 'Illinois']
assert US['chg'] == 507881 and US['intl'] < 0 and round(US['chg'] / US['pop'][YEAR - 1] * 100, 2) == 0.15
assert ORDER[:10] == ['California', 'Texas', 'Florida', 'New York', 'Pennsylvania', 'Illinois', 'Ohio', 'Georgia', 'North Carolina', 'Michigan']
assert ORDER[-5:] == ['South Dakota', 'North Dakota', 'Alaska', 'Vermont', 'Wyoming']
assert all(P[n]['pop'][YEAR] > 11e6 for n in ORDER[:9]) and P[ORDER[9]]['pop'][YEAR] < 11e6
assert cum(8) / us < .5 < cum(9) / us
assert small(21) < CA < small(22)
by_pct = sorted(P, key=lambda n: -P[n]['pct']); by_chg = sorted(P, key=lambda n: -P[n]['chg'])
assert by_pct[:5] == ['Idaho', 'South Carolina', 'North Carolina', 'Utah', 'Delaware']
assert by_chg[:5] == ['Texas', 'North Carolina', 'Florida', 'South Carolina', 'Georgia']
assert by_pct[-3:] == ['Alaska', 'New Mexico', 'Vermont']
since = sorted(P, key=lambda n: -P[n]['since'])
assert since[:5] == ['Idaho', 'South Carolina', 'Florida', 'Texas', 'Utah']
BELOW20 = sorted((n for n in P if P[n]['since'] < 0), key=lambda n: P[n]['since'])
assert BELOW20 == ['Hawaii', 'West Virginia', 'New York', 'Illinois', 'Louisiana', 'California', 'Mississippi', 'Vermont', 'New Mexico'], BELOW20
SWAPS = {n for n in P if RANK[n] != RANK_PREV[n]}
assert SWAPS == {'Missouri', 'Maryland', 'Kentucky', 'Louisiana'}
assert sorted(n for n in P if P[n]['chg_prev'] < 0) == ['California', 'Hawaii', 'New York', 'Vermont', 'West Virginia']
EVERY = [n for n in P if all(P[n]['pop'][y] < P[n]['pop'][y - 1] for y in range(2021, YEAR + 1))]
assert sorted(EVERY) == ['Hawaii', 'West Virginia']
OUT_MOVERS = [n for n in LOSERS if P[n]['dom'] < 0]
assert sorted(set(LOSERS) - set(OUT_MOVERS)) == ['Oregon', 'West Virginia']
NATDEC = sorted(n for n in P if P[n]['nat'] < 0); assert len(NATDEC) == 13, NATDEC
LOSE_NAT = [n for n in LOSERS if P[n]['nat'] < 0]
UNDER1M = [n for n in P if P[n]['pop'][YEAR] < 1e6]; assert len(UNDER1M) == 5, UNDER1M
OVER10M = [n for n in P if P[n]['pop'][YEAR] > 1e7]; assert len(OVER10M) == 10
dom = sorted(P, key=lambda n: -P[n]['dom'])
assert dom[:4] == ['North Carolina', 'Texas', 'Florida', 'South Carolina'] and dom[-2:] == ['New York', 'California'], (dom[:4], dom[-4:])
INTNEG = [n for n in P if P[n]['intl'] < 0]; assert len(INTNEG) == 26

# ---- open data ----
with open(ROOT / 'data/us-state-population-2020-2026.csv', 'w', newline='', encoding='utf-8') as f:
    w = csv.writer(f)
    w.writerow(['rank_2026', 'state', 'code', 'census_april_2020_base'] + [f'july_{y}' for y in range(2020, YEAR + 1)]
               + ['change_2025_2026', 'pct_change_2025_2026', 'pct_change_since_2020', 'births', 'deaths', 'net_international_migration', 'net_domestic_migration', 'house_seats_2022_2030', 'house_seats_projected_2030'])
    for n in ORDER:
        v = P[n]
        w.writerow([RANK[n], n, ID[n], v['base']] + [v['pop'][y] for y in range(2020, YEAR + 1)]
                   + [v['chg'], f"{v['pct']:.2f}", f"{v['since']:.2f}", v['births'], v['deaths'], v['intl'], v['dom'], SEATS20[n], PROJ['last'][0][n]])
CSV = '/data/us-state-population-2020-2026.csv'
SRCURL = 'https://www.census.gov/data/tables/time-series/demo/popest/2020s-state-total.html'

# ---- maps ----
VB, PATHS = us_paths()
def choropleth(name, title, fill):
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{VB}" role="img" aria-labelledby="t">', f'<title id="t">{html.escape(title)}</title>', '<g stroke="#FFFFFF" stroke-width="1">']
    out += [f'<path d="{rd(PATHS[ID[n]])}" fill="{fill(n)}"/>' for n in sorted(P)]
    (ROOT / 'img/maps' / name).write_text('\n'.join(out + ['</g></svg>']) + '\n', encoding='utf-8')
BINS = [(-9, '#B91C1C', ('Lost more than 0.2%', 'Perte de plus de 0,2' + NBSP + '%', 'Perdió más del 0,2' + NBSP + '%')),
        (-.2, '#FCA5A5', ('Lost up to 0.2%', 'Perte jusqu\'à 0,2' + NBSP + '%', 'Perdió hasta el 0,2' + NBSP + '%')),
        (0, '#D1FAE5', ('Grew up to 0.25%', 'Hausse jusqu\'à 0,25' + NBSP + '%', 'Creció hasta el 0,25' + NBSP + '%')),
        (.25, '#6EE7B7', ('Grew 0.25% to 0.5%', 'Hausse de 0,25 à 0,5' + NBSP + '%', 'Creció del 0,25 al 0,5' + NBSP + '%')),
        (.5, '#047857', ('Grew more than 0.5%', 'Hausse de plus de 0,5' + NBSP + '%', 'Creció más del 0,5' + NBSP + '%'))]
def pbin(n):
    return [b for b in BINS if P[n]['pct'] >= b[0]][-1]
choropleth('population-change-2026.svg', 'Map of the 50 US states by population change from July 2025 to July 2026: 17 states lost population, led in number by California, New York and Illinois; Idaho grew fastest', lambda n: pbin(n)[1])
def legend(i):
    return ''.join(f'<span class="lg"><i style="background:{c}"></i>{l[i]} ({sum(pbin(n)[0] == b for n in P)})</span>' for b, c, l in BINS)
D = DELTA['last']
SC = {-3: '#991B1B', -1: '#FCA5A5', 0: '#E2E8F0', 1: '#6EE7B7', 2: '#10B981', 3: '#065F46'}
assert set(D.values()) <= set(SC)
choropleth('house-seats-2030-projection.svg', 'Projected change in US House seats after the 2030 census, by state, at the 2025 to 2026 pace of population change', lambda n: SC[D.get(n, 0)])

def fig(src, alt, cap):
    return f'''    <figure class="map-fig">
      <img src="{src}" width="975" height="610" alt="{html.escape(alt)}">
      <figcaption>{cap}</figcaption>
    </figure>'''
def dataset(lang, url, name, desc):
    return {'@context': 'https://schema.org', '@type': 'Dataset', 'name': name, 'description': desc, 'url': SITE + url,
            'license': 'https://creativecommons.org/publicdomain/zero/1.0/', 'isAccessibleForFree': True, 'inLanguage': lang,
            'creator': {'@type': 'Organization', 'name': 'US Census Bureau', 'url': 'https://www.census.gov/'},
            'publisher': {'@type': 'Organization', 'name': 'Statedoku', 'url': SITE + '/'},
            'temporalCoverage': f'2020-04-01/{YEAR}-07-01', 'spatialCoverage': {'@type': 'Place', 'name': 'United States'},
            'isBasedOn': SRCURL, 'variableMeasured': ['Resident population', 'Births', 'Deaths', 'Net international migration', 'Net domestic migration'],
            'distribution': [{'@type': 'DataDownload', 'encodingFormat': 'text/csv', 'contentUrl': SITE + CSV}]}
cls = lambda v: 'up' if v > 0 else 'down'
def ranking(lang, heads):
    rows = [f'<tr><td class="n">{RANK[n]}</td><td>{link(n, lang)}</td><td class="n">{num(P[n]["pop"][YEAR], lang)}</td>'
            f'<td class="n {cls(P[n]["chg"])}">{sg(P[n]["chg"], lang)}</td><td class="n {cls(P[n]["pct"])}">{pc(P[n]["pct"], lang)}</td>'
            f'<td class="n">{pc(P[n]["since"], lang, 1)}</td><td class="n">{SEATS20[n] + 2}</td></tr>' for n in ORDER]
    th = ''.join(f'<th{"" if i == 1 else " class=n"}>{h}</th>' for i, h in enumerate(heads))
    return '    <div class="tbl-scroll">\n    <table class="tbl">\n      <thead><tr>' + th + '</tr></thead>\n      <tbody>\n        ' + '\n        '.join(rows) + '\n      </tbody>\n    </table>\n    </div>'

RP = {'en': '/learn/states-by-population/', 'fr': '/fr/learn/etats-par-population/', 'es': '/es/learn/estados-mas-poblados/'}
LOSE, HOUSE = '/learn/states-losing-population/', '/learn/2030-census-house-seats-projection/'
ratio = CA / WY
assert round(ratio) == 67
YEARS_TX = round((CA - TX) / (P["Texas"]["chg"] - P["California"]["chg"]))
assert YEARS_TX == 23
v = P

# ================= EN ranking =================
body = f'''    <p><strong>California is the most populous state, with {num(CA)} residents on July 1, 2026. Wyoming is the least populous, with {num(WY)}.</strong> The United States had {num(us)} residents in all, {num(US["chg"])} more than a year earlier, a gain of 0.15%. These are the Census Bureau's Vintage 2026 estimates, released on December 17, 2026, the newest official figures.</p>
    <p>Texas ({mil(TX)} million), Florida ({mil(FL)} million) and New York ({mil(NY)} million) follow California. Seventeen states lost population over the year, against five the year before: they are in red in the table and on the map.</p>

    <h2>All 50 states ranked by population, 2026</h2>
{ranking('en', ['Rank', 'State', 'July 2026', '1-year change', '%', 'Since 2020', 'Electoral votes'])}
    <p>Source: <a href="{SRCURL}" rel="noopener">US Census Bureau</a>, Vintage 2026 state population estimates, table NST-EST2026. "Since 2020" compares with the April 1, 2020 estimates base. Electoral votes are those of the 2024 and 2028 elections. Washington, D.C., which is not a state, had {num(DC["pop"][YEAR])} residents, more than Vermont or Wyoming, and Puerto Rico {num(PR["pop"][YEAR])}.</p>
    <div class="dl"><a href="{CSV}" download>Download the data (CSV)</a></div>

    <h2>Which states grew and which shrank in 2026</h2>
{fig('/img/maps/population-change-2026.svg', 'Map of population change by state from July 2025 to July 2026. Seventeen states lost population, including California, New York, Illinois, Maryland, Louisiana, New Mexico and Alaska. Idaho, South Carolina, North Carolina, Utah, Delaware, South Dakota, Texas and Tennessee grew by more than half a percent.', legend(0))}
    <p>Texas added the most people, {num(v["Texas"]["chg"])}, ahead of North Carolina ({num(v["North Carolina"]["chg"])}) and Florida ({num(v["Florida"]["chg"])}). Idaho grew fastest, by {pc(v["Idaho"]["pct"], sign=False)}. California lost the most, {num(v["California"]["chg"])} residents, and Vermont shrank fastest, by {pc(abs(v["Vermont"]["pct"]), sign=False)}. The full story, state by state, is on <a href="{LOSE}">the states losing population in 2026</a>.</p>
    <p>Only two pairs of neighbors in the ranking traded places in a year: Missouri passed Maryland for 18th, and Kentucky passed Louisiana for 25th.</p>

    <h2>Nine states hold half the country</h2>
    <p>The nine largest states, the only ones above 11 million people, have {num(cum(9))} residents together, {pc(cum(9) / us * 100, nd=1, sign=False)} of the US total. California alone has more people than the 21 least populous states combined.</p>
    <ul>
      <li><strong>California</strong> has been the largest state since it passed New York in the early 1960s. It is still {num(v["California"]["base"] - CA)} people below its 2020 base.</li>
      <li><strong>Texas</strong> has gained {mil(TX - v["Texas"]["base"])} million residents since April 2020, more than any other state.</li>
      <li><strong>Florida</strong> passed New York for third place in 2014 and is now {mil(FL - NY)} million people ahead.</li>
      <li><strong>New York</strong> had 20.2 million residents in 2020 and has {mil(NY)} million now.</li>
    </ul>

    <h2>The five states with fewer than a million people</h2>
    <p>{lst(sorted(UNDER1M, key=lambda n: P[n]["pop"][YEAR]), links=True)} each have under a million residents. Delaware, at {mil(v["Delaware"]["pop"][YEAR], nd=2)} million, crossed that line after the 2020 census. The ten least populous states together hold {mil(small(10))} million people, {pc(small(10) / us * 100, nd=1, sign=False)} of the country.</p>

    <h2>What a state's population decides</h2>
    <ul>
      <li><strong>House seats.</strong> The 435 seats are shared out after each census by population. California has {SEATS20["California"]}, and {sum(s == 1 for s in SEATS20.values())} states have one. The next change comes after the 2030 census: see <a href="{HOUSE}">how many seats each state would have today</a>.</li>
      <li><strong>Electoral votes.</strong> A state gets its House seats plus two. Wyoming has one electoral vote per {num(int(round(WY / 3, -3)))} residents, California one per {num(int(round(CA / 54, -3)))}. The map is on <a href="/learn/electoral-college/">electoral votes by state</a>.</li>
      <li><strong>Not the Senate.</strong> Every state has two senators, so California, with {ratio:.0f} times Wyoming's population, has the same number.</li>
    </ul>

    <div class="cta-card">
      <h3>Can you name the states with more than 10 million people?</h3>
      <p>There are ten. Population is one of the clues in the daily Statedoku grid.</p>
      <a href="/">Play today's puzzle</a>
    </div>'''
faq = [('What is the most populous state in 2026?', f'California, with {num(CA)} residents on July 1, 2026, according to the Census Bureau. Texas is second with {num(TX)} and Florida third with {num(FL)}.'),
       ('What is the least populous state?', f'Wyoming, with {num(WY)} residents. Vermont is next with {num(v["Vermont"]["pop"][YEAR])}, then Alaska with {num(v["Alaska"]["pop"][YEAR])}.'),
       ('What is the population of the United States in 2026?', f'{num(us)} on July 1, 2026, counting the 50 states and Washington, D.C. That is {num(US["chg"])} more than a year earlier, a gain of 0.15%.'),
       ('How many states have more than 10 million people?', f'Ten: {lst(ORDER[:10])}. Michigan is the smallest of them, with {num(v["Michigan"]["pop"][YEAR])}.'),
       ('Which state is growing the fastest?', f'Idaho, up {pc(v["Idaho"]["pct"], sign=False)} between July 2025 and July 2026, followed by South Carolina ({pc(v["South Carolina"]["pct"], sign=False)}) and North Carolina ({pc(v["North Carolina"]["pct"], sign=False)}). In number of people, Texas gained the most.'),
       ('Will Texas pass California?', f'Not soon. California still has {mil(CA - TX)} million more residents than Texas. At the pace of the last year, when Texas gained {num(v["Texas"]["chg"])} people and California lost {num(v["California"]["chg"])}, it would take about {YEARS_TX} years.')]
assert 20 < (CA - TX) / (v['Texas']['chg'] + abs(v['California']['chg'])) < 24
render('en', RP['en'], 'US States by Population 2026: All 50 Ranked (New Census Data)',
       f'All 50 states by population, from the December 2026 Census estimates: California {mil(CA)} million, Texas {mil(TX)}, Florida {mil(FL)}. Change since 2025 and 2020.',
       'US states by population, 2026', 'All 50 states ranked with the Census Bureau estimates released on December 17, 2026, and who grew or shrank in a year.',
       body, faq, [(LOSE, 'States losing population'), (HOUSE, '2030 House seats projection'), ('/learn/states-largest-cities/', 'Largest city in each state'), ('/cities/', 'Largest US cities'),
                   ('/learn/largest-states/', 'Largest states by area'), ('/learn/electoral-college/', 'Electoral votes by state'), ('/learn/house-seats-by-state-1910-2020/', 'House seats, 1910 to 2020'), ('/learn/states-and-capitals/', '50 states and capitals')],
       'States by Population', RP, og='/og/og-population-2026.png',
       extra_ld=[dataset('en', RP['en'], 'US state population estimates, 2020 to 2026', 'Resident population of the 50 US states from April 2020 to July 2026, with births, deaths and migration for the latest year, from the Census Bureau Vintage 2026 estimates, with current and projected House seats.')])

# ================= EN losers / growers =================
def why(n):
    x = P[n]
    return f'<tr><td>{link(n)}</td><td class="n down">{sg(x["chg"])}</td><td class="n down">{pc(x["pct"])}</td><td class="n">{sg(x["nat"])}</td><td class="n">{sg(x["dom"])}</td><td class="n">{sg(x["intl"])}</td></tr>'
def grow(n):
    x = P[n]
    return f'<tr><td>{link(n)}</td><td class="n up">{pc(x["pct"])}</td><td class="n up">{sg(x["chg"])}</td><td class="n">{sg(x["nat"])}</td><td class="n">{sg(x["dom"])}</td><td class="n">{sg(x["intl"])}</td></tr>'
body = f'''    <p><strong>Seventeen states lost population between July 2025 and July 2026: {lst(LOSERS)}.</strong> The year before, only five did. The Census Bureau says it is the most states to shrink in a single year since 1945.</p>
    <p>California lost the most people, {num(v["California"]["chg"])}. Vermont lost the largest share, {pc(abs(v["Vermont"]["pct"]), sign=False)}. The District of Columbia, not a state, lost {num(DC["chg"])}. The figures are the Census Bureau's Vintage 2026 estimates, released on December 17, 2026.</p>

    <h2>Map: population change by state, 2025 to 2026</h2>
{fig('/img/maps/population-change-2026.svg', 'Map of population change by state, July 2025 to July 2026. The 17 states in red lost population: ' + lst(LOSERS) + '.', legend(0))}

    <h2>The 17 states that lost population, and why</h2>
    <p>A state's population moves for three reasons: births minus deaths, people moving to or from other states, and people moving to or from other countries. The table splits each loss that way.</p>
    <div class="tbl-scroll">
    <table class="tbl">
      <thead><tr><th>State</th><th class="n">Change</th><th class="n">%</th><th class="n">Births minus deaths</th><th class="n">From other states, net</th><th class="n">From abroad, net</th></tr></thead>
      <tbody>
        {chr(10).join('        ' + why(n) for n in LOSERS).strip()}
      </tbody>
    </table>
    </div>
    <p>Source: <a href="{SRCURL}" rel="noopener">US Census Bureau</a>, Vintage 2026 estimates. The three columns can miss the total by a few people, a residual the Census Bureau does not assign to a cause.</p>
    <div class="dl"><a href="{CSV}" download>Download the data for all 50 states (CSV)</a><a href="/img/maps/population-change-2026.svg" download>Map (SVG)</a></div>
    <p>The map and the table are free to reuse in an article or a lesson, with a link to this page.</p>

    <h2>What changed in a year</h2>
    <p>People kept leaving California, New York and Illinois for other states, as they have for years. Between 2020 and 2025, arrivals from abroad made up for more than half of that. In the year to July 2026 the country as a whole lost {num(US["intl"])} more people to other countries than it gained, after a net gain of about 1.3 million the year before, and 26 states had a net loss of international migrants. With that gone, the moves between states show in the totals.</p>
    <ul>
      <li><strong>Moves to other states</strong> explain most of the losses: 15 of the 17 states lost more residents to other states than they gained. California had a net loss of {num(v["California"]["dom"])} that way and New York {num(v["New York"]["dom"])}.</li>
      <li><strong>More deaths than births</strong> played a part in {len(LOSE_NAT)} of the 17: {lst(sorted(LOSE_NAT))}.</li>
      <li><strong>Two exceptions.</strong> Oregon and West Virginia gained residents from other states and still shrank.</li>
    </ul>
    <p>Hawaii and West Virginia are the only states that have lost population every year since 2020.</p>

    <h2>The 10 fastest-growing states</h2>
    <div class="tbl-scroll">
    <table class="tbl">
      <thead><tr><th>State</th><th class="n">%</th><th class="n">Change</th><th class="n">Births minus deaths</th><th class="n">From other states, net</th><th class="n">From abroad, net</th></tr></thead>
      <tbody>
        {chr(10).join('        ' + grow(n) for n in by_pct[:10]).strip()}
      </tbody>
    </table>
    </div>
    <p>Idaho leads by percentage and Texas by number, with {num(v["Texas"]["chg"])} more residents. North Carolina drew the most people from other states, {num(v["North Carolina"]["dom"])} net, ahead of Texas ({num(v["Texas"]["dom"])}), Florida ({num(v["Florida"]["dom"])}) and South Carolina ({num(v["South Carolina"]["dom"])}). Growth slowed there too: Florida added {num(v["Florida"]["chg"])} people, against {num(v["Florida"]["chg_prev"])} the year before.</p>

    <h2>Nine states have fewer people than in 2020</h2>
    <p>One bad year is not a long decline. Compared with April 2020, only nine states are smaller: {', '.join(f'{BY_NAME[n]["names"]["en"]} ({pc(P[n]["since"], nd=1)})' for n in BELOW20)}. Over the same six years Idaho grew by {pc(v["Idaho"]["since"], nd=1, sign=False)}, South Carolina by {pc(v["South Carolina"]["since"], nd=1, sign=False)} and Florida by {pc(v["Florida"]["since"], nd=1, sign=False)}.</p>
    <p>Estimates are not a census. The Census Bureau revises the whole series each December, so a small gain or loss, such as Pennsylvania's {num(v["Pennsylvania"]["chg"])} out of {mil(v["Pennsylvania"]["pop"][YEAR], nd=0)} million, can change sign in a later edition.</p>
    <p>If the shifts last until the next census, they move seats in Congress: see <a href="{HOUSE}">the House seats each state would gain or lose in 2030</a>. The full table of 50 is on <a href="{RP["en"]}">states by population</a>.</p>'''
faq = [('Which states are losing population?', f'Seventeen lost population between July 2025 and July 2026: {lst(LOSERS)}.'),
       ('Which state lost the most people in 2026?', f'California, which lost {num(v["California"]["chg"])} residents, followed by New York ({num(v["New York"]["chg"])}) and Illinois ({num(v["Illinois"]["chg"])}). As a share of its population, Vermont lost the most, {pc(abs(v["Vermont"]["pct"]), sign=False)}.'),
       ('What is the fastest-growing state in 2026?', f'Idaho, which grew {pc(v["Idaho"]["pct"], sign=False)} between July 2025 and July 2026. South Carolina ({pc(v["South Carolina"]["pct"], sign=False)}) and North Carolina ({pc(v["North Carolina"]["pct"], sign=False)}) come next. Texas gained the most people, {num(v["Texas"]["chg"])}.'),
       ('Where are people moving to?', f'To North Carolina, Texas, Florida and South Carolina first: each gained more than 63,000 residents from other states in the year to July 2026, counting arrivals minus departures.'),
       ('Is Florida losing population?', f'No. Florida gained {num(v["Florida"]["chg"])} residents in the year to July 2026 and has {num(FL)}. Its growth has slowed: it gained {num(v["Florida"]["chg_prev"])} the year before.')]
assert all(v[n]['dom'] > 63000 for n in dom[:4]) and v[dom[4]]['dom'] < 63000
render('en', LOSE, 'States Losing Population in 2026: 17 States Shrank, Map and Why',
       'Seventeen states lost population in 2026, the most since 1945: California, New York and Illinois lost the most people. Map, causes and fastest-growing states.',
       'States losing population in 2026', 'Seventeen states shrank in a year, the most since 1945. Which ones, by how much, and why.',
       body, faq, [(RP['en'], 'States by population'), (HOUSE, '2030 House seats projection'), ('/learn/states-with-most-immigrants/', 'States with the most immigrants'), ('/learn/cheapest-states-to-live/', 'Cheapest states to live in'),
                   ('/learn/house-seats-by-state-1910-2020/', 'House seats, 1910 to 2020'), ('/learn/no-income-tax/', 'States with no income tax')],
       'States Losing Population', {'en': LOSE}, og='/og/og-population-change-2026.png',
       extra_ld=[])

# ================= EN House projection =================
gain = sorted((n for n in D if D[n] > 0), key=lambda n: (-D[n], n)); lose = sorted((n for n in D if D[n] < 0), key=lambda n: (D[n], n))
assert sum(D[n] for n in gain) == 9 == -sum(D[n] for n in lose)
MOVE = sorted(set().union(*DELTA.values()), key=lambda n: (-DELTA['last'].get(n, 0), n))
def cell(d):
    return f'<td class="n{" up" if d > 0 else " down" if d < 0 else ""}">{d:+d}</td>' if d else '<td class="n">0</td>'
mv = '\n        '.join(f'<tr><td>{link(n)}</td><td class="n">{SEATS20[n]}</td>' + ''.join(cell(DELTA[k].get(n, 0)) for k in ('now', 'last', 'avg')) + '</tr>' for n in MOVE)
full = '\n        '.join(f'<tr><td>{link(n)}</td><td class="n">{SEATS20[n]}</td><td class="n">{PROJ["last"][0][n]}</td>{cell(D.get(n, 0))}<td class="n">{PROJ["last"][0][n] + 2}</td></tr>' for n in sorted(P))
ALWAYS = [n for n in MOVE if len({DELTA[k].get(n, 0) for k in DELTA}) == 1]
assert sorted(ALWAYS) == ['Arizona', 'Idaho', 'Illinois', 'Minnesota', 'Oregon', 'Rhode Island', 'Utah'], ALWAYS
last5, next5 = PROJ['last'][1], PROJ['last'][2]
assert last5 == ['Texas', 'New York', 'North Carolina', 'Wisconsin', 'California'] and next5[:3] == ['Georgia', 'Minnesota', 'Pennsylvania']
body = f'''    <p><strong>If population keeps changing at last year's pace, Texas would gain three House seats after the 2030 census and Florida two, while California would lose three.</strong> Arizona, Idaho, North Carolina and Utah would gain one each. Illinois, Minnesota, New York, Oregon, Pennsylvania and Rhode Island would lose one each.</p>
    <p>This is a calculation, not an official count. It applies the formula Congress uses to the Census Bureau's population estimates of December 17, 2026. The real seats will come from the April 2030 census and take effect at the 2032 elections.</p>

    <h2>Map: House seats gained and lost</h2>
{fig('/img/maps/house-seats-2030-projection.svg', 'Map of projected changes in House seats after the 2030 census at the 2025 to 2026 pace. Texas plus three, Florida plus two, Arizona, Idaho, North Carolina and Utah plus one; California minus three, Illinois, Minnesota, New York, Oregon, Pennsylvania and Rhode Island minus one.',
     ''.join(f'<span class="lg"><i style="background:{SC[d]}"></i>{l}</span>' for d, l in ((3, 'Gains 3'), (2, 'Gains 2'), (1, 'Gains 1'), (0, 'No change'), (-1, 'Loses 1'), (-3, 'Loses 3'))))}

    <h2>Three ways to project it</h2>
    <p>The answer depends on what population does until April 2030, so the table gives three versions. The first takes the July 2026 population as it is. The second adds the change of the last year again each year. The third uses the average yearly change since April 2020, a period with far more immigration than the last year.</p>
    <div class="tbl-scroll">
    <table class="tbl">
      <thead><tr><th>State</th><th class="n">Seats now</th><th class="n">If counted in July 2026</th><th class="n">2030, last year's pace</th><th class="n">2030, average pace since 2020</th></tr></thead>
      <tbody>
        {mv}
      </tbody>
    </table>
    </div>
    <p>The other {50 - len(MOVE)} states keep their seats in all three versions. {lst(sorted(ALWAYS))} have the same result in all three. California loses two, three or four seats, and Texas gains two, three or four.</p>
    <p>The American Redistricting Project, which works from the same estimates with its own method, reached <a href="https://thearp.org/blog/apportionment/2030-apportionment-forecast-2026/" rel="noopener">the same state totals</a> as the middle version on the day the data came out.</p>

    <h2>Who is on the edge</h2>
    <p>Seats are handed out one at a time, and the last few are decided by narrow margins. In the middle version the final five, seats 431 to 435, go to {lst(last5)}. The next in line, who would just miss, are {lst(next5)}. A small change in growth, or in how well a state is counted, is enough to swap them.</p>

    <h2>Every state: seats now and projected for 2030</h2>
    <div class="tbl-scroll">
    <table class="tbl">
      <thead><tr><th>State</th><th class="n">Seats 2022 to 2030</th><th class="n">Projected</th><th class="n">Change</th><th class="n">Electoral votes from 2032</th></tr></thead>
      <tbody>
        {full}
      </tbody>
    </table>
    </div>
    <p>Projection at the 2025 to 2026 pace. Electoral votes are House seats plus two; Washington, D.C. has three more, for a total of 538.</p>
    <div class="dl"><a href="{CSV}" download>Download seats and population (CSV)</a><a href="/img/maps/house-seats-2030-projection.svg" download>Map (SVG)</a></div>
    <p>The map and the tables are free to reuse in an article or a lesson, with a link to this page.</p>

    <h2>How the seats are calculated</h2>
    <p>Each state first gets one seat, as the Constitution requires. The other 385 go one by one to the state with the highest priority value: its population divided by the square root of <em>n</em> times <em>n</em> minus 1, where <em>n</em> is the seat it would receive. This is the method of equal proportions, in use since the 1940 census. Fed with the 2020 census figures, the program behind this page returns the real 2020 result for all 50 states.</p>
    <p>One simplification: the official count adds federal employees and service members posted overseas to their home state, about 350,000 people in 2020. No current state figure exists for them, so they are left out here. In 2020 they changed no state's seat total.</p>
    <p>Sources: <a href="{SRCURL}" rel="noopener">US Census Bureau</a>, Vintage 2026 estimates, and the bureau's 2020 apportionment tables. How the seats moved over the last century is on <a href="/learn/house-seats-by-state-1910-2020/">House seats by state, 1910 to 2020</a>.</p>'''
faq = [('Which states will gain House seats after the 2030 census?', 'At the pace of population change measured between July 2025 and July 2026, Texas would gain three seats, Florida two, and Arizona, Idaho, North Carolina and Utah one each. The 2030 census will decide.'),
       ('Which states will lose House seats after the 2030 census?', 'On the same projection, California would lose three seats, and Illinois, Minnesota, New York, Oregon, Pennsylvania and Rhode Island one each.'),
       ('When do the new House seats take effect?', 'At the November 2032 elections, for the House that meets in January 2033. The 2032 presidential election uses the new electoral votes too.'),
       ('How many people does a House seat represent?', f'About {num(int(round(sum(P[n]["pop"][YEAR] for n in P) / 435, -3)))} on average, dividing the July 2026 population of the 50 states by 435 seats.'),
       ('Would Rhode Island really lose a seat?', f'Rhode Island has two seats and {num(v["Rhode Island"]["pop"][YEAR])} residents. It keeps one seat in all three versions here, but it is close to the line: with the July 2026 population it is the first state to miss out.')]
assert PROJ['now'][2][0] == 'Rhode Island'
render('en', HOUSE, '2030 Census House Seats Projection: Who Gains, Who Loses',
       'House seats by state if the 2030 census followed the latest estimates: Texas +3, Florida +2, California -3. Map, method and a table of all 50 states.',
       'House seats after the 2030 census: a projection for all 50 states', 'What the Census Bureau estimates of December 2026 would do to the 435 seats and to the Electoral College.',
       body, faq, [('/learn/house-seats-by-state-1910-2020/', 'House seats, 1910 to 2020'), (RP['en'], 'States by population'), (LOSE, 'States losing population'), ('/learn/electoral-college/', 'Electoral votes by state'),
                   ('/learn/swing-states/', 'Swing states'), ('/learn/presidential-election-maps/', 'Presidential election maps')],
       '2030 House Seats Projection', {'en': HOUSE}, og='/og/og-house-seats-2030.png')

# ================= FR =================
F = lambda x, **k: num(x, 'fr')
body = f'''    <p><strong>La Californie est l'État le plus peuplé, avec {F(CA)} habitants au 1<sup>er</sup> juillet 2026. Le Wyoming est le moins peuplé, avec {F(WY)} habitants.</strong> Les États-Unis comptent {F(us)} habitants, soit {F(US["chg"])} de plus en un an (+0,15{NBSP}%). Ce sont les estimations du Census Bureau publiées le 17 décembre 2026, les plus récentes.</p>
    <p>Le Texas ({mil(TX, 'fr')} millions), la Floride ({mil(FL, 'fr')} millions) et l'État de New York ({mil(NY, 'fr')} millions) suivent la Californie. Dix-sept États ont perdu des habitants en un an, contre cinq l'année précédente.</p>

    <h2>Les 50 États classés par population en 2026</h2>
{ranking('fr', ['Rang', 'État', 'Juillet 2026', 'Sur un an', '%', 'Depuis 2020', 'Grands électeurs'])}
    <p>Source{NBSP}: <a href="{SRCURL}" rel="noopener">US Census Bureau</a>, estimations 2026 (tableau NST-EST2026). «{NBSP}Depuis 2020{NBSP}» compare avec la base d'avril 2020. Washington, D.C., qui n'est pas un État, compte {F(DC["pop"][YEAR])} habitants, plus que le Vermont ou le Wyoming, et Porto Rico {F(PR["pop"][YEAR])}.</p>
    <div class="dl"><a href="{CSV}" download>Télécharger les données (CSV)</a></div>

    <h2>Les États qui gagnent et ceux qui perdent des habitants</h2>
{fig('/img/maps/population-change-2026.svg', "Carte de l'évolution de la population par État entre juillet 2025 et juillet 2026 : 17 États en rouge ont perdu des habitants, dont la Californie, l'État de New York et l'Illinois.", legend(1))}
    <p>Le Texas gagne le plus d'habitants ({F(v["Texas"]["chg"])}), devant la Caroline du Nord ({F(v["North Carolina"]["chg"])}) et la Floride ({F(v["Florida"]["chg"])}). L'Idaho a la croissance la plus rapide ({pc(v["Idaho"]["pct"], 'fr')}). La Californie perd {F(v["California"]["chg"])} habitants, la plus forte baisse en nombre{NBSP}; le Vermont a la plus forte baisse en proportion ({pc(v["Vermont"]["pct"], 'fr')}).</p>
    <p>Les 17 États en baisse sont, du plus fort recul au plus faible{NBSP}: {lst(LOSERS, 'fr')}. D'après le Census Bureau, il n'y en avait pas eu autant en une seule année depuis 1945. Le solde migratoire avec l'étranger, qui compensait les départs vers d'autres États, est devenu négatif pour l'ensemble du pays.</p>

    <h2>Neuf États réunissent la moitié du pays</h2>
    <p>Les neuf États les plus peuplés, les seuls au-dessus de 11 millions d'habitants, totalisent {F(cum(9))} habitants, soit {pc(cum(9) / us * 100, 'fr', 1, False)} de la population. La Californie compte à elle seule plus d'habitants que les 21 États les moins peuplés réunis.</p>
    <p>À l'autre bout, cinq États ont moins d'un million d'habitants{NBSP}: {lst(sorted(UNDER1M, key=lambda n: P[n]["pop"][YEAR]), 'fr')}.</p>

    <h2>À quoi sert ce classement</h2>
    <p>Après chaque recensement, les 435 sièges de la Chambre des représentants sont répartis selon la population. La Californie en a {SEATS20["California"]}, et {sum(s == 1 for s in SEATS20.values())} États n'en ont qu'un seul. Le nombre de grands électeurs en découle{NBSP}: les sièges à la Chambre plus deux. Le Sénat, lui, n'en tient pas compte{NBSP}: chaque État a deux sénateurs, le Wyoming comme la Californie, {ratio:.0f} fois plus peuplée. Voir <a href="/fr/learn/college-electoral/">le collège électoral État par État</a>.</p>

    <div class="cta-card">
      <h3>Dix États dépassent 10 millions d'habitants. Lesquels{NBSP}?</h3>
      <p>La population est l'un des indices de la grille quotidienne de Statedoku.</p>
      <a href="/fr/">Jouer à la grille du jour</a>
    </div>'''
faq = [(f'Quel est l\'État le plus peuplé des États-Unis{NBSP}?', f'La Californie, avec {F(CA)} habitants au 1er juillet 2026. Viennent ensuite le Texas ({F(TX)}) et la Floride ({F(FL)}).'),
       (f'Quel est l\'État le moins peuplé des États-Unis{NBSP}?', f'Le Wyoming, avec {F(WY)} habitants, devant le Vermont ({F(v["Vermont"]["pop"][YEAR])}) et l\'Alaska ({F(v["Alaska"]["pop"][YEAR])}).'),
       (f'Combien y a-t-il d\'habitants aux États-Unis en 2026{NBSP}?', f'{F(us)} au 1er juillet 2026, dans les 50 États et à Washington, D.C., d\'après le Census Bureau.'),
       (f'Quel État américain grandit le plus vite{NBSP}?', f'L\'Idaho, avec {pc(v["Idaho"]["pct"], "fr")} en un an, devant la Caroline du Sud ({pc(v["South Carolina"]["pct"], "fr")}) et la Caroline du Nord ({pc(v["North Carolina"]["pct"], "fr")}). En nombre d\'habitants, c\'est le Texas.')]
render('fr', RP['fr'], 'Population des États américains 2026 : les 50 États classés'.replace(' :', NBSP + ':'),
       f'Les 50 États américains classés par population en 2026 : Californie {mil(CA, "fr")} millions, Texas {mil(TX, "fr")}, Floride {mil(FL, "fr")}. Estimations officielles de décembre.'.replace(' :', NBSP + ':'),
       'Population des États américains en 2026', 'Les 50 États classés avec les estimations du Census Bureau publiées le 17 décembre 2026.',
       body, faq, [('/fr/learn/largest-states/', 'Les plus grands États'), ('/fr/learn/college-electoral/', 'Le collège électoral'), ('/fr/learn/etats-par-pib/', 'Les États par PIB'), ('/fr/learn/etats-plus-d-immigrants/', 'États comptant le plus d\'immigrés'),
                   ('/fr/learn/sieges-chambre-par-etat-1910-2020/', 'Sièges à la Chambre depuis 1910'), ('/fr/learn/liste-des-50-etats/', 'Liste des 50 États')],
       'États par population', RP, og='/og/og-population-2026.png')

# ================= ES =================
S_ = lambda x: num(x, 'es')
body = f'''    <p><strong>California es el estado más poblado de Estados Unidos, con {S_(CA)} habitantes el 1 de julio de 2026. Wyoming es el menos poblado, con {S_(WY)}.</strong> El país tiene {S_(us)} habitantes, {S_(US["chg"])} más que un año antes (+0,15{NBSP}%). Son las estimaciones de la Oficina del Censo publicadas el 17 de diciembre de 2026, las más recientes.</p>
    <p>A California la siguen Texas ({mil(TX, 'es')} millones), Florida ({mil(FL, 'es')} millones) y Nueva York ({mil(NY, 'es')} millones). Diecisiete estados perdieron población en un año, frente a cinco el año anterior.</p>

    <h2>Los 50 estados por población en 2026</h2>
{ranking('es', ['Puesto', 'Estado', 'Julio de 2026', 'En un año', '%', 'Desde 2020', 'Votos electorales'])}
    <p>Fuente: <a href="{SRCURL}" rel="noopener">Oficina del Censo de EE.UU.</a>, estimaciones de 2026 (tabla NST-EST2026). «Desde 2020» compara con la base de abril de 2020. Washington, D.C., que no es un estado, tiene {S_(DC["pop"][YEAR])} habitantes, más que Vermont o Wyoming, y Puerto Rico {S_(PR["pop"][YEAR])}.</p>
    <div class="dl"><a href="{CSV}" download>Descargar los datos (CSV)</a></div>

    <h2>Qué estados crecen y cuáles pierden población</h2>
{fig('/img/maps/population-change-2026.svg', 'Mapa del cambio de población por estado entre julio de 2025 y julio de 2026: 17 estados, en rojo, perdieron habitantes, entre ellos California, Nueva York e Illinois.', legend(2))}
    <p>Texas fue el estado que más habitantes ganó ({S_(v["Texas"]["chg"])}), por delante de Carolina del Norte ({S_(v["North Carolina"]["chg"])}) y Florida ({S_(v["Florida"]["chg"])}). Idaho creció más rápido ({pc(v["Idaho"]["pct"], 'es')}). California perdió {S_(v["California"]["chg"])} habitantes, la mayor caída en número, y Vermont tuvo la mayor caída en proporción ({pc(v["Vermont"]["pct"], 'es')}).</p>
    <p>Los 17 estados que perdieron población, de mayor a menor pérdida, son {lst(LOSERS, 'es')}. Según la Oficina del Censo, no había tantos en un solo año desde 1945. La migración internacional, que antes compensaba las salidas hacia otros estados, tuvo un saldo negativo en el conjunto del país.</p>

    <h2>Nueve estados reúnen a la mitad del país</h2>
    <p>Los nueve estados más poblados, los únicos con más de 11 millones de habitantes, suman {S_(cum(9))} personas, el {pc(cum(9) / us * 100, 'es', 1, False)} del total. California tiene más habitantes que los 21 estados menos poblados juntos.</p>
    <p>En el otro extremo, cinco estados tienen menos de un millón de habitantes: {lst(sorted(UNDER1M, key=lambda n: P[n]["pop"][YEAR]), 'es')}.</p>

    <h2>Para qué cuenta la población</h2>
    <p>Después de cada censo, los 435 escaños de la Cámara de Representantes se reparten según la población. California tiene {SEATS20["California"]}, y {sum(s == 1 for s in SEATS20.values())} estados tienen uno solo. Los votos electorales de cada estado son sus escaños en la Cámara más dos: están en <a href="/es/learn/colegio-electoral/">el Colegio Electoral estado por estado</a>. En el Senado la población no cuenta: Wyoming tiene dos senadores, igual que California, que es {ratio:.0f} veces más poblada.</p>

    <div class="cta-card">
      <h3>Diez estados superan los 10 millones de habitantes. ¿Cuáles?</h3>
      <p>La población es una de las pistas de la cuadrícula diaria de Statedoku.</p>
      <a href="/es/">Jugar el puzzle de hoy</a>
    </div>'''
faq = [('¿Cuál es el estado más poblado de Estados Unidos?', f'California, con {S_(CA)} habitantes el 1 de julio de 2026. Le siguen Texas ({S_(TX)}) y Florida ({S_(FL)}).'),
       ('¿Cuál es el estado menos poblado de Estados Unidos?', f'Wyoming, con {S_(WY)} habitantes. Después vienen Vermont ({S_(v["Vermont"]["pop"][YEAR])}) y Alaska ({S_(v["Alaska"]["pop"][YEAR])}).'),
       ('¿Cuántos habitantes tiene Estados Unidos en 2026?', f'{S_(us)} el 1 de julio de 2026, contando los 50 estados y Washington, D.C., según la Oficina del Censo.'),
       ('¿Qué estado crece más rápido?', f'Idaho, con {pc(v["Idaho"]["pct"], "es")} en un año, seguido de Carolina del Sur ({pc(v["South Carolina"]["pct"], "es")}) y Carolina del Norte ({pc(v["North Carolina"]["pct"], "es")}). En número de habitantes, Texas.'),
       ('¿Texas va a superar a California?', f'No pronto. California tiene {mil(CA - TX, "es")} millones de habitantes más que Texas. Al ritmo del último año harían falta unos {YEARS_TX} años.')]
render('es', RP['es'], 'Estados más poblados de EE.UU. en 2026: los 50, en orden',
       f'Los 50 estados de EE.UU. por población en 2026: California {mil(CA, "es")} millones, Texas {mil(TX, "es")}, Florida {mil(FL, "es")}. Estimaciones oficiales de diciembre y cambio en un año.',
       'Los estados más poblados de EE.UU. en 2026', 'Los 50 estados en orden, con las estimaciones de la Oficina del Censo publicadas el 17 de diciembre de 2026.',
       body, faq, [('/es/learn/largest-states/', 'Los estados más grandes'), ('/es/learn/colegio-electoral/', 'El Colegio Electoral'), ('/es/learn/estados-por-pib/', 'Estados por PIB'), ('/es/learn/estados-con-mas-inmigrantes/', 'Estados con más inmigrantes'),
                   ('/es/learn/capitales-de-estados/', 'Las 50 capitales'), ('/es/learn/lista-de-los-50-estados/', 'Lista de los 50 estados')],
       'Estados más poblados', RP, og='/og/og-population-2026.png')
print('population: 5 pages, 2 maps, 1 CSV; losers', len(LOSERS), 'natural decrease', len(NATDEC), 'losers with it', len(LOSE_NAT))
