# Audience readings

One JSON file per week, written by `.github/workflows/seo-snapshot.yml` and
committed automatically. Nothing here is served: the directory is listed in
`.deployignore`, checked by the deploy guard, and excluded from the deploy
trigger so archiving a reading never republishes the site.

    audience-YYYY-MM-DD.json

## Why this exists

The search collectors measure arrivals from search engines and can say nothing
about use. To Search Console a click on `/learn/states-and-capitals/` and a
solved puzzle look identical, so the site could grow to roughly 600 Bing clicks
a week with nobody able to tell whether the game was being played at all. On 22
September 2026 the page-level Bing reading showed 70% of clicks landing on
`learn/` and thirteen on the homepage, where the daily game lives. That is a
question about the product, and only this reading answers it.

## What a file holds

`gameplay` is the whole of `GET /api/stats`: event totals by type, a thirty day
daily breakdown with starts, solves, losses and average solve time, top
countries and languages, the mistakes distribution, the count of distinct
puzzles played, and from 7 December 2026 the mini-games (`play`, below).

`subscribers` holds only `summary` (total, active, inactive, distinct languages
and countries) and `breakdowns` (by language, by send hour, by country).

### The mini-games, from 7 December 2026

Until that day the 21 mini-games were counted in GA4 only, which loads after
cookie consent and so sees about one visitor in five: nobody could say which
games were played. `js/play-kit.js` now also sends three events to the site's
own `/api/events`, with no cookie and no identifier, for every visitor:

| event | sent when | carries |
| --- | --- | --- |
| `play_start` | a game starts: Start, Play again, New game, or the first tap on a map | game, lang, mode, src |
| `play_complete` | a normal game ends (won or lost) | the same, plus score and total |
| `play_retry` | a retry round starts ("Retry the N you missed") | the same, plus total: how many items are retried |

A row in the D1 table `events` then holds, besides what every row holds
(`event_type`, `timestamp`, `country` from Cloudflare, `lang`, `src`):
`game` (one of the 21 slugs, anything else is refused), `mode` (`default`,
`easy`, `normal`, `hard`, `all` for Place the State, `random` for Capitals
Match's random board), `score` and `total` (integers from 0 to 100, `score`
only on `play_complete`). `puzzle_date` on a game row is the UTC day the
event was received, set by the server. A game row never carries
`time_seconds`, `mistakes` or `streak`, and a puzzle row never carries the
four game columns. Nothing in a row says who played: no IP, no id, no user
agent. The end of a retry round is not sent; a retry never counts as a
finish.

`gameplay.play` (null until the first event after the deploy has added the
columns) is what the weekly reading uses:

- `play.games`: one entry per game with an event in the last 14 days, sorted
  by starts: `starts_7d`, `finishes_7d`, `retries_7d`, the same three with
  `_prev_7d` for the 7 days before, and `avg_score_pct_7d` /
  `avg_score_pct_prev_7d`, the average share of right answers in finished
  games (0 to 100).
- `play.by_lang`: `lang`, `event_type`, `last_7d`, `prev_7d`.
- `by_source` (already there for the daily game) now also has rows whose
  `event_type` is `play_start`, `play_complete` or `play_retry`: which kind
  of visit plays the games.

How to read it: many starts and few finishes is a game that loses its
players before the end; retries against finishes says whether the retry is
used; a low `avg_score_pct_7d` with few retries is a game that is too hard to
want to correct. Under about 20 events a figure is noise.

Three things not to misread. `totals` counts every event type, so it gains
the three `play_*` rows on 7 December 2026. `daily`, `countries`, `langs`,
`mistakes_dist` and `unique_puzzles_30d` stay the daily game's alone: the
game rows are kept out of them, so they do not jump that day. And these
counts are complete where GA4's are a fifth: never compare a D1 game count
with a GA4 one, compare D1 with D1 from 7 December 2026. A replay is a new
`play_start` (as in GA4); a retry round is not.

## What a file never holds, and how that is enforced

`GET /api/admin/subscribers` returns the `email_subscribers` table itself,
addresses included. **This repository is public.** Those addresses belong to
people who subscribed to a puzzle reminder and never agreed to appear in a git
history, and a git history is not something you can take back: an earlier
exposure here needed a rewrite of `main` and the objects stayed fetchable by
SHA afterwards.

So `scripts/collect-audience.mjs` does two separate things. It drops `email`,
`token`, `subscribers` and `rows` at any depth, and it then re-reads the
finished payload and refuses to write the file at all if anything matching an
email address survived. The second check exists because the first trusts the
endpoint's current shape, and shapes change.

Both are tested by making them fail: the guard is verified against an address
planted where the stripper does not look.

## Setting up the credentials

The collector warns and exits 0 when both secrets are absent, so the workflow
is harmless until they are set. Add them as GitHub repository secrets, under
Settings, Secrets and variables, Actions:

**`STATS_ADMIN_KEY`** is the value already set as `STATS_ADMIN_KEY` on the
Cloudflare Pages project. It gates `GET /api/stats`, which returns
aggregates only. It is sent as the `X-Admin-Key` header: the endpoint ignores
a key in the query string, which would end up in logs and browser history.

**`ADMIN_API_KEY`** is the value already set as `ADMIN_API_KEY` on the Pages
project, the one the admin page asks for. It is sent as the `X-Admin-Key`
header.

Set either one alone and the collector gathers that half and says which half is
missing. Neither key is ever printed, and neither leaves the Actions runner.

## AdSense status

`adsense-YYYY-MM-DD.json`, from `scripts/collect-adsense.mjs`, says whether
statedoku.com is approved (`sites[].state`: `REQUIRES_REVIEW`, `GETTING_READY`,
`READY`, `NEEDS_ATTENTION`), whether Auto ads is on, the account's alerts, and
any policy issue Google has raised on a statedoku.com page.

It never holds earnings: reports and payments are not called. An AdSense
account covers every site its owner has added, so other sites are counted, not
named, the account display name is dropped, and the collector re-reads the
finished file and refuses to write it if any host other than statedoku.com (or
Google's own) or any email address survived. File names such as `ads.txt` are
not mistaken for hosts; that is tested.

Auth is OAuth with a refresh token, because the AdSense Management API does not
accept service accounts. Three repository secrets: `ADSENSE_CLIENT_ID`,
`ADSENSE_CLIENT_SECRET`, `ADSENSE_REFRESH_TOKEN`. If the OAuth app is left in
"Testing", Google expires its refresh tokens after 7 days; set it to "In
production". An `invalid_grant` in the log means the token needs issuing again.

## `behavior-YYYY-MM-DD.md`, visitor paths

Written by `scripts/report-behavior.py` from the GA4 reading of the same run.
Six sections: where visitors come from (channel and source), where they land
(landing page per source), where they stay (engagement time per visitor, pages
with at least 15 visitors), where they go next (previous page to next page),
where they leave, and how far they get in the games.

GA4's Data API has no exits metric, so exits are estimated: views of a page
minus views of any statedoku.com page whose referrer is that page. Reloads
count as neither. Back-button returns and second tabs blur it; read the exit
rate as an estimate, compare it week to week rather than as an absolute.

About half the `(direct)` sessions show almost no engagement and behave like
automated visits. Every table also gives engaged sessions; judge by those.

The GA4 cuts behind it (`collect-ga4.mjs`): `by_channel`, `landing_by_source`,
`transitions` (`pageReferrer` x `pagePath`, statedoku.com referrers only),
`events_by_page` and `events`. Each is optional, so one refused combination
does not lose the weekly reading. Game events: `puzzle_start`, `puzzle_solve`
and `puzzle_lost` on the daily game (once per puzzle per device), `play_start`
and `play_complete` on the 21 mini-games, `classroom_share` on the Share to
Classroom button. `play_start` and the daily-game events exist in GA4 from
12 October 2026. `play_retry` (a retry round started) exists from 7 December
2026, in GA4 after consent and in D1 for everyone; the complete count of the
mini-games is the D1 one, in `audience-*.json` (`gameplay.play`, above).
Until that day the five map games (13 colonies, border, Confederate, swing and
no-income-tax states) and States Connections let the board be clicked after a
game ended, each click ending it again: `play_complete` counts on those pages
are inflated in any window that starts before 12 October 2026.
