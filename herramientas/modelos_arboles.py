"""Formas mínimas provisorias de cada tipo de árbol -> app/public/texturas/arboles/<tipo>-{cerca,media}.glb

Bien low poly a propósito: tronco y copa facetados, sin texturas. Están para ser reemplazados por modelos bajados
(ver texturas/LEEME.md). Miden lo que dice el catálogo, en metros, con el pie en el origen y el eje Y hacia arriba.
"""
import json, math, random, struct, sys
import numpy as np
from zona import RAIZ

DESTINO = RAIZ / "app" / "public" / "texturas" / "arboles"
DESTINO.mkdir(parents=True, exist_ok=True)
CORTEZA = (104, 90, 76)
# alto y radio en metros; cuerpos = piezas de la copa, cada una una lista de (altura 0 a 1, radio 0 a 1) de abajo hacia arriba
gota = lambda a, b, r=1: [(a, 0), (a + (b - a) * .28, r * .85), (a + (b - a) * .62, r), (b, 0)]
domo = lambda a, b, r: [(a, 0), (a + (b - a) * .16, r * .85), (a + (b - a) * .5, r), (a + (b - a) * .84, r * .7), (b, 0)]
piso = lambda a, b, r: [(a, 0), (a + (b - a) * .3, r), (b, 0)]
TIPOS = {
    "lenga":      dict(alto=15, copa=3.6, color=(92, 112, 56), cuerpos=[gota(.28, 1)]),
    "coihue":     dict(alto=20, copa=4.6, color=(66, 88, 48), cuerpos=[gota(.48, 1)]),
    "nire":       dict(alto=5, copa=2.0, color=(104, 116, 62), cuerpos=[gota(.4, 1)]),
    "pino":       dict(alto=16, copa=3.3, color=(62, 84, 58), cuerpos=[piso(.38, .66, 1), piso(.55, .84, .75), piso(.72, 1, .48)]),
    "ornamental": dict(alto=8, copa=3.0, color=(102, 122, 62), cuerpos=[gota(.42, 1)]),
    "alamo":      dict(alto=16, copa=1.7, color=(102, 122, 64), cuerpos=[gota(.06, 1)]),
    "abedul":     dict(alto=12, copa=3.0, color=(202, 166, 48), corteza=(206, 204, 196), cuerpos=[gota(.3, 1)]),
    # Ciprés o pícea de jardín: ancha, densa, azulada y con la copa bien baja
    "conifera":   dict(alto=18, copa=4.0, color=(66, 92, 82), tronco=1.6, cuerpos=[[(.14, 0), (.19, 1), (.55, .6), (1, 0)]]),
    # Araucaria adulta: tronco pelado y copa oscura en sombrilla
    "araucaria":  dict(alto=18, copa=4.2, color=(44, 66, 44), cuerpos=[piso(.5, .74, 1), piso(.68, .88, .85), piso(.83, 1, .55)]),
    # Maitén: copa baja y ancha de varios bultos (altura y radio de cada uno, y dónde está su centro)
    "maiten":     dict(alto=10, copa=4.7, color=(86, 97, 50), tronco=1.9, cuerpos=[domo(.23, .95, .76), domo(.4, 1, .5), domo(.26, .82, .54), domo(.24, .77, .56), domo(.27, .88, .52)],
                       centros=[(0, 0), (.1, -.12), (.48, .16), (-.4, .34), (-.16, -.48)]),
}


def girar(perfil, lados, H, R, color, r, desvio=.1):
    """Cuerpo de revolución facetado: cada triángulo lleva su propia normal."""
    anillos = []
    for k, (y, q) in enumerate(perfil):
        n = lados if q else 1
        anillos.append([np.array([math.cos(a) * q * R * s, y * H, math.sin(a) * q * R * s]) for i in range(n)
                        for a, s in [(2 * math.pi * (i + k * .5) / lados, 1 + r.uniform(-desvio, desvio))]])
    tri = []
    for A, B in zip(anillos, anillos[1:]):
        for i in range(lados):
            j = (i + 1) % lados
            if len(A) > 1: tri.append((A[i], B[i % len(B)], A[j]))
            if len(B) > 1: tri.append((A[j % len(A)], B[i], B[j]))
    p, n, c = [], [], []
    for t in tri:
        normal = np.cross(t[1] - t[0], t[2] - t[0]); normal = normal / (np.linalg.norm(normal) or 1)
        tono = r.uniform(.9, 1.08)
        p += t; n += [normal] * 3; c += [[(v / 255) ** 2.2 * tono for v in color]] * 3
    return p, n, c


def glb(ruta, partes):
    datos, vistas, acc, prims = b"", [], [], []
    for mat, (p, n, c) in enumerate(partes):
        at = {}
        for clave, v in (("POSITION", p), ("NORMAL", n), ("COLOR_0", c)):
            v = np.array(v, "<f4"); vistas.append(dict(buffer=0, byteOffset=len(datos), byteLength=v.nbytes, target=34962)); datos += v.tobytes()
            a = dict(bufferView=len(vistas) - 1, componentType=5126, count=len(v), type="VEC3")
            if clave == "POSITION":
                a |= dict(min=v.min(0).tolist(), max=v.max(0).tolist())
            acc.append(a); at[clave] = len(acc) - 1
        prims.append(dict(attributes=at, material=mat))
    mate = dict(metallicFactor=0, roughnessFactor=1)
    j = dict(asset=dict(version="2.0", generator="SMA 3D, Tiniebla Studio"), scene=0, scenes=[dict(nodes=[0])], nodes=[dict(mesh=0, name=ruta.stem)],
             meshes=[dict(primitives=prims)], accessors=acc, bufferViews=vistas, buffers=[dict(byteLength=len(datos))],
             materials=[dict(name="corteza", pbrMetallicRoughness=mate), dict(name="follaje", pbrMetallicRoughness=mate)])
    t = json.dumps(j, separators=(",", ":")).encode(); t += b" " * (-len(t) % 4)
    ruta.write_bytes(struct.pack("<III", 0x46546C67, 2, 28 + len(t) + len(datos)) + struct.pack("<II", len(t), 0x4E4F534A) + t + struct.pack("<II", len(datos), 0x004E4942) + datos)
    return sum(len(p) for p, _, _ in partes) // 3


if __name__ == "__main__":      # ojo: pisa los -cerca.glb; después hay que correr convertir_arboles.py. Con nombres, solo esos
    for nombre, t in TIPOS.items() if len(sys.argv) < 2 else [(n, TIPOS[n]) for n in sys.argv[1:]]:
        for cerca in (True, False):
            r = random.Random(nombre); H, R = t["alto"], t["copa"]; pie = (H * .014 + .05) * t.get("tronco", 1.2)
            tronco = girar([(-.03, pie / R), (t["cuerpos"][-1][0][0] + .05, pie * .5 / R)], 5 if cerca else 3, H, R, t.get("corteza", CORTEZA), r, 0)
            copa = [girar(c, 7 if cerca else 5, H, R, t["color"], r) for c in t["cuerpos"]]
            for (p, _, _), (x, z) in zip(copa, t.get("centros", [])): p[:] = [v + np.array([x * R, 0, z * R]) for v in p]
            ruta = DESTINO / f"{nombre}-{'cerca' if cerca else 'media'}.glb"
            n = glb(ruta, [tronco, tuple(sum((list(c[k]) for c in copa), []) for k in range(3))])
            print(ruta.name, n, "triángulos", round(ruta.stat().st_size / 1e3, 1), "KB")
