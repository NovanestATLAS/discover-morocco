"""Extract the 7-day route content from the EN/FR/ES pages into JSON."""
import json, re, sys
from urllib.parse import urljoin
from bs4 import BeautifulSoup, NavigableString, Tag

import os
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')) + '/'
BASE = 'https://godiscovermorocco.com/'
PAGES = {'en': 'itineraries/7-days-marrakech-sahara-essaouira.html',
         'fr': 'fr/itineraries/7-days-marrakech-sahara-essaouira.html',
         'es': 'es/itineraries/7-days-marrakech-sahara-essaouira.html'}

def rich(el, page_url):
    """Inner HTML reduced to reportlab mini-markup: <b>, <i>, <a href>."""
    out = []
    for c in el.children:
        if isinstance(c, NavigableString):
            out.append(str(c).replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;'))
        elif isinstance(c, Tag):
            if c.name in ('div', 'img', 'svg', 'script'):
                continue
            inner = rich(c, page_url)
            if c.name in ('strong', 'b'):
                out.append('<b>' + inner + '</b>')
            elif c.name in ('em', 'i'):
                out.append('<i>' + inner + '</i>')
            elif c.name == 'a' and c.get('href'):
                href = urljoin(page_url, c['href'])
                out.append('<a href="%s" color="#b5441f">%s</a>' % (href, inner))
            else:
                out.append(inner)
    s = ''.join(out).replace('\xa0', '\u00a0')
    s = s.replace('→', '–')
    return re.sub(r'\s+', ' ', s).strip()

def text(el):
    return re.sub(r'\s+', ' ', el.get_text(' ')).replace('→', '–').strip()

def extract(lang):
    path = PAGES[lang]
    url = BASE + path
    soup = BeautifulSoup(open(ROOT + path, encoding='utf-8').read(), 'lxml')
    main = soup.find('main')
    d = {'lang': lang, 'url': url}
    d['title'] = text(main.find('h1'))
    h1 = main.find('h1')
    lead = h1.find_next('p')
    d['lead'] = rich(lead, url)
    g = main.find(id='at-a-glance')
    d['glance_title'] = text(g.find('h2'))
    d['route_line'] = text(g.find('svg').find('title')) if g.find('svg') else ''
    tbl = g.find('table')
    d['glance_head'] = [text(th) for th in tbl.find('thead').find_all('th')]
    rows = []
    for tr in tbl.find('tbody').find_all('tr') if tbl.find('tbody') else tbl.find_all('tr')[1:]:
        rows.append([rich(c, url) for c in tr.find_all(['td', 'th'])])
    d['glance_rows'] = rows
    # paragraphs after the table inside the section (notes)
    d['glance_notes'] = [rich(p, url) for p in g.find_all('p') if not p.find_parent('figure') and not p.find('a', class_='btn') and 'btn' not in ' '.join(p.get('class', []))]
    dd = main.find(id='day-by-day')
    d['days_title'] = text(dd.find('h2'))
    d['days'] = [{'h': text(li.find('h3')), 'items': [rich(x, url) for x in li.find('ul').find_all('li')]} for li in dd.find('ol').find_all('li', recursive=False)]
    for sid, key in (('trade-offs', 'fit'), ('where-to-stay', 'stay')):
        s = main.find(id=sid)
        d[key + '_title'] = text(s.find('h2'))
        d[key] = [rich(li, url) for li in s.find('ul').find_all('li', recursive=False)]
        d[key + '_notes'] = [rich(p, url) for p in s.find_all('p', recursive=False)]
    h = main.find(id='at-each-stop')
    d['see_title'] = text(h)
    d['see_intro'] = rich(h.find_next_sibling('p'), url)
    stops = []
    el = h.find_next_sibling()
    while el is not None and not (el.name == 'h2'):
        if el.name == 'h3':
            stops.append({'h': text(el), 'href': urljoin(url, el.find('a')['href']) if el.find('a') else '', 'group': '', 'sights': []})
        elif el.name == 'p' and stops:
            stops[-1]['group'] = rich(el, url)
        elif el.name == 'ul' and stops:
            stops[-1]['sights'] = [rich(li, url) for li in el.find_all('li', recursive=False)]
        el = el.find_next_sibling()
    d['stops'] = stops
    faq = main.find('section', class_='faq-block')
    d['faq_title'] = text(faq.find('h2'))
    d['faq'] = []
    for h3 in faq.find_all('h3'):
        parts = []
        for sib in h3.find_next_siblings():
            if sib.name == 'h3':
                break
            if sib.name in ('p', 'div'):
                parts.append(rich(sib, url))
        d['faq'].append({'q': text(h3), 'a': ' '.join(parts)})
    src = main.find('section', class_='sources')
    d['reviewed'] = text(src.find('p', class_='fineprint'))
    return d

if __name__ == '__main__':
    out = {l: extract(l) for l in PAGES}
    json.dump(out, open(sys.argv[1], 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    for l in out:
        print(l, out[l]['title'], len(out[l]['days']), len(out[l]['stops']), len(out[l]['faq']), out[l]['glance_notes'][:2])

def more_links(lang):
    path = PAGES[lang]; url = BASE + path
    soup = BeautifulSoup(open(ROOT + path, encoding='utf-8').read(), 'lxml')
    h = soup.find(id='more-title')
    ul = h.find_next('ul')
    return [(text(a), urljoin(url, a['href'])) for a in ul.find_all('a')]
