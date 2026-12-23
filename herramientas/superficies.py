"""Qué calles son de tierra. Lo usa 4_hornear.py.

Manda lo que diga `surface` en OpenStreetMap. Las que no tienen el dato, en este orden:
1. Huellas y sendas (track, path): tierra. Veredas, escaleras, ciclovías y peatonales: pavimento.
2. Si sigue de largo con el mismo nombre en un tramo con dato: lo de ese tramo (si no coinciden, lo de más tramos).
3. Rutas (primary, secondary, tertiary y sus enlaces): pavimento.
4. Fuera del pueblo (menos de 8 edificios a 70 m): tierra.
5. En el pueblo: lo de la mayoría de las calles que toca. Si empata o no toca ninguna: pavimento.
Los pasos 2 y 5 se repiten hasta que no cambia nada, para que el dato pase de un tramo al siguiente.
"""
from collections import Counter, defaultdict

TIERRA = set("unpaved ground dirt compacted grass wood fine_gravel pebblestone gravel earth sand boulders".split())
RUTAS = {k + s for k in ("motorway", "trunk", "primary", "secondary", "tertiary") for s in ("", "_link")}
A_PIE = {"footway", "steps", "cycleway", "pedestrian", "corridor"}


def clasificar(vias, en_pueblo):
    """`vias`: {id: (highway, nombre, surface o None, [puntos])}; `en_pueblo(id)`. Devuelve {id: (es de tierra, paso de la regla)}, 0 = dato de OSM."""
    es, faltan, nodos = {}, [], defaultdict(set)
    for i, (k, _, s, puntos) in vias.items():
        if s:
            es[i] = (s in TIERRA, 0)
        elif k in ("track", "path") or k in A_PIE:
            es[i] = (k in ("track", "path"), 1)
        else:
            faltan.append(i)
        if k not in A_PIE and k != "path":      # una senda que cruza no dice nada del piso de la calle
            for p in puntos:
                nodos[p].add(i)
    toca = {i: set().union(*(nodos[p] for p in vias[i][3])) - {i} for i in faltan}

    def mayoria(l):
        c = Counter(es[j][0] for j in l if j in es)
        return None if c[True] == c[False] else c[True] > c[False]

    def repetir(paso, vecinas):
        while True:
            nuevas = {i: v for i in faltan if i not in es and (v := mayoria(vecinas(i))) is not None}
            if not nuevas:
                return
            es.update({i: (v, paso) for i, v in nuevas.items()})

    repetir(2, lambda i: [j for j in toca[i] if vias[i][1] and vias[j][1] == vias[i][1]])
    for i in faltan:
        if i not in es and vias[i][0] in RUTAS:
            es[i] = (False, 3)
        elif i not in es and not en_pueblo(i):
            es[i] = (True, 4)
    repetir(5, lambda i: toca[i])
    for i in faltan:
        es.setdefault(i, (False, 5))
    return es
