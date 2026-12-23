"""Shared shell for generated learn articles (23 December 2026).

render() returns a whole page: head, header, main, footer. The chrome (consent
and analytics block, header, footer, script versions) is copied from a live
sister page of the same language, so a cache-bust or a footer change there
reaches these pages on the next build. Used by scripts/population/,
scripts/maps/ and scripts/build-state-list-page.py. After any of them runs:
link-sources.py, link-games.py, then commit and build-sitemap-lastmod.py.
"""
import html, json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = 'https://statedoku.com'
SHELL = {'en': 'learn/sales-tax-by-state/index.html',
         'fr': 'fr/learn/etats-par-pib/index.html',
         'es': 'es/learn/estados-por-pib/index.html'}
L10N = {
    'en': dict(home='Home', learn='Learn', root='/', faq='Frequently asked questions', related='Related guides', loc='en_US'),
    'fr': dict(home='Accueil', learn='Apprendre', root='/fr/', faq='Questions fréquentes', related='À lire aussi', loc='fr_FR'),
    'es': dict(home='Inicio', learn='Aprender', root='/es/', faq='Preguntas frecuentes', related='Guías relacionadas', loc='es_ES'),
}
STATES = json.loads((ROOT / 'data' / 'states.json').read_text(encoding='utf-8'))
BY_NAME = {s['names']['en']: s for s in STATES}
SLUG = {s['names']['en']: s['names']['en'].lower().replace(' ', '-') for s in STATES}

CSS = '''
    .hp-hero { max-width: 900px; margin: 28px auto 14px; padding: 0 18px; text-align: center; }
    .hp-hero .crumb { font-size: .8rem; color: var(--text-3); margin-bottom: 8px; }
    .hp-hero .crumb a { color: var(--text-2); text-decoration: none; }
    .hp-hero h1 { font-size: clamp(1.8rem, 5.2vw, 2.5rem); font-weight: 900; letter-spacing: -0.025em; margin: 4px 0 8px; line-height: 1.15; }
    .hp-hero .meta { color: var(--text-2); font-size: 1rem; }
    .hp-main { max-width: 760px; margin: 0 auto; padding: 18px 18px 40px; line-height: 1.65; }
    .hp-main h2 { margin-top: 30px; margin-bottom: 10px; font-size: 1.3rem; font-weight: 800; letter-spacing: -0.015em; }
    .hp-main h3 { margin-top: 20px; margin-bottom: 8px; font-size: 1.05rem; font-weight: 700; color: var(--navy); }
    .hp-main p { margin: 0 0 12px; }
    .hp-main ul, .hp-main ol { padding-left: 22px; margin-bottom: 12px; }
    .hp-main li { margin-bottom: 6px; }
    .cta-card { background: var(--navy); color: #fff; padding: 22px; border-radius: 14px; margin: 28px 0; text-align: center; }
    .cta-card h3 { color: #fff; margin: 0 0 8px; }
    .cta-card p { margin: 0 0 12px; color: rgba(255,255,255,0.85); }
    .cta-card a { display: inline-block; background: var(--gold); color: var(--navy); padding: 10px 22px; border-radius: 999px; font-weight: 800; text-decoration: none; font-size: .92rem; }
    .related-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 8px; margin: 14px 0; }
    .related-grid a { display: block; padding: 10px 12px; border: 1px solid var(--border); border-radius: 8px; color: var(--navy); text-decoration: none; font-weight: 600; font-size: .9rem; }
    .related-grid a:hover { background: #F8FAFC; border-color: var(--navy); }
    table.tbl { width:100%; border-collapse: collapse; margin:12px 0 22px; font-size:.92rem; }
    table.tbl th, table.tbl td { padding:8px 10px; border-bottom: 1px solid var(--border); text-align:left; }
    table.tbl td.n, table.tbl th.n { text-align: right; font-variant-numeric: tabular-nums; }
    table.tbl th { background: #F8FAFC; font-weight:700; color: var(--navy); font-size:.8rem; }
    table.tbl a { color: var(--navy); font-weight: 700; text-decoration: none; }
    table.tbl a:hover { text-decoration: underline; }
    .tbl-scroll { overflow-x: auto; }
    .up { color: #047857; } .down { color: #B91C1C; }
    .map-fig { margin: 16px 0 20px; } .map-fig img { width: 100%; height: auto; display: block; }
    .map-fig figcaption { display: flex; flex-wrap: wrap; gap: 6px 14px; font-size: .82rem; color: var(--text-2); margin-top: 8px; }
    .map-fig .lg i { display: inline-block; width: 12px; height: 12px; border-radius: 3px; margin-right: 5px; vertical-align: -1px; border: 1px solid #CBD5E1; }
    .dl { display: flex; flex-wrap: wrap; gap: 8px; margin: 12px 0 20px; }
    .dl a, .dl button { display: inline-block; padding: 9px 14px; border: 1px solid var(--navy); border-radius: 8px; color: var(--navy); background: #fff; font: inherit; font-weight: 700; font-size: .9rem; text-decoration: none; cursor: pointer; }
    .dl a:hover, .dl button:hover { background: #F8FAFC; }
'''


def ld(obj):
    return '  <script type="application/ld+json">' + json.dumps(obj, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/') + '</script>\n'


def strip(t):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', t))).strip()


def render(lang, path, title, desc, h1, sub, body, faq, related, crumb, langs, og=None, css='', extra_ld=(), headline_date=True):
    """langs: {'en': '/learn/x/', ...}, this page's own path included."""
    L = L10N[lang]
    url = SITE + path
    assert langs[lang] == path
    assert 70 <= len(desc) <= 160, (path, len(desc), desc)
    assert len(title) <= 66, (path, len(title), title)
    e = html.escape
    t = (ROOT / SHELL[lang]).read_text(encoding='utf-8')
    top = t[:t.index('  <title>')]
    css_link = re.search(r'  <link rel="stylesheet"[^\n]*\n', t).group(0)
    header = re.search(r'</head>.*?</header>', t, re.S).group(0)
    footer = re.search(r'<footer.*', t, re.S).group(0)
    og = og or '/og-image.png?v=2'
    alts = ''.join(f'  <link rel="alternate" hreflang="{k}" href="{SITE}{v}">\n' for k, v in langs.items())
    alts += f'  <link rel="alternate" hreflang="x-default" href="{SITE}{langs.get("en", path)}">\n'
    head = f'''  <title>{e(title)}</title>
  <meta name="description" content="{e(desc)}">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <link rel="canonical" href="{url}">
{alts}  <link rel="icon" type="image/svg+xml" href="/favicon.svg?v=5">
{css_link}  <meta property="og:type" content="article">
  <meta property="og:title" content="{e(title)}">
  <meta property="og:description" content="{e(desc)}">
  <meta property="og:url" content="{url}">
  <meta property="og:image" content="{SITE}{og}">
  <meta property="og:locale" content="{L['loc']}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="{e(title)}">
  <meta name="twitter:description" content="{e(desc)}">
  <meta name="twitter:image" content="{SITE}{og}">
  <style>{CSS}{css}  </style>
'''
    head += ld({'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
        {'@type': 'ListItem', 'position': 1, 'name': L['home'], 'item': SITE + L['root']},
        {'@type': 'ListItem', 'position': 2, 'name': L['learn'], 'item': SITE + L['root'] + 'learn/'},
        {'@type': 'ListItem', 'position': 3, 'name': crumb, 'item': url}]})
    if faq:
        head += ld({'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [
            {'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': strip(a)}} for q, a in faq]})
    for x in extra_ld:
        head += ld(x)
    faq_html = ''
    if faq:
        rows = '\n'.join(f'    <details>\n      <summary>{e(q)}</summary>\n      <p>{a}</p>\n    </details>' for q, a in faq)
        style = re.search(r'<style>\.faq-rendered.*?</style>', (ROOT / SHELL['en']).read_text(encoding='utf-8'), re.S).group(0)
        faq_html = f'  <!-- faq-rendered -->\n  <section class="faq-rendered" style="max-width:760px;margin:0 auto;padding:0 18px 20px;">\n    <h2>{L["faq"]}</h2>\n{rows}\n  </section>\n{style}\n'
    rel = '\n'.join(f'      <a href="{h}">{e(n)}</a>' for h, n in related)
    main = f'''<main>
  <section class="hp-hero">
    <p class="crumb"><a href="{L['root']}">{L['home']}</a> · <a href="{L['root']}learn/">{L['learn']}</a> · {e(crumb)}</p>
    <h1>{e(h1)}</h1>
    <p class="meta">{sub}</p>
  </section>
  <div class="hp-main">
{body}
    <h2>{L['related']}</h2>
    <div class="related-grid">
{rel}
    </div>
  </div>
{faq_html}
</main>'''
    for bad in '\u2014\u2013\u2012':
        assert bad not in main + head, ('unicode dash', path, (main + head)[max(0, (main + head).index(bad) - 60):][:120])
    out = ROOT / path.strip('/') / 'index.html'
    out.parent.mkdir(parents=True, exist_ok=True)
    page = top + head + header + '\n' + main + footer
    out.write_text(page, encoding='utf-8')
    return page


def us_paths():
    """{USPS: path d} from data/us-map.svg, coordinates rounded to the unit."""
    svg = (ROOT / 'data' / 'us-map.svg').read_text(encoding='utf-8')
    vb = re.search(r'viewBox="([^"]*)"', svg).group(1)
    P = {}
    for m in re.finditer(r'<path([^>]*)>', svg):
        u = re.search(r'data-usps="([A-Z]{2})"', m.group(1)); d = re.search(r'\sd="([^"]*)"', m.group(1))
        if u and d:
            P[u.group(1)] = d.group(1)
    assert len(P) == 50
    return vb, P


def rd(d, nd=0):
    out = []
    for part in re.findall(r'M[^M]*', d):
        pts = []
        for x, y in re.findall(r'(-?[\d.]+),(-?[\d.]+)', part):
            p = f'{float(x):.{nd}f},{float(y):.{nd}f}'
            if not pts or pts[-1] != p:
                pts.append(p)
        if len(pts) > 2:
            out.append('M' + 'L'.join(pts) + 'Z')
    return ''.join(out)
