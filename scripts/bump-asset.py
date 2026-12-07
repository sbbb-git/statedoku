#!/usr/bin/env python3
"""Bump an asset's ?v= number everywhere it is referenced.

CLAUDE.md, "Cache-bust every asset edit": style.css, game.js, puzzle.js,
i18n.js, config.js and the other shared files are loaded with ?v=N on 2,000+
pages, and the zone's Browser Cache TTL means the bump is what reaches
returning players. Versions once drifted so far that French and Spanish
players kept an old game.js. This rewrites every tracked HTML page and every
page generator (scripts/**/*.py, *.cjs, *.mjs hardcode the versions too, so a
rebuilt page would otherwise bring the old number back), then checks that one
version is left.

  python3 scripts/bump-asset.py css/style.css          # next number
  python3 scripts/bump-asset.py js/game.js 31          # a given number
  python3 scripts/bump-asset.py --check                # every asset on one version

Only files git tracks are touched (git ls-files), so agent worktrees under
.claude/ and untracked copies are never read or rewritten.
"""
import collections, pathlib, re, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
TEXT = ('.html', '.py', '.cjs', '.mjs', '.js', '.json', '.md', '.txt', '.xml')
REF = re.compile(r'(/?(?:[\w.-]+/)*[\w.-]+\.(?:css|js))\?v=(\d+)')


def files():
    out = subprocess.run(['git', 'ls-files'], cwd=ROOT, capture_output=True, text=True, check=True).stdout.split('\n')
    return [ROOT / f for f in out if f.endswith(TEXT) and not f.startswith(('seo-snapshots/', 'audience-snapshots/'))]


def versions():
    seen = collections.defaultdict(collections.Counter)
    for f in files():
        for path, v in REF.findall(f.read_text(encoding='utf-8', errors='ignore')):
            seen[path.lstrip('/').split('/')[-1] if '/' not in path.lstrip('/') else path.lstrip('/')][v] += 1
    return seen


def main():
    if '--check' in sys.argv:
        bad = {a: dict(c) for a, c in versions().items() if len(c) > 1}
        print(f'bump-asset: {len(versions())} assets referenced with ?v=, {len(bad)} on more than one version')
        for a, c in sorted(bad.items()):
            print(f'  {a}: {c}')
        sys.exit(1 if bad else 0)
    asset = sys.argv[1].lstrip('/')
    name = re.escape(asset)
    pat = re.compile(r'(/?' + name + r')\?v=(\d+)')
    found = collections.Counter()
    for f in files():
        for _, v in pat.findall(f.read_text(encoding='utf-8', errors='ignore')):
            found[int(v)] += 1
    if not found:
        sys.exit(f'bump-asset: no reference to {asset}?v= in tracked files')
    new = int(sys.argv[2]) if len(sys.argv) > 2 else max(found) + 1
    changed = refs = 0
    for f in files():
        s = f.read_text(encoding='utf-8', errors='ignore')
        t, n = pat.subn(lambda m: f'{m.group(1)}?v={new}', s)
        if n and t != s:
            f.write_text(t, encoding='utf-8')
            changed += 1
            refs += n
    print(f'bump-asset: {asset} {dict(sorted(found.items()))} -> v={new}, {refs} references in {changed} files')


if __name__ == '__main__':
    main()
