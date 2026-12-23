#!/usr/bin/env python3
"""One "In the news" line on the state pages and related guides, to the news articles.

Placed before the game line, between news-links markers. Navigation, like the
game line: build-sitemap-lastmod.py ignores it, so it re-dates no page. Never put
prose inside the markers. Idempotent; re-run after build-news.py or any page
generator. An article that is retired: drop it from A and run again.
    python3 scripts/news/link-news.py
"""
import json, re
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
import sys; sys.path.insert(0, str(ROOT / 'scripts/news')); from newskit import NAME as AB
ST = {n: n.lower().replace(' ', '-') for n in AB.values()}
A = {'gov': ('us-governors-list', 'governors in 2027'), 'sen': ('us-senators-by-state', 'senators and House seats by state'), 'wage': ('minimum-wage-by-state', 'minimum wage by state in 2027'),
     'dst': ('permanent-daylight-saving-time', 'permanent daylight saving time by state'), 'chi': ('chiricahua-national-park', 'Chiricahua, the 64th national park'), 'col': ('colorado-river-cuts-2027', 'Colorado River cuts in 2027'),
     'ill': ('illinois-indiana-border', 'could Illinois counties join Indiana?'), 'red': ('redistricting-by-state-2026', 'the states that redrew their House maps'), 'heat': ('2026-heat-records-by-state', '2026 heat records by state'), '51': ('51st-state', 'will there be a 51st state?')}
LOCAL = {'chi': ['Arizona'], 'ill': ['Illinois', 'Indiana', 'Oregon', 'Idaho'], 'col': ['Arizona', 'California', 'Nevada', 'Colorado', 'Utah', 'Wyoming', 'New Mexico'],
         'red': ['Texas', 'North Carolina', 'Ohio', 'California', 'Utah', 'Florida', 'Tennessee', 'Louisiana', 'Alabama', 'Missouri', 'Virginia', 'Indiana']}
CL = json.loads((ROOT / 'scripts/data/news-2026-12.json').read_text())['climate']
LOCAL['heat'] = [AB[u] for u in CL if CL[u]['rank'] == 1]
G = {'2026-midterm-elections': 'gov sen red', 'national-parks-by-state': 'chi', 'states-with-national-parks': 'chi', 'colorado-river-states': 'col', 'states-by-time-zone': 'dst', 'us-territories': '51', 'states-by-cost-of-living': 'wage',
     'cheapest-states-to-live': 'wage', 'most-expensive-states': 'wage', 'sales-tax-by-state': 'wage', 'no-income-tax': 'wage', 'states-most-natural-disasters': 'heat', 'states-with-deserts': 'heat col', 'house-seats-by-state-1910-2020': 'red sen',
     '2030-census-house-seats-projection': 'red sen', 'electoral-college': 'sen red', 'swing-states': 'gov sen', 'states-by-population': '51 ill', 'states-by-statehood-year': '51', 'presidential-election-maps': 'gov sen'}
OLD = re.compile(r'\n[ \t]*<!-- news-links -->.*?<!-- /news-links -->\n?', re.S)
def line(keys):
    a = [f'<a href="/learn/{A[k][0]}/" style="color:#0F2147;font-weight:700;">{A[k][1]}</a>' for k in keys]
    return '\n  <!-- news-links -->\n  <p class="news-links" style="margin:24px 0 8px;font-size:.98rem;"><strong>In the news:</strong> ' + ', '.join(a) + '</p>\n  <!-- /news-links -->\n'
def main():
    plan = {f'learn/{s}/index.html': k.split() for s, k in G.items()}
    for n, slug in ST.items(): plan[f'states/{slug}/index.html'] = [k for k in ('chi', 'ill', 'col', 'red', 'heat') if n in LOCAL[k]][:3] + ['gov', 'sen', 'wage']
    done = missing = 0
    for rel, keys in plan.items():
        p = ROOT / rel
        if not p.exists(): missing += 1; print('no page', rel); continue
        t = OLD.sub('', p.read_text(encoding='utf-8'))
        at = [t.find(m) for m in ('  <!-- practice-games -->', '  <p class="page-updated"', '</main>', '</article>') if m in t]
        i = at[0]; t2 = t[:i].rstrip('\n') + '\n' + line(keys) + '\n' + t[i:]
        if t2 != p.read_text(encoding='utf-8'): p.write_text(t2, encoding='utf-8'); done += 1
    print(f'{len(plan) - missing} pages carry the news line, {done} rewritten, {missing} missing')
if __name__ == '__main__': main()
