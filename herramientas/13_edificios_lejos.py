"""Todos los edificios que no están en los cuadrados con detalle, como volúmenes simples -> app/public/datos/casas.bin (lo dibuja casas.ts).

Se corre después de 5_contornos.py y 11_chunks.py; no toca nada de lo anterior. Lee datos/crudo/osm.json (se puede pasar otra ruta como argumento).
Altura, techo y colores con las reglas de 6_edificios.py; los comercios no, que afuera de las manzanas no hay.

casas.bin, comprimido con zlib: largo del encabezado (uint32), encabezado JSON y, por cada cuadrado de 1 km, columnas:
id (uint32), parte, lados, forma, color de muro, color de techo, alto y hondo (un byte cada uno), piso (int16) y los
vértices (int16 x, y: diferencia con el anterior). Todo en decímetros; x, y desde la esquina suroeste del cuadrado.
"""
import json, math, random, sys, zlib
from collections import Counter, defaultdict
from pathlib import Path
import numpy as np
import shapely
from shapely import STRtree
from shapely.geometry import LineString, Point
from shapely.geometry.polygon import orient
from PIL import Image
import lector_osm
from lector_osm import *
import ladera, ediciones

LADO, PISO = 1000, 2.9
if len(sys.argv) > 1:
    lector_osm.CRUDO = Path(sys.argv[1]).parent
TEXTURAS = RAIZ / "app/public/texturas"
mundo = json.loads((SALIDA / "mundo.json").read_text(encoding="utf-8"))
N, PASO = mundo["n"], mundo["paso"]
h = np.fromfile(SALIDA / "terreno.bin", "<u2").reshape(N, N) / 20
ya = {e["id"] for f in (SALIDA / "chunks").glob("*_*.json") for e in json.loads(f.read_text(encoding="utf-8"))["edificios"]}


def alturas(x, y):
    """La misma cuenta que Relieve.altura: dos triángulos por celda, con la diagonal de NE a SO."""
    u = np.clip((np.asarray(x) - X0) / PASO, 0, N - 1.001); v = np.clip((Y1 - np.asarray(y)) / PASO, 0, N - 1.001)
    i, j = u.astype(int), v.astype(int); a, b = u - i, v - j
    no, ne, so, se = h[j, i], h[j, i + 1], h[j + 1, i], h[j + 1, i + 1]
    return np.where(a + b <= 1, no + a * (ne - no) + b * (so - no), se + (1 - a) * (so - se) + (1 - b) * (ne - se))


# calles asfaltadas: ninguna casa con el centro encima
asfalto = [(LineString(list(zip(p[::2], p[1::2]))), ancho) for tipo, ancho, _, p, *_ in mundo["vias"] if tipo == 0]
calles = STRtree([l for l, _ in asfalto])
en_calle = lambda p: any(asfalto[k][0].distance(p) <= asfalto[k][1] / 2 + .3 for k in calles.query(p.buffer(10)))

# ---------- colores: el promedio de cada textura, teñido (como 11_chunks.py)
catalogo = json.loads((TEXTURAS / "edificios.json").read_text(encoding="utf-8"))
a_lineal = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
a_srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 0) ** (1 / 2.4) - .055)
hexa = lambda s: a_lineal(np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)]) / 255)
casa = {n: a_lineal(np.asarray(Image.open(TEXTURAS / "edificios" / f).convert("RGB"), float) / 255).mean((0, 1)) for n, f in catalogo["texturas"].items()}
paleta = []


def color(textura, tinte):
    c = "#" + "".join(f"{v:02x}" for v in np.clip(np.round(a_srgb(casa[textura] * hexa(tinte)) * 255), 0, 255).astype(int))
    if c not in paleta:
        paleta.append(c)
    return paleta.index(c)


MUROS = {"revoque": ["#efe6d2", "#f5f2ea", "#dfc79c", "#c9b08a", "#d8d3c6", "#a9cfc0"], "madera": ["#f4f8ff", "#f0ecdc", "#b8aca8", "#857c7c", "#bcd4fc", "#c49894"], "piedra": ["#ffffff"], "ladrillo": ["#ffffff"]}
TECHOS = [("chapa", "#484e56", 8), ("chapa", "#58735f", 3), ("chapa", "#96594a", 2), ("chapa", "#b4b9bd", 2), ("tejuela", "#ffffff", 3)]
PENDIENTES = [33, 38, 42, 48]      # las mismas que en casas.ts


def numero(v):
    try:
        return float(str(v).split()[0].replace(",", "."))
    except (ValueError, IndexError):
        return None


def edificios():
    """(identificador de OSM o de 5_contornos.py, parte, etiquetas, polígono) de todos."""
    for e in lector_osm.leer():
        t = e.get("tags", {})
        if e["type"] != "node" and "building" in t and t["building"] not in ("roof", "construction"):
            for k, p in enumerate(partes(poligono(e))):
                yield e["id"], k, t, p
    for i, p in faltantes():
        yield i, 0, {}, p


cuadrados, cuenta = defaultdict(list), Counter()
for osm_id, k, t, p in edificios():
    p = p.simplify(0.15); id_ = f"{osm_id}" + (f"-{k}" if k else "")
    if id_ in ya:
        cuenta["ya estaban"] += 1; continue
    c = p.centroid
    if p.area <= 6 or not (X0 < c.x < X1 and Y0 < c.y < Y1):
        cuenta["muy chicos o afuera"] += 1; continue
    if en_calle(c):
        cuenta["sobre asfalto"] += 1; continue
    a = np.array(orient(p, 1).exterior.coords)[:-1]       # sin los patios interiores
    for tol in (.5, 1, 2, 4):
        if len(a) <= 40:
            break
        a = np.array(orient(p.simplify(tol), 1).exterior.coords)[:-1]
    r = random.Random(id_)
    rect = p.minimum_rotated_rectangle; W = min(LineString(s).length for s in zip(rect.exterior.coords, rect.exterior.coords[1:]))
    recto = p.area / rect.area

    pisos = numero(t.get("building:levels")) or (numero(t.get("height")) and max(1, round(numero(t["height"]) / PISO - .6)))
    if not pisos:
        pisos = 1 if p.area < 60 else r.choice([1, 1, 2]) if p.area < 140 else r.choice([1, 2, 2])
    pisos = int(min(6, max(1, pisos)))
    muro = {"wood": "madera", "stone": "piedra", "plaster": "revoque", "cement_block": "revoque", "brick": "revoque"}.get(t.get("building:material")) or r.choices(["madera", "revoque", "piedra"], [4, 4, 1])[0]
    tinte = t.get("building:colour", "") if str(t.get("building:colour", "")).startswith("#") and len(t["building:colour"]) == 7 else r.choice(MUROS[muro])
    mat, techo = r.choices([x[:2] for x in TECHOS], [x[2] for x in TECHOS])[0]
    if str(t.get("roof:colour", "")).startswith("#") and len(t["roof:colour"]) == 7:
        techo = t["roof:colour"]
    forma = t.get("roof:shape")
    dos = forma == "gabled" or (forma not in ("flat", "skillion") and recto > .9 and W < 16 and len(a) <= 10)
    pend = r.randrange(3)
    if t.get("amenity") == "place_of_worship":
        pend, pisos = 3, max(pisos, 2)

    # el piso a la altura media del terreno, y los muros hundidos hasta más abajo que el punto más bajo de la planta
    borde = np.array([u + (v - u) * s for u, v in zip(a, np.roll(a, -1, 0)) for s in np.linspace(0, 1, int(np.linalg.norm(v - u) / 2) + 2)])
    x0, y0, x1, y1 = p.bounds
    gx, gy = np.meshgrid(np.arange(x0, x1 + 3, 3), np.arange(y0, y1 + 3, 3)); adentro = shapely.contains_xy(p, gx, gy)
    piso = ladera.nivel(float(alturas(a[:, 0], a[:, 1]).mean()), float(alturas(borde[:, 0], borde[:, 1]).min()), float(alturas(borde[:, 0], borde[:, 1]).max()), pisos * (2.3 if p.area < 25 else PISO))
    minimo = float(min(alturas(borde[:, 0], borde[:, 1]).min(), alturas(gx[adentro], gy[adentro]).min() if adentro.any() else 1e9))

    celda = (int((c.x - X0) // LADO), int((c.y - Y0) // LADO))
    q = np.round((a - (X0 + celda[0] * LADO, Y0 + celda[1] * LADO)) * 10).astype(int)
    cuadrados[celda].append(dict(id=osm_id, parte=k, q=q, forma=int(dos) | pend << 1, muro=color(muro if muro == "piedra" else muro + "-ventana", tinte), techo=color(mat, "#ffffff" if mat == "tejuela" and not t.get("roof:colour") else techo),
                                 alto=round(pisos * (2.3 if p.area < 25 else PISO) * 10), piso=round(piso * 10), hondo=min(255, math.ceil((piso - minimo + .6) * 10))))
    cuenta["sumados"] += 1; cuenta["a dos aguas" if dos else "techo plano"] += 1

cuerpo, orden = bytearray(), []
for celda in sorted(cuadrados):
    l = cuadrados[celda]
    orden.append([*celda, len(l), sum(len(x["q"]) for x in l)])
    cuerpo += np.array([x["id"] for x in l], "<u4").tobytes()
    for campo in ("parte", "lados", "forma", "muro", "techo", "alto", "hondo"):
        cuerpo += np.array([len(x["q"]) if campo == "lados" else x[campo] for x in l], "u1").tobytes()
    cuerpo += np.array([x["piso"] for x in l], "<i2").tobytes()
    v = np.concatenate([x["q"] for x in l]); cuerpo += np.diff(v, axis=0, prepend=[[0, 0]]).astype("<i2").tobytes()
encabezado = json.dumps({"lado": LADO, "esquina": [X0, Y0], "paleta": paleta, "cuadrados": orden}, separators=(",", ":")).encode()
(SALIDA / "casas.bin").write_bytes(zlib.compress(len(encabezado).to_bytes(4, "little") + encabezado + cuerpo, 9))
print(dict(cuenta), "|", len(orden), "cuadrados |", len(paleta), "colores |", round((SALIDA / "casas.bin").stat().st_size / 1e3), "kB")
ediciones.avisar("edificio", sorted(set(ediciones.EDICIONES["edificios"]) - ya - ediciones.casas_simples()))
