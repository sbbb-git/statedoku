#!/bin/sh
# Rebuilds the population, map and state-list pages, then the links every
# generator drops. Commit, then run build-sitemap-lastmod.py for the dates.
set -e
cd "$(dirname "$0")/.."
python3 scripts/population/build-population.py
python3 scripts/population/add-state-population.py
python3 scripts/timezones/add-time-zones.py
python3 scripts/add-abbreviations.py
python3 scripts/maps/build-map-pages.py
python3 scripts/build-state-list-page.py
python3 scripts/news/build-news.py
python3 scripts/news/link-news.py
python3 scripts/link-sources.py | tail -1
