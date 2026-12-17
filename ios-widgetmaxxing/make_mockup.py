"""Maqueta de la pantalla de inicio: widgets arriba, hueco para el fondo en medio, iconos abajo."""
import sys
from PIL import Image, ImageDraw, ImageFont
S = 2.5                                  # px por punto (402x874 pt -> 1005x2185)
bg = sys.argv[1] if len(sys.argv) > 1 else "fondo_morado_suave.png"
img = Image.open(bg).convert("RGB").resize((int(402*S), int(874*S)))
d = ImageDraw.Draw(img, "RGBA")
try: f = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 22)
except Exception: f = ImageFont.load_default()
cols = [62, 154, 247, 339]; rows = [122, 223, 323, 424, 524, 625]
def rr(x0, y0, x1, y1, r, fill, text=None):
    d.rounded_rectangle([x0*S, y0*S, x1*S, y1*S], r*S, fill=fill)
    if text: d.text(((x0+x1)/2*S, (y0+y1)/2*S), text, fill=(30, 20, 40), font=f, anchor="mm")
# widgets 2x2 en filas 1-2
rr(26, 91, 190, 255, 22, (245, 238, 225, 235), "Claude\nuso")
rr(212, 91, 376, 255, 22, (245, 238, 225, 235), "Hábitos\n(cuadrícula)")
# zona libre filas 3-4
d.text((201*S, 373*S), "fondo a la vista", fill=(255, 255, 255, 170), font=f, anchor="mm")
# 8 iconos en filas 5-6
apps = ["Mensajes", "Mail", "Calendario", "Notas", "Recordat.", "Mapas", "YouTube", "Fotos"]
for i, a in enumerate(apps):
    cx, cy = cols[i % 4], rows[4 + i // 4]
    d.ellipse([(cx-30)*S, (cy-30)*S, (cx+30)*S, (cy+30)*S], fill=(245, 238, 225, 245))
    d.text((cx*S, cy*S), a[:8], fill=(30, 20, 40), font=ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 15) if f else f, anchor="mm")
# buscar + dock
rr(161, 704, 241, 734, 15, (255, 255, 255, 60), "Buscar")
rr(14, 770, 388, 842, 36, (255, 255, 255, 50))
for cx, a in zip(cols, ["WhatsApp", "Teléfono", "Carpeta", "Safari"]):
    d.ellipse([(cx-30)*S, (806-30)*S, (cx+30)*S, (806+30)*S], fill=(245, 238, 225, 245))
    d.text((cx*S, 806*S), a[:8], fill=(30, 20, 40), font=ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 15), anchor="mm")
img.save("maqueta_layout.png"); print("ok")
