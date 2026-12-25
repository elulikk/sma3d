"""Cauce de los arroyos del pueblo -> datos/arroyos.json. Se corre después de 5_centro.py (usa sus manzanas); después de este, 15_puentes.py.

- Trazado: OpenStreetMap. El ancho del Pocahullo sale de su contorno mapeado; el de los otros es un supuesto (ANCHO).
- Nivel del agua y profundidad del cauce: estimados. El relieve es de 30 m y no ve el cauce, así que se hunde a partir de las orillas,
  con el agua siempre bajando (4_hornear.py ya corrigió las lomas falsas del relieve).
- Puentes: donde el cauce cruza una calle con sus veredas, y las pasarelas peatonales de OSM.
Cada estación (cada 2 m, aguas abajo): este, norte de la orilla izquierda; este, norte de la derecha; altura de cada orilla; agua.
"""
import json
import numpy as np
import shapely
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import linemerge, unary_union
from scipy import ndimage as nd
from lector_osm import *

ANCHO = 5.4                     # de orilla a orilla, donde OSM no trae el contorno (supuesto)
CADA, BAJO, HONDO = 2.0, 1.05, 2.6      # metros entre estaciones; del borde al agua, lo normal y lo máximo
VEREDA = 3.15

mundo = json.loads((SALIDA / "mundo.json").read_text(encoding="utf-8")); N, PASO = mundo["n"], mundo["paso"]
indice = json.loads((CRUDO / "centro.json").read_text(encoding="utf-8"))
h = np.fromfile(SALIDA / "terreno.bin", "<u2").reshape(N, N) / 20
osm = {e["id"]: e for e in leer() if e["type"] == "way"}


def altura(x, y):
    """Mismo cálculo que Relieve.altura en la app."""
    u, v = (np.asarray(x) - X0) / PASO, (Y1 - np.asarray(y)) / PASO
    i, j = np.floor(u).astype(int), np.floor(v).astype(int); a, b = u - i, v - j
    no, ne, so, se = h[j, i], h[j, i + 1], h[j + 1, i], h[j + 1, i + 1]
    return np.where(a + b <= 1, no + a * (ne - no) + b * (so - no), se + (1 - a) * (so - se) + (1 - b) * (ne - se))


def bajando(v):
    """La curva que nunca sube más parecida a v (regresión isotónica)."""
    g = []
    for x in v:
        g.append([x, 1])
        while len(g) > 1 and g[-2][0] < g[-1][0]:
            (a, n), (b, m) = g[-2], g.pop(); g[-1] = [(a * n + b * m) / (n + m), n + m]
    return np.concatenate([np.full(n, a) for a, n in g])


def libre(p, v, tope=16):
    """Metros que hay desde el eje hacia un lado antes de una casa (3 m de aire) o de una calle que no lo cruza (1,5 m)."""
    import importlib; q = importlib.import_module("15_puentes"); casas = [e.buffer(3) for e in q.edificios]; ejes = [(LineString(np.reshape(l, (-1, 2))), a / 2 + 1.5, k) for t, a, k, l, *_ in mundo["vias"] if t < 2]
    hilo = LineString(p); cerca = hilo.buffer(tope + 8); casas = [e for e in casas if e.intersects(cerca)]; ejes = [q for q in ejes if q[0].intersects(cerca)]; cruces = [(k, l.intersection(hilo)) for l, _, k in ejes if l.intersects(hilo)]
    sale = []
    for a, d in zip(p, v):
        rayo = LineString([a, a + d * tope]); m = tope
        for g in casas + [l.buffer(w) for l, w, k in ejes if not any(x.distance(Point(a)) < 25 and (l.distance(x) < .5 or k and k == j) for j, x in cruces)]:
            c = rayo.intersection(g)
            if not c.is_empty: m = min(m, c.distance(Point(a)))
        sale.append(m)
    return np.array(sale)


aros = lambda a: [np.reshape(r, (-1, 2)) for r in a]
mapeado = unary_union([Polygon(a[0], a[1:]).buffer(0) for a in map(aros, mundo["rios"])]).buffer(.6)
manzanas = [Polygon(np.reshape(a, (-1, 2))).buffer(0) for a in indice["manzanas"]]; manzanas = [m for m in manzanas if m.area > 400]
veredas = unary_union([m.difference(m.buffer(-VEREDA)) for m in manzanas])
calles = unary_union([LineString(np.reshape(p, (-1, 2))).buffer(a / 2, cap_style="flat") for t, a, _, p, *_ in mundo["vias"] if t < 2 and a >= 3.9])

salida, huecos, puentes, pasarelas = [], [], [], []
for nombre, ids in CAUCES.items():
    eje = np.concatenate([np.array(linea(osm[i]["geometry"]))[(k > 0):] for k, i in enumerate(ids)])
    l = LineString(eje); s = np.linspace(0, l.length, int(l.length / CADA) + 1)
    p = np.array([l.interpolate(d).coords[0] for d in s])
    p = np.column_stack([nd.gaussian_filter1d(p[:, k], 1.6, mode="nearest") for k in (0, 1)])       # sin quiebres
    t = np.gradient(p, axis=0); t = np.column_stack([nd.gaussian_filter1d(t[:, k], 1.6) for k in (0, 1)]); t /= np.linalg.norm(t, axis=1)[:, None]
    n = np.column_stack([-t[:, 1], t[:, 0]])             # hacia la izquierda, mirando aguas abajo
    r = np.random.default_rng(len(nombre)); vaiven = nd.gaussian_filter1d(r.normal(size=(len(p), 2)), 5, axis=0); vaiven /= vaiven.std()
    lados = np.full((len(p), 2), ANCHO / 2) + vaiven * .35
    for k, (q, v) in enumerate(zip(p, n)):
        if mapeado.contains(Point(q)):
            for e, sg in enumerate((1, -1)):
                c = LineString([q, q + v * sg * 11]).intersection(mapeado)
                c = min(getattr(c, "geoms", [c]), key=lambda g: g.distance(Point(q)))
                lados[k, e] = c.length
    if nombre in ANCHO_VISTO_ARROYO:       # más ancho, sin comerse casas ni calles: lo que no entra de un lado va del otro
        total = np.interp(p[:, 0], *zip(*ANCHO_VISTO_ARROYO[nombre])) + vaiven.sum(1) * .6; hay = np.column_stack([libre(p, n * sg) for sg in (1, -1)]); hay = np.maximum(nd.minimum_filter1d(hay, 5, axis=0), 1.8)
        a = np.minimum(total / 2, hay[:, 0]); b = np.minimum(total - a, hay[:, 1]); a = np.minimum(total - b, hay[:, 0])
        lados = np.column_stack([nd.gaussian_filter1d(q, 4) for q in (a, b)]); print("  de orilla a orilla", np.percentile(lados.sum(1), [5, 50, 95]).round(1))
    else:
        lados = np.column_stack([nd.gaussian_filter1d(lados[:, k], 1.5) for k in (0, 1)]).clip(1.6, 8)
    izq, der = p + n * lados[:, :1], p - n * lados[:, 1:]
    if nombre == "Arroyo Pocahullo":        # termina donde la orilla llega al lago
        lago = min((g for g in mundo["lagos"] if g["nombre"]), key=lambda g: min(Polygon(a[0]).distance(Point(p[-1])) for a in map(aros, g["area"])))
        bajo = np.nonzero(np.minimum(altura(*izq.T), altura(*der.T)) < lago["cota"] + .5)[0]; q = int(bajo[0]) if len(bajo) else len(p)
        print("llega al", lago["nombre"], "en la estación", q, "de", len(p)); p, s, izq, der, lados = p[:q], s[:q], izq[:q], der[:q], lados[:q]
    zi, zd = altura(*izq.T), altura(*der.T); borde = np.minimum(zi, zd)
    mas = MAS_HONDO.get(nombre, 0); agua = bajando(nd.gaussian_filter1d(borde, 6) - BAJO - mas)
    agua = nd.gaussian_filter1d(np.clip(agua, borde - HONDO - mas, borde - .55 - mas), 4); agua = np.minimum(agua, borde - .4)
    if nombre == "Arroyo Pocahullo":
        principal = (p, agua)
        agua = np.maximum(agua, lago["cota"])
    else:                        # el afluente llega a la altura del que lo recibe
        d = np.linalg.norm(principal[0] - p[-1], axis=1); meta = principal[1][d.argmin()]; f = np.clip((s - s[-1] + 30) / 30, 0, 1)
        agua = agua * (1 - f) + meta * f
    agua = np.minimum.accumulate(agua)       # nunca sube
    print(nombre, round(l.length), "m | ancho", np.percentile(lados.sum(1), [5, 50, 95]).round(1), "| borde a agua", np.percentile(borde - agua, [0, 5, 50, 95, 100]).round(2),
          "| cae", round(agua[0] - agua[-1], 1), "| sube en total", round(np.diff(agua).clip(0).sum(), 2))
    franja = unary_union([Polygon([izq[k], izq[k + 1], der[k + 1], der[k]]).buffer(0) for k in range(len(p) - 1)]).buffer(.01)
    salida.append({"nombre": nombre, "e": np.column_stack([izq, der, zi, zd, agua]).round(2).ravel().tolist(), "franja": franja, "p": p, "agua": agua})

cauce = unary_union([c["franja"] for c in salida])
tapado = unary_union([calles, veredas]).buffer(.4).buffer(-.4)
anillo = lambda a: [round(v, 2) for q in a.coords[:-1] for v in q]
for g in partes(cauce.intersection(tapado)):
    if g.area < 4:
        continue
    puentes.append(g)
hueco = cauce.difference(unary_union(puentes))
hueco = [g for g in partes(hueco) if g.area > 6]


def nivel(x, y):
    c = min(salida, key=lambda c: np.hypot(*(c["p"] - (x, y)).T).min()); return float(c["agua"][np.hypot(*(c["p"] - (x, y)).T).argmin()])


tableros = []
for g in puentes:
    g = g.simplify(.05); g = max(partes(g), key=lambda q: q.area)
    libres = g.exterior.difference(cauce.boundary.buffer(.25))            # los costados que miran al agua
    libres = shapely.line_merge(libres) if libres.geom_type != "LineString" else libres
    lados = [anillo_ for anillo_ in ([round(v, 2) for q in l.simplify(.1).coords for v in q] for l in getattr(libres, "geoms", [libres]) if l.geom_type == "LineString" and l.length > 1.5)]
    tris = [[round(v, 2) for q in t.exterior.coords[:3] for v in q] for t in shapely.constrained_delaunay_triangles(g).geoms]
    tableros.append({"piso": [v for t in tris for v in t], "lados": lados, "vereda": g.intersection(veredas).area > .15 * g.area})
for e in osm.values():
    t = e.get("tags", {})
    if t.get("bridge") == "yes" and t.get("highway") in ("footway", "path", "cycleway"):
        l = LineString(linea(e["geometry"]))
        if l.length < 60 and l.intersects(cauce) and l.intersection(cauce).difference(unary_union(puentes)).length > 2:
            dentro = l.intersection(cauce); a, b = Point(l.coords[0]), Point(l.coords[-1])
            pasarelas.append([round(v, 2) for v in (a.x, a.y, b.x, b.y)] + [float(t.get("width", 2)), round(float(altura(a.x, a.y)), 2), round(float(altura(b.x, b.y)), 2)])
casas = [poligono(e) for e in osm.values() if "building" in e.get("tags", {})]
print("puentes", len(tableros), "| pasarelas", len(pasarelas), "| huecos", len(hueco), "| casas pisadas", sum(c.intersection(cauce).area > 1 for c in casas if not c.is_empty))
(SALIDA / "arroyos.json").write_text(json.dumps({"cauces": [{k: c[k] for k in ("nombre", "e")} for c in salida],
    "huecos": [[anillo(a) for a in [g.exterior, *g.interiors]] for g in hueco], "puentes": tableros, "pasarelas": pasarelas}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(round((SALIDA / "arroyos.json").stat().st_size / 1e3), "kB")
