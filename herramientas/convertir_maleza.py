"""Arbustos, plantas y piedras de los mismos paquetes CC0 que los árboles (ver convertir_arboles.py) -> app/public/texturas/maleza.json

De cada modelo, dos versiones: `cerca` (la original; en los arbustos, la simple más los frutos) y `lejos` (los vértices de cada celda de una grilla, juntados en uno).
Van llevados a 1 m de alto, con el pie en y = 0. `p`: milímetros; `t`: triángulos; `b`: desde qué triángulo son frutos.
"""
import json
import numpy as np
from convertir_arboles import FLOBIT, QUATERNIUS, leer
from zona import RAIZ

ELEGIDOS = {  # nombre: (paquete, modelo, celda de la versión lejana, cuánto se hunde)
    "mata": (QUATERNIUS, "Bush_2", .3, .15), "redondo": (FLOBIT, "bush_3", .32, .15), "mosqueta": (QUATERNIUS, "BushBerries_2", .3, .13),
    "hojas": (QUATERNIUS, "Plant_1", .4, 0),
    "piedra1": (QUATERNIUS, "Rock_3", .42, .12), "piedra2": (QUATERNIUS, "Rock_5", .42, .12), "piedra3": (QUATERNIUS, "Rock_7", .42, .15), "canto": (FLOBIT, "stone_1", 0, .1),
}


def juntar(v, t, celda):
    c = np.unique(np.floor(v / celda + .5).astype(int), axis=0, return_inverse=True)[1].ravel()
    p = np.stack([np.bincount(c, v[:, k]) / np.bincount(c) for k in range(3)], 1); t = c[t]
    t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]
    return p, t[np.unique(np.sort(t, 1), axis=0, return_index=True)[1]]


def parte(v, t, b):
    k, i = np.unique(t, return_inverse=True)
    return dict(p=np.round(v[k] * 1000).astype(int).ravel().tolist(), t=i.ravel().tolist(), b=b)


def con_frutos(p, t, v, rojo):
    return parte(np.concatenate([p, v]), np.concatenate([t, rojo + len(p)]), len(t))


sal = {}
for nombre, (paquete, modelo, celda, hundido) in ELEGIDOS.items():
    v, caras = leer(paquete, modelo); fruto = [m for m in caras if m in ("Berry", "Red")]
    hoja = np.array([q for m, c in caras.items() if m not in fruto for q in c]); rojo = np.array([q for m in fruto for q in caras[m]], int).reshape(-1, 3)
    usados = v[np.unique(hoja)]; lo, hi = usados.min(0), usados.max(0); H = hi[1] - lo[1]
    v = (v - [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]) / H - [0, hundido, 0]
    arbusto = nombre in ("mata", "redondo", "mosqueta")       # de cerca también va el cuerpo simple: los pliegues del original quedan raros y maleza.ts le pone hojas
    lejos = juntar(v, hoja, celda) if celda else (v, hoja)
    sal[nombre] = dict(cerca=con_frutos(*lejos, v, rojo) if arbusto else parte(v, hoja, len(hoja)), lejos=parte(*lejos, len(lejos[1])))
    print(nombre, len(sal[nombre]["cerca"]["t"]) // 3, "->", len(lejos[1]), "triángulos | radio", round(float(np.abs(v[np.unique(hoja)][:, [0, 2]]).max()), 2))
ruta = RAIZ / "app/public/texturas/maleza.json"; ruta.write_text(json.dumps(sal, separators=(",", ":")), encoding="utf-8")
print(round(ruta.stat().st_size / 1e3), "KB")
