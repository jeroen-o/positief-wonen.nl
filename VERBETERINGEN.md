# Verbeteringen t.o.v. positiefwonen.nl

Statische kopie van positiefwonen.nl (WordPress/Enfold), gecontroleerd met axe-core (WCAG 2.0/2.1/2.2 A + AA) op alle 59 pagina's. Laatste controle: 15 december 2026.

## Toegankelijkheid (WCAG 2.2 AA / EN 301 549)

| # | Fout (axe-regel) | Vóór | Na | Oplossing |
|---|---|---|---|---|
| 1 | Onvoldoende kleurcontrast (`color-contrast`, 1.4.3) | 1.247 elementen, 55 pagina's | 0 | Merkkleuren donkerder: groen #3cae2b → #2b7d1f (5,18:1), oranje #f18900 → #a15c00 (5,19:1), #ed7d31 → #b35210, rood #ff0000 → #d10000. Witte tekst op gele prijstabelkop → donkere tekst. Hero-opsomming krijgt een donkere achtergrond |
| 2 | Links zonder toegankelijke naam (`link-name`, 2.4.4/4.1.2) | 331 el., 54 pag. | 0 | Social-iconen krijgen een naam; lege `#`-links uit de tabvolgorde; slider-links, scroll-pijl en belknop krijgen een label |
| 3 | Menu-items zonder naam (`aria-command-name`, 4.1.2) | 324 el., 54 pag. | 0 | Zie 2 |
| 4 | Focusbare elementen verborgen voor schermlezers (`aria-hidden-focus`, 4.1.2) | 318 el., 53 pag. | 0 | `aria-hidden` weg bij focusbare iconen, naam toegevoegd |
| 5 | Links alleen herkenbaar aan kleur (`link-in-text-block`, 1.4.1) | 58 el., 18 pag. | 0 | Links in lopende tekst, formulierlabels, cookiemeldingen en footer onderstreept |
| 6 | Formuliervelden zonder label (`label`, 1.3.1/4.1.2) | 40 el., 2 pag. | 0 | Rekentool-velden krijgen een label uit de bijbehorende omschrijving |
| 7 | Keuzelijst zonder naam (`aria-input-field-name`) | 1 el. | 0 | Label toegevoegd |

Aanvullend getest en opgelost:

- **Toetsenbord** (2.1.1, 2.4.3, 2.4.7): skiplink als eerste tabstop op elke pagina, geen toetsenbordval, zichtbare focusrand van 3 px. De prijsbadge in de hero en de Trustpilot-widget kregen ook een focusrand.
- **Reflow bij 320 px / 400 % zoom** (1.4.10): geen horizontaal scrollen; de tabel in de toegankelijkheidsverklaring stapelt op smalle schermen.
- **Tekstafstand** (1.4.12): niets valt weg bij extra regel-, letter- en woordafstand.
- **Beweging** (2.2.2): de eindeloos pulserende prijsbadges staan stil; met `prefers-reduced-motion` gaan alle animaties uit (2.3.3).
- **Namen in plaats van bestandsnamen** (1.1.1, 2.4.4): logo ("Positief Wonen, naar de homepage"), Woonnu-partnerlogo en belknop ("Bel ons: 085 200 63 53").
- **Formuliervalidatie** (3.3.1, 3.3.3): foutoverzicht met `role="alert"` dat focus krijgt, en per veld een foutmelding via `aria-describedby` en `aria-invalid`. E-mail, postcode en telefoon worden gecontroleerd.
- **Formulieren met stappen**: "Stap 2 van 3" wordt voorgelezen en de focus gaat naar de nieuwe stap. Na het versturen volgt een bevestiging met `role="status"`.
- **Mobiel** (iPhone 13 en Pixel 7):
  - menu met `aria-expanded` en sluiten met Escape;
  - invoervelden van 16 px, zodat iOS niet inzoomt;
  - vinkjes van 24 px en knoppen van 48 px;
  - de privacylink in formulieren opent in een nieuw tabblad in plaats van in een overlay die tikken blokkeerde.
- **Nieuw venster**: links met `target="_blank"` melden dit aan schermlezers. Deze tekst komt niet in de formuliermail.
- **Vaste (sticky) navigatie**: de header blijft bovenin staan; bij scrollen verdwijnt de bovenbalk en krijgt de header een witte achtergrond. De oude kloon van de header (die alleen bij omhoog scrollen verscheen) is weg; die gaf dubbele menu's en dubbele ID's voor schermlezers. Focus en ankerlinks vallen niet onder de header (`scroll-padding-top`, WCAG 2.4.11).
- **Altijd een witte header**: de doorzichtige header boven de homepagefoto gaf groene menutekst op een groene foto (contrast 1,6:1). De header is nu altijd wit en de foto staat eronder.
- **Elke pagina een H1** (1.3.1, 2.4.6): de enige H1 van de homepage stond in een verborgen seizoenssectie; contact, nieuwsbrief, vakpaper, de rekentools en de doorverwijspagina's hadden er geen.
- **Dubbele ID's** op de homepage opgelost; de skiplink werkt nu ook op de rekentoolpagina's.
- **Toegankelijkheidsverklaring** op `/toegankelijkheid/` (model Digitoegankelijk, status "voldoet gedeeltelijk"), gelinkt in de footer van elke pagina.

## Formulieren

- Alle formulieren gaan per e-mail naar **info@positiefwonen.nl** via FormSubmit. Het gaat om Gravity Forms en Calculated Fields Form op 29 pagina's met formulieren. Alle 29 zijn getest.
- De mail bevat:
  - leesbare veldnamen;
  - de formuliernaam;
  - de pagina-URL;
  - reply-to naar het ingevulde e-mailadres.
- **Energielabel bestellen**:
  - de basisprijs hangt af van het woonoppervlak;
  - op de WordPress-site vulde de BAG-koppeling dat veld onzichtbaar in; statisch gebeurde dat niet, dus rekende het formulier alleen de toeslagen (bijv. € 175 in plaats van € 510);
  - het veld "Woonoppervlak in m²" is nu zichtbaar en invulbaar, met een uitleg waar je het vindt.
  - Getest volgens de tarieftabel:

    | Woning | Oppervlak | Dienst | Opties | Totaal |
    |---|---|---|---|---|
    | Tussenwoning | 120 m² | basis | geen | € 360 |
    | Appartement | 40 m² | basis | geen | € 295 |
    | Vrijstaand | 450 m² | basis | geen | € 560 |
    | Hoekwoning | 90 m² | maatwerk | spoed + sleutel | € 709 |
    | 2-onder-1-kap | 210 m² | duurzaamheidsadvies | sleutel | € 560 |

- **Woninggegevens uit de BAG**: na postcode + huisnummer toont het formulier een kaart "Jouw woning" met luchtfoto (omtrek van het pand in oranje), bouwjaar, woonoppervlak, gebruiksdoel, aantal adressen in het pand, buurt en kadastraal perceel, plus een isolatietip op basis van het bouwjaar. Straat, woonplaats, bouwjaar en woonoppervlak worden automatisch ingevuld (energielabel: prijs klopt dan direct). Bron: PDOK (Kadaster), openbaar en zonder sleutel. In stappenformulieren staat de kaart ook bij "Kloppen bovenstaande gegevens?". Niet op het zakelijke partnerformulier.
- **Voorinvullen**: naam, e-mail, telefoon, adres en soort woning worden tijdens het bezoek onthouden (sessionStorage, weg zodra het tabblad sluit) en vullen andere formulieren vooraf in. Een melding boven het formulier zegt dat, met een knop "Gegevens wissen". Berichten, bijlagen en vinkjes worden nooit bewaard.
- Velden hebben `autocomplete` (WCAG 1.3.5), zodat de browser ook zelf kan aanvullen.
- Sollicitatieformulier: het cv gaat als bijlage mee.
- Voorinvullen via de URL werkt, bijv. `?soortwoning=Hoekwoning`.
- Spamfilter via een honeypot-veld.

## Bespaarcheck (eigen check, vervangt Betty Blocks)

- Nieuwe pagina `/bespaarcheck/` (het oude adres `/verduurzamingscheck/` stuurt door). De knop "Doe de Bespaarcheck" op de homepage wijst daarheen en opent niet meer in een nieuw tabblad. Er staat geen link naar bettywebblocks.com meer op de site.
- 4 stappen: woning (postcode + huisnummer → BAG-kaart met luchtfoto, bouwjaar en woonoppervlak automatisch), wat heb je al (isolatie, glas, warmtepomp, zonnepanelen, verbruik), persoonlijk stappenplan, en ontvang je plan.
- Het stappenplan per maatregel: kosten, ISDE-subsidie 2026 (dubbel bij 2 of meer isolatiemaatregelen), besparing per jaar en terugverdientijd. Volgorde: eerst isoleren, dan installaties. Ook: subsidiecheck (ISDE, Warmtefonds, gemeente, 0% btw zonnepanelen) en extra leenruimte per energielabel 2026.
- Uitgangspunten: CBS-prijzen € 1,35/m³ en € 0,26/kWh; verbruik geschat uit woningtype, oppervlak en bouwjaar als het niet is ingevuld; isolatie bespaart maximaal 55% van het gas; zonnepanelen gerekend na het einde van de salderingsregeling (1-1-2027).
- Stap 4 "Download mijn plan": de klant downloadt direct een pdf van het stappenplan (A4, huisstijl, gemaakt in de browser zonder externe dienst) en de aanvraag gaat tegelijk naar info@positiefwonen.nl (FormSubmit). Lukt versturen niet, dan heeft de klant de pdf toch en ziet hij hoe hij contact opneemt. Knop "Download opnieuw".
- Gegevens vullen de andere formulieren voor, en andersom.
- Getest: axe 0 overtredingen in alle 4 stappen, desktop en mobiel; foutmeldingen bij het veld, focus naar de eerste fout.

## Toelichting energielabel (pdf) bijgewerkt naar december 2026

- Nieuwe versie: `wp-content/uploads/2026/12/toelichting-energielabel-leenruimte-december-2026.pdf`. Het oude adres (december 2023) levert voortaan dezelfde nieuwe versie, zodat oude links ook kloppen. De links op Energielabel en Financieren wijzen naar de nieuwe pdf.
- Leennormen 2023/2024 → 2026: A+++ € 25.000 en A++++ € 30.000 (was € 20.000 / € 40.000), A++++ met energieprestatiegarantie € 40.000 (was € 50.000); verduurzamen bij A+++/A++++ € 0. Bron: Volkshuisvesting Nederland.
- Verwijderd: "De bekende EBB € 9.000 komt hiermee te vervallen" (verouderd) en de rij "geen energielabel € 10.000" (staat niet meer in de regeling).
- Prijzen gelijk aan de site: advies € 125 (was € 99), begeleiding € 299 (was "geen extra kosten"), maatwerk label € 199 bovenop het label.
- Claims afgezwakt: "garantie op nieuw energielabel" en "verkoopopbrengst gegarandeerd hoger" eruit; rentekorting "bij sommige geldverstrekkers".
- Taalfouten verbeterd (betekend → betekent, houd → houdt, verduurzaamt → verduurzaamd) en voorbehoud "geen financieel advies" toegevoegd.
- PDF-metadata: titel, taal (nl-NL), auteur. Let op: het is geen getagde pdf (PDF/UA); de inhoud staat ook op de site.

## Footer, reviews en adviseurs

- Opsommingen en icoonlijsten beginnen met een hoofdletter ("Eén aanspreekpunt", "Besparing al snel …", "Stijging wooncomfort …"); "word er" → "wordt er", "C02" → "CO2".
- Klachtenpagina: kop "Klachten & wensen" en "Heb je een klacht en/of een wens?".
- Footer onderste regel: "Klachten & wensen" (was "Klachten" in de kolom Contact). Ook in het hoofdmenu heet het nu "Klachten & wensen".
- Footer kolom Informatie: Bespaarcheck, Verbetercheck, Gratis verduurzaamrapport (Pandwise, nieuw tabblad) en Voor adviseurs.
- Verbetercheck-pagina: derde knop "Gratis verduurzaamrapport" onder "Jouw CO2 voetafdruk".
- Kantlijnbanner op mobiel: geen verticale tab meer over de tekst, maar een knop linksonder (belknop rechtsonder).
- Nieuwe pagina `/voor-adviseurs/`: "Wil je een verduurzaamtool op je eigen website, voor in je CRM? Laat het ons weten." Met voordelen, werkwijze en een formulier naar info@positiefwonen.nl.
- Trustpilot: de widget werkt alleen op positiefwonen.nl en is vervangen door een vaste badge (Trustpilot-ster, 5 sterren, score 4,5) met een link naar trustpilot.com/review/positiefwonen.nl. De score staat in `TP_SCORE` in `transform.py`.
- Onder de klantreviews op de homepage: link "Bekijk ook onze Google reviews".
- Menu: "Home" als eerste item (desktop en mobiel); op de homepage gemarkeerd als huidige pagina.
- Footer "Partner van": Woonnu-logo in een witte kaart met afgeronde hoeken, schaduw en de link "Over onze samenwerking →"; kop in kleine hoofdletters met lijn.

## Inhoud en claims (ACM/AFM)

- "Met een energielabel B **of lager** kun je korting krijgen op je hypotheekrente" (2×) was onjuist → "met een goed energielabel (bijvoorbeeld A of B) geven sommige geldverstrekkers korting".
- "Zo verlagen we je maandlasten. **Gegarandeerd!**" (op 55 pagina's) is een niet waar te maken garantie → "Zo werken we samen aan lagere maandlasten."
- Rekentools (Financieel Zeker, onboarding) krijgen een duidelijk voorbehoud: indicatieve berekening, geen financieel advies.
- Het rekenvoorbeeld met rentekorting op de pagina Financieren krijgt een voorbehoud.
- **Adviseur zoeken**: de zoekfunctie (kaart) werkt niet zonder WordPress-server en is vervangen door een blok met bellen, mailen of direct een afspraak maken.
- Dode links vervangen: voorbeeld-pdf energielabel.nl (404) → energielabel.nl/woningen; energiebespaarlening.nl (404) → warmtefonds.nl.

## Delen (WhatsApp, LinkedIn, Facebook, mobiel)

- Elke pagina heeft Open Graph- en Twitter-tags met titel, omschrijving en afbeelding, allemaal met absolute URL's.
- Deelafbeelding `deelafbeelding.jpg`: 1200 × 630 px, 96 kB (WhatsApp eist minder dan 300 kB), met foto, logo en kop.
- Eigen omschrijving voor de belangrijkste pagina's; de overige pagina's krijgen de eerste alinea van de inhoud.
- Bedankpagina's staan op `noindex`.

## Berekeningen en cijfers

Energieprijzen komen uit [CBS 85592NED](https://www.cbs.nl/nl-nl/cijfers/detail/85592NED). Het gaat om het gemiddelde van december 2025 t/m november 2026, inclusief btw.

| Wat | Was | Nu |
|---|---|---|
| Stroomprijs in rekentools | oud tarief | **€ 0,26 per kWh** (CBS-gemiddelde € 0,2603) |
| Gasprijs in rekentools | oud tarief | **€ 1,35 per m³** (CBS-gemiddelde € 1,3454) |
| Besparing warmtepomp (financieelzeker, onboarding) | het extra stroomverbruik van de warmtepomp werd niet afgetrokken, dus de besparing was te hoog | Besparing min het extra stroomverbruik: 9,77 kWh per m³ gas × 90 % rendement / SCOP 4. Voorbeeld tussenwoning: € 878,85 → **€ 542,51** per jaar |
| Maandlast verduurzaming | formule rekende de besparing als restschuld (PMT-fout) | Annuïteit zonder restwaarde. Voorbeeld: € 9.795 tegen 4,2 % over 360 maanden = **€ 48** per maand |
| ISDE-bedragen | gecontroleerd | kloppen voor 2026 |

Teksten bijgewerkt:

- Leennormen 2024 → 2026 (tot € 20.000 extra bij label E/F/G; label A++++ € 40.000 in plaats van € 50.000).
- Verlopen ISDE-budgetteksten 2022/2024/2025 vervangen.
- Kop "Fijne Feestdagen 2024" vervangen.
- "B of lager" → "B of hoger".
- Typefout "Energiebepaarlening" gecorrigeerd.

Prijzen gelijkgetrokken. Mobiel toonde andere bedragen dan desktop en het formulier:

- Energielabel "vanaf € 249" (mobiel) → **€ 295**. Dat bedrag staat op desktop, in de tarieftabel en in het formulier.
- Advies "€ 99" (mobiel en formulierlabel) → **€ 125**. Dat is wat desktop toont en wat het formulier rekent.

## Techniek en prestaties

- Afbeeldingen gecontroleerd op compressie: de grootste zijn al geoptimaliseerd (verder comprimeren levert < 10 % op met zichtbaar kwaliteitsverlies); `scripts/compress.py` staat klaar voor nieuwe afbeeldingen.
- CSS en JS krijgen een versie in de URL, zodat browsers (o.a. Safari op iOS) na een update geen oude versie gebruiken.
- Alle afbeeldingen en scripts staan lokaal; er wordt niets meer van positiefwonen.nl geladen.
- Afbeeldingen laden met native `loading="lazy"` in plaats van een JavaScript-lazyloader, dus ook zonder JS.
- Overbodige WordPress-verwijzingen zijn weg (RSS, oEmbed, wp-json, xmlrpc, pingback).
- Canonical wijst naar positiefwonen.nl (geen duplicate content). og:url wijst naar deze kopie, zodat deelvoorbeelden werken.
- Zwevende belknop rechtsonder op alle schermen (stond op mobiel over de prijsbadge), boven de cookiebalk zolang die zichtbaar is; de 'naar boven'-knop staat erboven.
- Kantlijnbanner "Gratis verduurzaamrapport" links op elke pagina (niet op bedankpagina's en rekentools), opent https://pandwise.nl/woning-verduurzamen/ in een nieuw tabblad.
- Schrijfwijze "co2"/"Co2" → "CO2".
- Menu-items Diensten, Oplossingen en Informatie wijzen naar de juiste plek in plaats van naar de live site.
- Test-, concept- en prullenbakpagina's en de loginpagina zijn niet overgenomen.

## Let op: AFM / ACM / AVG

- **AVG**: formulierdata (naam, adres, e-mail, cv) gaat via FormSubmit, een externe dienst die waarschijnlijk buiten de EU verwerkt. Dat vraagt een verwerkersovereenkomst en een aanpassing van de privacyverklaring. Alternatief: een EU-formulierdienst of een eigen serverscript.
- **AFM**: de rekentool rekent standaard met 4,2 % rente over 360 maanden. Dat lijkt op een hypotheekverhoging. Het Warmtefonds rekent op 27-11-2026 4,32 % tot 4,77 % over 7 tot 20 jaar. Bij een kredietvorm hoort een duidelijke voorbehoudtekst; laat dit toetsen.
- **AFM / misleiding**: de woningwaardestijging (waarde + investering + € 4.500) is niet onderbouwd. Haal dit weg of onderbouw het met een bron.
- **ACM (prijzen)**: het formulier rekent € 125 voor duurzaamheidsadvies; dat bedrag staat nu overal. Als € 99 de bedoelde prijs is, pas dan het formulier aan, niet alleen de tekst.
- **Privacyverklaring aanvullen**: postcode en huisnummer gaan vanuit de browser naar PDOK (Kadaster) om de woninggegevens op te halen; formuliergegevens worden tijdens het bezoek in de browser bewaard (sessionStorage) om formulieren voor te vullen.
- **Cookiemelding**: "Als u doorgaat met deze site, gaat u akkoord" is onder de AVG geen geldige toestemming voor tracking-cookies (Google Analytics). Gebruik Cookiebot met echte keuze, of zet analytics op cookieloos/geanonimiseerd.
- **Verduurzamingscheck (AFM/ACM)**: bedragen zijn gemiddelden (kosten per m², besparing per m², ISDE 2026). Er staat een duidelijk voorbehoud bij, maar laat de uitgangspunten periodiek controleren; vooral ISDE en energieprijzen veranderen per jaar.
- **Trustpilot-score (ACM)**: de badge toont 4,5 op verzoek. Trustpilot toonde eerder 4,8 (311 reviews). Een vaste score moet kloppen met de actuele score; werk `TP_SCORE` bij of zet op positiefwonen.nl de officiële widget terug.
- **Telefoonnummers**: de site gebruikt zowel 073-203 40 81 als 085-200 63 53. Controleer welk nummer juist is.
- **Toegankelijkheid**: de verklaring zegt eerlijk "voldoet gedeeltelijk". Voor "voldoet volledig" is een onafhankelijk WCAG-onderzoek nodig.

## Bekende beperkingen (statische hosting)

- **Adviseur zoeken** en de Google Maps-kaarten hebben de WordPress-server nodig, en een Maps-sleutel die alleen voor positiefwonen.nl geldt.
- **Cookiebot** toont de banner alleen op domeinen die in Cookiebot Manager zijn toegevoegd.
- **Google Analytics** meet ook bezoeken op deze kopie.

## In januari 2027 bijwerken

- Leennormen 2027: de nieuwe bedragen zijn aangekondigd.
- ISDE 2027: HR++-glas en lucht-waterwarmtepomp veranderen per 1-1-2027.
- Energieprijzen: nieuwe CBS-cijfers.
- Rente Warmtefonds.
- Verduurzamingscheck: ISDE-bedragen en prijzen in `static/verduurzamingscheck/index.html`.
- Toelichting-pdf: `make_pdf.py` aanpassen en opnieuw maken.

## Opnieuw bouwen

Zie `scripts/`:

- `fetch.py`: ophalen
- `repair.py`: herstellen
- `transform.py`: omzetten en alle verbeteringen
- `assets-src/`: toegankelijkheids-CSS/JS en formulierafhandeling
- `static/`: 404, toegankelijkheidsverklaring, deelafbeelding, doorverwijzingen
- `check.js`: axe- en linkcontrole
- `make_pdf.py`: maakt de toelichting-pdf (`python3 scripts/make_pdf.py scripts/pdf-logo.png <uitvoer.pdf>`)

```bash
python3 scripts/transform.py raw . scripts/assets-src
```

### Bespaarcheck: huishouden en pdf (december 2026)
- Nieuwe vraag "Hoeveel personen wonen er?" (1 t/m 5 of meer). Gas- en stroomverbruik worden automatisch ingevuld met het gemiddelde (stroom 1.680–4.600 kWh volgens ACM/ANWB; gas op basis van woningtype, oppervlakte en bouwjaar, met een factor per huishoudgrootte). Zelf ingevulde waarden worden niet overschreven.
- De gedownloade pdf bevat nu klikbare links (met UTM-tags voor meting van terugkerende bezoekers): afspraak maken, energielabel bestellen, uitvoering, Bespaarcheck opnieuw, Trustpilot, contact; plus een blok "Wil je dit plan laten uitvoeren?" en "Waarom Positief Wonen?".

### Materialen (december 2026)
- Nieuwe pagina `/materialen/` (in de footer): reclamemateriaal voor LinkedIn, Facebook, WhatsApp, Instagram en e-mail.
- 5 campagnes (Bespaarcheck, Energielabel, Advies en uitvoering, Reviews, Voor adviseurs), elk in 4 formaten: 1200×627, 1080×1080, 1080×1920 (story/status) en mailbanner 1200×400. Plus mailhandtekening met HTML-code en logo's.
- Per kanaal een kant-en-klare tekst met kopieerknop en deelknop (LinkedIn, WhatsApp, Facebook, mailprogramma); op telefoons kan een beeld direct gedeeld worden. Alles ook als zip.
- Links bevatten UTM-codes per kanaal en campagne. Beelden opnieuw maken: `node scripts/materialen/maak-beelden.js . materialen/beelden` en `python3 scripts/materialen/maak-pagina.py <static/materialen>`; teksten staan in `scripts/materialen/campagnes.json`.
- Links wijzen nu naar jeroen-o.github.io; pas `site` in campagnes.json aan zodra de site op positiefwonen.nl staat.
