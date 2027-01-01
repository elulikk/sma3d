"""Manzanas con cordón y vereda en las zonas con detalle (zona.py) -> datos/crudo/centro.json (lo reparte 11_chunks.py).

Las veredas son anchas, de ANCHA metros desde el cordón (dato local: entran varias personas a la par). Se ganan sobre el lote y, si la pared está
antes, llegan hasta la pared. Donde en el centro igual no entraban, se angostó la calzada (CALZADA).

Sobre las calles de tierra (superficies.py) no hay cordón ni laja: el borde sube de a poco, de la altura de la calle a la del lote.
En las zonas sumadas al casco, las manzanas grandes o casi vacías quedan "abiertas": terreno natural, sin vereda ni borde.

Donde llega una senda peatonal el cordón baja en rampa (RAMPA).

Cada superficie se corta con los mismos triángulos del relieve, así queda apoyada exacta sobre el terreno.
Se corre después de 4_hornear.py (usa sus alturas y sus anchos de calle).
"""
import json, math, re, unicodedata
from collections import defaultdict
import numpy as np
import shapely
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import polygonize, unary_union
from lector_osm import faltantes, poligono, recortes
from muebles_pueblo import RECORRIDOS
from verdes import cerrado
from zona import *

CENTRO = PLAZA
CORDON, ALTO, VEREDA = 0.15, 0.15, 3.0     # VEREDA: la franja del borde de la manzana, la que tiene tierra donde la calle es de tierra
ANCHA = 6.0                         # desde la calzada hasta donde llega la baldosa donde hay lugar, con el cordón incluido
HUECO = 2.0                         # entre la baldosa y una pared no quedan tiras de pasto más angostas que esto
# Las calles de 12 m son lo que anota 4_hornear.py. En estas del centro, con fotos de calle de Mapillary (Kaart_Local, 17/2/2025) se ven un auto
# estacionado a cada lado y dos carriles, y con 12 m la vereda no entraba entre las casas: van de 10. Villegas, con estacionamiento en ángulo, queda en 12.
# La avenida, Elordi y Roca se miraron; Belgrano y Pérez se suponen iguales.
CALZADA = {"Avenida San Martín": 10.0, "Eduardo Elordi": 10.0, "Teniente General Roca": 10.0, "Manuel Belgrano": 10.0, "Teniente Coronel Pérez": 10.0}
ESQUINA = 5.0                       # radio de giro del cordón en las esquinas
BORDE = CORDON + VEREDA             # ancho en que el borde de tierra llega a la altura del lote
ABIERTA = 30000, .15                # manzana abierta: más de estos m2, o menos de esta parte construida
# Sendas peatonales por regla: en cada boca de las esquinas de estas calles, hasta tantos metros de la plaza (ver `bocas`)
CON_SENDAS = {"Avenida San Martín", "Teniente General Roca", "General Villegas"}
RADIO_SENDAS = 420
LARGO_SENDA = 3.0                   # largo de las barras, a lo largo del tránsito; van de 50 cm, una por metro
BARRA_MINIMA = 1.2                  # una barra que el cordón deja más corta que esto no se pinta
# Rampa donde llega cada senda: metros que baja hacia adentro, parte de la altura que queda en el filo, y metros sin bajada a cada punta de la senda. Estimado.
RAMPA = dict(fondo=1.2, filo=.1, margen=.3)

mundo = json.loads((SALIDA / "mundo.json").read_text(encoding="utf-8"))
N, PASO = mundo["n"], mundo["paso"]
h = np.fromfile(SALIDA / "terreno.bin", "<u2").reshape(N, N) / 20
osm = json.loads((CRUDO / "osm.json").read_text(encoding="utf-8"))["elements"]
linea = lambda e: list(zip(*A_LOCAL.transform([p["lon"] for p in e["geometry"]], [p["lat"] for p in e["geometry"]])))
a_mano = json.loads((RAIZ / "app/public/texturas/veredas.json").read_text(encoding="utf-8")).get("bordes", {})      # vereda -> "tierra" o "vereda"

grande = unary_union([Point(c).buffer(r + 160) for c, r in DETALLE])
casco = Point(DETALLE[0][0]).buffer(DETALLE[0][1], quad_segs=64)
casas = [g for g in (poligono(e) for e in osm if e["type"] != "node" and "building" in e.get("tags", {})) if not g.is_empty]; arbol_casas = shapely.STRtree(casas)
# Las paredes hasta donde puede llegar la baldosa: las de los edificios que se dibujan (los techos sueltos, como los de las estaciones, no)
paredes = [g for g in (poligono(e) for e in osm if e["type"] != "node" and e.get("tags", {}).get("building", "roof") != "roof") if not g.is_empty] + [p for _, p in faltantes()]
arbol_paredes = shapely.STRtree(paredes)
liberado = unary_union(recortes(osm))      # la esquina que un contorno corregido le devuelve a la vereda: va embaldosada hasta la pared nueva
# Muretes y cercos de tablas puestos a mano: la baldosa tampoco los pasa (los muros con reja del catálogo, en cambio, los corre sobre_vereda.py)
ECO_AVENTURA = [(-496.4, -347.7), (-485.8, -362.8), (-475.1, -358.5)]      # el cerco de tablas de app/src/singulares.ts
limites = [puntos for tipo, puntos, *_ in RECORRIDOS if tipo == "murete"] + [ECO_AVENTURA]

def abierta(m):
    if casco.contains(m.centroid):
        return False
    return m.area > ABIERTA[0] or sum(casas[k].intersection(m).area for k in arbol_casas.query(m, "intersects")) < ABIERTA[1] * m.area

calles, nombres, tipos, asfaltadas, de_tierra = [], [], [], [], []
for tipo, ancho, nombre, p, *_ in mundo["vias"]:
    l = LineString(list(zip(p[::2], p[1::2])))
    if tipo == 0:
        ancho = min(ancho, CALZADA.get(nombre, ancho))
    if tipo in (0, 1) and ancho >= 5 and l.intersects(grande):      # las de tierra también separan manzanas
        calles.append((l, ancho)); nombres.append(nombre); tipos.append(tipo)
        if tipo == 0:
            asfaltadas.append(l.buffer(ancho / 2))
        else:
            de_tierra.append((l, ancho))
calzada = unary_union([l.buffer(a / 2) for l, a in calles])
asfaltada = unary_union(asfaltadas)
# Parte de cada manzana que da a una calle de tierra; en la esquina con una de pavimento manda el cordón
da_a_tierra = unary_union([l.buffer(a / 2 + BORDE + 2.5) for l, a in de_tierra]).difference(asfaltada.buffer(BORDE + 1))
tierra_ancha = unary_union([l.buffer(a / 2 + ANCHA + 2.5) for l, a in de_tierra]).difference(asfaltada.buffer(ANCHA + 1))      # ahí no se ensancha
aros = lambda a: [list(zip(r[::2], r[1::2])) for r in a]
agua = unary_union([Polygon(a[0], a[1:]).buffer(0) for a in map(aros, mundo["rios"])] + [LineString(list(zip(p[::2], p[1::2]))).buffer(a / 2) for t, a, _, p, *_ in mundo["vias"] if t == 2]).intersection(grande).buffer(1)
# Las manzanas son lo que encierran las calles; lo angosto que queda entre dos calzadas es un cantero.
manzanas, canteros, esquinas = [], [], []
for m in polygonize(unary_union([l for l, _ in calles])):
    m = m.difference(calzada)
    for q in getattr(m, "geoms", [m]):
        if 12 < q.area <= 400 and en_detalle(q.centroid.x, q.centroid.y) and q.boundary.intersection(asfaltada.buffer(.1)).length > q.length / 2:    # entre calles de tierra no hay cantero
            c = q.buffer(-.6).buffer(.6, quad_segs=4)
            canteros += [s.simplify(.03) for s in getattr(c, "geoms", [c]) if s.area > 12]
        r = q.buffer(-ESQUINA).buffer(ESQUINA, quad_segs=6)
        for s in getattr(r, "geoms", [r]):
            if s.area > 400 and en_detalle(s.centroid.x, s.centroid.y) and not abierta(s):
                manzanas.append(s.simplify(0.03)); esquinas.append(q)

# Dársenas: el cordón se mete en la vereda por unos metros y queda como un tercer carril. Por captura de calle (parada de taxi de la plaza Sarmiento, sobre
# Elordi frente a Pampero): el largo y los 2,5 m de hondo son estimados. Los cuatro puntos del borde nuevo y, detrás, dos en la calzada.
DARSENAS = [[(428.19, 194.09), (430.86, 195.23), (432.19, 198.51), (421.64, 223.36), (418.36, 224.68), (415.69, 223.55)]]
darsenas = unary_union([Polygon(d) for d in DARSENAS])
manzanas = [m.difference(darsenas) if m.intersects(darsenas) else m for m in manzanas]
assert all(m.geom_type == "Polygon" for m in manzanas), "una dársena partió una manzana"

def acera(cordon, atras, ancho, radio):
    # las puntas del lote se estiran 20 m, así el cordón termina derecho y no doblando hacia adentro
    largo = lambda a, b: tuple(np.array(a, float) + (np.array(a, float) - b) / np.linalg.norm(np.array(a, float) - b) * 20)
    lote = Polygon([largo(cordon[0], cordon[1]), *cordon, largo(cordon[-1], cordon[-2]), *atras]).buffer(-radio).buffer(radio, quad_segs=8)
    franja = LineString(cordon).buffer(ancho + radio * .45, cap_style="flat").intersection(lote.difference(lote.buffer(-ancho)))
    return max(getattr(franja, "geoms", [franja]), key=lambda g: g.area).simplify(.02), lote
aceras = {k: acera(*v) for k, v in ACERAS.items()}; lotes = [l for _, l in aceras.values()]; aceras = {k: m for k, (m, _) in aceras.items()}
por_id = {e["id"]: e for e in osm if e["type"] == "way"}
isletas = [Polygon(linea(por_id[i])).buffer(-.2).buffer(.2, quad_segs=4).simplify(.02) for i in ISLETAS]
separador = LineString(linea(por_id[SEPARADOR])).difference(unary_union(isletas).buffer(.3)).buffer(.28, cap_style="flat")
canteros = [c for c in canteros if not c.intersects(unary_union(isletas))] + isletas + [separador]

verdes, sendas, cruces = [], [], []
for e in osm:
    t = e.get("tags", {})
    if e["type"] != "way" or len(e["geometry"]) < 2:
        continue
    c = linea(e)
    if t.get("leisure") == "park" and len(c) > 3 or t.get("landuse") == "grass" and len(c) > 3:
        verdes.append(Polygon(c).buffer(0))
    elif t.get("footway") == "crossing":
        if t.get("crossing:markings") != "no" and t.get("crossing") != "unmarked":        # los sin pintar no van
            cruces.append(LineString(c))
    elif t.get("highway") in ("footway", "path", "pedestrian", "steps"):
        sendas.append(LineString(c).buffer(2.3 if e["id"] == 815964788 else 1.25, cap_style="flat"))     # la entrada de Parques es ancha
tierra_suelta = shapely.union_all([Polygon(p) for p in TIERRA_SUELTA])
umbria = cerrado(osm).union(tierra_suelta).union(next(poligono(e) for e in osm if e["id"] == SARMIENTO))      # copa cerrada: abajo, tierra y hojas más que pasto
verdes, sendas = unary_union(verdes), unary_union(sendas)
# Los senderos de la plaza terminan todos a 24-25 m del monumento: ahí empieza la explanada circular, con el jardín al medio.
jardin = next(Polygon(linea(e)) for e in osm if e["id"] == 815964787)
explanada = jardin.centroid.buffer(25, quad_segs=16).difference(jardin)

def alturas(p):
    """Mismo cálculo que Relieve.altura en la app."""
    u, v = (p[:, 0] - X0) / PASO, (Y1 - p[:, 1]) / PASO
    i, j = np.floor(u + 1e-9).astype(int), np.floor(v + 1e-9).astype(int)
    a, b = u - i, v - j
    no, ne, so, se = h[j, i], h[j, i + 1], h[j + 1, i], h[j + 1, i + 1]
    return np.where(a + b <= 1, no + a * (ne - no) + b * (so - no), se + (1 - a) * (so - se) + (1 - b) * (ne - se))

def triangulos_relieve(g):
    x0, y0, x1, y1 = g.bounds
    for j in range(int((Y1 - y1) // PASO), int((Y1 - y0) // PASO) + 1):
        for i in range(int((x0 - X0) // PASO), int((x1 - X0) // PASO) + 1):
            a, b, c, d = [(X0 + (i + k) * PASO, Y1 - (j + m) * PASO) for k, m in ((0, 0), (1, 0), (0, 1), (1, 1))]
            yield Polygon([a, b, c]); yield Polygon([b, d, c])

class Subida:
    """Cuánto se levanta una manzana sobre el relieve: el alto del cordón, menos donde da a la tierra (desde 0) y en las rampas. Igual que Manzanas.escalon en la app."""
    def __init__(self, tierra=None, rampas=None):
        self.tierra, self.rampas = tierra, rampas        # líneas del contorno: las que dan a una calle de tierra, y las que bajan en rampa
        self.franjas = [tierra.buffer(BORDE * k / 2, quad_segs=6) for k in (1, 2)] if tierra else []
        self.franjas += [rampas.buffer(RAMPA["fondo"] * k / 2, quad_segs=6) for k in (1, 2)] if rampas else []
        self.puntas = [Point(p) for l in lineas_de(tierra) for p in (l.coords[0], l.coords[-1])] if tierra else []      # donde empieza el cordón

    def parte(self, p):
        v = np.ones(len(p))
        if self.tierra is not None:
            v = np.minimum(v, shapely.distance(shapely.points(p), self.tierra) / BORDE)
        if self.rampas is not None:
            v = np.minimum(v, RAMPA["filo"] + (1 - RAMPA["filo"]) * np.minimum(1, shapely.distance(shapely.points(p), self.rampas) / RAMPA["fondo"]))
        return v

    def cortar(self, g):
        """Parte un polígono por donde cambia la subida, así los triángulos la siguen."""
        partes = [g]
        for f in self.franjas:
            partes = [q for p in partes for q in ((p,) if not p.intersects(f) else (p.intersection(f), p.difference(f)))]
        return [s for p in partes for s in getattr(p, "geoms", [p]) if s.geom_type == "Polygon"]

PAREJA = Subida()

def tapa(g, alto=ALTO, subida=PAREJA, con_parte=False):
    """Triángulos (x, y, altura) de un polígono, apoyados sobre el relieve y levantados `alto`. Con `con_parte`, además qué parte de la subida lleva."""
    if subida.franjas:
        return [t for q in subida.cortar(g) if q.area > 1e-4 for t in _tapa(q, alto, subida, con_parte)]
    return _tapa(g, alto, subida, con_parte)

def _tapa(g, alto, subida, con_parte):
    out = []
    shapely.prepare(g)
    for t in triangulos_relieve(g):
        if not g.intersects(t):
            continue
        q = g.intersection(t)
        for s in getattr(q, "geoms", [q]):
            if s.geom_type != "Polygon" or s.area < 1e-4:
                continue
            for k in shapely.constrained_delaunay_triangles(s).geoms:
                p = np.array(shapely.geometry.polygon.orient(k, 1).exterior.coords)[:3, :2]
                f = subida.parte(p)
                out.append(np.column_stack([p, alturas(p) + alto * f, f] if con_parte else [p, alturas(p) + alto * f]))
    return out

def frente(g, subida=PAREJA):
    """Cara vertical del cordón. Donde la manzana da a la tierra no hay."""
    lineas = unary_union([t.exterior for t in triangulos_relieve(g)] + [f.boundary for f in subida.franjas])
    out = []
    for anillo in [shapely.geometry.polygon.orient(g, 1).exterior]:
        c = [Point(p) for p in anillo.coords]
        for a, b in zip(c, c[1:]):
            cortes = LineString([a, b]).intersection(lineas)
            ds = sorted({0.0, a.distance(b), *[a.distance(p) for p in subida.puntas if p.distance(LineString([a, b])) < .02 and min(a.distance(p), b.distance(p)) > .02], *[a.distance(p) for p in getattr(cortes, "geoms", [cortes]) if p.geom_type == "Point"]})
            pts = np.array([a.coords[0]] + [(a.x + (b.x - a.x) * d / a.distance(b), a.y + (b.y - a.y) * d / a.distance(b)) for d in ds[1:]])
            z, alto = alturas(pts), ALTO * subida.parte(pts)
            for k in range(len(pts) - 1):
                if alto[k] < .001 and alto[k + 1] < .001:
                    continue
                p, q = [*pts[k], z[k] - .05], [*pts[k + 1], z[k + 1] - .05]
                P, Q = [*pts[k], z[k] + alto[k]], [*pts[k + 1], z[k + 1] + alto[k + 1]]
                out += [np.array([p, q, Q]), np.array([p, Q, P])]
    return out

def clave(t):
    t = unicodedata.normalize("NFD", t.lower()).encode("ascii", "ignore").decode()
    t = re.sub(r"^(avenida|teniente (coronel|general)|brigadier general juan manuel de|capitan|bernardino|mariano|manuel|gabriel|senador|general|perito(?= x))\s+", "", t)
    return re.sub(r"[^a-z0-9]+", "-", t).strip("-") or "sin-nombre"

def lados(m):
    """Parte una manzana en sus cuatro veredas: (nombre, dirección, región)."""
    c = np.array(shapely.geometry.polygon.orient(m.minimum_rotated_rectangle, 1).exterior.coords)[:4]
    d = [(c[(i + 1) % 4] - c[i]) / np.linalg.norm(c[(i + 1) % 4] - c[i]) for i in range(4)]
    medio = min(np.linalg.norm(c[1] - c[0]), np.linalg.norm(c[2] - c[1])) / 2
    fuera = [c[i] + (d[i - 1] - d[i]) * 5 for i in range(4)]
    adentro = [c[i] + (d[i] - d[i - 1]) * medio * .999 for i in range(4)]
    def calle(i):
        # la calle con nombre que corre paralela a este lado y le pasa más cerca por afuera
        p = Point((c[i] + c[(i + 1) % 4]) / 2)
        def costo(k):
            l = calles[k][0]; s = l.project(p); a, b = l.interpolate(max(0, s - 3)), l.interpolate(s + 3)
            v = np.array([b.x - a.x, b.y - a.y]); v /= np.linalg.norm(v) or 1
            return l.distance(p) + 200 * (1 - abs(v @ d[i])) + 500 * (not nombres[k])
        return clave(nombres[min(range(len(calles)), key=costo)])
    n = [calle(i) for i in range(4)]
    for i in range(4):
        j = (i + 1) % 4
        afuera = np.array([d[i][1], -d[i][0]])            # hacia la calle
        rumbo = ("oeste" if afuera[0] > 0 else "este") if abs(afuera[0]) > abs(afuera[1]) else ("sur" if afuera[1] > 0 else "norte")
        yield (f"{n[i]}-entre-{'-y-'.join(sorted([n[i - 1], n[j]]))}-{rumbo}", d[i], c[i],
               Polygon([fuera[i], fuera[j], adentro[j], adentro[i]]))

def ensanche(m, dentro, partes, tierra):
    """Lo que la vereda gana sobre el lote: hasta ANCHA metros de la calzada o hasta la pared. Solo a lo largo de donde ya hay baldosa."""
    base = dentro.difference(dentro.buffer(-VEREDA))
    no = [tierra_ancha, agua]
    for nombre, _, _, region in partes:      # lo que veredas.json dice a mano manda
        if a_mano.get(nombre) == "tierra":
            no.append(region)
        elif a_mano.get(nombre) == "vereda":
            no[0] = no[0].difference(region)
    no = unary_union(no + [tierra.buffer(ANCHA - BORDE + .5)])
    base = limpio(base.difference(tierra))
    banda = dentro.difference(dentro.buffer(-(ANCHA - CORDON + HUECO - .5)))
    muros = limpio(unary_union([paredes[k] for k in arbol_paredes.query(banda, "intersects")]).intersection(dentro))
    # del otro lado de un cerco o un murete: 4 m hacia adentro de la manzana
    for a, b in [(np.array(a, float), np.array(b, float)) for l in limites for a, b in zip(l, l[1:])]:
        if not banda.intersects(LineString([a, b])):
            continue
        n = np.array([a[1] - b[1], b[0] - a[0]]) / (np.linalg.norm(b - a) or 1)
        if m.exterior.distance(Point((a + b) / 2 + n)) < m.exterior.distance(Point((a + b) / 2 - n)):
            n = -n
        muros = muros.union(Polygon([a, b, b + n * 4, a + n * 4]))
    gana = limpio(dentro.buffer(-VEREDA + .01).difference(dentro.buffer(-(ANCHA - CORDON))).difference(no).difference(muros))
    if banda.intersects(liberado):
        gana = limpio(gana.union(liberado.intersection(dentro.buffer(-VEREDA + .01))).difference(no).difference(muros)); banda = banda.union(liberado)
    # entre la baldosa y la pared no queda una tira: se cierran los huecos angostos
    junto = unary_union([base, gana, muros]).buffer(HUECO / 2, join_style="mitre").buffer(-HUECO / 2, join_style="mitre")
    gana = limpio(unary_union([gana, junto.intersection(banda).difference(dentro.difference(dentro.buffer(-VEREDA))).difference(no).difference(muros)]))
    cerca = base.buffer(.2)
    return unary_union([p for p in getattr(gana, "geoms", [gana]) if p.geom_type == "Polygon" and p.intersects(cerca)])

ox, oy = CENTRO
def plano(t):
    v = np.concatenate(t)
    return np.column_stack([v[:, 0] - ox, v[:, 1] - oy, v[:, 2]]).round(2).ravel().tolist()

capas, veredas = {"cordon": [], "pasto": [], "lote": [], "cebra": [], "umbria": []}, []
def vereda(nombre, eje, desde, g, borde=Polygon(), subida=PAREJA):
    """Una vereda con nombre: `v`, lo embaldosado; `borde`, lo que da a la tierra, en cuartetos (x, y, altura, parte de la subida)."""
    if g.area + borde.area > .5:
        s = {"id": nombre, "eje": [round(float(v), 4) for v in eje], "desde": [round(float(v), 2) for v in desde], "v": plano(tapa(g, subida=subida)) if g.area > .01 else []}
        if borde.area > .01:
            v = np.concatenate(tapa(borde, subida=subida, con_parte=True)) - (ox, oy, 0, 0)
            s["borde"] = v.round(2).ravel().tolist()
        veredas.append(s)

def limpio(g):
    """Solo polígonos, llevados al milímetro: evita errores de redondeo en bordes casi iguales."""
    g = shapely.set_precision(g, .001)
    return unary_union([p for p in getattr(g, "geoms", [g]) if p.geom_type == "Polygon" and p.area > .01])

def lineas_de(g):
    return [l for l in getattr(g, "geoms", [g]) if l.geom_type == "LineString" and l.length > .01]

usados, contornos, orillas, formas = {}, [], [], []       # contornos: por manzana, las líneas que dan a la tierra; orillas: donde hay vereda
manzanas.sort(key=lambda m: (not casco.contains(m.centroid), m.centroid.distance(Point(CENTRO))))       # las del centro se quedan con el nombre sin número
for m in manzanas:
    dentro = m.buffer(-CORDON)
    partes = []
    for nombre, *resto in lados(m):         # si dos veredas se llaman igual, la segunda lleva número
        usados[nombre] = usados.get(nombre, 0) + 1
        partes.append((nombre if usados[nombre] == 1 else f"{nombre}-{usados[nombre]}", *resto))
    # Qué parte de la vuelta es de tierra: la que da a una calle de tierra, salvo lo que diga `bordes` en veredas.json
    vuelta = m.difference(dentro.buffer(-VEREDA)); tierra = vuelta.intersection(da_a_tierra)
    for nombre, _, _, region in partes:
        if a_mano.get(nombre) == "vereda":
            tierra = tierra.difference(region)
        elif a_mano.get(nombre) == "tierra":
            tierra = tierra.union(vuelta.intersection(region))
    borde = lineas_de(shapely.line_merge(m.exterior.intersection(limpio(tierra).buffer(.005))))
    borde = [l for l in borde if l.length > 3]                 # retazos de esquina
    subida = Subida(unary_union(borde)) if borde else PAREJA           # sin las rampas: todavía no hay sendas
    tierra = limpio(tierra.intersection(unary_union(borde).buffer(BORDE * 1.5))) if borde else Polygon()
    contornos.append([[round(v, 2) for p in l.coords for v in p] for l in borde])
    orillas.append(dentro.difference(dentro.buffer(-VEREDA)).difference(tierra))
    gana = ensanche(m, dentro, partes, tierra)
    fondo = dentro.buffer(-VEREDA).difference(agua).difference(gana)      # por donde pasa el arroyo no hay lote
    plaza = fondo.intersection(verdes)
    if plaza.area > .6 * fondo.area:        # la manzana entera es plaza
        plaza = fondo
    plaza = limpio(plaza)
    redondel = plaza.intersection(explanada)
    camino = limpio(plaza.intersection(sendas).difference(explanada))
    if not plaza.is_empty:      # lonjas angostas entre la vereda y un sendero: se embaldosan
        resto = fondo.difference(camino).difference(redondel)
        flaco = resto.difference(resto.buffer(-.8).buffer(.85, join_style="mitre"))
        if borde:               # sobre la tierra no hay baldosas que emparejar: queda pasto
            flaco = flaco.difference(subida.tierra.buffer(BORDE * 3))
        camino = limpio(camino.union(limpio(flaco)))
    formas.append((m, dentro, fondo, plaza, partes, borde, tierra, gana, redondel, camino))

solidos = manzanas + canteros + list(aceras.values())
zona = unary_union(manzanas + list(aceras.values())).buffer(14)
# Asfalto: la calle, más las esquinas redondeadas, metido 30 cm por debajo de las veredas para que no quede luz
bordes = unary_union([m.boundary.buffer(.3) for m in solidos] + esquinas).intersection(asfaltada.buffer(3))
asfalto = limpio(zona.intersection(unary_union([asfaltada, bordes, darsenas])).difference(unary_union([m.buffer(-.3) for m in solidos] + [l.buffer(-.3) for l in lotes])))

CRUCE_ASFALTO = Point(900, 345)     # San Martín, Koessler y Curruhuinca: el mapa dice hormigón, pero en las capturas de la calle es asfalto viejo sin juntas
def hormigonados():
    """Los tramos de calle que OpenStreetMap marca como de hormigón (surface=concrete): (e1, n1, e2, n2, ancho), en el orden en que
    se pintan los paños, así en los cruces sigue de largo el de la calle más importante: la avenida, y después la más ancha y larga."""
    marcadas = unary_union([LineString(linea(e)) for e in osm if e["type"] == "way" and e.get("tags", {}).get("surface", "").startswith("concrete")
                            and "highway" in e["tags"] and len(e["geometry"]) > 1]).buffer(3.5)
    shapely.prepare(marcadas)
    tramos, largos = [], defaultdict(float)
    for tipo, ancho, nombre, p, *_ in mundo["vias"]:
        for a, b in zip(zip(p[::2], p[1::2]), zip(p[2::2], p[3::2])):
            if tipo != 0:
                continue
            # las vías vienen simplificadas (la avenida, en un tramo de 1 km): se miran de a 20 m y se juntan las seguidas
            a, b = np.array(a), np.array(b); n = math.ceil(np.linalg.norm(b - a) / 20) or 1
            cortes = [a + (b - a) * k / n for k in range(n + 1)]
            vale = [t.distance(CRUCE_ASFALTO) > 60 and t.intersects(zona) and t.intersection(marcadas).length > .6 * t.length for t in map(LineString, zip(cortes, cortes[1:]))]
            desde = None
            for k, si in enumerate([*vale, False]):
                if si and desde is None:
                    desde = k
                elif not si and desde is not None:
                    tramos.append((nombre or "", ancho, [round(float(v), 1) for v in (*cortes[desde], *cortes[k])]))
                    largos[nombre or ""] += np.linalg.norm(cortes[k] - cortes[desde]); desde = None
    tramos.sort(key=lambda t: (t[0] == "Avenida San Martín", t[1], largos[t[0]]))
    return [[*t, ancho] for _, ancho, t in tramos]

def bocas():
    """Las bocas de calle que llevan senda: (nodo, eje hacia afuera, perpendicular, medio ancho, metros del nodo a donde empieza).

    Es un supuesto: en fotos de Mapillary (Kaart_Local, 17/2/2025) la avenida y Villegas las tienen en sus esquinas del centro,
    y Perito Moreno no, ni la avenida a 490 m de la plaza. Van solo sobre pavimento y donde hay vereda a los dos lados.
    """
    veredas_hay = unary_union(orillas); shapely.prepare(veredas_hay)
    nudos = []                                  # [punto, [(eje, calle, largo)]]
    for tramo in unary_union([l for l, _ in calles]).geoms:          # las calles, cortadas en cada cruce
        if tramo.length < 3:
            continue
        for pts in (list(tramo.coords), list(tramo.coords)[::-1]):
            p = np.array(pts[0])
            if np.linalg.norm(p - CENTRO) > RADIO_SENDAS:
                continue
            v = np.array(LineString(pts).interpolate(min(8, tramo.length)).coords[0]) - p
            medio = LineString(pts).interpolate(min(6, tramo.length / 2))
            k = min(range(len(calles)), key=lambda k: calles[k][0].distance(medio))
            nudo = next((n for n in nudos if np.linalg.norm(n[0] - p) < 1.5), None)
            if nudo is None:
                nudos.append(nudo := [p, []])
            u = v / np.linalg.norm(v)
            if all(u @ w < .94 for w, _, _ in nudo[1]):
                nudo[1].append((u, k, tramo.length))
    for p, brazos in nudos:
        if len(brazos) < 3 or not CON_SENDAS & {nombres[k] for _, k, _ in brazos}:
            continue
        for u, k, largo in brazos:
            n, a = np.array([-u[1], u[0]]), calles[k][1] / 2
            # donde termina la calzada que cruza, y 1,2 m más: así la senda sigue derecho desde su vereda
            cruzan = [(calles[q][1] / 2 + a * abs(u @ w)) / abs(n @ w) for w, q, _ in brazos if abs(n @ w) > .5]
            if tipos[k] != 0 or not cruzan:
                continue
            s0 = max(cruzan) + 1.2
            puntas = [Point(p + u * (s0 + LARGO_SENDA / 2) + n * lado * (a + 2)) for lado in (1, -1)]
            if largo >= s0 + LARGO_SENDA and all(veredas_hay.contains(q) for q in puntas):
                yield p, u, n, a, s0

libre = asfalto.difference(unary_union([m.buffer(.35) for m in solidos]))
pintado = Polygon()
filos, arbol_solidos = defaultdict(list), shapely.STRtree(solidos)
def rampa(zona):
    """El pedazo de cordón que cae en la franja de una senda baja en rampa."""
    for k in arbol_solidos.query(zona, "intersects"):
        filos[int(k)] += lineas_de(shapely.line_merge(solidos[k].exterior.intersection(zona)))
shapely.prepare(libre)
def pintar(o, u, n, s0, s1):
    """Una barra de la senda: de s0 a s1 a lo largo de `u`, 50 cm de ancho hacia `n`. Donde la muerde la curva del cordón
    se acorta con la punta derecha, y si queda muy corta no se pinta."""
    global pintado
    paso = np.arange(s0, s1 + .01, .05)
    entra = shapely.covers(libre, shapely.linestrings([[o + u * s - n * .25, o + u * s + n * .25] for s in paso]))
    tramos, desde = [], None
    for s, si in zip([*paso, s1 + .05], [*entra, False]):
        if si and desde is None:
            desde = s
        elif not si and desde is not None:
            tramos.append((s - .05 - desde, desde, s - .05)); desde = None
    largo, a, b = max(tramos, default=(0, 0, 0))
    if largo < BARRA_MINIMA:
        return False
    franja = Polygon([o + u * s + n * c for s, c in ((a, -.25), (b, -.25), (b, .25), (a, .25))])
    if franja.distance(pintado) < .3:                   # ni encimadas en los quiebres
        return False
    pintado = pintado.union(franja)
    capas["cebra"] += tapa(franja, .015)
    return True

por_regla = list(bocas())
for p, u, n, a, s0 in por_regla:
    for t in np.arange(-int(a + 2), int(a + 2) + 1):
        pintar(p + n * t, u, n, s0, s0 + LARGO_SENDA)
    for lado in (1, -1):
        x0, x1 = s0 + RAMPA["margen"], s0 + LARGO_SENDA - RAMPA["margen"]
        rampa(Polygon([p + u * s + n * lado * c for s, c in ((x0, 0), (x1, 0), (x1, a + 4), (x0, a + 4))]))
# Donde OpenStreetMap marca un cruce en una de esas bocas queda la de la regla (suele estar corrido o llegar a la mitad);
# en el resto se pinta tal cual: franjas de 50 cm a lo largo del tránsito.
zonas = [Polygon([p + u * s + n * c for s, c in ((s0, -a), (s0 + LARGO_SENDA, -a), (s0 + LARGO_SENDA, a), (s0, a))]) for p, u, n, a, s0 in por_regla]
en_osm = set()
for l in cruces:
    pintada = False
    for t in (LineString(t) for t in zip(l.coords, l.coords[1:])):
        d = np.subtract(t.coords[1], t.coords[0]); d /= np.linalg.norm(d) or 1
        suyas = [k for k, (z, (_, u, *_)) in enumerate(zip(zonas, por_regla)) if t.distance(z) < 8 and abs(d @ u) < .6]
        if suyas:
            en_osm.add(min(suyas, key=lambda k: t.distance(zonas[k])))
            continue
        for s in np.arange(.5, t.length - .25, 1.0):
            pintada |= pintar(np.array(t.interpolate(s).coords[0]), np.array([-d[1], d[0]]), d, -1.5, 1.5)
    if pintada:                                 # las puntas del cruce, estiradas hasta encontrar el cordón
        c = np.array(l.coords); d0, d1 = c[0] - c[1], c[-1] - c[-2]
        for p, d in ((c[0], d0), (c[-1], d1)):
            d = d / (np.linalg.norm(d) or 1)
            rampa(LineString([p - d * 2.5, p + d * 2.5]).buffer(1.5 - RAMPA["margen"], cap_style="flat"))
rampas = {k: unary_union(v) for k, v in filos.items() if v}
for k, (m, dentro, fondo, plaza, partes, borde, tierra, gana, redondel, camino) in enumerate(formas):
    subida = Subida(unary_union(borde) if borde else None, rampas.get(k)) if borde or k in rampas else PAREJA
    capas["cordon"] += tapa(limpio(m.difference(dentro).difference(tierra.buffer(.02))) if borde else m.difference(dentro), subida=subida) + frente(m, subida)
    for nombre, eje, desde, region in partes:
        vereda(nombre, eje, desde, limpio(unary_union([dentro.difference(dentro.buffer(-VEREDA)).difference(tierra).intersection(region), gana.intersection(region)])), limpio(tierra.intersection(region)), subida)
    vereda("caminos-" + partes[0][0], partes[0][1], partes[0][2], camino)
    vereda("explanada-plaza-san-martin", partes[0][1], partes[0][2], redondel)
    for nombre, g in (("pasto", limpio(plaza.difference(camino.union(limpio(redondel))))), ("lote", limpio(limpio(fondo).difference(plaza)))):
        if not g.is_empty:
            sombra = limpio(g.intersection(umbria)) if nombre == "pasto" else Polygon()
            if not sombra.is_empty:
                capas["umbria"] += tapa(sombra); g = limpio(g.difference(sombra))
            capas[nombre] += tapa(g) if not g.is_empty else []
for k, m in enumerate(canteros, len(formas)):
    subida = Subida(None, rampas[k]) if k in rampas else PAREJA
    capas["cordon"] += tapa(m.difference(m.buffer(-CORDON)), subida=subida) + frente(m, subida)
    capas["pasto"] += tapa(m.buffer(-CORDON), subida=subida) if m.buffer(-CORDON).area > 1 and m is not separador else []
    if m is separador:
        capas["cordon"] += tapa(m.buffer(-CORDON), subida=subida)
for k, (nombre, m) in enumerate(aceras.items(), len(formas) + len(canteros)):
    subida = Subida(None, rampas[k]) if k in rampas else PAREJA
    capas["cordon"] += tapa(m.difference(m.buffer(-CORDON)), subida=subida) + frente(m, subida)
    a, b = (np.array(p) for p in ACERAS[nombre][0][-2:])
    vereda(nombre, (b - a) / np.linalg.norm(b - a), a, m.buffer(-CORDON), subida=subida)

ids = [v["id"] for v in veredas]
assert len(ids) == len(set(ids)), [i for i in ids if ids.count(i) > 1]
anillo = lambda a: [round(v, 2) for p in a.coords[:-1] for v in p]
sal = {"origen": [ox, oy], "alto": ALTO, "borde": BORDE, "tierra": {k: l for k, l in enumerate(contornos) if l}, "manzanas": [anillo(m.exterior) for m in solidos], "isletas": [anillo(m.exterior) for m in isletas], "separador": anillo(separador.exterior), "lotes": [anillo(l.exterior) for l in lotes],
       "rampas": {"fondo": RAMPA["fondo"], "filo": RAMPA["filo"], "lineas": {k: [[round(v, 2) for p in l.coords for v in p] for l in lineas_de(shapely.line_merge(g) if g.geom_type == "MultiLineString" else g)] for k, g in rampas.items()}},
       "asfalto": [[anillo(a) for a in [p.exterior, *p.interiors]] for p in getattr(asfalto, "geoms", [asfalto])],
       "hormigon": hormigonados() + [[431.39, 196.54, 419.67, 224.15, 3.4]],
       "veredas": veredas, **{k: plano(t) for k, t in capas.items()}}
(CRUDO / "centro.json").write_text(json.dumps(sal, separators=(",", ":")), encoding="utf-8")

print("sendas por regla", len(por_regla), "| con cruce en OSM", len(en_osm), "| supuestas", len(por_regla) - len(en_osm))
print("rampas en", len(rampas), "manzanas |", sum(len(lineas_de(g)) for g in rampas.values()), "tramos de cordón")
print("tramos de hormigón", len(sal["hormigon"]), "|", round(sum(np.hypot(t[2] - t[0], t[3] - t[1]) for t in sal["hormigon"])), "m")
print("manzanas", len(manzanas), [round(m.area) for m in manzanas])
print("canteros", len(canteros), "veredas", len(veredas), "| con borde de tierra", sum("borde" in v for v in veredas), "| solo tierra", sum(not v["v"] for v in veredas), "| manzanas con tierra", len(sal["tierra"]))
print(round((CRUDO / "centro.json").stat().st_size / 1e6, 2), "MB")
