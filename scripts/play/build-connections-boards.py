#!/usr/bin/env python3
"""Boards of States Connections (play/states-connections, EN, FR, ES).

The game had three boards, so a fourth game repeated one. This builds 24 from
the twelve categories the page documents, every one a closed list read from
data/states.json, and keeps a board only if its sixteen states can be split
into the four groups in exactly one way (checked by exhaustive search). The
three original boards stay first. Seeded, so a re-run gives the same boards.

  python3 scripts/play/build-connections-boards.py           # print the JSON
  python3 scripts/play/build-connections-boards.py --write   # and put it in the three pages
  python3 scripts/play/build-connections-boards.py --check   # verify what the pages hold
"""
import itertools, json, pathlib, random, re, sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
STATES = json.loads((ROOT / 'data/states.json').read_text())

CATS = {
    'border_canada':   lambda s: s['bordersCanada'],
    'border_mexico':   lambda s: s['bordersMexico'],
    'no_income_tax':   lambda s: s['noIncomeTax'],
    'confederate':     lambda s: s['confederate'],
    'original13':      lambda s: s['original13'],
    'pacific':         lambda s: 'pacific' in s['coastline'],
    'gulf':            lambda s: 'gulf' in s['coastline'],
    'mississippi':     lambda s: s['onMississippi'],
    'swing2024':       lambda s: s['swingState2024'],
    'landlocked':      lambda s: s['landlocked'],
    'no_sales_tax':    lambda s: s['noSalesTax'],
    'capital_largest': lambda s: s['capitalIsLargest'],
}
# What the page's table says each list holds nationally.
EXPECTED = {'border_mexico': 4, 'no_sales_tax': 5, 'gulf': 5, 'pacific': 5, 'swing2024': 7, 'no_income_tax': 9,
            'mississippi': 10, 'confederate': 11, 'border_canada': 13, 'original13': 13, 'capital_largest': 17,
            'landlocked': 20}
LABELS = {
    'border_canada':   ('Border Canada', 'États frontaliers du Canada', 'Frontera con Canadá'),
    'border_mexico':   ('Border Mexico', 'Frontaliers du Mexique', 'Frontera con México'),
    'no_income_tax':   ('No income tax', 'États sans impôt sur le revenu', 'Sin impuesto sobre la renta'),
    'confederate':     ('Confederate states', 'États confédérés', 'Estados confederados'),
    'original13':      ('Original 13 colonies', '13 colonies originelles', '13 colonias originales'),
    'pacific':         ('Pacific coast', 'Côte Pacifique', 'Costa Pacífica'),
    'gulf':            ('Gulf Coast', 'Côte du Golfe', 'Costa del Golfo'),
    'mississippi':     ('On the Mississippi River', 'Bordés par le Mississippi', 'A orillas del Misisipi'),
    'swing2024':       ('2024 swing states', 'États-pivots 2024', 'Estados bisagra 2024'),
    'landlocked':      ('Landlocked', 'Sans accès à la mer', 'Sin salida al mar'),
    'no_sales_tax':    ('No state sales tax', 'Sans taxe de vente d\'État', 'Sin impuesto estatal a las ventas'),
    'capital_largest': ('Capital is the largest city', 'Capitale = plus grande ville', 'Capital = ciudad más grande'),
}
SETS = {k: {s['id'] for s in STATES if f(s)} for k, f in CATS.items()}
for k, n in EXPECTED.items():
    assert len(SETS[k]) == n, (k, len(SETS[k]), n)

ORIGINAL = [
    [('border_canada', 'ND ID VT MN'), ('no_income_tax', 'SD NV WY WA'), ('confederate', 'AL AR MS LA'), ('original13', 'CT VA NC MD')],
    [('border_mexico', 'AZ NM TX CA'), ('pacific', 'OR WA AK HI'), ('mississippi', 'IA MO KY WI'), ('gulf', 'AL MS LA FL')],
    [('swing2024', 'GA MI PA NV'), ('landlocked', 'KS NE MT SD'), ('no_sales_tax', 'DE NH OR AK'), ('capital_largest', 'MA RI HI OK')],
]
N_BOARDS = 24


def solutions(board, limit=2):
    """Number of ways (up to limit) to split the board's tiles into its four categories."""
    cats = [c for c, _ in board]
    tiles = sorted(x for _, g in board for x in g)
    count = 0

    def rec(i, left):
        nonlocal count
        if count >= limit:
            return
        if i == 4:
            count += 1
            return
        cand = [x for x in left if x in SETS[cats[i]]]
        for combo in itertools.combinations(cand, 4):
            rec(i + 1, [x for x in left if x not in combo])

    rec(0, tiles)
    return count


def herrings(board):
    """Tiles that also belong to another category of the same board."""
    n = 0
    for c, g in board:
        for x in g:
            if any(x in SETS[c2] for c2, _ in board if c2 != c):
                n += 1
    return n


def build():
    rng = random.Random(20261207)
    boards = [[(c, g.split()) for c, g in b] for b in ORIGINAL]
    for b in boards:
        assert solutions(b) == 1, b
    seen = {frozenset(c for c, _ in b) for b in boards}
    use = {k: sum(1 for b in boards for c, _ in b if c == k) for k in CATS}
    tries = 0
    while len(boards) < N_BOARDS:
        tries += 1
        assert tries < 200000, 'not enough boards'
        # The least used categories first, so every list comes round.
        order = sorted(CATS, key=lambda k: (use[k], rng.random()))
        cats = order[:2] + rng.sample(order[2:], 2)
        if frozenset(cats) in seen:
            continue
        rng.shuffle(cats)
        taken, board, ok = set(), [], True
        for c in cats:
            pool = sorted(SETS[c] - taken)
            if len(pool) < 4:
                ok = False
                break
            g = rng.sample(pool, 4)
            taken.update(g)
            board.append((c, g))
        if not ok or solutions(board) != 1 or herrings(board) < 3:
            continue
        seen.add(frozenset(cats))
        for c in cats:
            use[c] += 1
        boards.append(board)
    return boards


def as_json(boards, lang):
    i = {'en': 0, 'fr': 1, 'es': 2}[lang]
    return json.dumps([{'categories': [{'label': LABELS[c][i], 'states': g} for c, g in b]} for b in boards],
                      ensure_ascii=False)


PAGES = {'en': 'play/states-connections/index.html', 'fr': 'fr/play/states-connections/index.html',
         'es': 'es/play/states-connections/index.html'}
RX = re.compile(r'const PUZZLES = (\[.*?\]);\n', re.S)


def check():
    by_label = {lab[i]: k for k, lab in LABELS.items() for i in range(3)}
    n = 0
    ref = None
    for lang, p in PAGES.items():
        boards = json.loads(RX.search((ROOT / p).read_text()).group(1))
        shape = []
        for b in boards:
            board = [(by_label[c['label']], c['states']) for c in b['categories']]
            tiles = [x for _, g in board for x in g]
            assert len(tiles) == 16 and len(set(tiles)) == 16, (lang, b)
            for c, g in board:
                assert len(g) == 4 and set(g) <= SETS[c], (lang, c, g)
            assert solutions(board) == 1, (lang, b)
            shape.append(board)
            n += 1
        assert ref is None or shape == ref, 'the three languages differ'
        ref = shape
    print('States Connections: %d boards checked in 3 languages (%d each), one solution each' % (n, n // 3))


if __name__ == '__main__':
    if '--check' in sys.argv:
        check()
        sys.exit(0)
    boards = build()
    if '--write' in sys.argv:
        for lang, p in PAGES.items():
            f = ROOT / p
            h = f.read_text()
            assert RX.search(h), p
            f.write_text(RX.sub(lambda m: 'const PUZZLES = ' + as_json(boards, lang) + ';\n', h, count=1))
        check()
    else:
        print(as_json(boards, 'en'))
        print(len(boards), 'boards; category use:', {k: sum(1 for b in boards for c, _ in b if c == k) for k in CATS})
