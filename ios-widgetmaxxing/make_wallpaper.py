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

img = np.zeros((H, W, 3), float)
img[:] = (36, 34, 38)                       # base gris oscuro
layers = [
    (0.10, 0.12, 0.95, (214, 205, 190), 0.95),   # crema arriba-izquierda
    (0.90, 0.30, 0.60, (150, 140, 135), 0.55),   # gris cálido
    (0.55, 0.52, 0.85, (176, 78, 52), 0.95),     # rojo/terracota centro
    (0.10, 0.78, 0.80, (60, 78, 104), 0.90),     # azul abajo-izquierda
    (0.95, 0.95, 0.70, (88, 96, 118), 0.70),     # azul grisáceo abajo-derecha
]
for cx, cy, r, c, s in layers:
    a, col = blob(cx, cy, r, c, s)
    img = img * (1 - a) + col * a

# grano
noise = rng.normal(0, 14, (H, W, 1))
img = np.clip(img + noise, 0, 255).astype(np.uint8)
out = Image.fromarray(img).filter(ImageFilter.GaussianBlur(0.4))
out.save("ios-widgetmaxxing/fondo_iphone16pro.png")
print("ok", out.size)
