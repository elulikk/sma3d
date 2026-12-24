"""Texturas de muros y techos a partir de fotos libres (CC0), para las calidades con relieve. Los originales no van al repo.

    python texturas_fotos.py [carpeta de los originales]

Deja en `app/public/texturas/edificios/fotos/` el color y el relieve de cada material, parejos y con el color medio de `medio` (el de la textura
simple, con el que están elegidos los tintes del catálogo), y las aberturas aparte, con el resto transparente. Las medidas van en edificios.json."""
import json, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from zona import RAIZ
TEX = RAIZ / "app/public/texturas"; OUT = TEX / "edificios/fotos"; OUT.mkdir(exist_ok=True)
ORIGEN = Path(sys.argv[1]) if len(sys.argv) > 1 else RAIZ / "datos/crudo/texturas-gratis"
MEDIO = {n: f["medio"] for n, f in json.loads((TEX / "edificios.json").read_text(encoding="utf-8"))["fotos"].items()}
# material: carpeta, archivo, contraste (1 = el de la foto), color propio de cada pieza (0 a 1), filas de píxeles a bajar para que la junta caiga en el borde
FOTOS = {
    "madera": ("Planks037A", "Planks037A_1K-JPG_{}", .62, .45, 4), "tejuela": ("WoodSiding013", "WoodSiding013_1K-JPG_{}", .9, .5, -2),
    "ladrillo": ("Bricks085", "Bricks085_1K-JPG_{}", .85, 1, 0), "piedra": ("rustic_stone_wall_02", "{}", .9, .7, 0), "bola": ("coral_stone_wall", "{}", .95, .8, 0),
    "chapa": ("corrugated_iron", "{}", .8, 0, 0), "revoque": ("painted_plaster_wall", "{}", .7, 0, 0), "tablas": ("wood_trunk_wall", "{}", .6, .4, 0)}
lineal = lambda v: np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4)
srgb = lambda v: np.where(v <= .0031308, v * 12.92, 1.055 * np.clip(v, 0, None) ** (1 / 2.4) - .055)
leer = lambda f: np.asarray(Image.open(f).convert("RGB")) / 255
hexa = lambda c: np.array([int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)])
a8 = lambda v: (np.clip(v, 0, 1) * 255).round().astype("uint8")

for n, (carpeta, archivo, contraste, propio, baja) in FOTOS.items():
    ambient = archivo != "{}"
    nombre = lambda que: ORIGEN / carpeta / (archivo.format({"color": "Color", "normal": "NormalGL"}[que] if ambient else que) + ".jpg")
    c, m = lineal(np.roll(leer(nombre("color")), baja, 0)), np.roll(leer(nombre("normal")), baja, 0)
    luz = c.mean(-1); tono = c / np.maximum(luz, 1e-4)[..., None]; medio = c.mean((0, 1)) / c.mean()
    if n != "ladrillo": tono = np.clip(tono / medio, .8, 1.25) * medio      # ni restos de pintura ni manchas de color
    if n == "tejuela":      # el musgo pasa a madera húmeda
        musgo = nd.gaussian_filter(np.clip((c[..., 1] - c[..., 0] * 1.02) / luz * 6, 0, 1), 2, mode="wrap")[..., None]; tono = tono * (1 - musgo) + medio * musgo
    luz = luz / nd.gaussian_filter(luz, 110, mode="wrap") ** .8      # saca las manchas grandes, que son las que delatan la repetición
    if n == "chapa":      # la onda viene solo en el relieve; de lejos tiene que verse en el color
        onda = np.cumsum(-(m[..., 0] * 2 - 1).mean(0)); onda -= np.linspace(onda[0], onda[-1], len(onda)); luz = luz * (.72 + .28 * (onda - onda.min()) / np.ptp(onda))
    v = (luz / luz.mean())[..., None] ** contraste * (medio + (tono - medio) * propio) / medio
    v = v / v.mean((0, 1)) * lineal(hexa(MEDIO[n]))
    Image.fromarray(a8(srgb(v))).save(OUT / f"{n}.webp", quality=74, method=6)
    Image.fromarray(a8(m)).resize((m.shape[1] // 2, m.shape[0] // 2), Image.LANCZOS).save(OUT / f"{n}-n.jpg", quality=80, subsampling=0, optimize=True)

# Aberturas: se recortan de las que dibuja texturas_edificios.py (3 m por 2,9 m). Rectángulos en metros: izquierda, derecha, abajo, arriba
for n, base, partes in (("ventana", "revoque-ventana", [(.78, 2.22, .82, 2.32), (.72, 2.28, .76, .86)]), ("vidriera", "vidriera", [(.28, 2.72, 0, 2.42), (0, 3, 2.42, 2.9)])):
    im = Image.open(TEX / f"edificios/{base}.jpg").convert("RGB"); S = im.width; alfa = np.zeros((S, S), "uint8")
    for x0, x1, y0, y1 in partes: alfa[max(0, round(S - y1 * S / 2.9) + 1):round(S - y0 * S / 2.9), round(x0 * S / 3) + 1 if x0 else 0:round(x1 * S / 3)] = 255
    c = np.asarray(im).copy(); c[alfa == 0] = (66, 43, 28)      # marrón de marco abajo de lo transparente: de lejos no deja halo
    Image.fromarray(np.dstack([c, alfa])).save(OUT / f"{n}.webp", quality=84, method=6, exact=True)
for f in sorted(OUT.iterdir()): print(f.name, f.stat().st_size // 1000, "kB")
print(sum(f.stat().st_size for f in OUT.iterdir()) // 1000, "kB en total")
