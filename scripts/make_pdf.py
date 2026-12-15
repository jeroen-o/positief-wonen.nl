"""Maakt de toelichting 'Meer lenen met een beter energielabel' (december 2026) als PDF.
Gebruik: python3 -I make_pdf.py <logo.png> <uitvoer.pdf>"""
import sys
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import (SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, Image, KeepTogether, ListFlowable, ListItem)
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

LOGO, OUT = sys.argv[1], sys.argv[2]
pdfmetrics.registerFont(TTFont('DV', '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'))
pdfmetrics.registerFont(TTFont('DVB', '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'))
from reportlab.pdfbase.pdfmetrics import registerFontFamily
registerFontFamily('DV', normal='DV', bold='DVB', italic='DV', boldItalic='DVB')

GROEN = colors.HexColor('#1f5c16'); ORANJE = colors.HexColor('#7a4500'); LICHT = colors.HexColor('#f2fbf4'); TEKST = colors.HexColor('#1a1a1a')
B = ParagraphStyle('b', fontName='DV', fontSize=9.6, leading=13.6, textColor=TEKST, spaceAfter=5)
KL = ParagraphStyle('kl', parent=B, fontSize=8.2, leading=11, textColor=colors.HexColor('#444444'))
H1 = ParagraphStyle('h1', parent=B, fontName='DVB', fontSize=19, leading=23, textColor=GROEN, spaceAfter=3)
SUB = ParagraphStyle('sub', parent=B, fontSize=10.5, textColor=ORANJE, spaceAfter=10)
H2 = ParagraphStyle('h2', parent=B, fontName='DVB', fontSize=13, leading=17, textColor=GROEN, spaceBefore=10, spaceAfter=4)
H3 = ParagraphStyle('h3', parent=B, fontName='DVB', fontSize=10.5, leading=14, spaceBefore=6, spaceAfter=2)
TH = ParagraphStyle('th', parent=B, fontName='DVB', fontSize=9, leading=12, textColor=colors.white, spaceAfter=0)
TD = ParagraphStyle('td', parent=B, fontSize=9, leading=12, spaceAfter=0)

def lijst(items):
    return ListFlowable([ListItem(Paragraph(t, B), leftIndent=12, value='•') for t in items], bulletType='bullet', start='•', leftIndent=12, bulletFontName='DV', bulletFontSize=9)

def tabel(kop, rijen, breedtes):
    data = [[Paragraph(k, TH) for k in kop]] + [[Paragraph(c, TD) for c in r] for r in rijen]
    t = Table(data, colWidths=breedtes, repeatRows=1)
    t.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), GROEN),
        ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, LICHT]),
        ('GRID', (0, 0), (-1, -1), 0.4, colors.HexColor('#b9cdb4')),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('LEFTPADDING', (0, 0), (-1, -1), 6), ('RIGHTPADDING', (0, 0), (-1, -1), 6),
        ('TOPPADDING', (0, 0), (-1, -1), 4), ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
    ]))
    return t

def kader(inhoud, kleur=LICHT, rand=GROEN):
    t = Table([[inhoud]], colWidths=[170 * mm])
    t.setStyle(TableStyle([('BACKGROUND', (0, 0), (-1, -1), kleur), ('LINEBEFORE', (0, 0), (0, -1), 3, rand),
                           ('LEFTPADDING', (0, 0), (-1, -1), 10), ('RIGHTPADDING', (0, 0), (-1, -1), 10),
                           ('TOPPADDING', (0, 0), (-1, -1), 7), ('BOTTOMPADDING', (0, 0), (-1, -1), 4)]))
    return t

def voet(c, doc):
    c.saveState()
    c.setFont('DV', 7.8); c.setFillColor(colors.HexColor('#444444'))
    c.drawString(20 * mm, 12 * mm, 'Positief Wonen · positiefwonen.nl · info@positiefwonen.nl · 073-203 40 81')
    c.drawRightString(190 * mm, 12 * mm, 'Stand december 2026 · pagina %d' % doc.page)
    c.restoreState()

doc = SimpleDocTemplate(OUT, pagesize=A4, leftMargin=20 * mm, rightMargin=20 * mm, topMargin=16 * mm, bottomMargin=20 * mm,
                        title='Meer lenen met een beter energielabel - toelichting december 2026', author='Positief Wonen',
                        subject='Leennormen 2026: extra leenruimte per energielabel en de dienstverlening van Positief Wonen',
                        keywords='energielabel, hypotheek, leennormen 2026, verduurzamen, Positief Wonen', lang='nl-NL',
                        creator='Positief Wonen')
s = []
logo = Image(LOGO, width=46 * mm, height=46 * mm * 240 / 512); logo.hAlign = 'LEFT'
s += [logo, Spacer(1, 6 * mm)]
s += [Paragraph('Meer lenen met een beter energielabel', H1),
      Paragraph('Toelichting voor woningeigenaren en financieel adviseurs · december 2026 · leennormen 2026', SUB),
      Paragraph('Het energielabel van een woning bepaalt mee hoeveel je kunt lenen. Bij een goed label mag je bij aankoop meer lenen, '
                'omdat de energierekening lager is. Bij een minder goed label mag je juist extra lenen om de woning te verduurzamen. '
                'Per 1 januari 2026 zijn de bedragen voor de labels A+++ en A++++ iets verlaagd.', B)]

s += [Paragraph('1. Extra lenen bij aankoop van een woning met een goed label', H2),
      Paragraph('Bedrag dat je extra mag lenen ten opzichte van een woning met label E, F of G:', B),
      tabel(['Energielabel woning', 'Extra leenruimte bij aankoop'],
            [['E, F, G', '€ 0'], ['C, D', '€ 5.000'], ['A, B', '€ 10.000'], ['A+, A++', '€ 20.000'], ['A+++', '€ 25.000'],
             ['A++++', '€ 30.000'], ['A++++ met energieprestatiegarantie van minimaal 10 jaar', '€ 40.000']], [110 * mm, 60 * mm]),
      Spacer(1, 3 * mm)]

s += [Paragraph('2. Extra lenen voor energiebesparende maatregelen', H2),
      Paragraph('Bedrag dat je extra mag lenen als je het geld gebruikt om de woning te verduurzamen:', B),
      tabel(['Energielabel woning', 'Extra leenruimte voor verduurzamen'],
            [['E, F, G', '€ 20.000'], ['C, D', '€ 15.000'], ['A, B', '€ 10.000'], ['A+, A++', '€ 10.000'],
             ['A+++, A++++ (ook met energieprestatiegarantie)', '€ 0']], [110 * mm, 60 * mm]),
      Spacer(1, 3 * mm)]

s += [Paragraph('Goed om te weten', H3),
      lijst(['Je mag de bedragen uit beide tabellen bij elkaar optellen. In de voorbeelden hieronder zie je wat dat betekent.',
             'Je leent altijd alleen meer als je inkomen het toelaat, en in totaal maximaal 106% van de marktwaarde van de woning.',
             'Het deel dat je extra leent voor verduurzaming moet je ook echt daaraan besteden. Meestal komt dit bedrag in een bouwdepot.',
             'Heeft de woning geen geldig energielabel? Laat dan eerst een label maken; je adviseur rekent anders met het laagste bedrag.',
             'Vanaf 1 januari 2027 stopt de salderingsregeling voor zonnepanelen. Daardoor leveren zonnepanelen minder op; '
             'dat is ook de reden dat de bedragen voor A+++ en A++++ omlaag zijn gegaan.'])]

s += [Paragraph('Voorbeelden', H2),
      KeepTogether([Paragraph('Voorbeeld 1: woning met label A of B', H3),
                    Paragraph('Je kunt € 10.000 extra lenen bij aankoop en € 10.000 extra om te verduurzamen: samen € 20.000. '
                              'Verduurzaam je de woning naar A+ of A++? Sommige geldverstrekkers rekenen dan met het label na verduurzaming, '
                              'als je dat onderbouwt met een maatwerkadvies. Dan wordt het € 20.000 bij aankoop plus € 10.000 voor verduurzamen: samen € 30.000.', B)]),
      KeepTogether([Paragraph('Voorbeeld 2: woning met label E, F of G', H3),
                    Paragraph('Bij aankoop leen je niet extra (€ 0), maar je kunt wel € 20.000 extra lenen om te verduurzamen. '
                              'Sommige geldverstrekkers geven al rentekorting voor het betere label als je aantoont dat de woning na de verbouwing dat label haalt.', B)]),
      KeepTogether([Paragraph('Voorbeeld 3: nieuwbouwwoning', H3),
                    Paragraph('Nieuwbouwwoningen hebben vaak label A+++ of A++++. Je kunt dan € 25.000 tot € 30.000 extra lenen, '
                              'en € 40.000 als de bouwer een energieprestatiegarantie van minimaal 10 jaar afgeeft. '
                              'Sommige geldverstrekkers geven bij zo’n label ook rentekorting.', B)])]

s += [Spacer(1, 2 * mm),
      kader(Paragraph('<b>Conclusie.</b> Energielabel, woonlasten (in plaats van alleen hypotheeklasten) en verduurzamen horen bij elk hypotheekadvies. '
                      'Positief Wonen helpt de financieel adviseur en de woningeigenaar tijdens het hele verduurzamingsproces.', B))]

s += [Paragraph('Dienstverlening Positief Wonen', H2),
      Paragraph('Met ons Persoonlijk Duurzaamheidsadvies maakt de woningeigenaar verantwoorde keuzes: een oplossing die past bij de wensen, '
                'de staat van de woning en het budget.', B),
      KeepTogether([Paragraph('1. Persoonlijk Duurzaamheidsadvies: € 125', H3),
                    lijst(['Persoonlijk gesprek en woningscan', 'Welke duurzame maatregelen het meeste opleveren', 'Hoe hoog de investering is',
                           'Hoeveel ISDE-subsidie je terugkrijgt', 'Hoeveel je bespaart', 'Welk energielabel je naar verwachting haalt'])]),
      KeepTogether([Paragraph('2. Begeleiding en installatie: € 299', H3),
                    Paragraph('Wij begeleiden alle installaties met onze vaste installatiepartners. Dat scheelt de woningeigenaar veel tijd en gedoe.', B),
                    lijst(['Eén aanspreekpunt voor alle installaties', 'ISDE-service: wij vragen de subsidie aan', 'Eerlijke prijzen',
                           'Betrouwbare en deskundige installatie', 'Nazorg mogelijk met een serviceabonnement'])]),
      KeepTogether([Paragraph('3. Energielabels', H3),
                    Paragraph('Wij zijn gecertificeerd om energielabels te maken. Een label is nuttig in veel situaties:', B),
                    lijst(['Verplicht bij verkoop of verhuur van de woning', 'Sommige geldverstrekkers geven rentekorting bij een goed label',
                           'Goed label: meer leenruimte bij aankoop', 'Minder goed label: extra lenen om te verduurzamen'])]),
      KeepTogether([Paragraph('4. Maatwerk energielabel: € 199 (bovenop de kosten van het energielabel)', H3),
                    Paragraph('Met het maatwerk energielabel weet de eigenaar vooraf welk label haalbaar is na verduurzaming. '
                              'Onze gecertificeerde EP-adviseur bepaalt eerst het huidige label (0-meting) en adviseert welke maatregelen nodig zijn. '
                              'Na uitvoering registreren we het nieuwe label. Een beter label kan de woning aantrekkelijker maken voor kopers of huurders.', B),
                    lijst(['Advies op maat: welke maatregelen voor een beter label', 'Inzicht in kosten en besparing',
                           'Exclusief het nieuwe energielabel volgens NTA 8800; die kosten komen erbij'])]),
      KeepTogether([Paragraph('Onze werkwijze', H3),
                    lijst(['Aanvragen via het formulier op positiefwonen.nl (Persoonlijk Duurzaamheidsadvies, energielabel of maatwerk energielabel)',
                           'Binnen 1 werkdag nemen we contact op om een afspraak te plannen',
                           'De installatie doen onze vaste, betrouwbare en deskundige partners',
                           'Nazorg is mogelijk met een serviceabonnement'])])]

s += [Spacer(1, 4 * mm),
      Paragraph('<i>Positief Wonen: informeren, adviseren, realiseren en feliciteren.</i>', ParagraphStyle('q', parent=B, textColor=GROEN, fontName='DVB')),
      Spacer(1, 3 * mm),
      Paragraph('Deze toelichting is algemene informatie en geen financieel advies. Aan de bedragen kunnen geen rechten worden ontleend; '
                'of je meer kunt lenen hangt af van je inkomen, de woningwaarde en de geldverstrekker. Prijzen zijn inclusief btw, stand december 2026. '
                'Bron leennormen: Rijksoverheid en Volkshuisvesting Nederland, Tijdelijke regeling hypothecair krediet 2026.', KL)]

doc.build(s, onFirstPage=voet, onLaterPages=voet)
print('ok', OUT)
