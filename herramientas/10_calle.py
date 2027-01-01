"""Postes con cables, faroles, canteros, tachos y paradas -> datos/crudo/calle.json (lo reparte 11_chunks.py).

Se corre después de 10_arboles.py (esquiva sus troncos y cuadrados de tierra) y antes de 11_chunks.py. No mueve ningún árbol.

TODO ES ESTIMADO, por lo que se repite en las capturas de referencia (que solo se miraron): no hay un relevamiento de postes. De
OpenStreetMap salen las calles y algunos cestos (amenity=waste_basket). Reglas:
- Postes de un solo lado de cada calle, cada 25 a 35 m, con los cables a lo largo, cruces en las esquinas y alguna bajada a una casa.
- El lado es el que menos choca con las copas. Si un tramo atravesaría un edificio, ese cable no va.
- Faroles de brazo curvo (los mismos que ya se prenden de noche) en la avenida, del lado sin postes, y alrededor de la plaza Sarmiento.
- Canteros, tachos y postes de parada, sobre todo en la avenida; y los anotados cuadra por cuadra (LUGARES).
Nada va en la calzada, en una senda, en un cuadrado de tierra, en el paso a una puerta ni delante de un cartel.
"""
import json, math, zlib
from collections import defaultdict
import numpy as np
import shapely
from shapely import STRtree
from shapely.geometry import LineString, MultiLineString, Point, Polygon
from shapely.ops import linemerge
from arboles_vereda import cuadrado
from lector_osm import *
from muebles_pueblo import PATIOS
from props import prop

AVENIDA = "Avenida San Martín"
PASO_POSTES = 30, 25, 35            # metros entre postes: lo buscado y los límites
POSTES_FIJOS = [((893.0, 341.0), (-1, 0))]     # vistos en fotos: (dónde, hacia dónde queda la calle). El de la esquina de la YPF
TRAMO_MAX = 48                      # más separados que esto, no se tiende cable
ADENTRO = .42                       # del borde de la manzana (cordón) al eje del poste
ALTO_CABLES = 6.7                   # los cables más bajos; las copas que llegan más arriba molestan
AL_LARGO, CRUCE, BAJADA = 0, 1, 2   # tipos de tendido (ver app/src/calle.ts)

PASTO, ARBUSTOS, ROSAS = ({"con": c} for c in ("pasto", "arbustos", "rosas"))
NEGRO, VERDE_POSTE, CONTENEDOR = {"color": "#1b1d1f"}, {"color": "#3f6b45", "ancho": .42}, {"color": "#2f5a34", "alto": 1.05, "ancho": .72}
RADIO_PATIO = {"mesa-bar": 1.0, "cantero-madera": 1.7, "farola": .2, "parada": .3}       # lo que ocupa cada cosa, para que lo que va por regla la esquive
# Canteros y tachos anotados en la comparación con fotos, cuadra por cuadra: (desde dónde se miraba (E, N), rumbo, qué hay). A ojo.
LUGARES = {
    "1301": ((773, 297), 90, [("cantero-calle", PASTO)] * 4),
    "1261": ((739, 281), 0, [("tacho", NEGRO)]),
    "1398": ((876, 344), 0, [("cantero-calle", ARBUSTOS)] * 3),
    "920, la Policía": ((362, 123), 180, [("cantero-calle", ROSAS)] * 2),
    "747, Turismo": ((156, 35), 0, [("cantero-calle", ARBUSTOS)] * 3 + [("tacho", NEGRO)]),
    "801, Riche": ((216, 59), 90, [("cantero-calle", ARBUSTOS)] * 2),
    "833 Belgrano": ((326, 112), 270, [("cantero-calle", ARBUSTOS)] * 2 + [("tacho", CONTENEDOR)]),
    "876, El Maitén": ((282, 82), 0, [("tacho", CONTENEDOR)]),
    "Coronel Pérez": ((104, 7), 225, [("cantero-calle", ARBUSTOS)] * 2),
    "Parques Nacionales": ((-5, -28), 0, [("tacho", NEGRO)]),
    "Mamusia": ((-5, -33), 90, [("tacho", NEGRO)]),
}

leer_crudo = lambda n: json.loads((CRUDO / f"{n}.json").read_text(encoding="utf-8"))
centro, muebles, alcorques = leer_crudo("centro"), leer_crudo("muebles"), leer_crudo("alcorques")
mundo = json.loads((SALIDA / "mundo.json").read_text(encoding="utf-8"))
ox, oy = centro["origen"]
osm = leer()
azar = lambda *k: zlib.crc32(repr([round(v, 1) if isinstance(v, float) else v for v in k]).encode()) / 2 ** 32
aro = lambda a: list(zip(a[::2], a[1::2]))

# ---------- dónde hay vereda (los canteros del medio de la calle no llevan nada)
manzanas = [p for p in (Polygon(aro(m)) for m in centro["manzanas"]) if p.area > 400]
bordes = [LineString(m.exterior.coords) for m in manzanas]
arbol_manzanas, arbol_bordes = STRtree(manzanas), STRtree(bordes)
asfalto = shapely.union_all([Polygon(aro(a[0]), [aro(h) for h in a[1:]]).buffer(0) for a in centro["asfalto"]])
shapely.prepare(asfalto)

# ---------- lo que no se puede pisar ni tapar
casas = [g for g in (poligono(e) for e in osm if e["type"] != "node" and "building" in e.get("tags", {})) if not g.is_empty]
puertas, obras = [], []                                             # el paso de cada entrada o cartel hasta la calle; y cercos, galerías y pórticos
for e in leer_crudo("edificios")["edificios"]:
    f = e.get("detalle", {})
    lados = [l for r in e["anillos"] for q in [np.array(r).reshape(-1, 2) + (ox, oy)] for l in zip(q, np.roll(q, -1, 0))]
    casas += [p for p in (Polygon(np.array(r).reshape(-1, 2) + (ox, oy)).buffer(0) for r in e["anillos"][:1]) if not p.is_empty]
    for k, en in [(q[0], q[1]) for q in f.get("porches", [])] + [(q[0], None) for q in [f.get("cartel")] if q] + [(q[0], q[1]) for q in f.get("carteles", [])]:
        p, q = lados[k]; d = (q - p) / np.linalg.norm(q - p); m = (p + q) / 2 if en is None else p + d * en
        puertas.append(LineString([m, m + np.array([d[1], -d[0]]) * 6]))
    obras += [(LineString(lados[k]), sale + .3) for k, sale in f.get("galeria", [])]
    obras += [(LineString(np.array(r).reshape(-1, 3)[:, :2] + (ox, oy)), .45) for r in f.get("cerco", []) if len(r) >= 6]
    obras += [(Point(np.array(q[:2]) + (ox, oy)), 1.2) for q in np.array(f.get("portico", []) + f.get("mastil", [])).reshape(-1, 3)]
casas += [p for _, p in faltantes()]
arbol_casas = STRtree(casas)

VEDA = []                                                           # (geometría, aire de más que hay que dejarle)
VEDA += [(p, .9) for p in puertas] + obras
cebra = np.array(centro["cebra"]).reshape(-1, 3, 3)[:, :, :2] + (ox, oy)
VEDA += [(shapely.union_all(shapely.buffer(shapely.polygons(cebra), .005)), .9)]
VEDA += [(cuadrado(x, y, (ex, ey), lado), .15) for x, y, ex, ey, lado, *_ in alcorques["cuadrados"]]
VEDA += [(Point(p[:2]), 1.8) for p in json.loads((SALIDA / "carteles.json").read_text(encoding="utf-8"))["postes"]]
pisos = [Polygon([(v[i + k] + ox, v[i + k + 1] + oy) for k in (0, 3, 6)]) for s in centro["veredas"] if s["id"].startswith(("caminos-", "explanada-")) for v in [s["v"]] for i in range(0, len(v), 9)]
VEDA += [(shapely.union_all([g.buffer(.02) for g in pisos if g.area > 1e-3]), .1)]
AIRE = {"cartel-poste": 1.8, "cartel-madera": 2.2, "cartel-parque": 2.5, "panel": 1.6, "monumento-esquina": 2.5, "monumento": 4, "fuente": 2.5, "monolito": 2.5, "puesto-feria": 2.2, "puesto-feria-2": 2.2,
        "cantero": 1.5, "banco": 1.2, "tronco-banco": 1.6, "murete": 1.2, "cordon-amarillo": None, "arbusto": .7, "piedra": .4}
VEDA += [(Point(q[0] + ox, q[1] + oy), AIRE.get(t, .9)) for t, l in muebles["puestos"].items() if AIRE.get(t, .9) for q in l]
VEDA += [(LineString(aro(t)), centro["rampas"]["fondo"]) for l in centro["rampas"]["lineas"].values() for t in l if len(t) >= 4]     # las rampas quedan libres
VEDA += [(Point(31.4 + ox, 64.8 + oy), 3.6), (Point(-65 + ox, -30.5 + oy), 4.5)]        # entradas de la municipalidad y de Parques
VEDA += [(LineString([(297.1, 217.3), (290.6, 219.9)]), 2.2)]        # la puerta de Gendarmería, en la ochava de Roca y Belgrano
# Las puertas y pórticos de las fichas (frentes): por delante se entra, así que ahí no va nada
for e in json.loads((CRUDO / "edificios.json").read_text(encoding="utf-8"))["edificios"]:
    f = e.get("detalle", {}); lados = [l for r in e["anillos"] for q in [np.array(r).reshape(-1, 2) + (ox, oy)] for l in zip(q, np.roll(q, -1, 0))]
    for q in [f.get("frente_ochava"), *f.get("frentes", [])]:
        if q and (q.get("puerta") or q.get("portico")):
            a, b = lados[q["lado"]]; L = np.linalg.norm(b - a); t = (b - a) / L; c = a + t * q.get("en", L / 2); n = np.array([t[1], -t[0]])
            VEDA.append((LineString([c, c + n * 7]), max((q.get("puerta") or {}).get("ancho", 1), (q.get("portico") or {}).get("ancho", 1)) / 2 + .2))
VEDA.append((Polygon([[364.16, 154.71], [406.23, 172.56], [415.06, 151.76], [372.99, 133.9]]), 0))      # la galería del 970 de San Martín trae lo suyo (galeria.ts)
VEDA.append((Polygon([[586.97, 209.92], [585.16, 214.26], [557.67, 202.76], [568.67, 176.47], [572.17, 177.93], [564.07, 197.3], [565.76, 201.05]]), 0))      # la esquina de Bunker trae su vereda (bunker.ts)
VEDA.append((Polygon([[212.27, 48.84], [120.22, 9.77], [117.99, 15.01], [210.05, 54.09]]), 0))      # la vereda del 779 de San Martín trae lo suyo (cuadra779.ts)
arbol_veda = STRtree([g for g, _ in VEDA])

# ---------- árboles cercanos: tronco para no chocar, copa para los cables
todos = np.load(CRUDO / "arboles.npy", mmap_mode="r")
cerca = np.zeros(len(todos), bool)
for (a, b), r in DETALLE:
    cerca |= (np.abs(todos[:, 0] - a) < r + 60) & (np.abs(todos[:, 1] - b) < r + 60)
arboles = np.array(todos[cerca]); troncos = shapely.points(arboles[:, :2]); arbol_troncos = STRtree(troncos)

puestos, cables = defaultdict(list), []
ocupado = defaultdict(list)                                          # grilla de 4 m: (punto, radio) de lo que ya se puso


def libre(p, radio):
    """Si entra algo de ese radio en `p`: sobre una vereda, sin pisar nada. Adentro de una manzana no hay calzada."""
    punto = Point(p)
    m = next((manzanas[i] for i in arbol_manzanas.query(punto, predicate="intersects")), None)
    if m is None or m.exterior.distance(punto) < .33:
        return False
    if len(arbol_casas.query(punto, predicate="dwithin", distance=radio + .25)):
        return False
    if any(VEDA[i][0].distance(punto) < VEDA[i][1] + radio - .1 for i in arbol_veda.query(punto, predicate="dwithin", distance=5 + radio)):
        return False
    if len(arbol_troncos.query(punto, predicate="dwithin", distance=radio + .55)):
        return False
    i, j = int(p[0] // 4), int(p[1] // 4)
    return all(math.dist(p, q) > radio + r for u in (-1, 0, 1) for v in (-1, 0, 1) for q, r in ocupado[i + u, j + v])


def repetido(que, p):
    """Si ya hay un tacho al lado: el mismo puede venir de una foto (muebles_pueblo.py), de LUGARES, de la regla de la calle y de OSM."""
    return que == "tacho" and any(math.dist((q[0] + ox, q[1] + oy), p) < 4 for l in (muebles["puestos"].get(que, []), puestos[que]) for q in l)


def poner(tipo, p, frente, radio, datos=None, escala=1.0):
    """`frente`: hacia dónde mira (este, norte)."""
    puestos[tipo].append([round(float(p[0] - ox), 2), round(float(p[1] - oy), 2), round(math.atan2(-frente[0], frente[1]), 3), escala] + ([datos] if datos else []))
    ocupado[int(p[0] // 4), int(p[1] // 4)].append(((float(p[0]), float(p[1])), radio))


def al_cordon(linea, s, lado, adentro):
    """Desde el metro `s` del eje de una calle, hacia un lado (+1 izquierda): el punto `adentro` m vereda adentro y hacia dónde queda la calle."""
    a, b = (np.array(linea.interpolate(min(max(s + k, 0), linea.length)).coords[0]) for k in (-1.5, 1.5))
    if np.linalg.norm(b - a) < .5:
        return None
    t = (b - a) / np.linalg.norm(b - a); n = np.array([-t[1], t[0]]) * lado; p = np.array(linea.interpolate(s).coords[0])
    rayo = LineString([p + n * 1.5, p + n * 15])
    golpes = [q for i in arbol_bordes.query(rayo, predicate="intersects") for q in shapely.get_coordinates(rayo.intersection(bordes[i]))]
    if not golpes:
        return None
    c = min(golpes, key=lambda q: np.linalg.norm(q - p))
    return c + n * adentro, -n


def copas_en(a, b):
    """Árboles cuya copa atraviesa el tramo de cables de `a` a `b`."""
    tramo = LineString([a, b]); k = arbol_troncos.query(tramo, predicate="dwithin", distance=5)
    return sum(1 for i in k if arboles[i, 2] > ALTO_CABLES + .3 and tramo.distance(troncos[i]) < arboles[i, 3] * .65)


def por_edificio(a, b, salvo=None):
    return any(i != salvo and casas[i].intersection(LineString([a, b])).length > .05 for i in arbol_casas.query(LineString([a, b]), predicate="intersects"))


# ---------- las calles: cada nombre, en tramos corridos
por_nombre = defaultdict(list)
for tipo, ancho, nombre, p, *_ in mundo["vias"]:
    if tipo in (0, 1) and ancho >= 5 and nombre:
        l = LineString(aro(p))
        if any(l.distance(Point(c)) < r for c, r in DETALLE):
            por_nombre[nombre].append(l)
calles = {}
for nombre, partes in sorted(por_nombre.items()):
    junta = linemerge(MultiLineString(partes)) if len(partes) > 1 else partes[0]
    calles[nombre] = sorted((g for g in getattr(junta, "geoms", [junta]) if g.length > 20), key=lambda g: g.coords[0])


def buscar_postes(lineas, lado):
    """Por cada tramo de calle, los postes de un lado: lista de (punto, hacia la calle)."""
    paso, minimo, maximo = PASO_POSTES; filas = []
    for l in lineas:
        fila, s, antes = [], 4.0, None
        while s < l.length - 2:
            elegido = None
            # primero lo más parecido al paso buscado; si ese tramo atravesaría una copa, se prueba más corto, más largo o más cerca del cordón
            for d, adentro in ((d, q) for d in sorted(range(-(paso - minimo) if antes is not None else 0, maximo - paso + 9), key=lambda d: (abs(d) > maximo - paso, abs(d))) for q in (ADENTRO, .34)):
                q = al_cordon(l, min(max(s + d, 0), l.length), lado, adentro)
                if q is None or not en_detalle(*q[0]) or (antes is not None and math.dist(q[0], antes) < minimo - 4) or not libre(q[0], .16):
                    continue
                limpio = antes is None or not (copas_en(antes, q[0]) or por_edificio(antes, q[0]))
                if elegido is None or limpio:
                    elegido = s + d, q
                if limpio:
                    break
            if elegido:
                s, q = elegido; fila.append(q); antes = q[0]; s += paso + (azar(*q[0].tolist()) - .5) * 4
            else:
                s += 9
        filas.append(fila)
    return filas


def tramos_de(fila):
    return [(a[0], b[0]) for a, b in zip(fila, fila[1:]) if math.dist(a[0], b[0]) < TRAMO_MAX and not por_edificio(a[0], b[0])]


for p, calle in POSTES_FIJOS:
    ocupado[int(p[0] // 4), int(p[1] // 4)].append((p, .16))
# La avenida primero, que las demás le dejen el lugar. El lado de cada calle: el que junta más postes y atraviesa menos copas.
LADOS, filas_de, sin_cable = {}, {}, 0
for nombre in sorted(calles, key=lambda n: (n != AVENIDA, -sum(l.length for l in calles[n]), n)):
    pruebas = {}
    for lado in (1, -1):
        guardado = {k: list(v) for k, v in ocupado.items()}
        filas = buscar_postes(calles[nombre], lado)
        ocupado = defaultdict(list, guardado)                        # la prueba no ocupa lugar
        hechos = [t for f in filas for t in tramos_de(f)]
        pruebas[lado] = (len(hechos) * 2 - sum(min(2, copas_en(*t)) for t in hechos), filas)
    LADOS[nombre] = max(pruebas, key=lambda k: pruebas[k][0]); filas = []
    for fila in pruebas[LADOS[nombre]][1]:
        buena = []
        for p, calle in fila:
            if libre(p, .16):
                buena.append((p, calle)); ocupado[int(p[0] // 4), int(p[1] // 4)].append(((float(p[0]), float(p[1])), .16))
        filas.append(buena)
    filas_de[nombre] = filas

postes = []                                                          # (punto, hacia la calle, calle)
for nombre, filas in filas_de.items():
    for fila in filas:
        postes += [(p, calle, nombre) for p, calle in fila]
        for a, b in tramos_de(fila):
            cables.append((a, b, AL_LARGO))
postes += [(np.array(p), np.array(calle, float), "fijo") for p, calle in POSTES_FIJOS]
for i, (p, calle, _) in enumerate(postes):
    datos = {"caja": True} if azar(float(p[0]), float(p[1]), 1) < .11 else ({"madera": False} if azar(float(p[0]), float(p[1]), 2) < .3 else None)
    puestos["poste"].append([round(float(p[0] - ox), 2), round(float(p[1] - oy), 2), round(math.atan2(-calle[0], calle[1]), 3), 1.0] + ([datos] if datos else []))

# Cruces en las esquinas: de cada poste al más cercano de otra calle, pasando por arriba del asfalto
arbol_postes = STRtree([Point(p) for p, *_ in postes]); cruzados = set(); pares = []
for i, (p, _, nombre) in enumerate(postes):
    for j in arbol_postes.query(Point(p), predicate="dwithin", distance=34):
        if j > i and postes[j][2] != nombre:
            pares.append((math.dist(p, postes[j][0]), i, int(j)))
for d, i, j in sorted(pares):
    a, b = postes[i][0], postes[j][0]
    if d > 8 and i not in cruzados and j not in cruzados and asfalto.intersects(LineString([a, b])) and not por_edificio(a, b):
        cables.append((a, b, CRUCE)); cruzados |= {i, j}

# Bajadas: de un poste de cada tres, una línea a la casa de enfrente
bajadas = 0
for i, (p, calle, _) in enumerate(postes):
    if azar(float(p[0]), float(p[1]), 3) > .34:
        continue
    frente = Point(p + calle * 14); k = arbol_casas.query_nearest(frente, max_distance=10)
    if not len(k):
        continue
    q = np.array(shapely.shortest_line(Point(p), casas[k[0]]).coords[1]); d = math.dist(p, q)
    if 7 < d < 26 and asfalto.intersects(LineString([p, q])) and not por_edificio(p, q, salvo=k[0]):
        cables.append((p, p + (q - p) * ((d - .03) / d), BAJADA)); bajadas += 1

# ---------- faroles de brazo curvo (los de siempre: se prenden de noche). En la avenida, del lado sin postes
for l in calles.get(AVENIDA, []):
    s = 9.0
    while s < l.length - 6:
        for d in (0, 2, -2, 4, -4, 6, -6):
            q = al_cordon(l, min(max(s + d, 0), l.length), -LADOS[AVENIDA], .5)
            if q and en_detalle(*q[0]) and libre(q[0], .2):
                poner("farola", q[0], q[1], .2); break
        s += 31
# plaza Sarmiento: por fuera de la avenida (que ya tiene), alrededor de su manzana
verde = poligono(next(e for e in osm if e["id"] == SARMIENTO))
m = max(manzanas, key=lambda m: m.intersection(verde).area); borde = m.exterior
avenida = shapely.union_all(calles.get(AVENIDA, []))
for k in range(int(borde.length // 27)):
    s = (k + .5) * borde.length / int(borde.length // 27)
    for d in (0, 2, -2, 4, -4):
        a, b = (np.array(borde.interpolate((s + d + e) % borde.length).coords[0]) for e in (-.6, .6))
        t = (b - a) / np.linalg.norm(b - a); n = np.array([t[1], -t[0]])
        if m.contains(Point((a + b) / 2 + n)):
            n = -n                                                   # n: hacia la calle
        p = (a + b) / 2 - n * .5
        if avenida.distance(Point(p)) > 14 and libre(p, .2) and not any(math.dist(p, q) < 6 for q, *_ in postes):
            poner("farola", p, n, .2); break

# ---------- los patios de los bares (muebles_pueblo.py): van acá, y no con los muebles, para que en Potato se apaguen junto con lo demás de la calle
for lugar, patio in PATIOS.items():
    (e, n), mira = patio["centro"], math.radians(patio["mira"]); fuera = np.array([math.sin(mira), math.cos(mira)]); derecha = np.array([-fuera[1], fuera[0]])
    for clave, s, o, giro, datos in patio["cosas"]:      # claves del catálogo de props
        que, datos = prop(clave, datos)
        p = np.array([e, n]) + derecha * s + fuera * o; g = mira + math.radians(giro)
        poner(que, p, (math.sin(g), math.cos(g)), RADIO_PATIO.get(que, .5), datos)

# ---------- lo anotado en cada lugar: en el cordón más cercano a lo que se miraba, en fila, donde entre
sin_lugar = []
for lugar, ((e, n), rumbo, cosas) in LUGARES.items():
    mira = Point(e + 9 * math.sin(math.radians(rumbo)), n + 9 * math.cos(math.radians(rumbo)))
    borde = bordes[arbol_bordes.query_nearest(mira)[0]]; m = manzanas[arbol_bordes.query_nearest(mira)[0]]; s0 = borde.project(mira)
    for que, datos in cosas:
        largo = que == "cantero-calle"; adentro, radio = (.62, 1.0) if largo else (.5, .3)
        for d in sorted((k * .75 for k in range(-24, 25)), key=abs):
            a, b = (np.array(borde.interpolate((s0 + d + k) % borde.length).coords[0]) for k in (-.6, .6))
            t = (b - a) / np.linalg.norm(b - a); n_ = np.array([t[1], -t[0]])
            if m.contains(Point((a + b) / 2 + n_)):
                n_ = -n_                                             # n_: hacia la calle
            p = (a + b) / 2 - n_ * adentro
            if all(libre(p + t * u, .3 if largo else radio) for u in ((-.75, 0, .75) if largo else (0,))):
                if not repetido(que, p):
                    poner(que, p, n_, radio, datos)
                break
        else:
            sin_lugar.append(f"{que} en {lugar}")
print("anotados sin lugar:", sin_lugar)

# ---------- canteros, tachos y paradas
for nombre in (AVENIDA,):
    for lado in (1, -1):
        for l in calles.get(nombre, []):
            for que, desde, cada, adentro, radio in (("parada", 16 if lado > 0 else 106, 190, .45, .2), ("tacho", 24 if lado > 0 else 47, 55, .5, .3), ("cantero-calle", 36 if lado > 0 else 13, 37, .62, 1.0)):
                s = float(desde)
                while s < l.length - 6:
                    for d in (0, 2, -2, 4, -4, 6, -6, 9, -9):
                        q = al_cordon(l, min(max(s + d, 0), l.length), lado, adentro)
                        if not q or not en_detalle(*q[0]):
                            continue
                        p, calle = q; t = np.array([calle[1], -calle[0]])
                        if not all(libre(p + t * u, .3 if radio > .5 else radio) for u in ((-.75, 0, .75) if radio > .5 else (0,))):
                            continue
                        datos = {"color": "#1b1d1f"} if que == "tacho" else ({"con": ("arbustos", "pasto", "arbustos")[int(azar(float(p[0]), float(p[1]), 4) * 3)]} if que == "cantero-calle" else None)
                        if not repetido(que, p):
                            poner(que, p, calle, radio, datos)
                        break
                    s += cada
# Bancos de espaldas a la calle, macetas y más tachos en la avenida; tachos sueltos en las otras calles de comercios (cantidades a ojo de las fotos).
# Siempre en la franja del cordón, donde ya están los árboles: el paso de la gente queda como estaba
for nombre, cosas in {AVENIDA: (("banco", 30, 58, .75, .8), ("maceton", 8, 44, .6, .4), ("tacho", 60, 55, .5, .3)), **{c: (("tacho", 30, 80, .5, .3), ("banco", 55, 130, .75, .8)) for c in ("Teniente General Roca", "General Villegas", "Perito Moreno", "Eduardo Elordi", "Capitán Adolfo Drury")}}.items():
    if nombre not in calles:
        print("sin calle:", nombre)
    for lado in (1, -1):
        for l in calles.get(nombre, []):
            for que, desde, cada, adentro, radio in cosas:
                for s in np.arange(desde + (cada / 2 if lado < 0 else 0), l.length - 6, cada):
                    for d in (0, 2, -2, 4, -4, 6, -6, 9, -9):
                        q = al_cordon(l, min(max(s + d, 0), l.length), lado, adentro)
                        if not q or not en_detalle(*q[0]) or math.dist(q[0], PLAZA) > 750:
                            continue
                        p, calle = q; t = np.array([calle[1], -calle[0]])
                        if all(libre(p + t * u, .35 if radio > .5 else radio) for u in ((-.7, 0, .7) if radio > .5 else (0,))):
                            if not repetido(que, p):
                                poner(que, p, -calle if que == "banco" else calle, radio, {"color": "#1b1d1f"} if que == "tacho" else None)
                            break
# frente a la ochava de Gendarmería no hay bancos (fotos)
puestos["banco"] = [q for q in puestos["banco"] if math.dist((q[0] + ox, q[1] + oy), (297, 221)) > 14]
# cestos que sí están en el mapa: a la vereda más cercana, si está a pocos metros
cestos = 0
for e in osm:
    if e["type"] == "node" and e.get("tags", {}).get("amenity") == "waste_basket":
        x, y = A_LOCAL.transform(e["lon"], e["lat"]); punto = Point(x, y)
        k = arbol_bordes.query_nearest(punto, max_distance=5)
        if not en_detalle(x, y) or not len(k):
            continue
        c = bordes[k[0]].interpolate(bordes[k[0]].project(punto))
        for dx, dy in ((i * .7, j * .7) for i in range(-3, 4) for j in range(-3, 4)):
            p = np.array([c.x + dx, c.y + dy])
            if bordes[k[0]].distance(Point(p)) < 1.1 and libre(p, .3):
                if not repetido("tacho", p):
                    poner("tacho", p, np.array([0, 1]), .3); cestos += 1
                break

# ---------- guardar
fila = lambda a, b, t: [round(float(v), 2) for v in (a[0] - ox, a[1] - oy, b[0] - ox, b[1] - oy)] + [t]
(CRUDO / "calle.json").write_text(json.dumps({"origen": [ox, oy], "puestos": puestos, "cables": [fila(*c) for c in cables]}, separators=(",", ":")), encoding="utf-8")
largos = [math.dist(a, b) for a, b, t in cables if t == AL_LARGO]
print({k: len(v) for k, v in puestos.items()}, "| tramos:", len(largos), "de", round(float(np.median(largos))), "m (mediana),", sum(t == CRUCE for *_, t in cables), "cruces,", bajadas, "bajadas | cestos del mapa", cestos,
      "| tramos que rozan copas:", sum(bool(copas_en(a, b)) for a, b, t in cables if t == AL_LARGO), "|", (CRUDO / "calle.json").stat().st_size // 1000, "kB")
for nombre in (AVENIDA, "General Villegas", "Teniente General Roca"):
    if nombre in LADOS:
        print(" ", nombre, "- postes a la", "izquierda" if LADOS[nombre] > 0 else "derecha", "del eje;", sum(map(len, filas_de[nombre])))
