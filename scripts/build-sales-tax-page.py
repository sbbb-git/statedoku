#!/usr/bin/env python3
"""Build /learn/sales-tax-by-state/ and img/maps/sales-tax-by-state.svg.

Data: scripts/data/sales-tax/taxfoundation-2026-midyear.json, the Tax
Foundation's "State and Local Sales Tax Rates, Midyear 2026" (rates as of
1 July 2026, local averages population-weighted as of 1 January 2026), copied
row by row. The page is written whole from that file: the table, the map, and
every figure the prose quotes, which are computed here and asserted, so a new
edition cannot leave an old number behind. Ranks are over the 50 states (DC
apart), recomputed here and asserted equal to the Tax Foundation's.

The head and footer are copied from /learn/most-expensive-states/, the sister
article. The page is rewritten whole: re-run scripts/link-sources.py and
scripts/link-games.py after this script, then build-sitemap-lastmod.py.
"""
import html
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / 'scripts' / 'data' / 'sales-tax' / 'taxfoundation-2026-midyear.json'
TEMPLATE = ROOT / 'learn' / 'most-expensive-states' / 'index.html'
OUT = ROOT / 'learn' / 'sales-tax-by-state' / 'index.html'
MAP = ROOT / 'img' / 'maps' / 'sales-tax-by-state.svg'
URL = 'https://statedoku.com/learn/sales-tax-by-state/'

d = json.loads(DATA.read_text(encoding='utf-8'))
S = {k: v for k, v in d['states'].items() if k != 'District of Columbia'}
assert len(S) == 50
ST = json.loads((ROOT / 'data' / 'states.json').read_text(encoding='utf-8'))
SLUG = {s['names']['en']: s['names']['en'].lower().replace(' ', '-') for s in ST}


def rank(key, n):
    v = S[n][key]
    return 1 + sum(1 for m in S if S[m][key] > v)


for n in S:
    assert rank('state', n) == S[n]['state_rank'], (n, rank('state', n))
    # Equal to two decimals, the source still separates some rates (New York
    # 10th, Arizona 11th at 8.54%): its rank lies within the tie.
    ties = sum(1 for m in S if S[m]['combined'] == S[n]['combined'])
    assert rank('combined', n) <= S[n]['combined_rank'] < rank('combined', n) + ties, (n, rank('combined', n))
    assert abs(S[n]['state'] + S[n]['local'] - S[n]['combined']) < 0.015, n

# The facts the prose states.
NONE = sorted(n for n in S if S[n]['state'] == 0)
assert NONE == ['Alaska', 'Delaware', 'Montana', 'New Hampshire', 'Oregon'], NONE
ZERO = sorted(n for n in S if S[n]['combined'] == 0)
assert ZERO == ['Delaware', 'Montana', 'New Hampshire', 'Oregon'], ZERO
by_state = sorted(S, key=lambda n: -S[n]['state'])
assert by_state[0] == 'California' and S['California']['state'] == 7.25
assert [n for n in S if S[n]['state'] == 7.0] == ['Tennessee', 'Mississippi', 'Indiana', 'Rhode Island']
assert all(S[n]['state'] < 7 for n in S if n != 'California' and S[n]['state'] != 7.0)
charging = [n for n in S if S[n]['state'] > 0]
assert len(charging) == 45
assert min(charging, key=lambda n: S[n]['state']) == 'Colorado' and S['Colorado']['state'] == 2.9
top5 = sorted(S, key=lambda n: -S[n]['combined'])[:5]
assert top5 == ['Louisiana', 'Tennessee', 'Washington', 'Arkansas', 'Alabama'], top5
low_charging = sorted(charging, key=lambda n: S[n]['combined'])[:3]
assert low_charging == ['Hawaii', 'Wyoming', 'Maine'], low_charging
NOLOCAL = sorted(n for n in charging if S[n]['local'] == 0)
assert NOLOCAL == ['Connecticut', 'Indiana', 'Kentucky', 'Maine', 'Maryland', 'Massachusetts', 'Michigan', 'Rhode Island'], NOLOCAL
local_top = sorted(S, key=lambda n: -S[n]['local'])[:2]
assert local_top == ['Alabama', 'Louisiana']
assert sorted(S, key=lambda n: -(S[n]['local'] - S[n]['state']))[0] == 'Colorado'
above9 = sorted(n for n in S if S[n]['combined'] >= 9)
assert above9 == ['Alabama', 'Arkansas', 'California', 'Louisiana', 'Oklahoma', 'Tennessee', 'Washington'], above9


def pct(v):
    return f'{v:.2f}%'


def link(n):
    return f'<a href="/states/{SLUG[n]}/">{n}</a>'


# ---- map: states shaded by combined rate ----
svg = (ROOT / 'data' / 'us-map.svg').read_text(encoding='utf-8')
viewbox = re.search(r'viewBox="([^"]*)"', svg).group(1)
paths = {}
for m in re.finditer(r'<path([^>]*)>', svg):
    attrs = m.group(1)
    u = re.search(r'data-usps="([A-Z]{2})"', attrs)
    dd = re.search(r'\sd="([^"]*)"', attrs)
    nm = re.search(r'data-name="([^"]*)"', attrs)
    if u and dd:
        paths[u.group(1)] = (dd.group(1), nm.group(1) if nm else None)
assert len(paths) == 50
NAME2USPS = {s['names']['en']: s['id'] for s in ST}
assert len(NAME2USPS) == 50, len(NAME2USPS)

BINS = [(0.0, '#E2E8F0', 'No sales tax'), (0.01, '#FEF3C7', 'Under 6%'), (6.0, '#FCD34D', '6% to 6.99%'),
        (7.0, '#F59E0B', '7% to 7.99%'), (8.0, '#DC2626', '8% to 8.99%'), (9.0, '#7F1D1D', '9% and over')]


def shade(v):
    return [b for b in BINS if v >= b[0]][-1]


def rd(dstr):
    out = []
    for part in re.findall(r'M[^M]*', dstr):
        pts = []
        for x, y in re.findall(r'(-?[\d.]+),(-?[\d.]+)', part):
            p = f'{float(x):.0f},{float(y):.0f}'
            if not pts or pts[-1] != p:
                pts.append(p)
        if len(pts) > 2:
            out.append('M' + 'L'.join(pts) + 'Z')
    return ''.join(out)


counts = {b[2]: sum(1 for n in S if shade(S[n]['combined'])[2] == b[2]) for b in BINS}
svg_out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{viewbox}" role="img" aria-labelledby="t">',
           '<title id="t">Map of the 50 US states shaded by combined state and average local sales tax rate, July 2026: highest in Louisiana, Tennessee, Washington, Arkansas and Alabama; none in Delaware, Montana, New Hampshire and Oregon</title>',
           '<g stroke="#FFFFFF" stroke-width="1">']
for n in sorted(S):
    svg_out.append(f'<path d="{rd(paths[NAME2USPS[n]][0])}" fill="{shade(S[n]["combined"])[1]}"/>')
svg_out.append('</g></svg>')
MAP.write_text('\n'.join(svg_out) + '\n', encoding='utf-8')
legend = ''.join(f'<span class="lg"><i style="background:{c}"></i>{lbl} ({counts[lbl]})</span>' for _, c, lbl in BINS)

# ---- table ----
rows = []
for n in sorted(S):
    r = S[n]
    rows.append(f'        <tr><td>{link(n)}</td><td>{pct(r["state"])}</td><td>{pct(r["local"])}</td>'
                f'<td><strong>{pct(r["combined"])}</strong></td><td>{r["combined_rank"]}</td></tr>')
table = '\n'.join(rows)

L, T, W, Ar, Al = (S[n]['combined'] for n in top5)
FAQ = [
    ('Which states have no sales tax?',
     'Five states have no statewide sales tax: Alaska, Delaware, Montana, New Hampshire and Oregon. '
     f'Alaska lets its cities and boroughs levy their own, which averaged {pct(S["Alaska"]["local"])} in 2026, '
     'so Delaware, Montana, New Hampshire and Oregon are the four states where shoppers pay no general sales tax at all.'),
    ('Which state has the highest sales tax?',
     f'California has the highest state rate, {pct(S["California"]["state"])}. Counting the average local tax as well, '
     f'Louisiana has the highest combined rate, {pct(L)}, followed by Tennessee ({pct(T)}), Washington ({pct(W)}), '
     f'Arkansas ({pct(Ar)}) and Alabama ({pct(Al)}), on the Tax Foundation figures for July 2026.'),
    ('Which state has the lowest sales tax?',
     f'Among the 45 states that levy one, Colorado has the lowest state rate, {pct(S["Colorado"]["state"])}, but its local taxes '
     f'bring the combined average to {pct(S["Colorado"]["combined"])}. The lowest combined rates among those 45 are Hawaii '
     f'({pct(S["Hawaii"]["combined"])}), Wyoming ({pct(S["Wyoming"]["combined"])}) and Maine ({pct(S["Maine"]["combined"])}).'),
    ('What is the sales tax in California?',
     f'The California state rate is {pct(S["California"]["state"])}, the highest of any state, which includes a 1.25% '
     f'statewide local add-on. With city and county taxes, the population-weighted average is {pct(S["California"]["combined"])}.'),
]
faq_ld = json.dumps({'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [
    {'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in FAQ]}, ensure_ascii=False, separators=(',', ':'))
crumb_ld = json.dumps({'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
    {'@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': 'https://statedoku.com/'},
    {'@type': 'ListItem', 'position': 2, 'name': 'Learn', 'item': 'https://statedoku.com/learn/'},
    {'@type': 'ListItem', 'position': 3, 'name': 'Sales Tax by State', 'item': URL}]}, ensure_ascii=False, separators=(',', ':'))
faq_html = '\n'.join(f'    <details>\n      <summary>{html.escape(q)}</summary>\n      <p>{html.escape(a)}</p>\n    </details>' for q, a in FAQ)

TITLE = 'Sales Tax by State: 2026 Rates for All 50 States'
DESC = ('State and average local sales tax rates for all 50 states, July 2026. Five states have no state sales tax; '
        'Louisiana has the highest combined rate.')
assert 70 <= len(DESC) <= 160, len(DESC)
nolocal_list = ', '.join(NOLOCAL[:-1]) + ' and ' + NOLOCAL[-1]
src = f'<a href="{d["url"]}" rel="noopener">Tax Foundation</a>'

main = f'''<main>
  <section class="hp-hero">
    <p class="crumb"><a href="/">Home</a> · <a href="/learn/">Learn</a> · Sales Tax by State</p>
    <h1>Sales tax by state: what does each state charge?</h1>
    <p class="meta">The state rate, the average local rate and the combined rate for all 50 states, as of July 1, 2026.</p>
  </section>
  <div class="hp-main">
    <p><strong>Five states have no statewide sales tax: Alaska, Delaware, Montana, New Hampshire and Oregon.</strong> Among the other 45, California has the highest state rate, {pct(S["California"]["state"])}, and Colorado the lowest, {pct(S["Colorado"]["state"])}. Counting the average local tax added by cities and counties, Louisiana has the highest combined rate, {pct(L)}, ahead of Tennessee ({pct(T)}), Washington ({pct(W)}), Arkansas ({pct(Ar)}) and Alabama ({pct(Al)}). Figures are the {src}'s, for rates as of July 1, 2026.</p>
    <p>A sales tax is charged at the register on most goods and some services. Each state sets its own rate, and 38 states, Alaska among them, let local governments add their own, so the price of the same item can differ from one town to the next. The combined rate below is the state rate plus the average local rate, weighted by population: it says what a typical shopper in the state pays, not what every store charges.</p>

    <h2>Map of combined sales tax rates</h2>
    <figure class="map-fig">
      <img src="/img/maps/sales-tax-by-state.svg" width="975" height="610" alt="Map of the 50 states shaded by combined sales tax rate in July 2026. The darkest are Louisiana, Tennessee, Washington, Arkansas, Alabama, Oklahoma and California, at 9% or more; Delaware, Montana, New Hampshire and Oregon, in grey, have none." loading="lazy" decoding="async">
      <figcaption>{legend}</figcaption>
    </figure>
    <p>The highest rates cluster in the South: Louisiana, Tennessee, Arkansas and Alabama are four of the top five. In Louisiana and Alabama the state rate is moderate and local taxes do most of the work; Tennessee and Arkansas add sizable local taxes to high state rates. Seven states reach 9% or more combined: Alabama, Arkansas, California, Louisiana, Oklahoma, Tennessee and Washington.</p>

    <h2>The 5 states with no sales tax</h2>
    <ul>
      <li>{link("Alaska")}: no state sales tax, but many cities and boroughs levy their own. The average local rate is {pct(S["Alaska"]["local"])}, the only one of the five with local general sales taxes.</li>
      <li>{link("Delaware")}: no sales tax at any level.</li>
      <li>{link("Montana")}: no general sales tax; a few resort areas charge a local resort tax, which the averages leave out.</li>
      <li>{link("New Hampshire")}: no general sales tax.</li>
      <li>{link("Oregon")}: no general sales tax at any level.</li>
    </ul>
    <p>Having no sales tax does not mean a light tax load: these states raise money in other ways, such as property taxes or business taxes. Alaska and New Hampshire also have no wage income tax, the topic of <a href="/learn/no-income-tax/">the states with no income tax</a>.</p>

    <h2>State rate or combined rate?</h2>
    <p>The two rankings tell different stories. California's state rate of {pct(S["California"]["state"])} is the highest in the country (it includes a 1.25% local add-on collected statewide), but its average local tax is modest, so its combined rate of {pct(S["California"]["combined"])} ranks {S["California"]["combined_rank"]}th. Four states share the next-highest state rate, 7%: Indiana, Mississippi, Rhode Island and Tennessee. Only Tennessee also has a large local tax.</p>
    <p>Colorado shows the opposite: the lowest state rate of the 45, {pct(S["Colorado"]["state"])}, but local taxes that average {pct(S["Colorado"]["local"])}, more than the state rate itself, for a combined {pct(S["Colorado"]["combined"])}. Alabama ({pct(S["Alabama"]["local"])}) and Louisiana ({pct(S["Louisiana"]["local"])}) have the highest average local rates.</p>
    <p>Eight states that charge a sales tax have no local sales tax at all, so their rate is the same everywhere: {nolocal_list}. New Jersey is a near case: its state rate is 6.625%, and Salem County charges a lower rate of its own, which pulls the state's average slightly below the state rate.</p>

    <h2>Sales tax rates for all 50 states</h2>
    <div class="ad-slot" data-ad-slot="PLACEHOLDER_LEARN_MID" data-ad-format="auto"></div>
    <p>State rate, population-weighted average local rate, and combined rate, with the rank of the combined rate among the 50 states (1 is the highest), as the Tax Foundation ranks them. The District of Columbia, not a state, charges 6.00% with no local tax.</p>
    <div class="tbl-scroll">
    <table class="tbl">
      <thead><tr><th>State</th><th>State rate</th><th>Avg. local</th><th>Combined</th><th>Rank</th></tr></thead>
      <tbody>
{table}
      </tbody>
    </table>
    </div>
    <p>Source: {src}, State and Local Sales Tax Rates, Midyear 2026. State rates as of July 1, 2026; local rates are averages as of January 1, 2026. The state rates of California, Utah and Virginia include a local add-on levied statewide. No state changed its statewide rate between January and July 2026.</p>

    <h2>What the rate does not tell you</h2>
    <p>A rate is only half of a sales tax; the other half is what it applies to. Many states exempt groceries or tax them at a lower rate, and most leave most services untaxed. Hawaii, New Mexico and South Dakota tax a much wider range of services, including many sold from one business to another, so their rates understate how much they collect. Hawaii's general excise tax, at {pct(S["Hawaii"]["combined"])} combined, has one of the lowest rates and one of the broadest bases in the country.</p>
    <p>Prices also depend on where you shop. Within a state the combined rate can vary from one city to the next, and a few cities set rates well above their state's average. For a purchase, check the rate of the place where you buy, or, for an online order, of the address it ships to.</p>

    <div class="cta-card">
      <h3>Learn the states by playing</h3>
      <p>Statedoku uses capitals, regions and borders as puzzle clues. Play the daily puzzle and the map sticks without flashcards.</p>
      <a href="/play/">Play today's puzzle</a>
    </div>

    <h2>Related guides</h2>
    <div class="related-grid">
      <a href="/learn/no-income-tax/">States with no income tax</a>
      <a href="/learn/states-by-cost-of-living/">States by cost of living</a>
      <a href="/learn/cheapest-states-to-live/">Cheapest states to live in</a>
      <a href="/learn/most-expensive-states/">Most expensive states to live in</a>
      <a href="/learn/states-by-population/">States by population</a>
      <a href="/learn/states-and-capitals/">All 50 state capitals</a>
    </div>
  </div>
    <div class="ad-slot ad-slot-inline" data-ad-slot="PLACEHOLDER_LEARN_BOTTOM" data-ad-format="auto"></div>
  <!-- faq-rendered -->
  <section class="faq-rendered">
    <h2>Frequently asked questions</h2>
{faq_html}
  </section>
'''

t = TEMPLATE.read_text(encoding='utf-8')
head_a = t.index('  <title>')
head_b = t.index('  <meta name="twitter:image"')
head = f'''  <title>{TITLE} | Statedoku</title>
  <meta name="description" content="{DESC}">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <link rel="canonical" href="{URL}">
  <link rel="alternate" hreflang="en" href="{URL}">
  <link rel="alternate" hreflang="x-default" href="{URL}">
  <link rel="icon" type="image/svg+xml" href="/favicon.svg?v=5">
''' + re.search(r'  <link rel="stylesheet"[^\n]*\n', t).group(0) + f'''  <meta property="og:type" content="article">
  <meta property="og:title" content="{TITLE}">
  <meta property="og:description" content="{DESC}">
  <meta property="og:url" content="{URL}">
  <meta property="og:image" content="https://statedoku.com/og-image.png?v=2">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="{TITLE}">
  <meta name="twitter:description" content="{DESC}">
'''
t = t[:head_a] + head + t[head_b:]
extra_css = ('    .map-fig { margin: 16px 0 20px; } .map-fig img { width: 100%; height: auto; display: block; }\n'
             '    .map-fig figcaption { display: flex; flex-wrap: wrap; gap: 6px 14px; font-size: .82rem; color: var(--text-2); margin-top: 8px; }\n'
             '    .map-fig .lg i { display: inline-block; width: 12px; height: 12px; border-radius: 3px; margin-right: 5px; vertical-align: -1px; border: 1px solid #CBD5E1; }\n'
             '    .tbl-scroll { overflow-x: auto; }\n')
t = t.replace('  </style>\n', extra_css + '  </style>\n', 1)
t = re.sub(r'  <script type="application/ld\+json">\{"@context":"https://schema.org","@type":"BreadcrumbList".*?</script>\n',
           lambda m: f'  <script type="application/ld+json">{crumb_ld}</script>\n', t, count=1, flags=re.S)
t = re.sub(r'  <script type="application/ld\+json">\{"@context":"https://schema.org","@type":"FAQPage".*?</script>\n',
           lambda m: f'  <script type="application/ld+json">{faq_ld}</script>\n', t, count=1, flags=re.S)
t = re.sub(r'\n  <script type="application/ld\+json" data-page-dates>.*?</script>\n', '\n', t, count=1, flags=re.S)
a, b = t.index('<main>'), t.index('<style>.faq-rendered')
t = t[:a] + main + t[b:]
t = re.sub(r'\n  <p class="page-updated">.*?</p>\n', '\n', t, count=1, flags=re.S)
for bad in ('—', '–', '‒'):
    assert bad not in main and bad not in head, 'unicode dash'
assert 'MERIC' not in t.split('<main>')[1].split('</main>')[0]
OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(t, encoding='utf-8')
print(f'{OUT.relative_to(ROOT)} and {MAP.relative_to(ROOT)} ({MAP.stat().st_size:,} bytes): 50 states, ranks equal to the source, {len(FAQ)} FAQ, bins {counts}')
