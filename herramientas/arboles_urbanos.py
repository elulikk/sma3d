"""Los árboles de la ciudad, como están en la calle: altos y con el tronco pelado abajo. Lo llama 10_arboles.py al final, después de arboles_vereda.py.

Los modelos se comparten con el monte, así que acá solo se decide qué árbol es de la ciudad (queda marcado como podado) y qué alto tiene. La poda la hace
app/src/arboles.ts, en metros. No se mueve ningún tronco: los cuadrados de tierra, los postes y los cables no se enteran.
Supuesto: el mapa de copas es de 2015 a 2019 y promedia; por las fotos de calle, los de vereda pasan los techos de una y dos plantas. Los números de abajo son a ojo.
"""
import numpy as np
import shapely
from shapely import STRtree
from arboles_vereda import AVENIDA
from zona import PLAZA

CENTRO = 700                    # metros a la plaza
VEREDA_CENTRO = (9, 13)         # alto de los comunes en las veredas del centro
VEREDA_BARRIO = (6.5, 10)
CIRUELOS = (6, 8)
# Las de AVENIDA, en las fotos: finos, más altos que un techo de dos plantas
AVENIDA_COMUN, AVENIDA_CIRUELOS, AVENIDA_COPA = (9.5, 12), (8.5, 10), .27      # la copa, en partes del alto
ORILLA = 7                      # a esto del arroyo, fuera de veredas y plazas, quedan como en el monte
AIRE = .3                       # lo que la copa puede pasar la línea de la pared: arriba del alero hay lugar
FINO = .19                      # la copa más angosta que se acepta, en partes del alto


def urbanos(a, centro, urbano, espacios, arroyos, muros, tipos, azar):
    """`a`: x, y, alto, copa, relleno, tipo. Devuelve lo mismo con los altos de la ciudad y una columna más: 1 = podado. `urbano`: máscara por árbol."""
    LENGA, COIHUE, NIRE, PINO, ORNAMENTAL, ALAMO, CONIFERA, ARAUCARIA, MAITEN, CIRUELO = tipos
    ox, oy = centro["origen"]; a = np.c_[a, np.zeros(len(a))]; k = np.nonzero(urbano | (np.hypot(a[:, 0] - PLAZA[0], a[:, 1] - PLAZA[1]) < 2600))[0]
    p = shapely.points(a[k, :2]); d = np.hypot(a[k, 0] - PLAZA[0], a[k, 1] - PLAZA[1])
    def sobre(g, **q):
        m = np.zeros(len(k), bool); m[np.unique(STRtree(g).query(p, **q)[0])] = True; return m
    pisos = [t for s in centro["veredas"] if not s["id"].startswith(("caminos-", "explanada-")) for t in shapely.polygons(np.array(s["v"]).reshape(-1, 3, 3)[:, :, :2] + (ox, oy)) if t.area > 1e-3]
    fina = sobre([t for s in centro["veredas"] if s["id"].startswith(AVENIDA) for t in shapely.polygons(np.array(s["v"]).reshape(-1, 3, 3)[:, :, :2] + (ox, oy)) if t.area > 1e-3], predicate="dwithin", distance=.8)
    vereda, verde = sobre(pisos, predicate="dwithin", distance=.8), sobre(espacios, predicate="within"); orilla = sobre(arroyos, predicate="dwithin", distance=ORILLA) & ~vereda & ~verde
    suyo = (urbano[k] | vereda | verde) & ~orilla
    k, d, vereda, verde, fina, p = k[suyo], d[suyo], vereda[suyo], verde[suyo], fina[suyo] & ~verde[suyo], p[suyo]; b = a[k]; x, y, h = b[:, 0], b[:, 1], b[:, 2].copy(); antes = h.copy()

    b[(b[:, 5] == NIRE) & ~verde, 5] = ORNAMENTAL                      # un ñire de 3 m en la vereda es una mata
    comun, morado = b[:, 5] == ORNAMENTAL, b[:, 5] == CIRUELO
    suerte = .5 * azar(x, y, 41) + .5 * np.clip((h - 3) / 7, 0, 1)     # el que ya medía más, sigue siendo de los altos
    entre = lambda r: r[0] + (r[1] - r[0]) * suerte
    sube = 5.5 + .75 * (h - 3)                                         # en los lotes: 3 -> 5,5; 6 -> 7,75; 9 -> 10
    sube = np.where(verde, 7 + .75 * (h - 4), sube)                    # plazas y parques: 5 -> 7,75; 8 -> 10; 11 -> 12,25
    sube = np.where(vereda & ~verde, np.where(d < CENTRO, entre(VEREDA_CENTRO), entre(VEREDA_BARRIO)), sube)
    h = np.where(comun, np.maximum(h, sube), np.where(morado, entre(CIRUELOS), np.maximum(h, np.where(b[:, 5] == MAITEN, 8, 7.5))))

    h = np.where(fina & comun, entre(AVENIDA_COMUN), np.where(fina & morado, entre(AVENIDA_CIRUELOS), h))

    # Copa: crece con el árbol, pero sin meterse en la pared. Donde casi no hay lugar, el árbol es más bajo.
    aire = STRtree(muros).query_nearest(p, return_distance=True, all_matches=False)[1] + AIRE
    copa = np.maximum(b[:, 3] * np.sqrt(np.maximum(h / antes, 1)), np.where(vereda & (comun | morado), .3 * h, 0)); m = comun | morado
    tope = np.where(m, np.maximum(aire, np.where(vereda, 1.25, b[:, 3])), np.maximum(aire, b[:, 3])); copa = np.minimum(copa, np.minimum(tope, 7.75))
    copa = np.where(fina & m, np.minimum(copa, AVENIDA_COPA * h), copa)
    h = np.where(comun & vereda, np.minimum(h, np.maximum(copa / FINO, 7.5)), h)
    b[:, 2] = np.round(h * 2) / 2; b[:, 3] = copa; b[:, 6] = 1; a[k] = b
    decir = lambda n, q: print(f"   {n}: {int(q.sum())} | alto p10/50/90", *np.percentile(b[q, 2], [10, 50, 90]).round(1), "(antes", *np.percentile(antes[q], [10, 50, 90]).round(1), end=")\n") if q.any() else None
    print("de la ciudad, podados:", len(k), "| en la orilla del arroyo, sin tocar:", int(orilla.sum()))
    decir("vereda del centro, comunes", comun & vereda & ~verde & (d < CENTRO)); decir("vereda de barrio, comunes", comun & vereda & ~verde & (d >= CENTRO)); decir("avenida y Lácar, finos", fina & m); decir("ciruelos", morado); decir("plazas, comunes", comun & verde); decir("lotes, comunes", comun & ~vereda & ~verde)
    return a
