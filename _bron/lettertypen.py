#!/usr/bin/env python3
"""Maakt kleine lettertypebestanden voor de website.

Gebruik:  python _bron/lettertypen.py   (nodig: pip install fonttools brotli)

De volledige variabele lettertypen staan in _bron/lettertypen/. Dit script
houdt alleen de tekens over die een Nederlandse site nodig heeft en zet ze
in assets/fonts/. Zo laden de letters veel sneller.
"""
import io
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

MAP = Path(__file__).resolve().parent.parent
BRON = MAP / "_bron" / "lettertypen"
DOEL = MAP / "assets" / "fonts"

TEKENS = (
    "".join(chr(c) for c in range(0x20, 0x7F))
    + " àáâäçèéêëíîïñóôöúûüÀÁÂÄÇÈÉÊËÍÏÓÔÖÚÜ"
    + "‘’‚“”„–—…•·€©®™×°′″"
)


def schrijf(font, naam):
    opties = subset.Options()
    opties.flavor = "woff2"
    opties.layout_features = ["kern", "liga", "calt", "tnum", "lnum", "case"]
    opties.name_IDs = ["*"]
    opties.notdef_outline = True
    s = subset.Subsetter(opties)
    s.populate(text=TEKENS)
    s.subset(font)
    font.flavor = "woff2"
    b = io.BytesIO()
    font.save(b)
    (DOEL / naam).write_bytes(b.getvalue())
    print(naam, len(b.getvalue()), "bytes")


# Archivo: gewicht en breedte blijven variabel (de footer gebruikt allebei)
schrijf(instancer.instantiateVariableFont(TTFont(BRON / "archivo-var.woff2"), {"wght": (300, 900), "wdth": (75, 125)}),
        "archivo.woff2")
# Lora cursief wordt alleen op gewicht 400 gebruikt
schrijf(instancer.instantiateVariableFont(TTFont(BRON / "lora-var-italic.woff2"), {"wght": 400}), "lora-cursief.woff2")
