# Maakt static/materialen/index.html en de zip. Gebruik: python3 -I maak-pagina.py <static/materialen>
import json, sys, os, html, zipfile, urllib.parse as up
HIER = os.path.dirname(os.path.abspath(__file__))
UIT = sys.argv[1]
D = json.load(open(os.path.join(HIER, 'campagnes.json'), encoding='utf-8'))
SITE = D['site']
FORMATEN = [('linkedin', 'LinkedIn en Facebook', '1200 × 627'), ('instagram', 'Instagram-bericht', '1080 × 1080'),
            ('story', 'Story en WhatsApp-status', '1080 × 1920'), ('mailbanner', 'Mailbanner', '1200 × 400')]
MEDIUM = {'linkedin': 'social', 'facebook': 'social', 'instagram': 'social', 'whatsapp': 'messaging', 'mail': 'email'}
e = lambda t: html.escape(t, quote=True)

def url(c, kanaal):
    if c.get('link'): return c['link']
    return SITE + c['pad'] + '?' + up.urlencode({'utm_source': kanaal, 'utm_medium': MEDIUM[kanaal], 'utm_campaign': c['id']})

def blok(c, kanaal, titel, tekst, knoppen, extra=''):
    i = '%s-%s' % (c['id'], kanaal)
    return ('<div class="tekstblok"><h4 id="k-%s">%s</h4>%s<div class="tekst" id="t-%s" tabindex="0" role="region" aria-label="Tekst voor %s, %s">%s</div><div class="acties">'
            '<button type="button" class="kopieer klein" data-doel="t-%s" aria-describedby="k-%s">Kopieer tekst</button>%s</div></div>') % (
            i, titel, extra, i, titel, e(c['naam']), e(tekst), i, i, knoppen)

def sectie(c):
    out = ['<section class="kaart campagne" id="%s" aria-labelledby="h-%s"><h2 id="h-%s">%s</h2>' % (c['id'], c['id'], c['id'], e(c['naam']))]
    out.append('<p class="kern"><strong>%s</strong> %s</p>' % (e(c['kop']), e(c['sub'])))
    out.append('<h3>Beelden</h3><ul class="beelden">')
    for f, naam, maat in FORMATEN:
        bestand = 'beelden/%s-%s.jpg' % (c['id'], f)
        out.append('<li class="b-%s"><img src="%s" alt="%s. %s" loading="lazy" decoding="async"><p><strong>%s</strong> <span>%s px</span></p>'
                   '<p class="acties"><a class="knop klein" href="%s" download>Download<span class="screen-reader-text"> %s, %s</span></a>'
                   '<button type="button" class="deel-beeld klein" data-beeld="%s" data-tekst="%s" hidden>Deel<span class="screen-reader-text"> %s, %s</span></button></p></li>' % (
                   f, bestand, e(c['kop']), e(c['cta']), naam, maat, bestand, naam, e(c['naam']), bestand, e(c['whatsapp'].replace('{url}', url(c, 'whatsapp'))), naam, e(c['naam'])))
    out.append('</ul><h3>Teksten</h3><div class="teksten">')
    li = url(c, 'linkedin')
    out.append(blok(c, 'linkedin', 'LinkedIn', c['linkedin'].replace('{url}', li),
        '<a class="knop klein" href="https://www.linkedin.com/sharing/share-offsite/?url=%s" target="_blank" rel="noopener noreferrer">Deel op LinkedIn</a>' % up.quote(li, safe='')))
    wa = c['whatsapp'].replace('{url}', url(c, 'whatsapp'))
    out.append(blok(c, 'whatsapp', 'WhatsApp', wa,
        '<a class="knop klein" href="https://wa.me/?text=%s" target="_blank" rel="noopener noreferrer">Verstuur via WhatsApp</a>' % up.quote(wa, safe='')))
    out.append(blok(c, 'instagram', 'Instagram', c['instagram'], '',
        '<p class="hint">Plaats het Instagram-beeld of de story met deze tekst. Zet de link in je bio: <span class="link">%s</span></p>' % e(url(c, 'instagram'))))
    fb = url(c, 'facebook')
    out.append(blok(c, 'facebook', 'Facebook', c['linkedin'].replace('{url}', fb),
        '<a class="knop klein" href="https://www.facebook.com/sharer/sharer.php?u=%s" target="_blank" rel="noopener noreferrer">Deel op Facebook</a>' % up.quote(fb, safe='')))
    mail = c['mail'].replace('{url}', url(c, 'mail'))
    out.append(blok(c, 'mail', 'E-mail', mail,
        '<a class="knop klein" href="mailto:?subject=%s&amp;body=%s">Open in je mailprogramma</a>' % (up.quote(c['mailonderwerp']), up.quote(mail)),
        '<p class="hint">Onderwerp: <strong>%s</strong></p>' % e(c['mailonderwerp'])))
    out.append('</div></section>')
    return ''.join(out)

HANDT = ('<a href="%s"><img src="%sbeelden/mailhandtekening.png" width="600" height="120" alt="Positief Wonen: wat levert verduurzamen jouw woning op? Doe de gratis Bespaarcheck" style="display:block;border:0"></a>'
         % (SITE + 'bespaarcheck/?utm_source=mailhandtekening&utm_medium=email&utm_campaign=bespaarcheck', SITE + 'materialen/'))

tpl = open(os.path.join(HIER, 'pagina.html'), encoding='utf-8').read()
nav = ''.join('<li><a href="#%s">%s</a></li>' % (c['id'], e(c['naam'])) for c in D['campagnes'])
pagina = (tpl.replace('{{NAV}}', nav).replace('{{CAMPAGNES}}', ''.join(sectie(c) for c in D['campagnes']))
             .replace('{{HANDTEKENING}}', e(HANDT)))
open(os.path.join(UIT, 'index.html'), 'w', encoding='utf-8').write(pagina)

with zipfile.ZipFile(os.path.join(UIT, 'positief-wonen-materialen.zip'), 'w', zipfile.ZIP_DEFLATED) as z:
    for f in sorted(os.listdir(os.path.join(UIT, 'beelden'))):
        z.write(os.path.join(UIT, 'beelden', f), 'beelden/' + f)
    for c in D['campagnes']:
        t = ['%s\n%s\n' % (c['naam'], '=' * len(c['naam']))]
        for k, n in [('linkedin', 'LinkedIn'), ('whatsapp', 'WhatsApp'), ('instagram', 'Instagram'), ('linkedin', 'Facebook'), ('mail', 'E-mail')]:
            kan = n.lower().replace('e-mail', 'mail')
            tekst = c[k].replace('{url}', url(c, kan))
            if kan == 'instagram': tekst += '\n\n(Link voor in je bio: %s)' % url(c, 'instagram')
            if kan == 'mail': tekst = 'Onderwerp: %s\n\n%s' % (c['mailonderwerp'], tekst)
            t.append('\n--- %s ---\n%s\n' % (n, tekst))
        z.writestr('teksten/%s.txt' % c['id'], ''.join(t))
print('ok')
