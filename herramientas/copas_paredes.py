"""Que ninguna copa de la ciudad se meta en una casa ni tape un cartel de comercio. Lo llama 10_arboles.py después de arboles_urbanos.py.

Para cada árbol podado cuya copa pasa la pared más de AIRE: se corre dentro de su vereda (con su cuadrado de tierra) o de su lote; si no alcanza, se
angosta; y si ni así entra, se saca. El alto no se toca. La copa podada empieza a 2,6 m, más abajo que cualquier techo: ninguna pasa entera por arriba.
"""
import json
import numpy as np
import shapely
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon
from arboles_vereda import MARGEN, cuadrado
from zona import RAIZ

CRUDO = RAIZ / "datos" / "crudo"
AIRE = .5                       # metros que la copa puede pasar la línea de la pared
LEJOS = 4                       # metros que se puede correr un tronco
JUNTO = 3                       # entre troncos
# La copa más angosta de cada tipo, en partes del alto: menos se vería un palo. arboles.ts la respeta (ANGOSTO). El orden es el de TIPOS.
FINA = np.array([.15, .15, .2, .13, .15, .08, .12, .12, .2, .15])
PASOS = sorted(((i, j) for i in range(-LEJOS, LEJOS + 1) for j in range(-LEJOS, LEJOS + 1) if i * i + j * j <= LEJOS ** 2), key=lambda q: q[0] ** 2 + q[1] ** 2)
OJO, ENFRENTE, TAPADO = 1.7, 17, .35      # alto de la vista, metros hasta la vereda opuesta, y qué parte del cartel tiene que faltar para darlo por tapado


def carteles(edificios, ox, oy):
    """(nombre, centro, hacia afuera, ancho) de cada cartel de comercio. Van entre 2,5 y 3,3 m del piso (lugarCartel, en edificios.ts)."""
    out = []
    for e in edificios:
        f = e.get("detalle", {}); lados = [l for r in e["anillos"] for q in [np.array(r).reshape(-1, 2) + (ox, oy)] for l in zip(q, np.roll(q, -1, 0))]
        for k, s, nombre in [(q[0], None, q[1]) for q in [f.get("cartel")] if q] + [(q[0], q[1], q[2]) for q in f.get("carteles", [])]:
            p, q = lados[k]; largo = np.linalg.norm(q - p); d = (q - p) / largo; n = np.array([d[1], -d[0]])
            sale = next((g[1] for g in f.get("galeria", []) if g[0] == k), next((g[3] for g in f.get("porches", []) if g[0] == k), 0)) + .15
            out.append((nombre, p + d * (largo / 2 if s is None else s) + n * sale, n, min(largo - .3, 5)))
    return out


def tapa(c, x, y, alto, copa):
    """Qué parte de un cartel tapa un árbol, mirando de frente desde la vereda opuesta. La copa, como un huevo que empieza a 2,9 m."""
    _, p, n, ancho = c; t = np.array([-n[1], n[0]]); ojo = p + n * ENFRENTE; medio, media = (2.9 + alto) / 2, (alto - 2.9) / 2; mal = 0; puntos = [(u, z) for u in np.linspace(-.45, .45, 9) for z in (2.7, 3.1)]
    for u, z in puntos:
        a = p + t * ancho * u; v = ojo - a; s = np.clip(((x - a[0]) * v[0] + (y - a[1]) * v[1]) / (v @ v), 0, 1); lado = np.hypot(*(a + v * s - (x, y))); h = z + (OJO - z) * s
        mal += 0 < s < 1 and (lado < .03 * alto or lado < copa and h > medio - media * np.sqrt(1 - (lado / copa) ** 2))
    return mal / len(puntos)


def separar(a, centro, casas, prohibido, puertas, postes, edificios):
    """`a`: x, y, alto, copa, relleno, tipo, podado. Reescribe alcorques.json con los cuadrados corridos."""
    ox, oy = centro["origen"]; une = lambda v: shapely.union_all(shapely.buffer([p for p in shapely.polygons(np.array(v).reshape(-1, 3, 3)[:, :, :2] + (ox, oy)) if p.area > 1e-3], .005))
    pisos = [une(s["v"]) for s in centro["veredas"] if s["v"] and not s["id"].startswith(("caminos-", "explanada-"))]; piso_en = STRtree(pisos)
    casa, veda = STRtree(casas), STRtree(prohibido); lejos_de = STRtree([une(centro["cebra"]).buffer(2.5)] + [p.buffer(1.3, cap_style="flat") for p in puertas] + [Point(p).buffer(2) for p in postes])
    toca = lambda t, g: len(t.query(g, predicate="intersects")) > 0
    calzada = STRtree([Polygon(np.reshape(g[0], (-1, 2)), [np.reshape(h, (-1, 2)) for h in g[1:] if len(h) > 5]).buffer(0) for g in centro["asfalto"]])
    a_calle = lambda x, y: float(calzada.query_nearest(Point(x, y), return_distance=True, all_matches=False)[1][0])
    aire = lambda x, y: float(casa.query_nearest(Point(x, y), return_distance=True, all_matches=False)[1][0])
    guardado = json.loads((CRUDO / "alcorques.json").read_text(encoding="utf-8")); cuadros = {(q[0], q[1]): q for q in guardado["cuadrados"]}; formas = {k: cuadrado(*k, q[2:4], q[4]) for k, q in cuadros.items()}
    a = a.copy(); K = np.nonzero(a[:, 6] == 1)[0]; d = casa.query_nearest(shapely.points(a[K, :2]), return_distance=True, all_matches=False)[1]
    grilla = {}
    for i in np.nonzero((np.abs(a[:, 0] - a[K, 0].mean()) < 9000) & (a[:, 6] == 1))[0]:
        grilla.setdefault((int(a[i, 0] // 8), int(a[i, 1] // 8)), set()).add(i)
    vecinos = lambda x, y: (j for u in (-1, 0, 1) for v in (-1, 0, 1) for j in grilla.get((int(x // 8) + u, int(y // 8) + v), ()))

    def lugares(i):
        """Dónde más podría estar ese tronco: (x, y, metros corridos, metros a la pared)."""
        x, y = a[i, :2]; suyo = cuadros.get((round(float(x), 2), round(float(y), 2))); otros = [a[j, :2] for j in vecinos(x, y) if j != i]
        hoy = min((np.hypot(*(o - (x, y))) for o in otros), default=99)
        for dx, dy in PASOS[1:]:
            u, v = x + dx, y + dy; p = Point(u, v)
            if any(np.hypot(o[0] - u, o[1] - v) < min(JUNTO, max(hoy, 2)) for o in otros) or toca(veda, p.buffer(.3)) or toca(lejos_de, p) or toca(veda, LineString([(x, y), (u, v)])):
                continue
            if suyo:                                   # sigue en su vereda, con el cuadrado entero en la baldosa
                if a_calle(u, v) > max(a_calle(x, y), 1.6):   # siempre contra el cordón
                    continue
                c = cuadrado(u, v, suyo[2:4], suyo[4])
                if not any(pisos[q].contains(c.buffer(MARGEN)) for q in piso_en.query(c)) or toca(veda, c) or any(c.distance(formas[o]) < .3 for o in formas if o != (suyo[0], suyo[1]) and abs(o[0] - u) < 4 and abs(o[1] - v) < 4):
                    continue
            elif toca(piso_en, p.buffer(.45)):
                continue
            yield u, v, float(np.hypot(dx, dy)), aire(u, v)

    def mover(i, u, v):
        x, y = a[i, :2]; grilla[int(x // 8), int(y // 8)].discard(i); grilla.setdefault((int(u // 8), int(v // 8)), set()).add(i); k = round(float(x), 2), round(float(y), 2)
        if k in cuadros:
            q = cuadros.pop(k); formas.pop(k); n = round(float(u), 2), round(float(v), 2); cuadros[n] = [*n, *q[2:]]; formas[n] = cuadrado(*n, q[2:4], q[4])
        a[i, :2] = u, v

    abajo = lambda v: np.floor(v * 4 + 1e-6) / 4       # la tesela guarda cuartos de metro
    pasan = K[a[K, 3] - d > AIRE]; corridos, achicados, fuera = 0, 0, []; antes = [int((a[K, 3] - d > m).sum()) for m in (AIRE, 1.5)]
    for i in pasan[np.argsort(-a[pasan, 2], kind="stable")]:
        alto, copa = a[i, 2:4]; hay = aire(*a[i, :2]); minimo = max(FINA[int(a[i, 5])] * alto, 1); quiere = max(copa * .8, minimo)       # con cuatro quintos de su copa se conforma
        nota = lambda lugar, corrido: max(0, quiere - AIRE - lugar) * 3 + corrido * .6 + (99 if lugar + AIRE < minimo else 0)
        mejor = min(lugares(i), key=lambda q: nota(q[3], q[2]), default=None)
        if mejor and nota(mejor[3], mejor[2]) < nota(hay, 0):
            mover(i, *mejor[:2]); hay = mejor[3]; corridos += 1
        if hay + AIRE < minimo:
            fuera.append(i); x, y = a[i, :2]; grilla[int(x // 8), int(y // 8)].discard(i); k = round(float(x), 2), round(float(y), 2); cuadros.pop(k, None); formas.pop(k, None); continue
        if copa > hay + AIRE:
            a[i, 3] = max(abajo(hay + AIRE), np.ceil(minimo * 4) / 4 if np.ceil(minimo * 4) / 4 <= hay + AIRE + .1 else 0); achicados += 1

    # ---------- carteles: al que tapa se lo corre sobre su misma fila
    vivos = np.ones(len(a), bool); vivos[fuera] = False; tapados = [0, 0]; cambios, quedan = 0, []
    letreros = carteles(edificios, ox, oy)
    peor = lambda c: max(((tapa(c, *a[i, :4]), i) for i in {j for s in (0, 6, 12) for j in vecinos(*(c[1] + c[2] * s))} if vivos[i]), default=(0, -1))
    for c in letreros:
        cuanto, i = peor(c); tapados[0] += cuanto > TAPADO
        for _ in range(3):
            if cuanto <= TAPADO:
                break
            suyos = [q for q in letreros if q is c or np.hypot(*(q[1] - a[i, :2])) < 16]; total = lambda x, y: max(tapa(q, x, y, *a[i, 2:4]) for q in suyos)      # que no pase a tapar el de al lado
            bien = [q for q in lugares(i) if q[3] + AIRE >= a[i, 3] and total(q[0], q[1]) <= TAPADO]
            if not bien:
                break
            mover(i, *min(bien, key=lambda q: q[2])[:2]); cambios += 1; cuanto, i = peor(c)
        if cuanto > TAPADO:
            tapados[1] += 1; quedan.append(f"{c[0]} ({cuanto:.0%})")
    a = a[vivos]; K = a[:, 6] == 1; d = casa.query_nearest(shapely.points(a[K, :2]), return_distance=True, all_matches=False)[1]
    print(f"copas que pasan la pared más de {AIRE} m: {antes[0]} (más de 1,5: {antes[1]}) -> {int((a[K, 3] - d > AIRE + .11).sum())} | corridos {corridos}, angostados {achicados}, sacados {len(fuera)}")
    print(f"carteles tapados desde enfrente: {tapados[0]} -> {tapados[1]} de {len(letreros)} | corridos por un cartel {cambios} | quedan", ", ".join(quedan) or "ninguno")
    guardado["cuadrados"] = list(cuadros.values()); (CRUDO / "alcorques.json").write_text(json.dumps(guardado, separators=(",", ":")), encoding="utf-8"); return a
