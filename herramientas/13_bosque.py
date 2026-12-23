"""Máscara del monte -> app/public/datos/bosque.webp: dónde el terreno se ve de lejos como un manto de copas (app/src/manto.ts).

Se corre después de 8_bajar_copas.py; no depende de las teselas de árboles. Acepta otra carpeta de crudos: 13_bosque.py D:/ruta/datos/crudo
- Arriba, LADO x LADO píxeles grises, fila 0 al norte: parte cubierta por copas de 3 m o más (0 a 255 = nada a todo).
- Abajo a la izquierda, un cuarto de ese lado: altura media de esas copas (255 = ALTO_MAX metros).
- MEDIDO: el mapa de alturas de copas (Meta / WRI, 1 m), corrido igual que en 10_arboles.py.
- ESTIMADO: en HUECO el mapa no tiene datos y el satélite muestra monte. Ahí se usa el color de Sentinel-2, con una regresión que aprende
  del resto de la zona qué colores son monte (el acierto se imprime al correr).
- En el pueblo no va: ahí las copas son sueltas y taparían los techos. Sí va donde hay casas metidas en monte cerrado.
"""
import sys
import numpy as np
from pathlib import Path
from PIL import Image
from scipy import ndimage as nd
import lector_osm
from lector_osm import *

if len(sys.argv) > 1:
    CRUDO = lector_osm.CRUDO = Path(sys.argv[1])
LADO, ALTO_MAX, MIN_ALTO, CORRIDO = 1600, 30, 3, (4, 3)
HUECO = (-5200, -2700, 4800, 9000)      # oeste, este, sur, norte
G, N = 10, (X1 - X0) // 10              # se trabaja a 10 m, como el satélite

copas = np.load(CRUDO / "copas.npy", mmap_mode="r")
cubre, alto = np.zeros((N, N), "float32"), np.zeros((N, N), "float32")
for j in range(N):
    f = np.clip(np.arange(j * G, j * G + G) + CORRIDO[1], 0, N * G - 1)
    b = np.roll(np.asarray(copas[f]), CORRIDO[0], 1); b[:, :CORRIDO[0]] = b[:, CORRIDO[0]:CORRIDO[0] + 1]    # el borde oeste repite lo primero que hay
    b = b.reshape(G, N, G).astype("float32"); m = b >= MIN_ALTO
    cubre[j] = m.mean((0, 2)); alto[j] = (b * m).mean((0, 2))

# ---------- qué colores del satélite son monte: regresión logística sobre el píxel y sus vecinos
sat = np.log(np.load(CRUDO / "satelite.npy").astype("float32") / 255 + .02)
x = np.concatenate([np.exp(sat), sat, nd.gaussian_filter(sat, (0, 3, 3))]).reshape(9, -1).T
x = np.c_[x, x[:, 3:] ** 2]; x = np.c_[(x - x.mean(0)) / x.std(0), np.ones(len(x))].astype("float64")
es = (nd.uniform_filter(cubre, 3) > .5).ravel()
este, norte = np.meshgrid(X0 + (np.arange(N) + .5) * G, Y1 - (np.arange(N) + .5) * G)
hueco = (este > HUECO[0]) & (este < HUECO[1]) & (norte > HUECO[2]) & (norte < HUECO[3])
fuera = np.nonzero(~hueco.ravel())[0]; q = np.random.default_rng(1).choice(fuera, 400000, replace=False)
w = np.zeros(x.shape[1])
for _ in range(12):
    p = 1 / (1 + np.exp(-x[q] @ w))
    w += np.linalg.solve((x[q] * (p * (1 - p))[:, None]).T @ x[q] + 1e-2 * np.eye(len(w)), x[q].T @ (es[q] - p))
p = 1 / (1 + np.exp(-x @ w))
print(f"satélite contra mapa de copas, fuera del hueco: coinciden {((p > .5) == es)[fuera].mean():.1%} (monte: {es[fuera].mean():.1%})")
p = np.clip((p.reshape(N, N) - .2) / .35, 0, 1).astype("float32")
borde = np.clip(nd.gaussian_filter(hueco.astype("float32"), 8, mode="nearest") * 2, 0, 1)
print(f"hueco: monte según el mapa {cubre[hueco].mean():.1%}, según el satélite {p[hueco].mean():.1%}")
tipico = nd.gaussian_filter(alto, 60) / np.maximum(nd.gaussian_filter(cubre, 60), .02)     # altura de las copas de los alrededores
alto = alto / np.maximum(cubre, 1e-3); alto = np.where(cubre > .05, alto, tipico)
cubre = np.maximum(cubre, p * borde)

# ---------- el pueblo: 9 casas o más en 150 x 150 m, como en 10_arboles.py
casas = np.zeros((N, N), "float32")
for e in leer():
    if e["type"] != "node" and "building" in e.get("tags", {}):
        g = poligono(e)
        if g.area > 25:
            i, j = int((g.centroid.x - X0) / G), int((Y1 - g.centroid.y) / G)
            if 0 <= i < N and 0 <= j < N:
                casas[j, i] += 1
urbano = nd.gaussian_filter((nd.uniform_filter(casas, 15) * 225 >= 9).astype("float32"), 2)
ralo = np.clip((.55 - nd.gaussian_filter(cubre, 4)) / .2, 0, 1)
cubre *= 1 - np.clip(2 * urbano, 0, 1) * ralo

gris = lambda a, n: Image.fromarray(np.clip(a * 255, 0, 255).astype("uint8")).resize((n, n), Image.BOX if n < N else Image.BILINEAR)
hoja = Image.new("L", (LADO, LADO + LADO // 4)); hoja.paste(gris(nd.gaussian_filter(cubre, .6), LADO), (0, 0))
hoja.paste(gris(nd.gaussian_filter(alto, 2) / ALTO_MAX, LADO // 4), (0, LADO))
hoja.convert("RGB").save(SALIDA / "bosque.webp", quality=45, method=6)
print("bosque.webp", round((SALIDA / "bosque.webp").stat().st_size / 1e3), "kB | monte en la zona:", f"{cubre.mean():.1%}")
