"""Carteles con el nombre de las calles en las esquinas del pueblo -> datos/carteles.json.

En cada cruce de dos calles con nombre van hasta dos postes, en esquinas opuestas, parados sobre la vereda.
Se corre después de 5_centro.py (usa el asfalto y los anchos de calle).
"""
import json, math
from collections import defaultdict
import numpy as np
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import nearest_points
from lector_osm import *

CALLES = ("primary", "secondary", "tertiary", "residential", "living_street", "unclassified")
DESDE_CORDON = 2.0      # alcanza para pararse en la vereda aun con la esquina redondeada
osm = leer()
mundo = json.loads((SALIDA / "mundo.json").read_text(encoding="utf-8"))
edificios = [poligono(e) for e in osm if e["type"] == "way" and "building" in e.get("tags", {})]
casas = STRtree(edificios)
vias = [(LineString(list(zip(p[::2], p[1::2]))), a) for t, a, _, p, *_ in mundo["vias"] if t < 2 and a >= 4]
arbol = STRtree([l for l, _ in vias])

brazos = defaultdict(list)      # nodo -> [(dirección, nombre, sentido)], sentido 1 = se aleja del nodo, -1 = viene, 0 = doble mano
for e in osm:
    t = e.get("tags", {})
    if e["type"] != "way" or t.get("highway") not in CALLES or not t.get("name"):
        continue
    c = linea(e["geometry"]); l = LineString(c); mano = {"yes": 1, "-1": -1}.get(t.get("oneway"), 0)
    for i, p in enumerate(c):
        s = l.project(Point(p)) if 0 < i < len(c) - 1 else (0 if i == 0 else l.length)
        for hacia in (1, -1):
            if 0 <= s + hacia * 3 <= l.length:
                q = l.interpolate(min(l.length, max(0, s + hacia * 12)))
                v = np.array([q.x - p[0], q.y - p[1]]); v /= np.linalg.norm(v)
                brazos[(round(p[0], 1), round(p[1], 1))].append((v, t["name"], mano * hacia))

def ancho(p, v):
    q = Point(p[0] + v[0] * 9, p[1] + v[1] * 9)
    k = arbol.query_nearest(q)[0]
    return vias[k][1]

direcciones = defaultdict(list)      # calle -> [(punto, número)]
for e in osm:
    t = e.get("tags", {}); n = str(t.get("addr:housenumber", "")).split(" ")[0].split("-")[0]
    if n.isdigit() and t.get("addr:street"):
        g = [(e["lon"], e["lat"])] if e["type"] == "node" and "lon" in e else None
        c = np.array(linea([dict(lon=g[0][0], lat=g[0][1])])[0] if g else np.mean(linea(e["geometry"]), axis=0) if e.get("geometry") else (np.nan, np.nan))
        direcciones[t["addr:street"]].append((c, int(n)))

def altura(p, v, nombre):
    """Centena de la cuadra, solo si las direcciones de OpenStreetMap que caen en ella coinciden."""
    c = [n // 100 * 100 for q, n in direcciones[nombre] if 14 < (q - p) @ v < 85 and abs((q - p) @ (-v[1], v[0])) < 45]
    m = max(set(c), key=c.count) if c else -1
    return m if c and c.count(m) / len(c) > .6 else -1

nombres, postes = {}, []
for p, b in brazos.items():
    if len({n for _, n, _ in b}) < 2 or len(casas.query(Point(p), "dwithin", 70)) < 6:
        continue
    b.sort(key=lambda x: math.atan2(x[0][1], x[0][0])); posibles = []
    for (u, nu, su), (v, nv, sv) in zip(b, b[1:] + b[:1]):
        giro = (math.atan2(v[1], v[0]) - math.atan2(u[1], u[0])) % (2 * math.pi)
        if nu == nv or not math.radians(50) < giro < math.radians(130):
            continue
        q = np.array(p) + ((ancho(p, u) / 2 + DESDE_CORDON) * v + (ancho(p, v) / 2 + DESDE_CORDON) * u) / math.sin(giro)
        Q = Point(q)
        if len(casas.query(Q, "dwithin", .5)) or any(vias[k][0].distance(Q) < vias[k][1] / 2 + .4 for k in arbol.query(Q.buffer(9))):
            continue
        posibles.append((q, u, nu, su, v, nv, sv, altura(np.array(p), u, nu), altura(np.array(p), v, nv)))
    if posibles:
        a = posibles[0]; otro = max(posibles, key=lambda c: np.linalg.norm(c[0] - a[0]))
        for c in [a] + ([otro] if otro is not a else []):
            if all(np.linalg.norm(c[0] - d[0]) > 14 for d in postes):
                postes.append(c)

# Donde la calle armada en 5_centro.py es más ancha que la cuenta de arriba, el poste se corre a la vereda
aros = lambda a: [list(zip(r[::2], r[1::2])) for r in a]
asfalto = [Polygon(a[0], a[1:]).buffer(.3) for a in map(aros, json.loads((CRUDO / "centro.json").read_text(encoding="utf-8"))["asfalto"])]
corridos = 0
for c in postes:
    for a in asfalto:
        if a.contains(Point(c[0])):
            b = np.array(nearest_points(a.boundary, Point(c[0]))[0].coords[0]); c[0][:] = b + (b - c[0]) / np.linalg.norm(b - c[0]) * .4; corridos += 1
print("corridos a la vereda:", corridos)

# Corridos a mano por la misma vereda, porque tapaban un frente en la ochava: de dónde salen y a dónde van (este, norte)
A_MANO = [((-10.78, -42.91), (-13.32, -42.2)), ((322.07, 98.23), (317.83, 98.04)), ((209.39, 50.5), (206.65, 50.9))]      # Dublin, La Vieja Aldea y Tío Paco
for de, a in A_MANO:
    c = min(postes, key=lambda q: np.linalg.norm(q[0] - de)); assert np.linalg.norm(c[0] - de) < 2.5, f"no hay un poste cerca de {de}"
    c[0][:] = a

ind = lambda n: nombres.setdefault(n, len(nombres))
sal = [[round(float(q[0]), 2), round(float(q[1]), 2), *(round(float(x), 3) for x in u), ind(nu), su, *(round(float(x), 3) for x in v), ind(nv), sv, hu, hv]
       for q, u, nu, su, v, nv, sv, hu, hv in postes]
(SALIDA / "carteles.json").write_text(json.dumps({"nombres": list(nombres), "postes": sal}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(len(sal), "carteles,", len(nombres), "calles,", round((SALIDA / "carteles.json").stat().st_size / 1e3), "kB")
print("con altura:", sum(s[10] >= 0 for s in sal) + sum(s[11] >= 0 for s in sal), "de", 2 * len(sal), "tablas; direcciones:", sum(map(len, direcciones.values())))
print("en el centro:", sum(math.hypot(s[0] - 81, s[1] - 72) < 260 for s in sal)); print(sorted(nombres, key=len)[-12:])
