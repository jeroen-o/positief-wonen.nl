# Verbeteringen t.o.v. positiefwonen.nl

Statische kopie van positiefwonen.nl (WordPress/Enfold), gecontroleerd met axe-core (WCAG 2.0/2.1/2.2 A + AA) op alle 55 pagina's.

## Toegankelijkheid (WCAG 2.2 AA)

| # | Fout (axe-regel) | Vóór | Na | Oplossing |
|---|---|---|---|---|
| 1 | Onvoldoende kleurcontrast (`color-contrast`, 1.4.3) | 1.247 elementen, 55 pagina's | 0 | Merkkleuren donkerder gemaakt: groen #3cae2b → #2b7d1f (5,18:1), oranje #f18900 → #a15c00 (5,19:1), #ed7d31 → #b35210, rood #ff0000 → #d10000. Witte tekst op gele prijstabelkop → donkere tekst |
| 2 | Links zonder toegankelijke naam (`link-name`, 2.4.4/4.1.2) | 331 el., 54 pag. | 0 | Social-icoonlinks (o.a. LinkedIn) krijgen een naam; lege `#`-links uit de tabvolgorde; slider-links en scroll-pijl krijgen een label |
| 3 | Menu-items zonder naam (`aria-command-name`, 4.1.2) | 324 el., 54 pag. | 0 | Zie 2 |
| 4 | Focusbare elementen verborgen voor schermlezers (`aria-hidden-focus`, 4.1.2) | 318 el., 53 pag. | 0 | `aria-hidden` verwijderd van focusbare iconen, naam toegevoegd |
| 5 | Links alleen herkenbaar aan kleur (`link-in-text-block`, 1.4.1) | 58 el., 18 pag. | 0 | Links in lopende tekst, formulierlabels, cookiemeldingen en footer onderstreept |
| 6 | Formuliervelden zonder label (`label`, 1.3.1/4.1.2) | 40 el., 2 pag. | 0 | Rekentool-velden krijgen een label uit de bijbehorende omschrijving |
| 7 | Keuzelijst zonder naam (`aria-input-field-name`) | 1 el. | 0 | Label toegevoegd |

Aanvullend (niet altijd door axe gemeten):

- **Skiplink** "Direct naar de inhoud" als eerste element op elke pagina (2.4.1)
- **Zichtbare focusrand** (3 px, contrastrijk) op alle links, knoppen en velden (2.4.7 / 2.4.11)
- **Formuliervalidatie**: foutoverzicht bovenaan met `role="alert"` dat focus krijgt, foutmelding per veld gekoppeld via `aria-describedby`, `aria-invalid`, controle op e-mail, postcode en telefoon (3.3.1 / 3.3.3)
- **Formulieren met stappen**: stapaanduiding ("Stap 2 van 3") wordt voorgelezen, focus gaat naar de nieuwe stap, `aria-current="step"`
- **Bevestiging na versturen** met `role="status"` en focus
- **Klikdoelen** minimaal 44 px in formulieren, 24 px in menu's (2.5.8)
- **Minder beweging**: animaties uit bij `prefers-reduced-motion` (2.3.3)
- **Nieuw venster**: links met `target="_blank"` melden dit aan schermlezers en krijgen `rel="noopener noreferrer"`
- **Mobiel menu**: `role="button"`, `aria-expanded`, sluiten met Escape
- **Afbeeldingen/iframes** zonder `alt`/`title` aangevuld
- Inzoomen niet geblokkeerd (`viewport` zonder `maximum-scale`)
- Toegankelijke 404-pagina

## Formulieren

- Alle formulieren (Gravity Forms + Calculated Fields Form, 30+ pagina's) worden per e-mail verstuurd naar **info@positiefwonen.nl** via FormSubmit.
- Mail bevat leesbare veldnamen (bijv. "Postcode", "Soort woning"), formuliernaam, pagina-URL en reply-to naar het ingevulde e-mailadres.
- Formulieren met meerdere stappen (energielabel bestellen, afspraak maken, aanvraag plaatsen) werken volledig in de browser.
- Sollicitatieformulier: bijlagen (cv) gaan als bijlage mee.
- Voorinvullen via URL werkt (bijv. `?soortwoning=Hoekwoning`).
- Spamfilter via honeypot-veld.

## Techniek & prestaties

- Afbeeldingen laden direct met native `loading="lazy"` i.p.v. een JavaScript-lazyloader (afbeeldingen ook zichtbaar zonder JS).
- Overbodige WordPress-verwijzingen verwijderd (RSS-feeds, oEmbed, wp-json, xmlrpc, pingback).
- Canonical- en og:url-tags wijzen naar het echte domein positiefwonen.nl (geen duplicate content in Google).
- Test-, concept- en prullenbakpagina's niet overgenomen (financieelzekertest, financieelzekertest2, home-250702, gemeente-breda__trashed, onboarding-energiebespaarklant-test, energielabel-bestellen-220714) en geen loginpagina.

## Bekende beperkingen (statische hosting)

- **Adviseur zoeken** (`/diensten/advies/adviseur-zoeken/`) en de Google Maps-kaarten hebben de WordPress-server en een Maps-sleutel nodig die alleen voor positiefwonen.nl geldt.
- De prijsberekening in het energielabelformulier laadt een script van positiefwonen.nl; als die site uit de lucht gaat, toont het formulier geen totaalprijs.
- Postcode/BAG-opzoeking (automatisch adres invullen) werkt niet; velden zijn handmatig in te vullen.
- Circa 25 afbeeldingen worden nog van positiefwonen.nl geladen (download werd door de bot-beveiliging van de server geblokkeerd).
- Cookiebot toont de banner alleen op domeinen die in Cookiebot Manager zijn toegevoegd.
- Google Analytics/Tag Manager meet ook bezoeken op deze kopie.

## Opnieuw bouwen

Zie `scripts/`: `fetch.py` (ophalen), `repair.py` (herstel), `transform.py` (omzetten + verbeteringen), `check.js` (axe- en linkcontrole).
