"""La cordillera que se ve a lo lejos: Copernicus GLO-90 leído por rango, en una grilla de 600 m alrededor del mapa.

Sale app/public/datos/cordillera.z: alturas en enteros de 5 m, como diferencia con el vecino de la izquierda y comprimidas (ver cordillera.ts).
La grilla calza con el borde del mapa. De cada celda se guarda algo entre la media y lo más alto, para no achatar las cumbres.
"""
import zlib
import numpy as np, rasterio
from concurrent.futures import ThreadPoolExecutor
from rasterio.transform import from_origin
from rasterio.warp import reproject, Resampling
from zona import *

PASO, AFUERA, FINO = 600, 66000, 4      # metros por celda, metros alrededor del mapa, muestras por lado de celda
W, N = X0 - AFUERA, Y1 + AFUERA
LADO = (X1 - X0 + 2 * AFUERA) // PASO + 1
BASE = "https://copernicus-dem-90m.s3.amazonaws.com/Copernicus_DSM_COG_30_S{a:02d}_00_W{o:03d}_00_DEM/Copernicus_DSM_COG_30_S{a:02d}_00_W{o:03d}_00_DEM.tif"
p, n = PASO / FINO, LADO * FINO
destino = from_origin(W - PASO / 2, N + PASO / 2, p, p)
oeste, sur, este, norte = A_GEO.transform_bounds(W, Y0 - AFUERA, X1 + AFUERA, N)


def hoja(c):
    a, o = c
    d = np.full((n, n), np.nan, "float32")
    with rasterio.open(BASE.format(a=a, o=o)) as src:
        reproject(src.read(1), d, src_transform=src.transform, src_crs=src.crs, dst_transform=destino, dst_crs=LOCAL,
                  dst_nodata=np.nan, resampling=Resampling.bilinear)
    return d


hojas = [(a, o) for a in range(int(-norte), int(-sur) + 2) for o in range(int(-este), int(-oeste) + 2)]
hojas = [(a, o) for a, o in hojas if -a < norte and -a + 1 > sur and -o < este and -o + 1 > oeste]
print("hojas", hojas, flush=True)
with ThreadPoolExecutor(4) as ex:
    todo = np.nanmax(np.stack(list(ex.map(hoja, hojas))), axis=0)
todo = np.nan_to_num(todo, nan=0)
b = todo.reshape(LADO, FINO, LADO, FINO).swapaxes(1, 2).reshape(LADO, LADO, -1)
h = b.mean(2) * .45 + b.max(2) * .55
q = np.clip(np.round(h / 5), 0, 65535).astype("int32")
z = zlib.compress(np.diff(q, axis=1, prepend=0).astype("<i2").tobytes(), 9)
(SALIDA / "cordillera.z").write_bytes(z)
i, j = np.unravel_index(h.argmax(), h.shape)
print("lado", LADO, "KB", len(z) // 1024, "cumbre", h.max(), "este", W + j * PASO, "norte", N - i * PASO, "geo", A_GEO.transform(W + j * PASO, N - i * PASO))
