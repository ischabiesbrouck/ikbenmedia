#!/usr/bin/env python3
"""Maakt van de bronfoto's lichte AVIF- en WebP-versies in de juiste maten.

Gebruik:  python _bron/beelden.py

De originelen staan in _bron/beelden/. Het script schrijft naar assets/img/
en maakt assets/img/beelden.json, die bouw.py gebruikt voor <picture>.
"""
import json
from pathlib import Path

from PIL import Image

MAP = Path(__file__).resolve().parent.parent
BRON = MAP / "_bron" / "beelden"
DOEL = MAP / "assets" / "img"

# naam: (bronbestand, verhouding b/h of None, breedtes[, (focus x, focus y)])
# De foto's dienst-*, relatie-yfc, relatie-bisdom en sfeer-* komen van Unsplash
# (gratis licentie, ook voor commercieel gebruik). De bronpagina's staan in
# _bron/beelden/bronnen.json.
BEELDEN = {
    "project-legacyjewelry": ("project-legacyjewelry-1280.webp", 1, [560, 820, 1080]),
    "project-litewatch": ("project-litewatch-784.webp", 1, [480, 784]),
    "project-litebox": ("project-litebox-1024.webp", 1, [480, 960]),
    "ischa-portret": ("ischa-portret-854.webp", None, [480, 854]),
    "dienst-logo": ("dienst-logo.webp", 4 / 5, [480, 800], (.42, .5)),
    "dienst-huisstijl": ("dienst-huisstijl.webp", 4 / 5, [480, 800], (.5, .5)),
    "dienst-website": ("dienst-website.webp", 4 / 5, [480, 800]),
    "dienst-social": ("dienst-social.webp", 4 / 5, [480, 800], (.5, .45)),
    "dienst-drukwerk": ("dienst-drukwerk.webp", 4 / 5, [480, 800], (.38, .5)),
    "dienst-meer": ("dienst-meer.webp", 4 / 5, [480, 800], (.5, .5)),
    "relatie-ludovicus": ("relatie-ludovicus.webp", 1, [400]),
    "relatie-yfc": ("relatie-yfc.webp", 1, [480, 800], (.45, .5)),
    "relatie-boztoprak": ("relatie-boztoprak-400.webp", 1, [400]),
    "relatie-bisdom": ("relatie-bisdom.webp", 1, [480, 800], (.5, .5)),
    "sfeer-spaarne": ("sfeer-spaarne.webp", 4 / 5, [480, 800], (.5, .55)),
    "sfeer-markt": ("sfeer-markt.webp", 21 / 9, [800, 1400, 2000], (.5, .5)),
    "sfeer-schetsen": ("sfeer-schetsen.webp", 21 / 9, [800, 1400, 2000], (.5, .6)),
    "sfeer-letters": ("sfeer-letters.webp", 21 / 9, [800, 1400, 2000], (.5, .5)),
    "sfeer-gesprek": ("sfeer-gesprek.webp", 4 / 5, [480, 800], (.5, .55)),
    "sfeer-loep": ("sfeer-loep.webp", 21 / 9, [800, 1400, 2000], (.5, .55)),
}


def snij(im, verhouding, focus=(.5, .5)):
    if not verhouding:
        return im
    b, h = im.size
    fx, fy = focus
    if b / h > verhouding:
        nb = round(h * verhouding)
        x = min(max(round(b * fx - nb / 2), 0), b - nb)
        return im.crop((x, 0, x + nb, h))
    nh = round(b / verhouding)
    y = min(max(round(h * fy - nh / 2), 0), h - nh)
    return im.crop((0, y, b, y + nh))


def main():
    lijst = {}
    for naam, (bestand, verhouding, breedtes, *focus) in BEELDEN.items():
        im = snij(Image.open(BRON / bestand).convert("RGB"), verhouding, *focus)
        gemaakt = []
        for w in breedtes:
            w = min(w, im.width)
            h = round(im.height * w / im.width)
            klein = im.resize((w, h), Image.LANCZOS)
            klein.save(DOEL / f"{naam}-{w}.webp", quality=74, method=6)
            klein.save(DOEL / f"{naam}-{w}.avif", quality=52, speed=4)
            gemaakt.append(w)
        lijst[naam] = {"breedtes": gemaakt, "verhouding": round(im.width / im.height, 4)}
        print(naam, gemaakt)
    (DOEL / "beelden.json").write_text(json.dumps(lijst, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
