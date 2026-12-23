#!/usr/bin/env python3
"""Traditional abbreviations and their history, from the USPS Historian's table
(scripts/data/state-abbreviations.json): the list page in three languages, the
18 "what state is XX" pages, and the abbreviation answer and quick stat of the
state pages. Idempotent.   python3 scripts/add-abbreviations.py
"""
import html, json, re
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
STATES = json.loads((ROOT / 'data/states.json').read_text(encoding='utf-8')); H = json.loads((ROOT / 'scripts/data/state-abbreviations.json').read_text(encoding='utf-8'))['states']
SRC = 'https://about.usps.com/who/profile/history/state-abbreviations.htm'; esc = html.escape
sp = lambda x: x.replace('. ', '.') if re.fullmatch(r'[A-Z]\. [A-Z]\.', x) else x      # N. H. is set N.H. today
FULL = {n for n, h in H.items() if h[2] == n}; assert sorted(FULL) == ['Alaska', 'Hawaii', 'Idaho', 'Iowa', 'Maine', 'Ohio', 'Utah']
trad = lambda n: '' if n in FULL else sp(H[n][2])
squash = lambda x: re.sub(r'[. ]', '', x).upper()
for s in STATES: assert squash(H[s['names']['en']][4]) == ('NB' if s['id'] == 'NE' else s['id']), s['id']
SAME = [s['id'] for s in STATES if trad(s['names']['en']) and squash(trad(s['names']['en'])) == s['id']]
assert sorted(SAME) == sorted('GA KY LA MD MO NH NJ NY NC PA RI SC VT VA'.split()), SAME
def AND(x, w='and'): return x[0] if len(x) == 1 else ', '.join(x[:-1]) + (',' if w == 'and' and len(x) > 2 else '') + f' {w} ' + x[-1]

# ---- the list pages ----
SPOTS = {s['id']: s['names'] for s in STATES}
L = {
 'en': dict(f='learn/state-abbreviations', th='Traditional', none='none', title='State Abbreviations: All 50 US State Codes, List and Map', desc='All 50 US state abbreviations: the two-letter postal code, the older form such as Calif. or Mass., the capital, a map, and the older forms since 1831.',
   h1='State abbreviations: all 50 US states', cap='The 50 states with their two-letter postal abbreviations.', alt='Map of the United States with the two-letter postal abbreviation of each of the 50 states', free='Free to use with credit to statedoku.com', lic='/learn/us-map/#license', dl='Download',
   h='The older abbreviations, and how they changed', p=[
     f'Before the two-letter codes, most states had a longer abbreviation with a period, such as <strong>Calif.</strong>, <strong>Mass.</strong> and <strong>Tenn.</strong> The "Traditional" column above gives the forms of the Post Office\'s 1943 guide, most of them still met in books and newspapers. That guide wrote seven names in full: {AND(sorted(FULL))}.',
     f'Fourteen of today\'s codes are simply the old abbreviation in capitals without its periods: {AND(sorted(SAME))}. Others changed meaning on the way. In the 1831 list, Ia. was Indiana and Mi. was Mississippi; today IA is Iowa and MI is Michigan.',
     'The switch took two tries in 1963. A first list, in June, still had many codes of three to five letters, such as TENN and CALIF, too long for the address line once the ZIP Code was added. The two-letter list followed in October. Only one code has changed since: Nebraska went from NB to NE in 1969, at the request of the Canadian postal administration, because NB is also New Brunswick.'],
   sm='All 50 abbreviations in 1831, 1874, 1943 and 1963', cols=('State', '1831', '1874', '1943', 'June 1963', 'Today'), src='Source'),
 'es': dict(f='es/learn/state-abbreviations', th='Tradicional', none='ninguna', title='Abreviaturas de los estados de EE.UU.: lista y mapa', desc='Las 50 abreviaturas de los estados de EE.UU.: el código postal de dos letras, la forma antigua (Calif., Mass.), la capital, un mapa y su historia desde 1831.',
   h1='Las 50 abreviaturas de los estados de EE.UU.', cap='Los 50 estados con su abreviatura postal de dos letras.', alt='Mapa de Estados Unidos con la abreviatura postal de dos letras de cada uno de los 50 estados', free='Mapa de uso libre con crédito a statedoku.com', lic='/es/learn/mapa-de-estados-unidos/#licencia', dl='Descargar',
   h='Las abreviaturas antiguas y cómo cambiaron', p=[
     f'Antes de los códigos de dos letras, la mayoría de los estados tenía una abreviatura más larga y con punto, como <strong>Calif.</strong>, <strong>Mass.</strong> o <strong>Tenn.</strong> La columna «Tradicional» recoge las formas de la guía de Correos de 1943, que en su mayoría aún aparecen en libros y periódicos. Esa guía escribía enteros siete nombres (en inglés): {AND(sorted(FULL), "y")}.',
     f'Catorce de los códigos actuales son la abreviatura antigua en mayúsculas y sin puntos: {AND(sorted(SAME), "y")}. Otras formas cambiaron de dueño: en la lista de 1831, Ia. era Indiana y Mi. era Misisipi; hoy IA es Iowa y MI es Míchigan.',
     'El cambio necesitó dos intentos en 1963. La primera lista, en junio, aún tenía muchos códigos de tres a cinco letras, como TENN o CALIF, demasiado largos para la línea de la dirección con el nuevo código ZIP. La lista de dos letras llegó en octubre. Desde entonces solo ha cambiado un código: Nebraska pasó de NB a NE en 1969, a petición del correo canadiense, porque NB también es Nuevo Brunswick.'],
   sm='Las 50 abreviaturas en 1831, 1874, 1943 y 1963', cols=('Estado', '1831', '1874', '1943', 'Junio 1963', 'Hoy'), src='Fuente'),
 'fr': dict(f='fr/learn/state-abbreviations', th='Ancienne forme', none='aucune', title='Abréviations des États américains : liste et carte', desc="Les 50 abréviations des États américains : le code postal à deux lettres, l'ancienne forme (Calif., Mass.), la capitale, une carte et leur histoire depuis 1831.",
   h1='Les 50 abréviations des États américains', cap='Les 50 États avec leur abréviation postale à deux lettres.', alt="Carte des États-Unis avec l'abréviation postale à deux lettres de chacun des 50 États", free='Carte libre de droits avec crédit à statedoku.com', lic='/fr/learn/carte-des-etats-unis/#licence', dl='Télécharger',
   h='Les anciennes abréviations et leur évolution', p=[
     f"Avant les codes à deux lettres, la plupart des États avaient une abréviation plus longue, avec un point, comme <strong>Calif.</strong>, <strong>Mass.</strong> ou <strong>Tenn.</strong> La colonne « Ancienne forme » reprend le guide postal de 1943 ; on rencontre encore la plupart de ces formes dans les livres et les journaux. Ce guide écrivait sept noms en entier (en anglais) : {AND(sorted(FULL), 'et')}.",
     f"Quatorze des codes actuels sont l'ancienne abréviation en capitales, sans les points : {AND(sorted(SAME), 'et')}. D'autres ont changé de sens : dans la liste de 1831, Ia. désignait l'Indiana et Mi. le Mississippi ; aujourd'hui IA est l'Iowa et MI le Michigan.",
     "Le changement s'est fait en deux temps en 1963. Une première liste, en juin, comptait encore beaucoup de codes de trois à cinq lettres, comme TENN ou CALIF, trop longs pour la ligne d'adresse avec le nouveau code ZIP. La liste à deux lettres a suivi en octobre. Un seul code a changé depuis : le Nebraska est passé de NB à NE en 1969, à la demande de la poste canadienne, car NB est aussi le Nouveau-Brunswick."],
   sm='Les 50 abréviations en 1831, 1874, 1943 et 1963', cols=('État', '1831', '1874', '1943', 'Juin 1963', "Aujourd'hui"), src='Source'),
}
assert H['Indiana'][0] == 'Ia.' and H['Mississippi'][0] == 'Mi.' and H['California'][3] == 'CALIF' and H['Tennessee'][3] == 'TENN'
for l, c in L.items():
    f = ROOT / c['f'] / 'index.html'; t = f.read_text(encoding='utf-8'); A = 'font-weight:700;color:var(--navy);'; col = ' : ' if l == 'fr' else ': '
    assert 70 <= len(c['desc']) <= 160 and len(c['title']) <= 62, (l, len(c['desc']), len(c['title']))
    # the old form as a column of the list
    if f'<th>{c["th"]}</th>' not in t:
        i = t.index('<table class="lt">'); j = t.index('</table>', i); tb = t[i:j]; k = 0
        def row(m):
            global k; k += 1; n = next(s['names']['en'] for s in STATES if s['id'] == m.group(2)); return f'{m.group(1)}<td>{trad(n) or c["none"]}</td>'
        tb = re.sub(r'(<td><strong>([A-Z]{2})</strong></td>)', row, tb); assert k == 50, k
        tb, k2 = re.subn(r'(<thead><tr><th>[^<]*</th><th>[^<]*</th>)', lambda m: m.group(1) + f'<th>{c["th"]}</th>', tb); assert k2 == 1
        t = t[:i] + tb + t[j:]
    b = '/img/maps/us/us-map-abbreviations-en'
    fig = f'''<!-- abbr-map --><figure style="margin:0 0 22px;"><a href="{b}.svg"><img src="{b}.png" width="2236" height="1220" alt="{esc(c['alt'])}" loading="lazy" decoding="async" style="display:block;width:100%;height:auto;border:1px solid var(--border);border-radius:10px;"></a><figcaption style="font-size:.85rem;color:var(--text-2);margin-top:6px;">{c['cap']} <a href="{c['lic']}" style="color:var(--text-2);">{c['free']}</a>. {c['dl']}{col}<a href="{b}.png" download style="{A}">PNG</a>, <a href="{b}.svg" download style="{A}">SVG</a>, <a href="{b}.pdf" download style="{A}">PDF</a>.</figcaption></figure><!-- /abbr-map -->'''
    if '<!-- abbr-map -->' in t: t = re.sub(r'<!-- abbr-map -->.*?<!-- /abbr-map -->', lambda m: fig, t, flags=re.S)
    else:
        t, k3 = re.subn(r'<div class="us-svgmap-wrap" data-us-map[^>]*></div>', lambda m: fig, t); assert k3 == 1; t = re.sub(r'<script src="/js/us-map\.js\?v=\d+" defer></script>\n?', '', t)
    dash = lambda x: sp(x) or '&nbsp;'
    rows = ''.join(f'<tr><td>{esc(s["names"][l])}</td>' + ''.join(f'<td>{dash(x)}</td>' for x in H[s["names"]["en"]][:4]) + f'<td><strong>{s["id"]}</strong></td></tr>' for s in STATES)
    hist = f'''<!-- abbr-history -->
    <h2 id="history">{c['h']}</h2>
    ''' + '\n    '.join(f'<p>{x}</p>' for x in c['p']) + f'''
    <details style="border:1px solid var(--border);border-radius:8px;margin:0 0 14px;padding:10px 14px;"><summary style="cursor:pointer;font-weight:700;color:var(--navy);">{c['sm']}</summary>
    <table class="lt"><thead><tr>{''.join(f'<th>{x}</th>' for x in c['cols'])}</tr></thead><tbody>{rows}</tbody></table></details>
    <p style="font-size:.85rem;color:var(--text-2);">{dict(en='Blank: not in that list.', es='En blanco: no figura en esa lista.', fr='Case vide : absent de cette liste.')[l]} {c['src']}{col}<a href="{SRC}" rel="noopener">USPS Historian, State Abbreviations</a>.</p>
    <!-- /abbr-history -->'''
    if '<!-- abbr-history -->' in t: t = re.sub(r'<!-- abbr-history -->.*?<!-- /abbr-history -->', lambda m: hist, t, flags=re.S)
    else: assert t.count('<div class="cta-card">') == 1; t = t.replace('<div class="cta-card">', hist + '\n\n    <div class="cta-card">')
    t = re.sub(r'<title>[^<]*', lambda m: '<title>' + c['title'], t); t = re.sub(r'(<meta (?:property|name)="(?:og|twitter):title" content=")[^"]*', lambda m: m.group(1) + c['title'], t)
    t = re.sub(r'(<meta (?:name|property)="(?:og:|twitter:)?description" content=")[^"]*', lambda m: m.group(1) + c['desc'], t); t = re.sub(r'("headline": ")[^"]*', lambda m: m.group(1) + c['title'], t, count=1)
    t, k = re.subn(r'<h1>.*?</h1>', lambda m: f'<h1>{c["h1"]}</h1>', t); assert k == 1 and not re.search('[\u2012-\u2015]', hist + fig); f.write_text(t, encoding='utf-8')

# ---- the 18 pages about one code ----
def history(n):
    h = H[n]; g = []
    for x, w in zip(h[:4], ['1831', '1874', '1943', 'June 1963']):
        x = sp(x)
        if not x: continue
        if g and g[-1][0] == x: g[-1][1].append(w)
        else: g.append([x, [w]])
    out = [f'{x if x != n else "the full name"} in {AND(w)}' for x, w in g]
    return ', '.join(out)
n18 = 0
for d in sorted((ROOT / 'learn').glob('what-state-is-*')):
    u = d.name[-2:].upper(); n = SPOTS[u]['en']; f = d / 'index.html'; t = f.read_text(encoding='utf-8')
    title = f'What State Is {u}? The {n} Abbreviation'; tt = title + (' | Statedoku' if len(title) <= 48 else '')
    old = f'The traditional abbreviation is <strong>{trad(n)}</strong>' + ('' if trad(n).endswith('.') else '.') if trad(n) else f'The Post Office guide of 1943 wrote {n} in full.'
    terr = {'FL': ' (the T stood for Territory)', 'MI': ' (the T stood for Territory)'}.get(u, '')
    hh = history(n).replace(" in 1831", " in 1831" + terr, 1)
    tail = f'{hh[:hh.rindex(", ")]}, and {u} since June 1963' if hh.endswith(f'{u} in June 1963') else f'{hh}, then {u} since October 1963'
    p = f'<!-- abbr-answer --><p><strong>The abbreviation for {n} is {u}</strong>, two capital letters with no period. {old} Post Office lists show {tail} (<a href="{SRC}" rel="noopener">USPS history</a>). All fifty are in the <a href="/learn/state-abbreviations/">list of state abbreviations</a>.</p><!-- /abbr-answer -->'
    t = re.sub(r'\s*<!-- abbr-answer -->.*?<!-- /abbr-answer -->', '', t, flags=re.S)
    t, k = re.subn(r'(<article class="(?:lt|code)-main">)', lambda m: m.group(1) + '\n    ' + p, t); assert k == 1, u
    t = re.sub(r'<title>[^<]*', lambda m: '<title>' + tt, t); t = re.sub(r'(<meta (?:property|name)="(?:og|twitter):title" content=")[^"]*', lambda m: m.group(1) + title, t); t = re.sub(r'("headline": ")[^"]*', lambda m: m.group(1) + title, t, count=1)
    f.write_text(t, encoding='utf-8'); n18 += 1

# ---- the state pages ----
OLD = {'en': {'ME': 'The Post Office wrote Me. in 1831 and 1874, and the full name in 1943', 'OH': 'The Post Office wrote O. in 1831, and the full name in 1874 and 1943'},
       'es': {'ME': 'El correo escribía Me. en 1831 y 1874, y el nombre entero en 1943', 'OH': 'El correo escribía O. en 1831, y el nombre entero en 1874 y 1943'}}
assert H['Maine'][:3] == ['Me.', 'Me.', 'Maine'] and H['Ohio'][:3] == ['O.', 'Ohio', 'Ohio'], (H['Maine'], H['Ohio'])
ns = 0
for l, dd in (('en', 'states'), ('es', 'es/states')):
    for s in STATES:
        u, en, nm = s['id'], s['names']['en'], s['names'][l]; f = ROOT / dd / en.lower().replace(' ', '-') / 'index.html'; t = f.read_text(encoding='utf-8')
        if l == 'en':
            q = f'What is the abbreviation for {en}?'; add = f' It is written without a period. The traditional abbreviation is {trad(en)}' if trad(en) else ' It is written without a period. ' + OLD['en'].get(u, 'The Post Office guide of 1943 wrote the name in full')
            add = add.rstrip('.') + '.'; t = re.sub(r'<div class="label">Letters</div><div class="value">\d+', lambda m: f'<div class="label">Abbreviation</div><div class="value">{u}', t); assert t.count('<div class="label">Abbreviation</div>') == 1, f
        else:
            q = f'¿Cuál es la abreviatura de {nm}?'; add = (f' Se escribe sin punto. La forma antigua, en inglés, es {trad(en)}' if trad(en) else ' Se escribe sin punto. ' + OLD['es'].get(u, 'La guía de Correos de 1943 escribía el nombre entero, en inglés')).rstrip('.') + '.'
        if add.strip() in t: ns += 1; continue
        t, k1 = re.subn('(' + re.escape(q) + r'</summary><p[^>]*>.*?\.)</p>', lambda m: m.group(1) + add + '</p>', t)
        t, k2 = re.subn('(' + re.escape(q) + r'"\s*,\s*"acceptedAnswer"\s*:\s*\{"@type"\s*:\s*"Answer"\s*,\s*"text"\s*:\s*"(?:[^"\\]|\\.)*)"', lambda m: m.group(1) + add + '"', t)
        assert k1 == 1 and k2 == 1, (f, k1, k2); f.write_text(t, encoding='utf-8'); ns += 1
print('3 list pages,', n18, 'code pages,', ns, 'state pages')
