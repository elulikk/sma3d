"""Edificios que faltan en OpenStreetMap, sacados de los contornos de Microsoft -> datos/crudo/faltantes.json.

Contornos: Microsoft Global ML Building Footprints (licencia ODbL), datos/crudo/contornos-microsoft/*.csv.gz; vienen sin alturas.
Se corre antes de 6_edificios.py, 10_arboles.py y 13_edificios_lejos.py, que son los que leen la lista.
Usa además mundo.json, osm.json, centro.json y copas.npy; se puede pasar otra carpeta de crudos para lo que no se escribe.
"""
import gzip, json, math, sys
from collections import Counter, defaultdict
from pathlib import Path
import numpy as np
import shapely
import shapely.affinity
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon, box
import lector_osm
from lector_osm import *

DESTINO = CRUDO / "faltantes.json"
if len(sys.argv) > 1:
    CRUDO = lector_osm.CRUDO = Path(sys.argv[1])
BASE_ID = 4_000_000_000     # más arriba que cualquier identificador de OSM, y entra en los 32 bits de casas.bin
MINIMO = 20                 # m2


# ---------- lo que ya está
osm = lector_osm.leer()
hechos = [p for e in osm if e["type"] != "node" and "building" in e.get("tags", {}) for p in partes(poligono(e))]
# los dibujados a mano ("anillo" en el catálogo) ganan: el de Microsoft que se les encime se descarta
hechos += [Polygon(m["anillo"]) for m in json.loads((RAIZ / "app/public/texturas/edificios.json").read_text(encoding="utf-8"))["edificios"].values() if "anillo" in m]
arbol = STRtree(hechos)

marco = box(X0, Y0, X1, Y1)
ms = []
for f in sorted((CRUDO / "contornos-microsoft").glob("*.csv.gz")):
    with gzip.open(f, "rt", encoding="utf-8") as lineas:
        ms += [json.loads(l)["geometry"]["coordinates"] for l in lineas if l.strip()]
lon0, lat0, lon1, lat1 = caja_geo()
crudos = []
for n, anillos in enumerate(ms):
    lon, lat = anillos[0][0]
    if lon0 < lon < lon1 and lat0 < lat < lat1:
        c = np.array(anillos[0])
        p = Polygon(np.c_[A_LOCAL.transform(c[:, 0], c[:, 1])]).buffer(0)
        if p.geom_type == "Polygon" and not p.is_empty and marco.contains(p):
            crudos.append((n, p))

# ---------- el corrimiento de Microsoft respecto del mapa: la mediana de los centros en los pares que coinciden bien
pares = []
for n, p in crudos:
    for k in arbol.query(p, predicate="intersects"):
        q = hechos[k]; a = p.intersection(q).area
        if a > .4 * (p.area + q.area - a):
            pares.append((p.centroid.x - q.centroid.x, p.centroid.y - q.centroid.y))
corrido = np.median(pares, axis=0)
print(f"{len(pares)} pares | Microsoft corrido {corrido[0]:+.2f} m al este y {corrido[1]:+.2f} m al norte")


def escuadra(p):
    """Endereza a ángulos rectos según la dirección que más pesa entre los lados."""
    rect = p.minimum_rotated_rectangle
    r = np.array(rect.exterior.coords)[:4]
    u, v = r[1] - r[0], r[2] - r[1]
    c = np.array(p.centroid.coords[0])
    # el rectángulo de la misma superficie: para las formas casi rectangulares, y si lo demás sale mal
    f = math.sqrt(p.area / rect.area); m = r.mean(0)
    liso = Polygon(m + (r - m) * f + (c - m))
    if p.area > .82 * rect.area:
        return liso
    q = np.array(p.simplify(.7).exterior.coords)[:-1]
    if len(q) < 5:
        return liso
    d = np.roll(q, -1, 0) - q; largo = np.hypot(*d.T)
    giro = np.angle(np.sum(largo * np.exp(4j * np.arctan2(d[:, 1], d[:, 0])))) / 4
    R = np.array([[math.cos(giro), -math.sin(giro)], [math.sin(giro), math.cos(giro)]])
    q = (q - c) @ R
    d = np.roll(q, -1, 0) - q
    horizontal = np.abs(d[:, 0]) >= np.abs(d[:, 1])
    # los lados seguidos del mismo tipo se juntan en uno, a la altura media
    inicio = next((i for i in range(len(q)) if horizontal[i] != horizontal[i - 1]), None)
    if inicio is None:
        return liso
    q, horizontal = np.roll(q, -inicio, 0), np.roll(horizontal, -inicio)
    lados = []
    for i in range(len(q)):
        a, b = q[i], q[(i + 1) % len(q)]
        eje = 1 if horizontal[i] else 0
        peso = float(np.linalg.norm(b - a)) + 1e-6
        if lados and lados[-1][0] == eje:
            lados[-1][1] += (a[eje] + b[eje]) / 2 * peso; lados[-1][2] += peso
        else:
            lados.append([eje, (a[eje] + b[eje]) / 2 * peso, peso])
    if len(lados) < 4 or len(lados) % 2:
        return liso
    nuevo = []
    for (e0, s0, w0), (e1, s1, w1) in zip(lados, lados[1:] + lados[:1]):
        x = [0, 0]; x[e0] = s0 / w0; x[e1] = s1 / w1; nuevo.append(x)
    s = Polygon(np.array(nuevo) @ R.T + c)
    return s if s.is_valid and .8 < s.area / p.area < 1.2 else liso


# ---------- dónde no puede haber una casa
mundo = json.loads((SALIDA / "mundo.json").read_text(encoding="utf-8"))
centro = json.loads((CRUDO / "centro.json").read_text(encoding="utf-8"))
pol = lambda a: Polygon(list(zip(a[0][::2], a[0][1::2])), [list(zip(q[::2], q[1::2])) for q in a[1:]]).buffer(0)
calles = [LineString(list(zip(p[::2], p[1::2]))).buffer(a / 2 if t < 2 else a / 2 + 1) for t, a, _, p, *_ in mundo["vias"]]
calles += [pol(a) for a in centro["asfalto"]]
agua = [pol(a) for a in mundo["rios"]] + [pol(a) for l in mundo["lagos"] for a in l["area"]]
plazas = []
for e in osm:
    t = e.get("tags", {})
    if e["type"] != "node" and "building" not in t and (t.get("leisure") in ("pitch", "playground", "track") or t.get("place") == "square" or t.get("leisure") == "park" or t.get("natural") == "water" or t.get("amenity") == "parking"):
        plazas += [p for p in partes(poligono(e)) if p.area < 1e5]
capas = [(n, STRtree(g), g) for n, g in (("calle", calles), ("agua", agua), ("plaza, cancha o estacionamiento", plazas))]

copas = np.load(CRUDO / "copas.npy", mmap_mode="r")
CORRIDO = (4, 3)            # como en 10_arboles.py: el mapa de copas está corrido respecto de OSM


def bajo_copas(p):
    x0, y0, x1, y1 = p.bounds
    gx, gy = np.meshgrid(np.arange(x0 + .5, x1, 1), np.arange(y0 + .5, y1, 1)); d = shapely.contains_xy(p, gx, gy)
    if not d.any():
        return 0
    c = np.clip((gx[d] - X0 - CORRIDO[0]).astype(int), 0, copas.shape[1] - 1)
    f = np.clip((Y1 - gy[d] + CORRIDO[1]).astype(int), 0, copas.shape[0] - 1)
    return float((copas[f, c] >= 7).mean())


cuenta, sal, puestos = Counter(), [], []
vecinos = defaultdict(list)      # los ya sumados, en una grilla de 50 m, para que no se encimen entre ellos
for n, p in sorted(crudos, key=lambda q: -q[1].area):
    p = shapely.affinity.translate(p, -corrido[0], -corrido[1])
    cerca = [hechos[k] for k in arbol.query(p.buffer(1.5))]
    junto = shapely.union_all(cerca) if cerca else None
    if junto is not None and p.intersection(junto.buffer(.5)).area > .15 * p.area:
        cuenta["ya está en el mapa"] += 1; continue
    if p.area < MINIMO:
        cuenta["muy chico"] += 1; continue
    if junto is not None and p.area < 40 and p.distance(junto) < 1.5:
        cuenta["resto pegado a uno que ya está"] += 1; continue
    if p.area < .4 * p.minimum_rotated_rectangle.area:      # tiras y eles finitas: casi siempre son cercos o sombras
        cuenta["forma imposible"] += 1; continue
    p = escuadra(p)
    if junto is not None:       # que no se meta dentro de los vecinos
        p = max(partes(p.difference(junto.buffer(.1, join_style="mitre"))), key=lambda q: q.area, default=None)
    if p is not None:
        i, j = int(p.centroid.x // 50), int(p.centroid.y // 50)
        for q in [q for di in (-1, 0, 1) for dj in (-1, 0, 1) for q in vecinos.get((i + di, j + dj), ())]:
            if p is not None and p.intersects(q):
                p = max(partes(p.difference(q.buffer(.1, join_style="mitre"))), key=lambda g: g.area, default=None)
    if p is None or p.area < MINIMO or p.buffer(-1).is_empty:
        cuenta["muy chico"] += 1; continue
    motivo = next((nombre for nombre, t, g in capas if sum(p.intersection(g[k]).area for k in t.query(p, predicate="intersects")) > .15 * p.area), None)
    if motivo is None and bajo_copas(p) > .5:
        motivo = "bajo copas altas"
    if motivo:
        cuenta[motivo] += 1; continue
    p = max(partes(p.simplify(.1)), key=lambda q: q.area)
    sal.append([BASE_ID + n, [round(float(v), 2) for q in p.exterior.coords[:-1] for v in q]]); puestos.append(p); vecinos[int(p.centroid.x // 50), int(p.centroid.y // 50)].append(p)

sal.sort()
DESTINO.write_text(json.dumps(sal, separators=(",", ":")), encoding="utf-8")
cerca = [p for p in puestos if p.centroid.distance(Point(PLAZA)) < 1000]
detalle = [p for p in puestos if en_detalle(p.centroid.x, p.centroid.y)]
print(len(crudos), "contornos en la zona |", len(sal), "faltantes |", len(detalle), "en la zona con detalle |", len(cerca), "a menos de 1 km de la plaza")
print("descartados:", dict(cuenta))
