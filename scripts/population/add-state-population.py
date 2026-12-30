#!/usr/bin/env python3
"""Puts the latest Census estimate and the state's two maps on the 50 English and
50 Spanish state pages. Idempotent, two marked sections:

  <!-- state-map -->         right after the quick stats: the map, the county map,
                             how many counties, the largest counties and cities
  <!-- state-population -->  before the elections: population, rank, change,
                             births, deaths and moves, the last seven Julys

and refreshes the "Population" quick stat, the population FAQ answer (visible and
JSON-LD, English pages) and the "population X million" of the descriptions.
Data: popdata.py and scripts/data/state-maps.json (build-state-maps.py).

    python3 scripts/population/add-state-population.py
"""
import html, json, re, struct, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from popdata import *

# The site's Spanish pages use these names; every other city keeps its English one.
ES_CITY = {'New York': 'Nueva York', 'New Orleans': 'Nueva Orleans', 'Philadelphia': 'Filadelfia'}

STATES = json.loads((ROOT / 'data/states.json').read_text(encoding='utf-8'))
MAPS = json.loads((ROOT / 'scripts/data/state-maps.json').read_text(encoding='utf-8'))
esc = html.escape
NB = '\u00a0'
ORD = lambda n: f'{n}{"th" if 10 <= n % 100 <= 20 else {1: "st", 2: "nd", 3: "rd"}.get(n % 10, "th")}'
def N(v, l): s = f'{abs(v):,}'; return s if l == 'en' else s.replace(',', '.')
def PC(v, l, nd=2): s = f'{abs(v):.{nd}f}'; return s + '%' if l == 'en' else s.replace('.', ',') + NB + '%'
def MIL(v, l):
    s = f'{v / 1e6:.1f}'; return f'{s} million' if l == 'en' else s.replace('.', ',') + ' millones' if v >= 1e6 else N(round(v, -3), l) + ' habitantes'
def AND(xs, l):
    a = ' and ' if l == 'en' else ' y '
    return xs[0] if len(xs) == 1 else ', '.join(xs[:-1]) + a + xs[-1]
# Places that are towns or townships in law are not in the Census list of cities.
TOWNS = set('CT ME MA MI MN NH NJ NY PA RI VT WI'.split())
SPECIAL = {
    'AK': ('Alaska has no counties. It is divided into 30 boroughs and census areas, which the Census Bureau counts as county equivalents.',
           'Alaska no tiene condados. Se divide en 30 boroughs y áreas censales, que la Oficina del Censo trata como equivalentes a condados.'),
    'CT': ('Connecticut has eight historic counties, but they have had no government since 1960. The map shows the nine planning regions the Census Bureau now uses in their place.',
           'Connecticut tiene ocho condados históricos, sin gobierno propio desde 1960. El mapa muestra las nueve regiones de planificación que la Oficina del Censo usa hoy en su lugar.'),
    'LA': ('Louisiana has 64 parishes, its name for counties.', 'Luisiana tiene 64 parroquias («parishes»), el nombre que da a sus condados.'),
    'MD': ('Maryland has 23 counties and one independent city, Baltimore, which belongs to no county.', 'Maryland tiene 23 condados y una ciudad independiente, Baltimore, que no pertenece a ningún condado.'),
    'MO': ('Missouri has 114 counties and one independent city, St. Louis, which belongs to no county.', 'Misuri tiene 114 condados y una ciudad independiente, St. Louis, que no pertenece a ningún condado.'),
    'NV': ('Nevada has 16 counties and one independent city, Carson City, the capital.', 'Nevada tiene 16 condados y una ciudad independiente, Carson City, la capital.'),
    'VA': ('Virginia has 95 counties and 38 independent cities, which belong to no county.', 'Virginia tiene 95 condados y 38 ciudades independientes, que no pertenecen a ningún condado.'),
}
assert {u for u, f in MAPS.items() if set(f['kinds']) != {'county'}} | {'NV'} == set(SPECIAL)

def map_section(s, l):
    u, en, name = s['id'], s['names']['en'], s['names'][l]
    slug = en.lower().replace(' ', '-'); f = MAPS[u]; n = f['counties']; i = l == 'es'
    svg = (ROOT / f'img/maps/states/{slug}-map.svg').read_text(encoding='utf-8')
    w, h = re.search(r'viewBox="0 0 (\d+) (\d+)"', svg).groups()
    counties = {'AK': ('borough and census area', 'boroughs y áreas censales'), 'CT': ('planning region', 'regiones de planificación'), 'LA': ('parish', 'parroquias')}.get(u, ('county', 'condados'))[i]
    first = SPECIAL[u][i] if u in SPECIAL else (f'{name} tiene {n} condados.' if i else f'{name} has {n} counties.')
    tc = [(a.replace(' Planning Region', ' region' if not i else ''), p) for a, p in f['top_counties'][:3]]
    if i: tc = [(re.sub(r' (County|Parish|Borough|Municipality|city)$', '', a), p) for a, p in tc]
    else: tc = [(re.sub(r' city$', '', a) + (' (independent city)' if a.endswith(' city') else ''), p) for a, p in tc]
    cs = f['cities'][:5]
    if i:
        t = f'{first} Los más poblados son {AND([f"{esc(a)} ({N(p, l)} habitantes en 2025)" if k == 0 else f"{esc(a)} ({N(p, l)})" for k, (a, p) in enumerate(tc)], l)}.' if u not in ('LA', 'CT', 'AK') else f'{first} Las divisiones más pobladas son {AND([f"{esc(a)} ({N(p, l)} habitantes en 2025)" if k == 0 else f"{esc(a)} ({N(p, l)})" for k, (a, p) in enumerate(tc)], l)}.'
        c = f'La ciudad más grande es {esc(ES_CITY.get(cs[0][0], cs[0][0]))}, con {N(cs[0][1], l)} habitantes en 2025' + (f', seguida de {AND([f"{esc(ES_CITY.get(a, a))} ({N(p, l)})" for a, p in cs[1:]], l)}.' if len(cs) > 1 else '.')
        if u == 'HI': c = f'Honolulu, con {N(cs[0][1], l)} habitantes en 2025, es la única localidad de Hawái con estimación anual del Censo.'
        note = ' Los «towns» y «townships», que en este estado no son ciudades en sentido legal, no se cuentan aquí.' if u in TOWNS else ''
        H, alt, alt2, sm = f'Mapa de {name}', f'Mapa de {name}: capital {s["capital"]}, ciudades principales, condados y estados vecinos', f'Mapa de los condados de {name} con sus nombres', f'Mapa de {counties} de {name} con los nombres'
        lic, dl, src = 'Mapa de uso libre con crédito a statedoku.com', 'Descargar', 'Fuente: Oficina del Censo de EE.UU., límites de 2025 y estimaciones de julio de 2025.'
        ll, usm, usn = '/es/learn/mapa-de-estados-unidos/#licencia', '/es/learn/mapa-de-estados-unidos/', 'Mapa de Estados Unidos'
        star = 'La estrella roja marca la capital.'
    else:
        t = f'{first} The largest by population {"are" if len(tc) > 1 else "is"} {AND([f"{esc(a)} ({N(p, l)} residents in 2025)" if k == 0 else f"{esc(a)} ({N(p, l)})" for k, (a, p) in enumerate(tc)], l)}.'
        c = f'The largest city is {esc(cs[0][0])}, with {N(cs[0][1], l)} residents in 2025' + (f', followed by {AND([f"{esc(ES_CITY.get(a, a) if l == 'es' else a)} ({N(p, l)})" for a, p in cs[1:]], l)}.' if len(cs) > 1 else '.')
        if u == 'HI': c = f'Honolulu, with {N(cs[0][1], l)} residents in 2025, is the only place in Hawaii with a yearly Census estimate.'
        note = ' Towns and townships, which are not cities in law here, are left out of this list.' if u in TOWNS else ''
        H, alt, alt2, sm = f'Map of {name}', f'Map of {name} showing its capital, {s["capital"]}, main cities, county lines and neighboring states', f'{name} {counties} map with names', f'{name} {counties} map, with names'
        lic, dl, src = 'Free to use with credit to statedoku.com', 'Download', 'Source: US Census Bureau, 2025 boundaries and July 2025 estimates.'
        ll, usm, usn = '/learn/us-map/#license', '/learn/us-map/', 'Map of the United States'
        star = 'The red star marks the capital.'
    base = f'/img/maps/states/{slug}'
    A = 'font-weight:700;color:var(--navy);'
    # Licence metadata for image search (the "Licensable" badge), as on /learn/us-map/:
    # "florida map" and "texas map" are the largest demand the state pages serve, and
    # that demand is mostly image results. Sizes are read from the files.
    pw, ph = struct.unpack('>II', (ROOT / f'img/maps/states/{slug}-map.png').read_bytes()[16:24])
    S = 'https://statedoku.com'
    who = {'license': S + ll, 'acquireLicensePage': S + ll, 'creditText': 'Statedoku', 'copyrightNotice': 'Statedoku', 'creator': {'@type': 'Organization', 'name': 'Statedoku', 'url': S + '/'}}
    ld = json.dumps([{'@context': 'https://schema.org', '@type': 'ImageObject', 'contentUrl': f'{S}{base}-map.png', 'name': H, 'description': alt, 'width': pw, 'height': ph, **who},
                     {'@context': 'https://schema.org', '@type': 'ImageObject', 'contentUrl': f'{S}{base}-county-map.svg', 'name': sm, 'description': alt2, 'width': int(w), 'height': int(h), **who}], ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    return f'''<!-- state-map -->
    <script type="application/ld+json">{ld}</script>
    <h2 id="map">{esc(H)}</h2>
    <figure style="margin:0 0 14px;"><a href="{base}-map.svg"><img src="{base}-map.png" width="{w}" height="{h}" alt="{esc(alt)}" loading="lazy" decoding="async" style="display:block;width:100%;height:auto;border:1px solid var(--border);border-radius:10px;"></a>
      <figcaption style="font-size:.85rem;color:var(--text-2);margin-top:6px;">{star} <a href="{ll}" style="color:var(--text-2);">{lic}</a>. {dl}: <a href="{base}-map.png" download style="{A}">PNG</a>, <a href="{base}-map.svg" download style="{A}">SVG</a>.</figcaption></figure>
    <p style="margin:0 0 14px;line-height:1.7;">{t} {c}{note}</p>
    <details style="border:1px solid var(--border);border-radius:8px;margin:0 0 12px;padding:10px 14px;"><summary style="cursor:pointer;font-weight:700;color:var(--navy);">{esc(sm)}</summary><a href="{base}-county-map.svg"><img src="{base}-county-map.svg" width="{w}" height="{h}" alt="{esc(alt2)}" loading="lazy" decoding="async" style="display:block;width:100%;height:auto;margin-top:10px;"></a><p style="font-size:.85rem;margin:8px 0 0;">{dl}: <a href="{base}-county-map.png" download style="{A}">PNG</a>, <a href="{base}-county-map.svg" download style="{A}">SVG</a></p></details>
    <p style="font-size:.85rem;color:var(--text-2);margin:0 0 14px;">{src} <a href="{usm}">{usn}</a>.</p>
    <!-- /state-map -->
    '''

def pop_section(s, l):
    u, en, name = s['id'], s['names']['en'], s['names'][l]; v = P[en]; i = l == 'es'
    r, up = RANK[en], v['chg'] > 0
    d = DELTA['last'].get(en, 0); seats = SEATS20[en]
    if i:
        pos = 'el estado más poblado del país' if r == 1 else 'el menos poblado de los 50' if r == 50 else f'el {r}.º estado más poblado de los 50'
        a = f'<strong>{name} tenía {N(v["pop"][YEAR], l)} habitantes el 1 de julio de 2026</strong>, según la Oficina del Censo: es {pos}. Son {N(v["chg"], l)} {"más" if up else "menos"} que un año antes ({"+" if up else "-"}{PC(v["pct"], l)}), y {PC(v["since"], l, 1)} {"más" if v["since"] > 0 else "menos"} que en abril de 2020.'
        nat = f'{N(v["births"], l)} nacimientos y {N(v["deaths"], l)} muertes'
        dm = f'{"llegaron" if v["dom"] > 0 else "se fueron"} {N(v["dom"], l)} personas más {"de otros estados que las que se fueron" if v["dom"] > 0 else "a otros estados que las que llegaron"}'
        im = f'el saldo con el extranjero fue de {"+" if v["intl"] > 0 else "-"}{N(v["intl"], l)}'
        b = f'En ese año hubo {nat}; {dm}, y {im}.'
        c = f'{name} tiene {seats} {"escaño" if seats == 1 else "escaños"} en la Cámara de Representantes hasta las elecciones de 2032.'
        H = f'Población de {name} en 2026'; th = ('Julio', 'Habitantes', 'Cambio'); lk = f'<a href="/es/learn/estados-mas-poblados/">Los 50 estados por población</a>'
    else:
        pos = 'the most populous state' if r == 1 else 'the least populous of the 50 states' if r == 50 else f'the {ORD(r)} most populous of the 50 states'
        a = f'<strong>{name} had {N(v["pop"][YEAR], l)} residents on July 1, 2026</strong>, according to the Census Bureau, which makes it {pos}. That is {N(v["chg"], l)} {"more" if up else "fewer"} than a year earlier ({"+" if up else "-"}{PC(v["pct"], l)}) and {PC(v["since"], l, 1)} {"more" if v["since"] > 0 else "fewer"} than in April 2020.'
        b = f'Over that year there were {N(v["births"], l)} births and {N(v["deaths"], l)} deaths. The state {"gained" if v["dom"] > 0 else "lost"} {N(v["dom"], l)} people in moves to and from other states, and {"gained" if v["intl"] > 0 else "lost"} {N(v["intl"], l)} in moves to and from other countries.'
        c = f'{name} has {seats} House {"seat" if seats == 1 else "seats"} until the 2032 elections.' + (f' At last year\'s pace it would {"gain" if d > 0 else "lose"} {["", "one", "two", "three"][abs(d)]}: see <a href="/learn/2030-census-house-seats-projection/">the 2030 projection</a>.' if d else '')
        H = f'Population of {name} in 2026'; th = ('July', 'Residents', 'Change'); lk = '<a href="/learn/states-by-population/">All 50 states by population</a>' + (', <a href="/learn/states-losing-population/">states losing population</a>' if not up else '')
    if round(abs(v['since']), 1) == 0: raise SystemExit(en)
    rows = ''.join(f'<tr><td>{y}</td><td>{N(v["pop"][y], l)}</td><td>' + ('' if y == 2020 else ('+' if v['pop'][y] > v['pop'][y - 1] else '-') + N(v['pop'][y] - v['pop'][y - 1], l)) + '</td></tr>' for y in range(YEAR, 2019, -1))
    return f'''<!-- state-population -->
    <h2 id="population">{esc(H)}</h2>
    <p style="margin:0 0 14px;line-height:1.7;">{a}</p>
    <p style="margin:0 0 14px;line-height:1.7;">{b} {c}</p>
    <table class="tbl em-vt"><thead><tr><th>{th[0]}</th><th>{th[1]}</th><th>{th[2]}</th></tr></thead><tbody>{rows}</tbody></table>
    <p style="font-size:.85rem;color:var(--text-2);">{"Fuente: Oficina del Censo, estimaciones publicadas en diciembre de 2026" if i else "Source: Census Bureau estimates released in December 2026"}. {lk}.</p>
    <!-- /state-population -->
    '''

done = 0
for l, d in (('en', 'states'), ('es', 'es/states')):
    for s in STATES:
        en = s['names']['en']; f = ROOT / d / en.lower().replace(' ', '-') / 'index.html'
        t = f.read_text(encoding='utf-8'); v = P[en]['pop'][YEAR]
        for m in ('state-map', 'state-population'):
            t = re.sub(rf'<!-- {m} -->.*?<!-- /{m} -->\s*', '', t, flags=re.S)
        # quick stat
        lab = 'Population' if l == 'en' else 'Población'
        t, k = re.subn(rf'(<div class="qs-card"><div class="label">{lab})[^<]*(</div><div class="value">)[^<]*', lambda m: f'{m.group(1)} ({YEAR}){m.group(2)}{N(v, l)}', t); assert k == 1, (f, 'stat', k)
        # the map goes after the quick stats
        h = t.index('<div class="quick-stats">'); e = re.compile(r'\n\s*</div>\n(?!\s*<div class="qs-card">)').search(t, h).end()
        t = t[:e] + '\n    ' + map_section(s, l) .rstrip(' ') + t[e:]
        assert t.count('<!-- state-voting -->') == 1
        t = t.replace('<!-- state-voting -->', pop_section(s, l) + '<!-- state-voting -->')
        # title and description, in the three places each is written. Two pages keep
        # theirs, which already ranks: "colorado, us" and "estadidad de wyoming".
        if (l, s['id']) not in {('en', 'CO'), ('es', 'WY')}:
            nm, cap = s['names'][l], s['capital']; pp = MIL(v, l) if v >= 1e6 else N(round(v, -3), l)
            div = {'AK': ('boroughs', 'boroughs'), 'CT': ('planning regions', 'regiones'), 'LA': ('parishes', 'parroquias')}.get(s['id'], ('counties', 'condados'))[l == 'es']
            if l == 'en':
                title = f'{nm} Map, Population {YEAR}, Capital {cap}, Facts'
                d_ = f'Map of {nm} with its {div} and cities, population of {pp} in {YEAR}, capital {cap}, statehood in {s["admitted"]}, elections and facts.'
            else:
                title = f'Mapa de {nm}, población {YEAR}, capital y datos'
                d_ = f'Mapa de {nm} con sus {div} y ciudades, población de {pp} en {YEAR}, capital {cap}, ingreso en la Unión en {s["admitted"]} y datos del estado.'
            assert len(title) <= 65 and 70 <= len(d_) <= 160, (title, d_, len(d_))
            t, k1 = re.subn(r'<title>[^<]*', lambda m: '<title>' + title, t)
            t, k2 = re.subn(r'(<meta (?:property|name)="(?:og|twitter):title" content=")[^"]*', lambda m: m.group(1) + title, t)
            t, k3 = re.subn(r'(<meta (?:name|property)="(?:og:|twitter:)?description" content=")[^"]*', lambda m: m.group(1) + d_, t)
            assert (k1, k2, k3) == (1, 2, 3), (f, k1, k2, k3)
        elif l == 'en':
            t = re.sub(r'(<meta (?:name|property)="(?:og:|twitter:)?description" content="[^"]*population )[\d.,]+ million', lambda m: m.group(1) + MIL(v, l), t)
        if l == 'en':
            seats = SEATS20[en]; r = RANK[en]
            ans = f'{en} had {N(v, l)} residents on July 1, 2026, according to the Census Bureau, the {"largest" if r == 1 else "smallest" if r == 50 else ORD(r) + " largest"} population of the 50 states. The 2020 census counted {N(RES20[en], l)}, which gives it {seats} {"seat" if seats == 1 else "seats"} in the US House of Representatives.'
            q = f'What is the population of {en}?'
            t, k1 = re.subn(re.escape(q) + r'(</summary><p[^>]*>).*?</p>', lambda m: q + m.group(1) + ans + '</p>', t)
            t, k2 = re.subn(re.escape(q) + r'("\s*,\s*"acceptedAnswer"\s*:\s*\{"@type"\s*:\s*"Answer"\s*,\s*"text"\s*:\s*")(?:[^"\\]|\\.)*', lambda m: q + m.group(1) + ans, t)
            assert k1 == 1 and k2 == 1, (f, k1, k2)
        for bad in '\u2014\u2013': assert bad not in map_section(s, l) + pop_section(s, l)
        f.write_text(t, encoding='utf-8'); done += 1
print(done, 'state pages: population', YEAR, 'and maps')
