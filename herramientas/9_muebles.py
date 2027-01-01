"""Mobiliario de la Plaza San Martín y de las esquinas del pueblo -> datos/crudo/muebles.json (lo reparte 11_chunks.py).

Lugar real (OpenStreetMap): monumento y fuentes. A ojo, por capturas de referencia: monolito, parada, y el monumento y la feria
de la esquina de San Martín y Frei.
Por regla, hasta tener fotos: bancos, faroles, farolas, cestos y arbustos. Se corre después de 5_centro.py y 7_carteles.py.
"""
import json, math, random
import numpy as np
from shapely.geometry import LineString, Point, Polygon
from lector_osm import *
from muebles_pueblo import AMARILLOS, ESQUINA_AMARILLA, LUGARES, RECORRIDOS

azar = random.Random(1898)
centro = json.loads((CRUDO / "centro.json").read_text(encoding="utf-8")); O = np.array(centro["origen"])
plaza = next(p for p in (Polygon([(x - O[0], y - O[1]) for x, y in zip(m[::2], m[1::2])]) for m in centro["manzanas"]) if p.contains(Point(0, 0)))
carteles = [Point(p[0] - O[0], p[1] - O[1]) for p in json.loads((SALIDA / "carteles.json").read_text(encoding="utf-8"))["postes"]]
osm = {e["id"]: e for e in leer()}
local = lambda i: [np.array(p) - O for p in linea(osm[i]["geometry"] if "geometry" in osm[i] else [osm[i]])]
jardin = np.array(Polygon(local(815964787)).centroid.coords[0])
sendas = [local(i) for i in (1336863873, 1336863875, 1336863876)]          # de las esquinas a la explanada
cruces = [LineString(linea(e["geometry"])) for e in osm.values() if e["type"] == "way" and e.get("tags", {}).get("footway") == "crossing"]
puestos = {}

def poner(tipo, p, frente, escala=1.0, datos=None):
    """`frente` es hacia dónde mira (este, norte)."""
    puestos.setdefault(tipo, []).append([round(float(p[0]), 2), round(float(p[1]), 2), round(math.atan2(-frente[0], frente[1]), 3), round(escala, 2)] + ([datos] if datos else []))

poner("monumento", jardin, (.39, -.92))
for i in (9455674259, 9455674260):
    poner("fuente", local(i)[0], (0, 1))
esquina = np.array([16.2, 46.4])
poner("monolito", esquina, (.45, .89))
borde = LineString(plaza.exterior.coords)
def en_vereda(s, adentro):
    a, b = (np.array(borde.interpolate((s + k) % borde.length).coords[0]) for k in (-.5, .5))
    t = (b - a) / np.linalg.norm(b - a); n = np.array([t[1], -t[0]])
    if plaza.contains(Point((a + b) / 2 + n)):
        n = -n
    return (a + b) / 2 - n * adentro, n
poner("parada", *en_vereda(borde.project(Point(29, 38)), .9))

# Explanada: bancos mirando al monumento, faroles y cestos entre medio
entradas = [math.atan2(*(min(l, key=lambda q: np.linalg.norm(q - jardin)) - jardin)[::-1]) for l in sendas]
libre = lambda a, m: all(abs((a - e + math.pi) % (2 * math.pi) - math.pi) > m for e in entradas)
for k in range(24):
    a = k * math.pi / 12; d = np.array([math.cos(a), math.sin(a)])
    if k % 2 == 0 and libre(a, .13):
        poner("banco", jardin + d * 23.4, -d)
        if k % 4 == 0:
            c = a + .075; poner("cesto", jardin + np.array([math.cos(c), math.sin(c)]) * 23.6, -d)
    elif k % 2 and libre(a, .1):
        poner("farola-led", jardin + d * 25.4, -d)
for l in sendas:
    a, b = l[0], l[-1]; L = np.linalg.norm(b - a); t = (b - a) / L; n = np.array([t[1], -t[0]])
    poner("farol", a + t * L / 2 + n * 1.7, -n)
    for lado in (1, -1):
        s = 3.0
        while s < L - 3:
            p = a + t * s + n * lado * azar.uniform(2.6, 3.3)
            if azar.random() < .72 and abs(s - L / 2) > 1.4 and np.linalg.norm(p - esquina) > 5:
                poner("arbusto", p, (azar.uniform(-1, 1), azar.uniform(-1, 1)), azar.uniform(.6, 1.15))
            s += azar.uniform(1.4, 2.6)
    p = b - t * 1.6                              # en la entrada de cada senda, bolardos de madera que dejan pasar caminando
    for lado in (-1.55, 0, 1.55):
        poner("bolardo", p + n * lado, t, datos=dict(color="#8a5a33", alto=.9))
poner("cartel-madera", esquina + np.array([-4.2, 1.2]), (.45, .89), datos=dict(ancho=2, alto=.7, base=.5, texto="Plaza San Martín"))
for k in range(16):
    a = k * math.pi / 8 + azar.uniform(-.08, .08); poner("arbusto", jardin + np.array([math.cos(a), math.sin(a)]) * 3.8, (math.cos(a), math.sin(a)), azar.uniform(.4, .6))
for k in range(9):
    poner("piedra", esquina + np.array([azar.uniform(-5, 1), azar.uniform(-4, -1.6)]), (azar.uniform(-1, 1), azar.uniform(-1, 1)), azar.uniform(.5, 1.2))

# Parques Nacionales, a ojo por captura: cartel de troncos, panel y arbustos al pie del frente
poner("cartel-parque", (-46.2, -31.8), (.92, .39)); poner("panel", (-50.8, -17), (.92, .39))
a, b = np.array([-72.18, -20.48]), np.array([-63.38, -43.23]); t = (b - a) / np.linalg.norm(b - a); n = np.array([-t[1], t[0]])
for s in [*np.arange(.8, 8, 1.15), *np.arange(17.8, 24, 1.15)]:
    poner("arbusto", a + t * s + n * 1.3, n, azar.uniform(.6, .85))

# Esquina de San Martín y Frei, a ojo por captura: monumento sobre el césped de Parques, mirando a la esquina
poner("monumento-esquina", np.array([50.0, 9.0]) - O, (.8, -.6))
# La feria, sobre Emilio Frei (peatonal, "Zona de feria para artesanos" en OpenStreetMap): una fila del lado de Parques, y queda libre
# la otra mitad de la calle. Cuántos puestos y dónde empiezan, supuesto. El frente da al este, a la calle.
a, b = local(296083142)[:2]; t = (b - a) / np.linalg.norm(b - a); n = np.array([-t[1], t[0]])       # n: hacia Parques
for k in range(5):
    poner("puesto-feria-2" if k % 2 else "puesto-feria", a + t * (8.4 + 3.8 * k) + n * 1.2, -n)

# Farolas altas en la vereda que rodea la plaza, con el brazo hacia la calle
n = round(borde.length / 27)
for k in range(n):
    p, afuera = en_vereda((k + .35) * borde.length / n, .7); P = Point(p)
    if all(P.distance(c) > 3 for c in carteles) and all(c.distance(Point(p + O)) > 2.5 for c in cruces):
        poner("farola", p, afuera)

# Plaza Sarmiento, esquina de San Martín y Elordi: canteros al pie de dos maitenes y arbustos sueltos atrás de la vereda, a ojo por foto
for c in CANTEROS:
    poner("cantero", np.array(c) - O, (0, 1))
verde = poligono(osm[SARMIENTO]); vuelta = verde.exterior; punta = vuelta.project(Point(444, 167))
for s, adentro, tam in ((-27, 4.4, .8), (-23.5, 4.9, 1), (-19, 4.2, .7), (18, 4.6, .9), (22, 4.1, .7), (25, 5, 1.05), (31, 4.3, .75)):
    a, b = (np.array(vuelta.interpolate((punta + s + k) % vuelta.length).coords[0]) for k in (-.5, .5)); n = np.array([a[1] - b[1], b[0] - a[0]])
    p = (a + b) / 2 + n * adentro * (1 if verde.contains(Point((a + b) / 2 + n)) else -1); poner("arbusto", p - O, (azar.uniform(-1, 1), azar.uniform(-1, 1)), tam)
# ---------- las esquinas del pueblo (muebles_pueblo.py)
for lugar in LUGARES.values():
    for tipo, p, rumbo, datos in lugar:
        poner(tipo, np.array(p) - O, (math.sin(math.radians(rumbo)), math.cos(math.radians(rumbo))), datos=datos)
for tipo, puntos, datos, tramo in RECORRIDOS:
    for a, b in zip(np.array(puntos), np.array(puntos[1:])):
        t = b - a; n = math.ceil(np.linalg.norm(t) / tramo); largo = round(float(np.linalg.norm(t) / n), 2); t = t / np.linalg.norm(t)
        for k in range(n):
            poner(tipo, a + t * (k + .5) * largo - O, (t[1], -t[0]), datos={**(datos or {}), "largo": largo})
# Isletas del cruce de San Martín y Curruhuinca, por foto: matas redondas y piedras adentro
en_o = lambda a: Polygon([(x - O[0], y - O[1]) for x, y in zip(a[::2], a[1::2])])
isletas = [en_o(a) for a in centro["isletas"]]
for m in isletas:
    x0, y0, x1, y1 = m.bounds; dentro = m.buffer(-.75); puestas = []
    for _ in range(400):
        p = azar.uniform(x0, x1), azar.uniform(y0, y1); tam = azar.uniform(.65, 1.05)
        if dentro.contains(Point(p)) and all(math.dist(p, q) > .62 * (tam + t) for q, t in puestas):
            puestas.append((p, tam)); poner("arbusto" if azar.random() < .7 else "piedra", p, (azar.uniform(-1, 1), azar.uniform(-1, 1)), tam)
manzanas = [Polygon([(x - O[0], y - O[1]) for x, y in zip(m[::2], m[1::2])]) for m in centro["manzanas"]]
a_pintar = [(min(manzanas, key=lambda m: m.exterior.distance(q)), q, radio) for punto, radio in AMARILLOS for q in [Point(np.array(punto) - O)]]
# Las demás esquinas de la avenida: en las fotos casi todas lo tienen, gastado. Largo a ojo
cuadras = {}
for s in centro["veredas"]:
    if s["id"].startswith("san-martin-entre-") and s["v"]:
        cuadras.setdefault(s["id"].split("-", 2)[0] + s["id"].rstrip("-0123456789"), (np.array(s["eje"]), []))[1].append(np.array(s["v"]).reshape(-1, 3)[:, :2] + (centro["origen"] - O))
gastadas = []
for eje, partes in cuadras.values():
    v = np.concatenate(partes); n = np.array([eje[1], -eje[0]]); borde = np.percentile(v @ n, 95)
    for t in (v @ eje).min(), (v @ eje).max():
        q = Point(eje * t + n * borde); m = min(manzanas, key=lambda m: m.exterior.distance(q))
        if all(q.distance(o) > r + 5 for _, o, r in a_pintar) and m.exterior.distance(q) < 4:
            gastadas.append((m, q, ESQUINA_AMARILLA))
a_pintar += gastadas; print("esquinas de la avenida con cordón amarillo, además de las anotadas:", len(gastadas))
a_pintar += [(m, m.centroid, 1e3) for m in isletas] + [(en_o(centro["separador"]), Point(np.array((899, 353)) - O), 45)]      # el separador, solo cerca del cruce
azar_pintura = np.random.default_rng(5)      # aparte, para no correr los demás sorteos
lotes = [en_o(a) for a in centro["lotes"]]      # las veredas a mano: se pinta el cordón de la calle, no el borde de atrás
for m, q, radio in a_pintar:
    l = m.exterior
    for s in np.arange(.2, l.length, .35):                        # tramos cortos, para que sigan la curva
        p = l.interpolate(s)
        if p.distance(q) < radio and not (radio == ESQUINA_AMARILLA and azar_pintura.random() < .14) and not any(z.buffer(-.1).contains(p) for z in lotes):
            a, b = (np.array(l.interpolate((s + k) % l.length).coords[0]) for k in (-.18, .18)); t = (b - a) / (np.linalg.norm(b - a) or 1); n = np.array([t[1], -t[0]])
            if m.contains(Point(np.array(p.coords[0]) + n * .3)):
                n = -n                                                            # n: hacia la calle
            if np.linalg.norm(b - a) > .33:                                         # en una punta cerrada el tramo quedaría cruzado
                poner("cordon-amarillo", np.array(p.coords[0]) - n * .066, n)

(CRUDO / "muebles.json").write_text(json.dumps({"origen": O.tolist(), "puestos": puestos}, separators=(",", ":")), encoding="utf-8")
print({k: len(v) for k, v in puestos.items()}, (CRUDO / "muebles.json").stat().st_size, "bytes")
