#!/usr/bin/env python3
"""Data and boundary maps behind the ten news articles of 23 December 2026.

Writes scripts/data/news-2026-12.json and the two maps that need Census
boundaries (img/maps/news/illinois-counties-separation.svg and
arizona-national-parks.svg). The other maps come from build-news.py.

Sources, not in the repo. <geo> is the folder of scripts/maps/build-state-maps.py;
<src> holds:
  cd.tx     ncei.noaa.gov/pub/data/cirs/climdiv/climdiv-tmpcst-v1.0.0-20261207
  cg.json   NOAA Climate at a Glance, statewide mapping, 110/tavg/202611/11.json
  mead.html usbr.gov/lc/region/g4000/hourly/mead-elv.html
  pow.json  usbr.gov/uc/water/hydrodata/reservoir_data/919/json/49.json
    python3 scripts/news/build-news-data.py <src> <geo>
"""
import csv, json, math, re, sys
from pathlib import Path
import shapefile
from shapely.geometry import shape
ROOT = Path(__file__).resolve().parents[2]
SRC, GEO = Path(sys.argv[1]), Path(sys.argv[2])
OUT = ROOT / 'img/maps/news'; OUT.mkdir(parents=True, exist_ok=True)
STATES = json.loads((ROOT / 'data/states.json').read_text(encoding='utf-8'))
ABBR = {s['names']['en']: s['id'] for s in STATES}
D = {}

# ---- climate: NOAA's ranks, and our own arithmetic on the monthly file ----
M = {}
for l in open(SRC / 'cd.tx'):
    M.setdefault(int(l[:3]), {})[int(l[6:10])] = [float(x) for x in l[10:].split()]
cg = json.loads((SRC / 'cg.json').read_text())['data']
clim = {}
for i, v in cg.items():
    m = M[int(i)]; cur = m[2026][:11]; assert min(cur) > -90
    ytd = {y: sum(r[:11]) / 11 for y, r in m.items()}
    assert abs(ytd[2026] - v['value']) < .06, v
    past = {y: a for y, a in ytd.items() if y != 2026}
    best = max(past, key=past.get)
    full = {y: sum(r) / 12 for y, r in m.items() if y != 2026}
    fb = max(full, key=full.get); need = sum(m[fb]) - sum(cur)
    decs = [m[y][11] for y in m if y != 2026]
    clim[v['stateAbbr']] = dict(rank=133 - v['rank'], avg=v['value'], anom=v['anomaly'], best=best, margin=round(ytd[2026] - past[best], 2),
        full_best=fb, full=round(full[fb], 1), need=round(need, 1), warm_enough=sum(x >= need for x in decs), decs=len(decs),
        dec_mean=round(sum(m[y][11] for y in range(1901, 2001)) / 100, 1))
D['climate'] = clim
n = M[110]; y11 = {y: sum(r[:11]) / 11 for y, r in n.items()}; fl = {y: sum(r) / 12 for y, r in n.items() if y != 2026}; fb = max(fl, key=fl.get)
need = sum(n[fb]) - sum(n[2026][:11])
D['conus'] = dict(avg=round(y11[2026], 1), prev=2024, prev_avg=round(y11[2024], 1), margin=round(y11[2026] - y11[2024], 2), mean=round(sum(y11[y] for y in range(1901, 2001)) / 100, 1),
                  full_best=fb, full=round(fl[fb], 1), need=round(need, 1), coldest_dec=min((n[y][11], y) for y in n if y != 2026), dec_mean=round(sum(n[y][11] for y in range(1901, 2001)) / 100, 1),
                  colder=sum(n[y][11] < need for y in n if y != 2026))

# ---- the largest city of each state, for sunrise times ----
GAZ = {}
for r in csv.DictReader(open(next((GEO / '2025_Gaz_place_national').glob('*.txt')), encoding='utf-8'), delimiter='|'):
    r = {k.strip(): v.strip() for k, v in r.items()}; GAZ[(r['USPS'], r['NAME'])] = (float(r['INTPTLAT']), float(r['INTPTLONG']))
city = {}
for s in STATES:
    c = {'New York': 'New York'}.get(s['largestCity'], s['largestCity'])
    c = {'New York City': 'New York', 'Nashville': 'Nashville-Davidson', 'Louisville': 'Louisville/Jefferson County'}.get(c, c)
    hit = [v for (u, nme), v in sorted(GAZ.items(), key=lambda x: len(x[0][1])) if u == s['id'] and re.match(re.escape(c) + r'\b', nme) and not nme.endswith('CDP')]
    if s['id'] == 'HI': hit = [(21.31, -157.86)]
    assert hit, (s['id'], c)
    lat, lon = hit[0]
    if s['id'] == 'KY': lat, lon = 38.25, -85.76     # same for the metro government
    if s['id'] == 'AK': lat, lon = 61.2, -149.9      # the municipality's center is far from the city
    city[s['id']] = [s['largestCity'], round(lat, 3), round(lon, 3)]
D['city'] = city

# ---- reservoirs ----
t = re.sub(r'<[^>]+>', '', (SRC / 'mead.html').read_text())
mead = {}
for y, r in re.findall(r'^\s*(\d{4}) +((?:[\d.]+ *){1,12})', t, re.M):
    for k, v in enumerate(r.split()): mead[f'{y}-{k + 1:02d}'] = float(v)
pw = [x for x in json.loads((SRC / 'pow.json').read_text())['data'] if x[1]]
powell = {}
for d, v in pw: powell[d[:7]] = v                       # last day of each month
D['mead'] = {k: v for k, v in mead.items() if k >= '1999-12'}
D['powell'] = {k: v for k, v in powell.items() if k >= '1999-12'}
D['mead_low'] = min((v, k) for k, v in mead.items() if k >= '1938')
D['mead_low_before'] = min((v, k) for k, v in mead.items() if '1938' <= k < '2026')
D['powell_low'] = min((v, d) for d, v in pw if d >= '1970'); D['powell_low_before'] = min((v, d) for d, v in pw if '1970' <= d < '2026')
D['powell_now'] = pw[-1]

# ---- Illinois ----
IL = {2020: 'Effingham Fayette Jefferson Bond Christian Clark Clay Crawford Cumberland Edwards Hancock Jasper Johnson Lawrence Marion Massac Moultrie Pope Richland Shelby Wabash Wayne White',
      2021: 'Edgar', 2022: 'Brown Hardin', 2024: 'Calhoun Clinton Greene Iroquois Jersey Madison Perry',
      2026: 'Coles Ford Gallatin Hamilton Henderson Macoupin McDonough Monroe Piatt Saline Warren Washington'}
COP = {(r['STATE'], r['CTYNAME'].replace(' County', '')): int(r['POPESTIMATE2025']) for r in csv.DictReader(open(GEO / 'co-est2025-alldata.csv', encoding='latin-1')) if r['SUMLEV'] == '050'}
yr = {c: y for y, cs in IL.items() for c in cs.split()}
D['il'] = {c: [y, COP[('17', c)]] for c, y in yr.items()}; assert len(yr) == 45
D['il_total'] = sum(v for (s, c), v in COP.items() if s == '17'); D['cook'] = COP[('17', 'Cook')]; D['adams'] = COP[('17', 'Adams')]
D['in_total'] = sum(v for (s, c), v in COP.items() if s == '18')
(ROOT / 'scripts/data/news-2026-12.json').write_text(json.dumps(D, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')

CO = [(r.record.as_dict(), shape(r.shape.__geo_interface__).buffer(0)) for r in shapefile.Reader(str(GEO / 'cb_2025_us_county_5m/cb_2025_us_county_5m.shp')).shapeRecords()]
def svg(sts, W, name, title, fill, extra, legend, labels=None, H=None):
    G = [(a, g) for a, g in CO if a['STUSPS'] in sts]
    x0 = min(g.bounds[0] for _, g in G); x1 = max(g.bounds[2] for _, g in G); y0 = min(g.bounds[1] for _, g in G); y1 = max(g.bounds[3] for _, g in G)
    c = math.cos(math.radians((y0 + y1) / 2)); k = (W - 40) / ((x1 - x0) * c); H = round((y1 - y0) * k + 40)
    P = lambda x, y: (20 + (x - x0) * c * k, 20 + (y1 - y) * k)
    def path(g):
        out = ''
        for p in (g.geoms if hasattr(g, 'geoms') else [g]):
            pts = []
            for x, y in p.exterior.coords:
                q = '%.0f,%.0f' % P(x, y)
                if not pts or pts[-1] != q: pts.append(q)
            if len(pts) > 2: out += 'M' + 'L'.join(pts) + 'Z'
        return out
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" role="img" font-family="Inter,Arial,sans-serif"><title>{title}</title><rect width="{W}" height="{H}" fill="#fff"/>']
    for a, g in G:
        o.append(f'<path d="{path(g)}" fill="{fill(a)}" stroke="#fff" stroke-width="1.2"><title>{a["NAME"]} County, {a["STATE_NAME"]}</title></path>')
    from shapely.ops import unary_union
    for s in sts:
        o.append(f'<path d="{path(unary_union([g.buffer(.002) for a, g in G if a["STUSPS"] == s]).simplify(.01))}" fill="none" stroke="#0F2147" stroke-width="2.6"/>')
    for a, g in G:
        t = labels and labels(a)
        if t:
            x, y = P(g.representative_point().x, g.centroid.y)
            o.append(f'<text x="{x:.0f}" y="{y + 4:.0f}" font-size="{9 if a["NAME"] in ("Wabash", "Edwards", "Henderson", "Calhoun") else 11}" text-anchor="middle" fill="{t[1]}" font-weight="600">{t[0]}</text>')
    o += extra(P)
    (OUT / name).write_text(''.join(o) + '</svg>\n', encoding='utf-8'); print(name, W, H, (OUT / name).stat().st_size)
FILL = {2020: '#B45309', 2021: '#B45309', 2022: '#B45309', 2024: '#B45309', 2026: '#F59E0B'}
def f(a):
    if a['STUSPS'] == 'IN': return '#E8EDF5'
    return '#FDE68A' if a['NAME'] == 'Adams' else FILL.get(yr.get(a['NAME']), '#CBD5E1')
txt = lambda P, x, y, t, s=26, w=900, c='#0F2147', a='middle': '<text x="%.0f" y="%.0f" font-size="%d" font-weight="%d" fill="%s" text-anchor="%s">%s</text>' % (*P(x, y), s, w, c, a, t)
svg(['IL', 'IN'], 900, 'illinois-counties-separation.svg', 'Illinois counties that voted in favor of discussing separation from Cook County, 2020 to 2026, next to Indiana', f,
    lambda P: [txt(P, -86.3, 40.0, 'INDIANA'), txt(P, -89.25, 40.35, 'ILLINOIS'), txt(P, -87.82, 41.80, 'Cook', 15, 700)], None,
    lambda a: (a['NAME'], '#fff' if yr[a['NAME']] < 2026 else '#0F2147') if a['STUSPS'] == 'IL' and a['NAME'] in yr and a['NAME'] not in ('Wabash', 'Calhoun') else None)
PK = [('Grand Canyon', 1919, -112.10, 36.20), ('Petrified Forest', 1962, -109.80, 34.95), ('Saguaro', 1994, -110.62, 32.20), ('Chiricahua', 2026, -109.357, 32.006)]
def az(P):
    o = []
    for n, x, y in (('Phoenix', -112.07, 33.45), ('Tucson', -110.97, 32.10), ('Flagstaff', -111.65, 35.2), ('Willcox', -109.83, 32.25)):
        q = P(x, y); left = n in ('Tucson',); o.append('<circle cx="%.0f" cy="%.0f" r="5" fill="#475569"/><text x="%.0f" y="%.0f" font-size="17" fill="#475569" text-anchor="%s">%s</text>' % (*q, q[0] + (-10 if left else 0), q[1] + (6 if left else -10), 'end' if left else 'middle', n))
    for n, y0, x, y in PK:
        q = P(x, y); new = n == 'Chiricahua'
        an = 'end' if new else 'middle'; tx = q[0] + (34 if new else 0)
        o.append('<path d="M%.0f,%.0fl11,20h-22z" fill="%s"/><text x="%.0f" y="%.0f" font-size="%d" font-weight="800" fill="%s" text-anchor="%s">%s</text><text x="%.0f" y="%.0f" font-size="15" fill="#334155" text-anchor="%s">%s since %d</text>' % (q[0], q[1] - 12, '#DC2626' if new else '#059669', tx, q[1] + 30, 23 if new else 20, '#DC2626' if new else '#065F46', an, n, tx, q[1] + 48, an, 'park', y0))
    return o
svg(['AZ'], 800, 'arizona-national-parks.svg', "Map of Arizona's four national parks: Grand Canyon, Petrified Forest, Saguaro and Chiricahua", lambda a: '#FEF3C7' if a['NAME'] == 'Cochise' else '#F1F5F9', az, None)
