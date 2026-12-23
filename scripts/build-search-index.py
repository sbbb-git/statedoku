#!/usr/bin/env python3
"""Build the site search index, one file per language, from the pages themselves.

The site had no search (7 December 2026): a header with one link, 661 pages,
and most visitors leaving after the page they landed on. js/search.js, opened
from the header button config.js adds, reads these files:

    data/search-en.json, data/search-fr.json, data/search-es.json

Each lists the indexable, self-canonical pages of its language: the address,
the H1 (the title when there is none), the start of the meta description, a
type, and for a state page the words people type to find it (postal code,
capital, largest city, the name in the other two languages). French has no
state or region pages and Spanish no region pages, so those indexes also
carry the English ones, flagged "x": "en", and the search says so.

Nothing here is written by hand: a page that is noindexed, deleted or renamed
leaves the index on the next run, and no result can point at a missing page.

Usage: python3 scripts/build-search-index.py           write the three files
       python3 scripts/build-search-index.py --check   exit 1 if one is stale
Re-run after adding, removing or retitling a page (and bump
CONFIG.DATA_VERSION so returning visitors get the new files).
"""
import html, json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
BASE = 'https://statedoku.com'
SKIP = {'node_modules', '.git', 'tmp', 'marketing', 'scripts', 'admin', 'seo-snapshots',
        'audience-snapshots', 'bot', 'email-worker', 'widgets', '.claude', 'logos'}
STATES = json.loads((ROOT / 'data' / 'states.json').read_text(encoding='utf-8'))
DASHES = re.compile('[' + chr(0x2010) + '-' + chr(0x2015) + chr(0x2212) + ']')
DESC_MAX = 110


# Words people type that the page's own title does not carry, from the long
# questions Bing reports ("how many states in usa", "list of us states in
# alphabetical order"). Search words only, never shown.
ALIASES = {
    '/learn/states-and-capitals/': 'how many states list alphabetical order 50',
    '/fr/learn/states-and-capitals/': 'combien etats liste alphabetique 50',
    '/es/learn/states-and-capitals/': 'cuantos estados lista alfabetica 50',
    '/learn/us-map/': 'usa map united states map of america blank labeled printable pdf',
    '/fr/learn/carte-des-etats-unis/': 'carte usa amerique vierge imprimer pdf',
    '/es/learn/mapa-de-estados-unidos/': 'mapa eeuu usa mudo blanco imprimir pdf',
    '/learn/list-of-us-states/': 'csv excel json dropdown fips alphabetical order names',
    '/learn/2030-census-house-seats-projection/': 'apportionment congress reapportionment electoral votes 2032',
    '/learn/state-abbreviations/': 'postal codes two letter usps',
    '/fr/learn/state-abbreviations/': 'codes postaux deux lettres usps',
    '/es/learn/state-abbreviations/': 'codigos postales dos letras usps siglas',
}


def slug(name):
    return name.lower().replace(' ', '-')


STATE_BY_SLUG = {slug(s['names']['en']): s for s in STATES}


def text(fragment):
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', fragment))).strip()


def shorten(desc):
    if len(desc) <= DESC_MAX:
        return desc
    cut = desc[:DESC_MAX].rsplit(' ', 1)[0].rstrip(',;:(.')
    return cut + '...'


def kind(path):
    p = re.sub(r'^/(fr|es)/', '/', path)
    parts = p.strip('/').split('/')
    if parts[0] == 'states':
        return 'state' if len(parts) == 2 else ('hub' if len(parts) == 1 else 'sub')
    if parts[0] == 'play':
        return 'hub' if len(parts) == 1 else 'game'
    if parts[0] == 'regions':
        return 'hub' if len(parts) == 1 else 'region'
    if parts[0] == 'learn':
        return 'hub' if len(parts) == 1 else 'article'
    if p == '/':
        return 'daily'
    return 'page'


def entries():
    out = {'en': [], 'fr': [], 'es': []}
    for f in sorted(ROOT.rglob('index.html')):
        rel = f.relative_to(ROOT)
        if any(part in SKIP for part in rel.parts):
            continue
        s = f.read_text(encoding='utf-8', errors='ignore')
        robots = re.search(r'<meta[^>]*name="robots"[^>]*content="([^"]*)"', s)
        if robots and 'noindex' in robots.group(1).lower():
            continue
        d = str(rel.parent).replace('\\', '/')
        path = '/' if d == '.' else f'/{d}/'
        can = re.search(r'<link rel="canonical" href="([^"]*)"', s)
        if not can or can.group(1) != BASE + path:
            continue
        lang = 'fr' if path.startswith('/fr/') else 'es' if path.startswith('/es/') else 'en'
        h1 = re.search(r'<h1[^>]*>(.*?)</h1>', s, re.S)
        title = text(h1.group(1)) if h1 else ''
        if not title:
            title = re.sub(r'\s*\|\s*Statedoku$', '', text(re.search(r'<title>(.*?)</title>', s, re.S).group(1)))
        desc = re.search(r'<meta name="description" content="([^"]*)"', s)
        e = {'u': path, 't': title, 'd': shorten(text(desc.group(1))) if desc else '', 'y': kind(path)}
        if e['y'] == 'daily':
            e['t'] = {'en': "Today's Statedoku puzzle", 'fr': 'Le puzzle Statedoku du jour',
                      'es': 'El puzzle Statedoku de hoy'}[lang]
        if e['y'] in ('state', 'sub'):
            st = STATE_BY_SLUG.get(path.strip('/').split('/')[-1 if e['y'] == 'state' else -2])
            if st:
                if e['y'] == 'state':
                    names = {st['names']['en'], st['names']['fr'], st['names']['es']} - {title}
                    words = [st['id'], st['capital']]
                    if st['largestCity'] != st['capital']:
                        words.append(st['largestCity'])
                    e['k'] = ' '.join(words + sorted(names))
                else:
                    e['k'] = st['id']
        if path in ALIASES:
            e['k'] = (e.get('k', '') + ' ' + ALIASES[path]).strip()
        for field in ('t', 'd', 'k'):
            if field in e and DASHES.search(e[field]):
                sys.exit(f'build-search-index: unicode dash in {path} ({field})')
        out[lang].append(e)
    # English pages for what a language does not have.
    en = out['en']
    for lang, kinds in (('fr', ('state', 'region')), ('es', ('region',))):
        have = {(e['y']) for e in out[lang]}
        for e in en:
            if e['y'] in kinds and e['y'] not in have or (e['u'] in ('/states/', '/regions/') and
                                                           not any(x['u'] == f'/{lang}{e["u"]}' for x in out[lang])):
                out[lang].append({**e, 'x': 'en'})
    return out


def main():
    check = '--check' in sys.argv
    out = entries()
    known = {e['u'] for rows in out.values() for e in rows}
    for path in ALIASES:
        if path not in known:
            sys.exit(f'build-search-index: ALIASES names {path}, which is not an indexable page')
    stale = []
    for lang, rows in out.items():
        if len(rows) < 30:
            sys.exit(f'build-search-index: only {len(rows)} pages found for {lang}, refusing to write')
        body = json.dumps(rows, ensure_ascii=False, separators=(',', ':')) + '\n'
        f = ROOT / 'data' / f'search-{lang}.json'
        if check:
            if not f.is_file() or f.read_text(encoding='utf-8') != body:
                stale.append(f.name)
        else:
            f.write_text(body, encoding='utf-8')
        borrowed = sum(1 for r in rows if r.get('x'))
        print(f'{f.name}: {len(rows)} pages ({borrowed} English ones borrowed), {len(body.encode())} bytes')
    if stale:
        sys.exit('build-search-index: stale, re-run without --check: ' + ', '.join(stale))


if __name__ == '__main__':
    main()
