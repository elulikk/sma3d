"""Árboles de vereda y su cuadrado de tierra. Lo usa 10_arboles.py al final, con todos los demás árboles ya puestos.

- FILAS: qué cuadras llevan fila de árboles y cuántos. Sale de mirar fotos de calle de febrero de 2025 (Mapillary, Kaart_Local), que no se usaron para
  ubicar ni calcar nada: dónde está cada tronco es supuesto, un lugar cada 9 m con algún hueco. Lo marcado "supuesto" no se pudo ver.
- La especie es ESTIMADA: el arbolito de hoja púrpura se tomó por ciruelo de jardín (Prunus cerasifera); el verde va como "ornamental".
- Todo árbol que cae en lo embaldosado, también los detectados, lleva un cuadrado de tierra. Queda en datos/crudo/alcorques.json, y 11_chunks.py corta ahí la vereda.
"""
import json, re
import numpy as np
import shapely
from scipy.spatial import cKDTree
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon
from ediciones import EDICIONES
from zona import *

# id de vereda (como en centro.json; vale el comienzo) -> parte de ciruelos, y parte de los lugares que se planta. Gana la primera que coincide.
FILAS = [
    ("san-martin-entre-moreno-y-perez-sur", 1, .95),                     # frente al Banco Nación: fila seguida, púrpura
    ("san-martin-entre-moreno-y-rivadavia-norte", .9, .8),
    ("san-martin-entre-moreno-y-rivadavia-sur", 0, .8),                  # verdes
    ("san-martin-entre-adolfo-drury-y-belgrano-norte", .6, 1),
    ("san-martin-entre-adolfo-drury-y-belgrano-sur", 1, .12),
    ("san-martin-entre-belgrano-y-eduardo-elordi-sur", .9, .75),
    ("san-martin-entre-eduardo-elordi-y-sarmiento-sur", .5, 1),
    ("san-martin-entre-eduardo-elordi-y-sarmiento-norte", 0, 0),         # la plaza Sarmiento ya tiene los suyos
    ("san-martin-entre-emilio-frei-y-moreno-norte", 0, 0),               # Parques Nacionales, también
    ("san-martin-entre-adolfo-drury-", .8, .7),                          # supuesto: las dos cuadras de al lado de Drury
    ("san-martin-entre-belgrano-y-eduardo-elordi-norte", .3, 1),       # hilera de caducos altos contra el cordón
    ("san-martin-entre-coronel-rohde-y-rivadavia-", .5, .4),             # supuesto
    ("san-martin-entre-coronel-diaz-", .2, .5),                          # supuesto
    ("san-martin-", .2, .6),                                             # supuesto, salvo Curruhuinca, que se vio con árboles finos
    ("lacar-", .1, .5),                                                  # supuesto
    ("adolfo-drury-entre-san-martin-y-villegas-oeste", 1, .9),
    ("adolfo-drury-entre-san-martin-y-villegas-este", 1, .12),
    ("adolfo-drury-entre-roca-y-san-martin-", .8, .4),                   # supuesto
    ("roca-entre-adolfo-drury-y-belgrano-", .5, .14),
    ("belgrano-entre-san-martin-y-villegas-", 0, .25),
    ("eduardo-elordi-entre-san-martin-y-villegas-este", 0, 1),           # frente a Cardón: árboles grandes contra el cordón, visto en tres fotos
    ("eduardo-elordi-entre-perito-moreno-y-roca-este", 0, 0),            # MAG, Paimún y Tienda Elordi: sin árboles, visto en dos capturas
    ("roca-entre-eduardo-elordi-y-sarmiento-norte", 0, 0),               # arbustos, no árboles
    ("villegas-entre-", .3, .22),                                        # supuesto: sin ver
    ("roca-entre-", .3, .2),                                             # supuesto: sin ver
    ("", .15, .07),                                                      # supuesto: en el resto del casco, alguno suelto
]
CASCO_CONIFERAS = 500
AVENIDA = ("san-martin-", "lacar-", "koessler-esquina-")      # las de árboles finos y altos (arboles_urbanos.py): entran más seguidos
CADA_FINO, COPA_FINA = 7.5, 3
CADA, CASCO = 9, 700            # metros entre lugares, y a cuánto de la plaza se deja de agregar
FIJOS = [(304.5, 227.5), (311.5, 231.5), (319.5, 234.5)]     # vistos en una foto donde la regla no planta: Roca, al lado de Gendarmería
CANTERO_MEDIO = .65             # canteros del medio de la calle: parte de ciruelos (púrpuras y verdes mezclados en las fotos)
PARED = .85                     # de un tronco nuevo a la pared: más cerca, la copa se mete en la casa
MARGEN = .1                     # del cuadrado al cordón o al borde de la vereda
PASO_LIBRE = 1.3                # del cuadrado de un árbol a la pared: por ahí se camina
A_LO_LARGO, ENTRE_TRONCOS = 6, 3.5   # cuánto se corre un árbol por la vereda para encontrar lugar junto al cordón, y separación mínima entre dos


def cuadrado(x, y, eje, lado):
    d = np.array(eje) * lado / 2; n = np.array([-d[1], d[0]]); c = np.array([x, y])
    return Polygon([c - d - n, c + d - n, c + d + n, c - d + n])


def de_vereda(a, centro, prohibido, muros, puertas, postes, azar, ORNAMENTAL, CIRUELO):
    """`a`: x, y, alto, copa, relleno, tipo. Devuelve los árboles con los de vereda acomodados y sumados, y escribe alcorques.json."""
    ox, oy = centro["origen"]; tris = lambda v: shapely.polygons(np.array(v).reshape(-1, 3, 3)[:, :, :2] + (ox, oy))
    une = lambda v: shapely.union_all(shapely.buffer([p for p in tris(v) if p.area > 1e-3], .005))
    pisos = [(s, une(s["v"])) for s in centro["veredas"] if s["v"] and not s["id"].startswith(("caminos-", "explanada-"))]
    arbol_pisos = STRtree([p for _, p in pisos]); veda = STRtree(prohibido); pared = STRtree(muros)
    lejos_de = STRtree([une(centro["cebra"]).buffer(2.5)] + [p.buffer(1.3, cap_style="flat") for p in puertas] + [Point(p).buffer(2) for p in postes])
    toca = lambda t, g: len(t.query(g, predicate="intersects")) > 0
    frente = STRtree([p.buffer(1, cap_style="flat") for p in puertas])
    redondos = np.array(CANTEROS)                     # los dos maitenes con cantero de piedra ya tienen su tierra
    copa_hasta = lambda x, y: float(pared.query_nearest(Point(x, y), return_distance=True)[1][0]) + .7
    calzada = STRtree([Polygon(np.reshape(g[0], (-1, 2)), [np.reshape(h, (-1, 2)) for h in g[1:] if len(h) > 5]).buffer(0) for g in centro["asfalto"]])
    a_calle = lambda x, y: float(calzada.query_nearest(Point(x, y), return_distance=True)[1][0])
    cuadros, extra = [], []

    fila = lambda s: next(f for f in FILAS if re.sub(r"-\d+$", "", s["id"]).startswith(f[0]))

    # ---------- los que ya estaban: los detectados caen donde está la copa, muchas veces en el medio del paso. Van junto al cordón, como en el pueblo;
    # los que el usuario movió o borró con el editor quedan donde él los encontró, para que su cambio los siga reconociendo
    del_usuario = [c for c in EDICIONES["cosas"] if c["clase"] == "arbol"]
    quietos = [c["de"] for c in del_usuario if c.get("de")]; troncos = [tuple(c["a"]["en"]) for c in del_usuario if c.get("a")]
    k = np.unique(arbol_pisos.query(shapely.points(a[:, :2]), predicate="intersects")[0]); k = np.array([i for i in k if np.hypot(*(redondos - a[i, :2]).T).min() > 1])
    a = a.copy(); corridos, fuera = 0, []
    pasos = sorted(((dx, dy) for dx in range(-2, 3) for dy in range(-2, 3) if dx * dx + dy * dy <= 5), key=lambda q: q[0] ** 2 + q[1] ** 2)
    def al_cordon_primero(x, y):
        """Pasos posibles, primero los que quedan más cerca de la calle y del lugar donde estaba."""
        suya = arbol_pisos.query(Point(x, y), predicate="intersects")
        if not len(suya):
            return pasos
        s, piso = pisos[suya[0]]; d = np.array(s["eje"]); R = int(np.ceil(np.hypot(A_LO_LARGO, a_calle(x, y)))); orden = []
        for dx in range(-R, R + 1):
            for dy in range(-R, R + 1):
                largo = abs(d @ (dx, dy)); q = Point(x + dx, y + dy)
                if largo <= A_LO_LARGO and piso.contains(q):
                    al = a_calle(q.x, q.y); orden.append((max(al - .9, 0) * 3 + largo, al, dx, dy))
        tope = min((o[1] for o in orden), default=0) + 1.1      # más adentro que eso ya es estar atravesado
        return [o[2:] for o in sorted(orden) if o[1] <= max(tope, 1.6)]
    puestos = {tuple(p) for p in np.floor(a[:, :2]).astype(int).tolist()}
    for i in k[np.argsort(-a[k, 2], kind="stable")]:
        x, y, alto = a[i, :3]; lado = float(np.clip(.75 + .05 * alto, .95, 1.3)); puestos.discard((int(np.floor(x)), int(np.floor(y))))
        fijo = min((q for q in quietos if np.hypot(q[0] - x, q[1] - y) < 2.4), key=lambda q: np.hypot(q[0] - x, q[1] - y), default=None)
        for dx, dy in [(fijo[0] - x, fijo[1] - y)] if fijo else al_cordon_primero(x, y):
            p = Point(x + dx, y + dy); suya = arbol_pisos.query(p.buffer(.45), predicate="intersects")
            if fijo:
                quietos.remove(fijo)
            elif len(suya) and any(np.hypot(p.x - q[0], p.y - q[1]) < ENTRE_TRONCOS for q in troncos):
                continue
            if len(suya) and not fijo and float(pared.query_nearest(p, return_distance=True)[1][0]) < lado / 2 + PASO_LIBRE:
                continue                              # taparía el paso entre el árbol y la pared
            if toca(veda, p.buffer(.3)) or toca(frente, p) or any((int(np.floor(x)) + dx + u, int(np.floor(y)) + dy + v) in puestos for u in (-1, 0, 1) for v in (-1, 0, 1)):
                continue
            if not len(suya):                         # del todo afuera de lo embaldosado: nace del pasto o del lote
                break
            c = next((c for s, piso in (pisos[q] for q in suya) for c in [cuadrado(p.x, p.y, s["eje"], lado)] if piso.contains(c.buffer(MARGEN))), None)
            if c is not None and not toca(veda, c) and all(c.distance(o[0]) > .3 for o in cuadros[-400:]):
                s = next(s for s, piso in (pisos[q] for q in suya) if piso.contains(c)); cuadros.append((c, p.x, p.y, s["eje"], lado)); break
        else:
            fuera.append(i); continue
        corridos += bool(dx or dy); a[i, :2] = p.x, p.y; troncos += [(p.x, p.y)] * bool(len(suya)); puestos.add((int(np.floor(p.x)), int(np.floor(p.y))))
        if len(suya):
            f = fila(s); morado = f[0] and a[i, 5] == ORNAMENTAL and alto <= 9 and azar(p.x, p.y, 21) < f[1]
            if morado:                                # en las cuadras de ciruelos, los detectados bajos también lo son
                a[i, 5] = CIRUELO; a[i, 2] = alto = min(alto, 7)
            a[i, 3] = min(max(a[i, 3], min(.43 * alto, copa_hasta(p.x, p.y))), 7.75)      # frondosos, sin meterse en la pared
    a = np.delete(a, fuera, 0); print("en la vereda ya había", len(k), "| corridos", corridos, "| quitados porque no entra el cuadrado", len(fuera))

    # ---------- filas nuevas
    nuevos, cuenta = [], {}; hay = cKDTree(a[:, :2])
    def entra(x, y, junto, tope=99):
        """Metros libres hasta el árbol más cercano, contando lo que ocupa su copa."""
        cerca = hay.query_ball_point((x, y), 9)
        return all(np.hypot(a[q, 0] - x, a[q, 1] - y) > max(junto, min(a[q, 3], tope) + 1.2) for q in cerca) and all(np.hypot(q[0] - x, q[1] - y) > junto for q in nuevos)
    def plantar(x, y, ciruelos, tope):
        morado = azar(x, y, 21) < ciruelos; alto = 4.8 + 1.8 * float(azar(x, y, 22))
        nuevos.append((x, y, alto, min(alto * (.4 + .06 * float(azar(x, y, 23))), tope), 1, CIRUELO if morado else ORNAMENTAL))
    for s, piso in pisos:
        cual, ciruelos, parte = fila(s); d = np.array(s["eje"]); n = np.array([d[1], -d[0]])      # n: hacia la calle
        if not parte or piso.centroid.distance(Point(PLAZA)) > CASCO:
            continue
        v = shapely.get_coordinates(piso); t = v @ d; borde = float(np.percentile(v @ n, 90)); t0, t1 = t.min() + 9, t.max() - 9
        if t1 - t0 < 4:
            continue
        fina = s["id"].startswith(AVENIDA); R = 3 if fina else 2
        for q in np.arange(t0, t1, CADA_FINO if fina else CADA):
            m = d * q + n * borde
            if azar(*m, 20) > parte:
                continue
            q = min(q + (float(azar(*m, 24)) - .5) * 3, t1); mejor = None; x0, y0 = np.floor(d * q + n * (borde - .85)) + .5
            for x, y in ((x0 + i, y0 + j) for i in range(-R, R + 1) for j in range(-R, R + 1)):
                al_cordon = borde - np.array([x, y]) @ n; costo = abs(al_cordon - .85) * 3 + abs(np.array([x, y]) @ d - q)
                if not .6 < al_cordon < 1.45 or mejor and costo > mejor[0]:
                    continue
                c = cuadrado(x, y, d, 1.05)
                if piso.contains(c.buffer(MARGEN)) and copa_hasta(x, y) > PARED + .7 and not toca(veda, c) and not toca(lejos_de, Point(x, y).buffer(.3)) and entra(x, y, 5.5, COPA_FINA if fina else 99):
                    mejor = costo, x, y, c
            if mejor:
                _, x, y, c = mejor; plantar(x, y, ciruelos, copa_hasta(x, y)); cuadros.append((c, x, y, s["eje"], 1.05)); cuenta[cual] = cuenta.get(cual, 0) + 1

    for x, y in FIJOS:
        s = next((s for s, piso in pisos if piso.contains(Point(x, y))), None)
        if s:
            nuevos.append((x, y, 7.0, min(3.0, copa_hasta(x, y)), 1, ORNAMENTAL)); cuadros.append((cuadrado(x, y, s["eje"], 1.05), x, y, s["eje"], 1.05))
        else:
            print("árbol anotado fuera de la vereda:", x, y)

    # ---------- canteros del medio de la calle: van en el pasto, sin cuadrado, con arbustos bajos entre árbol y árbol
    medios = 0
    for m in centro["manzanas"]:
        m = Polygon(list(zip(m[::2], m[1::2])))
        if m.area > 400 or toca(arbol_pisos, m.buffer(-.5)):      # las veredas hechas a mano (ACERAS) también son angostas, pero no son un cantero
            continue
        c = np.array(m.minimum_rotated_rectangle.exterior.coords); lados = np.diff(c[:3], axis=0); L = np.linalg.norm(lados, axis=1); d = lados[L.argmax()] / L.max(); medio = np.array(m.centroid.coords[0]); adentro = m.buffer(-.55)
        for q in np.arange(-L.max() / 2 + 3, L.max() / 2 - 2.5, 4.25):
            lugar = int(round((q + L.max() / 2 - 3) / 4.25)); p = medio + d * q
            opciones = [(np.hypot(x - p[0], y - p[1]), x, y) for i in range(-1, 2) for j in range(-1, 2) for x, y in [np.floor(p) + (i + .5, j + .5)] if adentro.contains(Point(x, y)) and not toca(veda, Point(x, y).buffer(.3)) and not toca(lejos_de, Point(x, y))]
            if lugar % 2 == 0:
                for _, x, y in sorted(opciones)[:4]:
                    if entra(x, y, 5.5):
                        plantar(x, y, CANTERO_MEDIO, 2.6); medios += 1; break
            elif adentro.contains(Point(p)) and not toca(veda, Point(p).buffer(.3)):
                extra.append(["arbusto", round(float(p[0]), 2), round(float(p[1]), 2), round(float(azar(*p, 25)) * 6, 2), round(.4 + .25 * float(azar(*p, 26)), 2)])
    print("filas de vereda:", len(nuevos) - medios, cuenta, "| canteros del medio:", medios, "| ciruelos", sum(q[5] == CIRUELO for q in nuevos), "nuevos y", int((a[:, 5] == CIRUELO).sum()), "de los que estaban")
    con = lambda x, y: (lambda s: "yuyo" if s < .4 else "piedra" if s < .55 else "")(float(azar(x, y, 27)))
    (CRUDO / "alcorques.json").write_text(json.dumps({"cuadrados": [[round(float(x), 2), round(float(y), 2), *[float(v) for v in e], round(l, 2), "pasto" if azar(x, y, 28) < .3 else "umbria", con(x, y)] for _, x, y, e, l in cuadros], "muebles": extra}, separators=(",", ":")), encoding="utf-8")
    print("cuadrados de tierra:", len(cuadros)); return np.concatenate([a, np.array(nuevos, float)]) if nuevos else a


def sin_coniferas(a, centro, casas, calles, espacios, coniferas, ORNAMENTAL, azar):
    """Las coníferas con ramas hasta el piso tapaban frentes enteros: en las veredas del centro, y contra los frentes que dan a la calle,
    pasan a ser árboles de vereda (copa alta, 6 a 9 m). No toca plazas ni parques (`espacios`), patios de atrás, arroyo ni montaña. Estimado."""
    ox, oy = centro["origen"]
    v = [p for s in centro["veredas"] if not s["id"].startswith(("caminos-", "explanada-")) for p in shapely.polygons(np.array(s["v"]).reshape(-1, 3, 3)[:, :, :2] + (ox, oy)) if p.area > 1e-3]
    puntos = shapely.points(a[:, :2]); K = np.nonzero(np.isin(a[:, 5], coniferas) & (a[:, 2] > 6) & (np.hypot(*(a[:, :2] - PLAZA).T) < CASCO_CONIFERAS))[0]
    vereda, calle, casa, verde = STRtree(v), STRtree(calles), STRtree(casas), STRtree(espacios)
    a = a.copy(); cambiados = []
    for i in K:
        p = puntos[i]
        if len(verde.query(p, predicate="intersects")):
            continue
        en_vereda = len(vereda.query(p, predicate="dwithin", distance=1.5))
        al_frente = len(calle.query(p, predicate="dwithin", distance=9)) and len(casa.query(p, predicate="dwithin", distance=float(a[i, 3]) + 1))
        if en_vereda or al_frente:
            alto = 6 + 3 * float(azar(*a[i, :2], 31)); a[i, 2] = alto; a[i, 3] = min(a[i, 3], .42 * alto); a[i, 5] = ORNAMENTAL; cambiados.append(a[i, :2])
    print("coníferas de vereda o contra un frente cambiadas:", len(cambiados), "de", len(K), "en el centro |", [tuple(int(v) for v in c) for c in cambiados[:12]])
    return a
