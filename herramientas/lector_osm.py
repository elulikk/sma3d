"""Lectura de datos/crudo/osm.json en metros locales."""
import json
from shapely.geometry import LineString, Polygon
from shapely.ops import polygonize, unary_union
from zona import *


def leer():
    return json.loads((CRUDO / "osm.json").read_text(encoding="utf-8"))["elements"]


FALTANTES, RELLENOS = CRUDO / "faltantes.json", RAIZ / "herramientas/rellenos.json"


def faltantes():
    """Los edificios que no están en OSM, de 5_contornos.py, y los inventados para los huecos del centro, de 5_rellenos.py: (identificador, polígono)."""
    return [(i, Polygon(list(zip(v[::2], v[1::2])))) for f in (FALTANTES, RELLENOS) for i, v in json.loads(f.read_text(encoding="utf-8"))]


def linea(g):
    g = [p for p in g if p]
    return list(zip(*A_LOCAL.transform([p["lon"] for p in g], [p["lat"] for p in g])))


_catalogo = json.loads((RAIZ / "app/public/texturas/edificios.json").read_text(encoding="utf-8"))["edificios"]
CONTORNOS = {int(i): Polygon(m["contorno"]) for i, m in _catalogo.items() if "contorno" in m}      # corregidos a mano en la ficha, en metros (este, norte): mandan sobre OpenStreetMap


def recortes(elementos):
    """Lo que un contorno corregido le saca al del mapa: ahí ya no hay edificio, sino vereda (5_centro.py)."""
    return [_del_mapa(e).difference(CONTORNOS[e["id"]]) for e in elementos if e["type"] == "way" and e["id"] in CONTORNOS]


def poligono(e):
    return CONTORNOS[e["id"]] if e["type"] == "way" and e["id"] in CONTORNOS else _del_mapa(e)


def _del_mapa(e):
    if e["type"] == "way":
        c = linea(e["geometry"])
        return Polygon(c).buffer(0) if len(c) > 3 else Polygon()
    r = {"outer": [], "inner": []}
    for m in e["members"]:
        if m["type"] == "way" and m["role"] in r and len(m.get("geometry", [])) > 1:
            r[m["role"]].append(LineString(linea(m["geometry"])))
    fuera = unary_union(list(polygonize(unary_union(r["outer"]))))
    return fuera.difference(unary_union(list(polygonize(r["inner"])))) if r["inner"] else fuera


def partes(g):
    return [p for p in getattr(g, "geoms", [g]) if isinstance(p, Polygon) and not p.is_empty]
