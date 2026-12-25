"""Formas de techo: triángulos (x, y, altura sobre el alero), cierres de los hastiales, filo del alero y altura. Las usan 6_edificios.py y ediciones.py;
app/src/techos.ts hace las mismas para mostrar un cambio al momento."""
import numpy as np
import shapely
from shapely.geometry import Point
from shapely.geometry.polygon import orient
from lector_osm import partes

PEGADO = .12     # metros que vuela el techo junto a un vecino: con 0, la cenefa queda en el mismo plano que la pared y parpadea


def techo_dos_aguas(p, alero, pend):
    r = orient(p.minimum_rotated_rectangle, 1)
    c = np.array(r.exterior.coords)[:4]
    if np.linalg.norm(c[1] - c[0]) < np.linalg.norm(c[2] - c[1]):
        c = np.roll(c, -1, axis=0)
    eje, ancho = c[1] - c[0], c[2] - c[1]          # la cumbrera corre a lo largo
    L, W = np.linalg.norm(eje), np.linalg.norm(ancho); eje, ancho = eje / L, ancho / W
    H = W / 2 * pend
    a, b = c[0] - eje * alero, c[1] + eje * alero
    m0, m1 = a + ancho * W / 2, b + ancho * W / 2
    baja = -alero * pend
    A, B = [*(a - ancho * alero), baja], [*(b - ancho * alero), baja]
    D, C = [*(a + ancho * (W + alero)), baja], [*(b + ancho * (W + alero)), baja]
    P, Q = [*m0, H], [*m1, H]
    tri = [[A, B, Q], [A, Q, P], [C, D, P], [C, P, Q]]
    cierre = []
    for x, y in ((c[0], c[3]), (c[1], c[2])):
        cierre.append([[*x, 0], [*y, 0], [*((x + y) / 2), H]])
    return tri, cierre, [[A, B], [B, Q], [Q, C], [C, D], [D, P], [P, A]], H


def techo_faldones(p, alero, pend, hondos=()):
    """Faldones hacia adentro con la parte de arriba plana: sirve para cualquier forma de planta."""
    for d in (*hondos, 4, 3.2, 2.5, 1.9, 1.4, 1, .7):
        dentro = p.buffer(-d, join_style="mitre", mitre_limit=2)
        if dentro.area > 1:
            break
    else:
        return None
    H = d * pend
    afuera = p.buffer(alero, join_style="mitre", mitre_limit=2) if alero else p
    borde = shapely.boundary(dentro)
    z = lambda x, y: H if borde.distance(Point(x, y)) < 1e-6 else -alero * pend
    tri = [[[x, y, z(x, y)] for x, y in list(k.exterior.coords)[:3]] for q in partes(afuera.difference(dentro)) for k in shapely.constrained_delaunay_triangles(q).geoms]
    tri += [[[x, y, H] for x, y in list(k.exterior.coords)[:3]] for q in partes(dentro) for k in shapely.constrained_delaunay_triangles(q).geoms]
    filo = [[[*a, -alero * pend], [*b, -alero * pend]] for q in partes(afuera) for r in (q.exterior, *q.interiors) for a, b in zip(r.coords, r.coords[1:])]
    return tri, [], filo, H
