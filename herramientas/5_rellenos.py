"""Construcciones INVENTADAS para las manzanas del casco que el mapa trae casi vacías -> herramientas/rellenos.json.

Galpones, casas y cuartos de fondo, y locales en los huecos del frente. No son edificios reales: ni OpenStreetMap ni los contornos de Microsoft los traen.
Se corre a mano, una sola vez, después de 11_chunks.py (lee lo ya armado, sin los rellenos) y se guarda en el repositorio; lector_osm.faltantes() los suma.
"""
import json, math, random, re, sys, zlib
import numpy as np, shapely
from shapely import STRtree, points
from shapely.affinity import rotate
from shapely.geometry import Polygon, box
from zona import *

BASE = 4_100_000_000      # más arriba que los de 5_contornos.py; entra en 32 bits
ts = (RAIZ / "app/src/patios.ts").read_text(encoding="utf-8")       # la misma zona que pinta la app
caja = lambda s: box(*(lambda q: (q[0], q[2], q[1], q[3]))([float(v) for v in s.split(",")]))
CASCO = caja(re.search(r"CASCO: Caja = \[(.+?)\]", ts)[1])
VERDES = shapely.union_all([caja(q) for q in re.findall(r"\[(-?[\d.]+(?:, -?[\d.]+){3})\]", re.search(r"VERDES: Caja\[\] = \[(.+?)\];", ts)[1])])
girar = lambda g, a=-22.75: rotate(g, a, origin=(0, 0))      # al rumbo de las cuadras
pares = lambda l, ox=0, oy=0: np.array(l, float).reshape(-1, 2) + (ox, oy)

indice = json.loads((SALIDA / "chunks/indice.json").read_text(encoding="utf-8"))
ficha = json.loads((RAIZ / "app/public/texturas/edificios.json").read_text(encoding="utf-8"))["edificios"]
lotes, casas, hechas = [], [], []
def suma(l, o):
    for e in l:
        if e["id"].isdigit() and int(e["id"]) >= BASE: continue
        p = girar(Polygon(pares(e["anillos"][0], *o)).buffer(0)); casas.append(p)
        if e["id"] in ficha: hechas.append(p)
for k in indice["chunks"]:
    d = json.loads((SALIDA / f"chunks/{k}.json").read_text(encoding="utf-8")); suma(d["edificios"], d["origen"])
    t = np.array(d["lote"], float).reshape(-1, 3, 3)[:, :, :2] + d["origen"]
    lotes += [girar(Polygon(q)) for q in t]
suma(indice["hitos"]["edificios"], indice["hitos"]["origen"])
lote = shapely.union_all([p.buffer(.02, join_style="mitre") for p in lotes if p.is_valid and p.area > .001 and p.intersects(CASCO)])

d = json.loads((SALIDA / "arboles/indice.json").read_text(encoding="utf-8")); lado, celda = d["lado"], d["celda"]; c = lado // celda; troncos = []
for k in d["teselas"]:
    i, j = map(int, k.split("_"))
    if not (abs(X0 + i * lado) < 2000 and abs(Y1 - j * lado) < 2000): continue
    b = np.frombuffer(zlib.decompress((SALIDA / f"arboles/{k}.bin").read_bytes()), "u1"); n = (len(b) - c * c) // 4; q = np.repeat(np.arange(c * c), b[:c * c]); e, s = b[c * c:].reshape(4, n)[:2]
    troncos.append(np.c_[X0 + i * lado + (q % c) * celda + (e & 31) + .5, Y1 - j * lado - (q // c) * celda - s - .5])
puestas = [q["a"]["en"] for f in [SALIDA / "ediciones.json", *sys.argv[1:2]] for q in json.loads(open(f, encoding="utf-8").read())["cosas"] if q.get("a")]      # lo que se puso con el editor
troncos = [girar(p) for p in points(np.concatenate([*troncos, np.array(puestas)]))]
mundo = json.loads((SALIDA / "mundo.json").read_text(encoding="utf-8"))
vias = shapely.union_all([girar(shapely.LineString(pares(v[3]))).buffer(v[1] / 2 + 1) for v in mundo["vias"] if len(v[3]) > 2 and v[0] != 2] + [girar(shapely.LineString(pares(v[3]))).buffer(v[1] / 2 + 6) for v in mundo["vias"] if len(v[3]) > 2 and v[0] == 2])
sueltas = [girar(Polygon(q)).buffer(1) for q in ARBOLEDAS + TIERRA_SUELTA]
quita = shapely.union_all([p.buffer(2.2) for p in troncos if p.intersects(CASCO)] + sueltas + [VERDES, vias] + [p.convex_hull.union(p.buffer(7)) for p in hechas if p.intersects(CASCO)])
arbol = STRtree(casas)

sal, ocupa = [], []
def choca(p, aire): return any(p.distance(casas[k]) < aire for k in arbol.query(p.buffer(aire))) or any(p.distance(q) < aire for q in ocupa)
def poner(p): sal.append(p); ocupa.append(p)
for mz in indice["manzanas"]:
    m = girar(Polygon(pares(mz)).buffer(0))
    fondo = max(getattr(m.intersection(lote).buffer(.05), "geoms", [m.intersection(lote)]), key=lambda g: g.area)
    if fondo.area < 1500 or fondo.intersection(CASCO).area < .9 * fondo.area or fondo.intersection(VERDES).area > .3 * fondo.area: continue
    lleno = Polygon(fondo.exterior).buffer(0); r = random.Random(len(sal) * 7 + round(m.centroid.x)); a0, b0, a1, b1 = lleno.bounds
    tapado = sum(casas[k].intersection(lleno).area for k in arbol.query(lleno)); antes = tapado / lleno.area; meta = r.uniform(.42, .5)
    libre = lleno.buffer(-.3).difference(quita); shapely.prepare(libre); linea = lleno.exterior; k0 = len(sal)
    def sirve(p, aire, frente):
        global tapado
        if not libre.contains(p) or choca(p, aire) or (not frente and p.distance(linea) < 9): return False
        poner(p); tapado += p.area; return True
    # locales en los huecos del frente: al ras de la línea, con una entrada de auto al lado
    for eje in (0, 1):
        for alto in (0, 1):
            u = (a0, b0)[eje] + 1; fin = (a1, b1)[eje]; v = ((b0, b1), (a0, a1))[eje][alto]
            while u < fin - 8 and tapado / lleno.area < meta:
                w, h = r.uniform(8, 13), r.uniform(10, 15); listo = False
                for corre in (.5, 1.2, 2, 3):
                    q = (v + corre, v + corre + h) if not alto else (v - corre - h, v - corre)
                    if sirve(box(u, q[0], u + w, q[1]) if not eje else box(q[0], u, q[1], u + w), 1.6 if r.random() < .5 else 3.6, True): listo = True; break
                u += w + r.choice([2, 4, 4.5, 9]) if listo else 1.5
    # adentro: primero galpones, después casas de fondo y al final cuartos y quinchos
    for (wa, wb, ha, hb), veces, aire, tope in (((10, 14, 17, 26), 60, 4.5, 4), ((6.5, 9, 8.5, 13), 160, 3.2, 14), ((3.2, 4.6, 4.2, 6.5), 90, 1.8, 7)):
        puestos = 0
        for _ in range(veces):
            if tapado / lleno.area > meta + (.03 if wa < 4 else 0) or puestos >= tope: break
            w, h = r.uniform(wa, wb), r.uniform(ha, hb); w, h = (w, h) if r.random() < .5 else (h, w)
            x, y = r.uniform(a0, a1 - w) if a1 - a0 > w else a0, r.uniform(b0, b1 - h) if b1 - b0 > h else b0
            puestos += sirve(box(x, y, x + w, y + h), aire, False)
    if len(sal) > k0: print(tuple(round(v) for v in girar(m.centroid, 22.75).coords[0]), f"{antes:.0%} -> {tapado / lleno.area:.0%}, {len(sal) - k0} nuevas")
(RAIZ / "herramientas/rellenos.json").write_text("[\n" + ",\n".join(json.dumps([BASE + n, [round(float(v), 2) for q in list(girar(shapely.geometry.polygon.orient(p, 1), 22.75).exterior.coords)[:-1] for v in q]], separators=(",", ":")) for n, p in enumerate(sal)) + "\n]\n", encoding="utf-8")
print(len(sal), "construcciones,", round(sum(p.area for p in sal)), "m2")
if len(sys.argv) > 2:       # plano para revisar: gris lo que hay, azul lo hecho a mano, rojo lo nuevo
    from PIL import Image, ImageDraw
    E = 1.25; f = Image.new("RGB", (int(1360 * E), int(640 * E)), "white"); l = ImageDraw.Draw(f)
    def D(g, c):
        for q in getattr(g, "geoms", [g]):
            if q.geom_type == "Polygon" and not q.is_empty: l.polygon([((x + 390) * E, (350 - y) * E) for x, y in q.exterior.coords], fill=c)
    D(lote.intersection(CASCO), "#dddddd")
    for g, c in ((casas, "#777777"), (hechas, "#224488"), (sal, "#ee6633")):
        for p in g: D(p, c)
    for p in troncos: l.circle(((p.x + 390) * E, (350 - p.y) * E), 1.5, fill="#22aa22")
    f.save(sys.argv[2])
