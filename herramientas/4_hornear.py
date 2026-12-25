"""Convierte datos/crudo en lo que carga la web: app/public/datos/{terreno.bin,satelite.jpg,satelite-chico.webp,mundo.json}.

Después hay que correr `node herramientas/comprimir-terreno.mjs`, que hace terreno.z: es lo que baja la app."""
import json, numpy as np
from PIL import Image, ImageFilter
from rasterio.features import rasterize
from rasterio.transform import from_origin
from scipy import ndimage as nd
from shapely.geometry import LineString, box
from shapely import STRtree
from lector_osm import *
from superficies import clasificar
from llanos import aplanar
from costa import a_la_costa, alisar, apoyados, con_algo, lacar

PASO, N = 20, 1201
h = np.load(CRUDO / "elevacion.npy").astype("float64")
osm = leer()
AREA = box(X0, Y0, X1, Y1)
malla = from_origin(X0 - PASO / 2, Y1 + PASO / 2, PASO, PASO)

def anillos(p):
    return [[round(v, 1) for xy in a.coords[:-1] for v in xy] for a in [p.exterior, *p.interiors]]

# El modelo de elevación incluye techos y copas: en lo llano se quitan, en la montaña se deja como está.
gy, gx = np.gradient(nd.gaussian_filter(h, 3), PASO)
llano = nd.gaussian_filter((np.hypot(gx, gy) < 0.10).astype(float), 2)
suelo = nd.gaussian_filter(nd.grey_opening(h, size=5), 1.8)
h = h * (1 - llano) + suelo * llano

# Agua: los lagos son planos a su cota; los ríos se pintan sobre el terreno.
lagos, rios = [], []
for e in osm:
    t = e.get("tags", {})
    if t.get("natural") != "water":
        continue
    g = poligono(e).intersection(AREA)
    if g.is_empty:
        continue
    if t.get("water") in ("river", "stream", "canal", "ditch"):
        rios += [anillos(p.simplify(1)) for p in partes(g)]
    elif g.area > 4000:
        m = rasterize([(g, 1)], (N, N), transform=malla, all_touched=g.area < 50000).astype(bool)
        if not m.any():
            continue
        cota = round(float(np.median(np.load(CRUDO / "elevacion.npy")[m])), 2)
        orilla = nd.binary_dilation(m, iterations=3) & ~m
        h[orilla] = np.maximum(h[orilla], cota + 0.4)
        prof = nd.distance_transform_edt(m) * PASO
        h[m] = cota - np.minimum(0.5 + prof[m] * 0.12, 60)
        lagos.append({"nombre": t.get("name", ""), "cota": cota,
                      "area": [anillos(p) for p in partes(g.buffer(25).simplify(4))]})
        print("lago", t.get("name"), cota, round(g.area / 1e6, 2), "km2")

h = aplanar(h, X0, Y1, PASO)

# Los arroyos del pueblo tienen que bajar siempre. El relieve de origen es de 30 m e incluye copas y puentes: deja lomas falsas
# en el cauce. Se corrige la altura cerca de cada uno, cada vez menos hasta 90 m, con el perfil más parecido que nunca sube.
def bajando(v):
    g = []
    for x in v:
        g.append([x, 1])
        while len(g) > 1 and g[-2][0] < g[-1][0]:
            (a, n), (b, m) = g[-2], g.pop(); g[-1] = [(a * n + b * m) / (n + m), n + m]
    return np.concatenate([np.full(n, a) for a, n in g])

vias_agua = {e["id"]: e for e in osm if e["type"] == "way" and "waterway" in e.get("tags", {})}
antes = h.copy()
for vuelta in range(12):
    for cauce in CAUCES.values():
        c = LineString(np.concatenate([linea(vias_agua[i]["geometry"])[(k > 0):] for k, i in enumerate(cauce)]))
        s = np.arange(0, c.length, 5); q = np.array([c.interpolate(d).coords[0] for d in s])
        gi, gj = (q[:, 0] - X0) / PASO, (Y1 - q[:, 1]) / PASO
        z = nd.map_coordinates(h, [gj, gi], order=1); falta = nd.gaussian_filter1d(bajando(nd.gaussian_filter1d(z, 6)), 6) - z
        j0, j1, i0, i1 = int(gj.min()) - 6, int(gj.max()) + 7, int(gi.min()) - 6, int(gi.max()) + 7
        jj, ii = np.mgrid[j0:j1, i0:i1]; d2 = ((jj[..., None] - gj) ** 2 + (ii[..., None] - gi) ** 2) * PASO ** 2
        w = np.exp(-d2 / (2 * 25 ** 2)); peso = np.exp(-d2.min(-1) / (2 * 36 ** 2)) * (d2.min(-1) < 90 ** 2)
        h[j0:j1, i0:i1] += (w * falta).sum(-1) / np.maximum(w.sum(-1), 1e-9) * peso
    if vuelta in (0, 11):
        print("cauces, vuelta", vuelta, "| corrección máxima", np.abs(h - antes).max().round(2), "| puntos movidos más de 1 m", int((np.abs(h - antes) > 1).sum()))

# La orilla del Lácar, lisa. Va después de los arroyos, que también mueven la tierra de la costa.
h = alisar(h, a_la_costa(lacar(osm), X0, Y1, PASO, N), 641, con_algo(apoyados(osm), X0, Y1, PASO, N))

ANCHO = dict(primary=9, primary_link=6, secondary=8, secondary_link=6, tertiary=7.5, tertiary_link=6, residential=7,
             unclassified=6, living_street=5.5, service=4, track=3, pedestrian=5, cycleway=2, footway=1.8, path=1.2, steps=1.8)
# En el pueblo las calles tienen 12 m de cordón a cordón (dato local), salvo que OSM diga otra cosa o no entren entre las casas.
URBANAS = ("primary", "secondary", "tertiary", "residential", "unclassified")
edificios = [poligono(e) for e in osm if e["type"] == "way" and "building" in e.get("tags", {})]
arbol = STRtree(edificios)

en_pueblo = lambda l: len(arbol.query(l.interpolate(0.5, normalized=True), "dwithin", 70)) >= 8

def ancho_calle(k, t, l):
    try:
        return min(20.0, max(3.0, float(t["width"])))
    except (KeyError, ValueError):
        pass
    if k not in URBANAS or not en_pueblo(l):
        return ANCHO[k]
    d = [l.interpolate(x) for x in np.arange(2, max(3, l.length), 6)]
    libre = np.percentile([arbol.query_nearest(p, return_distance=True)[1][0] for p in d], 10) - 1.2
    return round(min(12.0, max(ANCHO[k], 2 * libre)), 1)

caminos = {e["id"]: (e["tags"]["highway"], e["tags"].get("name", ""), e["tags"].get("surface"), [(p["lat"], p["lon"]) for p in e["geometry"] if p])
           for e in osm if e["type"] == "way" and e.get("tags", {}).get("highway") in ANCHO}
trazas = {e["id"]: LineString(linea(e["geometry"])) for e in osm if e["id"] in caminos and e["type"] == "way"}
de_tierra = clasificar(caminos, lambda i: en_pueblo(trazas[i]))
for paso, que in enumerate(("con dato en OSM", "sendas y veredas", "mismo nombre", "rutas", "fuera del pueblo", "lo que toca")):
    km = [sum(trazas[i].length for i, v in de_tierra.items() if v == (q, paso)) / 1000 for q in (True, False)]
    print(f"superficie, {que}: {km[0]:.1f} km de tierra, {km[1]:.1f} km de pavimento")

vias = []
for e in osm:
    t = e.get("tags", {})
    k = t.get("highway") or t.get("waterway")
    if e["type"] != "way" or t.get("tunnel") or not k:
        continue
    if "highway" in t:
        if k not in ANCHO:
            continue
        tipo = int(de_tierra[e["id"]][0])
        ancho = ANCHO_VISTO.get((t.get("name"), tipo)) or ancho_calle(k, t, LineString(linea(e["geometry"])))
    elif k in ("river", "stream", "canal"):
        tipo, ancho = 2, 10 if k == "river" else 2.5
    else:
        continue
    l = LineString(linea(e["geometry"])).simplify(0.4).intersection(AREA)
    for s in getattr(l, "geoms", [l]):
        if s.geom_type == "LineString" and s.length > 1:
            puente = t.get("bridge") not in (None, "", "no", "false")
            vias.append([tipo, ancho, t.get("name", ""), [round(v, 1) for xy in s.coords for v in xy], k, puente])

vias += CAMINOS_PROPIOS

lugares = []
for e in osm:
    t = e.get("tags", {})
    clase = "cerro" if t.get("natural") == "peak" else "barrio" if t.get("place") in (
        "town", "suburb", "hamlet", "village", "neighbourhood") else None
    if clase and "lat" in e and t.get("name"):
        x, y = A_LOCAL.transform(e["lon"], e["lat"])
        if AREA.contains(LineString([(x, y), (x + 1, y)])):
            lugares.append([clase, t["name"], round(x), round(y), int(t.get("place") in ("town", "suburb", "hamlet"))])

(np.clip(h, 0, 3200) * 20).round().astype("<u2").tofile(SALIDA / "terreno.bin")
(SALIDA / "mundo.json").write_text(json.dumps(
    dict(x0=X0, y1=Y1, paso=PASO, n=N, lagos=lagos, rios=rios, vias=vias, lugares=lugares),
    ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
img = np.load(CRUDO / "satelite.npy").astype("float32") / 255
img = np.clip(img * 1.25, 0, 1) ** 0.80          # la escena original es oscura
gris = img.mean(0, keepdims=True)
img = np.clip(gris + (img - gris) * 1.12, 0, 1)
for contorno, cuanto in VERDES:       # pasto en vez de arena, con manchas
    lado = 24000 / img.shape[1]; m = rasterize([(Polygon(contorno), 1)], img.shape[1:], transform=from_origin(X0, Y1, lado, lado)).astype("float32"); m = nd.gaussian_filter(m, 8 / lado) * cuanto
    mancha = nd.gaussian_filter(np.random.default_rng(4).normal(size=img.shape[1:]), 1.2); mancha = np.clip(mancha / mancha.std() * .35 + .5, 0, 1)
    pasto = np.array([.30, .36, .16])[:, None, None] * (1 - mancha) + np.array([.42, .42, .24])[:, None, None] * mancha
    img = img * (1 - m) + pasto * m
Image.fromarray((img.transpose(1, 2, 0) * 255).astype("uint8")).resize((4096, 4096), Image.LANCZOS).filter(
    ImageFilter.UnsharpMask(3, 60, 0)).save(SALIDA / "satelite.jpg", quality=84, optimize=True)
Image.open(SALIDA / "satelite.jpg").resize((2560, 2560), Image.LANCZOS).save(SALIDA / "satelite-chico.webp", quality=72, method=6)  # para celulares
Image.open(SALIDA / "satelite.jpg").resize((1000, 1000)).save(CRUDO / "ver.png")
print("calles de 12 m:", sum(v[1] == 12 for v in vias), "| de 5 a 12:", sum(v[0] < 2 and 5 <= v[1] < 12 for v in vias))
print("vías", len(vias), "ríos", len(rios), "lugares", len(lugares), "alturas", h.min(), h.max())
for f in SALIDA.iterdir():
    print(f.name, round(f.stat().st_size / 1e6, 2), "MB")
