#!/usr/bin/env python3
"""List the pages worth a manual "Request indexing" in Search Console.

Google crawls about 28 of the site's 662 pages a week (5 December 2026), so a
page it refused months ago keeps that verdict whatever was done to it since.
This reads the latest seo-snapshots/gsc-index-*.json and lists, oldest verdict
first, every page whose last crawl is older than the date its text last
changed (functions/_sitemap-lastmod.js) and that is "crawled, not indexed" or
still "excluded by noindex", after the hubs Google has not crawled at all.
On 7 December 2026: 6 hubs and 101 pages, 71 of them last crawled between
May and August, before the August and October rewrites.

  python3 scripts/seo/reindex-list.py     # writes seo-snapshots/reindex-requests-<date>.md

From 12 December 2026 the list opens with the pages that left the index since
the previous reading (8 that week, /states/alaska/ among them, all "crawled,
not indexed"): a page leaving is urgent, and one judged on an old version is
the request most likely to bring it back (Virginia and Missouri symbols, near
the top of the 5 December list, were indexed a week later). A leaver crawled
after its last change was judged on the current text: a request will not
help, it needs work on the page, so it is listed apart.

The owner makes the requests by hand (about ten a day): there is no API for
it, and the Indexing API is for job and livestream pages only.
"""
import glob, json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
HUBS = ('/play/', '/fr/play/', '/es/play/', '/learn/', '/fr/learn/', '/es/learn/', '/states/', '/es/states/',
        '/regions/', '/cities/', '/facts/', '/quiz/')


def main():
    files = sorted(glob.glob(str(ROOT / 'seo-snapshots' / 'gsc-index-*.json')))
    if not files:
        sys.exit('reindex-list: no gsc-index reading')
    src = pathlib.Path(files[-1])
    rows = json.loads(src.read_text())['rows']
    prev = json.loads(pathlib.Path(files[-2]).read_text())['rows'] if len(files) > 1 else []
    was_in = {r['url'] for r in prev if r.get('verdict') == 'PASS'}
    lm = dict(re.findall(r'"(/[^"]*)": "(\d{4}-\d{2}-\d{2})"', (ROOT / 'functions' / '_sitemap-lastmod.js').read_text()))
    path = lambda r: r['url'].replace('https://statedoku.com', '')
    hubs = [r for r in rows if path(r) in HUBS and not r['coverageState'].startswith('Submitted')]
    stale = [r for r in rows if r['coverageState'].startswith(('Crawled', 'Excluded'))
             and (r.get('lastCrawlTime') or '')[:10] < lm.get(path(r), '')]
    stale.sort(key=lambda r: (0 if r['coverageState'].startswith('Excluded') else 1, r.get('lastCrawlTime') or ''))
    left = [r for r in rows if r['url'] in was_in and r.get('verdict') != 'PASS']
    left_stale = [r for r in left if r in stale]
    left_fresh = [r for r in left if r not in stale]
    stale = [r for r in stale if r not in left_stale]
    line = lambda r: (f'- [ ] https://statedoku.com{path(r)}  ({r["coverageState"]}, last crawl '
                      f'{(r.get("lastCrawlTime") or "never")[:10]}, text changed {lm.get(path(r), "?")})')
    date = src.stem.replace('gsc-index-', '')
    out = [f'# Pages to request indexing for, by hand, in Search Console (reading of {date})', '',
           f'From `{src.name}`: {len(rows)} sitemap URLs read. Each page below was last crawled before its text last',
           'changed, so its refusal is a verdict on an old version. Search Console, URL inspection, paste the',
           'address, Request indexing; about ten a day is the quota.', '']
    if prev:
        out += [f'## First: left the index since {pathlib.Path(files[-2]).stem.replace("gsc-index-", "")}, '
                f'judged on an old version ({len(left_stale)})', '']
        out += [line(r) for r in left_stale] or ['None.']
        out += ['', f'Also left, but crawled after their last change, so a request will not help; the page needs work ({len(left_fresh)}):', '']
        out += [line(r).replace('- [ ] ', '- ') for r in left_fresh] or ['None.']
        out += ['']
    out += [f'## Next: the hubs Google has not crawled ({len(hubs)})', '']
    out += [f'- [ ] https://statedoku.com{path(r)}  ({r["coverageState"]})' for r in hubs]
    out += ['', f'## Then: {len(stale)} pages judged on an old version, noindex leftovers and oldest verdicts first', '']
    out += [f'- [ ] https://statedoku.com{path(r)}  (last crawl {(r.get("lastCrawlTime") or "never")[:10]}, text changed {lm[path(r)]})'
            for r in stale]
    dest = ROOT / 'seo-snapshots' / f'reindex-requests-{date}.md'
    dest.write_text('\n'.join(out) + '\n')
    print(f'reindex-list: {len(rows)} URLs read ({len(prev)} in the previous reading), {len(left)} left the index, {len(hubs)} hubs and {len(stale)} stale verdicts written to {dest.name}')


if __name__ == '__main__':
    main()
