"""Genera iconos 1024x1024 (fondo crema + glifo morado oscuro) para usar en Atajos de iOS.
iOS aplica su propia máscara de esquinas redondeadas, así que el icono va a sangre (sin transparencia).
Uso: python3 make_icons.py <dir_lucide_icons> <dir_simple_icons>
"""
import sys, io, re, pathlib
import cairosvg
from PIL import Image

LUCIDE, SIMPLE = map(pathlib.Path, sys.argv[1:3])
CREAM, INK = (240, 233, 220), "#260381"
OUT = pathlib.Path(__file__).parent / "iconos"; OUT.mkdir(exist_ok=True)

ICONS = {  # nombre: (origen, archivo)
    "mensajes": ("l", "message-circle"), "mail": ("l", "mail"),
    "calendario": ("l", "calendar"), "notas": ("l", "sticky-note"),
    "recordatorios": ("l", "list-checks"), "mapas": ("l", "map-pin"),
    "youtube": ("s", "youtube"), "fotos": ("l", "image"),
    "whatsapp": ("s", "whatsapp"), "telefono": ("l", "phone"),
    "safari": ("l", "compass"), "spotify": ("s", "spotify"), "gmail": ("s", "gmail"),
}
SIZE, GLYPH = 1024, 540

def glyph(src, name):
    p = (LUCIDE if src == "l" else SIMPLE) / f"{name}.svg"
    svg = p.read_text()
    if src == "l":
        svg = svg.replace("currentColor", INK).replace('stroke-width="2"', 'stroke-width="1.6"')
    else:
        svg = svg.replace("<svg ", f'<svg fill="{INK}" ', 1)
    png = cairosvg.svg2png(bytestring=svg.encode(), output_width=GLYPH, output_height=GLYPH)
    return Image.open(io.BytesIO(png)).convert("RGBA")

for n, (src, f) in ICONS.items():
    base = Image.new("RGB", (SIZE, SIZE), CREAM)
    g = glyph(src, f)
    base.paste(g, ((SIZE-GLYPH)//2, (SIZE-GLYPH)//2), g)
    base.save(OUT / f"{n}.png")
print(len(ICONS), "iconos en", OUT)
