#!/usr/bin/env python3
"""Time zone maps drawn on the real line, and the county list behind them.

  img/maps/us/us-time-zone-map-<lang>.svg      the country
  img/maps/time-zones/<slug>-time-zone-map-<lang>.svg the 12 states a line crosses along
                                               counties (EN and ES)
  scripts/data/time-zones.json                 counties of each zone, per state
render-us-maps.cjs then makes the PNG and PDF of the country maps.

Sources, public domain, in one folder given as the first argument:
  the county zone of the National Weather Service, weather.gov/gis/Counties
    (c_16ap26.zip, unzipped in tz/c)
  the Department of Transportation's zone polygons, NTAD "Time Zones"
    (tz/dot.json, GeoJSON in degrees), used inside the counties a line cuts
  cb_2025_us_county_5m, as for scripts/maps/build-state-maps.py
The rule itself is 49 CFR part 71; the counties below were read against it.
    pip install pyshp shapely
    python3 scripts/timezones/build-time-zone-maps.py <folder>
"""
import warnings; warnings.filterwarnings('ignore', category=DeprecationWarning)
import collections, html, json, math, re, sys
from pathlib import Path
import shapefile
from shapely.geometry import shape, box, Polygon, Point
from shapely.ops import transform, unary_union
ROOT = Path(__file__).resolve().parents[2]; SRC = Path(sys.argv[1])
sys.path.insert(0, str(ROOT / 'scripts')); sys.path.insert(0, str(ROOT / 'scripts/maps'))
from article_kit import us_paths, rd, STATES
from maplib import fit_label
esc = html.escape
Z = {'E': 'Eastern', 'C': 'Central', 'M': 'Mountain', 'P': 'Pacific', 'A': 'Alaska', 'H': 'Hawaii-Aleutian'}
FILL = {'E': '#C5D8F5', 'C': '#F9CFC8', 'M': '#FBE3AE', 'P': '#C3E6D2', 'A': '#DCD0F2', 'H': '#BFE4EE'}
LINE = '#0F2147'

# ---- county to zone ----
CZ = {}
for r in shapefile.Reader(str(next((SRC / 'tz/c').glob('*.shp')))).records():
    CZ.setdefault(r['FIPS'], (r['STATE'], r['COUNTYNAME'], r['TIME_ZONE']))
ids50 = {s['id'] for s in STATES}
NORM = {'m': 'M', 'Mm': 'M', 'Ah': 'AH'}         # m: no daylight saving; Mm, Ah: both practices in one county
zones = collections.defaultdict(lambda: collections.defaultdict(list)); split = collections.defaultdict(list)
for f, (st, n, z) in sorted(CZ.items(), key=lambda t: t[1]):
    if st not in ids50: continue
    z = NORM.get(z, z)
    if st == 'TX' and n == 'Culberson': z = 'C'  # Central in the federal rule; a corner keeps Mountain time by custom
    if len(z) == 1: zones[st][z].append(n)
    else: split[st].append((n, z))
COUNTS = {'FL': {'E': 57, 'C': 9}, 'ID': {'M': 34, 'P': 9}, 'IN': {'E': 80, 'C': 12}, 'KS': {'C': 101, 'M': 4}, 'KY': {'E': 79, 'C': 41}, 'MI': {'E': 79, 'C': 4}, 'NE': {'C': 74, 'M': 18},
          'ND': {'C': 42, 'M': 8}, 'OR': {'P': 35}, 'SD': {'C': 50, 'M': 15}, 'TN': {'C': 65, 'E': 30}, 'TX': {'C': 252, 'M': 2}}
SPLITC = {'FL': ['Gulf'], 'ID': ['Idaho'], 'NE': ['Cherry'], 'ND': ['Dunn', 'McKenzie', 'Sioux'], 'OR': ['Malheur'], 'SD': ['Stanley'], 'AK': ['Aleutians West']}
for st in ids50:
    got = {k: len(v) for k, v in zones[st].items()}
    assert got == COUNTS.get(st, got) and (st in COUNTS or len(got) == 1), (st, got)
    assert [n for n, _ in split[st]] == SPLITC.get(st, []), (st, split[st])
DATA = {st: {'zones': {k: sorted(v) for k, v in sorted(zones[st].items(), key=lambda t: -len(t[1]))}, 'split': [n for n, _ in split[st]]} for st in sorted(ids50)}
(ROOT / 'scripts/data/time-zones.json').write_text(json.dumps(DATA, indent=1, ensure_ascii=False) + '\n', encoding='utf-8')

DOT = {f['properties']['zone'][0]: shape(f['geometry']).buffer(0) for f in json.load(open(SRC / 'tz/dot.json'))['features'] if f['properties']['zone'] in Z.values()}
CO = {}
for sr in shapefile.Reader(str(SRC / 'cb_2025_us_county_5m/cb_2025_us_county_5m.shp')).shapeRecords():
    if sr.record['STUSPS'] in COUNTS: CO[sr.record['GEOID']] = (sr.record['STUSPS'], sr.record['NAME'], shape(sr.shape.__geo_interface__).buffer(0))
def polys(g): return [p for p in ([g] if g.geom_type == 'Polygon' else getattr(g, 'geoms', [])) if p.geom_type == 'Polygon']
def parts(st):
    """[(county, zone, geometry)] with a county cut by a line given as two."""
    out = []
    for gid, (s, n, g) in CO.items():
        if s != st: continue
        z = NORM.get(CZ[gid][2], CZ[gid][2]) if (s, n) != ('TX', 'Culberson') else 'C'
        if len(z) == 1: out.append((n, z, g)); continue
        # The two sources draw the same border a little apart: keep the large pieces, no slivers.
        thick = lambda q: unary_union([p for p in polys(q.buffer(-.012).buffer(.0125).intersection(g)) if p.area > .02 * g.area])
        b = thick(g.difference(DOT[z[0]])); a = thick(g.difference(b)); b = unary_union([p for p in polys(g.difference(a)) if p.area > .02 * g.area]); a = g.difference(b)
        assert min(a.area, b.area) > .01 * g.area, (st, n, a.area / g.area)
        out += [(n, z[0], a), (n, z[1], b)]
    assert len({n for n, _, _ in out}) == sum(COUNTS[st].values()) + len(SPLITC.get(st, [])), st
    return out

def path(g, nd=1):
    return ''.join('M' + 'L'.join(f'{x:.{nd}f},{y:.{nd}f}' for x, y in r.coords[:-1]) + 'Z' for p in polys(g) for r in [p.exterior, *p.interiors] if len(r.coords) > 3)

# ---- the country, on the site's own outlines ----
def conic(lon0, clon, clat, p1, p2, k, tx, ty):
    a, b = math.radians(p1), math.radians(p2); n = (math.sin(a) + math.sin(b)) / 2; C = math.cos(a) ** 2 + 2 * n * math.sin(a); r0 = math.sqrt(C) / n
    def raw(lo, la):
        r = math.sqrt(C - 2 * n * math.sin(math.radians(la))) / n; t = n * math.radians(lo); return r * math.sin(t), r0 - r * math.cos(t)
    cx, cy = raw(clon, clat)
    def one(lo, la):
        x, y = raw((lo + lon0 + 540) % 360 - 180, la); return tx + k * (x - cx), ty - k * (y - cy)
    return lambda x, y, z=None: tuple(zip(*[one(a, b) for a, b in zip(x, y)])) if hasattr(x, '__iter__') else one(x, y)
K = 1300
LOWER = conic(96, -.6, 38.7, 29.5, 45.5, K, 487.5, 305)
AKP = conic(154, -2, 58.5, 55, 65, K * .35, 487.5 - .307 * K, 305 + .201 * K)
_, PATHS = us_paths()
WHOLE = {u: unary_union([Polygon([(float(a), float(b)) for a, b in re.findall(r'(-?[\d.]+),(-?[\d.]+)', part)]).buffer(0) for part in re.findall(r'M[^M]*', d) if len(re.findall(r',', part)) > 3]) for u, d in PATHS.items()}
COLORED = collections.defaultdict(list); REST = {}
for u, g in WHOLE.items():
    main = next(iter(DATA[u]['zones']))
    if u in COUNTS:
        by = collections.defaultdict(list)
        for _, z, c in parts(u): by[z].append(transform(LOWER, c).buffer(0))
        minor = {z: unary_union(v).buffer(.35).intersection(g) for z, v in by.items() if z != main}
        rest = g
        for z, m in minor.items(): COLORED[z].append(m); rest = rest.difference(m)
        COLORED[main].append(rest); REST[u] = rest
    elif u == 'AK':
        x = AKP(-169.5, 52.8)[0]
        w = g.intersection(box(-1e4, -1e4, x, 1e4)).intersection(box(-1e4, AKP(-175, 54.2)[1], 1e4, 1e4)); COLORED['H'].append(w); COLORED['A'].append(g.difference(w))
    else: COLORED[main].append(g)
ZG = {z: unary_union([p.buffer(.25) for p in v]).simplify(.18) for z, v in COLORED.items()}
ZG = {z: unary_union([p for p in polys(g) if p.area > .15]) for z, g in ZG.items()}
T = {'en': ('Time zone map of the United States', {'E': 'Eastern', 'C': 'Central', 'M': 'Mountain', 'P': 'Pacific', 'A': 'Alaska', 'H': 'Hawaii'}, {'E': 'noon', 'C': '11 a.m.', 'M': '10 a.m.', 'P': '9 a.m.', 'A': '8 a.m.', 'H': '7 a.m.'},
            '* No daylight saving time. In summer, Arizona shows the same time as Pacific, and Hawaii is one hour further behind.'),
     'fr': ('Carte des fuseaux horaires des États-Unis', {'E': 'Est', 'C': 'Central', 'M': 'Montagne', 'P': 'Pacifique', 'A': 'Alaska', 'H': 'Hawaï'}, {'E': 'midi', 'C': '11 h', 'M': '10 h', 'P': '9 h', 'A': '8 h', 'H': '7 h'},
            "* Pas d'heure d'été. En été, l'Arizona a la même heure que le Pacifique, et Hawaï une heure de retard de plus."),
     'es': ('Mapa de zonas horarias de Estados Unidos', {'E': 'Este', 'C': 'Central', 'M': 'Montaña', 'P': 'Pacífico', 'A': 'Alaska', 'H': 'Hawái'}, {'E': '12:00', 'C': '11:00', 'M': '10:00', 'P': '9:00', 'A': '8:00', 'H': '7:00'},
            '* Sin horario de verano. En verano, Arizona tiene la misma hora que el Pacífico y Hawái se retrasa una hora más.')}
OUTSIDE = {'VT': (800, 72, 'end'), 'NH': (822, 48, 'end'), 'MA': (958, 158, 'start'), 'RI': (958, 184, 'start'), 'CT': (958, 210, 'start'), 'NJ': (958, 242, 'start'), 'DE': (958, 268, 'start'), 'MD': (958, 294, 'start')}
X0, Y0, VW, VH = -14, -62, 1068, 690
HEAD = {'P': (88, -28), 'M': (268, -28), 'C': (520, -28), 'E': (890, -28), 'A': (60, 440), 'H': (266, 499)}
for l, (title, nm, clock, foot) in T.items():
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{X0} {Y0} {VW} {VH}" font-family="Inter, Arial, Helvetica, sans-serif" role="img" aria-labelledby="t"><title id="t">{esc(title)}</title>', f'<rect x="{X0}" y="{Y0}" width="{VW}" height="{VH}" fill="#FFFFFF"/>']
    o += [f'<path d="{path(ZG[z])}" fill="{FILL[z]}" stroke="{LINE}" stroke-width="2.4" stroke-linejoin="round"/>' for z in 'ECMPAH']
    o.append('<g fill="none" stroke="#64748B" stroke-width=".7" stroke-linejoin="round">' + ''.join(f'<path d="{rd(PATHS[u], 1)}"/>' for u in sorted(PATHS)) + '</g>')
    tx = []
    for z, (x, y) in HEAD.items():
        w = 110
        tx.append(f'<rect x="{x - w / 2:.0f}" y="{y - 21}" width="{w:.0f}" height="46" rx="8" fill="{FILL[z]}" stroke="{LINE}" stroke-width="1"/><text x="{x}" y="{y - 3}" text-anchor="middle" font-size="15" font-weight="800">{nm[z]}</text><text x="{x}" y="{y + 16}" text-anchor="middle" font-size="14" font-weight="600">{clock[z]}</text>')
    for u, g in WHOLE.items():
        big = max(polys(REST.get(u, g)), key=lambda p: p.area); t = u + ('*' if u in ('AZ', 'HI') else '')
        if u in OUTSIDE:
            lx, ly, a = OUTSIDE[u]; p = big.representative_point()
            tx.append(f'<path d="M{p.x:.1f},{p.y:.1f}L{lx + (3 if a == "end" else -3)},{ly - 4}" stroke="#475569" stroke-width=".7" fill="none"/><text x="{lx}" y="{ly}" text-anchor="{a}" font-size="13" font-weight="700">{t}</text>'); continue
        if u == 'HI': b = g.bounds; tx.append(f'<text x="{b[2] + 6:.0f}" y="{b[3] - 4:.0f}" font-size="13" font-weight="700">{t}</text>'); continue
        fs, x, y, _ = fit_label(big, [[t]], 15, (), 5, .62); tx.append(f'<text x="{x:.1f}" y="{y + fs * .35:.1f}" text-anchor="middle" font-size="{fs:.1f}" font-weight="700">{t}</text>')
    o.append('<g fill="#0F2147">' + ''.join(tx) + f'<text x="{X0 + 12}" y="{Y0 + VH - 12}" font-size="12">{esc(foot)}</text></g><text x="{X0 + VW - 10}" y="{Y0 + VH - 12}" text-anchor="end" font-size="10" fill="#64748B">statedoku.com</text></svg>')
    (ROOT / f'img/maps/us/us-time-zone-map-{l}.svg').write_text('\n'.join(o) + '\n', encoding='utf-8')

# ---- the split states, county by county ----
OUT = ROOT / 'img/maps/time-zones'; OUT.mkdir(parents=True, exist_ok=True)
CITY = {'FL': [('Pensacola', -87.2169, 30.4213), ('Panama City', -85.6602, 30.1588), ('Tallahassee', -84.2807, 30.4383), ('Jacksonville', -81.6557, 30.3322), ('Orlando', -81.3789, 28.5384), ('Tampa', -82.4572, 27.9506), ('Miami', -80.1918, 25.7617)],
        'ID': [('Boise', -116.2023, 43.6150), ("Coeur d'Alene", -116.7805, 47.6777), ('Lewiston', -117.0177, 46.4165), ('Idaho Falls', -112.0341, 43.4917), ('Pocatello', -112.4455, 42.8713)],
        'IN': [('Indianapolis', -86.1581, 39.7684), ('Gary', -87.3464, 41.5934), ('Evansville', -87.5711, 37.9716), ('Fort Wayne', -85.1394, 41.0793), ('South Bend', -86.2520, 41.6764)],
        'KS': [('Topeka', -95.6752, 39.0473), ('Wichita', -97.3301, 37.6872), ('Goodland', -101.7102, 39.3508), ('Dodge City', -100.0171, 37.7528), ('Kansas City', -94.6275, 39.1141)],
        'KY': [('Louisville', -85.7585, 38.2527), ('Lexington', -84.5037, 38.0406), ('Bowling Green', -86.4436, 36.9685), ('Paducah', -88.6000, 37.0834), ('Owensboro', -87.1112, 37.7719), ('Pikeville', -82.5188, 37.4793)],
        'MI': [('Lansing', -84.5555, 42.7325), ('Detroit', -83.0458, 42.3314), ('Grand Rapids', -85.6681, 42.9634), ('Marquette', -87.3954, 46.5436), ('Iron Mountain', -88.0660, 45.8202), ('Ironwood', -90.1710, 46.4547)],
        'NE': [('Lincoln', -96.7026, 40.8136), ('Omaha', -95.9345, 41.2565), ('North Platte', -100.7654, 41.1239), ('Scottsbluff', -103.6672, 41.8666), ('Ogallala', -101.7196, 41.1281)],
        'ND': [('Bismarck', -100.7837, 46.8083), ('Fargo', -96.7898, 46.8772), ('Minot', -101.2923, 48.2330), ('Dickinson', -102.7896, 46.8792), ('Williston', -103.6180, 48.1470)],
        'OR': [('Salem', -123.0351, 44.9429), ('Portland', -122.6784, 45.5152), ('Bend', -121.3153, 44.0582), ('Ontario', -116.9629, 44.0266), ('Eugene', -123.0868, 44.0521)],
        'SD': [('Pierre', -100.3510, 44.3683), ('Sioux Falls', -96.7311, 43.5446), ('Rapid City', -103.2310, 44.0805), ('Aberdeen', -98.4865, 45.4647)],
        'TN': [('Nashville', -86.7816, 36.1627), ('Memphis', -90.0490, 35.1495), ('Knoxville', -83.9207, 35.9606), ('Chattanooga', -85.3097, 35.0456)],
        'TX': [('Austin', -97.7431, 30.2672), ('Houston', -95.3698, 29.7604), ('Dallas', -96.7970, 32.7767), ('San Antonio', -98.4936, 29.4241), ('El Paso', -106.4850, 31.7619), ('Midland', -102.0779, 31.9973), ('Amarillo', -101.8313, 35.2220)]}
def albers(g):
    x0, y0, x1, y1 = g.bounds; a, b = math.radians(y0 + (y1 - y0) / 6), math.radians(y1 - (y1 - y0) / 6)
    n = (math.sin(a) + math.sin(b)) / 2; C = math.cos(a) ** 2 + 2 * n * math.sin(a); r0 = math.sqrt(C - 2 * n * math.sin(math.radians((y0 + y1) / 2))) / n; lo0 = math.radians((x0 + x1) / 2)
    def one(lo, la): r = math.sqrt(C - 2 * n * math.sin(math.radians(la))) / n; t = n * (math.radians(lo) - lo0); return r * math.sin(t), -(r0 - r * math.cos(t))
    return lambda x, y, z=None: tuple(zip(*[one(a, b) for a, b in zip(x, y)])) if hasattr(x, '__iter__') else one(x, y)
NAMES = {s['id']: s['names'] for s in STATES}; size = 0
for u in COUNTS:
    ps = parts(u); full = unary_union([g for _, _, g in ps]); pr = albers(full); gp = transform(pr, full); x0, y0, x1, y1 = gp.bounds
    k = min(1100 / (x1 - x0), 800 / (y1 - y0)); w, h = round((x1 - x0) * k + 60), round((y1 - y0) * k + 120)
    fit = lambda x, y, z=None: ([30 + (a - x0) * k for a in x], [84 + (b - y0) * k for b in y]) if hasattr(x, '__iter__') else (30 + (x - x0) * k, 84 + (y - y0) * k)
    Q = lambda g: transform(fit, transform(pr, g)).buffer(0)
    name = NAMES[u]['en']; slug = name.lower().replace(' ', '-'); order = list(DATA[u]['zones']) + [z for z in {z for _, z, _ in ps} if z not in DATA[u]['zones']]
    for lang in ('en', 'es'):
        nm = NAMES[u][lang]
        o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" font-family="Inter, Arial, Helvetica, sans-serif" role="img" aria-labelledby="t"><title id="t">{esc(f'Zonas horarias de {nm}' if lang == 'es' else f'{nm} time zone map')}</title><rect width="{w}" height="{h}" fill="#FFFFFF"/>']
        x = 30
        for z in order:
            t = 'Hora ' + {'E': 'del Este', 'C': 'Central', 'M': 'de la Montaña', 'P': 'del Pacífico'}[z] if lang == 'es' else f'{Z[z]} Time'; o.append(f'<rect x="{x}" y="22" width="26" height="26" rx="5" fill="{FILL[z]}" stroke="{LINE}"/><text x="{x + 36}" y="42" font-size="21" font-weight="700" fill="{LINE}">{t}</text>'); x += 36 + len(t) * 12 + 34
        drawn = [(n, z, Q(g).simplify(.3)) for n, z, g in ps]
        o.append('<g stroke="#94A3B8" stroke-width=".8" stroke-linejoin="round">' + ''.join(f'<path d="{path(g)}" fill="{FILL[z]}"/>' for _, z, g in drawn) + '</g>')
        by = {z: unary_union([Q(g).buffer(.3) for _, zz, g in ps if zz == z]) for z in order}
        line = by[order[0]].boundary.intersection(by[order[1]].buffer(1))
        segs = [s for s in ([line] if line.geom_type == 'LineString' else line.geoms) if s.geom_type == 'LineString' and s.length > .5]
        o.append(f'<path d="{path(unary_union(list(by.values())))}" fill="none" stroke="{LINE}" stroke-width="1.6"/><path d="{"".join("M" + "L".join(f"{a:.1f},{b:.1f}" for a, b in s.coords) for s in segs)}" fill="none" stroke="#B91C1C" stroke-width="4" stroke-linecap="round"/>')
        taken, ct = [], []
        for n, lo, la in CITY[u]:
            a, b = fit(*pr(lo, la)); wd = len(n) * 9.2
            assert any(g.contains(Point(lo, la)) for _, _, g in ps), (u, n)
            right = a + 9 + wd < w - 6; q = (a + 8, b - 9, a + 9 + wd, b + 8) if right else (a - 9 - wd, b - 9, a - 8, b + 8); taken += [q, (a - 6, b - 6, a + 6, b + 6)]
            ct.append(f'<circle cx="{a:.1f}" cy="{b:.1f}" r="4.5" fill="{LINE}"/><text x="{a + (9 if right else -9):.1f}" y="{b + 5.5:.1f}" text-anchor="{"start" if right else "end"}" font-size="16" font-weight="700" fill="{LINE}" stroke="#FFFFFF" stroke-width="3.5" paint-order="stroke">{esc(n)}</text>')
        seen = set()
        for n, z, g in sorted(drawn, key=lambda t: -t[2].area):
            if n in seen: continue
            seen.add(n); m = max(polys(g), key=lambda p: p.area); r = fit_label(m, [[n]] + ([n.split(' ', 1)] if ' ' in n else []), 11, taken, 5, .58)
            if r: fs, a, b, ls = r; ct.insert(0, ''.join(f'<text x="{a:.1f}" y="{b + fs * (.35 + j - (len(ls) - 1) / 2):.1f}" text-anchor="middle" font-size="{fs:.1f}" fill="#334155">{esc(t)}</text>' for j, t in enumerate(ls)))
        o.append(''.join(ct) + f'<text x="{w - 12}" y="{h - 12}" text-anchor="end" font-size="13" fill="#64748B">statedoku.com · {'datos' if lang == 'es' else 'data'}: NWS, US DOT</text></svg>')
        f = OUT / f'{slug}-time-zone-map-{lang}.svg'; f.write_text('\n'.join(o) + '\n', encoding='utf-8'); size += f.stat().st_size; DATA[u]['size'] = [w, h]
(ROOT / 'scripts/data/time-zones.json').write_text(json.dumps(DATA, indent=1, ensure_ascii=False) + '\n', encoding='utf-8')
print('3 country maps, 12 states x 2 languages', round(size / 1024), 'KB;', sum(len(v) > 1 for v in zones.values()) , 'states with whole counties on two zones;', {u: d['split'] for u, d in DATA.items() if d['split']})
