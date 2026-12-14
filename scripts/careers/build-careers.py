#!/usr/bin/env python3
"""Builds /careers/ and one page per open internship from OPENINGS below.

The owner asked on 22 November 2026 for real, paid internships for Americans,
in English, localised in New York. Terms he chose: $20 an hour, 20 hours a
week, January to June 2027, remote, engaged as independent contractors and
paid through Deel. Every page carries a JobPosting (Google's job results) whose
description is the text shown on the page, nothing more.

Rules (Google's job-posting guidelines, and the site's):
- an opening is real and staffed; when it is filled or the deadline passes,
  remove it from OPENINGS, re-run, and add a 301 from its URL to /careers/
  in _redirects, so no expired JobPosting stays online;
- the hub lists the openings and carries no JobPosting;
- pay, hours, dates and location are the owner's; never change them here
  without his word;
- no ad code on these pages.

    python3 scripts/careers/build-careers.py           # writes the pages
    python3 scripts/careers/build-careers.py --check   # fails if a page is stale
"""
import html, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SITE = 'https://statedoku.com'
POSTED = '2026-11-22'                      # an opening's own 'posted' overrides it
DEADLINE = '2026-12-20'                    # last day to apply, New York time; an opening's own 'deadline' overrides it
EMAIL = 'contact@statedoku.com'
MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
          'September', 'October', 'November', 'December']


def deadline(o):
    return o.get('deadline', DEADLINE)


def nice(d):
    y, m, day = d.split('-')
    return f'{MONTHS[int(m) - 1]} {int(day)}, {y}'


# Two kinds of opening (14 December 2026). The pay, hours, dates and location
# are the owner's: never change them without his word.
#  intern: the four internships of 22 November and the SEO and GEO one.
#  job:    full-time, permanent, employed through Deel as employer of record
#          (owner's choice, 14 December 2026: $65,000 to $80,000, start March
#          2027, apply by January 31, 2027). New York law asks every posting
#          for work done in the state to show a good-faith pay range.
INTERN_TERMS = [
    ('Pay', '$20 per hour before tax, about $1,730 a month at 20 hours a week, paid monthly through Deel'),
    ('Hours', '20 hours a week, on your own schedule, plus one video call a week'),
    ('Dates', 'January to June 2027 (six months)'),
    ('Location', 'Fully remote, for candidates living in New York State'),
    ('Status', 'Paid internship, as an independent contractor'),
]
JOB_TERMS = {
    'seo-geo-specialist': [
        ('Salary', '$65,000 to $80,000 a year before tax, depending on experience, paid monthly through Deel'),
        ('Hours', 'Full time, 40 hours a week, on a flexible schedule, plus one video call a week'),
        ('Start', 'March 2027'),
        ('Location', 'Fully remote, for candidates living in New York State'),
        ('Contract', 'Permanent, full-time employment, with Deel as employer of record in the United States'),
    ],
}


def terms(o):
    t = JOB_TERMS[o['slug']] if o.get('kind') == 'job' else INTERN_TERMS
    return t + [('Apply by', nice(deadline(o)))]

ABOUT_SD = ('Statedoku is a free daily geography puzzle about the 50 US states: a 3 by 3 grid where '
            'each state must match a row clue and a column clue. The site also has 21 mini-games and '
            'about 180 articles across English, French and Spanish, and posts short videos on '
            'TikTok, YouTube and X. It is built by one developer, the founder, who works from France, '
            'six hours ahead of New York. Its players are puzzle fans, students and teachers, many of '
            'them in the United States.')

COMMON_PROFILE = [
    'You are a college student, undergraduate or graduate, or you graduated in 2025 or 2026.',
    'You live in New York State and are authorized to work in the United States.',
    'You write clear English and you finish what you start without being chased.',
    'You like maps, geography or puzzles. You do not need to know every state capital.',
]
JOB_PROFILE = [
    'You live in New York State and are authorized to work in the United States.',
    'You write clear English and you finish what you start without being chased.',
    'You like maps, geography or puzzles. You do not need to know every state capital.',
]

HOW_YOU_WORK = [
    'The job is fully remote. You work 20 hours a week, when it suits you.',
    'You meet the founder on one video call a week, in the New York morning, and write a short note every Friday on what you did.',
    'You are engaged as an independent contractor by the founder of Statedoku and paid $20 an hour, before tax, each month through Deel, a payroll platform that handles the contract and the payments.',
]
HOW_YOU_WORK_JOB = [
    'The job is fully remote. You work 40 hours a week, on a schedule you agree with the founder.',
    'You meet the founder on one video call a week, in the New York morning, and write a short note every Friday on what you did and what moved.',
    'You are employed full time through Deel, the employer of record that signs your contract in the United States, runs the payroll and withholds the taxes. Your salary is paid monthly.',
]


def process(o):
    d = nice(deadline(o))
    if o.get('kind') == 'job':
        return [f'Send the form on this page by {d}, with your résumé as a PDF and five lines answering the question below.',
                'If your profile fits, a 45-minute video call with the founder in February 2027, where you walk us through your answer.',
                'A second call on how you would spend your first three months.',
                'An answer within a week of that call, and a start in March 2027.']
    call = ('before the end of December' if deadline(o) <= '2026-12-20'
            else 'in the week after ' + d.split(',')[0])
    return [f'Send the form on this page by {d}, with your résumé as a PDF and five lines answering the question below.',
            f'If your profile fits, a 30-minute video call with the founder {call}.',
            'A short task linked to the role, one hour at most.',
            'An answer within a week of the call, and a start in January 2027.']

OPENINGS = [
    {
        'slug': 'business-development-intern',
        'title': 'Business Development Intern',
        'meta': 'Paid remote business development internship in New York with Statedoku, a daily geography puzzle: $20 an hour, 20 hours a week, January to June 2027.',
        'lead': 'Find the partners who will put Statedoku in front of new players: education publishers, newsletters, puzzle sites, libraries and museums.',
        'missions': [
            ('Build the list', 'Find organizations that could feature or sponsor the daily puzzle: education publishers, newsletters, puzzle and trivia sites, game portals, libraries, museums.'),
            ('Reach out', 'Write and send personal emails, follow up, and book calls with the right people.'),
            ('Prepare offers', 'With the founder, draft partnership proposals: a sponsored puzzle, a co-branded quiz, a version for a classroom platform.'),
            ('Keep the pipeline', 'Track every contact in a shared spreadsheet and report each week on what moved and what did not.'),
            ('Study the market', 'Map the other geography games and learning tools, what they charge and who uses them.'),
        ],
        'profile': ['You study business, marketing, communications or a related field.',
                    'You are at ease writing to people you do not know, and you take a no without taking it personally.'],
        'learn': 'How a small live product finds partners, from the first cold email to a signed deal, and how to measure which approach works.',
        'prompt': 'Name one organization that should feature Statedoku, and say how you would approach it.',
    },
    {
        'slug': 'education-partnerships-intern',
        'title': 'Education Partnerships Intern',
        'meta': 'Paid remote education partnerships internship in New York with Statedoku: bring a free geography puzzle to teachers. $20 an hour, January to June 2027.',
        'lead': 'Bring Statedoku to teachers, schools, libraries and homeschool groups as a free way to learn the 50 states.',
        'missions': [
            ('Reach educators', 'Contact social studies and geography teachers, school librarians, homeschool groups and geography clubs, and present Statedoku as a free classroom resource.'),
            ('Build a teacher kit', 'With the founder, write a short kit: lesson ideas that use the daily puzzle and the mini-games, and how to share them with a class.'),
            ('Listen', 'Collect what teachers and students say, and turn it into clear requests for the game and the articles.'),
            ('Join the communities', 'Take part in online teacher communities and events, and keep a list of the ones worth our time.'),
        ],
        'profile': ['You study education, geography, history, social studies or a related field.',
                    'Teaching, tutoring or camp experience is a plus.'],
        'learn': 'How schools and teachers choose the tools they use, and how to get a free educational product adopted in classrooms.',
        'prompt': 'Tell us how a teacher you know could use Statedoku with a class.',
    },
    {
        'slug': 'marketing-growth-intern',
        'title': 'Marketing and Growth Intern',
        'meta': 'Paid remote marketing internship in New York with Statedoku, a daily US geography puzzle: social video, press and SEO. $20 an hour, January to June 2027.',
        'lead': 'Help more people find the daily puzzle: short videos, social posts, press and search.',
        'missions': [
            ('Social and video', 'Plan and write posts for TikTok, YouTube Shorts and X, where Statedoku already posts short videos, and for its Reddit community, and suggest new formats.'),
            ('Press', 'Find journalists, bloggers and newsletters who write about geography, puzzles and education, and pitch them stories.'),
            ('Search', 'Research what people search about the 50 states and help improve the articles that answer it. Every fact is checked against a source before it goes online.'),
            ('Measure', 'Read the site and social statistics each week and say what brought players and what did not.'),
        ],
        'profile': ['You study marketing, communications, journalism or a related field.',
                    'You know how TikTok and YouTube Shorts work from the inside, and you write short, clear copy.'],
        'learn': 'How a small site grows without an ad budget, and how to test an idea in a week and keep only what works.',
        'prompt': 'Send one idea for a short video or post about US geography, with the first line you would write.',
    },
    {
        'slug': 'web-developer-intern',
        'title': 'Web Developer Intern',
        'meta': 'Paid remote web developer internship in New York with Statedoku: JavaScript, HTML and CSS on a daily puzzle and 21 games. $20 an hour, January to June 2027.',
        'lead': 'Work on the code of the daily puzzle and the 21 mini-games, played on phones, tablets and school computers.',
        'missions': [
            ('Maintain', 'Fix bugs reported by players, keep the games fast on phones and school computers, and keep them usable with a keyboard.'),
            ('Build', 'With the founder, add features and new mini-games in plain JavaScript, HTML and CSS.'),
            ('Test', 'Write tests for the puzzle and the games, and run the site checks before each release.'),
            ('Ship', 'The site is static, hosted on Cloudflare Pages with a few Pages Functions, and deployed from git. You will review and ship your own changes.'),
        ],
        'profile': ['You study computer science or a related field, or you taught yourself and can show your code.',
                    'You write JavaScript and use git. Python is a plus.'],
        'learn': 'How a live product used every day is built, tested and released, and how to keep a codebase simple.',
        'prompt': 'Link to code you wrote (GitHub or similar) and tell us about one bug you fixed.',
    },
    {
        # Owner, 14 December 2026: "offre de stage seo geo intern avec comme
        # demande pour candidater : quick win à réaliser par vous".
        'slug': 'seo-geo-intern',
        'title': 'SEO and GEO Intern',
        'posted': '2026-12-14',
        'deadline': '2027-01-10',
        'meta': 'Paid remote SEO and GEO internship in New York with Statedoku: search, AI answers, indexation. $20 an hour, 20 hours a week, January to June 2027.',
        'lead': 'Help people find Statedoku through Google, Bing and the AI assistants that answer questions about the 50 states.',
        'missions': [
            ('Indexation', 'Work through Google Search Console and Bing Webmaster Tools with the founder: find why a page is crawled but not indexed, fix what the site can fix, and follow it until it is in.'),
            ('Pages that almost rank', 'Each week, pick the queries where a page sits between positions 8 and 20 and improve the page that answers them: a clearer answer at the top, a better title, a missing table.'),
            ('Answer engines (GEO)', 'Check how ChatGPT, Copilot, Perplexity and Google\'s AI answers cite the site for questions about the states, and help make each page easy to quote: a direct answer first, its source linked, structured data that matches the text.'),
            ('Research', 'Read keyword demand and the questions people ask, and turn them into short briefs for new articles or for sections of existing ones. Every fact is checked against a source before it goes online.'),
            ('Measure', 'Write a short weekly reading of what moved in search and why.'),
        ],
        'profile': ['You study marketing, communications, journalism, information science, computer science or a related field.',
                    'You have read about SEO, or tried it on a blog, a club website or a side project. Curiosity about how search engines and AI assistants choose what to show matters more than experience.'],
        'learn': 'How search engines and AI assistants find, index and quote a site, how to read Search Console, and how to test a change and measure whether it worked.',
        'prompt': 'Find one SEO or GEO quick win on statedoku.com that you would make yourself: name the page, the exact change, and why it would help in Google or in AI answers.',
    },
    {
        # Owner, 14 December 2026: "et une offre de cdi pour le même poste".
        # A CDI is French law; for a candidate in New York the owner chose a
        # full-time, permanent job through Deel as employer of record.
        'slug': 'seo-geo-specialist',
        'kind': 'job',
        'title': 'SEO and GEO Specialist',
        'posted': '2026-12-14',
        'deadline': '2027-01-31',
        'meta': 'Full-time remote SEO and GEO job in New York with Statedoku, a daily US geography puzzle: $65,000 to $80,000 a year, permanent, start March 2027.',
        'lead': 'Own how Statedoku is found in search and quoted by AI assistants, across about 660 pages in English, French and Spanish.',
        'missions': [
            ('Own the plan', 'Set the search and GEO priorities with the founder each month, and decide what to fix, write or retire.'),
            ('Indexation', 'Get the pages that deserve it into Google and Bing: crawl and index coverage, canonicals, sitemaps, hreflang between the three languages, internal links.'),
            ('Pages that almost rank', 'Find the queries where a page sits between positions 8 and 20, and improve the page that answers them.'),
            ('Answer engines (GEO)', 'Measure how ChatGPT, Copilot, Perplexity and Google\'s AI answers cite the site, and shape the pages, structured data and llms.txt so that they quote it accurately.'),
            ('Content', 'Write briefs from measured demand, edit the articles that answer them, and keep every fact checked against a source.'),
            ('Earn links', 'Win mentions and links from teachers, libraries, newsletters and the press with work worth citing. No bought links and no link exchanges.'),
            ('Guide the intern', 'Work with the SEO and GEO intern and review their weekly reading.'),
        ],
        'profile': ['You have two years or more of hands-on SEO work, and you can show a page or a site you moved up in Google and explain how.',
                    'You read Search Console and Bing Webmaster Tools fluently, and you are at ease with HTML and structured data.',
                    'You follow how AI assistants choose and quote their sources, and you test it rather than guess.',
                    'French or Spanish is a plus, not a requirement.'],
        'learn': 'You will run search for a live product on your own terms, with direct access to the founder and to the code, and see the result of each change within weeks.',
        'prompt': 'Find one SEO or GEO quick win on statedoku.com that you would make yourself: name the page, the exact change, and why it would help in Google or in AI answers.',
    },
]

E = html.escape


def ga_block():
    """The consent-gated GA snippet every page carries, read from the About page."""
    s = open(os.path.join(ROOT, 'about', 'index.html'), encoding='utf-8').read()
    m = re.search(r'  <script>\n    window\.dataLayer.*?</script>\n', s, re.S)
    if not m:
        sys.exit('GA block not found in about/index.html')
    return m.group(0)


FOOTER = open(os.path.join(ROOT, 'learn', '13-colonies', 'index.html'), encoding='utf-8').read()
FOOTER = re.search(r'<footer>.*?</footer>', FOOTER, re.S).group(0)

STYLE = """  <style>
    .job-lead { font-size: 1.08rem; color: var(--text-2, #334155); line-height: 1.55; }
    .job-terms { width: 100%; border-collapse: collapse; margin: 14px 0 22px; font-size: .95rem; }
    .job-terms th { text-align: left; font-weight: 700; color: var(--navy, #0F2147); padding: 8px 12px 8px 0; vertical-align: top; white-space: nowrap; border-bottom: 1px solid var(--border, #E2E8F0); }
    .job-terms td { padding: 8px 0; border-bottom: 1px solid var(--border, #E2E8F0); }
    .job-list { list-style: none; padding: 0; margin: 16px 0; }
    .job-list li { border: 2px solid var(--border, #E2E8F0); border-radius: 12px; padding: 14px 16px; margin: 0 0 10px; background: #fff; }
    .job-list a { font-weight: 800; color: var(--navy, #0F2147); font-size: 1.05rem; text-decoration: none; }
    .job-list p { margin: 6px 0 0; }
    .job-apply { background: #fff; border: 2px solid var(--navy, #0F2147); border-radius: 12px; padding: 14px 16px; margin: 18px 0; }
    .job-terms { padding-left: 1.1em; }
    .apply-form label { display: block; font-weight: 700; margin: 12px 0 4px; color: var(--navy, #0F2147); }
    .apply-form input[type=text], .apply-form input[type=email], .apply-form input[type=url], .apply-form textarea { width: 100%; box-sizing: border-box; font: inherit; padding: 9px 10px; border: 2px solid var(--border, #E2E8F0); border-radius: 8px; background: #fff; }
    .apply-form textarea { min-height: 120px; resize: vertical; }
    .apply-form .check { display: flex; gap: 8px; align-items: flex-start; font-weight: 400; color: inherit; }
    .apply-form .hp { position: absolute; left: -9999px; width: 1px; height: 1px; overflow: hidden; }
    .apply-form button { margin-top: 14px; background: var(--navy, #0F2147); color: #fff; border: 0; border-radius: 999px; padding: 11px 22px; font: inherit; font-weight: 800; cursor: pointer; }
    .apply-form button[disabled] { opacity: .6; cursor: wait; }
    .apply-status { margin-top: 10px; font-weight: 700; }
    .apply-status.err { color: var(--red, #DC2626); }
    .apply-status.ok { color: var(--green, #059669); }
  </style>
"""


def head(title, desc, path, extra_ld):
    url = SITE + path
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
  <!-- Google tag (gtag.js) -->
{ga_block()}
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
  <meta name="theme-color" content="#FFFFFF">
  <meta name="color-scheme" content="light">

  <title>{E(title)}</title>
  <meta name="description" content="{E(desc)}">
  <meta name="robots" content="index, follow, max-image-preview:large">

  <link rel="canonical" href="{url}">
  <link rel="icon" type="image/svg+xml" href="/favicon.svg?v=5">
  <link rel="stylesheet" href="/css/style.css?v=39">

  <meta property="og:type" content="website">
  <meta property="og:title" content="{E(title)}">
  <meta property="og:description" content="{E(desc)}">
  <meta property="og:url" content="{url}">
  <meta property="og:image" content="{SITE}/og-image.png">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="{E(title)}">
  <meta name="twitter:description" content="{E(desc)}">
  <meta name="twitter:image" content="{SITE}/og-image.png">

{STYLE}{extra_ld}</head>
<body class="legal-body">

<header>
  <a href="/" class="logo">State<em>doku</em></a>
  <nav class="nav-actions"><a href="/careers/" style="color:var(--text-2);text-decoration:none;font-weight:700;font-size:.88rem;">Careers</a></nav>
</header>

<main class="legal-main">
  <article class="legal-page">
"""


def tail():
    return f"""  </article>
</main>

{FOOTER}

<script src="/config.js?v=19"></script>
</body>
</html>
"""


def ld(obj):
    return ('  <script type="application/ld+json">'
            + json.dumps(obj, ensure_ascii=False).replace('</', '<\\/')
            + '</script>\n')


def crumbs(items):
    return ld({'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
        {'@type': 'ListItem', 'position': i + 1, 'name': n, 'item': SITE + p} for i, (n, p) in enumerate(items)]})


def terms_table(rows):
    # A list, not a table: Google's job panel reads only p, ul and li.
    rows = ''.join(f'<li><strong>{E(k)}:</strong> {E(v)}</li>' for k, v in rows)
    return f'<ul class="job-terms">{rows}</ul>'


def job_body(o):
    """The posting's text: shown on the page and, word for word, in the JobPosting description."""
    job = o.get('kind') == 'job'
    intro = ('This is a full-time, permanent and fully remote job for candidates living in New York State.' if job else
             'This is a paid, fully remote internship for students and recent graduates living in New York State.')
    parts = [f'<p class="job-lead">{E(o["lead"])}</p>',
             f'<p>{intro}</p>',
             terms_table(terms(o)),
             '<h2>About Statedoku</h2>', f'<p>{E(ABOUT_SD)}</p>',
             '<h2>What you will do</h2>', '<ul>']
    parts += [f'<li><strong>{E(t)}.</strong> {E(d)}</li>' for t, d in o['missions']]
    parts += ['</ul>', '<h2>Who we are looking for</h2>', '<ul>']
    parts += [f'<li>{E(x)}</li>' for x in o['profile'] + (JOB_PROFILE if job else COMMON_PROFILE)]
    parts += ['</ul>', '<h2>How you will work</h2>', '<ul>']
    parts += [f'<li>{E(x)}</li>' for x in (HOW_YOU_WORK_JOB if job else HOW_YOU_WORK)]
    parts += ['</ul>', '<h2>' + ('Why join' if job else 'What you will learn') + '</h2>', f'<p>{E(o["learn"])}</p>',
              '<h2>How to apply</h2>', '<ul>']
    parts += [f'<li>{E(x)}</li>' for x in process(o)]
    parts += ['</ul>']
    return '\n    '.join(parts)


def apply_box(o):
    """The form is drawn by js/apply.js once /api/apply says it can send; until then the
    script shows the email address. The static page names no address, so an assistant
    that reads it sends candidates to the page itself."""
    return (f'<div class="job-apply" id="apply"><p><strong>Your five lines:</strong> {E(o["prompt"])}</p>'
            f'<div id="apply-form" data-role="{E(o["slug"])}" data-title="{E(o["title"])}"></div>'
            '<noscript><p>The application form needs JavaScript.</p></noscript></div>\n'
            '    <p>We welcome applicants of every background. We never ask for a photo, an age or a date of birth. '
            'Your application is used only to assess it and is deleted within three months after the position is filled, '
            'unless you agree that we keep it for a future opening, two years at most. See the <a href="/privacy/">privacy policy</a>.</p>')


def job_page(o):
    path = f'/careers/{o["slug"]}/'
    job = o.get('kind') == 'job'
    body = job_body(o)
    posting = {
        '@context': 'https://schema.org/', '@type': 'JobPosting',
        'title': o['title'],
        'description': body,
        'datePosted': o.get('posted', POSTED),
        'validThrough': deadline(o) + 'T23:59:00-05:00',
        'employmentType': ['FULL_TIME'] if job else ['INTERN', 'PART_TIME', 'CONTRACTOR'],
        'hiringOrganization': {'@type': 'Organization', 'name': 'Statedoku', 'sameAs': SITE + '/',
                               'logo': SITE + '/logo-mark-192.png'},
        'jobLocationType': 'TELECOMMUTE',
        'applicantLocationRequirements': {'@type': 'State', 'name': 'New York, USA'},
        'baseSalary': {'@type': 'MonetaryAmount', 'currency': 'USD', 'value': (
            {'@type': 'QuantitativeValue', 'minValue': o['salary'][0], 'maxValue': o['salary'][1], 'unitText': 'YEAR'}
            if job else {'@type': 'QuantitativeValue', 'value': 20, 'unitText': 'HOUR'})},
        'workHours': '40 hours per week' if job else '20 hours per week',
        'directApply': False,
    }
    title = f'{o["title"]}: {"full-time" if job else "paid"}, remote, New York | Statedoku'
    out = head(title, o['meta'], path,
               ld(posting) + crumbs([('Home', '/'), ('Careers', '/careers/'), (o['title'], path)]))
    out += (f'    <p class="legal-meta"><a href="/careers/">Careers</a></p>\n'
            f'    <h1>{E(o["title"])}</h1>\n    {body}\n    {apply_box(o)}\n'
            '    <p class="legal-back"><a href="/careers/">All open positions</a></p>\n')
    out += tail().replace('<script src="/config.js?v=19"></script>\n', '<script src="/config.js?v=19"></script>\n<script src="/js/apply.js?v=2" defer></script>\n')
    return path, out


def hub_page():
    path = '/careers/'
    title = 'Careers at Statedoku: remote jobs and paid internships in New York'
    interns = [o for o in OPENINGS if o.get('kind') != 'job']
    jobs = [o for o in OPENINGS if o.get('kind') == 'job']
    words = {1: 'one', 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six'}
    said = []
    if jobs:
        said.append('a full-time ' + jobs[0]['title'].replace(' Specialist', ' specialist') if len(jobs) == 1
                    else f'{words[len(jobs)]} full-time roles')
    if interns:
        said.append(f'{words[len(interns)]} paid interns for January to June 2027 at $20 an hour')
    short = [x.replace(' at $20 an hour', '').replace(' for January to June 2027', ' for 2027') for x in said]
    desc = ('Statedoku, a free daily US geography puzzle, is hiring remotely in New York State: '
            + ' and '.join(short) + '.' if OPENINGS else
            'Careers at Statedoku, a free daily US geography puzzle: no position is open at the moment. '
            'New openings are listed on this page.')

    def items(lst):
        return ''.join(f'<li><a href="/careers/{o["slug"]}/">{E(o["title"])}</a><p>{E(o["lead"])} '
                       f'Apply by {nice(deadline(o))}.</p></li>' for o in lst)
    out = head(title, desc, path, crumbs([('Home', '/'), ('Careers', path)]))
    offers = ''
    if jobs:
        offers += ('    <h2>Open jobs</h2>\n'
                   '    <p>Full-time and permanent, fully remote, for candidates living in New York State, '
                   'employed through Deel. Each page gives the salary range.</p>\n'
                   f'    <ul class="job-list">{items(jobs)}</ul>\n')
    if interns:
        offers += (f'    <h2>Open internships</h2>\n'
                   f'    <p>We are hiring {len(interns)} paid interns for January to June 2027. '
                   'The internships are fully remote, for students and recent graduates living in New York State.</p>\n'
                   f'    {terms_table(INTERN_TERMS)}\n'
                   f'    <ul class="job-list">{items(interns)}</ul>\n')
    if OPENINGS:
        lead = ('    <p class="job-lead">Statedoku is hiring, fully remote, in New York State: '
                + ' and '.join(said) + '.</p>\n')
    else:
        lead = (f'    <p class="job-lead">There is no open position at the moment. '
                f'New openings will be listed on this page; you can also write to {EMAIL}.</p>\n')
    out += (f'    <h1>Careers at Statedoku</h1>\n' + lead + offers +
            f'    <h2>About Statedoku</h2>\n    <p>{E(ABOUT_SD)}</p>\n'
            '    <p><a href="/">Play today\'s puzzle</a> or read <a href="/about/">how the site is made</a>.</p>\n')
    return path, out + tail()


def pages():
    return [hub_page()] + [job_page(o) for o in OPENINGS]


def roles_module():
    roles = {o['slug']: o['title'] for o in OPENINGS}
    days = {o['slug']: deadline(o) for o in OPENINGS}
    return ('// Written by scripts/careers/build-careers.py: the open positions and the last day\n'
            '// to apply to each (New York time). /api/apply accepts these roles only, each until its day.\n'
            f'export const ROLES = {json.dumps(roles, indent=2)};\n'
            f'export const DEADLINES = {json.dumps(days, indent=2)};\n')


def main():
    check = '--check' in sys.argv
    import datetime
    today_ny = (datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(hours=5)).date().isoformat()
    closed = [o['slug'] for o in OPENINGS if today_ny > deadline(o)]
    if closed:
        sys.exit(f'The deadline has passed for {closed}: remove them from OPENINGS (301 to /careers/, '
                 'out of the sitemap), or move their deadline if the owner extends it.')
    for o in OPENINGS:
        if o.get('kind') == 'job':
            o['salary'] = tuple(int(x.replace(',', '')) for x in
                                re.findall(r'\$([\d,]+)', dict(JOB_TERMS[o['slug']])['Salary'])[:2])
            assert len(o['salary']) == 2 and o['salary'][0] < o['salary'][1], o['slug']
    stale = []
    files = [(p, t) for p, t in pages()] + [('functions/_shared/careers-roles.js', roles_module())]
    for path, text in files:
        m = re.search(r'<meta name="description" content="([^"]*)"', text)
        if m and not 70 <= len(html.unescape(m.group(1))) <= 160:
            sys.exit(f'{path}: meta description of {len(html.unescape(m.group(1)))} characters, 70 to 160 wanted')
        if re.search('[‐-―−]', text):
            sys.exit(f'{path}: unicode dash')
        f = os.path.join(ROOT, path) if path.endswith('.js') else os.path.join(ROOT, path.strip('/'), 'index.html')
        old = open(f, encoding='utf-8').read() if os.path.exists(f) else None
        norm = lambda s: s or ''
        if norm(old) != norm(text):
            stale.append(path)
            if not check:
                os.makedirs(os.path.dirname(f), exist_ok=True)
                open(f, 'w', encoding='utf-8').write(text)
    print(f'{len(pages())} careers pages, {len(OPENINGS)} openings; ' +
          (f'stale: {stale}' if check else f'written: {stale or "none changed"}'))
    if check and stale:
        sys.exit(1)


if __name__ == '__main__':
    main()
