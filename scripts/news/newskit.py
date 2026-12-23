"""Shared by the news articles: data, sunrise arithmetic, choropleths, tables."""
import datetime as dt, html, json, math, sys
from pathlib import Path
from zoneinfo import ZoneInfo
sys.path.insert(0, str(Path(__file__).resolve().parents[1])); sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'population'))
from article_kit import *
N = json.loads((ROOT / 'scripts/data/news-2026-12.json').read_text(encoding='utf-8'))
CIV = json.loads((ROOT / 'scripts/data/news-2026-12-civics.json').read_text(encoding='utf-8'))
MID = json.loads((ROOT / 'scripts/data/midterms-2026.json').read_text(encoding='utf-8'))
NAME = {s['id']: s['names']['en'] for s in STATES}
AB = sorted(NAME, key=NAME.get)
MAPS = ROOT / 'img/maps/news'; MAPS.mkdir(parents=True, exist_ok=True)
D_, R_, G_ = '#2563EB', '#DC2626', '#CBD5E1'
VB, PATHS = us_paths()

def link(u, t=None): return f'<a href="/states/{SLUG[NAME[u]]}/">{t or NAME[u]}</a>'
def names(us, links=False):
    a = [link(u) if links else NAME[u] for u in us]
    return a[0] if len(a) == 1 else ', '.join(a[:-1]) + ' and ' + a[-1]
def ext(u, t): return f'<a href="{u}" rel="noopener">{t}</a>'
def table(head, rows, num=()):
    th = ''.join(f'<th{" class=n" if i in num else ""}>{h}</th>' for i, h in enumerate(head)).replace('class=n', 'class="n"')
    tr = '\n'.join('        <tr>' + ''.join(f'<td{(chr(32) + chr(99) + "lass=" + chr(34) + "n" + chr(34)) if i in num else ""}>{c}</td>' for i, c in enumerate(r)) + '</tr>' for r in rows)
    return f'    <div class="tbl-scroll"><table class="tbl">\n      <thead><tr>{th}</tr></thead>\n      <tbody>\n{tr}\n      </tbody>\n    </table></div>'
def usmap(name, title, fill, tip):
    p = ''.join(f'<path d="{rd(d)}" fill="{fill(u)}" stroke="#fff" stroke-width="1"><title>{html.escape(tip(u))}</title></path>' for u, d in PATHS.items())
    w, h = VB.split()[2:]
    (MAPS / name).write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{VB}" width="{w}" height="{h}" role="img"><title>{html.escape(title)}</title>{p}</svg>\n', encoding='utf-8')
def fig(name, alt, legend, note=''):
    s = (MAPS / name).read_text(encoding='utf-8'); w, h = re.search(r'width="([\d.]+)" height="([\d.]+)"', s).groups()
    lg = ''.join(f'<span class="lg"><i style="background:{c}"></i>{t}</span>' for c, t in legend)
    return f'    <figure class="map-fig"><img src="/img/maps/news/{name}?v=1" alt="{html.escape(alt)}" width="{round(float(w))}" height="{round(float(h))}" loading="lazy"><figcaption>{lg}{("<span>" + note + "</span>") if note else ""}</figcaption></figure>'
def cta(h, p, a, t): return f'    <div class="cta-card"><h3>{h}</h3><p>{p}</p><a href="{a}">{t}</a></div>'

ZONE = {**{u: 'America/New_York' for u in 'CT DE FL GA ME MD MA NH NJ NY NC OH PA RI SC VT VA WV'.split()}, 'IN': 'America/Indiana/Indianapolis', 'KY': 'America/Kentucky/Louisville', 'MI': 'America/Detroit',
        **{u: 'America/Chicago' for u in 'AL AR IL IA KS LA MN MS MO NE ND OK SD TN TX WI'.split()}, **{u: 'America/Denver' for u in 'CO MT NM UT WY'.split()}, 'ID': 'America/Boise', 'AZ': 'America/Phoenix',
        **{u: 'America/Los_Angeles' for u in 'CA NV OR WA'.split()}, 'AK': 'America/Anchorage', 'HI': 'Pacific/Honolulu'}
def sun(lat, lon, d):
    """Sunrise and sunset in minutes UTC (NOAA solar calculator equations)."""
    out = []
    for sign in (-1, 1):
        ut = 12 - lon / 15
        for _ in range(3):
            jd = d.toordinal() + 1721424.5 + ut / 24; T = (jd - 2451545) / 36525
            L = (280.46646 + T * (36000.76983 + T * .0003032)) % 360; A = 357.52911 + T * (35999.05029 - .0001537 * T); e = .016708634 - T * (.000042037 + .0000001267 * T)
            a = math.radians(A); C = math.sin(a) * (1.914602 - T * .004817) + math.sin(2 * a) * .019993 + math.sin(3 * a) * .000289
            om = math.radians(125.04 - 1934.136 * T); lam = math.radians(L + C - .00569 - .00478 * math.sin(om))
            ob = math.radians(23 + (26 + 21.448 / 60) / 60 - .0130042 * T + .00256 * math.cos(om)); dec = math.asin(math.sin(ob) * math.sin(lam))
            y = math.tan(ob / 2) ** 2; l = math.radians(L)
            eq = 4 * math.degrees(y * math.sin(2 * l) - 2 * e * math.sin(a) + 4 * e * y * math.sin(a) * math.cos(2 * l) - .5 * y * y * math.sin(4 * l) - 1.25 * e * e * math.sin(2 * a))
            la = math.radians(lat); ha = math.degrees(math.acos(math.cos(math.radians(90.833)) / (math.cos(la) * math.cos(dec)) - math.tan(la) * math.tan(dec)))
            m = 720 - 4 * lon - eq + sign * 4 * ha; ut = m / 60
        out.append(m)
    return out
def clock(m):
    m = round(m); h, mi = divmod(m % 1440, 60); return f'{(h - 1) % 12 + 1}:{mi:02d} {"am" if h < 12 else "pm"}'
def std(u):          # winter offset, minutes
    return int(dt.datetime(2027, 1, 10, 12, tzinfo=ZoneInfo(ZONE[u])).utcoffset().total_seconds() // 60)
