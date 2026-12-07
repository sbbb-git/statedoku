#!/usr/bin/env python3
"""Give the games links from the pages Google actually crawls.

On 28 November 2026 Google had indexed 3 of the 63 game pages (the three Place
the State pages) and never crawled /play/ itself, "Discovered, currently not
indexed" since September. No state page, no state subpage and 19 of the 36
French articles linked a single game: the games' only links came from the
hubs, the footer and a few articles. The state pages and their subpages are
what Google comes back to most, so each now carries one "Test yourself" line
with two or three games that fit it:

  - the 50 English and 50 Spanish state pages: a game for what the state is
    known for (13 colonies, Confederacy, a border with Canada or Mexico), from
    fixed lists below, then games every state is in, in rotation so that every
    game gets its share;
  - the 250 state subpages: games on the subpage's subject (symbols: flags,
    mottos...; history: order of admission...; geography: borders, rivers...);
  - the articles in three languages that linked no game: the game on their
    subject (capitals, flags, nicknames, rivers, elections, abbreviations...);
  - since 7 December 2026 the 14 region pages (map games first, the others
    in rotation) and the hubs that linked no game: the three learn hubs, the
    two state hubs and the facts page. A hub is where a reader chooses what
    to do next, and none of these offered a game.

The wording claims nothing about the state ("Test yourself: A or B"), so no
game's answer set has to be checked against the page. The line sits between
<!-- practice-games --> markers just before the "Last updated" line;
build-sitemap-lastmod.py drops it from reader_text: it is navigation, like the
footer, and re-dates no page. Idempotent.

  python3 scripts/link-games.py            # write
  python3 scripts/link-games.py --dry-run  # counts, links per game
"""
import collections, json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
LANG = {'en': '/play/', 'fr': '/fr/play/', 'es': '/es/play/'}
LABEL = {'en': 'Test yourself:', 'fr': 'À toi de jouer' + chr(0xa0) + ':', 'es': 'Ponte a prueba:'}
OR = {'en': 'or', 'fr': 'ou', 'es': 'o'}
STYLE = ('margin:24px 0 8px;padding:12px 16px;border-radius:10px;background:#FFFBEB;'
         'border:1px solid #F59E0B;font-size:.98rem;')
A_STYLE = 'color:#0F2147;font-weight:800;'
BLOCK = re.compile(r'\n?  <!-- practice-games -->.*?<!-- /practice-games -->\n?', re.S)

# Fixed, checked lists (states.json keeps some pre-correction values for old grids).
ORIGINAL13 = set('DE PA NJ GA CT MA MD SC NH VA NY NC RI'.split())
CONFEDERATE = set('SC MS FL AL GA LA TX VA AR NC TN'.split())
BORDER = set('AK WA ID MT ND MN MI OH PA NY VT NH ME CA AZ NM TX'.split())
# Games every state is part of, in the order the rotation hands them out.
EVERY = ['state-capitals-typing', 'state-flags', 'state-silhouettes', 'state-nicknames', 'state-abbreviations',
         'state-mottos', 'state-symbols', 'state-capitals-match', 'states-connections', 'state-admission-order',
         'time-zones', 'electoral-college', 'biggest-cities', 'president-birth-states', 'rivers-mountains']
SUB = {
    'symbols': ['state-flags', 'state-symbols', 'state-mottos', 'state-nicknames'],
    'geography': ['border-states', 'rivers-mountains', 'time-zones', 'state-silhouettes'],
    'history': ['state-admission-order', 'president-birth-states', 'electoral-college'],
    'people': ['president-birth-states', 'biggest-cities', 'state-capitals-typing'],
    'fun-facts': ['states-connections', 'state-silhouettes', 'state-nicknames', 'state-abbreviations'],
}
# Articles that linked no game: slug -> games on their subject.
MAP = ['place-the-state', 'state-silhouettes']
CAPS = ['state-capitals-typing', 'state-capitals-match']
ELECT = ['electoral-college', 'swing-states']
RIVER = ['rivers-mountains']
ARTICLES = {
    'en': {'2026-midterm-elections': ELECT[::-1], 'best-states-for-retirees': ['no-income-tax-states'],
           'colorado-river-states': RIVER, 'crossword-helper': ['state-nicknames', 'state-capitals-typing'],
           'highest-mountain-in-each-state': RIVER, 'longest-rivers-in-each-state': RIVER,
           'mississippi-river-states': RIVER + ['place-the-state'], 'national-parks-by-state': MAP,
           'presidential-election-maps': ELECT, 'printable-us-states-map': MAP, 'safest-states-to-live': MAP,
           'states-by-college-attainment': MAP, 'states-by-cost-of-living': ['no-income-tax-states'],
           'states-by-gdp-ranking': ['biggest-cities'], 'states-most-natural-disasters': MAP,
           'states-with-great-lakes': ['border-states', 'rivers-mountains'], 'states-with-most-immigrants': ['biggest-cities'],
           'us-territories': MAP, 'is-*-a-state': ['state-capitals-typing', 'biggest-cities'],
           'what-state-is-*': ['state-abbreviations']},
    'es': {'apodos-de-estados': ['state-nicknames'], 'banderas-de-estados': ['state-flags'],
           'ciudad-arizona-cabecera-condado-pima': ['biggest-cities', 'state-capitals-typing'],
           'crucigrama-estados': ['state-nicknames', 'state-capitals-typing'], 'elecciones-intermedias-2026': ELECT[::-1],
           'estado-eeuu-2-letras-*': ['state-abbreviations'], 'estado-eeuu-abreviatura-*': ['state-abbreviations'],
           'estados-con-mas-desastres-naturales': MAP, 'estados-con-mas-inmigrantes': ['biggest-cities'],
           'estados-del-misisipi': RIVER + ['place-the-state'], 'estados-mas-baratos-vivir': ['no-income-tax-states'],
           'estados-mas-poblados': ['biggest-cities'], 'estados-mas-seguros': MAP, 'estados-por-pib': ['biggest-cities'],
           'lista-de-los-50-estados': MAP, 'mapas-elecciones-presidenciales': ELECT, 'montana-mas-alta-por-estado': RIVER,
           'padres-fundadores': ['thirteen-colonies', 'president-birth-states'], 'parques-nacionales-eeuu': MAP,
           'rios-mas-importantes-por-estado': RIVER, 'rios-mas-largos-eeuu': RIVER,
           'sistema-federal-eeuu': ['electoral-college'], 'territorios-eeuu': MAP},
    'fr': {'capitales-des-etats': CAPS, 'cartes-elections-presidentielles': ELECT, 'drapeaux-des-etats': ['state-flags'],
           'elections-mi-mandat-2026': ELECT[::-1], 'etats-catastrophes-naturelles': MAP, 'etats-du-mississippi': RIVER + ['place-the-state'],
           'etats-les-plus-surs': MAP, 'etats-moins-chers-vivre': ['no-income-tax-states'], 'etats-niveau-etudes': MAP,
           'etats-par-pib': ['biggest-cities'], 'etats-plus-d-immigrants': ['biggest-cities'], 'fleuves-par-etat-americain': RIVER,
           'liste-des-50-etats': MAP, 'montagne-plus-haute-par-etat': RIVER, 'parcs-nationaux-americains': MAP,
           'peres-fondateurs': ['thirteen-colonies', 'president-birth-states'], 'surnoms-des-etats': ['state-nicknames'],
           'systeme-federal-americain': ['electoral-college'], 'territoires-americains': MAP},
}


# Region pages: a map game first, then one more, in rotation.
REGION_FIRST = ['place-the-state', 'state-silhouettes']
REGION_MORE = ['state-capitals-typing', 'state-flags', 'time-zones', 'biggest-cities', 'state-nicknames', 'border-states']
# Hubs that linked no game.
HUBS = [('/learn/', 'en', ['place-the-state', 'state-capitals-typing', 'state-abbreviations']),
        ('/fr/learn/', 'fr', ['place-the-state', 'state-capitals-typing', 'state-abbreviations']),
        ('/es/learn/', 'es', ['place-the-state', 'state-capitals-typing', 'state-abbreviations']),
        ('/states/', 'en', ['place-the-state', 'state-silhouettes', 'state-capitals-match']),
        ('/es/states/', 'es', ['place-the-state', 'state-silhouettes', 'state-capitals-match']),
        ('/regions/', 'en', ['place-the-state', 'states-connections']),
        ('/facts/', 'en', ['states-connections', 'state-nicknames', 'state-mottos'])]


def names():
    out = {}
    for lang, base in LANG.items():
        s = (ROOT / base.strip('/') / 'index.html').read_text(encoding='utf-8')
        for blk in re.findall(r'<script type="application/ld\+json">(.*?)</script>', s, re.S):
            d = json.loads(blk)
            if d.get('@type') == 'ItemList':
                for it in d['itemListElement']:
                    out[(lang, it['url'].rstrip('/').rsplit('/', 1)[1])] = it['name']
    if len(out) != 63:
        sys.exit(f'link-games: {len(out)} game names read from the three hubs, expected 63')
    return out


def indexable():
    src = (ROOT / 'functions' / '_sitemap-lastmod.js').read_text(encoding='utf-8')
    return set(re.findall(r'"(/[^"]*)": "\d{4}-\d{2}-\d{2}"', src))


def line(lang, games, NAME):
    links = [f'<a href="{LANG[lang]}{g}/" style="{A_STYLE}">{NAME[(lang, g)]}</a>' for g in games]
    body = links[0] if len(links) == 1 else ', '.join(links[:-1]) + f' {OR[lang]} ' + links[-1]
    return (f'\n  <!-- practice-games -->\n  <p class="practice-games" style="{STYLE}"><strong>{LABEL[lang]}</strong> '
            f'{body}.</p>\n  <!-- /practice-games -->\n')


def pick(order, start, n, skip):
    out = []
    for k in range(len(order)):
        g = order[(start + k) % len(order)]
        if g not in skip and g not in out:
            out.append(g)
        if len(out) == n:
            break
    return out


def plan():
    st = json.loads((ROOT / 'data' / 'states.json').read_text(encoding='utf-8'))
    st = st if isinstance(st, list) else st.get('states', list(st.values()))
    slugs = sorted((s['names']['en'].lower().replace(' ', '-'), s['id']) for s in st)
    assert len(slugs) == 50, len(slugs)
    todo = []  # (url, lang, candidate games)
    for i, (slug, ab) in enumerate(slugs):
        theme = [g for g, inside in (('thirteen-colonies', ab in ORIGINAL13), ('confederate-states', ab in CONFEDERATE),
                                     ('border-states', ab in BORDER)) if inside]
        first = [theme[i % len(theme)]] if theme else []
        for lang, url in (('en', f'/states/{slug}/'), ('es', f'/es/states/{slug}/')):
            todo.append((url, lang, first + pick(EVERY, 2 * i + (7 if lang == 'es' else 0), 3 - len(first), first)))
        for j, (sub, order) in enumerate(SUB.items()):
            lead = [g for g in theme if g in ('thirteen-colonies', 'confederate-states')][:1] if sub == 'history' else []
            todo.append((f'/states/{slug}/{sub}/', 'en', lead + pick(order, i + j, 2 - len(lead), lead)))
    for lang, table in ARTICLES.items():
        base = {'en': 'learn', 'fr': 'fr/learn', 'es': 'es/learn'}[lang]
        for d in sorted((ROOT / base).iterdir()):
            if not (d / 'index.html').exists():
                continue
            for pat, games in table.items():
                # The hyphen: "is-las-vegas-a-state" was missed by [a-z] alone.
                if re.fullmatch(pat.replace('*', '[a-z-]{2,20}'), d.name):
                    todo.append((f'/{base}/{d.name}/', lang, games))
    regions = sorted(d.name for d in (ROOT / 'regions').iterdir() if (d / 'index.html').exists())
    for k, name in enumerate(regions):
        todo.append((f'/regions/{name}/', 'en', [REGION_FIRST[k % 2], REGION_MORE[k % len(REGION_MORE)]]))
    todo.extend(HUBS)
    return todo


def main():
    dry = '--dry-run' in sys.argv
    NAME, ok = names(), indexable()
    per_game, pages, skipped = collections.Counter(), 0, collections.Counter()
    for url, lang, games in plan():
        if url not in ok:
            skipped['not indexable'] += 1
            continue
        f = ROOT / url.strip('/') / 'index.html'
        s = f.read_text(encoding='utf-8')
        clean = BLOCK.sub('', s)
        main_html = re.search(r'<main\b.*?</main>', clean, re.S).group(0)
        games = [g for g in games if f'href="{LANG[lang]}{g}/"' not in main_html]
        for g in games:
            if not (ROOT / LANG[lang].strip('/') / g / 'index.html').exists():
                sys.exit(f'link-games: {url} would link {LANG[lang]}{g}/, which does not exist')
        if not games:
            skipped['already links its games'] += 1
            new = clean
        else:
            if clean.count('\n  <p class="page-updated">') != 1:
                sys.exit(f'link-games: {url} has no single "Last updated" line to stand before')
            new = clean.replace('\n  <p class="page-updated">', line(lang, games, NAME) + '\n  <p class="page-updated">', 1)
            pages += 1
            per_game.update(f'{lang}:{g}' for g in games)
        if new != s and not dry:
            f.write_text(new, encoding='utf-8')
    print(f'link-games: {pages} pages carry a game line, {sum(per_game.values())} links; skipped {dict(skipped)}')
    for k, v in sorted(per_game.items()):
        print(f'  {k:32} {v}')


if __name__ == '__main__':
    main()
