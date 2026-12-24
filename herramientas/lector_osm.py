"""Lectura de datos/crudo/osm.json en metros locales."""
import json
from shapely.geometry import LineString, Polygon
from shapely.ops import polygonize, unary_union
from zona import *


def leer():
    return json.loads((CRUDO / "osm.json").read_text(encoding="utf-8"))["elements"]


FALTANTES = CRUDO / "faltantes.json"


def faltantes():
    """Los edificios que no están en OSM, de 5_contornos.py: (identificador, polígono)."""
    return [(i, Polygon(list(zip(v[::2], v[1::2])))) for i, v in json.loads(FALTANTES.read_text(encoding="utf-8"))]


def linea(g):
    g = [p for p in g if p]
    return list(zip(*A_LOCAL.transform([p["lon"] for p in g], [p["lat"] for p in g])))


def poligono(e):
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
