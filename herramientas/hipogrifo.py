"""El hipogrifo -> app/public/texturas/hipogrifo/caballo.glb: solo las animaciones que se usan.

El cuerpo es «White Horse», de Quaternius (CC0): https://poly.pizza/m/qvTrSG9pZF
La cabeza de águila, las alas y el plumaje los pone el juego (app/src/hipogrifoModelo.ts). Bajarlo a datos/crudo/hipogrifo/horse.glb.
"""
import json
import struct
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
QUEDAN = {"Idle": "quieto", "Walk": "caminar", "Gallop": "galope"}

b = (RAIZ / "datos/crudo/hipogrifo/horse.glb").read_bytes()
n = struct.unpack("<I", b[12:16])[0]
g = json.loads(b[20:20 + n])
datos = b[20 + n + 8:]

anim = []
for a in g["animations"]:
    nombre = a["name"].split("|")[-1]
    if nombre in QUEDAN and not any(x["name"] == QUEDAN[nombre] for x in anim):
        anim.append(dict(a, name=QUEDAN[nombre]))
assert len(anim) == len(QUEDAN)
g["animations"] = anim

# Solo los accesores que siguen en uso, y de ellos sus bytes
usa = set()
for m in g["meshes"]:
    for p in m["primitives"]:
        usa.update(p["attributes"].values())
        usa.add(p["indices"])
usa.update(s["inverseBindMatrices"] for s in g["skins"])
for a in anim:
    for s in a["samplers"]:
        usa.update((s["input"], s["output"]))

TAM = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}
CUANTOS = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}
nuevo, vistas, accesores, indice = bytearray(), [], [], {}
for i in sorted(usa):
    a = dict(g["accessors"][i])
    v = g["bufferViews"][a["bufferView"]]
    largo = TAM[a["componentType"]] * CUANTOS[a["type"]]
    paso = v.get("byteStride", largo)
    desde = v.get("byteOffset", 0) + a.get("byteOffset", 0)
    while len(nuevo) % 4:
        nuevo.append(0)
    vista = {"buffer": 0, "byteOffset": len(nuevo), "byteLength": largo * a["count"]}
    if "target" in v:
        vista["target"] = v["target"]
    for k in range(a["count"]):
        nuevo += datos[desde + k * paso:desde + k * paso + largo]
    a.update(bufferView=len(vistas), byteOffset=0)
    vistas.append(vista)
    indice[i] = len(accesores)
    accesores.append(a)

for m in g["meshes"]:
    for p in m["primitives"]:
        p["attributes"] = {k: indice[v] for k, v in p["attributes"].items()}
        p["indices"] = indice[p["indices"]]
for s in g["skins"]:
    s["inverseBindMatrices"] = indice[s["inverseBindMatrices"]]
for a in anim:
    a["samplers"] = [dict(s, input=indice[s["input"]], output=indice[s["output"]]) for s in a["samplers"]]
while len(nuevo) % 4:
    nuevo.append(0)
g.update(accessors=accesores, bufferViews=vistas, buffers=[{"byteLength": len(nuevo)}])

j = json.dumps(g, separators=(",", ":")).encode()
j += b" " * (-len(j) % 4)
fin = RAIZ / "app/public/texturas/hipogrifo/caballo.glb"
fin.parent.mkdir(exist_ok=True)
fin.write_bytes(struct.pack("<4sII", b"glTF", 2, 28 + len(j) + len(nuevo)) + struct.pack("<I4s", len(j), b"JSON") + j + struct.pack("<I4s", len(nuevo), b"BIN\x00") + bytes(nuevo))
print(f"{fin.name}: {fin.stat().st_size // 1024} KB")
