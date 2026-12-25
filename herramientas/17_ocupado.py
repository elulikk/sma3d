"""Dónde no puede nacer un árbol por regla (app/src/ribera.ts): edificios, veredas y asfalto del centro -> app/public/datos/ocupado.bin.

Se corre después de 11_chunks.py y 13_edificios_lejos.py. Las calles y los arroyos no van: esos los mira la app, con los cambios del editor.
Comprimido con zlib: cantidad de cuadros (uint32) y, por cuadro de 256 m, columna y fila (int16, desde 0,0 hacia el este y el norte) y 128 x 128 bits de 2 m."""
import json, struct, zlib, numpy as np
from PIL import Image, ImageDraw
from shapely.geometry import Polygon
from zona import SALIDA

LADO, CELDA, N = 256, 2, 128
cuadros = {}
def marcar(anillo, aire):
    p = Polygon(anillo).buffer(0)
    if p.is_empty: return
    p = p.buffer(aire, quad_segs=2); x0, y0, x1, y1 = p.bounds
    for i in range(int(x0 // LADO), int(x1 // LADO) + 1):
        for j in range(int(y0 // LADO), int(y1 // LADO) + 1):
            im = cuadros.setdefault((i, j), Image.new("1", (N, N))); d = ImageDraw.Draw(im)
            for g in getattr(p, "geoms", [p]):
                d.polygon([((x - i * LADO) / CELDA - .5, (y - j * LADO) / CELDA - .5) for x, y in g.exterior.coords], fill=1)

pares = lambda a, x=0, y=0: [(a[i] + x, a[i + 1] + y) for i in range(0, len(a), 2)]
b = zlib.decompress((SALIDA / "casas.bin").read_bytes()); largo, = struct.unpack_from("<I", b); d = json.loads(b[4:4 + largo]); o = 4 + largo
for i, j, n, *_ in d["cuadrados"]:
    lados = b[o + 5 * n:o + 6 * n]; o += 13 * n; v = np.frombuffer(b, "<i2", sum(lados) * 2, o).reshape(-1, 2).cumsum(0) / 10 + [d["esquina"][0] + i * d["lado"], d["esquina"][1] + j * d["lado"]]
    o += sum(lados) * 4; k = 0
    for q in lados: marcar(v[k:k + q], 1.8); k += q
indice = json.loads((SALIDA / "chunks/indice.json").read_text(encoding="utf-8"))
for k in indice["chunks"]:
    d = json.loads((SALIDA / f"chunks/{k}.json").read_text(encoding="utf-8")); x, y = d["origen"]
    for e in d["edificios"]: marcar(pares(e["anillos"][0], x, y), 1.8)
    for capa in [*(q["v"] for q in d["veredas"]), d["pasto"]]:  # el pasto es el cuidado: plazas y canteros
        for t in range(0, len(capa), 9): marcar([(capa[t] + x, capa[t + 1] + y), (capa[t + 3] + x, capa[t + 4] + y), (capa[t + 6] + x, capa[t + 7] + y)], .3)
for e in indice["hitos"]["edificios"]: marcar(pares(e["anillos"][0], *indice["hitos"]["origen"]), 1.8)
s = struct.pack("<I", len(cuadros)) + b"".join(struct.pack("<hh", *k) + im.tobytes() for k, im in sorted(cuadros.items()))
z = zlib.compress(s, 9); (SALIDA / "ocupado.bin").write_bytes(z); print(f"{len(cuadros)} cuadros, {len(z) / 1e3:.0f} kB")
