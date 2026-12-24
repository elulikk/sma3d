"""Techos de plantas grandes o en L, U y T: se parten en alas, cada una a dos aguas con su cumbrera.

El contorno no cambia. El techo es un mosaico de paños planos que no se pisan: entre dos paños con distinta
altura va un solo tabique, así no quedan huecos ni caras repetidas que parpadeen. Sin foto, es estimado.
"""
import math
import numpy as np
import shapely
from shapely.geometry import LineString, Point, Polygon
from shapely.geometry.polygon import orient
from shapely.ops import split

ANCHO, LARGO, ALTO = 11, 24, 4      # metros: lo más ancho y largo de un ala, y lo más alto de su cumbrera
LEJOS = 500

def partes(g):
    return [p for p in getattr(g, "geoms", [g]) if isinstance(p, Polygon) and p.area > 0.05]

def rincones(p):
    """Vértices entrantes (los de una L, U o T), con las direcciones de sus dos lados."""
    p = orient(p, 1); sal = []
    for anillo in (p.exterior, *p.interiors):
        c = np.array(anillo.coords)[:-1]
        for i, v in enumerate(c):
            a, b = v - c[i - 1], c[(i + 1) % len(c)] - v
            la, lb = np.linalg.norm(a), np.linalg.norm(b)
            if la > .5 and lb > .5 and (a[0] * b[1] - a[1] * b[0]) / (la * lb) < -.5:
                sal.append((v, (a / la, b / lb)))
    return sal

def ejes(p):
    """Centro, eje largo, eje corto, largo y ancho del rectángulo que envuelve."""
    c = np.array(p.minimum_rotated_rectangle.exterior.coords)[:4]
    u, w = c[1] - c[0], c[2] - c[1]
    if np.linalg.norm(u) < np.linalg.norm(w):
        u, w = w, u
    L, W = np.linalg.norm(u), np.linalg.norm(w)
    return c.mean(0), u / L, w / W, float(L), float(W)

def cortar(p, hondo=0):
    """Saca los rincones cortando derecho por ellos; de los cortes posibles, el que deja partes más rectangulares."""
    mejor = None
    if hondo < 6:
        for v, dirs in rincones(p):
            for d in dirs:
                trozos = partes(split(p, LineString([v - d * LEJOS, v + d * LEJOS])))
                if len(trozos) < 2 or any(q.area < 14 or ejes(q)[4] < 2.8 for q in trozos):
                    continue
                nota = sum(q.area ** 2 / q.minimum_rotated_rectangle.area for q in trozos) / p.area - .02 * len(trozos)
                if mejor is None or nota > mejor[0]:
                    mejor = nota, trozos
    return [q for t in mejor[1] for q in cortar(t, hondo + 1)] if mejor else [p]

def banda(c, u, w, a, b, x=-LEJOS, y=LEJOS):
    """La franja a <= (q - c)·w <= b (y x <= (q - c)·u <= y)."""
    return Polygon([c + u * i + w * j for i, j in ((x, a), (y, a), (y, b), (x, b))])

def alas(p, ancho=ANCHO, largo=LARGO):
    """Contorno -> alas sin superponerse: se sacan los rincones y lo muy ancho o muy largo se divide."""
    sal = []
    for q in cortar(p):
        c, u, w, L, W = ejes(q)
        na, nl = math.ceil(W / ancho - .05) or 1, math.ceil(L / largo - .05) or 1
        for i in range(na):
            for j in range(nl):
                trozo = q.intersection(banda(c, u, w, -W / 2 - .1 + i * W / na if i == 0 else -W / 2 + i * W / na, W / 2 + .1 if i == na - 1 else -W / 2 + (i + 1) * W / na,
                                             -LEJOS if j == 0 else -L / 2 + j * L / nl, LEJOS if j == nl - 1 else -L / 2 + (j + 1) * L / nl))
                sal += partes(trozo)
    return sal

def techo(p, alero, pend, azar, mas=ALTO, ancho=ANCHO, largo=LARGO):
    """Como los otros techos: (triángulos, cierres, filo, altura) y cuántas alas. None si sale una sola."""
    trozos = alas(p, ancho, largo)
    if len(trozos) < 2:
        return None
    afuera = p.buffer(alero, join_style="mitre", mitre_limit=2) if alero else p
    alto = 0
    paños = []                      # [polígono, (a, b, k)]: z = a·x + b·y + k
    for q in trozos:
        c, u, w, L, W = ejes(q)
        m = min(pend * azar.uniform(.8, 1.15), mas / (W / 2))
        alto = max(alto, W / 2 * m)
        for s in (1, -1):
            medio = q.intersection(banda(c, u, w, *sorted((0, s * LEJOS))))
            for t in partes(medio):
                paños.append([t, (-s * m * w[0], -s * m * w[1], m * (W / 2 + s * float(c @ w))), banda(c, u, w, *sorted((0, s * LEJOS)))])
    if alero:                       # el alero: cada paño se estira hacia afuera de su lado de la cumbrera, sin pisar a otro
        libre = afuera.difference(p)
        for q in paños:
            mio = q[0].buffer(alero, join_style="mitre", mitre_limit=2).intersection(libre).intersection(q[2])
            libre = libre.difference(mio)
            q[0] = shapely.union_all([q[0], *partes(mio)])
        for t in partes(libre):
            q = min(paños, key=lambda x: x[0].distance(t.representative_point()))
            q[0] = shapely.union_all([q[0], t])
    paños = [(shapely.set_precision(t, .01), f) for q in paños for f in (q[1],) for t in partes(q[0])]
    paños = [(t.simplify(.02), f) for g, f in paños for t in partes(g)]      # sin puntos de más sobre lados rectos
    z = lambda f, q: f[0] * q[0] + f[1] * q[1] + f[2]
    tri = [[[x, y, z(f, (x, y))] for x, y in list(k.exterior.coords)[:3]] for t, f in paños for k in partes(shapely.constrained_delaunay_triangles(t))]
    cierre, filo = [], []

    def pared(a, b, za, zb, da, db):
        """Tabique vertical entre dos alturas sobre el segmento a-b."""
        ba, bb, ta, tb = [*a, za], [*b, zb], [*a, da], [*b, db]
        for k in ((ba, bb, tb), (ba, tb, ta)):
            if max(abs(k[0][2] - k[1][2]), abs(k[1][2] - k[2][2]), abs(k[0][2] - k[2][2])) > .02:
                cierre.append(list(k))

    def lados(g):
        return [(np.array(a), np.array(b)) for q in partes(g) for r in (q.exterior, *q.interiors) for a, b in zip(r.coords, r.coords[1:])]

    def tramos(a, b, g):
        """Los pedazos del segmento a-b que van sobre el borde de g."""
        l = np.linalg.norm(b - a); d = (b - a) / (l or 1); sal = []
        for c, e in lados(g):
            if all(abs((q - a)[0] * d[1] - (q - a)[1] * d[0]) < .03 for q in (c, e)):
                i, j = sorted((float((c - a) @ d), float((e - a) @ d)))
                i, j = max(i, 0), min(j, float(l))
                if j - i > .03:
                    sal.append((a + d * i, a + d * j))
        return sal

    for i, (t, f) in enumerate(paños):
        for a, b in lados(t):
            if np.linalg.norm(b - a) < .03:
                continue
            for s, g in paños[i + 1:]:
                for c, e in tramos(a, b, s):
                    dc, de = z(f, c) - z(g, c), z(f, e) - z(g, e)
                    cortes = [c, c + (e - c) * dc / (dc - de), e] if dc * de < -1e-4 else [c, e]      # si se cruzan, en dos
                    for m, n in zip(cortes, cortes[1:]):
                        if max(abs(z(f, m) - z(g, m)), abs(z(f, n) - z(g, n))) > .03:
                            pared(m, n, z(g, m), z(g, n), z(f, m), z(f, n))
            for m, n in tramos(a, b, p):                      # sobre la pared: el hastial, del alero hasta el paño
                if max(z(f, m), z(f, n)) > .03:
                    pared(m, n, 0, 0, max(z(f, m), 0), max(z(f, n), 0))
            for m, n in tramos(a, b, afuera):
                filo.append([[*m, z(f, m)], [*n, z(f, n)]])
    return (tri, cierre, filo, float(alto)), len(trozos)
