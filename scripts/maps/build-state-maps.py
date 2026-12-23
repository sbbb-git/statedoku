#!/usr/bin/env python3
"""Two maps per state, drawn from Census Bureau files (public domain):
  img/maps/states/<slug>-map.svg         counties, main cities, capital, neighbors
  img/maps/states/<slug>-county-map.svg  every county, named
and scripts/data/state-maps.json, the facts the state pages quote (counties,
largest counties and cities). render-state-maps.cjs then makes the PNGs.

Sources, not in the repo (12 MB); fetch them into one folder and unzip:
  www2.census.gov/geo/tiger/GENZ2025/shp/cb_2025_us_county_5m.zip
  www2.census.gov/geo/tiger/GENZ2024/shp/cb_2024_us_state_5m.zip
  www2.census.gov/geo/docs/maps-data/data/gazetteer/2025_Gazetteer/2025_Gaz_place_national.zip
  www2.census.gov/programs-surveys/popest/datasets/2020-2025/cities/totals/sub-est2025.csv
  www2.census.gov/programs-surveys/popest/datasets/2020-2025/counties/totals/co-est2025-alldata.csv
and, for Canada and Mexico around the border states, Natural Earth (public domain):
  naciscdn.org/naturalearth/10m/cultural/ne_10m_admin_0_countries.zip
  naciscdn.org/naturalearth/10m/physical/ne_10m_lakes.zip

    pip install pyshp shapely
    python3 scripts/maps/build-state-maps.py <folder> [slug ...]
"""
import csv, html, json, math, re, sys
from pathlib import Path
import shapefile
from shapely.geometry import shape, box, Point, LineString
from shapely.ops import transform, unary_union

ROOT = Path(__file__).resolve().parents[2]
SRC = Path(sys.argv[1]); ONLY = set(sys.argv[2:])
OUT = ROOT / 'img/maps/states'; OUT.mkdir(parents=True, exist_ok=True)
STATES = json.loads((ROOT / 'data/states.json').read_text(encoding='utf-8'))
W, H, PAD = 1400, 1050, 46
esc = html.escape

def wrap(x, y, z=None):          # Alaska crosses the 180th meridian
    f = lambda a: a - 360 if a > 0 else a
    return ([f(a) for a in x], y) if hasattr(x, '__iter__') else (f(x), y)

def read(name, key):
    out = {}
    for sr in shapefile.Reader(str(SRC / name / f'{name}.shp')).shapeRecords():
        g = transform(wrap, shape(sr.shape.__geo_interface__)).buffer(0)
        out[sr.record[key]] = (g, sr.record.as_dict())
    return out
ST = read('cb_2024_us_state_5m', 'STUSPS')
CO = read('cb_2025_us_county_5m', 'GEOID')
LAKES = unary_union([shape(r.shape.__geo_interface__).buffer(0) for r in shapefile.Reader(str(SRC / 'ne_10m_lakes/ne_10m_lakes.shp'), encoding='utf-8').shapeRecords()
                     if r.record['name'] in ('Lake Superior', 'Lake Huron', 'Lake Erie', 'Lake Ontario', 'Lake Michigan')])
ALLST = unary_union([g for k, (g, _) in ST.items() if k not in ('PR', 'GU', 'VI', 'AS', 'MP')])
ABROAD = {r.record['NAME']: transform(wrap, shape(r.shape.__geo_interface__)).buffer(.05).difference(LAKES).difference(ALLST)
          for r in shapefile.Reader(str(SRC / 'ne_10m_admin_0_countries/ne_10m_admin_0_countries.shp'), encoding='utf-8').shapeRecords() if r.record['NAME'] in ('Canada', 'Mexico')}
ABROAD['Russia'] = next(transform(wrap, shape(r.shape.__geo_interface__).intersection(box(-180, 50, -165, 72))).buffer(0) for r in shapefile.Reader(str(SRC / 'ne_10m_admin_0_countries/ne_10m_admin_0_countries.shp'), encoding='utf-8').shapeRecords() if r.record['NAME'] == 'Russia')
GAZ = {}
for r in csv.DictReader(open(next((SRC / '2025_Gaz_place_national').glob('*.txt')), encoding='utf-8'), delimiter='|'):
    r = {k.strip(): v.strip() for k, v in r.items()}
    GAZ[r['GEOID']] = (float(r['INTPTLONG']), float(r['INTPTLAT']), r['NAME'], r['USPS'])
SUB = list(csv.DictReader(open(SRC / 'sub-est2025.csv', encoding='latin-1')))
COP = {r['STATE'].zfill(2) + r['COUNTY'].zfill(3): (r['CTYNAME'], int(r['POPESTIMATE2025'])) for r in csv.DictReader(open(SRC / 'co-est2025-alldata.csv', encoding='latin-1')) if r['SUMLEV'] == '050'}

RENAME = {'Nashville-Davidson': 'Nashville', 'Louisville/Jefferson County': 'Louisville', 'Lexington-Fayette': 'Lexington', 'Augusta-Richmond County': 'Augusta',
          'Athens-Clarke County': 'Athens', 'Macon-Bibb County': 'Macon', 'Butte-Silver Bow': 'Butte', 'Anaconda-Deer Lodge County': 'Anaconda', 'Urban Honolulu': 'Honolulu',
          'Saint Paul': 'Saint Paul', 'Boise City': 'Boise'}
def clean(n):
    n = re.sub(r' \(balance\)$', '', n)
    n = re.sub(r' (city and borough|consolidated government|unified government|metropolitan government|metro government|urban county|metro township|municipality|city|town|village|borough|CDP|corporation)$', '', n)
    return RENAME.get(n, n)
# The gazetteer's internal point is off the city proper for a few places.
FIX = {'San Francisco': (-122.4194, 37.7749), 'Juneau': (-134.4197, 58.3019), 'Sitka': (-135.33, 57.0531), 'Anchorage': (-149.9003, 61.2181), 'Virginia Beach': (-76.0, 36.83),
       'Honolulu': (-157.8583, 21.3069), 'New Orleans': (-90.0715, 29.9511), 'Oakland': (-122.2712, 37.8044), 'Hampton': (-76.3452, 37.0299)}
# The Census Bureau estimates one place in Hawaii; the others are drawn, with no figure.
HAWAII = [('Hilo', -155.0844, 19.7074), ('Kailua-Kona', -155.9969, 19.6400), ('Kahului', -156.4729, 20.8893), ('Lihue', -159.3711, 21.9811), ('Kaneohe', -157.8036, 21.4180)]

def albers(g):
    x0, y0, x1, y1 = g.bounds
    lon0, a, b = math.radians((x0 + x1) / 2), math.radians(y0 + (y1 - y0) / 6), math.radians(y1 - (y1 - y0) / 6)
    la0 = math.radians((y0 + y1) / 2)
    n = (math.sin(a) + math.sin(b)) / 2; C = math.cos(a) ** 2 + 2 * n * math.sin(a); r0 = math.sqrt(C - 2 * n * math.sin(la0)) / n
    def one(lo, la):
        r = math.sqrt(max(0, C - 2 * n * math.sin(math.radians(la)))) / n; t = n * (math.radians(lo) - lon0)
        return r * math.sin(t), -(r0 - r * math.cos(t))
    return lambda x, y, z=None: tuple(zip(*[one(a, b) for a, b in zip(x, y)])) if hasattr(x, '__iter__') else one(x, y)

def path(g, nd=1):
    ps = [g] if g.geom_type == 'Polygon' else [p for p in getattr(g, 'geoms', []) if p.geom_type == 'Polygon']
    out = []
    for p in ps:
        for ring in [p.exterior, *p.interiors]:
            pts, last = [], None
            for x, y in ring.coords[:-1]:
                q = f'{x:.{nd}f},{y:.{nd}f}'
                if q != last: pts.append(q); last = q
            if len(pts) > 2: out.append('M' + 'L'.join(pts) + 'Z')
    return ''.join(out)

FACTS = json.loads((ROOT / 'scripts/data/state-maps.json').read_text()) if ONLY and (ROOT / 'scripts/data/state-maps.json').exists() else {}
CREDIT = 'statedoku.com · data: US Census Bureau'
WORD = {'LA': ('parish', 'parishes'), 'AK': ('borough or census area', 'boroughs and census areas'), 'CT': ('planning region', 'planning regions')}
tw = lambda s, fs, k=.56: len(s) * fs * k

for s in STATES:
    u, name = s['id'], s['names']['en']; slug = name.lower().replace(' ', '-')
    if ONLY and slug not in ONLY: continue
    g = ST[u][0]; fips = ST[u][1]['STATEFP']
    if u == 'HI': g = g.intersection(box(-160.8, 18, -154, 23))
    if u == 'AK': g = g.intersection(box(-180, 50, -129, 72))
    pr = albers(g); gp = transform(pr, g); x0, y0, x1, y1 = gp.bounds
    top = 84
    k = min((W - 2 * PAD) / (x1 - x0), (H - top - 2 * PAD) / (y1 - y0))
    w = max(900, round((x1 - x0) * k + 2 * PAD)); h = max(640, round((y1 - y0) * k + 2 * PAD + top))
    ox, oy = (w - (x1 - x0) * k) / 2, top + (h - top - (y1 - y0) * k) / 2
    fit = lambda x, y, z=None: ([ox + (a - x0) * k for a in x], [oy + (b - y0) * k for b in y]) if hasattr(x, '__iter__') else (ox + (x - x0) * k, oy + (y - y0) * k)
    P = lambda geo: transform(fit, transform(pr, geo))
    frame = box(0, top - 14, w, h)
    lx0, ly0, lx1, ly1 = g.bounds; m = 6 if u != 'AK' else 0
    near = box(lx0 - m, ly0 - m, lx1 + m, ly1 + m)
    nb = {}
    for o, (og, _) in ST.items():
        if o in (u, 'PR', 'GU', 'VI', 'AS', 'MP') or u in ('AK', 'HI'): continue
        c = og.intersection(near)
        if c.is_empty: continue
        c = P(c).intersection(frame).simplify(.5)
        if not c.is_empty and c.area > 60: nb[o] = c
    for o, og in ABROAD.items():
        if u == 'HI': break
        c = og.intersection(near.buffer(12) if u == 'AK' else near)
        if c.is_empty: continue
        c = P(c).intersection(frame).simplify(.6)
        if not c.is_empty and c.area > 60: nb[o] = c
    counties = {i: (P(cg if u not in ('HI', 'AK') else cg.intersection(box(-180, 18, -129, 72)) if u == 'AK' else cg.intersection(box(-160.8, 18, -154, 23))).simplify(.25), r) for i, (cg, r) in CO.items() if r['STUSPS'] == u}
    state = P(g).simplify(.2)
    # ---- facts ----
    kinds = {}
    for i, (_, r) in counties.items(): kinds.setdefault(r['NAMELSAD'][len(r['NAME']):].strip().lower() or 'county', []).append(r['NAME'])
    pops = sorted(((COP[i][1], r['NAMELSAD']) for i, (_, r) in counties.items() if i in COP), reverse=True)
    assert len(pops) == len(counties), (u, len(pops), len(counties))
    cities = []
    for r in SUB:
        if r['SUMLEV'] != '162' or r['STATE'].zfill(2) != fips or r['PLACE'] in ('99990',): continue
        nm = clean(r['NAME'])
        if u == 'MA': nm = re.sub(r' Town$', '', nm)   # Barnstable Town city, but Old Town (Maine) and New Town (North Dakota)
        gid = fips + r['PLACE'].zfill(5)
        if gid in GAZ: cities.append((int(r['POPESTIMATE2025']), 'Utqiaġvik' if nm.startswith('Utqia') else nm, FIX.get(nm) or GAZ[gid][:2]))
    cities.sort(reverse=True)
    cap = next((c for c in cities if c[1] == s['capital'] or c[1].replace('Saint', 'St.') == s['capital'].replace('Saint', 'St.')), None)
    assert cap, (u, s['capital'])
    FACTS[u] = {'counties': len(counties), 'kinds': {a: len(b) for a, b in kinds.items()}, 'county_names': sorted(r['NAME'] if (r['NAMELSAD'].endswith(' city') is False) else r['NAMELSAD'] for _, r in counties.values()),
                'top_counties': [[n, p] for p, n in pops[:5]], 'small_county': [pops[-1][1], pops[-1][0]], 'cities': [[n, p] for p, n, _ in cities[:10]], 'n_places': len(cities)}
    bg = f'<rect width="{w}" height="{h}" fill="#DCEBF7"/>'
    def base(title, desc, cw):
        o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" font-family="Inter, Arial, Helvetica, sans-serif" role="img" aria-labelledby="t d">', f'<title id="t">{esc(title)}</title><desc id="d">{esc(desc)}</desc>', bg,
             f'<g fill="#EEF1F5" stroke="#B6C2D1" stroke-width="1.2">' + ''.join(f'<path d="{path(c)}"/>' for c in nb.values()) + '</g>',
             f'<g fill="#FFFDF5" stroke="#B9AE8E" stroke-width="{cw}" stroke-linejoin="round">' + ''.join(f'<path d="{path(c)}"/>' for c, _ in counties.values()) + '</g>',
             f'<path d="{path(state)}" fill="none" stroke="#0F2147" stroke-width="2.6" stroke-linejoin="round"/>',
             f'<rect width="{w}" height="{top - 14}" fill="#FFFFFF"/><text x="{PAD}" y="46" font-size="34" font-weight="800" fill="#0F2147">{esc(title)}</text>']
        return o
    def foot(o):
        o.append(f'<text x="{w - 14}" y="{h - 12}" font-size="13" fill="#475569" text-anchor="end">{CREDIT}</text></svg>'); return '\n'.join(o) + '\n'
    placed = [(w - 14 - tw(CREDIT, 13), h - 28, w, h)]
    hit = lambda b: any(b[0] < q[2] and b[2] > q[0] and b[1] < q[3] and b[3] > q[1] for q in placed)
    # ---- city map ----
    o = base(f'Map of {name}', f'Map of {name} with its county lines, its capital {s["capital"]}, its main cities and the neighboring states', .7)
    pick, tried = [cap], 0
    pts = {cap[1]: Point(*fit(*pr(*cap[2])))}
    extra = [(0, n, (a, b)) for n, a, b in HAWAII] if u == 'HI' else []
    texts, dots = [], []
    for c in [cap] + [c for c in cities[:60] if c is not cap] + extra:
        if len(texts) >= 24: break
        p = Point(*fit(*pr(*c[2])))
        if not state.buffer(4).contains(p): print('  off the map', u, c[1]); continue
        big = c is cap; rank = cities.index(c) if c in cities else 99
        fs = 23 if big else 21 if rank < 3 else 18 if rank < 10 else 15.5
        r = 7 if big else 5.5 if rank < 3 else 4.5 if rank < 10 else 3.6
        d = (p.x - r - 2, p.y - r - 2, p.x + r + 2, p.y + r + 2)
        if hit(d) and rank >= 5 and not big: continue
        t = tw(c[1], fs, .57 if not big else .6); g1 = r + 5
        cand = [(p.x + g1, p.y + fs * .35, 'start'), (p.x - g1, p.y + fs * .35, 'end'), (p.x, p.y - g1 - 2, 'middle'), (p.x, p.y + g1 + fs * .8, 'middle'),
                (p.x + g1 * .7, p.y - g1 * .8, 'start'), (p.x + g1 * .7, p.y + g1 * .6 + fs * .7, 'start'), (p.x - g1 * .7, p.y - g1 * .8, 'end'), (p.x - g1 * .7, p.y + g1 * .6 + fs * .7, 'end')]
        n0 = len(cand)
        if rank < 5:  # a large city never goes unnamed: farther out, with a thin line
            cand += [(p.x + dx, p.y + dy, 'start' if dx > 0 else 'end') for rr in (34, 52, 74, 100, 130) for dx, dy in ((rr, 0), (rr * .8, rr * .6), (rr * .8, -rr * .6), (-rr, 0), (-rr * .8, rr * .6), (-rr * .8, -rr * .6), (rr * .3, rr), (rr * .3, -rr), (-rr * .3, rr), (-rr * .3, -rr))]
        for ci, (x, y, a) in enumerate(cand):
            bx = x if a == 'start' else x - t if a == 'end' else x - t / 2
            b = (bx - 2, y - fs * .82, bx + t + 2, y + fs * .26)
            if b[0] < 4 or b[2] > w - 4 or b[1] < top - 12 or b[3] > h - 4 or hit(b) or (b[0] < p.x < b[2] and b[1] < p.y < b[3]): continue
            placed += [b, d]
            if ci >= n0: dots.insert(0, f'<path d="M{p.x:.1f},{p.y:.1f}L{x + (-3 if a == "start" else 3):.1f},{y - fs * .3:.1f}" stroke="#0F2147" stroke-width="1.2" fill="none"/>')
            texts.append(f'<text x="{x:.0f}" y="{y:.0f}" font-size="{fs}" text-anchor="{a}" font-weight="{800 if big else 700 if rank < 10 else 600}"{" fill=" + chr(34) + "#B91C1C" + chr(34) if big else ""}>{esc(c[1])}</text>')
            if big:
                st5 = ' '.join(f'{p.x + (10.5 if i % 2 == 0 else 4.4) * math.sin(i * math.pi / 5):.1f},{p.y - (10.5 if i % 2 == 0 else 4.4) * math.cos(i * math.pi / 5):.1f}' for i in range(10))
                dots.append(f'<polygon points="{st5}" fill="#DC2626" stroke="#fff" stroke-width="1"/>')
            else: dots.append(f'<circle cx="{p.x:.1f}" cy="{p.y:.1f}" r="{r}" fill="#0F2147" stroke="#fff" stroke-width="1.2"/>')
            break
        else:
            if rank < 5: print('  NOT NAMED', u, c[1])
    ncity = len(texts)
    nm_of = {x['id']: x['names']['en'] for x in STATES}; nm_of['DC'] = 'D.C.'; nm_of.update({k: k for k in ABROAD})
    for q, c in nb.items():
        big1 = max([c] if c.geom_type == 'Polygon' else [z for z in c.geoms if z.geom_type == 'Polygon'], key=lambda z: z.area)
        inner = big1.buffer(-14); q0 = (inner if not inner.is_empty else big1).representative_point()
        for fs in (22, 17, 13):
            t = tw(nm_of[q].upper(), fs, .72); done = False
            for dx, dy in ((0, 0), (0, 40), (0, -40), (0, 90), (0, -90), (40, 0), (-40, 0), (0, 160), (0, -160)):
                x, y = q0.x + dx, q0.y + dy; b = (x - t / 2, y - fs, x + t / 2, y + fs * .3)
                if b[0] < 6 or b[2] > w - 6 or b[1] < top or b[3] > h - 6 or hit(b) or not big1.buffer(3).contains(box(*b)): continue
                placed.append(b); texts.append(f'<text x="{x:.0f}" y="{y:.0f}" font-size="{fs}" text-anchor="middle" font-weight="600" fill="#7C8BA1" letter-spacing="1.5">{esc(nm_of[q].upper())}</text>'); done = True; break
            if done: break
    o += dots + ['<g fill="#0F2147" paint-order="stroke" stroke="#FFFDF5" stroke-width="3.5" stroke-linejoin="round">'] + texts + ['</g>']
    (OUT / f'{slug}-map.svg').write_text(foot(o), encoding='utf-8')
    # ---- county map ----
    plural = WORD.get(u, ('county', 'counties'))[1]
    ttl = {'LA': f'{name} Parish Map', 'AK': f'{name} Boroughs and Census Areas', 'CT': f'{name} Planning Regions'}.get(u, f'{name} County Map')
    o = base(ttl, f'Map of the {len(counties)} {plural} and equivalents of {name}, each one named', 1); lab, small = [], []
    for i, (c, r) in sorted(counties.items(), key=lambda z: -z[1][0].area):
        n = r['NAME']; main = max([c] if c.geom_type == 'Polygon' else [z for z in c.geoms if z.geom_type == 'Polygon'], key=lambda z: z.area)
        best = None
        words = n.split(' ')
        opts = [[n]] + ([[' '.join(words[:j]), ' '.join(words[j:])] for j in range(1, len(words))] if len(words) > 1 else [])
        if '-' in n: a_, b_ = n.split('-', 1); opts.append([a_ + '-', b_])
        cx0, cy0, cx1, cy1 = main.bounds
        for f in (.5, .42, .58, .35, .65, .28, .72):
            y = cy0 + (cy1 - cy0) * f
            seg = main.intersection(LineString([(cx0 - 1, y), (cx1 + 1, y)]))
            for z in ([seg] if seg.geom_type == 'LineString' else getattr(seg, 'geoms', [])):
                if z.geom_type != 'LineString' or z.length < 6: continue
                xm = (z.coords[0][0] + z.coords[-1][0]) / 2
                for ls in opts:
                    fs = min(17, z.length * .93 / (max(map(len, ls)) * .56), (cy1 - cy0) * .62 / len(ls))
                    tb = box(xm - tw(max(ls, key=len), fs) / 2, y - fs * len(ls) / 2, xm + tw(max(ls, key=len), fs) / 2, y + fs * len(ls) / 2)
                    while fs > 5 and not main.buffer(1).contains(tb):
                        fs *= .9; tb = box(xm - tw(max(ls, key=len), fs) / 2, y - fs * len(ls) / 2, xm + tw(max(ls, key=len), fs) / 2, y + fs * len(ls) / 2)
                    if best is None or fs > best[0]: best = (fs, xm, y, ls)
        if best is None or best[0] < 5.2: small.append((n, main)); continue
        fs, xm, y, ls = best
        for j, l in enumerate(ls):
            lab.append(f'<text x="{xm:.1f}" y="{y + fs * (.35 + j - (len(ls) - 1) / 2):.1f}" font-size="{fs:.1f}">{esc(l)}</text>')
    o += ['<g fill="#0F2147" text-anchor="middle" font-weight="600">'] + lab
    # too small for a name: numbered, with a key at the top right or bottom
    key = []
    for j, (n, c) in enumerate(sorted(small, key=lambda z: z[0]), 1):
        q = c.representative_point(); key.append(f'{j} {n}')
        o.append(f'<circle cx="{q.x:.1f}" cy="{q.y:.1f}" r="6.5" fill="#fff" stroke="#DC2626"/><text x="{q.x:.1f}" y="{q.y + 3:.1f}" font-size="8.5" fill="#B91C1C">{j}</text>')
    o.append('</g>')
    FACTS[u]['key'] = key
    if key: # one corner that holds it
        fs = 13; cols = 1 if len(key) < 16 else 2; rows = math.ceil(len(key) / cols); cwid = max(tw(z, fs) for z in key) + 14
        bw, bh = cwid * cols + 16, rows * 17 + 14; spots = []
        for x in (10, w - bw - 10): 
            for y in range(top, int(h - bh - 34), 20):
                spots.append((state.intersection(box(x, y, x + bw, y + bh)).area, x, y))
        spots.sort(); _, x, y = spots[0]
        o.append(f'<rect x="{x:.0f}" y="{y}" width="{bw:.0f}" height="{bh}" rx="8" fill="#FFFFFF" fill-opacity=".92" stroke="#B6C2D1"/><g font-size="{fs}" fill="#0F2147">' + ''.join(f'<text x="{x + 10 + (j // rows) * cwid:.0f}" y="{y + 20 + (j % rows) * 17}">{esc(z)}</text>' for j, z in enumerate(key)) + '</g>')
        if _ > 200: print('  key covers part of', u, round(_))
    (OUT / f'{slug}-county-map.svg').write_text(foot(o), encoding='utf-8')
    print(f'{slug}: {len(counties)} counties, {ncity} cities labelled, {len(small)} numbered, {w}x{h}, svg {(OUT / f"{slug}-map.svg").stat().st_size // 1024} + {(OUT / f"{slug}-county-map.svg").stat().st_size // 1024} KB')
(ROOT / 'scripts/data/state-maps.json').write_text(json.dumps(FACTS, ensure_ascii=False, indent=0) + '\n', encoding='utf-8')
print(len(FACTS), 'states;', sum(f['counties'] for f in FACTS.values()), 'counties and equivalents')
