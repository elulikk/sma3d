"""Copernicus GLO-30 (30 m), leído por rango: solo se baja la ventana de la zona."""
import numpy as np, rasterio
from rasterio.transform import from_origin
from rasterio.warp import reproject, Resampling
from zona import *

URL = ("https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_S41_00_W072_00_DEM/"
       "Copernicus_DSM_COG_10_S41_00_W072_00_DEM.tif")
PASO, N = 20, 1201
dst = np.zeros((N, N), "float32")
with rasterio.open(URL) as src:
    win = src.window(*caja_geo(1000)).round_offsets().round_lengths()
    reproject(src.read(1, window=win), dst, src_transform=src.window_transform(win), src_crs=src.crs,
              dst_transform=from_origin(X0 - PASO / 2, Y1 + PASO / 2, PASO, PASO), dst_crs=LOCAL,
              resampling=Resampling.cubic)
np.save(CRUDO / "elevacion.npy", dst)
print("elevación", dst.min(), dst.max(), "plaza", dst[(Y1) // PASO, (-X0) // PASO])
