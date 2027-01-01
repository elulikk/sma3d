"""Árboles -> app/public/datos/arboles/: indice.json y una tesela por kilómetro.

Se corre después de 8_bajar_copas.py y 9_muebles.py, y antes de 11_chunks.py, que corta la vereda al pie de cada árbol. Qué es medido y qué es supuesto:
- MEDIDO: dónde hay copas y su altura (mapa de Meta / WRI, 1 m, fotos satelitales de 2015 a 2019).
- DETECTADO: cada máximo local de la altura cuenta como un árbol. Con árboles sueltos anda bien; en bosque cerrado el mapa es
  borroso y cada máximo es más bien un grupo de copas.
- RELLENO: por eso, donde hay techo de bosque y ningún máximo cerca, se agregan árboles con la separación de `separacion()` y la
  altura medida en ese punto. La cantidad en el monte es entonces una estimación; van marcados aparte en los datos.
  El tamaño de copa sale de repartir el techo entre los árboles.
- DE OPENSTREETMAP: árboles sueltos y cortinas (tree, tree_row); en las cortinas la separación es supuesta. La altura, si no la dice, es la del mapa ahí.
- EN EL PUEBLO, las copas tienen que tapar lo que el mapa mide como copa: ver `cerrar()`. Un árbol suelto se queda con toda su mancha, y donde sobra se agregan.
- EN PLAZAS Y PARQUES cuenta como copa todo lo que el mapa mide de 1 m para arriba (en el resto, 3 m), y a la altura se le suma lo que crecieron
  los árboles desde las fotos del mapa: ver `crecio()` en verdes.py. Donde el mapa da 0 queda claro.
- EN LAS VEREDAS del centro, filas y cuadrados de tierra: ver arboles_vereda.py.
- A MANO: la plaza Sarmiento y la arboleda de Parques Nacionales, con fotos de calle. Ver `plaza_sarmiento()` y `arboledas()`.
- SUPUESTO: la especie, salvo donde la dice OSM. Reglas en `especies()`, para corregir con fotos.
"""
import json, os, shutil, sys, zlib
from concurrent.futures import ThreadPoolExecutor
import math
import numpy as np
import shapely
from rasterio.features import rasterize
from rasterio.transform import from_origin
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from shapely import STRtree
from shapely.geometry import Point, Polygon, box
import ediciones
from arboles_urbanos import urbanos
from arboles_vereda import de_vereda, sin_coniferas
from copas_paredes import separar
from lector_osm import *
from verdes import ARBOLEDAS_POL, CORRIDO, crecio, verdes

TIPOS = ["lenga", "coihue", "nire", "pino", "ornamental", "alamo", "conifera", "araucaria", "maiten", "ciruelo", "abedul", "arce-amarillo", "arce-rojo"]     # el orden es el número guardado en las teselas
LENGA, COIHUE, NIRE, PINO, ORNAMENTAL, ALAMO, CONIFERA, ARAUCARIA, MAITEN, CIRUELO = range(10)      # hasta 32: tres bits van con la copa y dos con el este
MIN_ALTO = 3                # metros: por debajo son arbustos
MONTE_TOPE = 45             # metros: lo más que crece un árbol de montaña (los coihues grandes andan por ahí)
TESELA, CELDA = 1000, 25    # metros
BLOQUE, AIRE = 2000, 16
SUAVE = 0.9
HILOS = min(8, os.cpu_count() or 4)

copas = np.load(CRUDO / "copas.npy", mmap_mode="r")
mundo = json.loads((SALIDA / "mundo.json").read_text(encoding="utf-8"))
centro = json.loads((CRUDO / "centro.json").read_text(encoding="utf-8"))
N, PASO = mundo["n"], mundo["paso"]
relieve = np.fromfile(SALIDA / "terreno.bin", "<u2").reshape(N, N) / 20
osm = leer()


def altura(x, y):
    """Igual que Relieve.altura en la app: los mismos triángulos."""
    u, v = np.clip((x - X0) / PASO, 0, N - 1.001), np.clip((Y1 - y) / PASO, 0, N - 1.001)
    i, j = u.astype(int), v.astype(int); a, b = u - i, v - j
    no, ne, so, se = relieve[j, i], relieve[j, i + 1], relieve[j + 1, i], relieve[j + 1, i + 1]
    return np.where(a + b <= 1, no + a * (ne - no) + b * (so - no), se + (1 - a) * (so - se) + (1 - b) * (ne - se))


def pol(anillos):
    p = [list(zip(a[::2], a[1::2])) for a in anillos]
    return Polygon(p[0], p[1:]).buffer(0)


# ---------- dónde no puede haber un tronco
edificios = [g for g in (poligono(e) for e in osm if e["type"] != "node" and "building" in e.get("tags", {})) if not g.is_empty]
# más los dibujados a mano, que no están en OSM
edificios += [Polygon(m["anillo"]) for m in json.loads((RAIZ / "app/public/texturas/edificios.json").read_text(encoding="utf-8"))["edificios"].values() if "anillo" in m]
calles = [LineString(list(zip(p[::2], p[1::2]))).buffer(a / 2) for t, a, _, p, *_ in mundo["vias"]] + [pol(a) for a in centro["asfalto"]]
calles += [pol(a) for a in mundo["rios"]]
lagos = [(pol(a), l["cota"]) for l in mundo["lagos"] for a in l["area"]]
# Lo que se armó a mano en el centro: senderos, explanada, muebles, carteles y las entradas de la municipalidad y de Parques
ox, oy = centro["origen"]
pisos = [Polygon([(v[i + k] + ox, v[i + k + 1] + oy) for k in (0, 3, 6)]) for s in centro["veredas"] if s["id"].startswith(("caminos-", "explanada-")) for v in [s["v"]] for i in range(0, len(v), 9)]
ANCHO = {"fuente": 3, "monumento": 5, "monolito": 3, "cartel-parque": 2.5, "banco": 1.5, "monumento-esquina": 4.5, "puesto-feria": 2.6, "puesto-feria-2": 2.6}
muebles = [Point(q[0] + ox, q[1] + oy).buffer(ANCHO.get(t, .8)) for t, l in json.loads((CRUDO / "muebles.json").read_text(encoding="utf-8"))["puestos"].items() for q in l if t not in ("cantero", "cordon-amarillo")]      # la pintura del cordón no le quita lugar a nadie
postes_xy = [q[:2] for q in json.loads((SALIDA / "carteles.json").read_text(encoding="utf-8"))["postes"]]
postes = [Point(q).buffer(1.2) for q in postes_xy]
entradas = [Point(31.4 + ox, 64.8 + oy).buffer(3.6), Point(-65 + ox, -30.5 + oy).buffer(4.5)]
centro_a_mano = [g for g in partes(shapely.union_all([g.buffer(.02) for g in pisos if g.area > 1e-3])) if g.area > .5] + muebles + postes + entradas
galerias, puertas, patios = [], [], []       # patios: lo que hay delante de un frente en ochava, hasta el cordón, sin árboles.
# techos sobre la vereda, de 6_edificios.py; y el paso a cada entrada: donde hay porche o cartel de comercio
for e in json.loads((CRUDO / "edificios.json").read_text(encoding="utf-8"))["edificios"]:
    f = e.get("detalle", {}); lados = [l for r in e["anillos"] for q in [np.array(r).reshape(-1, 2) + (ox, oy)] for l in zip(q, np.roll(q, -1, 0))]
    for k, en in [(q[0], q[1]) for q in f.get("porches", [])] + [(q[0], None) for q in [f.get("cartel")] if q] + [(q[0], q[1]) for q in f.get("carteles", [])]:
        p, q = lados[k]; d = (q - p) / np.linalg.norm(q - p); m = (p + q) / 2 if en is None else p + d * en; puertas.append(LineString([m, m + np.array([d[1], -d[0]]) * 5]))
    if "galeria" in f:
        galerias += [LineString(lados[k]).buffer(sale + .6) for k, sale in f["galeria"]]
    for g in f.get("frentes", []):
        if g.get("puerta") or g.get("portico"):
            p, q = lados[g["lado"]]; d = (q - p) / np.linalg.norm(q - p); m = p + d * g["en"]; puertas.append(LineString([m, m + np.array([d[1], -d[0]]) * 5]))
    if "frente_ochava" in f:
        p, q = lados[f["frente_ochava"]["lado"]]; d = (q - p) / np.linalg.norm(q - p) * 1.5; n = np.array([d[1], -d[0]]) * 9; patios.append(Polygon([p - d, p - d + n, q + d + n, q + d]))
patios.append(Polygon([[364.16, 154.71], [406.23, 172.56], [415.06, 151.76], [372.99, 133.9]]))      # la galería del 970 de San Martín (galeria.ts): sus árboles van a mano
# las canchas del Club Lácar (app/src/lacar.ts, CANCHAS)
canchas = [Polygon(p) for p in [[[-228.03, 126.99], [-217.24, 131.77], [-202.25, 97.94], [-213.04, 93.16]], [[-221.08, 89.6], [-202.25, 97.94], [-191.11, 72.8], [-209.94, 64.46]], [[-222.38, 58.95], [-191.11, 72.8], [-173.93, 34.04], [-205.2, 20.18]], [[-269.8, 153.87], [-236.43, 168.66], [-228.53, 150.83], [-261.9, 136.04]], [[-285.71, 139.17], [-272.45, 145.04], [-267.39, 133.61], [-280.64, 127.74]]]]
prohibido = canchas + edificios + calles + centro_a_mano + galerias + patios + [Polygon(p) for p in TIERRA_SUELTA] + [p for _, p in faltantes()]      # los de 5_contornos.py
indice = STRtree(prohibido)
espacios = verdes(osm)
manzanas = shapely.union_all([pol([m]) for m in centro["manzanas"]]).buffer(12)

# Zona urbanizada: donde hay varias casas alrededor (grilla de 10 m, fila 0 al norte)
G = 10
casas = np.zeros(((Y1 - Y0) // G, (X1 - X0) // G), "float32")
for g in edificios:
    if g.area > 25:
        i, j = int((g.centroid.x - X0) / G), int((Y1 - g.centroid.y) / G)
        if 0 <= i < casas.shape[1] and 0 <= j < casas.shape[0]:
            casas[j, i] += 1
urbano = nd.uniform_filter(casas, 15) * 225 >= 9                         # 9 casas en 150 x 150 m
manchas, _ = nd.label(nd.binary_closing(np.pad(urbano, 9), iterations=8)[9:-9, 9:-9])
pueblo = manchas == manchas[int((Y1 - 72) / G), int((80 - X0) / G)]     # la mancha que contiene la plaza
pinares = STRtree(pinar := [g for g in (poligono(e) for e in osm if e["type"] != "node" and e.get("tags", {}).get("landuse") == "forest") if not g.is_empty])


def en(mascara, x, y):
    return mascara[np.clip(((Y1 - y) / G).astype(int), 0, mascara.shape[0] - 1), np.clip(((x - X0) / G).astype(int), 0, mascara.shape[1] - 1)]


def separacion(h):
    """Metros entre árboles vecinos del monte, supuestos: 4,5 los de 3 m; 8,3 los de 15 m; 11,5 los de 25 m."""
    return 3.5 + 0.32 * h


def bloque(c0, f0):
    """Detecta en un bloque; devuelve x, y (centro del píxel), altura, radio de copa y si es relleno."""
    lado = BLOQUE + 2 * AIRE
    h = np.zeros((lado, lado), "float32")
    # se lee corrido, para que las copas queden alineadas con las calles
    fa, ca = f0 - AIRE + CORRIDO[1], c0 - AIRE - CORRIDO[0]
    f1, c1 = max(fa, 0), max(ca, 0); f2, c2 = min(fa + lado, copas.shape[0]), min(ca + lado, copas.shape[1])
    h[f1 - fa:f2 - fa, c1 - ca:c2 - ca] = copas[f1:f2, c1:c2]
    if h.max() < MIN_ALTO:
        return np.zeros((0, 5))
    s = nd.gaussian_filter(h, SUAVE)
    yy, xx = np.mgrid[f0 - AIRE:f0 - AIRE + lado, c0 - AIRE:c0 - AIRE + lado]
    s += ((xx * 7919 + yy * 104729) % 1009).astype("float32") * 1e-6    # desempata mesetas, siempre igual
    # Ventana según la altura: un árbol de 5 m tiene la copa a 2 m de radio; uno de 30 m, a 4,5
    radio = np.clip(1.5 + 0.1 * s, 2, 5)
    f, c = np.nonzero((s >= MIN_ALTO) & (s >= nd.maximum_filter(s, 3)))      # candidatos: lo caro se mira solo ahí
    if not len(f):
        return np.zeros((0, 5))
    borde = np.pad(s, 5); r2 = radio[f, c] ** 2; ok = np.ones(len(f), bool)
    for dy in range(-5, 6):
        for dx in range(-5, 6):
            ok &= (dx * dx + dy * dy > r2) | (borde[f + 5 + dy, c + 5 + dx] <= s[f, c])
    f, c = f[ok], c[ok]
    pico = np.zeros(h.shape, bool); pico[f, c] = True; detectado = pico.copy()
    # Relleno: sorteo de lugares libres, de los árboles altos a los bajos. El sorteo depende del lugar: sale siempre igual.
    # Solo en techo parejo: lo que baja de 3/4 de lo que hay a 6 m a la redonda es la falda de una copa, no otro árbol.
    techo, sep = (h >= MIN_ALTO) & (s >= .75 * nd.maximum_filter(s, 13)), separacion(s).astype("float32")
    suerte = np.sin(xx * 12.9898 + yy * 78.233) * 43758.5453; suerte = (suerte - np.floor(suerte) + 1e-3).astype("float32")
    for k in (11, 9, 7, 7, 5, 5, 4):
        d, (df, dc) = nd.distance_transform_edt(~pico, return_indices=True)
        techo &= d >= np.maximum(sep, sep[df, dc])                                  # lejos según el más alto de los dos
        lugar = techo & (sep <= k + 1)                                              # en la ventana no entran dos ganadores
        if not lugar.any():
            continue
        v = np.where(lugar, suerte, np.float32(0))
        pico |= lugar & (v == nd.maximum_filter(v, 2 * k + 1))
    f, c = np.nonzero(pico)
    alto = np.maximum(s[f, c], h[f, c])
    # Copa: el techo se reparte por cercanía, sin contar lo que baja de la mitad de la altura del árbol
    num = np.zeros(h.shape, "int32"); num[f, c] = np.arange(1, len(f) + 1)
    d, (df, dc) = nd.distance_transform_edt(~pico, return_indices=True)
    cual = num[df, dc]
    suyo = (h >= np.maximum(2, alto[cual - 1] * 0.5)) & (d <= 8)
    area = np.bincount(cual[suyo], minlength=len(f) + 1)[1:]
    r = np.clip(np.sqrt(area / np.pi), 1, np.minimum(7.75, 1 + 0.55 * alto))
    ok = (f >= AIRE) & (f < AIRE + BLOQUE) & (c >= AIRE) & (c < AIRE + BLOQUE)
    return np.c_[c[ok] - AIRE + c0 + X0 + .5, Y1 - (f[ok] - AIRE + f0) - .5, alto[ok], r[ok], ~detectado[f, c][ok]]


def despejar(c0, f0, a):
    """Saca los troncos de casas, calles y arroyos. Si la copa llega hasta el borde, el tronco se corre ahí; si no, no era un árbol."""
    if not len(a):
        return a, 0, 0
    lado = BLOQUE + 2 * AIRE; ox, oy = c0 - AIRE + X0, Y1 - (f0 - AIRE)
    g = [prohibido[k] for k in indice.query(box(ox, oy - lado, ox + lado, oy))]
    if not g:
        return a, 0, 0
    m = rasterize([(k, 1) for k in g], (lado, lado), transform=from_origin(ox, oy, 1, 1), all_touched=True).astype(bool)
    d, (df, dc) = nd.distance_transform_edt(m, return_indices=True)
    c, f = (a[:, 0] - ox).astype(int), (oy - a[:, 1]).astype(int)
    mal = m[f, c]; cerca = d[f, c] <= np.maximum(2, a[:, 3])
    a = a.copy()
    a[mal, 0], a[mal, 1] = dc[f, c][mal] + ox + .5, oy - df[f, c][mal] - .5
    return a[~mal | cerca], int((mal & cerca).sum()), int((mal & ~cerca).sum())


def azar(x, y, sal=0):
    v = np.sin(np.floor(x) * 12.9898 + np.floor(y) * 78.233 + sal * 37.719) * 43758.5453
    return v - np.floor(v)


def especies(a, tope=10):
    """Reglas simples, a corregir con fotos. OSM no dice especies del monte nativo.

    1. En zona urbanizada: hasta `tope` (10 m), caducifolio ornamental. Más alto, sorteado: 60 % conífera ornamental (ciprés, pícea),
       20 % pino, 15 % coihue que quedó, 5 % araucaria. Las proporciones son a ojo: en la plaza y la parroquia lo más alto son coníferas.
    2. Plantación marcada en OSM (landuse=forest): pino.
    3. Monte: arriba de unos 1.050 m, lenga (el límite va mezclado 100 m para cada lado).
    4. Monte, abajo de eso: menos de 6 m, ñire; más alto, coihue.
    Faltan roble pellín, raulí, ciprés, maitén y radal: hoy caen en estos grupos (el maitén, salvo en la plaza Sarmiento).
    """
    x, y, alto = a[:, 0], a[:, 1], a[:, 2]
    cota = altura(x, y) + (azar(x, y) - .5) * 200
    t = np.where(cota > 1050, LENGA, np.where(alto < 6, NIRE, COIHUE))
    k = np.unique(pinares.query(shapely.points(x, y), predicate="within")[0])
    t[k] = PINO
    u = en(urbano, x, y) & ~np.isin(np.arange(len(x)), k)
    q = azar(x, y, 1)[u]
    t[u] = np.where(alto[u] <= np.broadcast_to(tope, alto.shape)[u], ORNAMENTAL, np.select([q < .6, q < .8, q < .95], [CONIFERA, PINO, COIHUE], ARAUCARIA))
    return t


def medida(x, y, r=2):
    """Lo más alto del mapa de copas a `r` metros de un punto."""
    f, c = int(Y1 - y) + CORRIDO[1], int(x - X0) - CORRIDO[0]
    return float(copas[max(f - r, 0):f + r + 1, max(c - r, 0):c + r + 1].max(initial=0))


TOPE = lambda alto: np.minimum(7.75, 1 + .55 * alto)       # radio de copa más grande que se acepta


def cerrar(a):
    """En el pueblo, que las copas tapen lo que el mapa mide como copa. Antes tapaban la mitad: al sacar los troncos de casas, calles y copas ya
    contadas, su parte no se la quedaba nadie. Dos pasos, siempre sobre los árboles que quedaron de verdad:
    1. la mancha se reparte de nuevo por cercanía, y cada copa crece hasta su parte (sin meterse más de un metro en una casa);
    2. donde sigue sin tapar una mancha del tamaño de un árbol, va uno más, con la altura medida ahí. Cuenta como relleno.
    """
    a = a.copy(); suma, lado = [], BLOQUE + 2 * AIRE; yy, xx = np.mgrid[-8:9, -8:9]; rr = np.hypot(yy, xx); disco = (rr <= 2.5).astype("float32")
    for f0 in range(0, Y1 - Y0, BLOQUE):
        for c0 in range(0, X1 - X0, BLOQUE):
            if not urbano[f0 // G:(f0 + BLOQUE) // G, c0 // G:(c0 + BLOQUE) // G].any():
                continue
            ox, oy = c0 - AIRE + X0, Y1 - (f0 - AIRE); tr = from_origin(ox, oy, 1, 1); h = np.zeros((lado, lado), "float32")
            fa, ca = f0 - AIRE + CORRIDO[1], c0 - AIRE - CORRIDO[0]; f1, c1 = max(fa, 0), max(ca, 0); f2, c2 = min(fa + lado, copas.shape[0]), min(ca + lado, copas.shape[1])
            h[f1 - fa:f2 - fa, c1 - ca:c2 - ca] = copas[f1:f2, c1:c2]
            q = np.arange(lado) + .5; X, Y = np.meshgrid(ox + q, oy - q); u = en(urbano, X, Y)
            zona = box(ox, oy - lado, ox + lado, oy); g = [prohibido[k] for k in indice.query(zona)]; casa = [prohibido[k] for k in indice.query(zona) if k < len(edificios)]
            pinta = lambda l: rasterize([(k, 1) for k in l], (lado, lado), transform=tr, all_touched=True).astype(bool) if l else np.zeros((lado, lado), bool)
            veda, muro = pinta(g), pinta(casa); aire = nd.distance_transform_edt(~muro); libre, (lf, lc) = nd.distance_transform_edt(veda, return_indices=True)
            parque = pinta([g for g in espacios if g.intersects(zona)])
            copa = (h >= np.where(parque, 1, MIN_ALTO)) & (u | parque) & ~muro
            k = np.nonzero((a[:, 0] > ox) & (a[:, 0] < ox + lado) & (a[:, 1] < oy) & (a[:, 1] > oy - lado))[0]
            b = np.c_[(oy - a[k, 1]).astype(int), (a[k, 0] - ox).astype(int), a[k, 2], a[k, 3]]; propios = len(b)

            def repartir(b):
                tronco = np.zeros((lado, lado), "int32"); i, j = b[:, 0].astype(int), b[:, 1].astype(int); tronco[i, j] = np.arange(1, len(b) + 1)
                d, (df, dc) = nd.distance_transform_edt(tronco == 0, return_indices=True); suyo = tronco[df, dc]
                area = np.bincount(suyo[copa & (d <= 8)], minlength=len(b) + 1)[1:]
                r = np.minimum(np.sqrt(area / np.pi) * 1.15, np.minimum(TOPE(b[:, 2]), aire[i, j] + 1)); b[:, 3] = np.where(u[i, j], np.maximum(b[:, 3], r), b[:, 3])
                return b

            def tapar(b):
                m = np.zeros((lado + 16, lado + 16), bool)
                for i, j, _, r in b:
                    i, j = int(i), int(j); m[i:i + 17, j:j + 17] |= rr <= r
                return m[8:-8, 8:-8]

            if len(b):
                b = repartir(b)
            for _ in range(4):
                falta = copa & ~tapar(b); parte = nd.convolve(falta.astype("float32"), disco, mode="constant") / disco.sum() + ((X * 7.919 + Y * 1.047) % 1).astype("float32") * 1e-3
                i, j = np.nonzero((parte > .6) & (parte == nd.maximum_filter(parte, 7)) & (libre <= 3)); alto = np.where(parque[i, j], crecio(nd.maximum_filter(h, 3)[i, j]), nd.maximum_filter(h, 3)[i, j])
                i, j = np.where(veda[i, j], lf[i, j], i), np.where(veda[i, j], lc[i, j], j); nuevos = []; lejos = np.ones((lado + 16, lado + 16), bool)
                def ocupar(i, j):
                    lejos[int(i) + 3:int(i) + 14, int(j) + 3:int(j) + 14] &= rr[3:14, 3:14] >= (4.8 if parque[int(i), int(j)] else 3)      # a menos de 3 m de un tronco no va otro; en los parques, pocos y anchos
                for q in b:
                    ocupar(q[0], q[1])
                for p in np.argsort(-alto, kind="stable"):
                    if lejos[i[p] + 8, j[p] + 8]:
                        ocupar(i[p], j[p]); nuevos.append((i[p], j[p], alto[p], min((.45 if parque[i[p], j[p]] else .25) * alto[p] + (0 if parque[i[p], j[p]] else 1), aire[i[p], j[p]] + 1)))
                if not nuevos:
                    break
                b = np.r_[b, nuevos]
            if not len(b):
                continue
            b = repartir(b); centro = (b[:, 0] >= AIRE) & (b[:, 0] < AIRE + BLOQUE) & (b[:, 1] >= AIRE) & (b[:, 1] < AIRE + BLOQUE)
            m = centro[:propios]; a[k[m], 3] = b[:propios][m, 3]
            n = b[propios:][centro[propios:]]; n = np.c_[ox + n[:, 1] + .5, oy - n[:, 0] - .5, n[:, 2], n[:, 3], np.ones(len(n)), np.zeros(len(n))]
            if len(n):
                n[:, 5] = especies(n, np.where(parque[b[propios:][centro[propios:], 0].astype(int), b[propios:][centro[propios:], 1].astype(int)], crecio(10), 10))
            suma.append(n)
    suma = np.concatenate(suma); print("en el pueblo, agregados para tapar lo que el mapa mide como copa:", len(suma), flush=True)
    return np.concatenate([a, suma])


def plaza_sarmiento(a):
    """Supuesto, por una foto de calle (ver zona.py): maitenes de 9 a 12,5 m en el borde, cada 7 m, y adentro coníferas donde el mapa da lo más alto.
    El mapa es de unos años antes: a las coníferas se les suma lo que crecieron."""
    p = poligono(next(e for e in osm if e["id"] == SARMIENTO)); shapely.prepare(p); xy = shapely.points(a[:, 0], a[:, 1])
    k = np.nonzero(shapely.contains(p, xy))[0]; fuera = np.delete(a, k, 0); a = a[k]; d = shapely.distance(xy[k], p.exterior); alta = a[:, 2] >= 14.6
    a[alta & (d > 3), 5] = np.where(azar(a[:, 0], a[:, 1], 5) < .6, PINO, CONIFERA)[alta & (d > 3)]; con = alta & (d > 3); a[con, 2] = np.clip(a[con, 2] * 1.15, 18, 26); a[con, 3] = np.maximum(a[con, 3], 4.5)
    bajo = ~con; a[bajo, 5] = np.where((d[bajo] < 14) | (azar(a[bajo, 0], a[bajo, 1], 6) < .5), MAITEN, a[bajo, 5])
    a = a[(d > 5.5) | con]; altas = a[a[:, 2] > 12.5]; quedan = [tuple(q) for q in a]; borde = p.exterior; fila = []
    hoja = borde.offset_curve(-2.7) if p.contains(borde.offset_curve(-2.7).interpolate(5)) else borde.offset_curve(2.7)
    for x, y in CANTEROS + [hoja.interpolate(s).coords[0] for s in np.arange(0, hoja.length, .5)]:
        x, y = np.floor(x) + .5, np.floor(y) + .5
        este = x > 505 and 215 < y < 300                       # sobre Sarmiento el mapa tiene claros: ahí solo donde mide copa
        if len(indice.query(Point(x, y).buffer(.3), predicate="intersects")) or este and medida(x, y, 3) < MIN_ALTO or any((x - u) ** 2 + (y - v) ** 2 < 6.6 ** 2 for u, v, *_ in fila) or (np.hypot(altas[:, 0] - x, altas[:, 1] - y) < 3.5).any():
            continue
        fila.append((x, y, 9 + 3.5 * float(azar(x, y, 7)), 5.2, 0, MAITEN))
    quedan = [q for q in quedan if all((q[0] - u) ** 2 + (q[1] - v) ** 2 > 4.5 ** 2 or q[2] > 12.5 for u, v, *_ in fila)]
    juntos = []                                                 # copas de 4 m y más: a menos de 6 m una de otra se tapan enteras, y cada una cuesta dibujarla
    for q in sorted(quedan, key=lambda q: -q[2]):
        if q[2] > 12.5 or all((q[0] - o[0]) ** 2 + (q[1] - o[1]) ** 2 > 36 for o in juntos + fila):
            juntos.append(q)
    a = np.array(juntos + fila); m = a[:, 5] == MAITEN; a[m, 2] = np.clip(a[m, 2], 8, 12.5); a[m, 3] = np.maximum(a[m, 3], 4.4)
    print("plaza Sarmiento:", len(a), "árboles,", int(m.sum()), "maitenes"); return np.concatenate([fuera, a])


def crecidos(a):
    """A los árboles de plazas y parques, la altura de hoy."""
    a = a.copy(); k = np.unique(STRtree(espacios).query(shapely.points(a[:, 0], a[:, 1]), predicate="within")[0]); a[k, 2] = crecio(a[k, 2]); return a


def arboledas(a):
    """Supuesto, por fotos de calle (ver zona.py): donde la copa es cerrada y el mapa no la trae, un árbol cada 5 m o más, de 7 a 10 m de alto y copa ancha."""
    x, y = CONIFERA_ESQUINA; a = np.concatenate([a[np.hypot(a[:, 0] - x, a[:, 1] - y) > 5], [(x, y, 19, 6, 0, CONIFERA)]]); antes = len(a)
    for g in ARBOLEDAS_POL:
        x0, y0, x1, y1 = g.bounds; X, Y = (v.ravel() for v in np.meshgrid(np.arange(np.floor(x0), x1) + .5, np.arange(np.floor(y0), y1) + .5))
        k = shapely.contains(g, shapely.points(X, Y)); X, Y = X[k], Y[k]; hay = a[(np.abs(a[:, 0] - X.mean()) < 90) & (np.abs(a[:, 1] - Y.mean()) < 90)].tolist()
        for i in np.argsort(azar(X, Y, 8), kind="stable"):
            if all((X[i] - q[0]) ** 2 + (Y[i] - q[1]) ** 2 > (5 if q[5] != CONIFERA else 6) ** 2 for q in hay) and not len(indice.query(Point(X[i], Y[i]).buffer(.3), predicate="intersects")):
                alto = 7 + 3 * float(azar(X[i], Y[i], 9)); hay.append([X[i], Y[i], alto, alto * (.46 + .14 * float(azar(X[i], Y[i], 10))), 1, ORNAMENTAL]); a = np.r_[a, [hay[-1]]]
    print("arboledas a mano:", len(a) - antes); return a


# (este, norte, alto, radio de copa, tipo). Estimados por las notas de la calle: el maitén grande de El Maitén y las coníferas detrás de la Escuela N° 5.
# Siempre en medios metros (x.5, y.5): las teselas guardan el metro entero, y si no el cuadrado de tierra queda sin su árbol
SUELTOS = [(172.5, 50.7, 6, 1.75, ORNAMENTAL), (178, 53, 6.5, 1.75, ORNAMENTAL), (184, 55.5, 6, 1.75, ORNAMENTAL),                 # los finos de 775, contra el cordón
           (278.5, 97.5, 12.5, 5.5, MAITEN), (548, 292, 21, 4, CONIFERA), (557, 297, 23, 4.2, CONIFERA), (567, 300, 20, 3.8, CONIFERA), (577, 304, 22, 4, CONIFERA),
           (611, 280, 20, 3.6, CONIFERA), (618, 289, 22, 3.8, CONIFERA),                 # las del patio de la escuela, vistas desde la esquina
           (497, 174, 6, 1.75, ORNAMENTAL), (115.6, 3.6, 11, 3, ORNAMENTAL), (121.5, -10, 11.5, 3, ORNAMENTAL), (126.1, -21, 10.5, 2.75, ORNAMENTAL),
           (368.5, 399.5, 10.5, 3.5, ORNAMENTAL), (381.5, 405.5, 11, 3.5, ORNAMENTAL),                 # los dos grandes de Parques, sobre Perito Moreno
           (635.5, 374.5, 10, 3, ORNAMENTAL), (642.5, 377.5, 10.5, 3, ORNAMENTAL),     # un serbal en 1061 y los caducos de 801, contra el cordón
           (263.5, -172.5, 8, 2.75, ORNAMENTAL), (277.5, -167.5, 8, 2.75, ORNAMENTAL),     # los dos serbales a los lados de la entrada de la Escuela 274
           (193.7, 59.6, 8, 3, ORNAMENTAL), (186.2, 56.7, 8, 3, ORNAMENTAL), (182, 55.8, 6, 2.2, ORNAMENTAL), (177.3, 54, 6, 2.2, ORNAMENTAL)]     # frente a la casa de piedra y el turquesa del 775


# El redondel de la plaza San Martín, árbol por árbol, por capturas de calle de 2016 (solo miradas): (rumbo desde el monumento, a cuántos metros,
# alto, radio de copa, tipo). Los huecos son los senderos y la vista de la torre. Especies y medidas a ojo.
PLAZA_SM = [(350, 31, 24, 4, PINO), (5, 35, 22, 4, PINO), (15, 29, 16, 5, ARAUCARIA), (20, 39, 18, 5, ARAUCARIA), (50, 41, 15, 4.5, ARAUCARIA), (57, 31, 7, 2.5, ORNAMENTAL),
            (75, 37, 23, 5, PINO), (86, 39, 24, 5, CONIFERA), (95, 37, 21, 4.5, PINO), (116, 37, 22, 5, CONIFERA), (124, 42, 20, 4.5, PINO),
            (222, 32, 17, 5.5, ARAUCARIA), (234, 39, 15, 5, ARAUCARIA), (261, 31, 14, 7, ORNAMENTAL), (275, 39, 15, 7, ORNAMENTAL),
            (302, 32, 19, 3, CONIFERA), (309, 31, 21, 3.2, CONIFERA), (318, 38, 22, 3.5, CONIFERA), (329, 32, 18, 5.5, ARAUCARIA), (337, 41, 16, 5, ARAUCARIA), (342, 28, 13, 6, ORNAMENTAL)]


def plaza_san_martin(a):
    """Adentro de los 44 m del monumento, solo los árboles de las fotos: salen los que detectó el mapa."""
    e, n = 80.4, 69.7; a = a[np.hypot(a[:, 0] - e, a[:, 1] - n) > 44]
    return np.r_[a, [(e + r * math.sin(math.radians(g)), n + r * math.cos(math.radians(g)), alto, copa, 0, tipo) for g, r, alto, copa, tipo in PLAZA_SM]]


def sueltos_a_mano(a):
    for x, y, radio in [(-116, -96, 10), (137, 61, 9), (150, 82, 6), (403.5, 285.5, 5), (388.5, 300.5, 6), (203.5, 49.4, 2.5), (163.5, 32.5, 3)]:     # el frente del 779 (sin árboles en las fotos); la esquina de San Martín y Rivadavia: vereda sin árboles grandes (estimado por las notas)
        a = a[np.hypot(a[:, 0] - x, a[:, 1] - y) > radio]
    for x, y, alto, radio, tipo in SUELTOS:
        a = np.r_[a[np.hypot(a[:, 0] - x, a[:, 1] - y) > radio], [(x, y, alto, radio, 0, tipo)]]
    return a


# Árboles de vereda que se vieron en una foto y no son como los demás: el más cercano a cada punto pasa a ser ese. Lugar y medidas, a ojo.
# 1261 San Martín: un pino cónico y un serbal (va el árbol común, chico). Esquina de enfrente: caducos altos detrás del cerco vivo, no coníferas
PUNTUALES = [(199, 76.5, 9, 2, ORNAMENTAL, 1),      # el de Registro Civil
             (2.5, -14.5, 17, 4, ARAUCARIA, 0), (-1.5, -8.5, 15, 3.6, ARAUCARIA, 0), (12.5, -9.5, 16, 3.8, ARAUCARIA, 0),     # las de Parques, en la esquina
             (733.5, 288.5, 8, 1.5, CONIFERA, 0), (742.5, 292.5, 6, 1.75, ORNAMENTAL, 1), (497, 174, 6, 1.75, ORNAMENTAL, 1),
             *[(x, y, h, 3, ORNAMENTAL, 1) for x, y, h in ((783.5, 289.5, 12), (791.5, 298.5, 11), (801.5, 295.5, 12), (795.5, 288.5, 11), (813.5, 300.5, 11.5), (825.5, 305.5, 12))]]


def puntuales(a):
    a = a.copy()
    for x, y, alto, copa, tipo, podado in PUNTUALES:
        d = np.hypot(a[:, 0] - x, a[:, 1] - y); i = int(d.argmin())
        if d[i] < 3:
            a[i, 2:4] = alto, copa; a[i, 5:7] = tipo, podado
        else:
            print("sin árbol cerca de", (x, y))
    return a


def tipo_osm(t, alto):
    s = " ".join(str(v) for k, v in t.items() if "species" in k or k in ("genus", "taxon")).lower()
    if "populus" in s:
        return ALAMO
    if "pinus" in s or t.get("leaf_type") == "needleleaved":
        return PINO
    return ORNAMENTAL


def arbolar():
    """Todos menos los de vereda. Tarda unos minutos."""
    bloques = [(c, f) for f in range(0, Y1 - Y0, BLOQUE) for c in range(0, X1 - X0, BLOQUE)]
    with ThreadPoolExecutor(HILOS) as hilos:
        crudos = list(hilos.map(lambda b: bloque(*b), bloques))
        limpios = list(hilos.map(lambda b: despejar(*b[0], b[1]), zip(bloques, crudos)))
    a = np.concatenate([l[0] for l in limpios])
    print("máximos locales", int(sum((c[:, 4] == 0).sum() for c in crudos)), "| relleno", int(sum(c[:, 4].sum() for c in crudos)), "| corridos al borde de calle o casa", sum(l[1] for l in limpios),
          "| quitados por caer en calle, casa o arroyo", sum(l[2] for l in limpios), flush=True)
    # En el pueblo los árboles están sueltos: el relleno a menos de 8 m de uno detectado es parte de la misma copa
    u = en(urbano, a[:, 0], a[:, 1]); q = np.nonzero(u & (a[:, 4] == 1))[0]
    cerca = cKDTree(a[u & (a[:, 4] == 0), :2]).query(a[q, :2], distance_upper_bound=8)[0] < 8
    a = np.delete(a, q[cerca], 0)
    tipo = especies(a)

    # ---------- OpenStreetMap: manda sobre la posición y la especie
    def libre(x, y):
        return not len(indice.query(Point(x, y).buffer(.3), predicate="intersects"))

    arbol = cKDTree(a[:, :2]); vivos = np.ones(len(a), bool); nuevos, sueltos, filas, reusados = [], 0, 0, 0
    for e in osm:
        t = e.get("tags", {})
        if t.get("natural") == "tree" and "lat" in e:
            x, y = A_LOCAL.transform(e["lon"], e["lat"])
            if not (X0 < x < X1 and Y0 < y < Y1):
                continue
            k = [q for q in arbol.query_ball_point((x, y), 4) if vivos[q]]
            alto, r = (a[k, 2].max(), a[k, 3].max()) if k else (medida(x, y), 1.75)
            alto = alto if alto >= MIN_ALTO else 6
            try:
                alto = float(t["height"])
            except (KeyError, ValueError):
                pass
            if libre(x, y):
                vivos[k] = False; reusados += bool(k); sueltos += 1
                nuevos.append((x, y, alto, r, 0, tipo_osm(t, alto)))
        elif t.get("natural") == "tree_row":
            l = LineString(linea(e["geometry"])).intersection(box(X0, Y0, X1, Y1))
            if l.is_empty or l.length < 2:
                continue
            ps = [l.interpolate(d) for d in np.arange(0, l.length, 1)]
            k = np.unique(np.concatenate([arbol.query_ball_point((p.x, p.y), 3.5) for p in ps]).astype(int)); k = k[vivos[k]]
            es = tipo_osm(t, 0); tipo[k] = es; filas += len(k)
            alto, r = (np.median(a[k, 2]), min(3.0, np.median(a[k, 3]))) if len(k) else (6, 1.75)
            puestos = [tuple(a[q, :2]) for q in k]
            for d in np.arange(0, l.length, 5):          # huecos de la cortina: un árbol cada 5 m (supuesto)
                p = l.interpolate(d)
                if all((p.x - u) ** 2 + (p.y - v) ** 2 > 4.5 ** 2 for u, v in puestos) and libre(p.x, p.y):
                    m = medida(p.x, p.y); puestos.append((p.x, p.y)); filas += 1; nuevos.append((p.x, p.y, m if m >= MIN_ALTO else alto, r, 0, es))
    a = np.c_[a, tipo][vivos]
    nuevos = np.array(nuevos)
    a = np.concatenate([a, nuevos])
    print(f"de OSM: {sueltos} árboles sueltos ({reusados} ya detectados) y {filas} en cortinas; agregados {len(nuevos)}", flush=True)

    # Los que quedaron encimados al correrlos (menos de 2 m): queda el más alto; ante empate, el de OSM
    a[:, 0], a[:, 1] = np.floor(a[:, 0]) + .5, np.floor(a[:, 1]) + .5
    a = a[(a[:, 0] > X0) & (a[:, 0] < X1) & (a[:, 1] > Y0) & (a[:, 1] < Y1)]
    pares = cKDTree(a[:, :2]).query_pairs(1.9, output_type="ndarray")
    peor = np.where(a[pares[:, 0], 2] > a[pares[:, 1], 2], pares[:, 1], pares[:, 0])
    a = np.delete(a, np.unique(peor), 0)

    # Agua: el espejo de cada lago llega hasta donde el terreno sube de su cota. Y de nuevo casas y calles, ya redondeado.
    def en_falta(a):
        puntos = shapely.points(a[:, 0], a[:, 1]); suelo = altura(a[:, 0], a[:, 1]); fuera = np.zeros(len(a), bool)
        for g, cota in lagos:
            o0, s0, e0, n0 = g.bounds
            k = np.nonzero((suelo < cota + .3) & (a[:, 0] > o0) & (a[:, 0] < e0) & (a[:, 1] > s0) & (a[:, 1] < n0))[0]
            shapely.prepare(g); fuera[k] |= shapely.contains(g, puntos[k])
        fuera[np.unique(indice.query(puntos, predicate="intersects")[0])] = True
        return fuera
    fuera = en_falta(a); a = a[~fuera]
    print("en el agua, encimados o pisando algo:", len(np.unique(peor)) + int(fuera.sum()))
    a = arboledas(plaza_sarmiento(cerrar(crecidos(a)))); return a[~en_falta(a)]


if __name__ == "__main__":      # con "veredas" como argumento, rehace solo los de vereda sobre lo que dejó la corrida anterior
    if sys.argv[1:] == ["veredas"]:
        a = np.load(CRUDO / "arboles_base.npy")
    else:
        a = arbolar(); np.save(CRUDO / "arboles_base.npy", a)
    a = sin_coniferas(plaza_san_martin(sueltos_a_mano(a)), centro, edificios, [pol(q) for q in centro["asfalto"]], espacios, (CONIFERA, PINO), ORNAMENTAL, azar)
    a = de_vereda(a, centro, prohibido, edificios + galerias + [p for _, p in faltantes()], puertas, postes_xy, azar, ORNAMENTAL, CIRUELO)
    ciudad = en(urbano, a[:, 0], a[:, 1]); q = np.nonzero(ciudad & (a[:, 5] == PINO))[0]; ciudad[q[np.unique(pinares.query(shapely.points(a[q, :2]), predicate="within")[0])]] = False      # los pinares plantados no se podan
    a = urbanos(a, centro, ciudad, espacios, [pol(q) for q in mundo["rios"]], edificios + galerias + [p for _, p in faltantes()], range(10), azar)
    # ---------- en la montaña, el doble de altos: el mapa de copas (1 m, de satélite) aplana los árboles grandes, y el monte real es mucho más alto.
    # Lo pidió el usuario, que vive ahí. Crece de a poco en los primeros metros fuera de los barrios, y las copas ensanchan menos que lo que suben
    crece = np.clip((en(nd.distance_transform_edt(~urbano) * G, a[:, 0], a[:, 1]) - 30) / 120, 0, 1)
    a[:, 2] = np.maximum(a[:, 2], np.minimum(a[:, 2] * (1 + crece), MONTE_TOPE)); a[:, 3] = np.minimum(a[:, 3] * (1 + .45 * crece), np.maximum(a[:, 3], 7.75))
    print("monte: con la altura al doble", int((crece == 1).sum()), "| a medio crecer", int(((crece > 0) & (crece < 1)).sum()), "| altura mediana", round(float(np.median(a[crece == 1, 2])), 1))
    dibujados = json.loads((CRUDO / "edificios.json").read_text(encoding="utf-8"))["edificios"]
    casas_todas = edificios + [p for _, p in faltantes()] + [Polygon(np.array(e["anillos"][0]).reshape(-1, 2) + (ox, oy)).buffer(0) for e in dibujados]
    a = puntuales(separar(a, centro, casas_todas, prohibido, puertas, postes_xy, dibujados)); puntos = shapely.points(a[:, 0], a[:, 1])

    # los troncos que quedaron en una dársena (DARSENAS, zona.py) se sacan: corridos atrás del cordón caían sobre la baldosa, sin su cuadrado de tierra
    q = shapely.contains(shapely.union_all([Polygon(d).buffer(.4) for d in DARSENAS]), puntos); a = a[~q]; puntos = puntos[~q]
    print("sacados de una dársena:", int(q.sum()))

    # ---------- teselas: ver el formato en app/src/arboles.ts
    x, y, alto, copa, tipo, podado = a[:, 0], a[:, 1], np.clip(np.round(a[:, 2] * 2), 1, 127) + 128 * a[:, 4], np.clip(np.round(a[:, 3] * 4), 1, 31), a[:, 5].astype(int), a[:, 6].astype(int)
    e, s = (x - X0).astype(int), (Y1 - y).astype(int)      # metros al este y al sur de la esquina noroeste
    C = TESELA // CELDA
    clave = np.lexsort((e % CELDA, s % CELDA, e // CELDA, s // CELDA, e // TESELA, s // TESELA))
    e, s, alto, copa, tipo, podado = (v[clave] for v in (e, s, alto, copa, tipo, podado))
    t = (s // TESELA) * 1000 + e // TESELA
    destino = SALIDA / "arboles"
    if destino.exists():
        shutil.rmtree(destino)
    destino.mkdir()
    teselas, peso = {}, 0
    nums, desde = np.unique(t, return_index=True)
    for k, i0, i1 in zip(nums, desde, [*desde[1:], len(t)]):
        q = slice(i0, i1)
        celda = (s[q] % TESELA) // CELDA * C + (e[q] % TESELA) // CELDA
        por_celda = np.bincount(celda, minlength=C * C); assert por_celda.max() < 256
        crudo = b"".join(v.astype("u1").tobytes() for v in (por_celda, e[q] % CELDA + (tipo[q] >> 3 << 5) + 128 * podado[q], s[q] % CELDA, alto[q], copa[q] * 8 + (tipo[q] & 7)))
        z = zlib.compress(crudo, 9); peso += len(z)
        nombre = f"{k % 1000}_{k // 1000}"; teselas[nombre] = int(i1 - i0)
        (destino / f"{nombre}.bin").write_bytes(z)
    (destino / "indice.json").write_text(json.dumps(dict(lado=TESELA, celda=CELDA, tipos=TIPOS, teselas=teselas), separators=(",", ":")), encoding="utf-8")

    def contar(nombre, m):
        print(f"{nombre}: {int(m.sum())} árboles ({int((a[m, 4] == 0).sum())} detectados, {int(a[m, 4].sum())} de relleno) |", ", ".join(f"{TIPOS[i]} {n}" for i, n in enumerate(np.bincount(a[m, 5].astype(int), minlength=len(TIPOS)))),
              "| altura mediana", round(float(np.median(a[m, 2])), 1))
    contar("centro (13 manzanas)", shapely.contains(manzanas, puntos))
    contar("pueblo", en(pueblo, a[:, 0], a[:, 1])); print("  pueblo:", round(pueblo.sum() * G * G / 1e6, 1), "km2")
    contar("zona completa", np.ones(len(a), bool))
    print(len(teselas), "teselas,", round(peso / 1e6, 1), "MB | la más pesada", max(teselas.values()), "árboles")
    np.save(CRUDO / "arboles.npy", a)
    ediciones.avisar("árbol", ediciones.sin_duenio("arbol", {t: np.c_[np.floor(a[a[:, 5] == i, 0] - X0) + X0 + .5, Y1 - np.floor(Y1 - a[a[:, 5] == i, 1]) - .5] for i, t in enumerate(TIPOS)} if ediciones.EDICIONES["cosas"] else {}))
