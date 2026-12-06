#!/usr/bin/env python3
"""Cost-of-living tables from one dataset: MERIC's state index for one quarter.

Reads scripts/data/cost-of-living/meric-<period>.json (read from
meric.mo.gov, US = 100; DC and Puerto Rico are kept there but are not
states) and writes, between <!-- col:<name> --> markers:
  learn/most-expensive-states/   col:top10   the ten highest of the 50 states
  learn/states-by-cost-of-living/ col:cheap10 and col:dear10, index and housing
  learn/cheapest-states-to-live/  col:cheapcap, index, housing and capital
Then checks every figure the three pages quote next to a state name against
the data (visible text only, not JSON-LD), so a new quarter cannot leave an old number in the prose: run it,
read what it reports, fix the prose, run it again. Ranks are over the 50
states only.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / 'scripts' / 'data' / 'cost-of-living' / 'meric-2026q3.json'
EXP = ROOT / 'learn' / 'most-expensive-states' / 'index.html'
ALL = ROOT / 'learn' / 'states-by-cost-of-living' / 'index.html'
CHEAP = ROOT / 'learn' / 'cheapest-states-to-live' / 'index.html'
FR = ROOT / 'fr' / 'learn' / 'etats-moins-chers-vivre' / 'index.html'

d = json.loads(DATA.read_text(encoding='utf-8'))
S = {k: v for k, v in d['states'].items() if k not in ('District of Columbia', 'Puerto Rico')}
assert len(S) == 50, len(S)
_ST = json.loads((ROOT / 'data' / 'states.json').read_text(encoding='utf-8'))
SLUG = {s['names']['en']: s['names']['en'].lower().replace(' ', '-') for s in _ST}
CAPITAL = {s['names']['en']: s['capital'] for s in _ST}
FRNAME = {s['names']['en']: s['names']['fr'] for s in _ST}
dear = sorted(S, key=lambda k: -S[k]['index'])
cheap = sorted(S, key=lambda k: S[k]['index'])


def link(n):
    return f'<a href="/states/{SLUG[n]}/">{n}</a>'


def rank_rows(names, cols, desc):
    """Rank over all 50 states, highest first when desc; equal indexes share a rank, (MERIC prints its ranks without gaps; these use the usual 1, 2, 2, 4)."""
    out = []
    for n in names:
        v = S[n]['index']
        i = 1 + sum(1 for m in S if (S[m]['index'] > v if desc else S[m]['index'] < v))
        cells = ''.join(f'<td>{CAPITAL[n]}</td>' if c == 'capital' else f'<td>{S[n][c]:.1f}</td>' for c in cols)
        out.append(f'        <tr><td>{i}</td><td>{link(n)}</td>{cells}</tr>')
    return '\n'.join(out)


def check_ranks(body):
    r = [int(x) for x in re.findall(r'<tr><td>(\d+)</td>', body)]
    assert r[0] == 1 and r == sorted(r), r
    return body


def put(html, name, body):
    a, b = f'<!-- col:{name} -->', f'<!-- /col:{name} -->'
    check_ranks(body)
    i, j = html.index(a) + len(a), html.index(b)
    return html[:i] + '\n' + body + '\n        ' + html[j:]


exp = EXP.read_text(encoding='utf-8')
exp = put(exp, 'top10', rank_rows(dear[:10], ['index'], True))
EXP.write_text(exp, encoding='utf-8')
allp = ALL.read_text(encoding='utf-8')
allp = put(allp, 'cheap10', rank_rows(cheap[:10], ['index', 'housing'], False))
allp = put(allp, 'dear10', rank_rows(dear[:10], ['index', 'housing'], True))
ALL.write_text(allp, encoding='utf-8')
ch = CHEAP.read_text(encoding='utf-8')
ch = put(ch, 'cheapcap', rank_rows(cheap[:10], ['index', 'housing', 'capital'], False))
CHEAP.write_text(ch, encoding='utf-8')

# French page: the same ten and ten, French names, decimal comma, and the
# one-line note each row already carries (kept by state, so a new quarter
# reorders the rows without losing them; a state new to a list gets none).
def fr_rows(html, name, names, desc):
    a, b = f'<!-- col:{name} -->', f'<!-- /col:{name} -->'
    old = html[html.index(a):html.index(b)]
    notes = {re.search(r'href="/states/([^/]+)/"', r).group(1): re.findall(r'<td>([^<]*)</td>', r)[-1]
             for r in re.findall(r'<tr>.*?</tr>', old)}
    out = []
    for n in names:
        v = S[n]['index']
        i = 1 + sum(1 for m in S if (S[m]['index'] > v if desc else S[m]['index'] < v))
        out.append(f'        <tr><td>{i}</td><td><a href="/states/{SLUG[n]}/">{FRNAME[n]}</a></td>'
                   f'<td>{v:.1f}'.replace('.', ',') + f'</td><td>{notes.get(SLUG[n], "")}</td></tr>')
    return put(html, name, '\n'.join(out))


fr = FR.read_text(encoding='utf-8')
fr = fr_rows(fr, 'fr-cheap', cheap[:10], False)
fr = fr_rows(fr, 'fr-dear', dear[:10], True)
FR.write_text(fr, encoding='utf-8')

# Every figure in the reading text that follows a state name must be one of
# that state's seven values ("N in <State>" counts for the state after it).
# A sentence that names several states, like a range, is accepted when the
# figure belongs to any state named in that sentence.
names = sorted(list(S) + ['District of Columbia'], key=len, reverse=True)
allv = {**S, 'District of Columbia': d['states']['District of Columbia']}
name_re = re.compile('|'.join(re.escape(n) for n in names))
bad = checked = 0
for path in (EXP, ALL, CHEAP):
    text = re.sub(r'<script[^>]*>.*?</script>|<style[^>]*>.*?</style>', ' ', path.read_text(encoding='utf-8'), flags=re.S)
    text = re.sub(r'<!-- col:\w+ -->.*?<!-- /col:\w+ -->', ' ', text, flags=re.S)
    text = re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', text))
    for sent in re.split(r'(?<=[.!?])\s', text):
        found = [(m.start(), m.end(), m.group(0)) for m in name_re.finditer(sent)]
        for m in re.finditer(r'\b(\d{2,3}\.\d)\b', sent):
            after = re.match(r'\s+in\s+(' + name_re.pattern + ')', sent[m.end():])
            before = [f for f in found if f[1] <= m.start() and m.start() - f[1] <= 60]
            if after:
                n = after.group(1)
            elif before:
                n = max(before)[2]
            else:
                continue
            v = float(m.group(1))
            checked += 1
            if v in allv[n].values() or any(v in allv[f[2]].values() for f in found):
                continue
            bad += 1
            print(f'{path.relative_to(ROOT)}: {n} quoted at {v}, data has index {allv[n]["index"]}')
print(f'tables written: top 10, cheapest 10, most expensive 10 ({d["period"]}); {checked} quoted figures checked, {bad} wrong')
sys.exit(1 if bad else 0)
