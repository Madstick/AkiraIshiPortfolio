# -*- coding: utf-8 -*-
"""Builds the portfolio pages: index.html, work.html, about.html and work/<slug>.html.

Words live in content.py. Run from the repository root:
    python _build/build_site.py
Needs only the Python standard library.
"""
import datetime
import html
import json
import math
import os
import re
import sys
import urllib.parse

sys.path.insert(0, os.path.dirname(__file__))
import analytics  # noqa: E402
import content as C  # noqa: E402
from concepts import CONCEPTS, PUBLISH as SHOW_CONCEPTS  # noqa: E402
import seo as SEO  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BY_SLUG = {w['slug']: w for w in C.WORKS + C.OTHER}
CHAPTER = {c['key']: c for c in C.CHAPTERS}
CHAPTER['X'] = C.OTHER_CHAPTER
MONTHS = {
    'en': ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    'fr': ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'],
}


def date_pair(d):
    """(2024, 4) -> ('April 2024', 'avril 2024'); the month may be unknown."""
    year, month = d
    if month is None:
        return (str(year), str(year))
    return ('%s %d' % (MONTHS['en'][month - 1], year), '%s %d' % (MONTHS['fr'][month - 1], year))


def date_iso(d):
    return '%04d' % d[0] if d[1] is None else '%04d-%02d' % d


def url_path(path):
    """A file path as it goes in a URL (some picture names have spaces)."""
    return urllib.parse.quote(path)
FONTS = ('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400&family=IBM+Plex+Sans:wght@300;400;500'
         '&display=swap')


def jsonld(obj):
    """Structured data for search engines and link previews."""
    return '<script type="application/ld+json">%s</script>\n' % json.dumps(obj, ensure_ascii=False)


PERSON = {
    '@type': 'Person', 'name': C.NAME, 'url': C.SITE + '/', 'sameAs': [C.X_URL],
    'jobTitle': 'Generative artist',
    'description': 'Anonymous generative artist based in France, working mostly with Bitcoin Ordinals.',
}


def esc(s):
    return html.escape(s, quote=True)


def bi(pair):
    """The site is in English only: of the (English, French) pairs in content.py, only the English is written."""
    return esc(pair[0])


def chain_html(code):
    """The chain a work lives on, small and quiet, right after its name: (BTC)"""
    return ' <span class="chain">(%s)</span>' % code if code else ''


def item(slug):
    """Any work, with the line that describes it (its facet, or its medium when it has none)."""
    w = BY_SLUG[slug]
    return dict(title=w['title'], chain=C.CHAIN.get(slug), line=w['facet'] or w['tech'], status=w['status'],
                url=work_url(w), external=False, work=w)


def work_url(w):
    return '/work/%s.html' % w['slug']


def number(w):
    return '%02d' % C.WORKS.index(w)


def chapter_title(c):
    """'Chapter I - Realisation' as a pair."""
    if c['name'] is None:
        return c['label']
    return (c['label'][0] + ' — ' + c['name'][0], c['label'][1] + ' — ' + c['name'][1])


def n_works(n):
    """'1 work' / '3 works', as a pair."""
    return ('%d work%s' % (n, '' if n == 1 else 's'), '%d œuvre%s' % (n, '' if n == 1 else 's'))


def chapter_anchor(c):
    if c['key'] == 'X':
        return 'other'
    return 'prologue' if c['key'] == '0' else 'chapter-' + c['key'].lower()


def short(text, n=155):
    if len(text) <= n:
        return text
    cut = text[:n].rsplit(' ', 1)[0]
    return cut.rstrip('.,;:') + '…'


# ------------------------------------------------------------------ media
def media_tag(w, cls='', lazy=True, sizes_attr=True):
    """The artwork itself: video for the Ossuary, otherwise an image (gif / animated webp stay animated)."""
    m = w['media']
    kind, path, width, height = m
    alt_en = w['alt'][0]
    if kind == 'video':
        # the picture at the top of a page plays at once; the others carry their file in data-src, and site.js
        # loads and plays them only when they come near the screen (and pauses them when they leave)
        source = 'src="/%s" autoplay preload="metadata"' % url_path(path) if not lazy else 'data-src="/%s" preload="none"' % url_path(path)
        return ('<video %s poster="/%s" width="%d" height="%d" muted loop playsinline '
                'aria-label="%s" data-still="/%s" class="%s"></video>'
                % (source, url_path(w['still']), width, height, esc(alt_en), url_path(w['still']), cls))
    animated = path.endswith('.gif') or w['still'] != path
    still = ' data-still="/%s"' % url_path(w['still']) if animated else ''
    return ('<img src="/%s" width="%d" height="%d" alt="%s"%s %s class="%s">'
            % (url_path(path), width, height, esc(alt_en), still, 'loading="lazy" decoding="async"' if lazy else 'fetchpriority="high"', cls))


def is_dark(w):
    return w['slug'] in ('the-ossuary', 'connecting', 'genesis')


# ------------------------------------------------------------------ page shell
def head(title, title_fr, desc, url, og_image, extra='', keywords=(), og_alt=''):
    return '''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<script>(function(){var h=document.documentElement;if(!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)){h.classList.add('fx',window.CSS&&CSS.supports&&CSS.supports('animation-timeline','view()')?'fx-sda':'fx-io')}})();</script>
<title>%(title)s</title>
<meta name="x-title-en" content="%(title)s">
<meta name="description" content="%(desc)s">
<meta name="author" content="Akira Ishi">
%(kw)s<meta name="robots" content="index, follow, max-image-preview:large">
<meta name="theme-color" content="#ffffff">
<link rel="canonical" href="%(site)s%(url)s">
<link rel="icon" type="image/svg+xml" href="/images/favicon.svg">
<link rel="icon" type="image/x-icon" href="/images/favicon-ai.ico" sizes="any">
<link rel="apple-touch-icon" href="/images/apple-touch-icon.png">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Akira Ishi">
<meta property="og:title" content="%(title)s">
<meta property="og:description" content="%(desc)s">
<meta property="og:url" content="%(site)s%(url)s">
<meta property="og:image" content="%(site)s%(og)s">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
%(alt)s<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:site" content="%(handle)s">
<meta name="twitter:creator" content="%(handle)s">
<meta name="twitter:title" content="%(title)s">
<meta name="twitter:description" content="%(desc)s">
<meta name="twitter:image" content="%(site)s%(og)s">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="%(fonts)s">
<link rel="stylesheet" href="/site.css">
%(extra)s%(analytics)s
</head>
''' % dict(title=esc(title), title_fr=esc(title_fr), desc=esc(desc), site=C.SITE, url=url, og=og_image,
           handle=C.X_HANDLE, fonts=FONTS, extra=extra, analytics=analytics.tag(),
           kw=('<meta name="keywords" content="%s">\n' % esc(', '.join(keywords))) if keywords else '',
           alt=('<meta property="og:image:alt" content="%s">\n<meta name="twitter:image:alt" content="%s">\n' % (esc(og_alt), esc(og_alt))) if og_alt else '')


NAV = [
    ('/work.html', ('Work', 'Œuvres'), 'work'),
    ('/about.html', ('About', 'À propos'), 'about'),
    ('/shop.html', ('Prints', 'Tirages'), 'prints'),
    ('/' + C.RELIQUARY_ENTRY, ('Reliquary', 'Reliquaire'), 'reliquary'),
]


def header(current=None):
    links = ''.join('<a href="%s"%s>%s</a>' % (u, ' aria-current="page"' if k == current else '', bi(t)) for u, t, k in NAV)
    return '''<a class="skip" href="#main">%s</a>
<div class="progress" aria-hidden="true"></div>
<header class="top">
  <a class="brand" href="/">%s</a>
  <nav class="nav" aria-label="Main">
    %s
  </nav>
</header>
''' % (bi(('Skip to content', 'Aller au contenu')), C.NAME, links)


def footer():
    return '''<footer class="footer">
  <span>&copy; 2026 %s</span>
  <nav aria-label="Footer">
    <a href="%s" target="_blank" rel="noopener">X %s</a>
    <a href="mailto:%s">%s</a>
  </nav>
</footer>
<script src="/site.js" defer></script>
</body>
</html>
''' % (C.NAME, C.X_URL, C.X_HANDLE, C.EMAIL, C.EMAIL)


def status_tag(w):
    return '<span class="tag">%s</span>' % bi(w['status']) if w['status'] else ''


def key_mark(w):
    """The mark of a hidden secret: only on the works of the story, never on the other works."""
    if w['chapter'] == 'X':
        return ''
    return ('<span class="key" aria-label="A secret is hidden here" title="A secret is hidden in this work" '
            '>&#9919;</span>')


def fx(html, enter=(), reveal=(), cells=False, first=6):
    """Marks the elements that move: `enter` ones arrive in order when the page loads (data-in, with their place
    in --i), `reveal` ones rise as they scroll into view (data-r). The motion itself is CSS (site.css)."""
    counter = {'n': 0}
    cell_count = {'n': 0}

    def mark(m):
        tag = m.group(0)
        classes = m.group(2).split()
        kind = None
        for token in classes:
            if token in enter:
                kind = 'in'
                break
            if token in reveal:
                kind = 'r'
                break
        if kind is None and cells and m.group(1) == 'a' and 'cell' in classes:
            # the contact sheet: the first ones arrive with the page, the rest as they come into view
            kind = 'in' if cell_count['n'] < first else 'r'
            cell_count['n'] += 1
        if not kind:
            return tag
        if kind == 'r':
            return tag[:-1] + ' data-r>'
        i = counter['n']
        counter['n'] += 1
        if 'style="' in tag:
            return tag.replace('style="', 'style="--i:%d;' % i, 1)[:-1] + ' data-in>'
        return tag[:-1] + ' data-in style="--i:%d">' % i

    return re.sub(r'<(div|a|p|section|h1|dl|nav|figure)\b[^>]*?\bclass="([^"]*)"[^>]*>', mark, html)


def write(relpath, text):
    path = os.path.join(ROOT, *relpath.split('/'))
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(text)
    print('wrote', relpath)


# ------------------------------------------------------------------ home
def build_home():
    latest_html = ''
    for slug in C.LATEST:
        it = item(slug)
        latest_html += '<a href="%s"%s><div><b>%s%s</b><span class="f">%s</span></div>%s</a>' % (
            it['url'], ' target="_blank" rel="noopener"' if it['external'] else '', esc(it['title']), chain_html(it['chain']),
            bi(it['line']), '<span class="tag">%s</span>' % bi(it['status']) if it['status'] else '')
    news_html = ''.join(
        '<a href="%s"><span class="mono">%s</span><div><b>%s</b><p>%s</p></div></a>' % (url, esc(d), esc(t), esc(x))
        for d, t, x, url in C.NEWS)
    chapters = [c for c in C.CHAPTERS if c['key'] != '0']
    index_html = ''.join(
        '<a href="/work.html#%s"><span class="mono">%s</span><span>%s</span><span class="mono">%s</span></a>' % (
            chapter_anchor(c), c['key'], bi(c['name']),
            bi(n_works(len([w for w in C.WORKS if w['chapter'] == c['key']]))))
        for c in chapters)

    def cell(slug, cls='', tag=None, lazy=True):
        w = BY_SLUG[slug]
        t = '<span class="tag">%s</span>' % bi(tag) if tag else ''
        inner = media_tag(w, lazy=lazy)
        return '<a class="cell %s" href="%s" aria-label="%s">%s%s</a>' % (cls, work_url(w), esc(w['title']), inner, t)

    def text_cell(slug, tag=None):
        # a work with no picture yet: its name on the dark, in place of the artwork
        w = BY_SLUG[slug]
        t = '<span class="tag">%s</span>' % bi(tag) if tag else ''
        return ('<a class="cell dark text-cell" href="%s" aria-label="%s"><span class="tc-name">%s</span>'
                '<span class="tc-line">%s</span>%s</a>' % (work_url(w), esc(w['title']), esc(w['title']), bi(w['facet']), t))

    # Three columns of squares: every picture is now cropped to its artwork, so each one fills its square.
    sheet = ''.join([
        cell('the-ossuary', 'big', ('Latest', 'Dernière'), lazy=False),
        '<a class="cell cover dark" href="/shop.html" aria-label="Still Life Code">'
        '<img src="/images/atelier/slc-hero.webp" width="900" height="1125" alt="Still Life Code: a still life with sunflowers and oranges" '
        'loading="lazy" decoding="async">'
        '<span class="tag">%s</span></a>' % bi(('Prints', 'Tirages')),
        cell('jardin-algorithmique'), cell('four-seasons'), cell('technosignatures'),
        cell('connecting', 'dark'),
        cell('genesis', 'dark', ('In development', 'En développement')),
        cell('beaties', '', ('In development', 'En développement')),
        text_cell('dualithm', ('In development', 'En développement')),
        cell('navigating-the-trenches'),
        cell('aodach'), cell('comics-extracts'),
    ])
    desc = ('Akira Ishi writes code to map what it is to be human - one work, multiple facets, all linked by a hidden story.')
    sp = SEO.PAGES['home']
    out = head(sp['title'], sp['title'], sp['desc'], '/', '/images/og/home.jpg', keywords=sp['keywords'],
               og_alt='Akira Ishi, generative artist: a contact sheet of works on Bitcoin Ordinals',
               extra='<link rel="preload" as="image" href="/images/projects/ossuary.webp" fetchpriority="high">\n' +
               jsonld({'@context': 'https://schema.org', '@graph': [
                   {'@type': 'WebSite', 'name': C.NAME, 'url': C.SITE + '/', 'inLanguage': 'en', 'description': desc},
                   PERSON]}))
    out += '<body>\n' + header(None) + '''<main id="main">
<div class="home">
  <div class="home-l">
    <div>
      <h1 class="home-name">%s</h1>
      <p class="home-one">%s</p>
      <p class="home-based">%s</p>
      <div class="latest"><h2>%s</h2>%s</div>
      <div class="news"><h2>News</h2>%s</div>
    </div>
    <div class="index"><h2>%s</h2>%s</div>
  </div>
  <div class="sheet">%s</div>
</div>
</main>
''' % (C.NAME, bi(C.ONELINER), bi(C.BASED), bi(('Latest', 'Dernières œuvres')), latest_html, news_html,
       bi(('The work, in three chapters', "L'œuvre, en trois chapitres")), index_html, sheet)
    out += footer()
    write('index.html', fx(out, enter=('home-name', 'home-one', 'home-based', 'latest', 'news', 'index'), cells=True))


# ------------------------------------------------------------------ work page
def row_html(w):
    dark = ' dk' if is_dark(w) else ''
    thumb = media_tag(w) if w['media'] else ''
    return ('<a class="row" href="%s"><div class="no">%s</div><div class="th%s">%s</div>'
            '<div class="ti"><span class="t">%s</span>%s%s%s</div><div class="fa">%s</div><div class="te">%s</div></a>') % (
        work_url(w), number(w), dark, thumb, esc(w['title']), chain_html(C.CHAIN.get(w['slug'])), key_mark(w), status_tag(w),
        bi(w['facet']), bi(w['tech']))


def more_row():
    """A placeholder line: this chapter is not finished."""
    return ('<div class="row more"><div class="no"></div><div class="th"></div>'
            '<div class="ti"><span class="t">%s</span></div><div class="fa"></div><div class="te"></div></div>') % bi(C.MORE_TO_COME)


def build_work():
    parts = []
    for c in C.CHAPTERS:
        cls = ' prologue' if c['key'] == '0' else ''
        label = c['label']
        parts.append('<div class="chh%s" id="%s"><div class="label">%s</div><div>%s<p>%s</p></div></div>' % (
            cls, chapter_anchor(c), bi(label), '<h2>%s</h2>' % bi(c['name']) if c['name'] else '', bi(c['line'])))
        parts.extend(row_html(w) for w in C.WORKS if w['chapter'] == c['key'] and not w['side'])
        if c['key'] in ('II', 'III'):
            parts.append(more_row())
        side = [w for w in C.WORKS if w['chapter'] == c['key'] and w['side']]
        if side:
            parts.append('<div class="row subh" id="%s-side-quests"><div class="no"></div><div class="label">%s</div></div>' % (
                chapter_anchor(c), bi(C.SIDE_QUESTS)))
            parts.extend(row_html(w) for w in side)

    def lat(slug):
        it = item(slug)
        w = it['work']
        tag = '<span class="tag">%s</span>' % bi(it['status']) if it['status'] else ''
        dark = ' dk' if is_dark(w) else ''
        return ('<a href="%s"><div class="ph%s">%s%s</div><h3>%s%s</h3><div class="f">%s</div><div class="te">%s</div></a>') % (
            it['url'], dark, media_tag(w, lazy=(slug != C.LATEST_TILES[0])), tag, esc(w['title']), chain_html(it['chain']),
            bi(w['facet']) if w['facet'] else '', bi(w['tech']))

    lat_tiles = ''.join(lat(slug) for slug in C.LATEST_TILES)

    other = ''.join(
        '<a href="%s"><div class="mini">%s</div><div><div class="b">%s%s%s</div></div><div class="s">%s%s</div></a>' % (
            work_url(o), media_tag(o), esc(o['title']), chain_html(C.CHAIN.get(o['slug'])),
            (' <span class="tag mute">%s</span>' % bi(o['status'])) if o['status'] else '',
            ('<span class="mono yr">%s</span> ' % bi(date_pair(o['date']))) if o['date'] else '', bi(o['tech'])) for o in C.OTHER)
    collabs = ''.join(
        ('<a href="%s" target="_blank" rel="noopener"><div class="b">%s</div><div class="s">%s</div></a>' % (c['url'], esc(c['title']), bi(c['line'])))
        if c['url'] else ('<div><div class="b">%s</div><div class="s">%s</div></div>' % (esc(c['title']), bi(c['line'])))
        for c in C.COLLABS)
    press = ''.join(
        '<a href="%s" target="_blank" rel="noopener"><div class="b">%s</div><div class="s">%s</div></a>' % (p['url'], bi(p['title']), bi(p['line']))
        for p in C.PRESS)

    desc = short(C.STATEMENT_SHORT[0])
    sp = SEO.PAGES['work']
    out = head(sp['title'], sp['title'], sp['desc'], '/work.html', '/images/og/work.jpg', keywords=sp['keywords'],
               extra=jsonld({'@context': 'https://schema.org', '@type': 'CollectionPage', 'name': 'Work by Akira Ishi',
                             'url': C.SITE + '/work.html', 'description': sp['desc'], 'keywords': ', '.join(sp['keywords']),
                             'author': PERSON, 'hasPart': [{'@type': 'VisualArtwork', 'name': x['title'], 'url': C.SITE + work_url(x)}
                                                           for x in C.WORKS + C.OTHER]}))
    out += '<body>\n' + header('work') + '''<main id="main">
<section class="intro"><div class="label">%s</div><p>%s</p></section>
<section class="lat"><div class="label">%s</div>
  <div class="lat-grid">%s</div>
</section>
%s
<section class="sec" id="series"><div class="label">%s</div>
  <div class="series"><a href="/shop.html" class="cell cover dark" style="aspect-ratio:4/5"><img src="/images/atelier/slc-hero.webp" width="900" height="1125" alt="Still Life Code: a still life with sunflowers and oranges" loading="lazy" decoding="async"></a>
  <div><h2 style="font:500 26px/1.2 'IBM Plex Sans',sans-serif;letter-spacing:-.015em;margin-bottom:14px">Still Life Code</h2><p>%s</p><a class="more plain-link" href="/shop.html">%s</a></div></div>
</section>
<section class="sec" id="other"><div class="label">%s</div><p class="note">%s</p><div class="plain-list">%s</div></section>
<section class="sec" id="collaborations"><div class="label">%s</div><div class="plain-list noimg">%s</div></section>
<section class="sec" id="press"><div class="label">%s</div><div class="plain-list noimg">%s</div></section>
</main>
''' % (bi(('Work', 'Œuvres')), bi(C.STATEMENT_SHORT), bi(('Latest', 'Dernières œuvres')), lat_tiles,
       '\n'.join(parts), bi(('Series', 'Série')), bi(C.SERIES_NOTE),
       bi(('See the series →', 'Voir la série →')), bi(('Other works', 'Autres œuvres')), bi(C.OTHER_NOTE), other,
       bi(('Collaborations', 'Collaborations')), collabs, bi(('Writing & press', 'Écrits & presse')), press)
    out += footer()
    write('work.html', fx(out, enter=('intro',), reveal=('lat', 'chh', 'row', 'sec')))


# ------------------------------------------------------------------ a work
def hero_frame(w):
    """The picture in a frame of its own proportions, never a wide banner around a small image."""
    if not w['media']:
        return ('<div class="hero-frame" style="--w:820px;--r:1.6"><span class="mono" style="color:#888">%s</span></div>'
                % bi(('In development', 'En développement')))
    _, _, width, height = w['media']
    ratio = width / float(height)
    shown = 800 if ratio > 1.3 else (560 if ratio < 0.9 else 820)   # px: wide, tall, near-square
    live = C.LIVE.get(w['slug'])
    attrs = (' data-live="%s" data-heavy="%d"' % (live[0], 1 if live[1] else 0)) if live else ''
    pool = pool_of(w)
    if pool:
        attrs += ' data-pool="%s" data-pool-n="%d" data-href="%s"' % (pool[0], pool[1], esc(own_link(w) or ''))
    if attrs:
        attrs += ' data-title="%s"' % esc(w['title'])
    return '<div class="hero-frame%s"%s style="--w:%dpx;--r:%.4f">%s</div>' % (
        ' dk' if is_dark(w) or live else '', attrs, shown, ratio, media_tag(w, lazy=False))


def pool_of(w):
    """The pieces the viewer steps through: (url, how many), or None."""
    if w['slug'] not in C.VIEWER:
        return None
    if w['slug'] == 'the-ossuary':
        ctx = open(os.path.join(ROOT, 'ossuary', 'minted.js'), encoding='utf8').read()
        return ('ossuary', len(re.findall(r"\{ id: '", ctx)))
    data = json.load(open(os.path.join(ROOT, 'data', 'pools', w['slug'] + '.json'), encoding='utf8'))
    return ('/data/pools/%s.json' % w['slug'], len(data['items']))


def own_link(w):
    """Where the picture at the top leads: the piece running live, its inscription, or its own page."""
    if w['slug'] in C.LIVE:
        return 'https://ordinals.com/content/' + C.LIVE[w['slug']][0]
    for kind, _, url in w['links']:
        if kind in ('live', 'marketplace'):
            return url
    return None


def build_piece(group, i, w):
    c = CHAPTER[w['chapter']]
    ct = chapter_title(c)
    frame = hero_frame(w)

    if w['side']:
        ct = (ct[0] + ' · Side quest', ct[1] + ' · Quête annexe')
    facts = ['<div><dt>%s</dt><dd>%s</dd></div>' % (bi(('Chapter', 'Chapitre')), bi(ct))]
    if w['date']:
        label = ('Expected', 'Prévue') if w['status'] and w['status'][0] == 'Upcoming' else ('Released', 'Sortie')
        facts.append('<div><dt>%s</dt><dd>%s</dd></div>' % (bi(label), bi(date_pair(w['date']))))
    facts.append('<div><dt>%s</dt><dd>%s</dd></div>' % (bi(('Medium', 'Médium')), bi(w['tech'])))
    if w['inscription']:
        iid, iurl = w['inscription']
        shown = iid if len(iid) <= 20 else iid[:6] + '…' + iid[-5:]
        facts.append('<div><dt>%s</dt><dd><a class="plain-link" href="%s" target="_blank" rel="noopener">#%s</a></dd></div>' % (
            bi(('Inscription', 'Inscription')), iurl, esc(shown)))
    if w['slug'] in C.SEED:
        facts.append('<div><dt>Randomness</dt><dd>%s</dd></div>' % bi(C.SEED[w['slug']]))
    if w['status']:
        facts.append('<div><dt>%s</dt><dd>%s</dd></div>' % (bi(('Status', 'Statut')), bi(w['status'])))

    logic = '<p class="logic">%s</p>' % bi(w['logic']) if w['logic'] else ''
    desc = ''.join('<p>%s</p>' % bi(p) for p in w['desc'])
    kinds = {'live': ('Live', 'En direct'), 'marketplace': ('Marketplace', 'Marketplace'),
             'inscription': ('Inscription', 'Inscription'), 'article': ('Article', 'Article')}
    all_links = list(w['links'])
    live_url = ('https://ordinals.com/content/' + (C.LIVE_PARENT.get(w['slug']) or C.LIVE[w['slug']][0])) if w['slug'] in C.LIVE else None   # (the piece itself, running)
    if w['slug'] in C.LIVE_LINK:
        lab, live_url = C.LIVE_LINK[w['slug']]
        all_links.insert(0, ('live', (lab, lab), live_url))
    elif live_url and not any(u == live_url for _, _, u in all_links):
        lab = ('Live parent, on Bitcoin', 'Parent en direct, sur Bitcoin') if w['slug'] in C.LIVE_PARENT else ('Live version, on Bitcoin', 'Version en direct, sur Bitcoin')
        all_links.insert(0, ('live', lab, live_url))
    links = ''.join('<a href="%s"%s><span>%s</span><span class="k">%s</span></a>' % (
        url, '' if url.startswith('https://akiraishi.com') else ' target="_blank" rel="noopener"', bi(lab), bi(kinds[kind]))
        for kind, lab, url in all_links)
    def extra(e):
        p, wd, ht, cap = e[:4]
        img = '<img src="/%s" width="%d" height="%d" alt="%s" loading="lazy" decoding="async">' % (url_path(p), wd, ht, esc(cap[0]))
        if len(e) > 4:   # a picture of something leads to it
            img = '<a class="ex-link" href="%s" target="_blank" rel="noopener">%s</a>' % (e[4], img)
            cap = (cap[0] + ' ↗', cap[1] + ' ↗')
        return '<figure>%s<figcaption>%s</figcaption></figure>' % (img, bi(cap))
    extras = ''.join(extra(e) for e in w['extras'])

    ov = C.OVERVIEW.get(w['slug'])
    overview = ('<section class="overview"><div class="ov-head"><h2 class="label">%s</h2><p>%s</p>'
                '<a class="ov-cta" href="%s">%s &rarr;</a></div><a class="ov-pic" href="%s" aria-label="%s">'
                '<img src="/%s" width="%d" height="%d" alt="%s" loading="lazy" decoding="async"></a></section>' % (
                    esc(ov['title']), esc(ov['text']), ov['url'], esc(ov['cta']), ov['url'], esc(ov['cta']),
                    ov['img'][0], ov['img'][1], ov['img'][2], esc(ov['alt']))) if ov else ''

    rows = CONCEPTS.get(w['slug'], []) if SHOW_CONCEPTS else []
    mech = ('<section class="mech-sec"><div class="mech-head"><h2 class="label">Concepts</h2>'
            '<p>Every rule in the work stands for something. Open one to see how it works and what it means.</p></div>'
            '<div class="mech-list">%s</div></section>' % ''.join(
                '<details class="mech"><summary><span class="mech-n mono">%02d</span><span class="mech-what">%s</span>'
                '<span class="mech-why">%s</span></summary><div class="mech-body"><div><p class="label">The mechanic</p><p>%s</p></div>'
                '<div><p class="label">What it stands for</p><p>%s</p></div></div></details>' % (k + 1, esc(a), esc(b), esc(c), esc(d))
                for k, (a, b, c, d) in enumerate(rows))) if rows else ''

    prev_w = group[i - 1] if i > 0 else None
    next_w = group[i + 1] if i < len(group) - 1 else None
    pn = '<nav class="pn" aria-label="%s">%s%s</nav>' % (
        'Works',
        ('<a href="%s"><div class="label">%s</div><b>%s</b></a>' % (work_url(prev_w), bi(('Previous', 'Précédente')), esc(prev_w['title']))) if prev_w else '<span></span>',
        ('<a href="%s"><div class="label">%s</div><b>%s</b></a>' % (work_url(next_w), bi(('Next', 'Suivante')), esc(next_w['title']))) if next_w else '<span></span>')

    sw = SEO.WORKS.get(w['slug'], {})
    title_en = sw.get('title') or '%s | Akira Ishi' % w['title']
    desc_meta = sw.get('desc') or short(w['desc'][0][0])
    kws = sw.get('keywords', []) + ['Akira Ishi', 'generative art']
    og = '/images/og/%s.jpg' % w['slug'] if w['still'] else '/images/og/work.jpg'
    artwork = {'@context': 'https://schema.org', '@type': 'VisualArtwork', 'name': w['title'],
               'url': C.SITE + work_url(w), 'image': C.SITE + og, 'description': w['desc'][0][0],
               'artform': 'Generative art', 'artMedium': w['tech'][0], 'creator': PERSON,
               'keywords': ', '.join(kws), 'genre': 'Generative art'}
    if w['date']:
        artwork['dateCreated'] = date_iso(w['date'])
    crumbs = {'@context': 'https://schema.org', '@type': 'BreadcrumbList', 'itemListElement': [
        {'@type': 'ListItem', 'position': 1, 'name': 'Akira Ishi', 'item': C.SITE + '/'},
        {'@type': 'ListItem', 'position': 2, 'name': 'Work', 'item': C.SITE + '/work.html'},
        {'@type': 'ListItem', 'position': 3, 'name': w['title'], 'item': C.SITE + work_url(w)}]}
    live_extra = ('<link rel="preconnect" href="https://ordinals.com">\n<script src="/live.js" defer></script>\n'
                  if w['slug'] in C.LIVE or w['slug'] in C.VIEWER else '')
    out = head(title_en, title_en, desc_meta, work_url(w), og, extra=live_extra + jsonld(artwork) + jsonld(crumbs), keywords=kws,
               og_alt='%s by Akira Ishi%s' % (w['title'], (': ' + w['facet'][0]) if w['facet'] else ''))
    out += '<body>\n' + header('work') + '''<main id="main">
<div class="crumb"><a href="/work.html">%s</a> / <a href="/work.html#%s">%s</a></div>
<section class="hero">%s</section>
<section class="sheet-meta">
  <div>
    <h1>%s%s%s%s</h1>
    %s
    <dl class="facts">%s</dl>
  </div>
  <div>
    %s
    <div class="desc">%s</div>
    <div class="links">%s</div>
  </div>
</section>
%s%s%s%s
</main>
''' % (bi(('Work', 'Œuvres')), chapter_anchor(c), bi(ct), frame, esc(w['title']), chain_html(C.CHAIN.get(w['slug'])), key_mark(w),
       ('<span class="tag status">%s</span>' % bi(w['status'])) if w['status'] else '',
       ('<p class="facet">%s</p>' % bi(w['facet'])) if w['facet'] else '', ''.join(facts), logic, desc,
       links, overview, mech, '<section class="extras">%s</section>' % extras if extras else '', pn)
    out += footer()
    write('work/%s.html' % w['slug'], fx(out, enter=('crumb', 'facet'), reveal=('facts', 'logic', 'desc', 'links', 'overview', 'mech-sec', 'extras', 'pn')))


# ------------------------------------------------------------------ about
def cv_line(year, name, sub=None, url=None):
    n = esc(name) if isinstance(name, str) else bi(name)
    if url:
        extra = '' if url.startswith('/') or url.startswith('https://akiraishi.com') else ' target="_blank" rel="noopener"'
        n = '<a class="plain-link" href="%s"%s>%s</a>' % (url, extra, n)
    s = '<small>%s</small>' % (esc(sub) if isinstance(sub, str) else bi(sub)) if sub else ''
    y = bi(year) if isinstance(year, tuple) else (year or '')
    return '<div class="line"><div class="y">%s</div><div class="n">%s%s</div></div>' % (y, n, s)


# newest first; the ones without a known date come last
CV_ORDER = ['beaties', 'genesis', 'fear', 'language', 'dualithm', 'the-ossuary', 'jardin-algorithmique', 'comics-extracts', 'connecting',
            'navigating-the-trenches', 'technosignatures', 'four-seasons', 'art-on-solana', 'googly-rocks',
            'knights-of-the-round-table', 'songe-d-un-soir', 'aodach', 'tezos-curated-works', 'whats-the-point']


def build_about():
    long_html = ''.join('<p>%s</p>' % bi(p) for p in C.STATEMENT_LONG)
    cv = '<h3>%s</h3>' % bi(('Selected works', 'Œuvres choisies'))
    for slug in CV_ORDER:
        w = BY_SLUG[slug]
        sub_line = w['tech']
        if w['status'] and w['status'][0] == 'Suspended':
            sub_line = (sub_line[0] + ' · ' + w['status'][0].lower(), sub_line[1] + ' · ' + w['status'][1].lower())
        coming = w['status'] and w['status'][0] in ('Upcoming', 'In progress', 'In development')
        when = w['status'] if coming else (date_pair(w['date']) if w['date'] else '')
        cv += cv_line(when, w['title'], sub_line, work_url(w))
    cv += '<h3>%s</h3>' % bi(('Collaborations', 'Collaborations'))
    cv += ''.join(cv_line('', c['title'], c['line'], c['url']) for c in C.COLLABS)
    cv += '<h3>%s</h3>' % bi(('Press & writing', 'Presse & écrits'))
    cv += ''.join(cv_line('', p['title'], p['line'], p['url']) for p in C.PRESS)
    cv += '<h3>%s</h3>' % bi(('Side projects', 'Projets annexes'))
    cv += ''.join(cv_line('', sp['title'], sp['line'], sp['url']) for sp in C.SIDE)

    desc = short(C.BIO[0], 160)
    sp = SEO.PAGES['about']
    out = head(sp['title'], sp['title'], sp['desc'], '/about.html', '/images/og/about.jpg', keywords=sp['keywords'],
               extra=jsonld({'@context': 'https://schema.org', '@type': 'AboutPage', 'name': 'About Akira Ishi',
                             'url': C.SITE + '/about.html', 'mainEntity': PERSON}))
    out += '<body>\n' + header('about') + '''<main id="main">
<section class="about-head"><h1>%s</h1><p>%s</p></section>
<section class="about-sec" id="statement"><div class="label">%s</div><div class="body">%s</div></section>
<section class="about-sec" id="bio"><div class="label">%s</div><div class="body"><p>%s</p></div></section>
<section class="about-sec" id="cv"><div class="label">CV</div><div class="cv">%s</div></section>
<section class="about-sec contact" id="contact"><div class="label">%s</div><div class="body">
  <a class="big" href="mailto:%s">%s</a>
  <p>%s</p>
  <p class="soon-note">%s</p>
</div></section>
</main>
''' % (C.NAME, bi(C.ONELINER), bi(('Artist statement', "Démarche de l'artiste")), long_html, bi(('Bio', 'Bio')), bi(C.BIO), cv,
       bi(('Contact', 'Contact')), C.EMAIL, C.EMAIL,
       bi(('For curators, press and collectors. Also on X: ', 'Pour les commissaires, la presse et les collectionneurs. Aussi sur X : ')) +
       '<a class="plain-link" href="%s" target="_blank" rel="noopener">%s</a>' % (C.X_URL, C.X_HANDLE),
       bi(('Portfolio (PDF): coming soon.', 'Portfolio (PDF) : bientôt disponible.')))
    out += footer()
    write('about.html', fx(out, enter=('about-head',), reveal=('about-sec',)))


def together_diagram(n=30, k=16.5, size=24, child=78, cy=8):
    """Many parents, one child, in the shape of a heart: n outlined squares evenly spaced along a heart, joined by
    thin lines to the black square at its centre."""
    turn = [2 * math.pi * i / 4000 for i in range(4001)]
    curve = [(k * 16 * math.sin(t) ** 3,
              -k * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))) for t in turn]
    length = [0]
    for p, q in zip(curve, curve[1:]):
        length.append(length[-1] + math.dist(p, q))
    points = [curve[next(j for j, d in enumerate(length) if d >= length[-1] * i / n)] for i in range(n)]
    lines = ''.join('<path d="M%.1f %.1fC%.1f %.1f %.1f %.1f 0 %d"/>' % (x, y, x * .55, y, x * .1, cy + (y - cy) * .6, cy)
                    for x, y in points)
    squares = ''.join('<rect x="%.1f" y="%.1f" width="%d" height="%d"/>' % (x - size / 2, y - size / 2, size, size)
                      for x, y in points)
    return ('<svg class="it-fig" viewBox="-290 -215 580 515" role="img" '
            'aria-label="Many small squares forming a heart, each joined by a line to one black square at its centre">'
            '<g fill="#fff" stroke="currentColor" stroke-width="1">%s%s<rect class="child" x="%g" y="%g" width="%d" height="%d"/></g></svg>'
            % (lines, squares, -child / 2, cy - child / 2, child, child))


def artist_rows(artists):
    """Inscribed Together artists: one list that loops through two rows. It leaves the top row on the left, comes back
    along the bottom row to the right, then enters the top row again. The bottom row is the same list in reverse order,
    moving the other way in step with the top. Only the first list is for screen readers and the keyboard."""
    def ul(items, dup):
        return '<ul class="it-list"%s>%s</ul>' % (' aria-hidden="true"' if dup else '', ''.join(
            '<li><a href="https://x.com/%s" target="_blank" rel="noopener"%s><span class="nm">%s</span><span class="h">@%s &#8599;</span></a></li>'
            % (esc(h.lstrip('@')), ' tabindex="-1"' if dup else '', esc(n), esc(h.lstrip('@'))) for n, h in items))
    back = artists[::-1]
    return ('<div class="it-row"><div class="it-track">%s%s</div></div><div class="it-row it-rev"><div class="it-track">%s%s</div></div>'
            % (ul(artists, False), ul(artists, True), ul(back, True), ul(back, True)))


def build_together():
    """/Inscribed-Together: the collective's page. Black and white, the site's own type, so any artist's style sits
    well next to it. Words in content.TOGETHER."""
    T = C.TOGETHER
    title = '%s: a collective of Ordinals artists' % T['name']
    end = datetime.datetime.fromisoformat(T['deadline'].replace('Z', '+00:00'))
    closes_short = '%d %s %d' % (end.day, end.strftime('%B'), end.year)
    desc = ('A commemorative artwork for the collectors hit by the December 2026 Taproot drains: Ordinals artists each '
            'give one inscription to parent one new piece on Bitcoin. Sign-ups open until %s.' % closes_short)
    out = head(title, title, desc, '/Inscribed-Together', '/images/og/inscribed-together.jpg',
               keywords=('Inscribed Together', 'collective Ordinal', 'Ordinals artists', 'Bitcoin Ordinals',
                         'parent inscriptions', 'Taproot drains', 'onchain art collective'),
               og_alt=('Inscribed Together, a collective of Ordinals artists: small squares forming a heart, each joined by '
                       'a thin line to one black square.'
                       ' Sign-ups open until %s.' % closes_short),
               extra=jsonld({'@context': 'https://schema.org', '@type': 'WebPage', 'name': title, 'description': desc,
                             'url': C.SITE + '/Inscribed-Together', 'inLanguage': 'en',
                             'primaryImageOfPage': C.SITE + '/images/og/inscribed-together.jpg',
                             'about': {'@type': 'Organization', 'name': T['name'], 'description': T['kicker'],
                                       'url': C.SITE + '/Inscribed-Together',
                                       **({'sameAs': [u for u in (T['x'], T['instagram']) if u]} if (T['x'] or T['instagram']) else {})}}))
    out = re.sub(r'<meta name="(author|twitter:site|twitter:creator)"[^>]*>\n', '', out)
    # its own icon and share details, not the artist's
    out = out.replace('<link rel="icon" type="image/svg+xml" href="/images/favicon.svg">\n<link rel="icon" type="image/x-icon" href="/images/favicon-ai.ico" sizes="any">\n<link rel="apple-touch-icon" href="/images/apple-touch-icon.png">',
                      '<link rel="icon" type="image/svg+xml" href="/images/inscribed-together-icon.svg?v=2">\n<link rel="icon" type="image/png" sizes="32x32" href="/images/inscribed-together-32.png?v=2">\n<link rel="apple-touch-icon" href="/images/inscribed-together-180.png?v=2">')
    out = out.replace('/images/og/inscribed-together.jpg"', '/images/og/inscribed-together.jpg?v=4"')
    out = out.replace('<meta property="og:image:width"', '<meta property="og:locale" content="en_US">\n<meta property="og:image:type" content="image/jpeg">\n<meta property="og:image:width"')
    out = out.replace('<meta name="twitter:title"', '<meta name="twitter:url" content="%s/Inscribed-Together">\n<meta name="twitter:title"' % C.SITE)
    out = out.replace('<meta property="og:site_name" content="Akira Ishi">', '<meta property="og:site_name" content="%s">' % esc(T['name']))
    closes = '%d %s %d at %02d:%02d UTC' % (end.day, end.strftime('%B'), end.year, end.hour, end.minute)
    steps = ''.join('<li><span class="n">%02d</span><h3>%s</h3><p>%s</p></li>' % (i + 1, esc(a), esc(b))
                    for i, (a, b) in enumerate(T['steps']))
    links = [(u, l) for u, l in ((T['x'], 'X'), (T['instagram'], 'Instagram')) if u]
    follow = ''.join('<a href="%s" target="_blank" rel="noopener">%s &#8599;</a>' % (esc(u), l) for u, l in links)
    out += '<body class="it-page">\n' + '''<main id="main" class="it">
<section class="it-hero">
  <div class="label">%(kicker)s</div>
  <h1>%(name)s</h1>
  <div class="it-timer" data-end="%(deadline)s" aria-live="off">
    <div class="it-t"><b data-u="d">--</b><span>days</span></div><div class="it-t"><b data-u="h">--</b><span>hours</span></div><div class="it-t"><b data-u="m">--</b><span>minutes</span></div><div class="it-t"><b data-u="s">--</b><span>seconds</span></div>
    <p class="it-tl"><span class="it-open">Left to take part. Sign-ups close on %(closes)s.</span><span class="it-closed">Sign-ups are closed.</span></p>
  </div>
  <div class="it-hero-b">
    <p class="it-lead">%(lead)s <span>%(note)s</span></p>
    <div class="it-cta"><a class="it-btn" href="#join">Join the collective</a><button type="button" class="it-btn ghost it-copy" data-copy="%(wallet)s">Copy the address</button>%(follow)s</div>
  </div>
</section>
<figure class="it-figure">%(fig)s<figcaption class="label">Many parents, one child</figcaption></figure>
<section class="it-sec it-why" id="why"><div class="label">%(why_title)s</div><div class="it-why-b">%(why)s</div></section>
<section class="it-sec it-artists" id="artists"><div class="it-ah"><div class="label">Artists taking part</div><span class="it-count">%(n_artists)s</span></div><div class="it-marquee" style="--n:%(n)d">%(rows)s</div><button type="button" class="it-speed" aria-label="Hold to scroll the artists faster">&#8594;</button></section>
<section class="it-sec" id="how"><div class="label">How it works</div><ol class="it-steps">%(steps)s</ol></section>
<section class="it-sec it-why" id="vote"><div class="label">%(vote_title)s</div><div class="it-why-b"><p class="it-ask">%(vote)s</p><p>%(vote_how)s</p></div></section>
<section class="it-band" id="wallet">
  <div class="label">Collective address</div>
  <div class="it-addr"><code>%(wallet)s</code><button type="button" class="it-copy" data-copy="%(wallet)s">Copy</button></div>
  <p>%(wallet_note)s <a href="https://ordinals.com/address/%(wallet)s" target="_blank" rel="noopener">See what it has received &#8599;</a></p>
</section>
<section class="it-join" id="join">
  <div class="label">Join</div>
  <h2>Sign up as an artist</h2>
  <p class="it-small">Takes a minute. Then send your inscription to the collective address above.</p>
  <a class="it-formcard" href="%(form_open)s" target="_blank" rel="noopener" aria-label="Open the sign-up form (Google Forms, new tab)">
    <span class="it-fc-top"><span class="it-fc-t">%(name)s</span><span class="it-fc-s">Sign-up form &middot; Google Forms</span></span>
    <span class="it-fc-fields">%(fields)s</span>
    <span class="it-fc-go">Open the form &#8599;</span>
  </a>
  <p class="it-small">Opens in a new tab.</p>
</section>
<section class="it-sec it-why" id="drained"><div class="label">%(drained_title)s</div><div class="it-why-b"><p class="it-ask">%(drained)s <a href="%(drained_url)s" target="_blank" rel="noopener">%(drained_show)s&nbsp;&#8599;</a></p></div></section>
</main>
<footer class="it-foot"><span>%(name)s</span><a href="#top">Back to top &#8593;</a></footer>
<script>(function(){var el=document.querySelector('.it-timer');if(!el)return;var end=Date.parse(el.dataset.end),u={};el.querySelectorAll('[data-u]').forEach(function(b){u[b.dataset.u]=b});
function p(n){return n<10?'0'+n:''+n}function tick(){var t=Math.max(0,Math.ceil((end-Date.now())/1000));u.d.textContent=p(Math.floor(t/86400));u.h.textContent=p(Math.floor(t%%86400/3600));u.m.textContent=p(Math.floor(t%%3600/60));u.s.textContent=p(t%%60);if(!t){document.body.classList.add('it-over');return}setTimeout(tick,1040-Date.now()%%1000)}tick()})();
(function(){var b=document.querySelector('.it-speed'),t=document.querySelectorAll('.it-track');if(!b||!t.length||!t[0].getAnimations)return;
function go(f){t.forEach(function(x){var a=x.getAnimations()[0];if(a)a.playbackRate=f?6:1});b.classList.toggle('on',f)}
b.addEventListener('pointerdown',function(e){e.preventDefault();go(true)});['pointerup','pointerleave','pointercancel','blur'].forEach(function(k){b.addEventListener(k,function(){go(false)})});
b.addEventListener('keydown',function(e){if(e.key==' '||e.key=='Enter'){e.preventDefault();go(true)}});b.addEventListener('keyup',function(){go(false)})})();
document.addEventListener('click',function(e){var b=e.target.closest('.it-copy');if(!b)return;var t=b.textContent;navigator.clipboard.writeText(b.dataset.copy).then(function(){b.textContent='Copied';setTimeout(function(){b.textContent=t},1600)})});</script>
''' % dict(name=esc(T['name']), kicker=esc(T['kicker']), lead=esc(T['lead']), note=esc(T['note']), steps=steps,
           wallet=esc(T['wallet']), wallet_note=esc(T['wallet_note']), fig=together_diagram(), follow=follow,
           deadline=T['deadline'], closes=closes, why_title=esc(T['why_title']),
           why=''.join('<p%s>%s</p>' % (' class="it-quote"' if i == len(T['why']) - 1 else '', esc(x)) for i, x in enumerate(T['why'])),
           drained_title=esc(T['drained_title']), drained=esc(T['drained']), drained_url=esc(T['drained_url']),
           drained_show=esc(T['drained_url'].split('://')[-1]),
           vote_title=esc(T['vote_title']), vote=esc(T['vote']),
           vote_how=esc(T['vote_how']).format(akira='<a href="https://x.com/leAkira_Ishi" target="_blank" rel="noopener">Akira</a>',
                                              harto='<a href="https://x.com/harto_fr" target="_blank" rel="noopener">Harto</a>',
                                              solemn='<a href="https://x.com/strangersolemn" target="_blank" rel="noopener">Solemn</a>',
                                              artists='<a href="#artists">the artists taking part</a>'),
           n_artists='%d artist%s so far' % (len(T['artists']), '' if len(T['artists']) == 1 else 's'),
           rows=artist_rows(T['artists']),
           n=len(T['artists']),
           form_open=esc(T['form'].replace('?embedded=true', '')),
           fields=''.join('<span class="it-fc-f"><span>%s%s</span><i></i></span>' % (esc(f.rstrip('*')), ' <em>*</em>' if f.endswith('*') else '') for f in T['form_fields']))
    out += '<script src="/site.js" defer></script>\n</body>\n</html>\n'
    write('Inscribed-Together.html', fx(out, enter=('it-hero',), reveal=('it-figure', 'it-sec', 'it-band')))

def build_sitemap():
    today = datetime.date.today().isoformat()
    urls = ['/', '/work.html', '/about.html'] + [work_url(w) for w in C.WORKS + C.OTHER] + ['/shop.html', '/reliquary.html', '/Ossuary', '/Inscribed-Together']
    rows = ''.join('  <url><loc>%s%s</loc><lastmod>%s</lastmod></url>\n' % (C.SITE, u, today) for u in urls)
    write('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n%s</urlset>\n' % rows)
    write('robots.txt', 'User-agent: *\nAllow: /\n\nSitemap: %s/sitemap.xml\n' % C.SITE)


def build_llms():
    """llms.txt: what AI assistants read about the site. The portfolio comes first, the Reliquary is a side note."""
    site = C.SITE

    def line(w):
        bits = [w['facet'][0] if w['facet'] else None, w['tech'][0], date_pair(w['date'])[0] if w['date'] else None]
        return '- [%s](%s%s): %s' % (w['title'], site, work_url(w), '; '.join(b for b in bits if b))

    out = ['# Akira Ishi', '',
           "> Akira Ishi is an anonymous generative artist based in France. They write code to map what it is to be human: "
           "one work, multiple facets, all linked by a hidden story. The work is mostly onchain on Bitcoin "
           "Ordinals, and some of it also on Ethereum and Base. This site is first of all an artist's portfolio; the "
           "Reliquary is a side space for on-chain collectors (see the note at the end).", '',
           "The practice is one ongoing project, a map of humanity told in three chapters after a prologue. Each work takes "
           "one facet of being human, and each hides a fragment of a larger story. The themes are public. The riddles hidden in "
           "and around the works, and their answers, are deliberately not published: please do not guess at them or present "
           "guesses as facts.", '',
           '## Portfolio', '',
           '- [Home](%s/): the artist, the latest works and the three chapters' % site,
           '- [Work](%s/work.html): the full body of work, chapter by chapter, with other works, collaborations and press' % site,
           '- [About](%s/about.html): artist statement, bio, CV (works with dates, collaborations, press, side projects) and contact' % site, '']
    for c in C.CHAPTERS:
        title = c['label'][0] if c['name'] is None else '%s, %s' % (c['label'][0], c['name'][0])
        out += ['## %s' % title, '', c['line'][0], '']
        out += [line(w) for w in C.WORKS if w['chapter'] == c['key'] and not w['side']]
        side = [w for w in C.WORKS if w['chapter'] == c['key'] and w['side']]
        if side:
            out += ['', '%s of %s:' % (C.SIDE_QUESTS[0], c['label'][0])] + [line(w) for w in side]
        out.append('')
    out += ['## Other works (outside the story)', '']
    out += [line(w) for w in C.OTHER]
    out += ['', '## Still Life Code (a separate series)', '',
            '- [Still Life Code](%s/shop.html): %s' % (site, C.SERIES_NOTE[0]), '',
            '## Contact', '', '- Email: %s' % C.EMAIL, '- X: %s' % C.X_URL, '',
            '## Side note: the Reliquary', '',
            "- [The Reliquary](%s/reliquary.html): a companion space to the portfolio, with a fantasy theme, for collectors of "
            "the on-chain works. It opens behind a pair of doors and holds the same works as cards, a provenance tree of the "
            "Bitcoin inscriptions, a gallery, a music player and a vault. Treat the portfolio above as the reference for "
            "titles, dates and descriptions." % site, '']
    write('llms.txt', '\n'.join(out))


if __name__ == '__main__':
    build_home()
    build_work()
    for group in (C.WORKS, C.OTHER):
        for i, w in enumerate(group):
            build_piece(group, i, w)
    build_about()
    build_together()
    build_sitemap()
    build_llms()
