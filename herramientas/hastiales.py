"""Hastiales al frente para los techos de la zona comercial (estimados: no salen de ninguna foto en particular).

Cada uno es un triángulo de pared a plomo con el frente, con dos aguas que se meten en el techo hasta donde lo alcanzan. Van en el
mismo tejado, cierre y filo que arma 6_edificios.py, así que el volumen lejano (11_chunks.py) los lleva igual y no hay saltos.
Solo se ponen donde el techo sube derecho desde esa pared: ahí encajan sin huecos.
"""
import numpy as np
from shapely.geometry import Point

TONOS = ["#41474e", "#4a5056", "#3c4248", "#4d594f", "#5a6a5e", "#7a4a40", "#6d443c"]      # gris oscuro, gris verdoso y rojo apagado
VUELA, ALA = .3, .2      # metros que sale el techito hacia la calle y a los costados


def alto_en(tris, q):
    """Altura del techo sobre un punto de la planta (None si no hay techo)."""
    mejor = None
    for a, b, c in tris:
        d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(d) < 1e-9:
            continue
        i = ((b[1] - c[1]) * (q[0] - c[0]) + (c[0] - b[0]) * (q[1] - c[1])) / d; j = ((c[1] - a[1]) * (q[0] - c[0]) + (a[0] - c[0]) * (q[1] - c[1])) / d
        if i > -1e-6 and j > -1e-6 and i + j < 1 + 1e-6:
            z = i * a[2] + j * b[2] + (1 - i - j) * c[2]; mejor = z if mejor is None else max(mejor, z)
    return mejor


def sumar(techo, frentes, libre, azar):
    """`techo`: (tejado, cierre, filo, altura). `frentes`: (desde, hasta, normal hacia la calle) de cada pared a la calle. `libre(punto)`: no pisa a un vecino."""
    base, cierre, filo, H = techo
    tejado, cierre, filo = list(base), list(cierre), list(filo)
    hechos = 0
    for u, v, n in sorted(frentes, key=lambda f: -np.linalg.norm(f[1] - f[0])):
        L = float(np.linalg.norm(v - u))
        if L < 5 or hechos >= 4:
            continue
        d = (v - u) / L; cuantos = min(azar.randint(1, 3), max(1, int(L // 6)))
        ancho, empinado = min(L / cuantos - 1.2, azar.uniform(3.4, 5.6)), azar.uniform(1.0, 1.3)
        for i in range(cuantos):
            s = L * (i + .5) / cuantos
            en = lambda x, adentro: u + d * (s + x) - n * adentro
            medio = alto_en(base, en(0, .6))
            if medio is None or medio < .25:
                continue
            sube = medio / .6                                    # pendiente del techo detrás de esta pared
            for w in (ancho, ancho * .78, ancho * .6):           # el más ancho que encaje
                h = min(w / 2 * empinado, H * .97); hondo = h / sube
                if w < 2.6 or h < .9 or hondo + .2 > min(s, L - s) or not all(libre(Point(*en(x, -VUELA))) for x in (-w / 2, 0, w / 2)):
                    continue
                pruebas = [(alto_en(base, en(x, a)), z) for x, a, z in ((0, hondo - .03, h - .03 * sube), (-w / 4, hondo / 2, h / 2), (w / 4, hondo / 2, h / 2))]
                if all(q is not None and abs(q - z) < .16 for q, z in pruebas):
                    break
            else:
                continue
            p = lambda x, adentro, z: [float(en(x, adentro)[0]), float(en(x, adentro)[1]), float(z)]
            m = w / 2; punta = h + .02; baja = -ALA * h / m
            izq, der, pie_i, pie_d = p(-m - ALA, -VUELA, baja), p(m + ALA, -VUELA, baja), p(-m, 0, .02), p(m, 0, .02)
            proa, fondo = p(0, -VUELA, punta), p(0, hondo, punta)
            tejado += [[izq, proa, fondo], [izq, fondo, pie_i], [proa, der, fondo], [der, pie_d, fondo]]
            cierre.append([p(-m, 0, 0), p(m, 0, 0), p(0, 0, h)])
            filo += [[izq, proa], [proa, der]]
            hechos += 1
    return tejado, cierre, filo, H
