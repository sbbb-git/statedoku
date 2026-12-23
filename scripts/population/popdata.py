"""Census Bureau Vintage 2026 state estimates, loaded once for every page that quotes them.

Source, saved unchanged in scripts/data/population/NST-EST2026-ALLDATA.csv from
https://www2.census.gov/programs-surveys/popest/datasets/2020-2026/state/totals/NST-EST2026-ALLDATA.csv
(released 17 December 2026). Next vintage: save the new file beside it, change
YEAR and the file name, re-run build-population.py and add-state-population.py.
"""
import csv, datetime, heapq, math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
YEAR = 2026
SRC = ROOT / 'scripts/data/population/NST-EST2026-ALLDATA.csv'
_rows = list(csv.DictReader(open(SRC, encoding='latin-1')))
_int = lambda r, k: int(float(r[k]))


def _rec(r):
    return dict(base=_int(r, 'ESTIMATESBASE2020'), pop={y: _int(r, f'POPESTIMATE{y}') for y in range(2020, YEAR + 1)},
                chg=_int(r, f'NPOPCHG_{YEAR}'), chg_prev=_int(r, f'NPOPCHG_{YEAR - 1}'), births=_int(r, f'BIRTHS{YEAR}'), deaths=_int(r, f'DEATHS{YEAR}'),
                nat=_int(r, f'NATURALCHG{YEAR}'), intl=_int(r, f'INTERNATIONALMIG{YEAR}'), dom=_int(r, f'DOMESTICMIG{YEAR}'))


P = {r['NAME']: _rec(r) for r in _rows if r['SUMLEV'] == '040' and r['NAME'] not in ('District of Columbia', 'Puerto Rico')}
US, DC, PR = (_rec(next(r for r in _rows if r['NAME'] == n)) for n in ('United States', 'District of Columbia', 'Puerto Rico'))
assert len(P) == 50 and US['pop'][YEAR] == sum(v['pop'][YEAR] for v in P.values()) + DC['pop'][YEAR]
for n, v in P.items():
    assert v['pop'][YEAR] - v['pop'][YEAR - 1] == v['chg'], n
    v['pct'] = v['chg'] / v['pop'][YEAR - 1] * 100
    v['since'] = (v['pop'][YEAR] / v['base'] - 1) * 100


def ranks(key):
    o = sorted(P, key=lambda n: -key(P[n]))
    return {n: i + 1 for i, n in enumerate(o)}


RANK = ranks(lambda v: v['pop'][YEAR])
RANK_PREV = ranks(lambda v: v['pop'][YEAR - 1])
RANK_PCT = ranks(lambda v: v['pct'])
RANK_CHG = ranks(lambda v: v['chg'])
ORDER = sorted(P, key=RANK.get)
LOSERS = sorted((n for n in P if P[n]['chg'] < 0), key=lambda n: P[n]['chg'])

# ---- apportionment: the method of equal proportions (Huntington-Hill) ----
_ap = [r for r in csv.DictReader(open(ROOT / 'scripts/data/census-apportionment-1910-2020.csv', encoding='utf-8-sig'))
       if r['Geography Type'] == 'State' and r['Year'] == '2020' and r['Name'] in P]
SEATS20 = {r['Name']: int(r['Number of Representatives']) for r in _ap}
RES20 = {r['Name']: int(r['Resident Population'].replace(',', '')) for r in _ap}
assert len(SEATS20) == 50 and sum(SEATS20.values()) == 435


def apportion(pop, extra=5):
    """Seats per state, then the last five seats given and the next five that miss out."""
    seats = {k: 1 for k in pop}
    h = [(-pop[k] / math.sqrt(2), k) for k in pop]
    heapq.heapify(h)
    order = []
    n = dict(seats)
    for i in range(51, 436 + extra):
        v, k = heapq.heappop(h)
        n[k] += 1
        if i <= 435:
            seats[k] += 1
        order.append((i, k))
        heapq.heappush(h, (-pop[k] / math.sqrt(n[k] * (n[k] + 1)), k))
    return seats, [k for i, k in order if 430 < i <= 435], [k for i, k in order if i > 435]


# The method gives back the real 2020 result, seat for seat.
assert apportion(RES20)[0] == SEATS20
_left = (datetime.date(2030, 4, 1) - datetime.date(YEAR, 7, 1)).days / 365.25
_done = (datetime.date(YEAR, 7, 1) - datetime.date(2020, 4, 1)).days / 365.25
NOW = {n: v['pop'][YEAR] for n, v in P.items()}
LAST = {n: v['pop'][YEAR] + v['chg'] * _left for n, v in P.items()}
AVG = {n: v['pop'][YEAR] + (v['pop'][YEAR] - v['base']) / _done * _left for n, v in P.items()}
PROJ = {k: apportion(p) for k, p in (('now', NOW), ('last', LAST), ('avg', AVG))}
DELTA = {k: {n: s[0][n] - SEATS20[n] for n in P if s[0][n] != SEATS20[n]} for k, s in PROJ.items()}
