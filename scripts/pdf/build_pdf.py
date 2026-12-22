"""Build the free 7-day route PDF (EN/FR/ES) from the site's own route page.

The text comes only from the English, French and Spanish route pages
(itineraries/7-days-marrakech-sahara-essaouira.html), so rebuild the PDFs after
changing that page (and run `npm run sync` first).

  python3 scripts/pdf/extract.py /tmp/route.json
  python3 scripts/pdf/build_pdf.py /tmp/route.json <photos dir> <fonts dir> assets/pdf

<photos dir>: erg-chebbi-palm-dunes.jpg, ait-benhaddou-kasbah-walls.jpg and
essaouira-skala-port-blue-boats.jpg, converted from assets/photos/*-1280.webp (Pexels licence).
<fonts dir>: DMSans-Regular/Medium/Bold.ttf, Playfair-Bold.ttf, Playfair-Italic.ttf, static
instances of the site's variable fonts (assets/fonts, SIL OFL), made with fontTools' instancer.
Needs Python 3 with reportlab, Pillow, beautifulsoup4 and lxml.
"""
import json, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import extract
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (BaseDocTemplate, PageTemplate, Frame, Paragraph, Spacer, Table,
                                TableStyle, Image, KeepTogether, NextPageTemplate, PageBreak, CondPageBreak)

route_json, photos, fonts, outdir = sys.argv[1:5]
D = json.load(open(route_json, encoding='utf-8'))

pdfmetrics.registerFont(TTFont('DM', os.path.join(fonts, 'DMSans-Regular.ttf')))
pdfmetrics.registerFont(TTFont('DM-B', os.path.join(fonts, 'DMSans-Bold.ttf')))
pdfmetrics.registerFont(TTFont('DM-M', os.path.join(fonts, 'DMSans-Medium.ttf')))
pdfmetrics.registerFont(TTFont('PF-B', os.path.join(fonts, 'Playfair-Bold.ttf')))
pdfmetrics.registerFont(TTFont('PF-I', os.path.join(fonts, 'Playfair-Italic.ttf')))
from reportlab.pdfbase.pdfmetrics import registerFontFamily
registerFontFamily('DM', normal='DM', bold='DM-B', italic='DM', boldItalic='DM-B')

NAVY = colors.HexColor('#13294b'); RUST = colors.HexColor('#b5441f'); SAND = colors.HexColor('#f8eee0')
PAPER = colors.HexColor('#fffbf5'); LINE = colors.HexColor('#eadfce'); INK = colors.HexColor('#2b2521')
MUTED = colors.HexColor('#665a50'); SAFFRON = colors.HexColor('#e9a23b'); ONDARK = colors.HexColor('#d9e1ef')

T = {
 'en': dict(kicker='Free route guide', by='A GoDiscoverMorocco.com guide', pub='Published by Novanest ATLAS, Casablanca, Morocco',
            keep='Keep planning on GoDiscoverMorocco.com', online='This route online, with the map and the trip planner',
            pack='What to pack for Morocco', contact='Questions or a correction? Write to us at',
            credits='Photos: Yassine Oukhadjou (Erg Chebbi), Mustafa Ünal (Aït Benhaddou) and Dmitriy CauseLove (Essaouira), on Pexels.',
            free='This guide is free. You may print it and share it unchanged.', footer='7 days: Marrakech, the Sahara and Essaouira',
            page='Page', checkfirst='We give no prices. Check timetables, tours and rooms on the day you book.'),
 'fr': dict(kicker='Guide d’itinéraire gratuit', by='Un guide GoDiscoverMorocco.com', pub='Publié par Novanest ATLAS, Casablanca, Maroc',
            keep='Continuez à préparer votre voyage sur GoDiscoverMorocco.com', online='Cet itinéraire en ligne, avec la carte et le planificateur',
            pack='Que mettre dans sa valise pour le Maroc', contact='Une question ou une correction ? Écrivez-nous à',
            credits='Photos : Yassine Oukhadjou (Erg Chebbi), Mustafa Ünal (Aït Benhaddou) et Dmitriy CauseLove (Essaouira), sur Pexels.',
            free='Ce guide est gratuit. Vous pouvez l’imprimer et le partager sans le modifier.', footer='7 jours : Marrakech, le Sahara et Essaouira',
            page='Page', checkfirst='Nous ne donnons aucun prix. Vérifiez horaires, excursions et chambres le jour où vous réservez.'),
 'es': dict(kicker='Guía de ruta gratuita', by='Una guía de GoDiscoverMorocco.com', pub='Publicada por Novanest ATLAS, Casablanca, Marruecos',
            keep='Sigue planificando en GoDiscoverMorocco.com', online='Esta ruta en línea, con el mapa y el planificador',
            pack='Qué llevar a Marruecos', contact='¿Una pregunta o una corrección? Escríbenos a',
            credits='Fotos: Yassine Oukhadjou (Erg Chebbi), Mustafa Ünal (Aït Benhaddou) y Dmitriy CauseLove (Essaouira), en Pexels.',
            free='Esta guía es gratuita. Puedes imprimirla y compartirla sin modificarla.', footer='7 días: Marrakech, el Sáhara y Essaouira',
            page='Página', checkfirst='No damos precios. Comprueba horarios, excursiones y habitaciones el día que reserves.'),
}
PACK = {'en': 'https://godiscovermorocco.com/what-to-pack-for-morocco.html',
        'fr': 'https://godiscovermorocco.com/fr/que-mettre-dans-sa-valise-maroc.html',
        'es': 'https://godiscovermorocco.com/es/que-llevar-a-marruecos.html'}
MAIL = 'support@godiscovermorocco.com'

def S(name, **kw):
    base = dict(fontName='DM', fontSize=9.6, leading=13.6, textColor=INK)
    base.update(kw)
    return ParagraphStyle(name, **base)

body = S('body'); small = S('small', fontSize=8.2, leading=11.4, textColor=MUTED)
h2 = S('h2', fontName='PF-B', fontSize=17, leading=21, textColor=NAVY, spaceBefore=6, spaceAfter=6)
h3 = S('h3', fontName='DM-B', fontSize=10.6, leading=14, textColor=RUST, spaceBefore=4, spaceAfter=2)
bullet = S('bullet', leftIndent=11, bulletIndent=1, spaceAfter=2.5)
cell = S('cell', fontSize=8.6, leading=11.6); cellh = S('cellh', fontName='DM-B', fontSize=8.4, leading=11, textColor=colors.white)
lead = S('lead', fontName='PF-I', fontSize=12.5, leading=17.5, textColor=INK)

W, H = A4
M = 17 * mm

def bullets(items, style=bullet):
    return [Paragraph(i, style, bulletText='•') for i in items]

def build(lang):
    d = D[lang]; t = T[lang]
    os.makedirs(outdir, exist_ok=True)
    fn = os.path.join(outdir, {'en': 'morocco-7-day-route-marrakech-sahara-essaouira.pdf',
                               'fr': 'maroc-itineraire-7-jours-marrakech-sahara-essaouira.pdf',
                               'es': 'marruecos-ruta-7-dias-marrakech-sahara-essaouira.pdf'}[lang])

    def cover(c, doc):
        c.saveState()
        c.setFillColor(PAPER); c.rect(0, 0, W, H, stroke=0, fill=1)
        ph = H * 0.58
        cimg = crop(os.path.join(photos, 'erg-chebbi-palm-dunes.jpg'), W, ph)
        c.drawImage(cimg.filename, 0, H - ph, width=W, height=ph)
        c.setFillColor(NAVY); c.rect(0, 0, W, H - ph, stroke=0, fill=1)
        c.setFillColor(SAFFRON); c.rect(0, H - ph - 2.2 * mm, W, 2.2 * mm, stroke=0, fill=1)
        y = H - ph - 18 * mm
        c.setFillColor(SAFFRON); c.setFont('DM-B', 10); c.drawString(M, y, t['kicker'].upper())
        y -= 15 * mm
        c.setFillColor(colors.white); c.setFont('PF-B', 30)
        title = d['title']
        if ':' in title:
            a, b = title.split(':', 1)
            c.drawString(M, y, a.strip().rstrip('\u00a0') + (' :' if lang == 'fr' else ':'))
            y -= 12 * mm
            c.setFont('PF-B', 22)
            c.drawString(M, y, b.strip())
        else:
            c.drawString(M, y, title)
        y -= 10 * mm
        p = Paragraph(d['lead'], S('cl', fontName='DM', fontSize=10.5, leading=15, textColor=ONDARK))
        w, hgt = p.wrap(W - 2 * M, 60 * mm); p.drawOn(c, M, y - hgt)
        c.setFillColor(colors.white); c.setFont('DM-B', 10.5); c.drawString(M, 22 * mm, t['by'])
        c.setFillColor(ONDARK); c.setFont('DM', 9); c.drawString(M, 16 * mm, t['pub'])
        c.linkURL(d['url'], (M, 20 * mm, M + 90 * mm, 26 * mm), relative=0)
        c.restoreState()

    def page(c, doc):
        c.saveState()
        c.setFillColor(PAPER); c.rect(0, 0, W, H, stroke=0, fill=1)
        c.setFillColor(NAVY); c.rect(0, H - 9 * mm, W, 9 * mm, stroke=0, fill=1)
        c.setFillColor(SAFFRON); c.setFont('DM-B', 8); c.drawString(M, H - 6 * mm, 'GoDiscoverMorocco.com')
        c.setFillColor(ONDARK); c.setFont('DM', 8); c.drawRightString(W - M, H - 6 * mm, t['footer'])
        c.linkURL('https://godiscovermorocco.com/' + ('' if lang == 'en' else lang + '/'), (M, H - 9 * mm, M + 45 * mm, H), relative=0)
        c.setStrokeColor(LINE); c.line(M, 12 * mm, W - M, 12 * mm)
        c.setFillColor(MUTED); c.setFont('DM', 7.6)
        c.drawString(M, 8 * mm, 'Novanest ATLAS · ' + MAIL)
        c.drawRightString(W - M, 8 * mm, '%s %d' % (t['page'], doc.page))
        c.restoreState()

    doc = BaseDocTemplate(fn, pagesize=A4, leftMargin=M, rightMargin=M, topMargin=16 * mm, bottomMargin=17 * mm,
                          title=d['title'], author='Novanest ATLAS', subject=d['lead'][:200].replace('<', ''),
                          creator='GoDiscoverMorocco.com', lang={'en': 'en', 'fr': 'fr', 'es': 'es'}[lang])
    fr_cover = Frame(0, 0, W, H, id='c')
    fr_body = Frame(M, 17 * mm, W - 2 * M, H - 33 * mm, id='b')
    doc.addPageTemplates([PageTemplate('cover', [fr_cover], onPage=cover),
                          PageTemplate('body', [fr_body], onPage=page)])
    st = [NextPageTemplate('body'), Spacer(1, 1), PageBreak()]

    # At a glance
    st.append(Paragraph(d['glance_title'], h2))
    st.append(Paragraph('<b>' + d['route_line'] + '</b>', S('rl', fontName='DM-B', fontSize=10.5, leading=14, textColor=NAVY, spaceAfter=6)))
    data = [[Paragraph(x, cellh) for x in d['glance_head']]] + [[Paragraph(x, cell) for x in r] for r in d['glance_rows']]
    cw = [20 * mm, 34 * mm, None, 40 * mm]
    rest = W - 2 * M - sum(x for x in cw if x)
    cw[2] = rest
    tb = Table(data, colWidths=cw, repeatRows=1)
    tb.setStyle(TableStyle([('BACKGROUND', (0, 0), (-1, 0), NAVY), ('VALIGN', (0, 0), (-1, -1), 'TOP'),
                            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, SAND]),
                            ('LINEBELOW', (0, 0), (-1, -1), 0.4, LINE), ('BOX', (0, 0), (-1, -1), 0.4, LINE),
                            ('TOPPADDING', (0, 0), (-1, -1), 4), ('BOTTOMPADDING', (0, 0), (-1, -1), 5)]))
    st += [tb, Spacer(1, 5)]
    st += [Paragraph(n, small) for n in d['glance_notes']]
    st.append(Spacer(1, 8))

    # Day by day
    st.append(Paragraph(d['days_title'], h2))
    for day in d['days']:
        st.append(KeepTogether([Paragraph(day['h'], h3)] + bullets(day['items'])))
    st.append(CondPageBreak(70 * mm))
    st += [Spacer(1, 6), crop(os.path.join(photos, 'ait-benhaddou-kasbah-walls.jpg'), W - 2 * M, (W - 2 * M) / 2.7), Spacer(1, 6)]

    # Is it right for you, where to stay
    st.append(Paragraph(d['fit_title'], h2)); st += bullets(d['fit'])
    st.append(Spacer(1, 4))
    st.append(Paragraph(d['stay_title'], h2)); st += bullets(d['stay']); st += [Paragraph(n, small) for n in d['stay_notes']]

    # What to see
    st.append(CondPageBreak(90 * mm))
    st.append(Spacer(1, 6))
    st.append(Paragraph(d['see_title'], h2)); st.append(Paragraph(d['see_intro'], small)); st.append(Spacer(1, 4))
    for s in d['stops']:
        block = [Paragraph('<a href="%s" color="#b5441f">%s</a>' % (s['href'], s['h']), h3), Paragraph(s['group'], S('g', fontSize=9, leading=12.6, spaceAfter=3))]
        block += bullets(s['sights'], S('bs', parent=bullet, fontSize=9, leading=12.4))
        st.append(KeepTogether(block)); st.append(Spacer(1, 3))
    st.append(CondPageBreak(60 * mm))
    st += [Spacer(1, 4), crop(os.path.join(photos, 'essaouira-skala-port-blue-boats.jpg'), W - 2 * M, (W - 2 * M) / 2.7), Spacer(1, 4)]

    # FAQ
    st.append(Paragraph(d['faq_title'], h2))
    for q in d['faq']:
        st.append(KeepTogether([Paragraph(q['q'], h3), Paragraph(q['a'], body)]))

    # Keep planning
    links = [(t['online'], d['url'])] + extract.more_links(lang)[:6] + [(t['pack'], PACK[lang])]
    box = [Paragraph(t['keep'], S('kh', fontName='PF-B', fontSize=14, leading=18, textColor=colors.white, spaceAfter=6))]
    box += [Paragraph('<a href="%s" color="#f3c36b">%s</a>' % (u, l.replace('&', '&amp;')), S('kl', fontSize=9.6, leading=14, textColor=ONDARK, leftIndent=10, bulletIndent=0), bulletText='›') for l, u in links]
    bt = Table([[box]], colWidths=[W - 2 * M])
    bt.setStyle(TableStyle([('BACKGROUND', (0, 0), (-1, -1), NAVY), ('LEFTPADDING', (0, 0), (-1, -1), 12), ('RIGHTPADDING', (0, 0), (-1, -1), 12),
                            ('TOPPADDING', (0, 0), (-1, -1), 10), ('BOTTOMPADDING', (0, 0), (-1, -1), 12)]))
    end = [Spacer(1, 10), bt, Spacer(1, 8),
           Paragraph('%s <a href="mailto:%s" color="#b5441f">%s</a>.' % (t['contact'], MAIL, MAIL), body), Spacer(1, 4),
           Paragraph(t['checkfirst'], small), Paragraph(d['reviewed'], small), Paragraph(t['pub'] + '. ' + t['free'], small), Paragraph(t['credits'], small)]
    st.append(KeepTogether(end))
    doc.build(st)
    return fn

def crop(path, w, h):
    """Centre-crop an image to the w:h ratio and return a flowable."""
    from PIL import Image as PI
    im = PI.open(path); iw, ih = im.size; r = w / h
    if iw / ih > r:
        nw = int(ih * r); box = ((iw - nw) // 2, 0, (iw - nw) // 2 + nw, ih)
    else:
        nh = int(iw / r); box = (0, (ih - nh) // 2, iw, (ih - nh) // 2 + nh)
    out = path.rsplit('.', 1)[0] + '-crop-%d.jpg' % int(r * 100)
    im.crop(box).convert('RGB').save(out, quality=82)
    return Image(out, width=w, height=h)

if __name__ == '__main__':
    for lang in ('en', 'fr', 'es'):
        f = build(lang)
        print(f, os.path.getsize(f))
