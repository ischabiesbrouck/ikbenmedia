#!/usr/bin/env python3
"""Bouwt de IkBenMedia-website uit de map _bron/ naar gewone HTML-bestanden.

Gebruik:  python bouw.py

- Teksten staan in _bron/paginas/*.html. Bovenaan elk bestand staat een blok
  <!--meta ... --> met titel, omschrijving en (optioneel) veelgestelde vragen.
- De opmaak rond elke pagina (header, footer) staat in _bron/opmaak.html.
- De stijl staat in _bron/stijl.css. Die wordt compact gemaakt en in elke
  pagina gezet, zodat de browser niet op een los bestand hoeft te wachten.
- Foto's: zet een origineel in _bron/beelden/, voeg het toe in
  _bron/beelden.py en draai dat script. In een pagina schrijft u dan
  <beeld naam="..." alt="..." sizes="..."> en dit script maakt er een
  <picture> met AVIF en WebP van.
- Mappen die met _ beginnen, zet GitHub Pages niet online.
- Koppelt u later een eigen domein, verander dan alleen BASIS_URL hieronder
  en draai het script opnieuw.
"""
import hashlib
import html
import json
import re
from datetime import date, datetime
from pathlib import Path
from urllib.parse import urlparse

BASIS_URL = "https://ischabiesbrouck.github.io/ikbenmedia/"

# Adres waar het contactformulier naartoe gaat. FormSubmit werkt zonder account: het stuurt
# aanvragen door naar dit e-mailadres. De eerste keer komt er een mail met een activeerlink.
# Het formulier verstuurt altijd in de browser; er opent nooit een e-mailprogramma.
FORMULIER_ACTIE = "https://formsubmit.co/ajax/ischa.biesbrouck@gmail.com"
# Dit adres staat alleen op de verstuurknop die verschijnt na het juiste puzzelstukje.
# Met JavaScript leest de site het daar uit en verstuurt via /ajax/; zonder JavaScript post de
# browser er rechtstreeks heen en toont FormSubmit zelf nog een controle en een bedankpagina.
FORMULIER_ACTIE_ZONDER_JS = FORMULIER_ACTIE.replace("/ajax/", "/")
# FormSubmit gooit berichten met deze woorden weg (controle op hun server).
FORMULIER_BLACKLIST = "casino, viagra, cialis, backlinks, bitcoin, crypto investment, forex, loan offer, seo services, porn"

MAP = Path(__file__).resolve().parent
SRC = MAP / "_bron"
BEELDEN = json.loads((MAP / "assets" / "img" / "beelden.json").read_text(encoding="utf-8"))

BEDRIJF = {
    "naam": "IkBenMedia",
    "eigenaar": "Ischa Biesbrouck",
    "slogan": "Projecten met een verhaal, ontwerp met een ziel.",
    "email": "ischa.biesbrouck@gmail.com",
    "telefoon": "+31628351290",
    # Straat en postcode bewust leeg: op de site staat een voorbeeldadres, en dat
    # hoort niet als echt adres in de gegevens voor Google. Vul in als het adres openbaar mag.
    "straat": "",
    "postcode": "",
    "plaats": "Haarlem",
}

NAVIGATIE = [
    ("Werk", "#werk", "werk"),
    ("Diensten", "diensten/", "diensten"),
    ("Over mij", "over-mij/", "over-mij"),
    ("Contact", "contact/", "contact"),
]

DIENSTEN = [
    ("Logo-ontwerp", "diensten/logo-ontwerp/"),
    ("Huisstijl", "diensten/huisstijl/"),
    ("Website laten maken", "diensten/website-laten-maken/"),
    ("Social media", "diensten/social-media/"),
    ("Drukwerk", "diensten/drukwerk/"),
    ("Videografie en advies", "diensten/videografie-en-advies/"),
]


def versie(pad):
    return hashlib.sha1((MAP / pad).read_bytes()).hexdigest()[:8]


def compacte_css(css):
    css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
    css = re.sub(r"\s+", " ", css)
    css = re.sub(r"\s*([{};,>])\s*", r"\1", css)
    css = re.sub(r":\s+", ":", css)
    css = css.replace(";}", "}")
    return css.strip()


def compacte_js(js):
    """Voorzichtig verkleinen: inspringing, lege regels en commentaarregels eruit.
    Regeleinden blijven staan, zodat de code precies hetzelfde blijft werken."""
    regels = []
    for regel in js.splitlines():
        regel = regel.strip()
        if not regel or regel.startswith("//"):
            continue
        regels.append(regel)
    return "\n".join(regels) + "\n"


def beeld_html(attrs, r):
    """Maakt van <beeld naam=... alt=... sizes=...> een <picture> met AVIF en WebP."""
    naam = attrs["naam"]
    info = BEELDEN[naam]
    breedtes = info["breedtes"]
    groot = breedtes[-1]
    hoog = round(groot / info["verhouding"])
    sizes = attrs.get("sizes", "100vw")

    def srcset(ext):
        return ", ".join(f"{r}assets/img/{naam}-{w}.{ext} {w}w" for w in breedtes)

    laden = ' fetchpriority="high"' if attrs.get("laden") == "direct" else ' loading="lazy"'
    klasse = f' class="{attrs["klasse"]}"' if attrs.get("klasse") else ""
    return (f'<picture><source type="image/avif" srcset="{srcset("avif")}" sizes="{sizes}">'
            f'<img{klasse} src="{r}assets/img/{naam}-{groot}.webp" srcset="{srcset("webp")}" '
            f'sizes="{sizes}" width="{groot}" height="{hoog}" alt="{attrs.get("alt", "")}"'
            f'{laden} decoding="async"></picture>')


BEELD_TAG = re.compile(r"<beeld\s+([^>]*?)\s*/?>")


def lees_attrs(tekst):
    return dict(re.findall(r'([\w-]+)="([^"]*)"', tekst))


def lees_pagina(bestand):
    tekst = bestand.read_text(encoding="utf-8")
    m = re.match(r"\s*<!--meta\s*(\{.*?\})\s*-->\s*", tekst, re.S)
    if not m:
        raise SystemExit(f"{bestand.name}: meta-blok ontbreekt")
    meta = json.loads(m.group(1))
    meta["inhoud"] = tekst[m.end():]
    return meta


def faq_html(vragen):
    items = []
    for vraag, antwoord in vragen:
        items.append(
            '<details class="faq-item">'
            f'<summary><span>{html.escape(vraag)}</span><span class="faq-icoon" aria-hidden="true"></span></summary>'
            f'<div class="faq-antwoord"><p>{antwoord}</p></div>'
            "</details>"
        )
    return '<div class="faq">' + "".join(items) + "</div>"


def kruimelpad_html(kruimels, r):
    if not kruimels:
        return ""
    delen = [f'<li><a href="{r or "./"}">Home</a></li>']
    for naam, pad in kruimels:
        if pad:
            delen.append(f'<li><a href="{r}{pad}">{html.escape(naam)}</a></li>')
        else:
            delen.append(f'<li><span aria-current="page">{html.escape(naam)}</span></li>')
    return ('<nav class="kruimelpad wrap" aria-label="Kruimelpad"><ol>'
            + "".join(delen) + "</ol></nav>")


def structured_data(meta, url):
    b = BASIS_URL
    org = {
        "@type": "ProfessionalService",
        "@id": b + "#organisatie",
        "name": BEDRIJF["naam"],
        "alternateName": "IkBenMedia Intelligent Ontwerp",
        "description": "Grafisch ontwerpbureau in Haarlem voor logo-ontwerp, huisstijl, websites, social media, drukwerk en videografie.",
        "slogan": BEDRIJF["slogan"],
        "url": b,
        "logo": {"@type": "ImageObject", "url": b + "assets/img/logo-512.png", "width": 512, "height": 512},
        "image": b + "assets/img/og-ikbenmedia.jpg",
        "email": BEDRIJF["email"],
        "telephone": BEDRIJF["telefoon"],
        "address": {k: v for k, v in {
            "@type": "PostalAddress",
            "streetAddress": BEDRIJF["straat"],
            "postalCode": BEDRIJF["postcode"],
            "addressLocality": BEDRIJF["plaats"],
            "addressRegion": "Noord-Holland",
            "addressCountry": "NL",
        }.items() if v},
        "areaServed": [
            {"@type": "City", "name": "Haarlem"},
            {"@type": "AdministrativeArea", "name": "Noord-Holland"},
            {"@type": "Country", "name": "Nederland"},
        ],
        "founder": {"@id": b + "#ischa"},
        "employee": {"@id": b + "#ischa"},
        "knowsAbout": ["Grafisch ontwerp", "Logo-ontwerp", "Huisstijl", "Webdesign",
                       "Social media", "Drukwerk", "Videografie"],
        "knowsLanguage": ["nl", "en"],
        "contactPoint": {
            "@type": "ContactPoint",
            "contactType": "customer service",
            "telephone": BEDRIJF["telefoon"],
            "email": BEDRIJF["email"],
            "availableLanguage": ["Dutch", "English"],
            "areaServed": "NL",
        },
        "hasOfferCatalog": {
            "@type": "OfferCatalog",
            "name": "Diensten van IkBenMedia",
            "itemListElement": [
                {"@type": "Offer", "itemOffered": {"@type": "Service", "name": naam, "url": b + pad}}
                for naam, pad in DIENSTEN
            ],
        },
    }
    persoon = {
        "@type": "Person",
        "@id": b + "#ischa",
        "name": BEDRIJF["eigenaar"],
        "givenName": "Ischa",
        "familyName": "Biesbrouck",
        "jobTitle": "Grafisch ontwerper",
        "worksFor": {"@id": b + "#organisatie"},
        "image": b + "assets/img/ischa-portret-854.webp",
        "url": b + "over-mij/",
        "homeLocation": {"@type": "City", "name": "Haarlem"},
        "knowsAbout": ["Grafisch ontwerp", "Typografie", "Logo-ontwerp", "Webdesign"],
    }
    website = {
        "@type": "WebSite",
        "@id": b + "#website",
        "url": b,
        "name": BEDRIJF["naam"],
        "inLanguage": "nl-NL",
        "publisher": {"@id": b + "#organisatie"},
    }
    pagina = {
        "@type": meta.get("paginatype", "WebPage"),
        "@id": url + "#webpagina",
        "url": url,
        "name": meta["titel"],
        "description": meta["omschrijving"],
        "isPartOf": {"@id": b + "#website"},
        "about": {"@id": b + "#organisatie"},
        "inLanguage": "nl-NL",
        "primaryImageOfPage": {"@type": "ImageObject", "url": b + "assets/img/og-ikbenmedia.jpg"},
        "dateModified": meta["_gewijzigd"],
    }
    graaf = [org, persoon, website, pagina]

    if meta.get("projecten"):
        graaf.append({
            "@type": "ItemList",
            "@id": url + "#werk",
            "name": "Recent werk van IkBenMedia",
            "itemListElement": [
                {"@type": "ListItem", "position": i, "item": {
                    "@type": "CreativeWork",
                    "name": p["naam"],
                    "description": p["omschrijving"],
                    "genre": p["soort"],
                    "image": b + f"assets/img/{p['beeld']}-{BEELDEN[p['beeld']]['breedtes'][-1]}.webp",
                    "creator": {"@id": b + "#ischa"},
                    "publisher": {"@id": b + "#organisatie"},
                }}
                for i, p in enumerate(meta["projecten"], start=1)
            ],
        })

    if meta.get("kruimels"):
        lijst = [{"@type": "ListItem", "position": 1, "name": "Home", "item": b}]
        for i, (naam, pad) in enumerate(meta["kruimels"], start=2):
            item = {"@type": "ListItem", "position": i, "name": naam}
            item["item"] = b + pad if pad else url
            lijst.append(item)
        graaf.append({"@type": "BreadcrumbList", "@id": url + "#kruimelpad", "itemListElement": lijst})
        pagina["breadcrumb"] = {"@id": url + "#kruimelpad"}

    if meta.get("dienst"):
        graaf.append({
            "@type": "Service",
            "@id": url + "#dienst",
            "name": meta["dienst"],
            "serviceType": meta["dienst"],
            "description": meta["omschrijving"],
            "provider": {"@id": b + "#organisatie"},
            "areaServed": {"@type": "City", "name": "Haarlem"},
            "url": url,
        })
        pagina["mainEntity"] = {"@id": url + "#dienst"}

    if meta.get("faq"):
        graaf.append({
            "@type": "FAQPage",
            "@id": url + "#faq",
            "mainEntity": [
                {"@type": "Question", "name": v,
                 "acceptedAnswer": {"@type": "Answer", "text": re.sub(r"<[^>]+>", "", a)}}
                for v, a in meta["faq"]
            ],
        })

    return json.dumps({"@context": "https://schema.org", "@graph": graaf},
                      ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")


# {{offerte:huisstijl}} in een dienstpagina wordt een blok met prijsuitleg en een knop
# naar het formulier, waarop die dienst al is aangevinkt.
OFFERTE_TAG = re.compile(r"\{\{offerte:([a-z-]+)\}\}")


def offerte_blok(sleutel):
    return (
        '<div class="kader zij-cta">'
        '<h2>Wat kost het?</h2>'
        '<p>Dat hangt af van de opdracht. Na een kort gesprek, dat niets kost, krijgt u een offerte. '
        'U kent de prijs dus voordat ik begin.</p>'
        f'<a class="knop knop-vol knop-breed" href="{{{{r}}}}contact/?dienst={sleutel}">Vraag een offerte aan</a>'
        '<p class="klein">Liever even bellen? <a href="tel:+31628351290">06 28 35 12 90</a></p>'
        '</div>'
    )


ACTIEBALK = (
    '<div class="actiebalk" data-actiebalk>'
    '<a class="knop knop-lijn" href="tel:+31628351290">Bellen</a>'
    '<a class="knop knop-vol" href="{{r}}afspraak/">Plan een kennismaking</a>'
    '</div>'
)


def bouw():
    opmaak = (SRC / "opmaak.html").read_text(encoding="utf-8")
    css_bron = compacte_css((SRC / "stijl.css").read_text(encoding="utf-8"))
    # main.js staat op elke pagina; afspraak.js en gesprek.js alleen op hun eigen pagina
    js_versies = {}
    for naam in ("main", "afspraak", "gesprek"):
        (MAP / "assets" / "js" / f"{naam}.js").write_text(
            compacte_js((SRC / f"{naam}.js").read_text(encoding="utf-8")), encoding="utf-8", newline="\n")
        js_versies[naam] = versie(f"assets/js/{naam}.js")
    js_versies["peerjs"] = versie("assets/js/peerjs.min.js")
    js_v = js_versies["main"]
    # Beschikbare tijden voor de afsprakenpagina (zie _bron/agenda.json)
    agenda = json.loads((SRC / "agenda.json").read_text(encoding="utf-8"))
    agenda = {k: v for k, v in agenda.items() if not k.startswith("_")}
    agenda_json = json.dumps(agenda, ensure_ascii=False).replace("</", "<\\/")
    pad_basis = urlparse(BASIS_URL).path
    # De opmaak en stijl gelden voor elke pagina: telt mee voor 'laatst gewijzigd'
    gedeeld = max((SRC / "opmaak.html").stat().st_mtime, (SRC / "stijl.css").stat().st_mtime)
    sitemap = []

    for bestand in sorted((SRC / "paginas").glob("*.html")):
        meta = lees_pagina(bestand)
        pad = meta["pad"]                         # bijv. "" of "diensten/huisstijl/"
        is_404 = bestand.stem == "404"
        r = BASIS_URL if is_404 else "../" * pad.count("/")
        url = BASIS_URL + pad
        meta["_gewijzigd"] = datetime.fromtimestamp(max(bestand.stat().st_mtime, gedeeld)).date().isoformat()

        inhoud = meta["inhoud"]
        if meta.get("faq"):
            inhoud = inhoud.replace("{{faq}}", faq_html(meta["faq"]))
        inhoud = OFFERTE_TAG.sub(lambda m: offerte_blok(m.group(1)), inhoud)
        inhoud = inhoud.replace("{{formulier_actie_zonder_js}}", html.escape(FORMULIER_ACTIE_ZONDER_JS))
        inhoud = inhoud.replace("{{formulier_blacklist}}", html.escape(FORMULIER_BLACKLIST))
        inhoud = inhoud.replace("{{formulier_actie}}", html.escape(FORMULIER_ACTIE))
        inhoud = inhoud.replace("{{agenda}}", agenda_json)
        for naam, v in js_versies.items():
            inhoud = inhoud.replace("{{js_" + naam + "_v}}", v)
        inhoud = inhoud.replace("{{formulier_uitleg}}",
            "Vul in wat u weet. U krijgt meestal binnen twee werkdagen antwoord.")
        beelden_op_pagina = [lees_attrs(m.group(1))["naam"] for m in BEELD_TAG.finditer(inhoud)]
        inhoud = BEELD_TAG.sub(lambda m: beeld_html(lees_attrs(m.group(1)), r), inhoud)

        nav = []
        for naam, link, sleutel in NAVIGATIE:
            huidig = ' aria-current="page"' if meta.get("sectie") == sleutel else ""
            nav.append(f'<li><a href="{r}{link}"{huidig}>{naam}</a></li>')

        diensten_links = "".join(f'<li><a href="{r}{p}">{n}</a></li>' for n, p in DIENSTEN)

        vervang = {
            "titel": html.escape(meta["titel"]),
            "omschrijving": html.escape(meta["omschrijving"]),
            "canonical": url,
            "robots": "noindex" if is_404 or meta.get("noindex") else "index, follow, max-image-preview:large",
            "og_type": "website",
            "og_beeld": BASIS_URL + "assets/img/og-ikbenmedia.jpg",
            "jsonld": structured_data(meta, url),
            "nav": "".join(nav),
            "diensten_links": diensten_links,
            "kruimelpad": kruimelpad_html(meta.get("kruimels"), r),
            "body_klasse": meta.get("klasse", ""),
            "css": css_bron.replace("{{r}}", r),
            "pad_basis": pad_basis,
            "js_v": js_v,
            "jaar": str(date.today().year),
            # Vaste actiebalk op mobiel; niet op de contactpagina, de afsprakenpagina en het videogesprek
            "actiebalk": "" if meta.get("sectie") == "contact" or meta.get("geen_actiebalk") else ACTIEBALK,
        }
        pagina = opmaak
        for sleutel, waarde in vervang.items():
            pagina = pagina.replace("{{" + sleutel + "}}", waarde)
        pagina = pagina.replace("{{inhoud}}", inhoud.replace("{{r}}", r))
        pagina = pagina.replace("{{r}}", r)

        doel = MAP / ("404.html" if is_404 else pad + "index.html")
        doel.parent.mkdir(parents=True, exist_ok=True)
        doel.write_text(pagina, encoding="utf-8", newline="\n")
        print("gebouwd:", doel.relative_to(MAP))

        if not is_404 and not meta.get("noindex"):
            sitemap.append((url, meta["_gewijzigd"], meta.get("prioriteit", "0.7"), beelden_op_pagina))

    regels = ['<?xml version="1.0" encoding="UTF-8"?>',
              '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" '
              'xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">']
    for url, gewijzigd, prio, beelden in sorted(sitemap, key=lambda s: -float(s[2])):
        regels.append(f"  <url><loc>{url}</loc><lastmod>{gewijzigd}</lastmod><priority>{prio}</priority>")
        for naam in dict.fromkeys(beelden):
            w = BEELDEN[naam]["breedtes"][-1]
            regels.append(f"    <image:image><image:loc>{BASIS_URL}assets/img/{naam}-{w}.webp</image:loc></image:image>")
        regels.append("  </url>")
    regels.append("</urlset>")
    (MAP / "sitemap.xml").write_text("\n".join(regels) + "\n", encoding="utf-8", newline="\n")
    (MAP / "robots.txt").write_text(
        f"User-agent: *\nAllow: /\n\nSitemap: {BASIS_URL}sitemap.xml\n", encoding="utf-8", newline="\n")
    print("gebouwd: sitemap.xml, robots.txt")


if __name__ == "__main__":
    bouw()
