"""Los techos de surtidores del mapa -> indice.json (11_chunks.py). La app los arma en singulares.ts.

Un techo es un camino `building=roof` a pocos metros de un `amenity=fuel`; si tiene otro techo adentro, ese es su claraboya. Las estaciones sin techo
dibujado en OpenStreetMap no salen.
"""
import math
from shapely.geometry import LineString, Point
from shapely.ops import nearest_points, unary_union
from lector_osm import *

CERCA = 30                              # metros del surtidor al techo
PIEDRA = {1352741501}                   # columnas forradas en piedra: el ACA de Koessler, por foto de calle


def estaciones():
    elementos = leer()
    techos = [(e["id"], poligono(e)) for e in elementos if e["type"] == "way" and e.get("tags", {}).get("building") == "roof"]
    techos = [(i, p) for i, p in techos if not p.is_empty]
    calles = unary_union([LineString(linea(e["geometry"])) for e in elementos if e["type"] == "way" and e.get("tags", {}).get("highway") in ("trunk", "primary", "secondary", "tertiary", "residential")])
    salida, hechos = [], set()
    for e in elementos:
        t = e.get("tags", {})
        if t.get("amenity") != "fuel" or e["type"] != "node":
            continue
        nodo = Point(*A_LOCAL.transform(e["lon"], e["lat"]))
        cerca = sorted((p.distance(nodo), -p.area, i, p) for i, p in techos if p.distance(nodo) < CERCA)
        if not cerca or cerca[0][2] in hechos:
            continue
        _, _, id_, p = cerca[0]
        hechos.add(id_)
        adentro = [q for i, q in techos if i != id_ and q.area < p.area and q.intersection(p).area > .9 * q.area]
        centro = p.minimum_rotated_rectangle.centroid
        # el frente: el lado del rectángulo que mejor mira a la calle más cercana
        esquinas = list(p.minimum_rotated_rectangle.exterior.coords)
        rumbo_lado = math.degrees(math.atan2(esquinas[1][0] - esquinas[0][0], esquinas[1][1] - esquinas[0][1]))
        calle = nearest_points(calles, centro)[0]
        a_calle = math.degrees(math.atan2(calle.x - centro.x, calle.y - centro.y))
        frente = min((rumbo_lado + k * 90 for k in range(4)), key=lambda r: abs((r - a_calle + 180) % 360 - 180)) % 360
        g = math.radians(180 - frente)
        def local(q):
            out = []
            for x, y in list(q.simplify(.15).exterior.coords)[:-1]:
                de, dn = x - centro.x, y - centro.y
                out += [round(de * math.cos(g) + dn * math.sin(g), 2), round(de * math.sin(g) - dn * math.cos(g), 2)]
            return out
        salida.append({"id": str(id_), "en": [round(centro.x, 2), round(centro.y, 2)], "frente": round(frente, 1), "planta": local(p),
                       "claraboya": local(adentro[0]) if adentro else [], "marca": t.get("brand") or t.get("name") or "",
                       "muro": "piedra" if id_ in PIEDRA else "blanco"})
    return salida
