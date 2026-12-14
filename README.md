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
- Lettertypen Archivo en Lora (SIL Open Font License), zelf gehost en verkleind tot de tekens
  die de site nodig heeft. Opnieuw maken: `python _bron/lettertypen.py`.
- De stijl staat compact in elke pagina, pagina's laden alvast als u over een link beweegt
  (speculation rules), en foto's zijn AVIF met WebP als terugval.
- Het contactformulier opent het e-mailprogramma van de bezoeker (GitHub Pages heeft geen server).
  Beter voor het aantal aanvragen: maak een gratis formulier aan bij een dienst als Formspree,
  zet het adres (bijvoorbeeld `https://formspree.io/f/abcdwxyz`) in `FORMULIER_ACTIE` in `bouw.py`
  en draai `python bouw.py`. Het formulier verstuurt dan direct en toont een bedankmelding.
- Links naar het formulier kunnen een dienst vooraf aanvinken: `contact/?dienst=huisstijl`
  (logo, huisstijl, website, social-media, drukwerk, video-advies).
