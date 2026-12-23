#!/usr/bin/env python3
"""The whole-country maps of /learn/us-map/ and its FR and ES versions, drawn from
data/us-map.svg (the game's own map, Census outlines, Albers USA projection).

  img/maps/us/us-map-<kind>-<lang>.svg   kind: states, capitals, abbreviations
  img/maps/us/us-map-blank.svg
render-us-maps.cjs then writes the PNG and the one-page PDF of each.
    python3 scripts/maps/build-us-maps.py        (needs shapely)
"""
import html, json, math, re, sys
from pathlib import Path
from shapely.geometry import Polygon, Point
from shapely.ops import unary_union
sys.path.insert(0, str(Path(__file__).resolve().parent)); sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from maplib import fit_label, tw
from article_kit import us_paths, rd, STATES, ROOT

OUT = ROOT / 'img/maps/us'; OUT.mkdir(parents=True, exist_ok=True)
_, PATHS = us_paths()
POLY = {}
for u, d in PATHS.items():
    ps = [Polygon([(float(a), float(b)) for a, b in re.findall(r'(-?[\d.]+),(-?[\d.]+)', part)]).buffer(0) for part in re.findall(r'M[^M]*', d) if len(re.findall(r',', part)) > 3]
    POLY[u] = max((g for p in ps for g in ([p] if p.geom_type == 'Polygon' else p.geoms)), key=lambda g: g.area)

def conic(lon0, clon, clat, p1, p2, k, tx, ty):
    a, b = math.radians(p1), math.radians(p2); n = (math.sin(a) + math.sin(b)) / 2; C = math.cos(a) ** 2 + 2 * n * math.sin(a); r0 = math.sqrt(C) / n
    def raw(lo, la):
        r = math.sqrt(C - 2 * n * math.sin(math.radians(la))) / n; t = n * math.radians(lo)
        return r * math.sin(t), r0 - r * math.cos(t)
    cx, cy = raw(clon, clat)
    def f(lo, la):
        x, y = raw((lo + lon0 + 540) % 360 - 180, la); return tx + k * (x - cx), ty - k * (y - cy)
    return f
K = 1300
LOWER = conic(96, -.6, 38.7, 29.5, 45.5, K, 487.5, 305)
AK = conic(154, -2, 58.5, 55, 65, K * .35, 487.5 - .307 * K, 305 + .201 * K)
HI = conic(157, -3, 19.9, 8, 18, K, 487.5 - .205 * K, 305 + .212 * K)
CAP = {'AL': (32.3777, -86.3006), 'AK': (58.3020, -134.4104), 'AZ': (33.4481, -112.0970), 'AR': (34.7467, -92.2890), 'CA': (38.5767, -121.4936), 'CO': (39.7392, -104.9849), 'CT': (41.7640, -72.6822), 'DE': (39.1573, -75.5196),
       'FL': (30.4381, -84.2813), 'GA': (33.7490, -84.3880), 'HI': (21.3074, -157.8574), 'ID': (43.6178, -116.1996), 'IL': (39.7984, -89.6550), 'IN': (39.7686, -86.1626), 'IA': (41.5911, -93.6037), 'KS': (39.0481, -95.6780),
       'KY': (38.1867, -84.8753), 'LA': (30.4571, -91.1874), 'ME': (44.3072, -69.7817), 'MD': (38.9788, -76.4909), 'MA': (42.3582, -71.0638), 'MI': (42.7336, -84.5553), 'MN': (44.9551, -93.1022), 'MS': (32.3039, -90.1821),
       'MO': (38.5792, -92.1729), 'MT': (46.5857, -112.0184), 'NE': (40.8081, -96.6997), 'NV': (39.1639, -119.7661), 'NH': (43.2069, -71.5380), 'NJ': (40.2206, -74.7699), 'NM': (35.6822, -105.9400), 'NY': (42.6525, -73.7574),
       'NC': (35.7804, -78.6391), 'ND': (46.8208, -100.7827), 'OH': (39.9613, -82.9990), 'OK': (35.4922, -97.5033), 'OR': (44.9387, -123.0301), 'PA': (40.2644, -76.8836), 'RI': (41.8310, -71.4150), 'SC': (34.0003, -81.0333),
       'SD': (44.3673, -100.3464), 'TN': (36.1658, -86.7844), 'TX': (30.2747, -97.7404), 'UT': (40.7774, -111.8882), 'VT': (44.2624, -72.5805), 'VA': (37.5388, -77.4336), 'WA': (47.0358, -122.9049), 'WV': (38.3362, -81.6123),
       'WI': (43.0747, -89.3844), 'WY': (41.1403, -104.8202)}
XY = {u: (AK if u == 'AK' else HI if u == 'HI' else LOWER)(lo, la) for u, (la, lo) in CAP.items()}
for u, (x, y) in XY.items():   # every capital falls in its own state
    whole = unary_union([Polygon([(float(a), float(b)) for a, b in re.findall(r'(-?[\d.]+),(-?[\d.]+)', part)]).buffer(0) for part in re.findall(r'M[^M]*', PATHS[u]) if len(re.findall(r',', part)) > 3])
    assert whole.buffer(2.5).contains(Point(x, y)), (u, x, y)

# Four colors, no two neighbors alike.
from collections import defaultdict
NB = defaultdict(set); ids = sorted(POLY)
for i, a in enumerate(ids):
    for b in ids[i + 1:]:
        if POLY[a].buffer(.6).intersects(POLY[b].buffer(.6)): NB[a].add(b); NB[b].add(a)
def color(order, got):
    if not order: return got
    u = min(order, key=lambda z: (-len({got[n] for n in NB[z] if n in got}), -len(NB[z]), z))
    for c in sorted(range(4), key=lambda c: (sum(v == c for v in got.values()), c)):
        if all(got.get(n) != c for n in NB[u]):
            r = color([z for z in order if z != u], {**got, u: c})
            if r: return r
    return None
COL = color(ids, {}); PAL = ['#FCE7C8', '#D6E8F7', '#DDF0DC', '#F8D9D6']
assert all(COL[a] != COL[b] for a in ids for b in NB[a])

# Too small for their own name: written outside, with a line. x, y, anchor.
OUTSIDE = {'VT': (800, 72, 'end'), 'NH': (822, 48, 'end'), 'MA': (958, 158, 'start'), 'RI': (958, 184, 'start'), 'CT': (958, 210, 'start'), 'NJ': (958, 242, 'start'), 'DE': (958, 268, 'start'), 'MD': (958, 294, 'start')}
W0, H0, VW, VH = -14, 12, 1118, 610
CREDIT = 'statedoku.com'
TITLE = {'states': {'en': 'Map of the United States', 'fr': 'Carte des États-Unis', 'es': 'Mapa de Estados Unidos'},
         'capitals': {'en': 'United States map with capitals', 'fr': 'Carte des États-Unis avec capitales', 'es': 'Mapa de Estados Unidos con capitales'},
         'abbreviations': {'en': 'United States map with abbreviations', 'fr': 'Carte des États-Unis avec abréviations', 'es': 'Mapa de Estados Unidos con abreviaturas'},
         'blank': {'en': 'Blank map of the United States'}}
CAPNAME = lambda s, l: (s.get('capitals') or {}).get(l) or s['capital']
def split(n):
    w = n.split(' ')
    o = [[n]] + [[' '.join(w[:i]), ' '.join(w[i:])] for i in range(1, len(w))]
    if '-' in n and ' ' not in n: a, b = n.split('-', 1); o.append([a + '-', b])
    return o

def build(kind, lang):
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{W0} {H0} {VW} {VH}" font-family="Inter, Arial, Helvetica, sans-serif" role="img" aria-labelledby="t"><title id="t">{html.escape(TITLE[kind][lang])}</title>',
         f'<rect x="{W0}" y="{H0}" width="{VW}" height="{VH}" fill="#FFFFFF"/>', '<g stroke="#0F2147" stroke-width=".9" stroke-linejoin="round">']
    o += [f'<path d="{rd(PATHS[u], 1)}" fill="{"#FFFFFF" if kind == "blank" else PAL[COL[u]]}"/>' for u in ids] + ['</g>']
    tx = []
    if kind != 'blank':
        for s in STATES:
            u = s['id']; n = u if kind == 'abbreviations' else s['names'][lang]
            taken = []
            if kind == 'capitals':
                x, y = XY[u]; c = CAPNAME(s, lang)
                star = ' '.join(f'{x + (4.2 if i % 2 == 0 else 1.8) * math.sin(i * math.pi / 5):.1f},{y - (4.2 if i % 2 == 0 else 1.8) * math.cos(i * math.pi / 5):.1f}' for i in range(10))
                tx.append(f'<polygon points="{star}" fill="#DC2626"/>')
            if u in OUTSIDE:
                lx, ly, a = OUTSIDE[u]; p = POLY[u].representative_point() if kind != 'capitals' else Point(*XY[u])
                tx.append(f'<path d="M{p.x:.1f},{p.y:.1f}L{lx + (3 if a == "end" else -3)},{ly - 4}" stroke="#475569" stroke-width=".7" fill="none"/>')
                if kind == 'capitals': tx.append(f'<text x="{lx}" y="{ly}" text-anchor="{a}" font-size="10.5" font-weight="700">{html.escape(n)}<tspan fill="#B91C1C" font-weight="600">, {html.escape(c)}</tspan></text>')
                else: tx.append(f'<text x="{lx}" y="{ly}" text-anchor="{a}" font-size="12.5" font-weight="700">{html.escape(n)}</text>')
                continue
            if u == 'HI':
                bx = POLY[u].bounds
                tx.append(f'<text x="{bx[0] - 14:.0f}" y="{bx[3] + 2:.0f}" text-anchor="end" font-size="12" font-weight="700">{html.escape(n)}</text>')
                if kind == 'capitals': tx.append(f'<text x="{x + 6:.1f}" y="{y - 5:.1f}" font-size="8.5" fill="#B91C1C" font-weight="600">{html.escape(c)}</text>')
                continue
            if kind == 'capitals':
                taken.append((x - 4.5, y - 4.5, x + 4.5, y + 4.5)); done = False
                for fs in (9, 8.2, 7.4, 6.6):
                    t = tw(c, fs, .57)
                    for ax, ay, an in ((x + 6, y + fs * .35, 'start'), (x - 6, y + fs * .35, 'end'), (x, y - 6, 'middle'), (x, y + 5 + fs * .8, 'middle')):
                        q0 = ax if an == 'start' else ax - t if an == 'end' else ax - t / 2; q = (q0 - 1, ay - fs * .8, q0 + t + 1, ay + fs * .25)
                        from shapely.geometry import box as B
                        if not POLY[u].buffer(1.5).contains(B(*q)): continue
                        r = fit_label(POLY[u], split(n), 13, taken + [q], 6, .6)
                        if not r: continue
                        taken.append(q); tx.append(f'<text x="{ax:.1f}" y="{ay:.1f}" text-anchor="{an}" font-size="{fs}" fill="#B91C1C" font-weight="600">{html.escape(c)}</text>'); done = True; break
                    if done: break
                if not done:
                    taken = [(x - 4.5, y - 4.5, x + 4.5, y + 4.5)]; ax, ay, an, fs = {'AK': (x + 7, y - 5, 'start', 9), 'WV': (x, y + 9.5, 'middle', 5.6), 'WY': (x + 9, y - 6, 'end', 8.2)}.get(u, (x, y + 11, 'middle', 6.6))
                    print('  capital outside its state:', lang, u, c); t = tw(c, fs)
                    q0 = ax if an == 'start' else ax - t if an == 'end' else ax - t / 2; taken.append((q0, ay - fs * .8, q0 + t, ay + fs * .25))
                    tx.append(f'<text x="{ax:.1f}" y="{ay:.1f}" text-anchor="{an}" font-size="{fs}" fill="#B91C1C" font-weight="600">{html.escape(c)}</text>')
            r = fit_label(POLY[u], split(n), 15 if kind != 'abbreviations' else 16, taken, 4.5, .6)
            assert r, (kind, lang, u)
            fs, xm, ym, ls = r
            if fs < 6: print('  small', kind, lang, n, round(fs, 1))
            tx += [f'<text x="{xm:.1f}" y="{ym + fs * (.35 + j - (len(ls) - 1) / 2):.1f}" text-anchor="middle" font-size="{fs:.1f}" font-weight="700">{html.escape(l)}</text>' for j, l in enumerate(ls)]
    o += ['<g fill="#0F2147">'] + tx + ['</g>', f'<text x="{W0 + VW - 10}" y="{H0 + VH - 10}" text-anchor="end" font-size="10" fill="#64748B">{CREDIT}</text></svg>']
    f = OUT / (f'us-map-{kind}-{lang}.svg' if kind != 'blank' else 'us-map-blank.svg')
    f.write_text('\n'.join(o) + '\n', encoding='utf-8'); return f
fs = [build(k, l) for k in ('states', 'capitals', 'abbreviations') for l in (('en', 'fr', 'es') if k != 'abbreviations' else ('en',))] + [build('blank', 'en')]
print(len(fs), 'maps,', round(sum(f.stat().st_size for f in fs) / 1024), 'KB')
