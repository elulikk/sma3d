"""La cordillera que se ve a lo lejos: Copernicus GLO-90 leído por rango. Salen dos archivos en app/public/datos:

- cordillera.z: grilla de 600 m hasta 66 km alrededor del mapa, alturas en enteros de 5 m como diferencia con el vecino de la izquierda (ver
  cordillera.ts). La grilla calza con el borde del mapa. De cada celda se guarda algo entre la media y lo más alto, para no achatar las cumbres.
- horizonte.z: (a) las celdas de esa grilla que van en 200 m, porque ahí está el lago Lácar hasta Hua Hum o el aeropuerto Chapelco, y
  (b) un anillo de celdas de 6 km hasta unos 200 km, para que el horizonte no se corte.
"""
import json, struct, zlib
import numpy as np, rasterio
from concurrent.futures import ThreadPoolExecutor
from rasterio.transform import from_origin
from rasterio.warp import reproject, Resampling
from zona import *

PASO, AFUERA, FINO = 600, 66000, 4      # metros por celda, metros alrededor del mapa, muestras por lado de celda
K = 3                                   # las celdas finas se parten en 3: 200 m
GORDA, ANILLO = 6000, 24                # el anillo lejano: lado de celda y celdas que sobresale de la grilla de 600 m
W, N = X0 - AFUERA, Y1 + AFUERA
LADO = (X1 - X0 + 2 * AFUERA) // PASO + 1
BASE = "https://copernicus-dem-90m.s3.amazonaws.com/Copernicus_DSM_COG_30_S{a:02d}_00_W{o:03d}_00_DEM/Copernicus_DSM_COG_30_S{a:02d}_00_W{o:03d}_00_DEM.tif"
# La pista y la plataforma de Chapelco, de OpenStreetMap (caminos 563943122 y 55581214), en (lon, lat)
PISTA = [(-71.1470147, -40.0782022), (-71.1237117, -40.0711464)]


def alturas(oeste_m, norte_m, paso, n, reducir=1):
    """Grilla de n x n muestras cada `paso` metros, con la primera en el centro de (oeste_m + paso/2, norte_m - paso/2). Sin dato (mar), 0."""
    destino = from_origin(oeste_m, norte_m, paso, paso)
    oeste, sur, este, norte = A_GEO.transform_bounds(oeste_m, norte_m - n * paso, oeste_m + n * paso, norte_m)

    def hoja(c):
        a, o = c
        d = np.full((n, n), np.nan, "float32")
        try:
            with rasterio.open(BASE.format(a=a, o=o)) as src:
                v = src.read(1, out_shape=(src.height // reducir, src.width // reducir), resampling=Resampling.average)
                t = src.transform * src.transform.scale(src.width / v.shape[1], src.height / v.shape[0])
                reproject(v, d, src_transform=t, src_crs=src.crs, dst_transform=destino, dst_crs=LOCAL, dst_nodata=np.nan, resampling=Resampling.bilinear)
        except rasterio.errors.RasterioIOError:
            pass                                            # las hojas de puro mar no existen
        return d

    hojas = [(a, o) for a in range(int(-norte), int(-sur) + 2) for o in range(int(-este), int(-oeste) + 2)]
    hojas = [(a, o) for a, o in hojas if -a < norte and -a + 1 > sur and -o < este and -o + 1 > oeste]
    print("hojas", len(hojas), flush=True)
    with ThreadPoolExecutor(4) as ex:
        todo = np.stack(list(ex.map(hoja, hojas)))
    return np.nan_to_num(np.fmax.reduce(todo, axis=0), nan=0)


def guardar(h):
    q = np.clip(np.round(h / 5), 0, 65535).astype("int32")
    return np.diff(q, axis=1, prepend=0).astype("<i2").tobytes()


# ---------- la grilla de 600 m, como siempre
p = PASO / FINO
b = alturas(W - PASO / 2, N + PASO / 2, p, LADO * FINO).reshape(LADO, FINO, LADO, FINO).swapaxes(1, 2).reshape(LADO, LADO, -1)
h = b.mean(2) * .45 + b.max(2) * .55

# ---------- las alturas puntuales cada 200 m, para el lago y el aeropuerto
paso = PASO / K
n = (LADO - 1) * K + 1
fino = alturas(W - paso / 2, N + paso / 2, paso, n)        # fino[j, k] está justo en (W + k*paso, N - j*paso)
xs, ys = W + np.arange(n) * paso, N - np.arange(n) * paso

mundo = json.loads((SALIDA / "mundo.json").read_text(encoding="utf-8"))
lacar = max(mundo["lagos"], key=lambda q: len(q["area"][0][0]))
COTA = lacar["cota"]
# El lago: lo plano a la altura del agua que está unido al borde oeste del mapa
borde = int(round((X0 - W) / paso))
dentro_mapa = (ys <= Y1) & (ys >= Y0)
plano_en_borde = fino[dentro_mapa, borde]
nivel = np.median(plano_en_borde[np.abs(plano_en_borde - COTA) < 4])
plano = np.abs(fino - nivel) < 1.6
lago = np.zeros((n, n), bool)
pila = [(j, borde) for j in np.where(dentro_mapa & plano[:, borde])[0]]
for j, k in pila:
    lago[j, k] = True
while pila:
    j, k = pila.pop()
    for a in (-1, 0, 1):
        for c in (-1, 0, 1):
            v, u = j + a, k + c
            if 0 <= v < n and 0 <= u <= borde and plano[v, u] and not lago[v, u]:
                lago[v, u] = True
                pila.append((v, u))
j, k = np.where(lago)
print("lago: nivel", nivel, "cota", COTA, "de este", xs[k.min()], "a", xs[k.max()], "norte", ys[j.max()], "a", ys[j.min()], flush=True)

# El aeropuerto, aplanado a la altura media de la pista
X, Y = np.meshgrid(xs, ys)
a, c = (np.array(A_LOCAL.transform(*q)) for q in PISTA)
t = np.clip(((X - a[0]) * (c[0] - a[0]) + (Y - a[1]) * (c[1] - a[1])) / ((c - a) ** 2).sum(), 0, 1)
lejos = np.hypot(X - a[0] - t * (c[0] - a[0]), Y - a[1] - t * (c[1] - a[1]))
piso = float(np.mean(fino[lejos < 150]))
mezcla = np.clip((lejos - 350) / 450, 0, 1)
fino = piso * (1 - mezcla) + fino * mezcla
print("aeropuerto a", piso, "m, en", a, c, flush=True)

fino = np.where(lago, COTA - 25, np.where(X < X0 + 1, np.maximum(fino, COTA + 3), fino))   # el fondo bajo el agua y la costa por encima

# Qué celdas de 600 m van en fino
d, m = AFUERA // PASO, LADO - 1 - AFUERA // PASO
usa = np.zeros((LADO - 1, LADO - 1), bool)
for j in range(LADO - 1):
    for i in range(LADO - 1):
        s = (slice(j * K, j * K + K + 1), slice(i * K, i * K + K + 1))
        usa[j, i] = lago[s].any() or lejos[s].min() < 400
ancha = usa.copy()
for a_ in (-1, 0, 1):
    for c_ in (-1, 0, 1):
        ancha |= np.roll(np.roll(usa, a_, 0), c_, 1)
ancha[d:m, d:m] = False
celdas = list(zip(*np.where(ancha)))
# Los vértices de 600 m que tocan una celda fina toman la altura puntual, así los bordes coinciden
for j, i in celdas:
    for v in (j, j + 1):
        for u in (i, i + 1):
            h[v, u] = fino[v * K, u * K]

z = zlib.compress(guardar(h), 9)
(SALIDA / "cordillera.z").write_bytes(z)

# ---------- el anillo lejano
WG, NG = W - ANILLO * GORDA, N + ANILLO * GORDA
LG = (LADO - 1) * PASO // GORDA + 2 * ANILLO + 1
bg = alturas(WG - GORDA / 2, NG + GORDA / 2, GORDA / 4, LG * 4, reducir=8).reshape(LG, 4, LG, 4).swapaxes(1, 2).reshape(LG, LG, -1)
hg = bg.mean(2) * .45 + bg.max(2) * .55

sale = struct.pack("<HH", len(celdas), LG)
for j, i in celdas:
    alt = np.round(fino[j * K:j * K + K + 1, i * K:i * K + K + 1]).astype("<i2")
    bits = sum(1 << q for q, si in enumerate(lago[j * K:j * K + K + 1, i * K:i * K + K + 1].ravel()) if si)
    sale += struct.pack("<HH", i, j) + alt.tobytes() + struct.pack("<H", bits)
sale += guardar(hg)
zz = zlib.compress(sale, 9)
(SALIDA / "horizonte.z").write_bytes(zz)
print("celdas finas", len(celdas), "anillo", LG, "cumbre", hg.max(), "KB", len(z) // 1024, len(zz) // 1024)
