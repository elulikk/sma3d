"""La orilla de un lago, para que la malla de 20 m la dibuje lisa y no en dientes de sierra.

La costa se ve donde el terreno cruza la cota del agua. Con un escalón parejo (un poco arriba en tierra, tres metros abajo en el agua) ese cruce salta de celda en
celda. Acá se acomodan solo los puntos pegados a la costa: en cada lado de triángulo que la cruza, lo que asoma una punta y lo que se hunde la otra guardan la
proporción de sus distancias a la costa de verdad, y el cruce cae justo ahí. Se mueve sobre todo el fondo, que no se ve; la tierra, poco, y casi nada donde hay algo apoyado.
Lo usa 4_hornear.py. Para ponérselo a un terreno.bin ya hecho: `python herramientas/costa.py` y después `node herramientas/comprimir-terreno.mjs`."""
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve
from shapely import contains_xy, distance, points

LADOS = ((0, 1), (1, 0), (1, -1))       # los de los triángulos del terreno: este, sur y la diagonal de NE a SO
FIRME, SUELTA, FONDO = 12, .25, .02     # cuánto se resiste a moverse la tierra con algo encima, la demás y el fondo


def a_la_costa(lago, x0, y1, paso, n, hasta=120):
    """Metros de cada punto de la malla a la costa: positivo en tierra, negativo en el agua. En tierra, más lejos que `hasta`, infinito."""
    a, b, c, d = lago.bounds; i0, i1 = [int(np.clip(v, 0, n)) for v in ((a - hasta - x0) // paso, (c + hasta - x0) // paso + 2)]; j0, j1 = [int(np.clip(v, 0, n)) for v in ((y1 - d - hasta) // paso, (y1 - b + hasta) // paso + 2)]
    X, Y = np.meshgrid(x0 + np.arange(i0, i1) * paso, y1 - np.arange(j0, j1) * paso); s = np.full((n, n), np.inf)
    v = distance(points(X, Y), lago.boundary); s[j0:j1, i0:i1] = np.where(contains_xy(lago, X, Y), -v, np.where(v < hasta, v, np.inf)); return s


def alisar(h, s, cota, firme=None, clavado=None):
    """Devuelve el relieve con la costa en su lugar. `s`: lo que da a_la_costa. `firme`: los puntos con algo apoyado encima. `clavado`: los que no se tocan."""
    n = len(h); tierra = s > 0; a, b = [], []
    for dj, di in LADOS:
        j, i = np.mgrid[0:n - dj, max(0, -di):n - max(0, di)]; p, q = (j * n + i).ravel(), ((j + dj) * n + i + di).ravel()
        cruza = (tierra.flat[p] != tierra.flat[q]) & np.isfinite(s.flat[p]) & np.isfinite(s.flat[q]); p, q = p[cruza], q[cruza]; t = tierra.flat[p]; a.append(np.where(t, p, q)); b.append(np.where(t, q, p))
    a, b = np.concatenate(a), np.concatenate(b); cuales, k = np.unique(np.concatenate([a, b]), return_inverse=True); A, B = k[:len(a)], k[len(a):]; m = len(cuales)
    # En logaritmos la proporción es una resta: cuadrados mínimos entre cumplirla en cada lado y no apartarse de lo que había
    razon = np.log(np.maximum(-s.flat[b], .6) / np.maximum(s.flat[a], .6)); era = np.log(np.maximum(np.abs(h.flat[cuales] - cota), .4)); t = tierra.flat[cuales]
    quieta = np.clip((np.exp(era) - 2) / 4, 0, 1)      # una barranca tampoco se mueve: ahí se acomoda el fondo
    if firme is not None: quieta = np.maximum(quieta, firme.flat[cuales])
    ata = np.where(t, SUELTA + (FIRME - SUELTA) * quieta, FONDO); era_z = np.abs(h.flat[cuales] - cota)
    if clavado is not None: fijo = clavado.flat[cuales]; ata = np.where(fijo, 1e4, ata); era = np.where(fijo, np.log(np.maximum(era_z, .05)), era)
    u = np.ones(len(A))
    M = coo_matrix((np.concatenate([u, u, -u, -u, ata]), (np.concatenate([A, B, A, B, np.arange(m)]), np.concatenate([A, B, B, A, np.arange(m)]))), (m, m)).tocsc()
    v = np.exp(spsolve(M, ata * era + np.bincount(B, razon, m) - np.bincount(A, razon, m)))
    sale = h.copy(); sale.flat[cuales] = cota + np.where(t, np.maximum(v, .15), -np.clip(v, .15, 45))
    return sale if clavado is None else np.where(clavado, h, sale)


def con_algo(forma, x0, y1, paso, n):
    """Los puntos de la malla que sostienen algo de esos polígonos o líneas (shapely)."""
    from rasterio.features import rasterize
    from rasterio.transform import from_origin
    m = rasterize([(g, 1) for g in forma if not g.is_empty], (n - 1, n - 1), transform=from_origin(x0, y1, paso, paso), all_touched=True).astype(bool); f = np.zeros((n, n), bool)
    for j in (0, 1):
        for i in (0, 1): f[j:n - 1 + j, i:n - 1 + i] |= m
    return f


def ya_hecho(h, x0, y1, paso):
    """Los puntos que sostienen lo que ya se horneó con ese relieve: las veredas y los edificios de los cuadrados, y los arroyos. Quedan como están."""
    import json
    from zona import SALIDA
    n = len(h); f = np.zeros((n, n), bool)
    def marca(x, y):
        u, v = (np.asarray(x) - x0) / paso, (y1 - np.asarray(y)) / paso; i, j = np.floor(u).astype(int), np.floor(v).astype(int); arriba = (u - i) + (v - j) <= 1
        f[j, i + 1] = f[j + 1, i] = True; f[j[arriba], i[arriba]] = True; f[j[~arriba] + 1, i[~arriba] + 1] = True      # las tres puntas de su triángulo
    for c in (SALIDA / "chunks").glob("*_*.json"):
        c = json.loads(c.read_text(encoding="utf-8")); ex, ey = c["origen"]
        for v in [v["v"] for v in c["veredas"]] + [c.get(k, []) for k in ("cordon", "pasto", "lote", "cebra", "umbria")]: q = np.array(v, float).reshape(-1, 3); marca(q[:, 0] + ex, q[:, 1] + ey)
        for e in c["edificios"]: q = np.array(e["anillos"][0], float).reshape(-1, 2); marca(q[:, 0] + ex, q[:, 1] + ey)
    for a in json.loads((SALIDA / "arroyos.json").read_text(encoding="utf-8"))["cauces"]: q = np.array(a["e"]).reshape(-1, 7); marca(q[:, 0], q[:, 1]); marca(q[:, 2], q[:, 3])
    return f


def lacar(osm):
    from lector_osm import poligono
    return max((poligono(e) for e in osm if e.get("tags", {}).get("name") == "Lago Lácar" and e["tags"].get("natural") == "water"), key=lambda p: p.area)


def apoyados(osm):
    """Edificios y calles de OpenStreetMap, con lugar para la vereda al lado."""
    from lector_osm import LineString, linea, poligono
    calles = ("primary", "secondary", "tertiary", "residential", "unclassified", "service", "pedestrian")
    for e in osm:
        t = e.get("tags", {})
        if e["type"] == "way" and "building" in t: yield poligono(e)
        elif e["type"] == "way" and t.get("highway") in calles: yield LineString(linea(e["geometry"])).buffer(14)


if __name__ == "__main__":
    from lector_osm import SALIDA, X0, Y1, leer
    osm = leer(); f = SALIDA / "terreno.bin"; N = 1201; h = np.fromfile(f, "<u2").reshape(N, N) / 20
    q = alisar(h, a_la_costa(lacar(osm), X0, Y1, 20, N), 641, con_algo(apoyados(osm), X0, Y1, 20, N), ya_hecho(h, X0, Y1, 20))
    print("puntos movidos", int((np.abs(q - h) > .05).sum())); (q * 20).round().astype("<u2").tofile(f)
