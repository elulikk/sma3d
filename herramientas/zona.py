"""Zona y proyección compartidas por todos los scripts de datos.

Mundo local en metros, con origen en la plaza San Martín: x = este, y = norte
(en three.js, z = -y). Si cambia la zona, hay que volver a correr todo.
"""
from pathlib import Path
from pyproj import CRS, Transformer

RAIZ = Path(__file__).resolve().parent.parent
CRUDO = RAIZ / "datos" / "crudo"
SALIDA = RAIZ / "app" / "public" / "datos"
CRUDO.mkdir(parents=True, exist_ok=True)
SALIDA.mkdir(parents=True, exist_ok=True)

LAT0, LON0 = -40.1575, -71.3535
X0, X1, Y0, Y1 = -11000, 13000, -15000, 9000  # 24 x 24 km
LOCAL = CRS.from_proj4(f"+proj=tmerc +lat_0={LAT0} +lon_0={LON0} +k=1 +datum=WGS84 +units=m")
A_LOCAL = Transformer.from_crs("EPSG:4326", LOCAL, always_xy=True)
A_GEO = Transformer.from_crs(LOCAL, "EPSG:4326", always_xy=True)


def caja_geo(margen=300):
    return A_GEO.transform_bounds(X0 - margen, Y0 - margen, X1 + margen, Y1 + margen)
