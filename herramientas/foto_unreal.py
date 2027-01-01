"""La foto del suelo que se ve en Unreal, para la web: app/public/datos/foto-suelo.webp y foto-suelo-chica.webp (celulares).

Parte de las texturas que arma Origen/satelite.py en el proyecto de Unreal (solo las lee) y les aplica las
mismas cuentas de color que M_Terreno. Imprime el rectángulo que va en FOTO_CAJA (app/src/fotoSuelo.ts).
"""
import json, sys
from pathlib import Path

import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
ORIGEN = Path(sys.argv[1] if len(sys.argv) > 1 else Path.home() / "Documents/Unreal Projects/SMA3D/Origen")
SALIDA = Path(__file__).parent.parent / "app/public/datos"
info = json.loads((ORIGEN / "satelite_casco.json").read_text())

casco = Image.open(ORIGEN / "satelite_casco.png").convert("RGBA")
pueblo = Image.open(ORIGEN / "satelite_pueblo.png").convert("RGBA")
# del afín de cada textura, sin redondeo
cm = 1 / (100 * info["lejos"]["u"][0] * casco.width)
pm = 1 / (100 * info["pueblo"]["u"][0] * pueblo.width)
cx0, cy1 = -info["lejos"]["u"][2] / info["lejos"]["u"][0] / 100, info["lejos"]["v"][2] / info["lejos"]["v"][1] / 100
px0, py1 = -info["pueblo"]["u"][2] / info["pueblo"]["u"][0] / 100, info["pueblo"]["v"][2] / info["pueblo"]["v"][1] / 100

# El rectángulo más grande sin huecos: la foto no llega a cubrir todo el cuadrado
hay = np.array(casco.getchannel("A")) > 250
i0, j0, i1, j1 = 0, 0, casco.width, casco.height
while True:
    bordes = [(~hay[j0, i0:i1]).mean(), (~hay[j1 - 1, i0:i1]).mean(), (~hay[j0:j1, i0]).mean(), (~hay[j0:j1, i1 - 1]).mean()]
    k = int(np.argmax(bordes))
    if bordes[k] < 0.002:
        break
    j0, j1, i0, i1 = j0 + (k == 0), j1 - (k == 1), i0 + (k == 2), i1 - (k == 3)
x0, x1 = cx0 + i0 * cm, cx0 + i1 * cm                  # este
y1, y0 = cy1 - j0 * cm, cy1 - j1 * cm                  # norte


def lineal(a):
    return np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)


def srgb(a):
    return np.where(a <= 0.0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - 0.055)


def tono(img):
    """Los dos pasos de color de M_Terreno: el nodo de la foto, y la desaturación 0,22 por 0,85 del final."""
    out = np.empty((img.height, img.width, 3), np.uint8)
    pesos = np.array([0.3, 0.59, 0.11], np.float32)
    crudo = np.array(img)
    for j in range(0, img.height, 512):
        f = lineal(crudo[j:j + 512].astype(np.float32) / 255)
        L = f @ pesos
        f = (L[..., None] + (f - L[..., None]) * 0.85) * (0.95 / (1 + 1.3 * L))[..., None]
        L = f @ pesos
        f = (f + (L[..., None] - f) * 0.22) * 0.85
        out[j:j + 512] = np.round(srgb(np.clip(f, 0, 1)) * 255).astype(np.uint8)
    return Image.fromarray(out)


ancho, alto = 4096, round(4096 * (y1 - y0) / (x1 - x0) / 4) * 4
base = casco.convert("RGB").resize((ancho, alto), Image.LANCZOS, box=(i0, j0, i1, j1))
m = (x1 - x0) / ancho
# El pueblo encima, con su borde difuminado, desde la textura fina
donde = (round((px0 - x0) / m), round((y1 - py1) / m))
lado = round(pueblo.width * pm / m)
chico = pueblo.resize((lado, lado), Image.LANCZOS)
base.paste(chico, donde, chico.getchannel("A"))
foto = tono(base)
for nombre, w, q in (("foto-suelo.webp", ancho, 74), ("foto-suelo-chica.webp", ancho // 2, 70)):
    foto.resize((w, round(alto * w / ancho)), Image.LANCZOS).save(SALIDA / nombre, quality=q, method=6)
    print(nombre, w, "px", round((SALIDA / nombre).stat().st_size / 1e6, 2), "MB")
print("FOTO_CAJA (x, z, ancho, alto):", [round(float(v), 1) for v in (x0, -y1, x1 - x0, y1 - y0)])
