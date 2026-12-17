"""Genera un fondo de pantalla estilo 'widgetmaxxing' para iPhone 16 Pro (1206x2622)."""
import numpy as np
from PIL import Image, ImageFilter

W, H = 1206, 2622
rng = np.random.default_rng(7)

def blob(cx, cy, r, color, strength=1.0):
    y, x = np.mgrid[0:H, 0:W]
    d = np.sqrt((x - cx * W) ** 2 + (y - cy * H) ** 2) / (r * W)
    a = np.clip(1 - d, 0, 1) ** 1.6 * strength
    return a[..., None], np.array(color, float)

import sys
THEMES = {
    "crema": ((36, 34, 38), [
        (0.10, 0.12, 0.95, (214, 205, 190), 0.95),
        (0.90, 0.30, 0.60, (150, 140, 135), 0.55),
        (0.55, 0.52, 0.85, (176, 78, 52), 0.95),
        (0.10, 0.78, 0.80, (60, 78, 104), 0.90),
        (0.95, 0.95, 0.70, (88, 96, 118), 0.70)]),
    # morado (moto) + amarillo (BMW Serie 1)
    "morado": ((24, 12, 44), [
        (0.15, 0.10, 0.95, (122, 58, 214), 0.95),    # violeta arriba
        (0.95, 0.35, 0.60, (84, 40, 160), 0.70),
        (0.60, 0.58, 0.75, (255, 205, 40), 0.80),    # amarillo BMW centro
        (0.10, 0.85, 0.85, (140, 60, 220), 0.90),    # violeta abajo
        (0.95, 0.98, 0.60, (255, 190, 30), 0.55)]),  # destello amarillo
    "morado_suave": ((20, 10, 38), [
        (0.50, 0.05, 1.00, (150, 80, 235), 0.95),
        (0.50, 0.95, 0.95, (255, 200, 35), 0.85),
        (0.00, 0.60, 0.60, (96, 44, 180), 0.70)]),
    # colores medidos en las fotos: morado Z800 #260381/#5d1bc3, amarillo Schroth del BMW #e7d93f/#f7ea60
    "z800_bmw": ((10, 5, 24), [
        (0.50, 0.04, 1.00, (93, 27, 195), 0.95),     # morado brillante arriba
        (0.05, 0.45, 0.70, (38, 3, 129), 0.85),      # morado profundo lateral
        (0.98, 0.50, 0.60, (38, 3, 129), 0.70),
        (0.50, 0.98, 0.95, (240, 226, 60), 0.92),    # amarillo BMW abajo
        (0.95, 1.00, 0.55, (247, 234, 96), 0.55)]),
    "z800_bmw_centro": ((10, 5, 24), [
        (0.20, 0.05, 0.95, (93, 27, 195), 0.95),
        (0.80, 0.95, 0.90, (60, 12, 160), 0.85),
        (0.55, 0.55, 0.70, (240, 226, 60), 0.85),    # amarillo en el centro
        (0.05, 0.90, 0.60, (38, 3, 129), 0.80)]),
}
theme = sys.argv[1] if len(sys.argv) > 1 else "crema"
base, layers = THEMES[theme]
img = np.zeros((H, W, 3), float)
img[:] = base
for cx, cy, r, c, s in layers:
    a, col = blob(cx, cy, r, c, s)
    img = img * (1 - a) + col * a

# grano
noise = rng.normal(0, 14, (H, W, 1))
img = np.clip(img + noise, 0, 255).astype(np.uint8)
out = Image.fromarray(img).filter(ImageFilter.GaussianBlur(0.4))
out.save(f"ios-widgetmaxxing/fondo_{theme}.png")
print("ok", out.size)
