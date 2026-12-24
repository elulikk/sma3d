"""Plazas, parques y jardines del pueblo, y dónde tienen copa cerrada. Lo usan 5_centro.py (piso) y 10_arboles.py (árboles)."""
import numpy as np
import shapely
from rasterio.features import rasterize, shapes
from rasterio.transform import from_origin
from scipy import ndimage as nd
from lector_osm import *

CORRIDO = (4, 3)            # el mapa de copas está 4 m al oeste y 3 al sur de OSM (medido con calles y casas en 7 zonas)
ARBOLEDAS_POL = [Polygon(p) for p in ARBOLEDAS]


def verdes(osm):
    """Los espacios verdes con nombre de tales en OpenStreetMap, a menos de 2,5 km de la plaza."""
    g = [poligono(e) for e in osm if e["type"] != "node" for t in [e.get("tags", {})]
         if t.get("leisure") in ("park", "garden", "playground") or t.get("landuse") in ("grass", "recreation_ground", "village_green")]
    return [p for p in g if not p.is_empty and p.distance(shapely.Point(PLAZA)) < 2500]


def mapa(x0, y0, x1, y1):
    """El mapa de copas (m) en un rectángulo de metros enteros, fila 0 al norte, ya alineado con las calles."""
    c = np.load(CRUDO / "copas.npy", mmap_mode="r")
    return np.array(c[Y1 - y1 + CORRIDO[1]:Y1 - y0 + CORRIDO[1], x0 - X0 - CORRIDO[0]:x1 - X0 - CORRIDO[0]])


def crecio(h):
    """Altura de hoy de un árbol que el mapa mide `h`. Supuesto: las fotos del mapa son de 2015 a 2019, y en las plazas donde hay foto de calle de 2026
    lo que mide 5 a 8 m se ve de 7 a 10. Los bajos crecieron más."""
    return h + np.interp(h, [1, 3, 8, 16], [3.5, 3, 2, 1.5])


def cerrado(osm):
    """Polígonos de verde con copa cerrada: más de la mitad tapado, a 5 m a la redonda. Abajo hay sombra, tierra y hojas más que pasto."""
    out = [p for p in ARBOLEDAS_POL]
    for g in verdes(osm):
        x0, y0, x1, y1 = (int(v) for v in g.bounds); x0, y0, x1, y1 = x0 - 9, y0 - 9, x1 + 9, y1 + 9; tr = from_origin(x0, y1, 1, 1)
        tapa = nd.uniform_filter((mapa(x0, y0, x1, y1) >= 2).astype("float32"), 9) > .5
        for p, v in shapes(tapa.astype("uint8"), transform=tr):
            p = shapely.geometry.shape(p).buffer(2).buffer(-2).simplify(1.2)
            if v and p.area > 60:
                out += partes(p.intersection(g))
    return shapely.union_all(out)
