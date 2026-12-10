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

# naam: (bronbestand, verhouding b/h of None, breedtes)
BEELDEN = {
    "project-legacyjewelry": ("project-legacyjewelry-1280.webp", 1, [560, 820, 1080]),
    "project-litewatch": ("project-litewatch-784.webp", 1, [480, 784]),
    "project-litebox": ("project-litebox-1024.webp", 1, [480, 960]),
    "ischa-portret": ("ischa-portret-854.webp", None, [480, 854]),
    "dienst-logo": ("dienst-logo.webp", 4 / 5, [400, 640]),
    "dienst-huisstijl": ("dienst-huisstijl.webp", 4 / 5, [400, 640]),
    "dienst-website": ("dienst-website.webp", 4 / 5, [234]),
    "dienst-social": ("dienst-social.webp", 4 / 5, [400, 488]),
    "dienst-drukwerk": ("dienst-drukwerk.webp", 4 / 5, [400, 640]),
    "dienst-meer": ("dienst-meer.webp", 4 / 5, [400, 640]),
    "relatie-ludovicus": ("relatie-ludovicus.webp", 1, [400]),
    "relatie-yfc": ("relatie-yfc-400.webp", 1, [400]),
    "relatie-boztoprak": ("relatie-boztoprak-400.webp", 1, [400]),
    "relatie-bisdom": ("relatie-bisdom-400.webp", 1, [400]),
}


def snij(im, verhouding):
    if not verhouding:
        return im
    b, h = im.size
    if b / h > verhouding:
        nb = round(h * verhouding)
        x = (b - nb) // 2
        return im.crop((x, 0, x + nb, h))
    nh = round(b / verhouding)
    y = (h - nh) // 2
    return im.crop((0, y, b, y + nh))


def main():
    lijst = {}
    for naam, (bestand, verhouding, breedtes) in BEELDEN.items():
        im = snij(Image.open(BRON / bestand).convert("RGB"), verhouding)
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
