#!/usr/bin/env python3
"""Link the first mention of each official source to the source itself.

The SEO/GEO/AEO audit of 30 November 2026 found 276 indexable pages that name
where their figures come from (the Census Bureau, the USPS standard, USGS, NOAA,
the BEA...) without one outbound link. Answer engines weigh a claim they can
trace, and a reader who wants to check a figure has nowhere to go. So, on every
indexable page, the first mention of each source in the reading text (inside
<main>, never in a link, a heading, a summary line, a button or a script)
becomes a link to that source's own site, once per page.

The link carries `data-cite`. build-sitemap-lastmod.py reduces such a link to
its text, so adding a citation changes no word a reader reads and re-dates no
page (the 26 November contextual links did, on 77 pages).

A source the page already links to, to any page of the same site, is left
alone. Idempotent: a re-run changes nothing. Skipped, like stamp-page-dates.py:
the homepages and archives (game screens), about, privacy, terms and the legal
notices (not edited during an AdSense review), and /careers/.

  python3 scripts/link-sources.py            # write
  python3 scripts/link-sources.py --dry-run  # counts and every linked phrase
"""
import collections, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SKIP = re.compile(r'^/((fr|es)/)?((about|privacy|terms|legal|mentions-legales|aviso-legal|archive)/)?$|^/careers/')
EEUU = r'(?:los )?(?:EE\. ?UU\.|Estados Unidos)'
# key: (url, host pattern that counts as "already linked", phrase pattern)
SOURCES = {
    'census': ('https://www.census.gov/', r'(?:www2?\.|data\.)?census\.gov',
               r'(?:United States|U\.S\.|US) Census Bureau|Census Bureau|U\.S\. Census|US Census'
               rf'|Oficina del Censo(?: de {EEUU})?|Bureau du recensement(?: des États-Unis)?'),
    'usps': ('https://pe.usps.com/text/pub28/28apb.htm', r'(?:pe\.|www\.)?usps\.com',
             r'(?:United States|U\.S\.|US) Postal Service|USPS'
             rf'|Servicio Postal(?: de {EEUU})?|[Ss]ervice postal (?:américain|des États-Unis)'),
    'usgs': ('https://www.usgs.gov/', r'(?:www\.)?usgs\.gov',
             r'(?:United States|U\.S\.|US) Geological Survey|USGS|Servicio Geológico de ' + EEUU),
    'ngs': ('https://geodesy.noaa.gov/', r'geodesy\.noaa\.gov|www\.ngs\.noaa\.gov',
            r'National Geodetic Survey|NGS'),
    'nps': ('https://www.nps.gov/', r'(?:www\.)?nps\.gov',
            r'National Park Service|Servicio de Parques Nacionales|Service des parcs nationaux|NPS'),
    'noaa': ('https://www.noaa.gov/', r'(?:www\.)?noaa\.gov', r'NOAA'),
    'bea': ('https://www.bea.gov/', r'(?:www\.|apps\.)?bea\.gov',
            r'Bureau of Economic Analysis|BEA'),
    'bls': ('https://www.bls.gov/', r'(?:www\.|data\.)?bls\.gov',
            r'Bureau of Labor Statistics|BLS'),
    'meric': ('https://meric.mo.gov/data/cost-living-data-series', r'meric\.mo\.gov',
              r'Missouri Economic Research and Information Center|MERIC'),
    'nara': ('https://www.archives.gov/electoral-college', r'(?:www\.)?archives\.gov',
             r'National Archives|Archivos Nacionales|Archives nationales|NARA'),
    'mit': ('https://electionlab.mit.edu/', r'electionlab\.mit\.edu',
            r'MIT Election (?:Data and Science )?Lab'),
    'fema': ('https://www.fema.gov/', r'(?:www\.)?fema\.gov', r'FEMA'),
}
# A mention that is not about what the linked page covers: "Federal (USPS)" in a
# table of federal and state powers is the postal service, not its address standard.
EXCEPT = {('/es/learn/sistema-federal-eeuu/', 'usps'), ('/fr/learn/systeme-federal-americain/', 'usps')}
PHRASE = {k: re.compile(rf'(?<![\w/.-])(?:{p})(?![\w-])') for k, (_, _, p) in SOURCES.items()}
# Text inside these is never linked: a link inside a link is invalid, and a
# heading, a <summary> line or a button is not where a citation reads well.
NO_LINK = {'a', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'summary', 'button', 'label',
           'option', 'nav', 'code', 'title', 'th'}
OPAQUE = re.compile(r'<(script|style|template|svg|noscript|textarea)\b.*?</\1>', re.S | re.I)
TAG = re.compile(r'(<[^>]+>)')
TAG_NAME = re.compile(r'<\s*(/?)\s*([a-zA-Z0-9]+)')


def indexable():
    src = (ROOT / 'functions' / '_sitemap-lastmod.js').read_text(encoding='utf-8')
    return sorted(set(re.findall(r'"(/[^"]*)": "\d{4}-\d{2}-\d{2}"', src)))


def link_page(s, log, url=''):
    m = re.search(r'<main\b.*?</main>', s, re.S)
    if not m:
        return s, 0
    todo = [k for k, (_, host, _) in SOURCES.items()
            if not re.search(rf'href="https?://{host}(?:[/"?#])', s) and (url, k) not in EXCEPT]
    if not todo:
        return s, 0
    region = m.group(0)
    masked = []

    def keep(mo):
        masked.append(mo.group(0))
        return f'\x00{len(masked) - 1}\x00'
    region = OPAQUE.sub(keep, region)
    parts = TAG.split(region)
    depth = collections.Counter()
    added = 0
    for i, part in enumerate(parts):
        if not part:
            continue
        if part.startswith('<'):
            t = TAG_NAME.match(part)
            if t and t.group(2).lower() in NO_LINK and not part.endswith('/>'):
                name = t.group(2).lower()
                depth[name] += -1 if t.group(1) else 1
                depth[name] = max(depth[name], 0)
            continue
        if any(depth.values()) or not todo:
            continue
        out, rest = '', part
        while todo:
            hits = [(mo.start(), -len(mo.group(0)), k, mo) for k in todo
                    for mo in [PHRASE[k].search(rest)] if mo]
            if not hits:
                break
            _, _, k, mo = min(hits)
            phrase = mo.group(0)
            log[k].append(phrase)
            out += rest[:mo.start()] + f'<a href="{SOURCES[k][0]}" rel="noopener" data-cite>{phrase}</a>'
            rest = rest[mo.end():]
            todo.remove(k)
            added += 1
        parts[i] = out + rest
    if not added:
        return s, 0
    region = ''.join(parts)
    region = re.sub(r'\x00(\d+)\x00', lambda mo: masked[int(mo.group(1))], region)
    return s[:m.start()] + region + s[m.end():], added


def main():
    dry = '--dry-run' in sys.argv
    urls = [u for u in indexable() if not SKIP.match(u)]
    log, pages, links = collections.defaultdict(list), 0, 0
    for u in urls:
        f = ROOT / u.strip('/') / 'index.html'
        s = f.read_text(encoding='utf-8')
        new, n = link_page(s, log, u)
        if n:
            pages += 1
            links += n
            if not dry:
                f.write_text(new, encoding='utf-8')
    print(f'link-sources: {len(urls)} pages read, {pages} {"would get" if dry else "got"} {links} source links')
    for k in SOURCES:
        print(f'  {k:7} {len(log[k]):4}  {dict(collections.Counter(log[k]).most_common())}')


if __name__ == '__main__':
    main()
