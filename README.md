# IkBenMedia

Website van IkBenMedia, het ontwerpbureau van Ischa Biesbrouck in Haarlem.
Live: https://ischabiesbrouck.github.io/ikbenmedia/

## Teksten aanpassen

1. Pas de tekst aan in `_bron/paginas/` (één bestand per pagina). Bovenaan elk bestand staan
   de titel en omschrijving voor Google, en eventueel de veelgestelde vragen.
2. Header en footer staan in `_bron/opmaak.html`, de vormgeving in `_bron/stijl.css` en de
   interactie in `_bron/main.js` (`assets/js/main.js` wordt gemaakt, niet daar aanpassen).
3. Draai daarna:

```bash
python bouw.py
```

Het script maakt de HTML-pagina's, `sitemap.xml` en `robots.txt` opnieuw.
Commit en push daarna naar `main`; GitHub Pages zet de site vanzelf online.

## Foto's toevoegen of vervangen

1. Zet het origineel in `_bron/beelden/` en voeg het toe aan de lijst in `_bron/beelden.py`.
2. Draai `python _bron/beelden.py`. Dat maakt lichte AVIF- en WebP-versies in de juiste maten.
3. Gebruik de foto in een pagina met `<beeld naam="..." alt="Wat er op de foto staat" sizes="...">`.
   `bouw.py` maakt daar een `<picture>` van.

De beelden van de diensten, de banden (`beeld-*`) en de vier tekeningen bij "Met wie ik werk"
(`relatie-*`) zijn eigen ontwerp, in de huisstijl en met eigen werk. De bron is
`_bron/beelden/ontwerp/beelden.html`: elk vlak daarin wordt als PNG vastgelegd en daarna als WebP in
`_bron/beelden/` gezet. Het websitebeeld gebruikt schermafbeeldingen van deze site
(`ontwerp/site-*.png`, niet in git); maak die opnieuw als de site er anders uitziet.

Alleen de foto van de Grote Markt (`sfeer-markt`) komt van Unsplash, met de gratis Unsplash-licentie
(ook commercieel gebruik, naamsvermelding niet verplicht). De bronpagina staat in
`_bron/beelden/bronnen.json`. Het werk en het portret zijn eigen beeld.

## Agenda en afspraken

Bezoekers plannen een gesprek op `/afspraak/`. Welke tijden vrij zijn, staat in `_bron/agenda.json`:

- `tijden`: per weekdag de blokken waarin u beschikbaar bent, bijvoorbeeld `"09:30-12:00"`. Een lege lijst is een vrije dag.
- `duur_minuten`: hoe lang een gesprek duurt (ook de afstand tussen de tijden).
- `dagen_vooruit` en `uren_vooraf`: hoe ver vooruit men kan plannen, en hoeveel uur van tevoren op zijn vroegst.
- `vrije_dagen`: losse dagen dat u er niet bent, als `"2026-12-24"`.
- `bezet`: momenten die al zijn vergeven, als `"2026-12-16 14:00"`. In elke aanvraag staat precies deze regel.

Een aanvraag komt via FormSubmit in uw mail. Bevestig de afspraak per mail, zet het moment bij `bezet`,
draai `python bouw.py` en publiceer. Tot dan kan iemand anders hetzelfde moment nog aanvragen.

## Videogesprek

`/gesprek/#code` is een versleuteld videogesprek voor twee personen, rechtstreeks tussen de browsers
(WebRTC). Bij elke afspraak maakt de site een nieuwe, willekeurige code; de link staat in de aanvraag en
in de bevestiging aan de bezoeker. U kunt ook zelf op `/gesprek/` een nieuw gesprek starten en de link delen.
Om elkaar te vinden gebruiken de browsers de gratis openbare server van PeerJS (`assets/js/peerjs.min.js`,
versie 1.5.5, MIT-licentie). Er wordt niets opgenomen.

## Eigen domein koppelen

1. Zet in `bouw.py` de regel `BASIS_URL` op het nieuwe adres, bijvoorbeeld `https://www.ikbenmedia.nl/`.
2. Draai `python bouw.py`.
3. Vul het domein in onder GitHub → Settings → Pages → Custom domain en zet de DNS bij uw domeinprovider.
4. Meld het domein aan bij Google Search Console en dien `sitemap.xml` in.

`robots.txt` werkt pas echt als de site op de hoofdmap van een eigen domein staat.

## Lokaal bekijken

```bash
python -m http.server 8800
```

## Techniek

- Gewone HTML, CSS en JavaScript. Geen frameworks, geen cookies, geen trackers.
- Lettertype Archivo (SIL Open Font License), zelf gehost en verkleind tot de tekens
  die de site nodig heeft. Opnieuw maken: `python _bron/lettertypen.py`. (Lora wordt niet meer gebruikt.)
- Knoppen en keuzes zijn rond (op verzoek), foto's en kaarten hebben ronde hoeken.
- Bewust geen typische AI-sitekenmerken: geen cursieve accentwoorden in koppen,
  geen labeltjes boven koppen, geen vervaging, geen animaties bij scrollen, geen beeld dat de muis
  volgt, geen genummerde lijstjes als decoratie en geen standaardgrijzen van Apple of Tailwind.
- De stijl staat compact in elke pagina, pagina's laden alvast als u over een link beweegt
  (speculation rules), en foto's zijn AVIF met WebP als terugval.
- Het contactformulier verstuurt via FormSubmit (formsubmit.co), zonder account. Aanvragen komen
  binnen op het e-mailadres in `FORMULIER_ACTIE` in `bouw.py`. De allereerste keer stuurt FormSubmit
  een mail met een activeerlink; pas na die klik komen aanvragen door. Het formulier verstuurt
  altijd in de browser, er opent nooit een e-mailprogramma. Lukt versturen niet, dan blijft alles
  ingevuld staan met een melding om het opnieuw te proberen. Zonder JavaScript post de browser
  direct naar FormSubmit, dat dan zelf een controle en bedankpagina toont.
  Menscheck: de bezoeker kiest het stukje dat het logo heel maakt. Dat werkt met alleen HTML en CSS:
  de echte verstuurknop (met het FormSubmit-adres) verschijnt pas bij het juiste stukje, het
  formulier zelf post naar de eigen site (robots komen dus nergens), en Enter verstuurt niets.
  JavaScript voegt toe: andere volgorde per bezoek, alleen echte klikken tellen, tijdcheck en
  vangveld. FormSubmit controleert zelf nog het vangveld (`_honey`) en een lijst spamwoorden.
  Volledig waterdicht kan het niet zonder eigen server: wie het adres uit de code haalt, kan
  rechtstreeks naar FormSubmit posten.
  Tip: na activeren geeft FormSubmit een geheime code. Zet die in plaats van het e-mailadres in
  `FORMULIER_ACTIE` (`https://formsubmit.co/ajax/<code>`), dan staat uw adres niet in de code.
- Links naar het formulier kunnen een dienst vooraf aanvinken: `contact/?dienst=huisstijl`
  (logo, huisstijl, website, social-media, drukwerk, video-advies).
