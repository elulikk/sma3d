"""Altura de copas a 1 m (Meta / WRI, CC BY 4.0) -> datos/crudo/copas.npy: metros enteros, 1 m por píxel, fila 0 al norte.

La tesela mundial pesa 567 MB: se leen por rango HTTP solo las filas de la zona (unos 240 MB) y no se guarda el original.
La zona entra completa en la tesela 210233230; si algún día cambia zona.py, el assert avisa.
"""
import numpy as np, rasterio, requests
from rasterio.transform import from_origin
from rasterio.warp import Resampling, reproject, transform_bounds
from rasterio.windows import Window
from zona import *

TESELA = "210233230"
BASE = "https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/alsgedi_global_v6_float"
AIRE = 40    # píxeles de más alrededor, para no cortar copas en el borde

with rasterio.Env(CPL_VSIL_CURL_CHUNK_SIZE=10485760, VSI_CACHE=True, VSI_CACHE_SIZE=200000000, GDAL_HTTP_MAX_RETRY=8,
                  GDAL_HTTP_RETRY_DELAY=2, GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR"), \
        rasterio.open(f"/vsicurl/{BASE}/chm/{TESELA}.tif") as s:
    w = s.window(*transform_bounds(LOCAL, s.crs, X0, Y0, X1, Y1, densify_pts=50))
    c0, f0 = int(w.col_off) - AIRE, int(w.row_off) - AIRE
    ancho, alto = int(w.width) + 2 * AIRE, int(w.height) + 2 * AIRE
    assert c0 >= 0 and f0 >= 0 and c0 + ancho <= s.width and f0 + alto <= s.height, "la zona se sale de la tesela: falta la vecina"
    crudo = np.empty((alto, ancho), "uint8")
    for f in range(0, alto, 1000):
        n = min(1000, alto - f)
        crudo[f:f + n] = s.read(1, window=Window(c0, f0 + f, ancho, n))
        print(f"{f + n} de {alto} filas", flush=True)
    desde, crs = s.window_transform(Window(c0, f0, ancho, alto)), s.crs

copas = np.zeros((Y1 - Y0, X1 - X0), "uint8")
reproject(crudo, copas, src_transform=desde, src_crs=crs, dst_transform=from_origin(X0, Y1, 1, 1), dst_crs=LOCAL,
          resampling=Resampling.nearest, num_threads=8)
np.save(CRUDO / "copas.npy", copas)
print("copas", copas.shape, "| con más de 3 m:", round(float((copas >= 3).mean()) * 100, 1), "% | máximo", copas.max(), "m")

# Fecha de las fotos satelitales de origen
r = requests.get(f"{BASE}/metadata/{TESELA}.geojson", timeout=60)
if r.ok:
    (CRUDO / "copas_fechas.geojson").write_bytes(r.content)
