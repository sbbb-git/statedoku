#!/usr/bin/env python3
"""/learn/list-of-us-states/: the 50 states as a table, as text to copy and as files.
Writes data/us-states.csv, .json and .xlsx (needs openpyxl) and the page.
Population and FIPS codes come from the Census file read by population/popdata.py.
    python3 scripts/build-state-list-page.py
"""
import csv, html, json, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent)); sys.path.insert(0, str(Path(__file__).resolve().parent / 'population'))
from article_kit import *
import popdata as pop
raw = {r['NAME']: r for r in csv.DictReader(open(pop.SRC, encoding='latin-1'))}
REGION = {'1': 'Northeast', '2': 'Midwest', '3': 'South', '4': 'West'}
DIV = {'1': 'New England', '2': 'Middle Atlantic', '3': 'East North Central', '4': 'West North Central', '5': 'South Atlantic', '6': 'East South Central', '7': 'West South Central', '8': 'Mountain', '9': 'Pacific'}
R = []
for s in sorted(STATES, key=lambda s: s['names']['en']):
    n = s['names']['en']; c = raw[n]
    assert REGION[c['REGION']].lower() == s['region'], n
    R.append({'state': n, 'abbreviation': s['id'], 'capital': s['capital'], 'region': REGION[c['REGION']], 'division': DIV[c['DIVISION']], 'admitted': s['admitted'], 'fips': c['STATE'].zfill(2),
              'population_2026': pop.P[n]['pop'][2026], 'name_es': s['names']['es'], 'name_fr': s['names']['fr']})
assert len(R) == 50
with open(ROOT / 'data/us-states.csv', 'w', newline='', encoding='utf-8') as f:
    w = csv.DictWriter(f, R[0].keys()); w.writeheader(); w.writerows(R)
(ROOT / 'data/us-states.json').write_text('[\n' + ',\n'.join('  ' + json.dumps(r, ensure_ascii=False) for r in R) + '\n]\n', encoding='utf-8')
try:
    import openpyxl
    wb = openpyxl.Workbook(); ws = wb.active; ws.title = 'US states'; ws.append(list(R[0]))
    for r in R: ws.append(list(r.values()))
    for i, w_ in enumerate([18, 13, 16, 11, 20, 10, 7, 16, 22, 24]): ws.column_dimensions['ABCDEFGHIJ'[i]].width = w_
    for c in ws[1]: c.font = openpyxl.styles.Font(bold=True)
    ws.freeze_panes = 'A2'; out = ROOT / 'data/us-states.xlsx'
    rows = lambda w: [[c for c in r] for r in w.active.iter_rows(values_only=True)]
    if not out.exists() or rows(openpyxl.load_workbook(out)) != rows(wb): wb.save(out)   # the file carries its save time: written only when a cell changes
except ImportError: print('openpyxl missing: us-states.xlsx left as it was')
N = [r['state'] for r in R]; A = [r['abbreviation'] for r in R]; e = html.escape
F = [('names', 'State names, one per line', '\n'.join(N)), ('names-comma', 'State names, comma separated', ', '.join(N)),
     ('codes', 'Abbreviations, comma separated', ', '.join(A)), ('both', 'Names and abbreviations', '\n'.join(f'{n}, {a}' for n, a in zip(N, A))),
     ('capitals', 'States and capitals', '\n'.join(f'{r["state"]}: {r["capital"]}' for r in R)),
     ('html', 'HTML drop-down menu', '<select name="state">\n  <option value="">Select a state</option>\n' + '\n'.join(f'  <option value="{a}">{n}</option>' for n, a in zip(N, A)) + '\n</select>'),
     ('js', 'JavaScript object', 'const states = {\n' + ',\n'.join(f'  {a}: "{n}"' for n, a in zip(N, A)) + '\n};'),
     ('py', 'Python dictionary', 'states = {\n' + '\n'.join(f'    "{a}": "{n}",' for n, a in zip(N, A)) + '\n}'),
     ('sql', 'SQL insert', "INSERT INTO states (code, name) VALUES\n" + ',\n'.join(f"  ('{a}', '{n}')" for n, a in zip(N, A)) + ';')]
rows = '\n'.join(f'        <tr><td class="n">{i}</td><td><a href="/states/{SLUG[r["state"]]}/">{r["state"]}</a></td><td>{r["abbreviation"]}</td><td>{r["capital"]}</td><td>{r["region"]}</td><td class="n">{r["admitted"]}</td><td class="n">{r["fips"]}</td></tr>' for i, r in enumerate(R, 1))
fm = '\n'.join(f'''    <h3>{t}</h3>
    <div class="cp"><button type="button" data-copy="c-{k}">Copy</button><pre id="c-{k}" tabindex="0">{e(v)}</pre></div>''' for k, t, v in F)
from collections import Counter
first = Counter(n[0] for n in N); assert first['M'] == first['N'] == 8 and max(first.values()) == 8
assert sorted(set('ABCDEFGHIJKLMNOPQRSTUVWXYZ') - set(first)) == ['B', 'E', 'J', 'Q', 'X', 'Y', 'Z']
body = f'''    <p><strong>There are 50 US states, from Alabama to Wyoming.</strong> The table lists them in alphabetical order with their postal abbreviation, capital, region, year of statehood and FIPS code. Below it, the same list is ready to copy as plain text, HTML, JavaScript, Python or SQL.</p>
    <div class="dl"><a href="/data/us-states.csv" download>CSV</a><a href="/data/us-states.xlsx" download>Excel</a><a href="/data/us-states.json" download>JSON</a><a href="#copy">Copy as text</a></div>

    <h2>The 50 states in alphabetical order</h2>
    <div class="tbl-scroll">
    <table class="tbl">
      <thead><tr><th class="n">No.</th><th>State</th><th>Code</th><th>Capital</th><th>Region</th><th class="n">Statehood</th><th class="n">FIPS</th></tr></thead>
      <tbody>
{rows}
      </tbody>
    </table>
    </div>
    <p>Regions are the Census Bureau's four. Codes are the US Postal Service's. The FIPS code is the two-digit number federal data files use for each state; it follows the alphabet but skips a few numbers, so Wyoming is 56.</p>

    <h2 id="copy">Copy the list of states</h2>
{fm}

    <h2>What the files contain</h2>
    <p>The <a href="/data/us-states.csv" download>CSV</a>, <a href="/data/us-states.xlsx" download>Excel</a> and <a href="/data/us-states.json" download>JSON</a> files hold one row per state: name, abbreviation, capital, Census region and division, year of statehood, FIPS code, population on July 1, 2026, and the name in Spanish and French. Washington, D.C. (DC, FIPS 11) and the territories are not states and are left out. In a spreadsheet, format the FIPS column as text to keep the leading zeros.</p>
    <p>The files are free to use in any project. A link to this page is welcome.</p>

    <h2>Remembering all 50</h2>
    <p>Eight states start with M and eight with N, almost a third of the list between them. No state starts with B, E, J, Q, X, Y or Z. For the outlines and positions, use the <a href="/learn/us-map/">US map with state names</a>.</p>
    <div class="cta-card">
      <h3>How many can you name?</h3>
      <p>Statedoku is a daily grid: find nine states that fit the clues.</p>
      <a href="/">Play today's puzzle</a>
    </div>'''
JS = '''<script>
document.querySelectorAll('[data-copy]').forEach(function (b) {
  b.addEventListener('click', function () {
    var p = document.getElementById(b.dataset.copy), done = function () { b.textContent = 'Copied'; setTimeout(function () { b.textContent = 'Copy'; }, 1600); };
    var sel = function () { var r = document.createRange(); r.selectNodeContents(p); var s = getSelection(); s.removeAllRanges(); s.addRange(r); };
    if (navigator.clipboard) navigator.clipboard.writeText(p.textContent).then(done, sel); else { sel(); }
  });
});
</script>
'''
css = '''    .cp { position: relative; margin: 0 0 16px; } .cp pre { max-height: 190px; overflow: auto; margin: 0; padding: 12px 84px 12px 14px; background: #F8FAFC; border: 1px solid var(--border); border-radius: 8px; font-size: .82rem; line-height: 1.5; white-space: pre-wrap; }
    .cp button { position: absolute; right: 18px; top: 8px; padding: 6px 12px; border: 1px solid var(--navy); border-radius: 6px; background: #fff; color: var(--navy); font: inherit; font-size: .82rem; font-weight: 700; cursor: pointer; }
'''
faq = [('How many states are there in the USA?', 'Fifty. The last two, Alaska and Hawaii, joined in 1959. Washington, D.C. is a federal district and Puerto Rico is a territory, so neither is counted.'),
       ('What are the 50 states in alphabetical order?', ', '.join(N[:-1]) + ' and ' + N[-1] + '.'),
       ('What is the first state in alphabetical order?', 'Alabama. The last is Wyoming.'),
       ('Which letters do no state names start with?', 'B, E, J, Q, X, Y and Z. M and N are the most common first letters, with eight states each.')]
LANGS = {'en': '/learn/list-of-us-states/', 'fr': '/fr/learn/liste-des-50-etats/', 'es': '/es/learn/lista-de-los-50-estados/'}
p = render('en', LANGS['en'], 'List of US States: All 50, to Copy or Download (CSV, Excel)', 'The 50 US states in alphabetical order with abbreviations, capitals and FIPS codes. Copy the list as text, HTML or JavaScript, or download CSV, Excel or JSON.',
           'List of the 50 US states', 'In alphabetical order, with abbreviations and capitals. Copy it in one click or download it as CSV, Excel or JSON.', body, faq,
           [('/learn/us-map/', 'US map with state names'), ('/learn/states-and-capitals/', '50 states and capitals'), ('/learn/state-abbreviations/', 'State abbreviations'), ('/learn/states-by-population/', 'States by population'), ('/learn/states-by-statehood-year/', 'States by year of statehood'), ('/learn/states-by-region-list/', 'States by region'), ('/play/state-abbreviations/', 'Abbreviations game')],
           'List of US States', LANGS, og='/og/og-list-of-us-states.png', css=css,
           extra_ld=[{'@context': 'https://schema.org', '@type': 'Dataset', 'name': 'List of the 50 US states', 'description': 'The 50 US states with postal abbreviation, capital, Census region and division, year of statehood, FIPS code, July 2026 population and names in Spanish and French.', 'url': SITE + LANGS['en'],
                      'license': 'https://creativecommons.org/publicdomain/zero/1.0/', 'isAccessibleForFree': True, 'creator': {'@type': 'Organization', 'name': 'Statedoku', 'url': SITE + '/'},
                      'distribution': [{'@type': 'DataDownload', 'encodingFormat': m, 'contentUrl': f'{SITE}/data/us-states.{x}'} for x, m in (('csv', 'text/csv'), ('json', 'application/json'), ('xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'))]}])
f = ROOT / LANGS['en'].strip('/') / 'index.html'
i = p.rindex('</body>'); f.write_text(p[:i] + JS + p[i:], encoding='utf-8')
# The French and Spanish lists already exist: they declare the English one back.
for l in ('fr', 'es'):
    q = ROOT / LANGS[l].strip('/') / 'index.html'; t = q.read_text(encoding='utf-8')
    for k in LANGS:
        if f'hreflang="{k}"' not in t:
            t = t.replace('  <link rel="alternate" hreflang="x-default"', f'  <link rel="alternate" hreflang="{k}" href="{SITE}{LANGS[k]}">\n  <link rel="alternate" hreflang="x-default"', 1)
    t = re.sub(r'(hreflang="x-default" href=")[^"]*', rf'\g<1>{SITE}{LANGS["en"]}', t); q.write_text(t, encoding='utf-8')
print('list page, 3 files')
