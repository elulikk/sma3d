"""Sentinel-2 color real (10 m), una fecha sin nubes: dos teselas vecinas del mismo día."""
import numpy as np, rasterio
from concurrent.futures import ThreadPoolExecutor
from rasterio.transform import from_origin
from rasterio.warp import reproject, Resampling, transform_bounds
from zona import *

BASE = "https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/19/G/{t}/2024/1/S2A_19G{t}_20240130_0_L2A/TCI.tif"
LADO = 2400

def leer(t):
    out = np.zeros((3, LADO, LADO), "uint8")
    with rasterio.open(BASE.format(t=t)) as s:
        w = s.window(*transform_bounds("EPSG:4326", s.crs, *caja_geo())).intersection(
            rasterio.windows.Window(0, 0, s.width, s.height)).round_offsets().round_lengths()
        reproject(s.read(window=w), out, src_transform=s.window_transform(w), src_crs=s.crs,
                  dst_transform=from_origin(X0, Y1, (X1 - X0) / LADO, (Y1 - Y0) / LADO), dst_crs=LOCAL,
                  resampling=Resampling.cubic, src_nodata=0, dst_nodata=0)
    return out

with ThreadPoolExecutor() as ex:
    a, b = ex.map(leer, ["CR", "BR"])
img = np.where(a.max(0) > 0, a, b)
np.save(CRUDO / "satelite.npy", img)
print("satélite: sin datos", (img.max(0) == 0).mean(), "media", img.mean((1, 2)))
