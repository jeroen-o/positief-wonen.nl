"""Zet ruwe WordPress-export om naar statische, toegankelijke site.
Gebruik: python3 -I transform.py <raw_dir> <out_dir> <assets_dir>
"""
import re, sys, os, shutil, posixpath, urllib.parse

RAW, OUT, ASSETS = sys.argv[1:4]
import hashlib as _h
# Versie in de URL, zodat browsers (vooral Safari op iOS) na een wijziging niet de oude versie uit de cache gebruiken
ASSET_V = {k: _h.md5(open(os.path.join(ASSETS, f), 'rb').read()).hexdigest()[:8] for k, f in (('css', 'pw-a11y.css'), ('js', 'pw-enhance.js'), ('woning', 'pw-woning.js'))}
HOST_RE = r'(?:https?:)?//(?:www\.)?positiefwonen\.nl'

def exists_local(p):
    """p = pad zonder query, beginnend met '/'. Geeft lokaal doelpad (relatief t.o.v. root) of None."""
    p = urllib.parse.unquote(p)
    if p == '' or p == '/': return 'index.html'
    if p.endswith('/'):
        cand = p.lstrip('/') + 'index.html'
        d = p.strip('/')
        if not os.path.isfile(os.path.join(RAW, cand)) and d.startswith(('wp-content/', 'wp-includes/')) and os.path.isdir(os.path.join(RAW, d)):
            return d + '/'
    else:
        cand = p.lstrip('/')
        if not os.path.isfile(os.path.join(RAW, cand)) and os.path.isfile(os.path.join(RAW, cand, 'index.html')):
            cand = cand + '/index.html'
        elif not os.path.isfile(os.path.join(RAW, cand)) and cand.startswith(('wp-content/', 'wp-includes/')) and os.path.isdir(os.path.join(RAW, cand)):
            return cand + '//'
    return cand if os.path.isfile(os.path.join(RAW, cand)) else None

def rel(from_file, target):
    """Relatieve URL van bestand from_file (relatief t.o.v. root) naar target."""
    base = posixpath.dirname(from_file)
    if target.endswith('//'):  # map zonder afsluitende slash in de bron
        return urllib.parse.quote(posixpath.relpath(target.rstrip('/'), base or '.'))
    if target.endswith('/'):
        r = posixpath.relpath(target.rstrip('/'), base or '.')
        return urllib.parse.quote(r + '/')
    if target.endswith('index.html'):
        d = posixpath.dirname(target)
        r = posixpath.relpath(d or '.', base or '.')
        r = './' if r == '.' else r + '/'
        return urllib.parse.quote(r)
    return urllib.parse.quote(posixpath.relpath(target, base or '.'))

# Live site stuurt deze overzichts-URL's door (301); hier hetzelfde gedrag
REDIRECTS = {'/diensten/': ('/', '#diensten'), '/oplossingen/': ('/', '#oplossingen'), '/informatie/': ('/informatie/over-ons/', '')}

def make_rewriter(from_file, escaped=False):
    def sub(m):
        path = m.group('path') or '/'
        query = m.group('query') or ''
        frag = m.group('frag') or ''
        rp_ = path.replace('\\/', '/')
        if rp_ in REDIRECTS:
            path, f2 = REDIRECTS[rp_]
            frag = frag or f2
        p = path.replace('\\/', '/')
        tgt = exists_local(p)
        if tgt and frag and tgt == 'index.html' and from_file == 'index.html':
            return (frag.replace('/', '\\/') if escaped else frag)
        if not tgt:
            return m.group(0)
        is_page = tgt.endswith('index.html') or tgt.endswith('/')
        r = rel(from_file, tgt)
        if not is_page:
            query = ''  # cache-busting queries vervallen; bestand staat zonder query
        out = r + query.replace('\\/', '/') + frag
        if escaped: out = out.replace('/', '\\/')
        return out
    return sub

URL_RE = re.compile(HOST_RE + r'(?P<path>/[^\s"\'<>()?#,&\\]*)?(?P<query>\?[^\s"\'<>()#,\\]*)?(?P<frag>#[\w-]*)?')
URL_ESC_RE = re.compile(r'(?:https?:)?\\/\\/(?:www\.)?positiefwonen\.nl(?P<path>(?:\\/[^\s"\'<>()?#,&\\]*)+)?(?P<query>\?[^\s"\'<>()#,\\]*)?(?P<frag>#[\w-]*)?')
ROOTREL_RE = re.compile(r'(?P<pre>(?:href|src|action|data-src|srcset|data-srcset|content)=["\']?|,\s*|url\(\s*["\']?)(?P<path>/(?!/)[^\s"\'<>()?#,&\\]*)(?P<query>\?[^\s"\'<>()#,\\]*)?(?P<frag>#[\w-]*)?')

def rewrite_urls(s, from_file):
    s = URL_RE.sub(make_rewriter(from_file), s)
    s = URL_ESC_RE.sub(make_rewriter(from_file, True), s)
    rr = make_rewriter(from_file)
    s = ROOTREL_RE.sub(lambda m: m.group('pre') + rr(m), s)
    return s

def protect(s, patterns):
    store = []
    def keep(m):
        store.append(m.group(0)); return '\x00%d\x00' % (len(store) - 1)
    for p in patterns: s = re.sub(p, keep, s, flags=re.S | re.I)
    return s, store

def restore(s, store):
    return re.sub('\x00(\\d+)\x00', lambda m: store[int(m.group(1))], s)

def fix_bg(tag):
    # W3TC-lazyload voor achtergronden: data-bg -> inline background-image
    m = re.search(r'\sdata-bg=("[^"]*"|\'[^\']*\'|[^\s>]+)', tag)
    if not m: return tag
    url = m.group(1).strip('"\'')
    tag = tag[:m.start()] + tag[m.end():]
    tag = re.sub(r"(class=['\"][^'\"]*?)\s+lazy(?=[\s'\"])", r'\1', tag)
    decl = 'background-image:url(%s);' % url
    if re.search(r'\sstyle=', tag):
        tag = re.sub(r"(\sstyle=)(['\"])", lambda mm: mm.group(1) + mm.group(2) + decl, tag, count=1)
        tag = re.sub(r'(\sstyle=)(?!["\'])', r'\1"' + decl + '" data-x=', tag, count=1) if not re.search(r"\sstyle=['\"]", tag) else tag
    else:
        tag = re.sub(r'^<(\w+)', r'<\1 style="' + decl + '"', tag)
    return tag

def fix_img(tag):
    if 'data-src' not in tag and 'data-srcset' not in tag: return tag
    if re.search(r'\sdata-src=', tag):
        tag = re.sub(r'\ssrc=(?:"[^"]*"|\'[^\']*\'|data:[^\s>]*)', '', tag, count=1)
        tag = re.sub(r'\sdata-src=', ' src=', tag, count=1)
    tag = re.sub(r'\sdata-srcset=', ' srcset=', tag)
    tag = re.sub(r'\sdata-sizes=', ' sizes=', tag)
    tag = re.sub(r"(class=['\"][^'\"]*?)\s+lazy(?=[\s'\"])", r'\1', tag)
    if 'fetchpriority=high' not in tag and 'loading=' not in tag:
        tag = re.sub(r'^<(img|iframe)', r'<\1 loading=lazy', tag)
    return tag

HEAD_JUNK = [
    r'<link\s[^>]*rel=(?:"|\')?(?:alternate|pingback|EditURI|wlwmanifest|shortlink|https://api\.w\.org/)(?:"|\')?[^>]*>\s*',
    r'<link\s[^>]*href=[^>]*lazyload\.min\.js[^>]*>\s*',
]

# Rekentools: actuele getallen en logicacorrecties
# Bron energieprijzen: CBS StatLine 85592NED, gemiddelde dec 2025 - nov 2026, variabel leveringstarief
# + energiebelasting, incl. btw (stroom 0,2603 EUR/kWh; gas 1,3454 EUR/m3).
CALC_PAGES = ('financieelzeker/index.html', 'onboarding-energiebespaarklant/index.html')
KWH_PRIJS, M3_PRIJS = '0,26', '1,35'
# Warmtepomp: bespaard gas (m3) vraagt extra stroom: 9,77 kWh/m3 x 90% ketelrendement / SCOP 4,0 = 2,2 kWh per m3
WP_KWH_PER_M3 = '2.2'
def patch_calculators(s, rp):
    if rp not in CALC_PAGES: return s
    n0 = s
    s = re.sub(r'("title":"Prijs per kWh \(\\u20ac\)","predefined":")[^"]*"', r'\g<1>' + KWH_PRIJS + '"', s)
    s = re.sub(r'("title":"Prijs per M3 \(\\u20ac\)","predefined":")[^"]*"', r'\g<1>' + M3_PRIJS + '"', s)
    # Eigen middelen niet als restschuld (FV) in de annuiteit meenemen: hoofdsom is al verminderd met eigen middelen
    s = s.replace('-fieldname96,fieldname86)', '-fieldname96,0)')
    # Besparing warmtepomp: extra stroomkosten aftrekken
    s = s.replace('"eq":"PREC((fieldname143+fieldname144),2)"', '"eq":"PREC((fieldname143+fieldname144-fieldname142*' + WP_KWH_PER_M3 + '*fieldname6),2)"')
    assert s != n0, rp
    return s

# ---------- Delen (WhatsApp, LinkedIn, Facebook, X) ----------
SITE = 'https://jeroen-o.github.io/positief-wonen.nl/'
SHARE_IMG = ('deelafbeelding.jpg', 1200, 630, 'Positief Wonen: verduurzaam je woning, zorgeloos')
import html as _html
try:
    from PIL import Image as _Img
except Exception:
    _Img = None

def _meta(head, key):
    m = re.search(r'<meta\s+(?:property|name)=["\']?' + re.escape(key) + r'["\']?\s+content=("[^"]*"|\'[^\']*\'|[^\s>]+)', head, re.S | re.I)
    return _html.unescape(m.group(1).strip('"\'')) if m else ''

DESCRIPTIONS = {
    'contact/index.html': 'Vragen over verduurzamen, energielabel of uitvoering? Bel 073-203 40 81, mail info@positiefwonen.nl of stuur je vraag via het contactformulier.',
    'diensten/advies/afspraak-maken/index.html': 'Plan een adviesafspraak met een onafhankelijke duurzaamheidsadviseur van Positief Wonen en ontdek welke maatregelen bij jouw woning passen.',
    'diensten/energielabel/bestellen/index.html': 'Bestel eenvoudig online een officieel energielabel (NTA 8800) voor je woning. Kies je woningtype en plan direct de opname.',
    'diensten/uitvoering/aanvraag-plaatsen/index.html': 'Isolatie, zonnepanelen of een warmtepomp nodig? Plaats een uitvoeringsaanvraag en wij regelen betrouwbare vakmensen en de subsidieaanvraag.',
    'informatie/inschrijven-nieuwsbrief/index.html': 'Schrijf je in voor de nieuwsbrief van Positief Wonen en ontvang tips, subsidienieuws en acties over het verduurzamen van je woning.',
    'informatie/partner-worden/kennis-maken/index.html': 'Financieel adviseur, makelaar, installateur of EPA-adviseur? Maak kennis met Positief Wonen en ontdek de voordelen van samenwerken.',
    'informatie/over-ons/solliciteren/index.html': 'Solliciteer bij Positief Wonen en help mee aan duurzamer wonen in Nederland. Stuur je cv en motivatie via het formulier.',
    'financieelzeker/index.html': 'Bereken wat verduurzamen van je woning kost, oplevert en wat de maandlasten zijn bij financiering. Indicatief, op basis van je woningtype.',
    'onboarding-energiebespaarklant/index.html': 'Bereken wat verduurzamen van je woning kost, oplevert en wat de maandlasten zijn bij financiering. Indicatief, op basis van je woningtype.',
    'team-rockstars/index.html': 'Positief Wonen en Team Rockstars: samen werken aan duurzamer wonen. Vraag een onafhankelijk verduurzamingsadvies aan.',
    'cookies/index.html': 'Lees welke cookies Positief Wonen gebruikt, waarvoor en hoe je je cookievoorkeuren aanpast.',
    'algemene-voorwaarden/index.html': 'De algemene voorwaarden van Positief Wonen B.V. voor advies, energielabels en uitvoering.',
    'gebruiksvoorwaarden/index.html': 'Gebruiksvoorwaarden en privacyverklaring van de website van Positief Wonen.',
    'samenwerkingsovereenkomst/index.html': 'Samenwerkingsovereenkomst voor partners van Positief Wonen.',
    'woning-isolatie/index.html': 'Wil je je woning isoleren maar weet je niet waar je moet beginnen? Vraag onafhankelijk advies aan bij Positief Wonen.',
    'zonnepanelen/index.html': 'Overweeg je zonnepanelen? Vraag onafhankelijk advies aan bij Positief Wonen en ontdek wat ze voor jouw woning opleveren.',
}

def _auto_desc(s, rp=''):
    if rp in DESCRIPTIONS: return DESCRIPTIONS[rp]
    if '/bedankt/' in '/' + rp: return 'Bedankt! We hebben je gegevens ontvangen en nemen zo snel mogelijk contact met je op.'
    i = s.find('id=main'); i = i if i > 0 else s.find('<body')
    j = s.find('id=footer', i); j = j if j > 0 else len(s)
    body = s[i:j]
    body = re.sub(r'<(script|style|noscript|form|header|footer|nav)\b.*?</\1>', ' ', body, flags=re.S | re.I)
    for p in re.findall(r'<p\b[^>]*>(.*?)</p>', body, re.S | re.I):
        t = re.sub(r'\s+', ' ', _html.unescape(re.sub(r'<[^>]+>', ' ', p))).strip()
        if len(t) >= 60 and 'cookie' not in t.lower():
            if len(t) > 155: t = t[:152].rsplit(' ', 1)[0].rstrip(',.;:') + '…'
            return t
    return 'Positief Wonen ontzorgt je bij het verduurzamen van je woning: onafhankelijk advies, energielabel, uitvoering en subsidiebegeleiding.'

def _esc(v): return _html.escape(v, quote=True)

def share_meta(s, rp):
    head_end = s.find('</head>')
    head = s[:head_end]
    title = _meta(head, 'og:title') or _html.unescape((re.search(r'<title>(.*?)</title>', head, re.S) or [None, 'Positief wonen'])[1]).strip()
    desc = DESCRIPTIONS.get(rp) or _meta(head, 'description') or _meta(head, 'og:description') or _auto_desc(s, rp)
    url = SITE + (rp[:-len('index.html')] if rp.endswith('index.html') else rp)
    img, w, h, alt = SHARE_IMG
    cand = _meta(head, 'og:image')
    if cand and 'opengraph.png' not in cand and _Img:
        local = posixpath.normpath(posixpath.join(posixpath.dirname(rp), urllib.parse.unquote(cand.split('?')[0])))
        fp = os.path.join(RAW, local)
        if os.path.isfile(fp):
            try:
                iw, ih = _Img.open(fp).size
                if iw >= 1000 and ih >= 500: img, w, h, alt = local, iw, ih, title
            except Exception: pass
    # oude tags weg
    head = re.sub(r'<meta\s+(?:property|name)=["\']?(?:og:[\w:]+|twitter:[\w:]+|description)["\']?\s[^>]*>\s*', '', head, flags=re.S | re.I)
    block = '\n'.join([
        '<meta name="description" content="%s">' % _esc(desc),
        '<meta property="og:type" content="website">',
        '<meta property="og:locale" content="nl_NL">',
        '<meta property="og:site_name" content="Positief Wonen">',
        '<meta property="og:title" content="%s">' % _esc(title),
        '<meta property="og:description" content="%s">' % _esc(desc),
        '<meta property="og:url" content="%s">' % _esc(url),
        '<meta property="og:image" content="%s">' % _esc(SITE + img),
        '<meta property="og:image:secure_url" content="%s">' % _esc(SITE + img),
        '<meta property="og:image:type" content="image/%s">' % ('jpeg' if img.lower().endswith(('jpg', 'jpeg')) else 'png'),
        '<meta property="og:image:width" content="%d">' % w,
        '<meta property="og:image:height" content="%d">' % h,
        '<meta property="og:image:alt" content="%s">' % _esc(alt),
        '<meta name="twitter:card" content="summary_large_image">',
        '<meta name="twitter:title" content="%s">' % _esc(title),
        '<meta name="twitter:description" content="%s">' % _esc(desc),
        '<meta name="twitter:image" content="%s">' % _esc(SITE + img),
    ])
    head = re.sub(r'(</title>)', r'\1\n' + block.replace('\\', '\\\\'), head, count=1)
    if '/bedankt/' in '/' + rp and 'noindex' not in head:
        head = head.replace('</title>', '</title>\n<meta name="robots" content="noindex">', 1)
    return head + s[head_end:]

# Inhoudelijke correcties: verouderde jaartallen/bedragen en tegenstrijdigheden
# Bron leennormen 2026: Rijksoverheid / Volkshuisvesting Nederland (A++++ aankoop EUR 40.000; verduurzamen E-G EUR 20.000)
CONTENT_FIXES = [
    # Schrijfwijze CO2
    (r'\bJouw co2\b', 'Jouw CO2'),
    (r'\b(kilo) Co2\b', r'\1 CO2'),
    # Feitelijke fouten / misleidende claims (ACM/AFM)
    (r'Met een energielabel B of lager kun je ook korting krijgen op je hypotheekrente\.', 'Met een goed energielabel (bijvoorbeeld A of B) geven sommige geldverstrekkers korting op de hypotheekrente.'),
    (r'Als je korting wil ontvangen op je hypotheek heb je ook een energielabel nodig die minimaal B of lager aangeeft\.', 'Voor een rentekorting op je hypotheek vragen geldverstrekkers meestal een energielabel van minimaal B; de voorwaarden verschillen per geldverstrekker.'),
    (r'Zo verlagen we je maandlasten\.\s*Gegarandeerd!', 'Zo werken we samen aan lagere maandlasten.'),
    (r'\s*Gegarandeerd!', ''),
    # Dode links
    (r'https://energielabel\.nl/media/hjqfwsgu/energielabelc_voorbeeld202107\.pdf', 'https://www.energielabel.nl/woningen/'),
    # Eigen verduurzamingscheck in plaats van Betty Blocks
    (r'href=https://wdwa\.bettywebblocks\.com/positiefwonen/consument\s+(class=\'[^\']*\')\s+target=_blank\s+rel="noopener noreferrer"', r'href=__ROOT__bespaarcheck/ \1'),
    (r'https?://wdwa\.bettywebblocks\.com/positiefwonen/consument/?', '__ROOT__bespaarcheck/'),
    # Toelichting energielabel: nieuwe versie december 2026
    (r'(?:https?://positiefwonen\.nl/)?(?:\.\./)*(?:/positief-wonen\.nl/)?wp-content/uploads/2023/12/bijlage-pdf-bij-EPA-infosite-PW-site-december-2023-versie-2-1\.pdf', '__ROOT__wp-content/uploads/2026/12/toelichting-energielabel-leenruimte-december-2026.pdf'),
    (r'https://www\.energiebespaarlening\.nl/particulieren/zeer-energiezuinig-of-nul-op-de-meter/', 'https://www.warmtefonds.nl/particulieren'),
    # Voorbehoud bij rekenvoorbeeld (AFM)
    (r'(<strong>Voorbeeld uit de praktijk</strong>)', r'\1 <span class=pw-voorbehoud-inline>(rekenvoorbeeld; rente, rentekorting en leenruimte verschillen per geldverstrekker en situatie. Dit is geen financieel advies.)</span>'),
    # Oude 'verschijn bij omhoog scrollen'-kloon van de header weg (dubbele menu's en ID's voor schermlezers);
    # de vaste header komt uit pw-enhance.js. Alleen de Trustpilot-loader blijft.
    (r"(?s)<script async>\s*\(\s*function\s*\(\s*\$\s*\)\s*\{\s*'use strict';\s*var lastScrollTop\s*=\s*0;.*?\}\s*\(\s*jQuery\s*\)\s*\);?\s*</script>",
     '<script async src="https://widget.trustpilot.com/bootstrap/v5/tp.widget.bootstrap.min.js"></script>'),
    # Prijzen gelijktrekken met wat het bestelformulier rekent (mobiel toonde andere bedragen)
    (r'(class=prijswrapper-klein-mobiel><div\s+class=prijstxt><div\s+class=totaal>Vanaf</div><div\s+class=prijs>)€ 249', r'\1€ 295'),
    (r'(class=prijswrapper-klein-midden-mobiel><div\s+class=prijstxt><div\s+class=totaal></div><div\s+class=prijs>)€ 99', r'\1€ 125'),
    (r'duurzaamheidsadvies, opslag € 99', 'duurzaamheidsadvies, opslag € 125'),
    (r'Verbeterde Nibud Leennorm 2024 biedt tot €50\.000,- mee[rt]\s+leencapacitei\s*t!\s*EBB of 106% EBV\? Energiebes?paarlening',
     'Met de leennormen van 2026 leen je extra voor verduurzaming: tot € 20.000 bij energielabel E, F of G. Energiebespaarlening'),
    (r'€ 9\.000 EBB of 106% EBV\? Energiebes?paarlening', 'Extra leenruimte voor verduurzaming, een Energiebespaarlening'),
    (r'kennen alle mogelijkheden\.EBB of 106% EBV\? Energiebes?paarlening', 'kennen alle mogelijkheden. Energiebespaarlening'),
    (r'Energiebepaarlening', 'Energiebespaarlening'),
    (r'Vanaf januari 2024 wordt het Energielabel landelijk onderdeel van de leennorm!', 'Sinds januari 2024 is het energielabel onderdeel van de leennormen'),
    (r'Wat betekent dit voor jouw als klant vanaf 1 januari 2024\?', 'Wat betekent dit voor jou als klant in 2026?'),
    (r'Zo kun je voor een super energiezuinig huis met A\+\+\+\+ tot € 50\.000,- meer lenen\.', 'Zo kun je in 2026 voor een zeer energiezuinig huis met label A++++ tot € 40.000 meer lenen.'),
    (r'tot € 20\.000,-!', 'tot € 20.000!'),
    (r'De leenruimte voor energielabel E, F of G wordt lager dan in 2023\.', 'Bij aankoop van een woning met label E, F of G is er geen extra leenruimte; voor verduurzaming wel tot € 20.000.'),
    (r'zeker met de nieuwe leennormen 2024!', 'zeker met de leennormen van 2026!'),
    (r'\(ISDE 2022\)\. Voor 2024 is er 600 miljoen budget beschikbaar\.', '(ISDE). Ook in 2026 kun je deze subsidie aanvragen.'),
    (r'Voor 2025 staat wederom 578 miljoen aan subsidies klaar om de klimaatdoelen te halen\.', 'Ook in 2026 staan er subsidies klaar om de klimaatdoelen te halen.'),
    (r'Fijne Feestdagen en een duurzaam 2024 gewenst!', 'Positief Wonen ontzorgt jou bij het verduurzamen van je woning'),
    (r'Als deze op B of lager uitkomt', 'Als deze op B of hoger uitkomt'),
    # Betekenisvolle namen i.p.v. bestandsnamen (WCAG 2.4.4 / 1.1.1)
    (r"aria-label=(['\"]?)Positief-Wonen_Logo_def\1(\s+title=(['\"]?)Positief-Wonen_Logo_def\3)?", 'aria-label="Positief Wonen, naar de homepage"'),
    (r"aria-label=(['\"]?)202407-Woonnu-Endorsed-9\1", 'aria-label="Woonnu, partner van Positief Wonen"'),
    (r"\s+title=(['\"]?)(?:202407-Woonnu-Endorsed-9|Logo-Trees-for-All_2021)\1", ''),
    (r'(<a\s+)title="Bel ons!"(\s+href=tel:\+31852006353)', r'\1aria-label="Bel ons: 085 200 63 53"\2'),
    # Verbetercheck-pagina: derde knop "Gratis verduurzaamrapport" onder "Jouw CO2 voetafdruk"
    (r'(aria-label="Jouw CO2 voetafdruk"><span\s+class=avia_iconbox_title >Jouw CO2 voetafdruk</span></a>)',
     r'''\1
<a
href=https://pandwise.nl/woning-verduurzamen/  class='avia-button av-kz8jq040-b43fe51962d3febac76dac24ec07f292 avia-icon_select-no avia-size-large avia-color-theme-color pw-knop-rapport'  target=_blank  rel="noopener noreferrer"><span
class=avia_iconbox_title >Gratis verduurzaamrapport</span></a>'''),
    # Eigen check heet Bespaarcheck
    (r'Start de verduurzamingscheck', 'Start de Bespaarcheck'),
    (r'Doe de verduurzamingscheck', 'Doe de Bespaarcheck'),
    (r'(class=avia-menu-text>)Klachten(</span>)', r'\1Klachten &amp; wensen\2'),
    # Klachtenpagina: Klachten & wensen
    (r'(itemprop="headline"\s*>)Klachten(</h1>)', r'\1Klachten &amp; wensen\2'),
    (r'Heb je een klacht\? Wij zien dat als een kans! Meld het ons gerust\.', 'Heb je een klacht en/of een wens? Wij zien dat als een kans! Meld het ons gerust.'),
    (r'<title>Klachten - Positief wonen</title>', '<title>Klachten &amp; wensen - Positief wonen</title>'),
    (r'(content=")Klachten - Positief wonen"', r'\1Klachten &amp; wensen - Positief wonen"'),
    (r'euro word er 100 euro', 'euro wordt er 100 euro'),
    (r'\bC02\b', 'CO2'),
]
def fix_content(s):
    for rx, rep in CONTENT_FIXES: s = re.sub(rx, rep, s)
    return s

# ---------- Footer: Klachten & wensen onderaan, check/rapport/adviseurs bij Informatie ----------
PANDWISE = 'https://pandwise.nl/woning-verduurzamen/'
def footer_extra(s, pre):
    s = re.sub(r'<ul>\s*<li><a\s+href=(?:"[^"]*"|[^\s>]+)\s*>Klachten</a></li></ul>', '', s, count=1)
    s = re.sub(r'(<p><a\s+href=https://www\.verbeterjehuis\.nl/wizard/[^>]*><strong>Verbetercheck</strong></a></p>)',
               '<p><a href="' + pre + 'bespaarcheck/"><strong>Bespaarcheck</strong></a></p>\\1'
               '<p><a href="' + PANDWISE + '" target=_blank rel="noopener noreferrer"><strong>Gratis verduurzaamrapport</strong></a></p>'
               '<p><a href="' + pre + 'voor-adviseurs/"><strong>Voor adviseurs</strong></a></p>'
               '<p><a href="' + pre + 'materialen/"><strong>Materialen</strong></a></p>', s, count=1)
    s = re.sub(r'(<a href="' + re.escape(pre) + r'toegankelijkheid/">Toegankelijkheid</a>)',
               '\\1 | <a href="' + pre + 'contact/klachten/">Klachten &amp; wensen</a>', s, count=1)
    return s

# ---------- Trustpilot: vaste badge met score in plaats van de widget (werkt alleen op positiefwonen.nl) ----------
TP_URL = 'https://www.trustpilot.com/review/positiefwonen.nl'
TP_SCORE = '4,5'   # aanpassen als de score op Trustpilot verandert
GOOGLE_REVIEWS = 'https://www.google.com/search?q=Positief+Wonen+-+Woning+Verduurzaming+%26+Energielabels+reviews'
def _tp_sterren(score):
    w = float(score.replace(',', '.'))
    ster = 'M10 3.2l1.9 4.6 4.9.4-3.7 3.2 1.1 4.8L10 13.6l-4.2 2.6 1.1-4.8L3.2 8.2l4.9-.4z'
    out = ['<svg class=pw-tp-sterren viewBox="0 0 106 20" width=106 height=20 aria-hidden=true focusable=false>']
    for i in range(5):
        x = i * 21.5
        deel = max(0.0, min(1.0, w - i))
        out.append('<rect x=%s width=20 height=20 fill=#dcdce6 />' % x)
        if deel > 0: out.append('<rect x=%s width=%s height=20 fill=#00b67a />' % (x, round(20 * deel, 1)))
        out.append('<path transform="translate(%s 0)" d="%s" fill=#fff />' % (x, ster))
    return ''.join(out) + '</svg>'
def _tp_badge(thema, google=False):
    b = ('<a class="pw-tp pw-tp-%s" href="%s" target=_blank rel="noopener noreferrer">'
         '<span class=pw-tp-merk><svg viewBox="0 0 20 20" width=16 height=16 aria-hidden=true focusable=false><path d="M10 1l2.6 6.3 6.8.5-5.2 4.4 1.6 6.6L10 15.3l-5.8 3.5 1.6-6.6L.6 7.8l6.8-.5z" fill=#00b67a /></svg>Trustpilot</span> '
         '%s <span class=pw-tp-score>%s</span><span class=screen-reader-text> van 5 sterren, bekijk onze reviews</span></a>') % (thema, TP_URL, _tp_sterren(TP_SCORE), TP_SCORE)
    if google:
        b = '<div class=pw-reviews>' + b + '<a class=pw-google href="%s" target=_blank rel="noopener noreferrer">Bekijk ook onze Google reviews</a></div>' % GOOGLE_REVIEWS
    return b
def trustpilot(s):
    def rep(m):
        donker = 'data-theme=dark' in m.group(0)
        return _tp_badge('donker' if donker else 'licht', google=not donker)
    s = re.sub(r'<div\s+class=trustpilot-widget[^>]*>\s*<a\s[^>]*>Trustpilot</a>\s*</div>', rep, s)
    s = re.sub(r'<script async src="https://widget\.trustpilot\.com/bootstrap/v5/tp\.widget\.bootstrap\.min\.js"></script>', '', s)
    return s

# ---------- Footer: partnerblok Woonnu als kaart ----------
PARTNER_RE = re.compile(r"<section\s+class='av_textblock_section av-kx5wh5u4-[^']*'[^>]*>\s*<div\s+class=avia_textblock[^>]*><p><strong>Partner van:</strong></p></div></section>\s*(?:<style[^>]*>.*?</style>)?\s*<div\s+class='avia-image-container av-ma3wz95u-.*?<img[^>]*?src=(\S+)[^>]*>\s*</a></div></div></div>", re.S)
def partner(s):
    def rep(m):
        src = m.group(1).strip('"\'')
        return ('<div class=pw-partner><p class=pw-partner-kop>Partner van</p>'
                '<a class=pw-partner-kaart href=https://woonnu.nl/positief-wonen/ target=_blank rel="noopener noreferrer">'
                '<img src="%s" alt="Woonnu, onderdeel van Nationale-Nederlanden" width=519 height=111 loading=lazy decoding=async>'
                '<span class=pw-partner-link>Over onze samenwerking<span class=pw-partner-pijl aria-hidden=true> →</span></span></a></div>') % src
    return PARTNER_RE.sub(rep, s, count=1)

# ---------- Menu: "Home" als eerste item ----------
def menu_home(s, rp, pre):
    thuis = rp == 'index.html'
    li = ('<li role=menuitem id=menu-item-pw-home class="menu-item menu-item-top-level pw-menu-home%s"><a href="%s" itemprop=url tabindex=0%s>'
          '<span class=avia-bullet></span><span class=avia-menu-text>Home</span><span class=avia-menu-fx><span class=avia-arrow-wrap><span class=avia-arrow></span></span></span></a></li>') % (
          ' current-menu-item' if thuis else '', pre or './', ' aria-current=page' if thuis else '')
    return re.sub(r'(<ul\s+role=menu class="menu av-main-nav" id=avia-menu>)', lambda m: m.group(1) + li, s, count=1)

# ---------- Opsommingen en icoonlijsten beginnen met een hoofdletter ("één" -> "Eén") ----------
def _hoofdletter(t):
    if t.startswith('één'): return 'Eén' + t[3:]
    return t[:1].upper() + t[1:]
def hoofdletters(s):
    s = re.sub(r"(av_iconlist_title[^>]*>\s*)([a-zé][^<]*)", lambda m: m.group(1) + _hoofdletter(m.group(2)), s)
    s = re.sub(r'(aria-label="Icoon: )([a-zé][^"]*)', lambda m: m.group(1) + _hoofdletter(m.group(2)), s)
    s = re.sub(r'(<li>\s*)([a-zé][^<]*)', lambda m: m.group(1) + _hoofdletter(m.group(2)), s)
    return s

def process_html(s, rp):
    s = patch_calculators(s, rp)
    s = fix_content(s)
    depth_prefix = '../' * rp.count('/')
    # 1. Lazyload-afbeeldingen direct laden (native lazy loading)
    s = re.sub(r'<(?:img|iframe)\s[^>]*>', lambda m: fix_img(m.group(0)), s, flags=re.S)
    s = re.sub(r'<\w+\s[^>]*\sdata-bg=[^>]*>', lambda m: fix_bg(m.group(0)), s, flags=re.S)
    # 2. WordPress-specifieke head-links weg
    for p in HEAD_JUNK: s = re.sub(p, '', s, flags=re.S | re.I)
    # 3. Gravity Forms: ajax-iframe en inline submit-handlers weg (afhandeling via pw-enhance.js)
    s = re.sub(r'<iframe\s[^>]*name=["\']?gform_ajax_frame_\d+[^>]*>\s*</iframe>', '', s, flags=re.S)
    s = re.sub(r'(<(?:input|button)\s[^>]*?class=["\']?[^>]*?gform_(?:next_|previous_)?button[^>]*?)\s(?:onclick|onkeypress)=(?:"[^"]*"|\'[^\']*\')', r'\1', s, flags=re.S)
    s = re.sub(r'(<(?:input|button)\s[^>]*?class=["\']?[^>]*?gform_(?:next_|previous_)?button[^>]*?)\s(?:onclick|onkeypress)=(?:"[^"]*"|\'[^\']*\')', r'\1', s, flags=re.S)
    # 3b. Canonical/og:url altijd naar de echte URL van deze pagina
    real = 'https://positiefwonen.nl/' + (rp[:-len('index.html')] if rp.endswith('index.html') else rp)
    s = re.sub(r'<link\s[^>]*rel=["\']?canonical[^>]*>', '<link rel=canonical href="%s">' % real, s, count=1, flags=re.S)
    s = re.sub(r'(<meta\s[^>]*property=["\']?og:url["\']?\s+content=)(?:"[^"]*"|\S+?)(?=\s*/?>)', r'\g<1>"%s"' % real, s, count=1, flags=re.S)
    # 4. URL's omzetten (canonical, og:url en JSON-LD blijven naar het echte domein wijzen)
    s, store = protect(s, [r'<link\s[^>]*rel=["\']?canonical[^>]*>', r'<meta\s[^>]*property=["\']?og:url[^>]*>', r'<script[^>]*application/ld\+json[^>]*>.*?</script>'])
    s = rewrite_urls(s, rp)
    s = s.replace('__ROOT__', '../' * rp.count('/'))
    s = restore(s, store)
    s = share_meta(s, rp)
    # Link naar toegankelijkheidsverklaring in de footer
    s = re.sub(r'(>Cookie instellingen</a>)', r'\1 | <a href="' + ('../' * rp.count('/')) + 'toegankelijkheid/">Toegankelijkheid</a>', s, count=1)
    s = partner(s)
    s = hoofdletters(s)
    s = menu_home(s, rp, '../' * rp.count('/'))
    s = footer_extra(s, '../' * rp.count('/'))
    s = trustpilot(s)
    # 5. Toegankelijkheid
    s = fix_colors(s)
    s = re.sub(r'(<meta\s[^>]*name=["\']?viewport["\']?[^>]*content=["\'])[^"\']*', r'\1width=device-width, initial-scale=1', s, count=1, flags=re.S)
    s = re.sub(r'(<body\b[^>]*>)', r'\1<a class=pw-skip-link href="#main">Direct naar de inhoud</a>', s, count=1, flags=re.S)
    # Dubbele ID's (HTML-validiteit, 4.1.1)
    _seen = {}
    def _dedup(m):
        k = m.group(2); _seen[k] = _seen.get(k, 0) + 1
        return m.group(0) if _seen[k] == 1 else '%s%s-%d%s' % (m.group(1), k, _seen[k], m.group(3))
    s = re.sub(r'(\sid=["\']?)(home-reviews)(["\'\s>])', _dedup, s)
    # Elke pagina een H1 (1.3.1 / 2.4.6): ontbreekt die, dan een visueel verborgen H1 met de paginatitel
    if rp == 'index.html':
        # De enige H1 van de homepage staat in een verborgen seizoenssectie: die wordt H2, de pagina krijgt een eigen H1
        s = re.sub(r"<h1 (class='av-special-heading-tag[^>]*>Positief Wonen ontzorgt jou bij het verduurzamen van je woning)</h1>", r'<h2 \1</h2>', s, count=1)
    mm = re.search(r'''id=(['"]?)main\1 role=(['"]?)main\2[^>]*>''', s)
    if mm and not re.search(r'<h1[\s>]', s):
        tt = re.search(r'<title>(.*?)</title>', s, re.S)
        if tt:
            kop = 'Positief Wonen: onafhankelijk advies bij het verduurzamen van je woning' if rp == 'index.html' else tt.group(1).split(' - ')[0].strip()
            s = s[:mm.end()] + '<h1 class=screen-reader-text>%s</h1>' % kop + s[mm.end():]
    # Rekentools: voorbehoud (AFM)
    if rp in CALC_PAGES:
        s = re.sub(r'(<form[^>]*class="cff-form[^>]*>)', r'\1<div class=pw-voorbehoud role=note><strong>Let op:</strong> deze berekening is een indicatie op basis van gemiddelde energieprijzen (CBS 2026), standaardaannames voor verbruik en een voorbeeldrente. Je werkelijke besparing, subsidie, rente en maandlast kunnen afwijken. Dit is geen financieel advies; laat je persoonlijk adviseren voordat je een lening afsluit.</div>', s, count=1)
    # Adviseur zoeken: de kaart/zoekfunctie werkt alleen op de WordPress-server
    if rp == 'diensten/advies/adviseur-zoeken/index.html':
        s = s.replace('<div\nid=wpsl-wrap ', '<div class=pw-voorbehoud role=note><strong>Adviseur zoeken</strong><br>Bel <a href="tel:+31732034081">073-203 40 81</a>, mail <a href="mailto:info@positiefwonen.nl">info@positiefwonen.nl</a> of <a href="../afspraak-maken/">maak direct een afspraak</a>. We koppelen je aan een adviseur bij jou in de buurt.</div><div\nhidden id=wpsl-wrap ', 1)
    s = re.sub(r'''id=(['"]?)main\1 role=(['"]?)main\2''', r'id=main role=main tabindex=-1', s, count=1)
    # Kantlijnbanner naar het gratis verduurzaamrapport (Pandwise), opent in nieuw tabblad
    if '/bedankt/' not in '/' + rp and rp not in CALC_PAGES:
        s = s.replace('</body>', '<a class=pw-zijbanner href="https://pandwise.nl/woning-verduurzamen/" target=_blank rel="noopener noreferrer"><span class=pw-zb-icoon aria-hidden=true>&#9998;</span>Gratis verduurzaamrapport <span class=pw-zb-klein>voor jouw woning</span><span class=screen-reader-text> (opent in nieuw venster)</span></a>\n</body>', 1)
    s = s.replace('</head>', '<link rel=stylesheet href="%sassets/pw-a11y.css?v=%s">\n</head>' % (depth_prefix, ASSET_V['css']), 1)
    s = s.replace('</body>', '<script src="%sassets/pw-enhance.js?v=%s" defer></script>\n<script src="%sassets/pw-woning.js?v=%s" defer></script>\n</body>' % (depth_prefix, ASSET_V['js'], depth_prefix, ASSET_V['woning']), 1)
    return s

COLOR_MAP = [
    (re.compile(r'#3[cd]ae2b\b', re.I), '#2b7d1f'),
    (re.compile(r'rgba?\(\s*6[01]\s*,\s*174\s*,\s*43', re.I), lambda m: m.group(0).split('(')[0] + '(43,125,31'),
    (re.compile(r'#f18900\b', re.I), '#a15c00'),
    (re.compile(r'#ed7d31\b', re.I), '#b35210'),
    (re.compile(r'#ff0000\b|#f00\b(?![0-9a-f])', re.I), '#d10000'),
    (re.compile(r'rgba?\(\s*237\s*,\s*125\s*,\s*49\b', re.I), lambda m: m.group(0).split('(')[0] + '(179,82,16'),
    (re.compile(r'rgba?\(\s*241\s*,\s*137\s*,\s*0\b', re.I), lambda m: m.group(0).split('(')[0] + '(161,92,0'),
]
def fix_colors(s):
    # Merkkleuren naar toegankelijke varianten (contrast >= 4,5:1, WCAG 1.4.3)
    for rx, rep in COLOR_MAP: s = rx.sub(rep, s)
    return s

def process_css(s, rp):
    return fix_colors(rewrite_urls(s, rp))

if os.path.isdir(OUT):
    for name in os.listdir(OUT):
        if name in ('.git', 'README.md', 'VERBETERINGEN.md', 'scripts'): continue
        pth = os.path.join(OUT, name)
        shutil.rmtree(pth) if os.path.isdir(pth) else os.remove(pth)

count = {'html': 0, 'css': 0, 'other': 0}
for root, _, files in os.walk(RAW):
    for f in files:
        src = os.path.join(root, f)
        rp = os.path.relpath(src, RAW).replace(os.sep, '/')
        dst = os.path.join(OUT, rp)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        if f.endswith('.html'):
            s = open(src, encoding='utf-8', errors='replace').read()
            open(dst, 'w', encoding='utf-8').write(process_html(s, rp)); count['html'] += 1
        elif f.endswith('.css'):
            s = open(src, encoding='utf-8', errors='replace').read()
            open(dst, 'w', encoding='utf-8').write(process_css(s, rp)); count['css'] += 1
        else:
            shutil.copy2(src, dst); count['other'] += 1

shutil.copytree(ASSETS, os.path.join(OUT, 'assets'), dirs_exist_ok=True)
shutil.copytree(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'static'), OUT, dirs_exist_ok=True)
for _p in ('bespaarcheck', 'voor-adviseurs'):
    _chk = os.path.join(OUT, _p, 'index.html')
    _t = open(_chk, encoding='utf-8').read().replace('__V_WONING__', ASSET_V['woning'])
    open(_chk, 'w', encoding='utf-8').write(_t)
# Oude link naar de toelichting van 2023 levert voortaan de versie van december 2026
shutil.copy2(os.path.join(OUT, 'wp-content/uploads/2026/12/toelichting-energielabel-leenruimte-december-2026.pdf'),
             os.path.join(OUT, 'wp-content/uploads/2023/12/bijlage-pdf-bij-EPA-infosite-PW-site-december-2023-versie-2-1.pdf'))
open(os.path.join(OUT, '.nojekyll'), 'w').close()
print(count)
