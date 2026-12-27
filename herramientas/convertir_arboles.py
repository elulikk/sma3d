"""Modelos bajados (CC0) -> app/public/texturas/arboles/<tipo>-cerca.glb, livianos y con los colores de cada especie.

Los paquetes se bajan a mano a datos/crudo/modelos/ (gratis, licencia CC0, se pueden modificar y publicar):
- nature-pack-v6.zip, de flo-bit: https://flo-bit.itch.io/low-poly-nature-pack
- Ultimate Nature Pack by Quaternius.zip: https://quaternius.itch.io/150-lowpoly-nature-models
Se guardan solo posiciones: sin normales, el visor los dibuja facetados. No son las especies reales, son las formas más parecidas.
"""
import json, struct, sys, zipfile
from pathlib import PurePath
import numpy as np
from modelos_arboles import CORTEZA, DESTINO, TIPOS
from zona import CRUDO

FLOBIT, QUATERNIUS = "nature-pack-v6.zip", "Ultimate Nature Pack by Quaternius.zip"
ELEGIDOS = {  # tipo: (paquete, modelo, cuánto se angosta)
    "lenga": (QUATERNIUS, "BirchTree_1", .6), "coihue": (QUATERNIUS, "CommonTree_4", .72), "nire": (FLOBIT, "common_tree_2", 1),
    "pino": (QUATERNIUS, "PineTree_5", .8), "ornamental": (QUATERNIUS, "CommonTree_5", .85), "alamo": (QUATERNIUS, "BirchTree_2", .62),
    "conifera": (FLOBIT, "pine_tree_1", .78), "abedul": (QUATERNIUS, "BirchTree_3", .7),
}


def leer(paquete, modelo):
    """OBJ -> vértices y triángulos por material."""
    with zipfile.ZipFile(CRUDO / "modelos" / paquete) as z:
        n = next(n for n in z.namelist() if "__MACOSX" not in n and PurePath(n).name.lower() == modelo.lower() + ".obj")
        lineas = z.read(n).decode("utf-8", "replace").splitlines()
    v, caras, mat = [], {}, ""
    for p in map(str.split, lineas):
        if p[:1] == ["v"]:
            v.append([float(q) for q in p[1:4]])
        elif p[:1] == ["usemtl"]:
            mat = p[1]
        elif p[:1] == ["f"]:
            i = [int(q.split("/")[0]) for q in p[1:]]; i = [q - 1 if q > 0 else len(v) + q for q in i]
            caras.setdefault(mat, []).extend((i[0], i[k], i[k + 1]) for k in range(1, len(i) - 1))
    return np.array(v), caras


def glb(ruta, partes):
    datos, vistas, acc, prims, mats = b"", [], [], [], []
    for nombre, color, p, i in partes:
        for b, tipo, comp, n in ((p.astype("<f4"), "VEC3", 5126, len(p)), (i.astype("<u2"), "SCALAR", 5123, i.size)):
            datos += b"\0" * (-len(datos) % 4); vistas.append(dict(buffer=0, byteOffset=len(datos), byteLength=b.nbytes)); datos += b.tobytes()
            acc.append(dict(bufferView=len(vistas) - 1, componentType=comp, count=n, type=tipo) | (dict(min=b.min(0).tolist(), max=b.max(0).tolist()) if tipo == "VEC3" else {}))
        prims.append(dict(attributes=dict(POSITION=len(acc) - 2), indices=len(acc) - 1, material=len(mats)))
        mats.append(dict(name=nombre, pbrMetallicRoughness=dict(metallicFactor=0, roughnessFactor=1, baseColorFactor=[(c / 255) ** 2.2 for c in color] + [1])))
    datos += b"\0" * (-len(datos) % 4)
    j = dict(asset=dict(version="2.0", generator="SMA 3D, convertir_arboles.py"), scene=0, scenes=[dict(nodes=[0])], nodes=[dict(mesh=0, name=ruta.stem)],
             meshes=[dict(primitives=prims)], accessors=acc, bufferViews=vistas, buffers=[dict(byteLength=len(datos))], materials=mats)
    t = json.dumps(j, separators=(",", ":")).encode(); t += b" " * (-len(t) % 4)
    ruta.write_bytes(struct.pack("<III", 0x46546C67, 2, 28 + len(t) + len(datos)) + struct.pack("<II", len(t), 0x4E4F534A) + t + struct.pack("<II", len(datos), 0x004E4942) + datos)


if __name__ == "__main__":
    for tipo, (paquete, modelo, ancho) in ((t, q) for t, q in ELEGIDOS.items() if t in (sys.argv[1:] or ELEGIDOS)):
        v, caras = leer(paquete, modelo); H = TIPOS[tipo]["alto"]
        es_tronco = lambda m: any(k in m.lower() for k in ("wood", "trunk", "white", "black"))
        pie = np.unique([k for m, c in caras.items() if es_tronco(m) for k in np.ravel(c)]); y = v[:, 1].max()
        bajo = v[pie][v[pie][:, 1] < y * .12]; centro = (bajo.min(0) + bajo.max(0)) / 2
        v = (v - [centro[0], 0, centro[2]]) * H / y * [ancho, 1, ancho]
        pecho = v[pie][(v[pie][:, 1] > H * .04) & (v[pie][:, 1] < H * .16)]; radio = np.ptp(pecho[:, [0, 2]], axis=0).min() / 2 if len(pecho) else np.ptp(bajo[:, [0, 2]], axis=0).min() / 2 * H / y * ancho
        partes = []
        for m, c in caras.items():
            k, i = np.unique(np.array(c), return_inverse=True)
            oscuro = "dark" in m.lower() and any("dark" not in q.lower() and not es_tronco(q) for q in caras)
            color = [q * (.45 if m.startswith("Black") else 1) for q in TIPOS[tipo].get("corteza", CORTEZA)] if es_tronco(m) else [q * (.86 if oscuro else 1) for q in TIPOS[tipo]["color"]]
            partes.append(("corteza" if es_tronco(m) else "follaje", color, v[k], i.reshape(-1, 3)))
        ruta = DESTINO / f"{tipo}-cerca.glb"; glb(ruta, partes)
        print(ruta.name, sum(len(c) for c in caras.values()), "triángulos", round(ruta.stat().st_size / 1e3), "KB | radio del tronco", round(float(radio), 2), "| copa", round(float(np.abs(v[:, [0, 2]]).max()), 1))
