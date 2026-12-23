#!/usr/bin/env python3
"""The ten news articles of 23 December 2026 (owner: "just post 10 new articles, about news").

English only. Data: scripts/data/news-2026-12.json (build-news-data.py),
news-2026-12-civics.json (senators of the 120th Congress), midterms-2026.json,
and the lists below; the figures the prose quotes are computed or asserted.
    python3 scripts/news/build-news.py
then link-sources.py, commit, build-sitemap-lastmod.py, link-games.py.

To refresh: NOAA's final 2026 data is due on 11 January 2027 (2026-heat-records-by-state);
the governors who take office in January (us-governors-list) and the Tennessee
Senate seat (us-senators-by-state); the July 1 rates of Alaska, Oregon and DC
(minimum-wage-by-state); Lake Powell's April decision (colorado-river-cuts-2027);
any vote on daylight saving time or on statehood; the three-state deal and the
lawsuit on the Colorado River; the special Senate elections of Minnesota (2 November
2027) and Tennessee (7 November 2028).
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from newskit import *
import popdata as pop
AS_OF = 'December 23, 2026'
def page(slug, title, desc, h1, sub, body, faq, rel, crumb, og):
    render('en', f'/learn/{slug}/', title, desc, h1, sub, body, faq, rel, crumb, {'en': f'/learn/{slug}/'}, og=f'/og/{og}.png?v=1')
R_ALL = {'gov': ('/learn/us-governors-list/', 'Governors of the 50 states in 2027'), 'sen': ('/learn/us-senators-by-state/', 'US senators and House seats by state'),
         'wage': ('/learn/minimum-wage-by-state/', 'Minimum wage by state in 2027'), 'dst': ('/learn/permanent-daylight-saving-time/', 'Permanent daylight saving time, state by state'),
         'chi': ('/learn/chiricahua-national-park/', 'Chiricahua, the 64th national park'), 'col': ('/learn/colorado-river-cuts-2027/', 'Colorado River cuts in 2027'),
         'ill': ('/learn/illinois-indiana-border/', 'Could Illinois counties join Indiana?'), 'red': ('/learn/redistricting-by-state-2026/', 'States that redrew their House maps'),
         'heat': ('/learn/2026-heat-records-by-state/', '2026 heat records by state'), '51': ('/learn/51st-state/', 'The 51st state: DC and Puerto Rico'),
         'mid': ('/learn/2026-midterm-elections/', '2026 midterm results by state'), 'house': ('/learn/house-seats-by-state-1910-2020/', 'House seats by state since 1910'),
         'proj': ('/learn/2030-census-house-seats-projection/', 'House seats after the 2030 census'), 'parks': ('/learn/national-parks-by-state/', 'National parks by state'),
         'tz': ('/learn/states-by-time-zone/', 'States by time zone'), 'river': ('/learn/colorado-river-states/', 'The seven Colorado River states'), 'terr': ('/learn/us-territories/', 'US territories'),
         'tax': ('/learn/sales-tax-by-state/', 'Sales tax by state'), 'inc': ('/learn/no-income-tax/', 'States with no income tax'), 'cost': ('/learn/states-by-cost-of-living/', 'States by cost of living'),
         'year': ('/learn/states-by-statehood-year/', 'States by year of statehood'), 'dis': ('/learn/states-most-natural-disasters/', 'States with the most natural disasters'),
         'popu': ('/learn/states-by-population/', 'States by population'), 'desert': ('/learn/states-with-deserts/', 'States with deserts'), 'pres': ('/learn/presidential-election-maps/', 'Presidential election maps')}
def rel(*k): return [R_ALL[x] for x in k]
PARTY = {'D': 'Democrat', 'R': 'Republican', 'I': 'Independent'}

# ============================================================ 1. governors
GOV = {}
for g in MID['governors']: GOV[g['usps']] = [g['winner'], g['winner_party'][0], g['flip']]
KEEP = 'AZ AR CT HI ID IL MD MA NE NH NY OR PA SD VT'.split()
START = {'AK': 'December 7, 2026', 'HI': 'December 7, 2026', 'MI': 'January 1', 'NM': 'January 1', 'NY': 'January 1', 'AZ': 'January 4', 'CA': 'January 4', 'ID': 'January 4', 'MN': 'January 4', 'NV': 'January 4', 'WI': 'January 4', 'WY': 'January 4',
         'FL': 'January 5', 'RI': 'January 5', 'CT': 'January 6', 'ME': 'January 6', 'MA': 'January 7', 'NE': 'January 7', 'VT': 'January 7', 'NH': 'January 7', 'SD': 'January 9', 'GA': 'January 12', 'IL': 'January 11', 'KS': 'January 11', 'OH': 'January 11', 'OK': 'January 11', 'OR': 'January 11',
         'AR': 'January 12', 'CO': 'January 12', 'SC': 'January 13', 'IA': 'January 12', 'TN': 'January 16', 'AL': 'January 18', 'PA': 'January 19', 'TX': 'January 19', 'MD': 'January 20'}
REST = {'DE': ('Matt Meyer', 'D', 2025, 2028), 'IN': ('Mike Braun', 'R', 2025, 2028), 'KY': ('Andy Beshear', 'D', 2019, 2027), 'LA': ('Jeff Landry', 'R', 2024, 2027), 'MS': ('Tate Reeves', 'R', 2020, 2027), 'MO': ('Mike Kehoe', 'R', 2025, 2028),
        'MT': ('Greg Gianforte', 'R', 2021, 2028), 'NJ': ('Mikie Sherrill', 'D', 2026, 2029), 'NC': ('Josh Stein', 'D', 2025, 2028), 'ND': ('Kelly Armstrong', 'R', 2024, 2028), 'UT': ('Spencer Cox', 'R', 2021, 2028), 'VA': ('Abigail Spanberger', 'D', 2026, 2029),
        'WA': ('Bob Ferguson', 'D', 2025, 2028), 'WV': ('Patrick Morrisey', 'R', 2025, 2028)}
NEW = [u for u in AB if u in GOV and u not in KEEP]
assert len(GOV) == 36 and set(GOV) == set(START) and len(REST) == 14 and len(NEW) == 21 and not set(GOV) & set(REST)
gp = {u: GOV[u][1] if u in GOV else REST[u][1] for u in AB}; gd = sum(p == 'D' for p in gp.values()); assert (gd, 50 - gd) == (30, 20)
flips = [u for u in AB if u in GOV and GOV[u][2]]; assert flips == 'AK GA IA NV OH TX'.split()
WOMEN = 'AZ AR GA KS ME MA MI MN NH NJ NM NY OH OR RI TN TX VA'.split(); assert len(WOMEN) == 18
usmap('governors-2027.svg', 'Party of the governor of each state in January 2027', lambda u: D_ if gp[u] == 'D' else R_, lambda u: f'{NAME[u]}: {GOV[u][0] if u in GOV else REST[u][0]} ({gp[u]})')
rows = []
for u in AB:
    if u in GOV:
        w, p, f = GOV[u]; new = u in NEW
        rows.append((link(u), f'<strong>{w}</strong>', PARTY[p], ('New' + (', seat changed party' if f else '')) if new else 'Re-elected' if u != 'SD' else 'Elected (governor since 2025)', START[u] + ('' if '2026' in START[u] else ', 2027'), 2028 if u in ('NH', 'VT') else 2030))
    else:
        w, p, y, n = REST[u]; rows.append((link(u), f'<strong>{w}</strong>', PARTY[p], 'Not on the 2026 ballot', f'In office since {y}', n))
body = f'''    <p><strong>In January 2027, 30 states will have a Democratic governor and 20 a Republican one.</strong> Thirty-six states elected their governor on November 3, 2026, and 21 of them chose a new one. Two terms have already begun, in {names(['AK', 'HI'])} on December 7. The others start between January 1 and January 20, 2027.</p>
    <p>Six governorships changed party, all from Republican to Democratic: {names(flips, True)}. The table gives the governor of each state for the new term, with the date the term begins.</p>
{fig('governors-2027.svg', 'Map of the 50 states by party of the governor in January 2027: 30 Democrats and 20 Republicans', [(D_, 'Democrat (30)'), (R_, 'Republican (20)')])}
    <h2>Governors of the 50 states, January 2027</h2>
{table(('State', 'Governor', 'Party', '2026 election', 'Term begins', 'Next election'), rows)}
    <p>Results: {ext('https://apnews.com/projects/elections-2026/', 'Associated Press')} race calls, as listed on our page of <a href="/learn/2026-midterm-elections/">2026 midterm results</a>. Start dates follow each state's constitution or law. A public ceremony can fall on another day: in Iowa, Rob Sand&#x27;s is planned for January 15.</p>
    <h2>The 21 new governors</h2>
    <ul>
      <li><strong>Open or changed seats won by Democrats (15):</strong> {names([u for u in NEW if GOV[u][1] == 'D'])}.</li>
      <li><strong>Won by Republicans (6):</strong> {names([u for u in NEW if GOV[u][1] == 'R'])}.</li>
    </ul>
    <p>Three sitting governors who ran again did not keep the job. Greg Abbott of Texas lost to Gina Hinojosa and Joe Lombardo of Nevada to Aaron Ford in November. Dan McKee of Rhode Island lost the Democratic primary to Helena Foulkes, who then won the general election.</p>
    <p>Two of the new governors leave the US Senate for the job: Amy Klobuchar in Minnesota and Marsha Blackburn in Tennessee. A third, Tommy Tuberville of Alabama, did not seek another Senate term. What happens to those seats is explained on the page of <a href="/learn/us-senators-by-state/">senators by state</a>.</p>
    <p>Eighteen of the 50 governors will be women: those of {names(WOMEN)}.</p>
    <h2>When do governors take office?</h2>
    <p>Each state sets its own date. Alaska and Hawaii swear in their governors on the first Monday of December. Michigan, New Mexico and New York start on January 1. Maryland is the last of the 2026 class, on January 20.</p>
    <p>Terms last four years everywhere except {names(['NH', 'VT'], True)}, where they last two. Those two states vote again in 2028. The next governor elections are in 2027: Louisiana votes on October 9, Kentucky and Mississippi on November 2.</p>
{cta('Do you know the 50 states?', 'Three clues across, three down, nine states to find. A new grid every day, free.', '/', 'Play today&#x27;s grid')}'''
assert sum(GOV[u][1] == 'D' for u in NEW) == 15
page('us-governors-list', 'US Governors in 2027: List of All 50 States', 'The governor of each of the 50 states in January 2027, with party and start date: 30 Democrats, 20 Republicans and 21 new governors after the 2026 vote.',
     'Governors of the 50 states in 2027', f'Who governs each state after the 2026 elections, and when each term begins. As of {AS_OF}.', body,
     [('How many governors are Democrats and how many are Republicans?', 'In January 2027 there will be 30 Democratic governors and 20 Republican ones. Six states changed party in the November 2026 elections, all from Republican to Democratic: Alaska, Georgia, Iowa, Nevada, Ohio and Texas.'),
      ('Which states have a new governor in 2027?', f'Twenty-one: {names(NEW)}. Alaska\'s new governor took office on December 7, 2026; the others start in January 2027.'),
      ('Who is the governor of Texas in 2027?', 'Gina Hinojosa, a Democrat, who defeated Greg Abbott in November 2026. The term begins on January 19, 2027, and Abbott remains governor until then.'),
      ('Which states elect a governor in 2027?', 'Louisiana, on October 9, and Kentucky and Mississippi, on November 2, 2027.')],
     rel('sen', 'mid', 'red', 'pres', 'house', 'popu'), 'US governors', 'og-news-governors')

# ============================================================ 2. Congress
SEN = {u: CIV['senators'][NAME[u]] for u in AB}
HR = dict(p.split() for p in 'AL 7/5, AK 1/1, AZ 9/4, AR 4/4, CA 52/4, CO 8/1, CT 5/0, DE 1/0, FL 28/20, GA 14/9, HI 2/0, ID 2/2, IL 17/3, IN 9/6, IA 4/1, KS 4/3, KY 6/4, LA 6/5, ME 2/1, MD 8/1, MA 9/0, MI 13/4, MN 8/3, MS 4/3, MO 8/5, MT 2/1, NE 3/2, NV 4/0, NH 2/0, NJ 12/1, NM 3/0, NY 26/6, NC 14/3, ND 1/1, OH 15/7, OK 5/5, OR 6/1, PA 17/6, RI 2/0, SC 7/5, SD 1/1, TN 9/8, TX 38/24, UT 4/3, VT 1/0, VA 11/3, WA 10/2, WV 2/2, WI 8/4, WY 1/1'.split(', '))
HS = {u: tuple(map(int, v.split('/'))) for u, v in HR.items()}
assert sum(t for t, r in HS.values()) == 435 and sum(r for t, r in HS.values()) == 175 and all(HS[u][0] == pop.SEATS20[NAME[u]] for u in AB)
won = {s['usps']: (s['winner'], s['winner_party'][0]) for s in MID['senate']}
for u, (w, p) in won.items(): assert any(x[0].split()[-1] == w.split()[-1] and x[1] == p for x in SEN[u]), (u, w)
cau = lambda u: sum(x[1] != 'R' for x in SEN[u])
nn = {k: sum(cau(u) == k for u in AB) for k in (0, 1, 2)}; assert sum(k * v for k, v in nn.items()) == 56; assert nn == {2: 23, 1: 10, 0: 17}
P_ = '#7C3AED'
usmap('senate-120th-congress.svg', 'Party of the two senators of each state, January 3, 2027', lambda u: {2: D_, 1: P_, 0: R_}[cau(u)], lambda u: f'{NAME[u]}: ' + ', '.join(f'{x[0]} ({x[1]})' for x in SEN[u]))
sn = lambda x: f'<strong>{x[0]}</strong> ({x[1]}), {x[2]}'
rows = [(link(u), sn(SEN[u][0]) + ('*' if u in ('MN', 'TN') and SEN[u][0][0] in ('Amy Klobuchar', 'Marsha Blackburn') else ''), sn(SEN[u][1]), HS[u][0], HS[u][0] - HS[u][1], HS[u][1]) for u in AB]
split = [u for u in AB if cau(u) == 1]
nosr = [u for u in AB if HS[u][1] == 0]; nosd = [u for u in AB if HS[u][1] == HS[u][0]]
body = f'''    <p><strong>The 120th Congress opens on January 3, 2027, with 56 senators in the Democratic caucus and 44 Republicans, and a House of 260 Democrats and 175 Republicans.</strong> Every state has two senators. House seats follow population, from 1 in six states to 52 in California. The table lists both for all 50 states.</p>
    <p>In the Senate, {nn[2]} states have two members of the Democratic caucus, {nn[0]} have two Republicans and {nn[1]} are split. The caucus includes two independents, Angus King of Maine and Bernie Sanders of Vermont.</p>
{fig('senate-120th-congress.svg', 'Map of the 50 states by the party of their two senators in January 2027', [(D_, f'Two in the Democratic caucus ({nn[2]})'), (P_, f'One of each ({nn[1]})'), (R_, f'Two Republicans ({nn[0]})')])}
    <h2>Senators and House seats by state</h2>
    <p>The year after each name is the next regular election for that seat. D is Democrat, R Republican, I independent.</p>
{table(('State', 'Senator', 'Senator', 'House seats', 'D', 'R'), rows, (3, 4, 5))}
    <p>* These two seats change hands in January, see below. Sources: {ext('https://www.senate.gov/senators/index.htm', 'US Senate')}, {ext('https://www.house.gov/representatives', 'US House')} and the certified or called results of the <a href="/learn/2026-midterm-elections/">2026 midterms</a>.</p>
    <h2>Two senators are leaving to be governors</h2>
    <ul>
      <li><strong>{link('MN')}:</strong> Amy Klobuchar becomes governor on January 4, 2027. The governor in office has named Representative Kelly Morrison, a Democrat, to the Senate seat until a special election on November 2, 2027. Morrison's own House seat, the 3rd district, will then be vacant until a special election.</li>
      <li><strong>{link('TN')}:</strong> Marsha Blackburn becomes governor on January 16, 2027. The seat goes first to an appointee, not named yet, then to a special election on November 7, 2028.</li>
    </ul>
    <h2>The ten split states</h2>
    <p>{names(split, True)} each send one Republican and one member of the Democratic caucus to the Senate.</p>
    <h2>House delegations with one party only</h2>
    <p>{len(nosr)} states have no Republican in the House: {names(nosr)}. {len(nosd)} have no Democrat: {names(nosd)}. Several of them have a single seat, so one party holds all of it by definition.</p>
    <h2>Who has no vote in Congress?</h2>
    <p>Washington, DC and the five inhabited <a href="/learn/us-territories/">territories</a> have no senator. Each sends one member to the House who can speak and sit on committees but cannot vote on the final passage of a bill. That is the main argument in the debate over a <a href="/learn/51st-state/">51st state</a>.</p>
{cta('Which state has the most electoral votes?', 'House seats plus two senators: that is how the count works. Try the game.', '/play/electoral-college/', 'Play Electoral College')}'''
assert len([u for u in AB if HS[u][0] == 1]) == 6
page('us-senators-by-state', 'US Senators by State 2027, and House Seats', 'All 100 US senators by state for the 120th Congress, which opens January 3, 2027, with House seats by party and the next election for each seat.',
     'US senators and House seats by state', f'The 120th Congress, January 2027 to January 2029, state by state. As of {AS_OF}.', body,
     [('How many senators does each state have?', 'Two, whatever its population, so 100 in all. They serve six-year terms, and about a third of the seats are up for election every two years.'),
      ('Who controls the Senate and the House in 2027?', 'Democrats control both. In the Senate the Democratic caucus has 56 seats, including two independents, and Republicans 44. In the House Democrats won 260 seats and Republicans 175.'),
      ('Which states have one Democratic and one Republican senator?', f'Ten: {names(split)}.'),
      ('When does the new Congress start?', 'On January 3, 2027. The Twentieth Amendment sets the date at noon on January 3.')],
     rel('gov', 'mid', 'red', 'proj', 'house', '51'), 'Senators by state', 'og-news-congress')

# ============================================================ 3. minimum wage
FED = 7.25
W = {'AZ': (15.15, 15.65), 'CA': (16.90, 17.40), 'CO': (15.16, 15.71), 'CT': (16.94, 17.48), 'ME': (15.10, 15.70), 'MI': (13.73, 15.00), 'MN': (11.41, 11.87), 'MT': (10.85, 11.20), 'NE': (15.00, 15.26), 'NJ': (15.92, 16.48), 'OH': (11.00, 11.40),
     'RI': (16.00, 17.00), 'SD': (11.85, 12.30), 'VT': (14.42, 14.91), 'VA': (12.77, 13.75), 'WA': (17.13, 17.73)}
SAME = {'AK': 14.00, 'AR': 11.00, 'DE': 15.00, 'FL': 15.00, 'HI': 16.00, 'IL': 15.00, 'MD': 15.00, 'MA': 15.00, 'MO': 15.00, 'NV': 12.00, 'NM': 12.00, 'NY': 16.00, 'OR': 15.55, 'WV': 8.75}
FEDS = 'AL GA ID IN IA KS KY LA MS NH NC ND OK PA SC TN TX UT WI WY'.split()
assert len(W) == 16 and len(SAME) == 14 and len(FEDS) == 20 and set(W) | set(SAME) | set(FEDS) == set(AB)
rate = {u: W[u][1] if u in W else SAME.get(u, FED) for u in AB}
up = sorted(W, key=lambda u: -(W[u][1] - W[u][0])); assert up[:3] == ['MI', 'RI', 'VA'] and up[-1] == 'NE'
assert max(rate, key=rate.get) == 'WA'; top = sorted(rate, key=lambda u: -rate[u])[:5]; assert top == ['WA', 'CT', 'CA', 'RI', 'NJ']
ge15 = [u for u in AB if rate[u] >= 15]; assert len(ge15) == 19
cl = lambda v: '#CBD5E1' if v == FED else '#BFDBFE' if v < 12.01 else '#60A5FA' if v < 15 else '#2563EB' if v < 16 else '#1E3A8A'
usmap('minimum-wage-2027.svg', 'Minimum wage by state on January 1, 2027', lambda u: cl(rate[u]), lambda u: f'{NAME[u]}: ${rate[u]:.2f}')
NOTE = {'AK': 'Rises to $15.00 on July 1, 2027', 'NY': '$17.00 in New York City, Long Island and Westchester', 'OR': '$16.80 in the Portland area, $14.55 in nonurban counties; next change July 1', 'HI': 'Rises to $18.00 on January 1, 2028', 'FL': 'Reached $15.00 on September 30, 2026',
        'NJ': '$16.25 for seasonal work and employers with fewer than six workers', 'OH': 'Smaller employers may pay the federal rate', 'MT': 'A lower rate exists for some very small businesses', 'VA': 'Rises to $15.00 on January 1, 2028', 'MO': None}
rows = []
for u in sorted(AB, key=lambda u: (-rate[u], NAME[u])):
    ch = f'+${W[u][1] - W[u][0]:.2f}' if u in W else '0'
    rows.append((link(u), f'${W[u][0] if u in W else rate[u]:.2f}', f'<strong>${rate[u]:.2f}</strong>', ch, NOTE.get(u) or ('Federal rate' if u in FEDS else '')))
yr = lambda u: round((W[u][1] - W[u][0]) * 2080)
body = f'''    <p><strong>Sixteen states raise their minimum wage on January 1, 2027: {names([u for u in AB if u in W])}.</strong> Washington keeps the highest statewide rate, $17.73 an hour. Michigan has the largest increase, $1.27, which takes it to $15.00. The federal minimum stays at $7.25, where it has been since July 2009.</p>
    <p>Twenty states use the federal rate. In the other 30 the state minimum is higher, and in {len(ge15)} it is $15.00 or more on January 1. Washington, DC, which is not a state, is above them all at $18.40.</p>
{fig('minimum-wage-2027.svg', 'Map of the minimum wage in each state on January 1, 2027', [('#CBD5E1', '$7.25'), ('#BFDBFE', '$8.75 to $12.00'), ('#60A5FA', '$12.30 to $14.91'), ('#2563EB', '$15.00 to $15.71'), ('#1E3A8A', '$16.00 and over')])}
    <h2>Minimum wage in all 50 states, January 1, 2027</h2>
{table(('State', '2026', '2027', 'Change', 'Note'), rows, (1, 2, 3))}
    <p>The 2026 rates are those of the {ext('https://www.dol.gov/agencies/whd/minimum-wage/state', 'US Department of Labor')}, revised on November 5, 2026. The 2027 rates are those announced by the states. Many cities and counties set a higher rate of their own, and tipped, young or seasonal workers can fall under a different one.</p>
    <h2>The largest increases</h2>
    <p>For someone working 40 hours a week all year, at the minimum before and after:</p>
    <ul>
''' + '\n'.join(f'      <li><strong>{NAME[u]}:</strong> +${W[u][1] - W[u][0]:.2f} an hour, about ${yr(u):,} a year before tax.</li>' for u in up[:5]) + f'''
    </ul>
    <p>The smallest increase is in {link('NE')}, 26 cents, because a 2026 state law replaced its inflation adjustment with a fixed 1.75% a year.</p>
    <h2>Why these states, and why January?</h2>
    <p>Eleven of the 16 tie their minimum wage to inflation, so it moves every year without a new vote: {names('AZ CA CO ME MN MT NJ OH SD VT WA'.split())}. {NAME['CT']} follows a federal index of wage costs instead. Michigan, Rhode Island and Virginia are partway through steps fixed by law. Nebraska now has its fixed annual rise.</p>
    <h2>Three states that surprise people</h2>
    <ul>
      <li><strong>{link('NY')} does not move on January 1.</strong> Its rate was due to start following inflation in 2027, but a clause in the law paused the first adjustment. The governor has {ext('https://governor.ny.gov/new-york-state-minimum-wage-2027', 'proposed')} an increase for March 2027, which the legislature would have to pass.</li>
      <li><strong>{link('FL')} already moved.</strong> It reached $15.00 on September 30, 2026, the last step of a measure voters approved in 2020.</li>
      <li><strong>{link('GA')} and {link('WY')} have a lower figure on paper.</strong> Their state laws say $5.15, but the federal $7.25 applies to most jobs there.</li>
    </ul>
    <h2>What comes later in 2027</h2>
    <p>{link('AK')} goes from $14.00 to $15.00 on July 1, 2027. {link('OR')} and Washington, DC also change their rates each July 1; those figures are announced in the spring.</p>
{cta('Know your states by their abbreviations?', 'Fifty postal codes, one timer.', '/play/state-abbreviations/', 'Play State Abbreviations')}'''
page('minimum-wage-by-state', 'Minimum Wage by State 2027: All 50 States', 'Sixteen states raise their minimum wage on January 1, 2027. The old and new hourly rate in all 50 states, from $7.25 in 20 states to $17.73 in Washington.',
     'Minimum wage by state in 2027', f'The hourly rate in each of the 50 states on January 1, 2027, next to the 2026 rate. As of {AS_OF}.', body,
     [('What is the federal minimum wage in 2027?', '$7.25 an hour. It has not changed since July 24, 2009, and only Congress can raise it.'),
      ('Which state has the highest minimum wage in 2027?', 'Washington, at $17.73 an hour, followed by Connecticut at $17.48 and California at $17.40. Washington, DC pays more, $18.40, but it is not a state. New York City is at $17.00.'),
      ('Which states still use the $7.25 minimum wage?', f'Twenty: {names(FEDS)}.'),
      ('Is Texas raising its minimum wage in 2027?', 'No. Texas uses the federal rate of $7.25, and no increase is scheduled.')],
     rel('cost', 'tax', 'inc', 'popu', 'gov', 'heat'), 'Minimum wage by state', 'og-news-wage')

# ============================================================ 4. daylight saving time
Y = [dt.date(2027, 1, 1) + dt.timedelta(k) for k in range(365)]
Z = {}
for u in AB:
    c, lat, lon = N['city'][u]; o = std(u); day = [sun(lat, lon, d) for d in Y]
    r = [a + o for a, b in day]; s = [b + o for a, b in day]
    Z[u] = dict(city=c, late=max(r), late_day=Y[r.index(max(r))], early=min(r), eset=min(s), after8=sum(round(x) + 60 > 480 for x in r), before5=sum(round(x) < 300 for x in r), after8now=sum(round(x) > 480 for x in r))
EX = ('AZ', 'HI')
dv = lambda u: Z[u]['late'] + 60
cd = lambda u: '#CBD5E1' if u in EX else '#FDE68A' if round(dv(u)) < 495 else '#F59E0B' if round(dv(u)) < 525 else '#B45309' if round(dv(u)) < 540 else '#0F2147'
assert not any(cd(u) == '#FDE68A' and dv(u) >= 495 for u in AB if u not in EX)
usmap('permanent-dst-sunrise.svg', 'Latest sunrise of the year in the largest city of each state under permanent daylight saving time', cd, lambda u: f'{Z[u]["city"]}, {NAME[u]}: {"no daylight saving time" if u in EX else clock(dv(u))}')
order = sorted((u for u in AB if u not in EX), key=lambda u: -dv(u))
rows = [(link(u), Z[u]['city'], clock(Z[u]['late']), f'<strong>{clock(dv(u))}</strong>', Z[u]['after8'], clock(Z[u]['eset'] + 60), clock(Z[u]['early'])) for u in order]
nine = [u for u in order if round(dv(u)) >= 540]
body = f'''    <p><strong>Permanent daylight saving time is not law, and clocks still change in 2027: forward on March 14, back on November 7.</strong> The House of Representatives passed the Sunshine Protection Act on July 14, 2026, by 308 votes to 117. In the Senate, a request to pass it without a full vote was blocked on December 15. The Senate finished its business for the year on December 20, so the bill is set to die with this Congress on January 3, 2027. It would then have to start again.</p>
    <p>What would it change where you live? Under permanent daylight saving time the sun would rise and set one hour later by the clock from November to March. We computed it for the largest city of each state. In {len(nine)} of the 48 states that change their clocks, the latest winter sunrise would come at 9:00 am or after.</p>
{fig('permanent-dst-sunrise.svg', 'Map of the latest sunrise of the year in the largest city of each state under permanent daylight saving time', [('#FDE68A', 'Before 8:15 am'), ('#F59E0B', '8:15 to 8:44'), ('#B45309', '8:45 to 8:59'), ('#0F2147', '9:00 or later'), ('#CBD5E1', 'No clock change today')], 'Latest sunrise of the year, largest city of each state')}
    <h2>Sunrise in each state under permanent daylight saving time</h2>
    <p>"Days after 8 am" counts the days of the year when the sun would rise after 8:00. The last column shows the opposite choice, standard time all year: the earliest summer sunrise.</p>
{table(('State', 'City', 'Latest winter sunrise now', 'With permanent DST', 'Days after 8 am', 'Earliest sunset with permanent DST', 'Earliest sunrise, permanent standard time'), rows, (4,))}
    <p>Our calculation for 2027 with the equations of the {ext('https://gml.noaa.gov/grad/solcalc/', 'NOAA solar calculator')}, for the center of each city and a flat horizon; allow a minute or two. The latest winter sunrise falls in early January in most cities, not on the shortest day, and in late December in Anchorage. In states cut by a time zone line, other towns can differ by an hour.</p>
    <h2>Who would notice most</h2>
    <p>The far north has the shortest days, but the western edge of each time zone gets the latest sunrises. {Z['MI']['city']} and {Z['IN']['city']} keep the same clock as New York City although the sun reaches them later: on their darkest morning it would rise at {clock(dv('MI'))} and {clock(dv('IN'))}, against {clock(dv('NY'))} in New York City. In return, no city in the table would see the sun set before {clock(min(Z[u]['eset'] for u in order) + 60)} outside Alaska, and in most it would never set before 5:15 pm.</p>
    <h2>Can a state decide alone?</h2>
    <p>Only one way. {ext('https://www.law.cornell.edu/uscode/text/15/260a', 'Federal law')} lets a state stay on standard time all year, as {names(['HI', 'AZ'], True)} do (the Navajo Nation in Arizona does change its clocks). It does not let a state keep daylight saving time all year. Florida passed a law to do so in 2018, and other states followed, but those laws wait for Congress.</p>
    <h2>It was tried in 1974</h2>
    <p>Congress put the country on year-round daylight saving time in January 1974, during the oil crisis. Support fell after dark winter mornings, and that October Congress restored standard time for the winter. In March 2022 the Senate passed a permanent version by unanimous consent, and the House never voted on it.</p>
    <p>A Gallup poll in 2025 found 48% of Americans in favor of standard time all year and 24% in favor of daylight saving time all year.</p>
{cta('Which states are on Mountain Time?', 'Sort the 50 states by time zone.', '/play/time-zones/', 'Play Time Zones')}'''
low = min(Z[u]['eset'] for u in order if u != 'AK') + 60
body = body.replace(f'before {clock(min(Z[u]["eset"] for u in order) + 60)} outside Alaska, and in most it would never set before 5:15 pm', f'before {clock(low)}, Anchorage aside')
page('permanent-daylight-saving-time', 'Permanent Daylight Saving Time: Sunrise by State', 'The House passed permanent daylight saving time in July 2026; the Senate has not. How late the sun would rise in winter in the largest city of each state.',
     'Permanent daylight saving time, state by state', f'Where the bill stands, and what it would do to winter mornings in each state. As of {AS_OF}.', body,
     [('Did the Sunshine Protection Act pass?', 'No. The House passed it on July 14, 2026, by 308 votes to 117. The Senate has not, and a request to pass it by unanimous consent was blocked on December 15, 2026. The clocks still change in 2027.'),
      ('When do the clocks change in 2027?', 'They go forward one hour on Sunday, March 14, and back one hour on Sunday, November 7, at 2:00 am local time.'),
      ('Which states do not change their clocks?', 'Hawaii and Arizona, except the Navajo Nation in Arizona. Puerto Rico, Guam, American Samoa, the US Virgin Islands and the Northern Mariana Islands do not either.'),
      ('Is permanent standard time allowed?', 'Yes. A state can choose standard time all year under the Uniform Time Act without asking Congress. Permanent daylight saving time needs a change in federal law.')],
     rel('tz', 'sen', 'ill', 'heat', 'mid', 'gov'), 'Permanent daylight saving time', 'og-news-dst')

# ============================================================ 5. Chiricahua
body = f'''    <p><strong>Chiricahua, in the southeast corner of Arizona, became the 64th national park of the United States on October 20, 2026.</strong> It is the first new one since New River Gorge in West Virginia, in December 2020. The land did not change hands: it had been a national monument since 1924, already run by the {ext('https://www.nps.gov/chir/index.htm', 'National Park Service')}, and Congress gave it the higher title.</p>
    <p>{link('AZ')} now has four national parks, with Grand Canyon, Petrified Forest and Saguaro. Only California, Alaska and Utah have more; Colorado also has four.</p>
    <figure class="map-fig"><img src="/img/maps/news/arizona-national-parks.svg?v=1" alt="Map of Arizona with its four national parks: Grand Canyon in the north, Petrified Forest in the northeast, Saguaro around Tucson and Chiricahua in the southeast corner" width="800" height="943" loading="lazy"><figcaption><span>Arizona&#x27;s four national parks. Cochise County is shaded. Boundaries: US Census Bureau.</span></figcaption></figure>
    <h2>What is there</h2>
    <p>Chiricahua is a forest of stone. About 27 million years ago the Turkey Creek volcano erupted and buried the area in hot ash, which cooled into a rock called rhyolite tuff. Water and ice then split it along its cracks into thousands of columns and balanced rocks. The park covers about 12,000 acres, nearly 19 square miles, and about 86% of it is protected as wilderness.</p>
    <p>The mountains rise from dry grassland like an island, and scientists call such ranges sky islands. Desert, grassland and forest species meet within a few miles.</p>
    <p>The region is the homeland of the Chiricahua Apache. The park also keeps Faraway Ranch, the home of a family of Swedish immigrants who settled there in the 1880s.</p>
    <h2>Chiricahua in figures</h2>
{table(('', ''), [('Location', 'Near Willcox, Cochise County, Arizona'), ('National monument', 'April 18, 1924, by President Calvin Coolidge'), ('National park', 'October 20, 2026'), ('Size', 'About 12,000 acres (19 square miles)'), ('Visits in 2025', '70,406'), ('Main road', 'Bonita Canyon Drive, 8 miles, to Massai Point'), ('Trails', 'About 17 miles')])}
    <h2>How it became a park</h2>
    <p>Only Congress can create a national park; a president can proclaim a monument. Bills to rename Chiricahua had failed in the two previous Congresses. The last one, introduced by Representative Juan Ciscomani, passed the House in March 2026 and the Senate in September, and President Trump signed it on October 20. The {ext('https://www.nps.gov/chir/faqs.htm', 'park service')} says hiking, camping and the scenic drive continue as before.</p>
    <h2>The newest national parks</h2>
{table(('Park', 'State', 'Became a national park'), [('Chiricahua', link('AZ'), 'October 2026'), ('New River Gorge', link('WV'), 'December 2020'), ('White Sands', link('NM'), 'December 2019'), ('Indiana Dunes', link('IN'), 'February 2019'), ('Gateway Arch', link('MO'), 'February 2018'), ('Pinnacles', link('CA'), 'January 2013')])}
    <p>All six were already units of the National Park System under another name. A new title usually brings attention: it is the word "park" that many visitors look for. See the <a href="/learn/national-parks-by-state/">64 national parks by state</a>.</p>
{cta('Four of the six are west of the Mississippi', 'Find states with national parks, deserts and more in today&#x27;s grid.', '/', 'Play Statedoku')}'''
body = body.replace('Four of the six are west of the Mississippi', 'Which states have a national park?')
page('chiricahua-national-park', 'Chiricahua: The 64th US National Park, in Arizona', 'Chiricahua in Arizona became the 64th US national park on October 20, 2026. Where it is, what makes its rock spires, and the other newest national parks.',
     'Chiricahua, the 64th national park', f'Arizona&#x27;s fourth national park, and the first new one in the country since 2020. As of {AS_OF}.', body,
     [('What is the newest national park?', 'Chiricahua National Park in southeastern Arizona. It was redesignated from a national monument on October 20, 2026.'),
      ('How many national parks are there now?', 'Sixty-four, in 30 states and two territories, American Samoa and the US Virgin Islands.'),
      ('Where is Chiricahua National Park?', 'In Cochise County, in the southeast corner of Arizona, about 36 miles southeast of Willcox and close to New Mexico.'),
      ('How do you pronounce Chiricahua?', 'Roughly "cheer-ih-KAH-wah".')],
     rel('parks', 'desert', 'river', 'col', 'year', 'heat'), 'Chiricahua National Park', 'og-news-chiricahua')

# ============================================================ 6. Colorado River
ALLOT = {'CA': 4.4, 'AZ': 2.8, 'NV': .3}; CUT = {'AZ': 760000, 'CA': 440000, 'NV': 50000}; assert sum(CUT.values()) == 1250000
pct = {u: CUT[u] / (ALLOT[u] * 1e6) * 100 for u in CUT}; assert [round(pct[u]) for u in ('AZ', 'CA', 'NV')] == [27, 10, 17]
md, pw = N['mead'], N['powell']; ks = sorted(k for k in md if k >= '1999-12')
def chart():
    Wd, Hd = 900, 430; o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {Wd} {Hd}" width="{Wd}" height="{Hd}" role="img" font-family="Inter,Arial,sans-serif"><title>Water level of Lake Mead and Lake Powell at the end of each month, December 1999 to November 2026, as feet above the lowest level on record</title><rect width="{Wd}" height="{Hd}" fill="#fff"/>']
    x = lambda k: 60 + ((int(k[:4]) - 2000) * 12 + int(k[5:])) / 324 * 800; y = lambda v: 380 - v / 200 * 340
    for v in range(0, 201, 50): o.append(f'<path d="M60,{y(v):.0f}H870" stroke="{"#94A3B8" if v == 0 else "#E2E8F0"}"/><text x="52" y="{y(v) + 5:.0f}" font-size="15" fill="#475569" text-anchor="end">{v}</text>')
    for yy in range(2000, 2027, 5): o.append(f'<text x="{x(f"{yy}-01"):.0f}" y="406" font-size="15" fill="#475569" text-anchor="middle">{yy}</text>')
    for dct, low, c, t, ty in ((pw, N['powell_low'][0], '#B45309', 'Lake Powell', 60), (md, N['mead_low'][0], '#2563EB', 'Lake Mead', 0)):
        pts = [(x(k), y(dct[k] - low)) for k in sorted(dct) if '1999-12' <= k <= '2026-11']
        o.append(f'<path d="M' + 'L'.join(f'{a:.1f},{b:.1f}' for a, b in pts) + f'" fill="none" stroke="{c}" stroke-width="3" stroke-linejoin="round"/>')
    o.append('<text x="430" y="128" font-size="18" font-weight="800" fill="#B45309">Lake Powell</text><text x="150" y="70" font-size="18" font-weight="800" fill="#2563EB">Lake Mead</text>')
    (MAPS / 'mead-powell-levels.svg').write_text(''.join(o) + '</svg>\n', encoding='utf-8')
chart()
m = lambda k: f'{md[k]:,.0f}'; assert N['mead_low'][1] == '2026-09' and N['powell_low'][1] == '2026-09-15'
body = f'''    <p><strong>From January 1, 2027, Arizona, California and Nevada take 1.25 million acre-feet a year less from the Colorado River, for two years.</strong> Under the split the three states proposed, Arizona gives up the most, 760,000 acre-feet, then California 440,000 and Nevada 50,000. The Interior Department {ext('https://www.doi.gov/pressreleases/interior-department-finalizes-plans-2027-2028-colorado-river-operations', 'signed the rules')} on August 21, 2026, as Lake Mead and Lake Powell were falling to record lows.</p>
    <p>An acre-foot is the water that covers one acre a foot deep, about 326,000 gallons. The river supplies some 40 million people in <a href="/learn/colorado-river-states/">seven states</a>, 30 tribal nations and Mexico.</p>
    <h2>The cuts, state by state</h2>
{table(('State', 'Yearly right to the river', 'Cut in 2027 and in 2028', 'Share of its right'), [(link(u), f'{ALLOT[u]:.1f} million acre-feet', f'<strong>{CUT[u]:,}</strong> acre-feet', f'{pct[u]:.0f}%') for u in ('AZ', 'CA', 'NV')] + [(names(['CO', 'NM', 'UT', 'WY'], True), 'A share of the Upper Basin supply', 'No required cut', '')], (3,))}
    <p>The total is fixed. The split is the three states&#x27; own proposal and applies only once they sign it; Arizona&#x27;s legislature still has to approve. Without it, the Interior Secretary divides the cut. The three also plan to conserve at least 700,000 acre-feet more over the two years. {ext('https://www.usbr.gov/newsroom/news-release/5410', 'Mexico')}, whose share is set by a 1944 treaty, signed its own agreement on September 2, 2026, and takes 250,000 acre-feet a year less.</p>
    <h2>Two lakes near their lowest</h2>
    <figure class="map-fig"><img src="/img/maps/news/mead-powell-levels.svg?v=1" alt="Line chart of the level of Lake Mead and Lake Powell from the end of 1999 to November 2026, in feet above the lowest level on record: both fell by about 150 to 180 feet" width="900" height="430" loading="lazy"><figcaption><span>End of each month, in feet above the 2026 record low. Bureau of Reclamation data, our chart.</span></figcaption></figure>
    <ul>
      <li><strong>Lake Mead</strong>, behind Hoover Dam in Nevada and Arizona, stood at {N['mead_low'][0]:,.1f} feet above sea level at the end of September 2026. The previous low was {N['mead_low_before'][0]:,.1f} feet, in July 2022. It was back to {md['2026-11']:,.1f} feet at the end of November, and federal forecasts from December see a new low in mid-2027.</li>
      <li><strong>Lake Powell</strong>, behind Glen Canyon Dam in Arizona and mostly in Utah, fell to {N['powell_low'][0]:,.1f} feet on September 15, 2026, below the {N['powell_low_before'][0]:,.1f} feet of April 2023. A very wet fall lifted it to {N['powell_now'][1]:,.1f} feet by December 21.</li>
    </ul>
    <p>The winter of 2025 to 2026 left the smallest snowpack on record in the basin, and most of the river is melted snow. November 2026 went the other way: the flow into Lake Powell was more than three times its average for the month. One wet autumn does not refill lakes that have been dropping for a quarter of a century.</p>
    <h2>What else the rules say</h2>
    <ul>
      <li><strong>Protect the dam.</strong> Lake Powell is to stay above 3,510 feet. Below 3,490 feet Glen Canyon Dam can no longer make electricity.</li>
      <li><strong>Release less.</strong> Between 6.0 and 7.0 million acre-feet will leave Lake Powell from October 2026 to September 2027. The final figure is set in April.</li>
      <li><strong>Watch Lake Mead.</strong> The government will consult the states on further steps if the lake heads below 1,010 feet.</li>
      <li><strong>Keep talking.</strong> The rules cover only 2027 and 2028, inside a ten-year framework, because the seven states have not agreed on a long-term deal. Nevada sued over the rules in August, and Arizona has moved to join. The old rules dated from 2007 and expire at the end of 2026.</li>
    </ul>
    <h2>Why Arizona pays the most</h2>
    <p>Arizona&#x27;s big canal, the Central Arizona Project, brings river water to Phoenix and Tucson. When Congress approved it in 1968, Arizona accepted that the canal would be cut before California in a shortage. That order of priority still shapes every negotiation.</p>
{cta('Which states does the Colorado River cross?', 'Rivers, peaks and the states they belong to.', '/play/rivers-mountains/', 'Play Rivers and Mountains')}'''
page('colorado-river-cuts-2027', 'Colorado River Cuts 2027: Arizona, California, Nevada', 'From January 2027, Arizona, California and Nevada lose 1.25 million acre-feet a year of Colorado River water. The cuts by state and the record-low lakes.',
     'Colorado River cuts in 2027, by state', f'Who loses how much water, for how long, and why Lake Mead and Lake Powell decide it. As of {AS_OF}.', body,
     [('Which state loses the most Colorado River water in 2027?', 'Arizona, with a cut of 760,000 acre-feet a year under the split the states proposed, about 27% of its right to the river. California gives up 440,000 acre-feet and Nevada 50,000.'),
      ('What is the lowest level Lake Mead has reached?', f'About {N["mead_low"][0]:,.1f} feet above sea level at the end of September 2026, the lowest month-end since the lake was filled in the 1930s. It was below the previous low of July 2022.'),
      ('Do Colorado, Utah, Wyoming and New Mexico have to cut?', 'Not under the 2027 and 2028 rules. These four Upper Basin states have no required reduction.'),
      ('How long do the new rules last?', 'Two years, 2027 and 2028. They sit inside a ten-year framework that lets the government write the next set, or adopt a deal between the seven states if they reach one.')],
     rel('river', 'desert', 'heat', 'chi', 'popu', 'dis'), 'Colorado River cuts', 'og-news-colorado')

# ============================================================ 7. Illinois and Indiana
IL = N['il']; tot = sum(v[1] for v in IL.values()); assert 1.05e6 < tot < 1.07e6
grp = lambda *y: [c for c in sorted(IL) if IL[c][0] in y]
gp_ = lambda cs: f'{sum(IL[c][1] for c in cs):,}'
new_in = N['in_total'] + tot; new_il = N['il_total'] - tot
PP = {n: v['pop'][2025] for n, v in pop.P.items()}
lst = lambda cs: ', '.join(cs[:-1]) + ' and ' + cs[-1]
border = [c for c in ('Iroquois', 'Edgar', 'Clark', 'Crawford', 'Lawrence', 'Wabash', 'White', 'Gallatin')]
body = f'''    <p><strong>Not without the consent of Illinois and of Congress, and Illinois is against it.</strong> Indiana created a commission in 2025 to study taking in Illinois counties that want to leave. It met in Terre Haute on December 14, 2026, without a quorum: Illinois has never filled its five seats, and one Indiana member was away. Nothing the commission says can move the border by itself.</p>
    <p>The idea has real votes behind it all the same. Since 2020, voters in 45 of the 102 counties of {link('IL')} have approved a question about separating from Cook County, home of Chicago. Twelve of them did so in November 2026, along with several townships of Adams County.</p>
    <figure class="map-fig"><img src="/img/maps/news/illinois-counties-separation.svg?v=1" alt="County map of Illinois and Indiana: 33 Illinois counties that approved a separation question from 2020 to 2024, most of them in the south and southeast, and 12 more in November 2026" width="900" height="961" loading="lazy"><figcaption><span class="lg"><i style="background:#B45309"></i>Voted yes, 2020 to 2024 (33)</span><span class="lg"><i style="background:#F59E0B"></i>Voted yes, November 2026 (12)</span><span class="lg"><i style="background:#FDE68A"></i>Some townships only (Adams)</span><span>Boundaries: US Census Bureau.</span></figcaption></figure>
    <h2>What did the counties vote for?</h2>
    <p>Not for Indiana. The usual question asked whether the county board should correspond with other counties outside Cook "about the possibility of separating from Cook County to form a new state". Ford County, in 2026, used its own wording and asked state lawmakers to pursue the split. All these votes were advisory, and they changed nothing in law. Indiana&#x27;s offer came later, from House Speaker Todd Huston, in January 2025.</p>
    <h2>The 45 counties</h2>
{table(('Vote', 'Counties', 'Population, 2025'), [(y, lst(grp(*k)), gp_(grp(*k))) for y, k in (('2020', (2020,)), ('2021 and 2022', (2021, 2022)), ('2024', (2024,)), ('November 2026', (2026,)))], (2,))}
    <p>Together they hold about {tot / 1e6:.2f} million people, {tot / N['il_total'] * 100:.0f}% of the state, spread over 44% of its counties. A quarter of them live in Madison County, near St. Louis. Population: Census Bureau estimates for July 2025.</p>
    <h2>What the map would look like</h2>
    <p>If all 45 moved, Indiana would go, on 2025 figures, from {N['in_total'] / 1e6:.2f} to {new_in / 1e6:.2f} million people and Illinois from {N['il_total'] / 1e6:.2f} to {new_il / 1e6:.2f} million. Only {len(border)} of the 45 touch Indiana: {lst(border)}. Several in the west would have no land link to it at all.</p>
    <p>At the December meeting, Phil Powell of Indiana University put the gain for Indiana at about a million people and $66 billion of economic output. He also said incomes in many of these counties are below Indiana&#x27;s average, and that the chances of Illinois agreeing "seem very unlikely", according to {ext('https://www.wbaa.org/statewide/2026-12-14/heres-what-indiana-absorbing-illinois-counties-could-look-like', 'WFYI')}. Governor JB Pritzker has called the plan a stunt.</p>
    <h2>What the Constitution says</h2>
    <p>{ext('https://www.law.cornell.edu/constitution/articleiv', 'Article IV, Section 3')} bars a new state inside another state, or made from parts of states, without the consent of the legislatures concerned and of Congress. A shift of a border between two existing states works the same way in practice: both legislatures agree, and Congress approves the compact.</p>
    <h2>Has it ever happened?</h2>
    <ul>
      <li><strong>{link('ME')}, 1820.</strong> The District of Maine left Massachusetts with the consent of Massachusetts and of Congress.</li>
      <li><strong>{link('WV')}, 1863.</strong> The last state cut from another. Virginia had seceded, and a loyal government of Virginia gave the consent.</li>
      <li><strong>Small corrections.</strong> States do adjust lines by agreement, as North and South Carolina did in 2017 after surveyors found the old one, moving 19 homes from one state to the other.</li>
    </ul>
    <h2>The other one: Greater Idaho</h2>
    <p>In eastern {link('OR')}, 13 counties approved measures from 2020 to 2024 about joining {link('ID')}. The Idaho House backed talks in 2023, and Oregon&#x27;s legislature has not taken it up. In May 2026, voters in Wallowa County chose, 61% to 39%, to end the meetings a 2023 vote had required.</p>
{cta('Which states border Illinois?', 'Pick a state, find every neighbor.', '/play/border-states/', 'Play Border States')}'''
assert round(IL['Madison'][1] / tot * 100) in (24, 25, 26) and round(45 / 102 * 100) == 44 and len(IL) == 45
page('illinois-indiana-border', 'Could Illinois Counties Join Indiana? The 2026 Map', 'Voters in 45 Illinois counties have backed talks on leaving Cook County, and Indiana has a commission on moving the border. The map, the law, the odds.',
     'Could Illinois counties join Indiana?', f'What 45 counties voted for, what Indiana&#x27;s commission can do, and what the Constitution requires. As of {AS_OF}.', body,
     [('Which Illinois counties want to leave Illinois?', f'Voters in 45 of the 102 counties have approved an advisory question about separating from Cook County since 2020. The twelve most recent, in November 2026, are {lst(grp(2026))}.'),
      ('Can a county leave its state?', 'Not on its own. The legislatures of the states concerned and Congress would all have to agree.'),
      ('Is Indiana annexing Illinois counties?', 'No. A 2025 Indiana law created a commission to study the question. It has no power to move the border, and Illinois has not appointed its members.'),
      ('When was the last time a state was split?', 'In 1863, when West Virginia was separated from Virginia during the Civil War.')],
     rel('51', 'year', 'popu', 'gov', 'dst', 'red'), 'Illinois and Indiana border', 'og-news-illinois')

# ============================================================ 8. redistricting
# state: date, expected gain, how, (R, D) in 2024
RD = {'TX': ('August 29, 2025', 'R +5', 'Legislature, signed by the governor', (25, 13)), 'NC': ('October 22, 2025', 'R +1', 'Legislature', (10, 4)), 'OH': ('October 31, 2025', 'R +2', 'Commission; the state constitution required a new map', (10, 5)),
      'CA': ('November 4, 2025', 'D +5', 'Voters, Proposition 50 (64% yes)', (9, 43)), 'UT': ('November 10, 2025', 'D +1', 'State court', (4, 0)), 'FL': ('May 4, 2026', 'R +4', 'Legislature, signed by the governor', (20, 8)),
      'TN': ('May 7, 2026', 'R +1', 'Legislature, signed by the governor', (8, 1)), 'LA': ('May 29, 2026', 'R +1', 'Legislature, after a Supreme Court ruling', (4, 2)), 'AL': ('June 2, 2026', 'R +1', 'Legislature&#x27;s map, allowed by the courts', (5, 2))}
act = {}
for u, (_, _, _, (r, d)) in RD.items():
    assert r + d == HS[u][0]; act[u] = (HS[u][0] - HS[u][1]) - d
assert act == {'TX': 1, 'NC': 7, 'OH': 3, 'CA': 5, 'UT': 1, 'FL': 0, 'TN': 0, 'LA': -1, 'AL': 0} and sum(act.values()) == 16
exp = sum((1 if v[1][0] == 'R' else -1) * int(v[1][3:]) for v in RD.values()); assert exp == 9
TRY = ('MO', 'VA', 'IN', 'MD', 'KS', 'SC', 'NY')
usmap('redistricting-2025-2026.svg', 'States that used a new House map in 2026', lambda u: (R_ if RD[u][1][0] == 'R' else D_) if u in RD else '#A78BFA' if u in TRY else G_, lambda u: f'{NAME[u]}: new map' if u in RD else f'{NAME[u]}: new map blocked or rejected' if u in TRY else NAME[u])
g_ = lambda n: 'No change' if n == 0 else f'D +{n}' if n > 0 else f'R +{-n}'
rows = [(link(u), v[0], v[2], v[1], f'{v[3][1]}&nbsp;D, {v[3][0]}&nbsp;R', f'{HS[u][0] - HS[u][1]}&nbsp;D, {HS[u][1]}&nbsp;R', f'<strong>{g_(act[u])}</strong>') for u, v in RD.items()]
body = f'''    <p><strong>Nine states elected their House members on a different map in November 2026 than in 2024, halfway between two censuses: {names(sorted(RD, key=NAME.get))}.</strong> States normally redraw their House districts once every ten years. On paper the nine new maps were worth nine more seats to Republicans. In the vote, Democrats gained 16 seats in those nine states, in a year when they gained seats almost everywhere.</p>
{fig('redistricting-2025-2026.svg', 'Map of the states that redrew their US House districts between the 2024 and 2026 elections', [(R_, 'New map expected to help Republicans (7)'), (D_, 'New map expected to help Democrats (2)'), ('#A78BFA', 'Attempt that failed (7)'), (G_, 'Same map as in 2024')])}
    <h2>The nine new maps and what they gave</h2>
{table(('State', 'Date', 'Who decided', 'Expected', 'House seats 2024', 'House seats 2026', 'Change'), rows)}
    <p>"Expected" is the change forecast from past votes when each map was adopted. "Change" compares the winners of November 2024 with those of November 2026, from our <a href="/learn/2026-midterm-elections/">midterm results</a>.</p>
    <h2>Did the new maps fail?</h2>
    <p>They did not deliver what was forecast, but that is not the same as having no effect. The whole country moved toward Democrats, who went from 215 seats in 2024 to 260, so many districts drawn to be safely Republican no longer were. A New York Times analysis published on November 13 estimated that Republicans still won a few more seats than they would have under the old maps. Florida shows it: Republicans kept all 20 of their seats there.</p>
    <h2>How it started</h2>
    <p>In July 2025, at President Trump&#x27;s urging, {link('TX')} called a special session to redraw its map. {link('CA')} answered with a ballot measure, Proposition 50. {link('NC')} followed Texas. {link('OH')} had to redraw because its last map had passed without votes from both parties, and in {link('UT')} a judge replaced a map that broke the state&#x27;s own anti-gerrymandering law.</p>
    <p>A second wave came in the spring. On April 29, 2026, in <em>Louisiana v. Callais</em>, the Supreme Court narrowed the use of the Voting Rights Act to require districts where minority voters are a majority. {names(['FL', 'TN', 'LA'])} adopted new maps within weeks, and the Court let {NAME['AL']} go back to a map its legislature had drawn in 2023 and lower courts had blocked.</p>
    <h2>Where it was tried and failed</h2>
    <ul>
      <li><strong>{link('MO')}.</strong> A new map became law in September 2025. Opponents collected signatures for a referendum, the courts kept the old map for November, and more than 60% of voters then rejected the new one.</li>
      <li><strong>{link('VA')}.</strong> Voters approved a measure for a new map in April 2026, and the state supreme court struck it down on May 8.</li>
      <li><strong>{link('IN')}.</strong> The state Senate voted a new map down in December 2025, with 21 Republicans against.</li>
      <li><strong>{link('NY')}.</strong> A state judge ordered the 11th district redrawn in January 2026, and the US Supreme Court stopped it on March 2.</li>
      <li><strong>{names(['MD', 'SC'], True)}.</strong> The state House passed a new map and the state Senate did not. Maryland voters then approved a constitutional amendment on November 3 that clears the way for a new map by 2028.</li>
      <li><strong>{link('KS')}.</strong> Republican leaders did not find the votes to take up a new map.</li>
    </ul>
    <h2>What happens next</h2>
    <p>The nine maps stay in use unless a court or a legislature changes them, and nothing in federal law stops a state from redrawing again before 2028. The next round for everyone follows the 2030 census, which will also move seats between states: see our <a href="/learn/2030-census-house-seats-projection/">projection</a>.</p>
{cta('How many electoral votes does each state have?', 'Two senators plus its House seats. Test yourself.', '/play/electoral-college/', 'Play Electoral College')}'''
page('redistricting-by-state-2026', 'Redistricting 2026: Which States Redrew Their Maps', 'Nine states voted on new House maps in 2026, from Texas to California. Who redrew them, what each was expected to give, and the seats actually won.',
     'Which states redrew their House maps?', f'The nine states that changed congressional maps since 2024, and the result of the vote. As of {AS_OF}.', body,
     [('Which states redrew their congressional maps for 2026?', 'Nine: Texas, North Carolina, Ohio, California and Utah in 2025, then Florida, Tennessee, Louisiana and Alabama in 2026.'),
      ('Is it legal to redraw House districts between censuses?', 'Under federal law, yes. The Supreme Court said in 2006, in a Texas case, that the Constitution and Congress state no explicit prohibition. Some state constitutions do limit it.'),
      ('Did redistricting help Republicans in 2026?', 'Less than forecast. Seven maps were drawn or expected to help them, yet Democrats gained 16 seats across the nine states. One analysis found Republicans still won a few seats more than they would have under the old maps.'),
      ('When is the next regular redistricting?', 'After the 2030 census, in time for the 2032 elections.')],
     rel('mid', 'sen', 'proj', 'house', 'ill', 'gov'), 'Redistricting 2026', 'og-news-redistricting')

# ============================================================ 9. heat
CL, US = N['climate'], N['conus']; rec = [u for u in AB if u in CL and CL[u]['rank'] == 1]; assert len(rec) == 21 and len(CL) == 48
top5 = [u for u in CL if CL[u]['rank'] <= 5]; assert all(v['rank'] <= 17 for v in CL.values())
second = [u for u in AB if u in CL and CL[u]['rank'] == 2]
ch = lambda r: '#7F1D1D' if r == 1 else '#DC2626' if r <= 3 else '#F97316' if r <= 10 else '#FCD34D'
usmap('heat-rank-2026.svg', 'Rank of January to November 2026 among 132 years, by state', lambda u: ch(CL[u]['rank']) if u in CL else G_, lambda u: f'{NAME[u]}: rank {CL[u]["rank"]} of 132, {CL[u]["avg"]:.1f}°F' if u in CL else f'{NAME[u]}: not in this ranking')
def mar(u):
    x = CL[u]['margin']; return 'level' if abs(x) < .05 else f'+{x:.1f}°F'
rows = [(CL[u]['rank'], link(u), f'{CL[u]["avg"]:.1f}°F', f'+{CL[u]["anom"]:.1f}°F', CL[u]['best']) for u in sorted(CL, key=lambda u: (CL[u]['rank'], -CL[u]['anom'], NAME[u]))]
rk = sorted(rec, key=lambda u: -CL[u]['warm_enough'] / CL[u]['decs'])
rows2 = [(link(u), f'{CL[u]["best"]}', mar(u), f'{CL[u]["need"]:.0f}°F', f'{CL[u]["dec_mean"]:.0f}°F', f'{CL[u]["warm_enough"]} of {CL[u]["decs"]}') for u in rk]
safe = [u for u in rec if CL[u]['warm_enough'] >= 120]; tight = [u for u in rec if CL[u]['warm_enough'] < 66]
big = sorted(CL, key=lambda u: -CL[u]['anom'])[:3]; assert set(big) == {'CO', 'UT', 'WY'}
body = f'''    <p><strong>From January to November, 2026 is the warmest year on record for the 48 contiguous states, and the warmest or level with the warmest in 21 of them taken one by one.</strong> The average so far is {US['avg']:.1f}°F, about 1°F above the same months of 2024, the previous record. {ext('https://www.ncei.noaa.gov/news/national-climate-202611', 'NOAA')} has records going back to 1895, which makes 132 years.</p>
    <p>The 21 are {names(rec, True)}. December is still to come, and the final figures are due in January 2027.</p>
{fig('heat-rank-2026.svg', 'Map of the 48 contiguous states by the rank of January to November 2026 in 132 years of records: 21 states at number one, most of them in the West, the Plains and the lower Mississippi valley', [('#7F1D1D', 'Warmest, or level with it (21)'), ('#DC2626', '2nd or 3rd'), ('#F97316', '4th to 10th'), ('#FCD34D', '11th to 17th'), (G_, 'Ranked apart')], 'January to November 2026 among 132 years')}
    <h2>Every state&#x27;s rank</h2>
    <p>Rank 1 is the warmest January to November since 1895; South Dakota is level with 2012 and North Carolina with 2017, 2019 and 2024. "Above normal" compares with the average of the 20th century.</p>
{table(('Rank', 'State', 'Average, Jan to Nov', 'Above normal', 'Warmest before 2026'), rows, (0, 2, 3))}
    <p>Source: {ext('https://www.ncei.noaa.gov/access/monitoring/climate-at-a-glance/statewide/mapping/110/tavg/202611/11/rank', 'NOAA, Climate at a Glance')}, read on December 23, 2026. Alaska and Hawaii have shorter records and are ranked apart by NOAA.</p>
    <h2>Will the records hold? What December has to do</h2>
    <p>We used NOAA&#x27;s monthly file to work out the December average each state needs for 2026 to finish as its warmest full year. For the 48 states together the answer is {US['need']:.1f}°F or more. Only {US['colder']} Decembers since 1895 have been colder than that, the last in 1983, and the first three weeks of this one were mild in much of the country.</p>
{table(('State', 'Previous record, Jan to Nov', 'Lead so far', 'December needed', 'Normal December', 'Past Decembers warm enough'), rows2, (2, 3, 4, 5))}
    <p>In {len(safe)} of the 21 states almost any December would do. The close calls are {names(tight)}, where 2026 is nearly level with an earlier year and an ordinary December would not be enough.</p>
    <h2>What made 2026 so warm</h2>
    <p>The heat was steady rather than one long wave. NOAA ranks the winter and the spring as the second warmest on record for the 48 states, and the summer and the fall as the warmest. {names(sorted(big, key=NAME.get))} are the furthest above normal, by almost 6°F. No state ranked below 17th.</p>
    <p>The Northeast stands out for being merely warm: {names([u for u in AB if u in CL and CL[u]['rank'] >= 14])} all rank between 14th and 17th.</p>
    <p>Fall brought rain with the heat in the Southwest. {names(['AZ', 'CO', 'NM', 'UT'])} each had their wettest September to November on record, in the same season that <a href="/learn/colorado-river-cuts-2027/">Lake Mead and Lake Powell</a> hit their lowest levels.</p>
{cta('Which state is hotter?', 'Nine cells, nine states, two clues each. A new grid every day.', '/', 'Play Statedoku')}'''
import collections
page('2026-heat-records-by-state', '2026 Heat Records by State: 21 States at No. 1', 'January to November 2026 is the warmest on record in 21 states and in the lower 48 as a whole. Every state\'s rank, and what December must do.',
     '2026 heat records by state', f'How the first eleven months of 2026 rank in each state since 1895, from NOAA data. As of {AS_OF}.', body,
     [('Is 2026 the hottest year on record in the United States?', f'So far, yes, for the 48 contiguous states: January to November 2026 averaged {US["avg"]:.1f}°F, about 1°F more than the same months of 2024. The full-year figure comes out in January 2027.'),
      ('Which states had their hottest year in 2026?', f'From January to November, 21 states: {names(rec)}. South Dakota and North Carolina are level with an earlier year.'),
      ('Which state is the most above normal?', f'Colorado and Utah, both {CL["CO"]["anom"]:.1f}°F above their 20th-century average, just ahead of Wyoming.'),
      ('Why are Alaska and Hawaii not in the ranking?', 'Their records start later, in 1925 and 1991, so NOAA ranks them separately from the 48 contiguous states.')],
     rel('dis', 'col', 'desert', 'chi', 'dst', 'popu'), '2026 heat records', 'og-news-heat')
print('needed', US, 'tight', tight, 'safe', len(safe), 'second', second)

# ============================================================ 10. the 51st state
DC, PR = 690772, 3175130
all_ = {n: v['pop'][2026] for n, v in pop.P.items()}
dc_above = [n for n in all_ if all_[n] < DC]; assert set(dc_above) == {'Wyoming', 'Vermont'}
pr_rank = 1 + sum(v > PR for v in all_.values()); pr_below = 50 - pr_rank + 1
seats, _ = pop.apportion({**all_, 'Puerto Rico': PR})[:2] if isinstance(pop.apportion(all_), tuple) else (pop.apportion({**all_, 'Puerto Rico': PR}), None)
prs = seats['Puerto Rico']
body = f'''    <p><strong>There is no 51st state, and none is about to be admitted, but the two serious candidates are Washington, DC and Puerto Rico.</strong> Congress alone admits states, by an ordinary law. With Democrats in control of both chambers from January 3, 2027, supporters of statehood expect new votes. Two obstacles remain: 60 votes are generally needed to end debate in the Senate, where Democrats and their allies have 56, and the president can veto.</p>
    <h2>The two candidates compared</h2>
{table(('', 'Washington, DC', 'Puerto Rico'), [
    ('Status today', 'Federal district', 'Territory (commonwealth), since 1898'),
    ('Population, July 2026', f'{DC:,}', f'{PR:,}'),
    ('Compared with the states', 'More people than Vermont and Wyoming', f'More people than {pr_below} states'),
    ('Voice in Congress', 'One delegate, no final vote', 'One resident commissioner, no final vote'),
    ('Vote for president', 'Yes, 3 electoral votes since the 23rd Amendment (1961)', 'No, only in primaries'),
    ('Latest local vote on statehood', '2016: 86% in favor', '2024: 58.6% for statehood, against two forms of independence'),
    ('Latest action in Congress', 'House passed statehood in 2020 and 2021; no Senate vote', 'House passed a bill for a binding vote in 2022; no Senate vote'),
    ('Seats it would get', '2 senators, 1 representative', f'2 senators, about {prs} representatives')])}
    <p>Population: Census Bureau estimates released in December 2026. The House seats are our calculation with the official apportionment formula and 435 seats.</p>
    <h2>Washington, DC: where it stands</h2>
    <p>The bill is called the Washington, DC Admission Act. It would make a state of the areas where people live, named Washington, Douglass Commonwealth after Frederick Douglass, and keep a small federal district around the Capitol, the White House and the National Mall. The current version was introduced in January 2025 by Eleanor Holmes Norton, the District&#x27;s delegate since 1991. She retires in January, and Robert White, elected in November 2026, takes the seat with statehood as a stated priority.</p>
    <p>Opponents, mostly Republicans, argue that the founders wanted the capital outside any state, that the change needs a constitutional amendment, or that the residential areas should return to Maryland, as the Virginia side returned to Virginia in 1847.</p>
    <h2>Puerto Rico: where it stands</h2>
    <p>Puerto Ricans have been US citizens since 1917. The island has voted seven times on its status, and statehood came first in the last four votes. In 2024 it had 58.6%, ahead of free association and independence, but the ballot did not offer the current status, and none of the votes bound Congress.</p>
    <p>On October 16, 2026, Governor Jenniffer González signed a resolution of the island&#x27;s legislature that formally asks the president and Congress for statehood. It does not bind Congress. Two bills on the island&#x27;s status were also filed in Washington in 2026. In June, Resident Commissioner Pablo José Hernández introduced H.R. 9246. In December, Representatives Nydia Velázquez and Alexandria Ocasio-Cortez {ext('https://velazquez.house.gov/media-center/press-releases/velazquez-ocasio-cortez-reintroduce-puerto-rico-self-determination-act', 'reintroduced')} the Puerto Rico Self-Determination Act, which would let an elected convention draw up the choices, statehood, independence or free association, and put them to a referendum. Both lapse with this Congress and would have to be filed again.</p>
    <h2>How does a territory become a state?</h2>
    <ol>
      <li>Residents ask for it, usually by a vote.</li>
      <li>Congress passes an act, often one that asks for a state constitution first.</li>
      <li>The president signs, and proclaims the admission.</li>
    </ol>
    <p>{ext('https://www.law.cornell.edu/constitution/articleiv', 'Article IV')} of the Constitution says that "New States may be admitted by the Congress into this Union", and that none may be made from the territory of another state without that state&#x27;s consent. Thirty-seven states have joined the first 13 that way. The last were {link('AK')} on January 3, 1959, and {link('HI')} on August 21, 1959. The 67 years since then are the longest wait between two states in the country&#x27;s history.</p>
    <h2>What would change on the flag?</h2>
    <p>A star is added on the July 4 after a state is admitted. The 50-star flag has flown since July 4, 1960. Nothing in the law fixes how 51 stars would be arranged.</p>
    <p>Other names come up in the news, such as Canada or Greenland. Neither has asked to join, and their governments have said no. Guam, the US Virgin Islands, American Samoa and the Northern Mariana Islands are <a href="/learn/us-territories/">territories</a> too, but no statehood bill for them is moving. For counties that want to leave a state, see <a href="/learn/illinois-indiana-border/">Illinois and Indiana</a>.</p>
{cta('Which state joined last? And before that?', 'Put the states in the order they joined the Union.', '/play/state-admission-order/', 'Play State Admission Order')}'''
print('PR rank', pr_rank, pr_below, 'seats', prs)
page('51st-state', 'The 51st State: DC and Puerto Rico in 2027', 'There is no 51st state. Where statehood for Washington, DC and Puerto Rico stands before the new Congress, what each vote said, and how a state is admitted.',
     'Will there be a 51st state?', f'Washington, DC and Puerto Rico before the new Congress. As of {AS_OF}.', body,
     [('Is there a 51st state?', 'No. The United States has 50 states, and the last to join was Hawaii on August 21, 1959. Washington, DC and Puerto Rico are the main candidates.'),
      ('Is Puerto Rico a state?', 'No. It is a US territory with the title of commonwealth. People born there are US citizens, but residents cannot vote for president in the general election and have no voting member of Congress.'),
      ('Is Washington, DC a state?', 'No. It is a federal district under the authority of Congress. It has three electoral votes but no senator, and its delegate in the House cannot vote on the final passage of bills.'),
      ('Can the president create a state?', 'No. Congress has to pass a law. The president signs or vetoes it.')],
     rel('terr', 'sen', 'year', 'ill', 'popu', 'mid'), 'The 51st state', 'og-news-51st')
