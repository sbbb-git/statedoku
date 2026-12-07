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
    lm = dict(re.findall(r'"(/[^"]*)": "(\d{4}-\d{2}-\d{2})"', (ROOT / 'functions' / '_sitemap-lastmod.js').read_text()))
    path = lambda r: r['url'].replace('https://statedoku.com', '')
    hubs = [r for r in rows if path(r) in HUBS and not r['coverageState'].startswith('Submitted')]
    stale = [r for r in rows if r['coverageState'].startswith(('Crawled', 'Excluded'))
             and (r.get('lastCrawlTime') or '')[:10] < lm.get(path(r), '')]
    stale.sort(key=lambda r: (0 if r['coverageState'].startswith('Excluded') else 1, r.get('lastCrawlTime') or ''))
    date = src.stem.replace('gsc-index-', '')
    out = [f'# Pages to request indexing for, by hand, in Search Console (reading of {date})', '',
           f'From `{src.name}`: {len(rows)} sitemap URLs read. Each page below was last crawled before its text last',
           'changed, so its refusal is a verdict on an old version. Search Console, URL inspection, paste the',
           'address, Request indexing; about ten a day is the quota.', '',
           f'## First: the hubs Google has not crawled ({len(hubs)})', '']
    out += [f'- [ ] https://statedoku.com{path(r)}  ({r["coverageState"]})' for r in hubs]
    out += ['', f'## Then: {len(stale)} pages judged on an old version, noindex leftovers and oldest verdicts first', '']
    out += [f'- [ ] https://statedoku.com{path(r)}  (last crawl {(r.get("lastCrawlTime") or "never")[:10]}, text changed {lm[path(r)]})'
            for r in stale]
    dest = ROOT / 'seo-snapshots' / f'reindex-requests-{date}.md'
    dest.write_text('\n'.join(out) + '\n')
    print(f'reindex-list: {len(rows)} URLs read, {len(hubs)} hubs and {len(stale)} stale verdicts written to {dest.name}')


if __name__ == '__main__':
    main()
