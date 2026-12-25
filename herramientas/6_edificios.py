"""Edificios de las zonas con detalle (zona.py), estén o no en una manzana con vereda -> datos/crudo/edificios.json (lo reparte 11_chunks.py).

El contorno es real (OpenStreetMap). Altura, techo y materiales: primero lo que diga el catálogo
(app/public/texturas/edificios.json), después OSM, y si no hay nada, reglas fijas por tamaño y ubicación.
El azar usa el identificador del edificio: siempre sale igual. Se corre después de 5_centro.py.
"""
import json, math, random, re
import numpy as np
import shapely
from shapely import STRtree
from shapely.geometry import Point, Polygon
from shapely.geometry.polygon import orient
from lector_osm import *
import alas, ladera, hastiales
from techos import PEGADO, techo_dos_aguas, techo_faldones

PISO = 2.9
ALTO_LOCAL = 3.4      # comercio de una sola planta: que entren la vidriera, el cartel y el alero (estimado de las fotos)
centro = json.loads((CRUDO / "centro.json").read_text(encoding="utf-8"))
catalogo = json.loads((RAIZ / "app/public/texturas/edificios.json").read_text(encoding="utf-8"))["edificios"]
mundo = json.loads((SALIDA / "mundo.json").read_text(encoding="utf-8"))
N, PASO = mundo["n"], mundo["paso"]
h = np.fromfile(SALIDA / "terreno.bin", "<u2").reshape(N, N) / 20
manzanas = shapely.union_all([Polygon(list(zip(m[::2], m[1::2]))) for m in centro["manzanas"]]); shapely.prepare(manzanas)
borde_manzanas = manzanas.boundary
ox, oy = centro["origen"]
COMERCIAL = 330       # metros a la plaza: hasta dónde casi todo lo que da a la calle es comercio
bordes_tierra = shapely.union_all([LineString(list(zip(l[::2], l[1::2]))) for m in centro["tierra"].values() for l in m])      # sobre las calles de tierra no hay comercios por regla

def altura(x, y):
    u, v = (x - X0) / PASO, (Y1 - y) / PASO; i, j = int(u), int(v); a, b = u - i, v - j
    return (h[j, i] * (1 - a) + h[j, i + 1] * a) * (1 - b) + (h[j + 1, i] * (1 - a) + h[j + 1, i + 1] * a) * b

def del_juego(x, y):
    """El terreno como lo dibuja el juego (dos triángulos por celda, no bilineal)."""
    u, v = (x - X0) / PASO, (Y1 - y) / PASO; i, j = int(u), int(v); a, b = u - i, v - j
    no, ne, so, se = h[j, i], h[j, i + 1], h[j + 1, i], h[j + 1, i + 1]
    return no + a * (ne - no) + b * (so - no) if a + b <= 1 else se + (1 - a) * (so - se) + (1 - b) * (ne - se)

lista = []
for e in leer():
    t = e.get("tags", {})
    if e["type"] != "node" and "building" in t and t["building"] not in ("roof", "construction"):
        for k, p in enumerate(partes(poligono(e))):
            p = p.simplify(0.15)
            if p.area > 6 and (en_detalle(p.centroid.x, p.centroid.y) or manzanas.contains(p.representative_point())):
                lista.append((f"{e['id']}" + (f"-{k}" if k else ""), t, orient(p, 1)))
lista += [(str(i), {"building": "yes"}, orient(p, 1)) for i, p in faltantes() if en_detalle(p.centroid.x, p.centroid.y) or manzanas.contains(p.representative_point())]      # los de 5_contornos.py
for id_, m in catalogo.items():       # los que no están en el mapa: contorno estimado, en metros (este, norte) como los muestra la app
    if "anillo" in m:
        lista.append((id_, {"building": "yes"}, orient(Polygon(m["anillo"]), 1)))
lista = [q for q in lista if not catalogo.get(q[0], {}).get("oculto")]      # reemplazados por contornos del catálogo
def escalonar(q):
    id_, t, p = q
    if p.area < 600 or any(catalogo.get(id_, {}).get(k) for k in ("hito", "entero", "anillo")):
        return [q]
    z = [altura(x, y) for x, y in p.exterior.segmentize(3).coords]
    trozos = sorted(alas.alas(p), key=lambda g: -g.area) if max(z) - min(z) > 4 else []
    return [(id_ + (f"-a{i}" if i else ""), t, orient(g.simplify(.05), 1)) for i, g in enumerate(trozos) if g.area > 12] or [q]
lista = [r for q in lista for r in escalonar(q)]
arbol = STRtree([p for _, _, p in lista])

MUROS = {"revoque": ["#efe6d2", "#f5f2ea", "#dfc79c", "#c9b08a", "#d8d3c6", "#a9cfc0"], "madera": ["#ffedd2", "#ffd6a6", "#f2bc88", "#dfa877"], "piedra": ["#ffffff"], "ladrillo": ["#ffffff"], "bola": ["#ffffff"], "tablas": ["#c9a888"]}
VANOS = {      # (abajo, arriba): separación entre ejes, ancho, alto y antepecho
    "chico": [((3, 1.2, 1.1, 1), (3, 1, 1, 1)), ((3.6, 1.8, 1.1, 1), (3, 1.2, 1.1, .9))],
    "casa": [((3.4, 1.9, 1.3, .8), (2.8, 1.1, 1.2, .9)), ((3, 1.2, 1.4, .8), (3, 1.2, 1.2, .9)), ((4, 2.4, 1.3, .8), (3.2, 1.6, 1.2, .9))],
    "grande": [((3.6, 2.4, 1.6, .6), (2.8, 1.5, 1.3, .8)), ((3, 1.4, 1.8, .4), (3, 1.4, 1.5, .6))],
}
TECHOS = [("chapa", "#484e56", 8), ("chapa", "#58735f", 3), ("chapa", "#96594a", 2), ("chapa", "#b4b9bd", 2), ("tejuela", "#ffffff", 3)]

def ochava(p):
    """Un lado corto que corta la esquina entre dos largos, girando unos 45° con cada uno."""
    c = np.array(p.exterior.coords)[:-1]; l = np.roll(c, -1, axis=0) - c; m = np.linalg.norm(l, axis=1)
    giro = lambda i, j: math.degrees(math.acos(float(np.clip(l[i] @ l[j] / (m[i] * m[j] or 1), -1, 1))))
    n = len(c)
    return n > 4 and any(1.8 < m[k] < 9 and m[k - 1] > m[k] and m[(k + 1) % n] > m[k] and 30 < giro((k - 1) % n, k) < 60 and 30 < giro(k, (k + 1) % n) < 60 for k in range(n))

def numero(v, d=None):
    try:
        return float(str(v).split()[0].replace(",", "."))
    except (ValueError, IndexError):
        return d

NAVE = dict(area=900, ancho=15, largo=90, alto=3.2, alero=.7, pend=math.tan(math.radians(22)))      # plantas enormes: cuerpos en paralelo, a dos aguas tendidas
TONOS_NAVE = ["#41474e", "#5a6a5e", "#7c848a", "#8f959a", "#7a4a40"]

def doble_techo(techo, p, alero, pend, metido):
    """Un segundo techo más chico y levantado sobre el principal (estimado), con sus paredes."""
    dentro = p.buffer(-metido, join_style="mitre", mitre_limit=2)
    dentro = max(partes(dentro), key=lambda q: q.area, default=None) if not dentro.is_empty else None
    if dentro is None or dentro.area < 12:
        return techo
    dentro = orient(dentro.simplify(.2), 1)
    arriba = techo_faldones(dentro, .45, pend)
    sube = min(techo[3], metido * pend) + .9
    alzar = lambda tris: [[[x, y, z + sube] for x, y, z in t] for t in tris]
    paredes = []
    for a, b in zip(dentro.exterior.coords, dentro.exterior.coords[1:]):
        A, B, C, D = [*a, 0], [*b, 0], [*b, sube], [*a, sube]
        paredes += [[A, B, C], [A, C, D]]
    return techo[0] + alzar(arriba[0]), techo[1] + paredes, techo[2] + alzar(arriba[2]), sube + arriba[3]

# ---------- frentes sobre la avenida San Martín y los hechos a mano en otras calles: galerías, hastiales, porches, balcones, torres y carteles
elementos = leer()
avenida = shapely.union_all([LineString(linea(e["geometry"])) for e in elementos if e["type"] == "way" and e.get("tags", {}).get("name") == "Avenida San Martín"])
asfalto = shapely.union_all([Polygon(q[0], q[1:]).buffer(0) for q in ([list(zip(a[::2], a[1::2])) for a in m] for m in centro["asfalto"])]); shapely.prepare(asfalto)
comercios = [(Point(*linea([e])[0]), e["tags"]["name"]) for e in elementos if e["type"] == "node" and e.get("tags", {}).get("name") and any(k in e["tags"] for k in ("shop", "amenity", "tourism", "office"))]

f = SALIDA / "carteles.json"     # los postes de esquina, si ya se corrió 7_carteles.py
postes = [Point(q[:2]) for q in json.loads(f.read_text(encoding="utf-8"))["postes"]] if f.exists() else []

def detalle(via, mano, t, p, lados):
    """Traduce lo que dice el catálogo a lados del contorno. `lados`: (número, a, b, normal, da a la calle)."""
    cerca = [(k, a, b) for k, a, b, n, calle in lados if np.linalg.norm(b - a) > 2.4 and via.distance(Point((a + b) / 2)) < 24
             and via.distance(Point((a + b) / 2 + n * 2)) < via.distance(Point((a + b) / 2)) - 1.5]
    if not cerca:
        return {}
    justo = min(via.distance(Point((a + b) / 2)) for _, a, b in cerca)
    frente = [c for c in cerca if via.distance(Point((c[1] + c[2]) / 2)) < justo + 2.5]     # de izquierda a derecha, vistos desde la calle
    largos = [float(np.linalg.norm(b - a)) for _, a, b in frente]; total = sum(largos)

    def lugar(f):                                              # fracción del frente -> [lado, metros desde su comienzo]
        s = f * total
        for (k, _, _), l in zip(frente, largos):
            if s <= l:
                return [k, round(s, 2)]
            s -= l
        return [frente[-1][0], round(largos[-1], 2)]

    largo_de = {k: float(np.linalg.norm(b - a)) for k, a, b, *_ in lados}
    sitio = lambda g: [g["lado"], round(g["en"] * largo_de[g["lado"]], 2)] if "lado" in g else lugar(g["en"])      # con "lado", la fracción es de ese lado y no de todo el frente

    vereda = lambda a, b: round(min([2.4, asfalto.distance(LineString([a, b])) - .3, *(q.distance(LineString([a, b])) - .5 for q in postes)]), 2)     # hasta dónde puede salir un techo
    d = {}
    if mano.get("galeria"):
        d["galeria"] = [[k, vereda(a, b)] for k, a, b, _, calle in lados if k in mano["galeria_en"]] if "galeria_en" in mano else [[k, vereda(a, b)] for k, a, b, _, calle in lados
                        if (calle or k in [f[0] for f in frente]) and vereda(a, b) > .5 and np.linalg.norm(b - a) > 1 and via.distance(Point((a + b) / 2)) < justo + 14]
        d["galeria"] = [[k, min(s, mano.get("galeria_sale", s))] for k, s in d["galeria"] if s > .3]      # sin lugar no hay techito: con una medida negativa salía una punta volando
        d["color_galeria"] = mano["galeria"] if isinstance(mano["galeria"], str) else "#484e56"
    for q in ("hastiales", "porches"):
        v = mano.get(q)
        if v:
            v = [{"en": (i + .5) / v} for i in range(v)] if isinstance(v, int) else v
            d[q] = []
            for g in v:
                k, s = sitio(g); ancho = g.get("ancho", min(4, total / len(v) * .8)); l = largo_de[k]
                ancho = round(min(ancho, l), 2)
                d[q].append([k, round(min(max(s, ancho / 2), l - ancho / 2), 2), ancho, int(g.get("desde", 1)), 1 if g.get("cristal") else 0, *([g["muro"]] if g.get("muro") else [])] if q == "hastiales" else
                            [k, round(min(max(s, ancho / 2), l - ancho / 2), 2), ancho, max(.6, next(vereda(a, b) for j, a, b, *_ in lados if j == k))])
    if mano.get("balcon"):
        d["balcon"] = [[k, z] for z in mano["balcon"] for (k, _, _), l in zip(frente, largos) if l > 3 and k in mano.get("balcon_en", [k])]
    if mano.get("balcon_curvo"):
        d["balcon_curvo"] = mano["balcon_curvo"]
    if mano.get("entramado"):
        d["entramado"] = [f[0] for f in frente]
    if mano.get("torres"):
        d["torres"] = [[*sitio(g), g.get("ancho", 4), g["pisos"], g.get("punta", 2), g.get("muro", ""), g.get("lados", 4), *([g["color"]] if g.get("color") else [])] for g in mano["torres"]]
    if mano.get("cruz"):       # la cruz verde de las farmacias, a una fracción del frente
        d["cruz"] = lugar(mano["cruz"])
    if mano.get("frontis"):    # tablero de madera levantado sobre el alero, con su cartel
        v = mano["frontis"]; k, s = lugar(v["en"]); l = largos[[f[0] for f in frente].index(k)]; ancho = min(v["ancho"], l)
        d["frontis"] = [k, round(min(max(s, ancho / 2), l - ancho / 2), 2), round(ancho, 2), v["alto"], v.get("sale", .75), v["texto"]]
    if mano.get("pasaje"):
        d["pasaje"] = [*lugar(mano["pasaje"]["en"]), mano["pasaje"]["ancho"]]
    if mano.get("reloj"):
        d["reloj"] = [*sitio(mano["reloj"]), mano["reloj"]["alto"], *([mano["reloj"]["radio"]] if "radio" in mano["reloj"] else [])]
    propio = t.get("name") if any(k in t for k in ("shop", "amenity", "tourism", "office")) else None
    nombre = mano.get("cartel", None if mano.get("frontis") else propio or next((n for q, n in comercios if q.distance(p) < 2 and q.distance(via) < 40), None))
    if nombre:
        k = frente[int(np.argmax(largos))][0]; d["cartel"] = [k, nombre]
    return d

def rasgos(mano, p, lados):
    """Remates, voladizos y paños que van en todos los lados a la calle (no sólo en el frente principal)."""
    calle = {k: (a, b) for k, a, b, _, al_frente in lados if al_frente and np.linalg.norm(b - a) > 1.5}
    n = len(p.exterior.coords) - 1
    oc = mano.get("ochava"); frentes = [k for k in calle if not oc or k != oc["lado"]]
    d = {}
    if oc:
        d["ochava"] = [oc["lado"], oc.get("muro", "piedra"), oc["color"]]
    if mano.get("faja"):
        d["faja"] = [mano["faja"], list(calle)]
    if mano.get("voladizo"):
        v, dirs = mano["voladizo"], {k: (b - a) / np.linalg.norm(b - a) for k, a, b, *_ in lados}
        def punta(i, j):                                       # lo que hay que alargar para que dos lados que vuelan se junten
            return round(v * math.tan(math.acos(float(np.clip(dirs[i] @ dirs[j], -1, 1))) / 2), 2) if i in calle and j in calle else 0
        d["voladizo"] = [[k, v, punta((k - 1) % n, k), punta(k, (k + 1) % n)] for k in calle]
    for q in ("cruces", "pilares"):
        if mano.get(q):
            d[q] = frentes if q == "cruces" else [mano[q], frentes]
    if mano.get("ventanas"):       # {"*" o número de lado: [[piso, separación, ancho, alto, antepecho], ...]}
        v = mano["ventanas"]
        d["vanos"] = [[k, *q] for k in calle for q in v.get(str(k), v.get("*", []))]
    if mano.get("zocalo"):
        d["zocalo"] = [mano["zocalo"], list(calle), *([mano["color_zocalo"]] if mano.get("color_zocalo") else [])]
    if mano.get("celosia"):
        d["celosia"] = [[int(k), round(f * float(np.linalg.norm(calle[int(k)][1] - calle[int(k)][0])), 2), 2.6] for k, f in mano["celosia"].items()]
    if mano.get("lados"):
        d["lados"] = [[int(k), *v] for k, v in mano["lados"].items()]
    if mano.get("carteles"):
        d["carteles"] = [[c["lado"], round(c.get("en", .5) * float(np.linalg.norm(calle[c["lado"]][1] - calle[c["lado"]][0])), 2), c["texto"], c.get("color", "")] for c in mano["carteles"]]
    return d

por_nombre = {}
for e in elementos:
    if e["type"] == "way" and "highway" in e.get("tags", {}) and e["tags"].get("name"):
        por_nombre.setdefault(e["tags"]["name"], []).append(LineString(linea(e["geometry"])))
calles = [shapely.union_all(v) for v in por_nombre.values()]     # los frentes hechos a mano fuera de la avenida miran a su calle más cercana

# ---------- casas chicas sin ficha: rasgos de casa de barrio (los dibuja edificios.ts). Siempre los mismos para la misma casa.
CALLES = STRtree([LineString(linea(e["geometry"])) for e in elementos if e["type"] == "way" and e.get("tags", {}).get("highway") in ("primary", "secondary", "tertiary", "residential", "unclassified", "living_street", "service", "pedestrian")])
# (porche, chimenea de piedra, caño de estufa, zócalo de piedra, buhardilla, leñera): cuánto se repite cada cosa según el barrio
RASGOS = {"centro": (.5, .45, .1, .55, .25, .05), "barrio": (.45, .3, .35, .35, .18, .25), "tierra": (.3, .2, .55, .2, .08, .4)}
CHAPAS = ["#484e56", "#484e56", "#3a3f46", "#5f7a63", "#8a3f34", "#96594a", "#b4b9bd", "#46607c", "#6a4a3a"]
vistas = []      # (centro, muro, color, tinte) de las casas ya armadas: dos vecinas no salen iguales

# Casas sin ficha: menos naranja. El tinte multiplica una foto que ya es color miel: sacarle azul la vuelve naranja; sacarle rojo, la agrisa
CASAS = {"madera": ["#f4f8ff",     # natural clara
                    "#f0ecdc",     # miel
                    "#b8aca8",     # castaña
                    "#857c7c",     # oscura
                    "#bcd4fc",     # gris envejecida
                    "#c49894"],    # barniz rojizo
         "revoque": ["#f5f2ea", "#efe6d2", "#e3d9c6", "#d8d3c6", "#c9b08a", "#b98f72", "#dfc79c", "#a9cfc0"],     # claros y tierra
         "piedra": ["#ffffff"], "ladrillo": ["#ffffff"]}
PESOS = {"madera": 38, "revoque": 42, "piedra": 11, "ladrillo": 9}

def pintar_casa(id_, p, muro, color, mat, tinte, fijo):
    """Material, color y chapa distintos de los de las casas de al lado. `fijo`: OSM dice de qué es."""
    q = random.Random(id_ + "c"); c = p.centroid
    cerca = [v for v in vistas if abs(v[0].x - c.x) < 30 and abs(v[0].y - c.y) < 30 and v[0].distance(c) < 22]
    techos = {v[3] for v in cerca if v[0].distance(c) < 18}       # ni el mismo color de techo que la de al lado
    for _ in range(20):
        if mat == "chapa":
            tinte = q.choice(CHAPAS)
        if fijo != "color":
            muro = muro if fijo else q.choices(list(PESOS), list(PESOS.values()))[0]
            color = q.choice(CASAS[muro])
        if not (tinte in techos and mat == "chapa") and not any(v[1:3] == (muro, color) for v in cerca):
            break
    vistas.append((c, muro, color, tinte))
    return muro, color, tinte

def colores_vistos(mano):
    """Los colores que la ficha anota como se ven (la app los convierte en tinte según la foto sobre la que van). El blanco queda: es la foto tal cual."""
    sale = set()
    def juntar(v):
        if isinstance(v, str):
            if re.fullmatch("#[0-9a-fA-F]{6}", v) and v.lower() != "#ffffff":
                sale.add(v)
        elif isinstance(v, (list, dict)):
            for x in (v.values() if isinstance(v, dict) else v):
                juntar(x)
    juntar({k: v for k, v in mano.items() if k not in ("carteles", "cartel")})
    return sorted(sale)

def ocupado(g, id_):
    """¿Hay otra casa ahí?"""
    return any(lista[i][0] != id_ and lista[i][2].distance(g) < .15 for i in arbol.query(g.buffer(.2)))

def rasgos_casa(id_, p, lados, caras, muro, barrio, piso, con_vanos=()):
    """[lado de la puerta, metros desde su comienzo, rasgos (bits), lado de la leñera o -1]; None si no hay un frente libre."""
    n = len(p.exterior.coords) - 1; opciones = []
    for k, u, v, nor, _ in lados[:n]:
        L = float(np.linalg.norm(v - u))
        if L < 2.2 or not caras[k]:
            continue
        m = Point((u + v) / 2 + nor); via = CALLES.geometries[CALLES.nearest(m)]
        d = via.distance(m); mira = via.distance(Point((u + v) / 2 + nor * 3)) < d
        medio = (u + v) / 2
        tapada = ocupado(Point(medio + nor * 1.0), id_)
        desnivel = max(0, abs(float(del_juego(*(medio + nor * .5))) - piso) - .4)     # que la puerta quede a la altura del suelo
        opciones.append((d + (0 if mira else 60) - min(L, 6) * .4 + (200 if tapada else 0) + 10 * desnivel, k, L, u, v, nor))
    if not opciones:
        return None
    q = random.Random(id_ + "r")
    corre = q.random()
    for _, k, L, u, v, nor in sorted(opciones, key=lambda o: o[0]):
        mods = max(1, round(L / 3))      # la puerta cae entre dos ventanas de la textura
        sitios = [L / mods * (1 + (int(corre * (mods - 1)) + i) % (mods - 1)) for i in range(mods - 1)] if mods > 1 else [L - .6, .6]
        for s in sitios:       # si el primer lugar no sirve, se prueban los otros de la misma pared
            puerta = u + (v - u) / L * s
            entra = not ocupado(Point(puerta + nor * .7), id_) and float(del_juego(*(puerta + nor * .3))) <= piso + .7
            if entra:
                break
        if entra:
            break
    tapa = False
    if not entra:       # se corre la ventana: la puerta va en cualquier lugar libre de una pared que dé a la calle
        for punt, k, L, u, v, nor in sorted(opciones, key=lambda o: o[0]):
            if punt > 90:
                break
            for s in sorted(np.arange(.7, L - .69, .35), key=lambda x: abs(x - L / 2)):
                puerta = u + (v - u) / L * float(s)
                if not ocupado(Point(puerta + nor * .7), id_) and float(del_juego(*(puerta + nor * .3))) <= piso + .7:
                    s = float(s); entra = tapa = True
                    break
            if entra:
                break
    if not entra:       # ninguna pared sirve (dan contra otra casa o quedan enterradas): sin puerta antes que una rara
        _, k, L, u, v, nor = min(opciones, key=lambda o: o[0]); s = L / 2
    t = (v - u) / L
    porche, chimenea, cano, zocalo, buhardilla, lenera = RASGOS[barrio]
    chico = p.area < 55
    bits = sum(b for b, prob in ((1, porche), (2, chimenea * (.4 if chico else 1)), (4, cano), (8, zocalo if muro != "piedra" else 0), (16, 0 if chico else buhardilla), (32, lenera)) if q.random() < prob)
    if not entra:
        bits &= ~1
    if bits & 1:      # el porche entra entero: ni sobre la vereda o la calle, ni contra la casa de al lado
        medio = min(1.45, L / 2); c = u + t * min(max(s, medio), L - medio)
        planta = Polygon([c - t * medio + nor * .1, c + t * medio + nor * .1, c + t * medio + nor * 1.4, c - t * medio + nor * 1.4])
        if pisado(planta) or ocupado(planta, id_):
            bits -= 1
    if tapa:
        bits |= 128
    if bits & 2 and bits & 4:
        bits -= 4 if q.random() < .5 else 2
    kl = -1
    if bits & 32:
        libres = [(j, a, b, m_) for j, a, b, m_, _ in lados[:n] if j != k and caras[j] and j not in con_vanos and np.linalg.norm(b - a) >= 4.5     # con menos no hay pared entre ventanas
                  and not any(lista[i][2].distance(Point((a + b) / 2 + m_ * 1.3)) < .2 for i in arbol.query(Point((a + b) / 2 + m_ * 1.3).buffer(.3)) if lista[i][0] != id_)
                  and not asfalto.intersects(Point((a + b) / 2 + m_ * 1.3))]
        if libres:
            kl = q.choice(libres)[0]
        else:
            bits -= 32
    return [k, round(s, 2) if entra else -1, bits, kl]

# ---------- cercos: por el borde del lote. No hay datos de lotes: se estima entre la casa y la vereda o la calle, con la entrada libre.
# No frenan al caminar. (nada, tablas altas, tablas bajas, postes con alambre, ligustro): según lo visto en fotos de cada barrio
CERCOS = {"centro": (50, 15, 20, 0, 15), "barrio": (30, 40, 12, 8, 10), "tierra": (30, 30, 5, 30, 5)}
ANCHO_CALLE = {"primary": 5, "secondary": 4.5, "tertiary": 4.5, "residential": 4, "unclassified": 4, "living_street": 3.5, "service": 2.5, "pedestrian": 3, "footway": 1, "path": .8, "steps": 1, "cycleway": 1.2, "track": 2.5}
_suelo = [Polygon([(v[i + k] + ox, v[i + k + 1] + oy) for k in (0, 3, 6)]) for s in centro["veredas"] for v in [s["v"]] for i in range(0, len(v), 9)]
_suelo += [Polygon(list(zip(a[0][::2], a[0][1::2])), [list(zip(q[::2], q[1::2])) for q in a[1:]]).buffer(0) for a in centro["asfalto"]]
_suelo += [LineString(linea(e["geometry"])).buffer(ANCHO_CALLE[e["tags"]["highway"]]) for e in elementos if e["type"] == "way" and e.get("tags", {}).get("highway") in ANCHO_CALLE]
_suelo += [LineString(linea(e["geometry"])).buffer(3) for e in elementos if e["type"] == "way" and "waterway" in e.get("tags", {})]
def _aros(g):
    return [g] if g and isinstance(g[0], (int, float)) else [a for q in g for a in _aros(q)]
_suelo += [Polygon(list(zip(q[::2], q[1::2]))).buffer(1) for q in _aros(mundo["rios"] + [g["area"] for g in mundo["lagos"]]) if len(q) >= 6]
_suelo = [g for g in _suelo if not g.is_empty]; PISADO = STRtree(_suelo)
_a = np.load(CRUDO / "arboles.npy", mmap_mode="r")
_c = np.array([p.centroid.coords[0] for _, _, p in lista]); _lo, _hi = _c.min(0) - 30, _c.max(0) + 30
TRONCOS = STRtree(shapely.points(np.array(_a[(_a[:, 0] > _lo[0]) & (_a[:, 0] < _hi[0]) & (_a[:, 1] > _lo[1]) & (_a[:, 1] < _hi[1]), :2])))
puestos_cerco = {}        # casillero de 0,8 m -> casa que ya puso cerco ahí, para que dos vecinas no lo dupliquen

def pisado(g):
    return len(PISADO.query(g, predicate="intersects")) > 0

def cerco_de(id_, p, lados, frente, barrio):
    """[tipo, tira de x, y, z, ...]: las tiras de cerco de la casa; None si no lleva."""
    q = random.Random(id_ + "f"); tipo = q.choices(range(5), CERCOS[barrio])[0]
    if not tipo:
        return None
    k, s = frente[0], frente[1]; _, u, v, n, _ = lados[k]; L = float(np.linalg.norm(v - u)); d = (v - u) / L; puerta = u + d * s
    hondo = 4.5
    for t in np.arange(1.2, 11, .25):
        if pisado(Point(puerta + n * t)):
            hondo = min(t - .35, 6.0)
            break
    if hondo < 1.6:
        return None
    a, b, costado = u - d * 1.2, v + d * 1.2, q.uniform(.8, 1.4)
    caminos = [[a + n * .2, a + n * hondo], [a + n * hondo, puerta - d * costado + n * hondo], [puerta + d * costado + n * hondo, b + n * hondo], [b + n * hondo, b + n * .2]]
    tiras = []
    for i, f in caminos:
        largo = float((f - i) @ (f - i)) ** .5
        if largo < .8 or (i is caminos[1][0] and (f - i) @ d < 0) or (i is caminos[2][0] and (f - i) @ d < 0):
            continue
        paso = math.ceil(largo / 1.5); pts = [i + (f - i) * j / paso for j in range(paso + 1)]
        tira = []
        for j in range(paso):
            tramo = LineString([pts[j], pts[j + 1]]); m = tramo.interpolate(.5, normalized=True); celda = (int(m.x / .8), int(m.y / .8))
            libre = not pisado(tramo) and puestos_cerco.get(celda, id_) == id_ and not len(TRONCOS.query(tramo, predicate="dwithin", distance=.7)) \
                and not any(lista[h_][2].distance(tramo) < (.1 if lista[h_][0] == id_ else .35) for h_ in arbol.query(tramo.buffer(.4)))
            if not libre:
                tiras.append(tira); tira = []
                continue
            puestos_cerco[celda] = id_
            if not tira:
                tira = [pts[j]]
            tira.append(pts[j + 1])
        tiras.append(tira)
    sale = []
    for t_ in tiras:
        if len(t_) < 3:        # un tramito suelto no parece un cerco
            continue
        cada = t_[::2] + ([t_[-1]] if len(t_) % 2 == 0 else [])       # un punto cada 3 m
        sale.append([c for q_ in cada for c in (round(float(q_[0]) - ox, 1), round(float(q_[1]) - oy, 1), round(float(del_juego(*q_)), 1))])
    return [tipo, *sale] if sale else None

sal, cuenta = [], {}
for id_, t, p in lista:
    r = random.Random(id_); mano = catalogo.get(id_, {})
    vecinos = [k for k in arbol.query(p.buffer(1.2)) if lista[k][0] != id_ and lista[k][2].distance(p) < 0.6]
    a_calle = p.distance(borde_manzanas); centrico = p.centroid.distance(Point(ox, oy)) < COMERCIAL
    lado = p.minimum_rotated_rectangle; W = min(LineString(c).length for c in zip(lado.exterior.coords, lado.exterior.coords[1:]))
    recto = p.area / lado.area
    publico = t.get("amenity") in ("townhall", "place_of_worship", "library", "theatre") or t.get("tourism") in ("museum", "hotel") or "office" in t
    comercio = a_calle < 5 and p.area > 70 and not publico and t["building"] not in ("house", "detached") and manzanas.contains(p.representative_point()) and r.random() < (.8 if centrico else .15) and p.distance(bordes_tierra) > a_calle + .5

    pisos = numero(mano.get("pisos")) or numero(t.get("building:levels")) or (numero(t.get("height")) and max(1, round(numero(t["height"]) / PISO - .6)))
    if not pisos:
        pisos = 1 if p.area < 60 else r.choice([1, 1, 2]) if p.area < 140 else r.choice([1, 2, 2]) if not comercio else r.choice([2, 2, 3])
    pisos = int(min(6, max(1, pisos)))
    alto = mano.get("alto") or (2.3 if p.area < 25 else ALTO_LOCAL if pisos == 1 and (comercio or mano.get("vidriera") or mano.get("cartel")) else PISO)

    muro = mano.get("muro") or {"wood": "madera", "stone": "piedra", "plaster": "revoque", "cement_block": "revoque", "brick": "revoque"}.get(t.get("building:material")) \
        or r.choices(["madera", "revoque", "piedra"], [4, 4, 1])[0]
    bajo = mano.get("planta_baja") or ("vidriera" if comercio or mano.get("vidriera") else "piedra" if muro == "madera" and pisos > 1 and r.random() < .6 else muro)
    color = mano.get("color") or (t.get("building:colour") if str(t.get("building:colour", "")).startswith("#") else None) or r.choice(MUROS[muro])
    if muro == "madera" and not mano and "building:colour" not in t:       # galpones, locales y demás sin ficha: tampoco naranja
        color = random.Random(id_ + "m").choice(CASAS["madera"])

    esquina = comercio and pisos == 2 and ochava(p)
    forma = mano.get("forma") or ("plano" if esquina else None) or {"gabled": "dos-aguas", "hipped": "faldones", "half-hipped": "faldones", "flat": "plano", "skillion": "plano"}.get(t.get("roof:shape")) \
        or ("dos-aguas" if recto > .93 and W < 16 and p.area < 250 else "plano" if p.area > 900 and r.random() < .5 or p.area < 25 else "faldones")
    mat, tinte = r.choices([x[:2] for x in TECHOS], [x[2] for x in TECHOS])[0]
    mat = mano.get("techo", mat); tinte = mano.get("color_techo") or (t.get("roof:colour") if str(t.get("roof:colour", "")).startswith("#") else None) or ("#ffffff" if mat == "tejuela" else tinte)
    pend = min(math.tan(math.radians(r.choice([33, 38, 42]))), 5.5 / (W / 2))
    if t.get("amenity") == "place_of_worship":
        pend = math.tan(math.radians(48)); pisos = max(pisos, 2)
    nave = bool(mano.get("nave")) or not mano and p.area > NAVE["area"] and "roof:shape" not in t and t.get("amenity") != "place_of_worship"
    if nave:       # en vez de la tapa plana
        forma = mano.get("forma", "faldones"); pend = NAVE["pend"]
        if not mano:
            mat, tinte = "chapa", random.Random(id_ + "n").choice(TONOS_NAVE)
    # la zona comercial: en los genéricos, techos empinados sin la parte de arriba chata, y colores apagados (hastiales.py les suma los del frente)
    zona = not nave and not mano and centrico and p.area > 50 and not publico and "roof:shape" not in t and forma != "plano"
    g = random.Random(id_ + "t")        # aparte, para no correr los demás sorteos
    if zona:
        pend = min(math.tan(math.radians(g.choice([42, 45, 48, 50]))), 6 / (W / 2))
        if "roof:colour" not in t:
            mat, tinte = "chapa", g.choice(hastiales.TONOS)
    casa = not mano and not comercio and not publico and not nave and not t.get("name") and 30 < p.area < 260 and pisos <= 2 and t["building"] not in ("garage", "garages", "shed", "roof", "carport", "greenhouse", "church", "chapel", "school") and "amenity" not in t and "shop" not in t
    if casa:
        antes = muro
        muro, color, tinte = pintar_casa(id_, p, muro, color, mat, tinte, "color" if "building:colour" in t else "material" if "building:material" in t else "")
        if bajo == antes or bajo == "piedra" and muro in ("piedra", "ladrillo"):
            bajo = muro
    pend = mano.get("pendiente", pend); vuelo = mano.get("alero", (PEGADO if vecinos else NAVE["alero"]) if nave else None)
    if casa and not vecinos and random.Random(id_ + "l").random() < .3:
        vuelo = .7      # alero largo
    techo = techo_dos_aguas(p, vuelo if vuelo is not None else PEGADO if vecinos else .5, pend) if forma == "dos-aguas" else techo_faldones(p, vuelo if vuelo is not None else PEGADO if vecinos else .45, pend, [mano["mansarda"]] if mano.get("mansarda") else [min(W / 2 - .25, 5.2 / pend)] if zona and W / 2 - .25 > 4 else ()) if forma == "faldones" else None
    enAlas = None       # plantas grandes o en L, U y T: un techo por ala (estimado). Con foto, solo si el catálogo lo pide
    if techo and nave:
        enAlas = alas.techo(p, vuelo, pend, random.Random(id_ + "a"), NAVE["alto"], NAVE["ancho"], NAVE["largo"])
        if enAlas:
            techo, forma = enAlas[0], "dos-aguas"
    elif techo and (mano.get("alas") or not mano) and t.get("amenity") != "place_of_worship" and (p.area > 290 or p.area > 150 and p.area < .72 * p.minimum_rotated_rectangle.area):
        enAlas = alas.techo(p, vuelo if vuelo is not None else PEGADO if vecinos else .45, pend, random.Random(id_ + "a"), *([5.2] if zona else []))
        if enAlas:
            techo, forma = enAlas[0], "dos-aguas"
    if techo is None:
        forma = "plano"
        techo = [[[x, y, 0] for x, y in list(k.exterior.coords)[:3]] for k in shapely.constrained_delaunay_triangles(p).geoms], [], [], 0

    if mano.get("doble"):
        techo = doble_techo(techo, p, alero=mano["doble"], pend=pend, metido=mano["doble"])
    anillos, caras, lados = [], [], []
    for a in (p.exterior, *p.interiors):
        c = np.array(a.coords)
        anillos.append([round(float(v), 2) for q in c[:-1] for v in (q[0] - ox, q[1] - oy)])
        for u, v in zip(c, c[1:]):
            m = (u + v) / 2; n = np.array([v[1] - u[1], u[0] - v[0]]); n /= np.linalg.norm(n) or 1
            tapada = any(lista[k][2].distance(Point(m + n * .8)) < .1 for k in arbol.query(Point(m + n * .8).buffer(.2)) if lista[k][0] != id_)
            al_frente = not manzanas.contains(Point(m + n * 7)) or "nave" in mano and "mira" in mano and float(n @ (math.sin(math.radians(mano["mira"])), math.cos(math.radians(mano["mira"])))) > .8      # con playa o jardín adelante, el frente se dice a mano
            lados.append((len(caras), u, v, n, al_frente and not tapada))
            caras.append(0 if tapada or mano.get("liso") else 2 if (comercio or mano.get("vidriera")) and al_frente else 1)   # 0 medianera, 1 ventanas, 2 vidriera
    if zona and forma != "plano" and g.random() < .85:
        libre = lambda q: not any(lista[k][2].distance(q) < .05 for k in arbol.query(q.buffer(.1)) if lista[k][0] != id_)
        antes = len(techo[1])
        techo = hastiales.sumar(techo, [(u, v, n) for k, u, v, n, al in lados if k < len(p.exterior.coords) - 1 and (al or asfalto.distance(Point((u + v) / 2 + n)) < 16)], libre, g)
        n_h = len(techo[1]) - antes
        if n_h:
            cuenta["con hastiales"] = cuenta.get("con hastiales", 0) + 1; cuenta["hastiales"] = cuenta.get("hastiales", 0) + n_h
    z = [altura(x, y) for x, y in p.exterior.coords]
    zz = [del_juego(x, y) for x, y in p.exterior.segmentize(1).coords]
    red = lambda tris: [round(float(v), 2) for k in tris for q in k for v in (q[0] - ox, q[1] - oy, q[2])]
    via = avenida if avenida.distance(p) < 24 or not mano else min(calles, key=lambda g: g.distance(p))
    if mano.get("mira") is not None:      # el frente que manda, dicho a mano: rumbo hacia donde mira (grados desde el norte)
        g_ = np.radians(mano["mira"]); d_ = np.array([np.sin(g_), np.cos(g_)]); c_ = np.array(p.centroid.coords[0])
        c_ = c_ + d_ * (max(float((np.array(q) - c_) @ d_) for q in p.exterior.coords) + 6)
        via = LineString([c_ - d_[::-1] * [1, -1] * 100, c_ + d_[::-1] * [1, -1] * 100])
    nombre = mano.get("nombre", t.get("name", "")); remate = {"faja": ["#5a3a28", [k for k, u, v, _, al in lados if al]]} if esquina and not mano else {}
    extra = detalle(via, mano, t, p, [q for q in lados if q[0] < len(p.exterior.coords) - 1]) if via.distance(p) < 24 and not mano.get("hito") else {}
    extra = {**remate, **extra, **rasgos(mano, p, [q for q in lados if q[0] < len(p.exterior.coords) - 1])}
    if mano.get("chimeneas"):      # repartidas a lo largo, un poco corridas de la cumbrera; suben hasta pasarla
        r = np.array(p.minimum_rotated_rectangle.exterior.coords)[:4]
        u, w = r[1] - r[0], r[2] - r[1]
        if np.linalg.norm(u) < np.linalg.norm(w):
            u, w = w, u
        c, n_ = np.array(p.centroid.coords[0]), mano["chimeneas"]
        extra["chimeneas"] = [[round(float(v_), 2) for v_ in (*(c + u * ((i + .5) / n_ - .5) * .7 + w * .12 - (ox, oy)), techo[3] + .7)] for i in range(n_)]
    if not mano and centrico and 1 in caras and alto >= PISO:      # genéricos del centro (afuera sumaría más de la mitad de triángulos): la ventana según el tamaño y el uso, y no siempre la misma grilla
        g = random.Random(id_ + "v")        # aparte, para no correr los demás sorteos; siempre la misma para cada edificio
        abajo, arriba = g.choice(VANOS["chico" if p.area < 90 else "grande" if p.area > 300 or comercio else "casa"])
        vanos = [[k, z, *(arriba if z else abajo)] for k, u, v, _, al in lados if al and caras[k] == 1 and k < len(p.exterior.coords) - 1 and np.linalg.norm(v - u) > 2.5 for z in range(pisos)]
        vanos += [[k, z, *arriba] for k, u, v, _, al in lados if al and caras[k] == 2 and k < len(p.exterior.coords) - 1 for z in range(1, pisos)]      # sobre los locales
        if vanos:
            extra["vanos"] = vanos
    if mano.get("madera"):
        extra["madera"] = mano["madera"]
    if mano.get("marco"):       # "miel" o "blanco": los marcos de ventanas y vidrieras
        extra["marco"] = {"miel": 1, "blanco": 2}[mano["marco"]]
    if mano.get("pilar"):       # "tablas" o "revoque": los pilares de las vidrieras, en vez de piedra
        extra["pilar"] = {"tablas": 1, "revoque": 2}[mano["pilar"]]
    if mano.get("frente_ochava"):       # el frente principal en la esquina cortada: ver app/src/ochava.ts
        extra["frente_ochava"] = mano["frente_ochava"]
    largo_k = lambda k: float(np.linalg.norm(lados[k][2] - lados[k][1]))
    if mano.get("frentes"):       # las mismas piezas sobre otras paredes; `en`, fracción del lado
        extra["frentes"] = [{**q, "en": round(q.get("en", .5) * largo_k(q["lado"]), 2), "sobre": True} for q in mano["frentes"]]
    if mano.get("lisas"):
        extra["lisas"] = mano["lisas"]
    if mano.get("volumenes"):
        extra["volumenes"] = [{**q, "en": round(q["en"] * largo_k(q["lado"]), 2)} for q in mano["volumenes"]]
    if mano.get("cerco"):       # muro con reja por el borde de la vereda (puntos en metros este, norte), cortado donde hay casa
        extra["cerco"] = []
        for tramo in mano["cerco"]:
            linea_ = LineString(tramo); trozo = []
            for s in np.arange(0, linea_.length + .1, 2.0):
                q = linea_.interpolate(min(s, linea_.length))
                if any(lista[k][2].distance(q) < .2 for k in arbol.query(q.buffer(.3))):
                    trozo = []
                    continue
                if not trozo:
                    extra["cerco"].append(trozo)
                trozo.append([round(q.x - ox, 2), round(q.y - oy, 2), round(float(del_juego(q.x, q.y)), 2)])
        extra["cerco"] = [t_ for t_ in extra["cerco"] if len(t_) > 1]
    if mano.get("senda"):      # [[este, norte], [este, norte]] de cordón a cordón, donde las sendas de 5_centro.py no llegan: barras de 50 cm
        a, b = np.array(mano["senda"], float); L = np.linalg.norm(b - a); d_ = (b - a) / L; u_ = np.array([d_[1], -d_[0]])
        extra["senda"] = [[round(float(q[0] - ox), 2), round(float(q[1] - oy), 2), round(float(del_juego(*q)) + .1, 2)]
                          for s in np.arange(.5, L - .4, 1.0) for q in (a + d_ * (s - .25) - u_ * 1.5, a + d_ * (s + .25) - u_ * 1.5, a + d_ * (s + .25) + u_ * 1.5, a + d_ * (s - .25) + u_ * 1.5)]
    for que, (a, b, c, d_) in [(q_, r_) for q_ in ("losas", "adoquin") for r_ in mano.get(q_, ())]:      # patio o pasaje embaldosado: cada paño son cuatro esquinas [este, norte], a derechas visto de arriba o no; en trozos de unos 2,4 m
        a, b, c, d_ = (np.array(q, float) for q in (a, b, c, d_))
        if (b - a)[0] * (d_ - a)[1] - (b - a)[1] * (d_ - a)[0] < 0: b, d_ = d_, b
        n_, m_ = (max(1, round(np.linalg.norm(q - a) / 2.4)) for q in (b, d_)); en = lambda i, j: (a + (b - a) * i) * (1 - j) + (d_ + (c - d_) * i) * j
        extra.setdefault(que, []).extend([round(float(q[0] - ox), 2), round(float(q[1] - oy), 2), round(float(del_juego(*q)) + .19, 2)] for x in range(n_) for y in range(m_) for i, j in ((x, y), (x + 1, y), (x + 1, y + 1), (x, y + 1)) for q in (en(i / n_, j / m_),))
    if mano.get("playa"):      # playa de estacionamiento delante: cuatro esquinas, las dos primeras junto a la pared; con las rayas de las cocheras
        a, b, c, d_ = (np.array(q, float) for q in mano["playa"])
        alto_ = lambda q, z: [round(float(q[0] - ox), 2), round(float(q[1] - oy), 2), round(float(del_juego(*q)) + z, 2)]
        en = lambda i, j: (a + (b - a) * i) * (1 - j) + (d_ + (c - d_) * i) * j
        n_, m_ = math.ceil(np.linalg.norm(b - a) / 3), math.ceil(np.linalg.norm(d_ - a) / 3)
        extra["playa"] = [alto_(en(i / n_, j / m_), .3) for x in range(n_) for y in range(m_) for i, j in ((x, y + 1), (x + 1, y + 1), (x + 1, y), (x, y))]      # en este orden la cara mira para arriba
        if "acceso" in mano:      # asfalto de entrada hasta el cordón: mismas cuatro esquinas, las dos primeras en el borde de la playa
            p_, q_, r_, s_ = (np.array(t, float) for t in mano["acceso"]); k_ = math.ceil(np.linalg.norm(s_ - p_) / 2)
            extra["playa"] += [alto_((p_ + (q_ - p_) * i) * (1 - j / k_) + (s_ + (r_ - s_) * i) * (j / k_), .3 - .1 * j / k_) for y in range(k_) for i, j in ((0, y + 1), (1, y + 1), (1, y), (0, y))]
        u_ = (b - a) / np.linalg.norm(b - a); v_ = (d_ - a) / np.linalg.norm(d_ - a); largo = np.linalg.norm(d_ - a)
        extra.setdefault("senda", []).extend(alto_(a + u_ * (s + k) + v_ * t, .33) for s in np.arange(1, np.linalg.norm(b - a) - 1, 2.7) for k, t in ((0, largo - .3), (.12, largo - .3), (.12, largo - 4.8), (0, largo - 4.8)))
    if mano.get("mastil"):      # [este, norte]: mástil con la bandera argentina
        x, y = mano["mastil"]; extra["mastil"] = [[round(x - ox, 2), round(y - oy, 2), round(float(del_juego(x, y)), 2)]]
    if mano.get("portico"):     # [[este, norte], [este, norte]]: pórtico de vigas a dos aguas sobre la boca de un pasaje
        extra["portico"] = [[round(x - ox, 2), round(y - oy, 2), round(float(del_juego(x, y)), 2)] for x, y in mano["portico"]]
    propios = cerco = None
    if casa and bajo != "vidriera" and alto >= PISO and not extra.get("cartel"):
        barrio = "tierra" if p.distance(bordes_tierra) < 40 else "centro" if p.centroid.distance(Point(ox, oy)) < 600 else "barrio"
        propios = rasgos_casa(id_, p, lados, caras, muro, barrio, piso, {v[0] for v in extra.get("vanos", []) if v[1] == 0})
        if propios:
            if muro == "revoque" and forma == "dos-aguas" and random.Random(id_ + "t2").random() < .4:
                propios[2] += 64      # testero forrado en madera
            cerco = cerco_de(id_, p, lados, propios, barrio) if propios[1] >= 0 else None
            if cerco:
                cuenta["cercos"] = cuenta.get("cercos", 0) + 1
            cuenta["casas con rasgos"] = cuenta.get("casas con rasgos", 0) + 1
    local = bajo == "vidriera" or extra.get("galeria") or extra.get("porches")
    frente = [altura(*(u + (v - u) * s)) for k, u, v, _, al in lados if al and k < len(p.exterior.coords) - 1 for s in (0, .5, 1)] if local else []
    piso = ladera.nivel(float(np.mean(z)), float(min(zz)), max(zz), pisos * alto, max(frente) if frente else None)
    if mano.get("nivel") == "bajo":       # metido en la loma: se ve entero del lado de abajo
        piso = max(float(np.mean(z)) + .15, max(zz) + 1 - pisos * alto)
    if piso - min(zz) > 1.6 and piso - float(np.mean(z)) > .3:      # quedó un basamento a la vista: de piedra y, si da la altura, con aberturas
        extra["base"] = []      # por lado, hasta dónde sube el zócalo de piedra; arriba sigue la pared del edificio
        for k, u, v, _, al in lados:
            if k >= len(p.exterior.coords) - 1:
                continue
            pie = min(del_juego(*(u + (v - u) * s)) for s in (0, .25, .5, .75, 1))
            extra["base"].append([k, round(float(min(pie + 1.1, piso)), 2)])
            if caras[k] and np.linalg.norm(v - u) > 2.5:
                suelo = altura(*((u + v) / 2))
                extra.setdefault("vanos", []).extend([k, -n, 3.2, 1.2, 1.2, .9] for n in (1, 2, 3) if suelo < piso - n * PISO + .7)
    sal.append(dict(id=id_, nombre=nombre, piso=round(float(piso), 2), fondo=round(float(min(zz)) - .6, 2), pisos=pisos, alto=alto,
                    muro=muro, bajo=bajo, color=color, techo=mat, tinte=tinte, forma=forma,
                    anillos=anillos, caras=caras, **({"obra": 1} if mano.get("obra") else {}), **({"finales": finales} if (finales := colores_vistos(mano)) else {}), tejado=red(techo[0]), cierre=red(techo[1]), filo=red(techo[2]), **({"color_bajo": mano["color_bajo"]} if "color_bajo" in mano else {}), **({"ultimo": mano["ultimo"], "color_ultimo": mano.get("color_ultimo", "#ffffff")} if "ultimo" in mano else {}), **({"detalle": extra} if extra else {}), **({"alas": enAlas[1]} if enAlas else {}), **({"casa": propios} if propios else {}), **({"cerco": cerco} if cerco else {})))
    for k in (forma, f"{pisos} pisos", muro):
        cuenta[k] = cuenta.get(k, 0) + 1

(CRUDO / "edificios.json").write_text(json.dumps({"origen": [ox, oy], "edificios": sal}, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(len(sal), "edificios", cuenta, round((CRUDO / "edificios.json").stat().st_size / 1e6, 2), "MB")
print([k for k, m in catalogo.items() if k not in {s["id"] for s in sal} and not m.get("oculto")], "del catálogo sin edificio")
print(*[(s["id"], s["nombre"]) for s in sal if s["nombre"]], sep="\n")
