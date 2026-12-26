"""El auto que se maneja -> app/public/texturas/auto/rally.glb, liviano y rojo.

    .venv\\Scripts\\python herramientas\\auto.py

Sale de «Rally Car» de Grab3D (CC0, https://grab3d.com/models/vehicles/rally-car/), que va en datos/crudo/auto y no se publica. Se cambia la pintura celeste por
rojo, se achica la foto, se sacan las que no se usan y queda una sola rueda: las otras tres son la misma, puesta en su lugar por app/src/autoVista.ts.
"""
import io, json, struct
import numpy as np
from PIL import Image
from zona import RAIZ

ROJO = np.array([186, 34, 28.])
b = (RAIZ / "datos/crudo/auto/rally-car.glb").read_bytes(); n = struct.unpack("<I", b[12:16])[0]; g = json.loads(b[20:20 + n]); datos = b[20 + n + 8:]
def vista(i): v = g["bufferViews"][i]; o = v.get("byteOffset", 0); return datos[o:o + v["byteLength"]]

m = {q["name"]: q for q in g["materials"]}["rally-car_body_pbr"]
base = np.asarray(Image.open(io.BytesIO(vista(g["images"][g["textures"][m["pbrMetallicRoughness"]["baseColorTexture"]["index"]]["source"]]["bufferView"]))).convert("RGB")).astype(float)
celeste = np.clip((base[..., 2] - base[..., 0] - 28) / 30, 0, 1)[..., None]; luz = base.mean(2, keepdims=True) / 195
foto = io.BytesIO(); Image.fromarray(np.clip(base * (1 - celeste) + ROJO * luz * celeste, 0, 255).astype("uint8")).resize((1024, 1024), Image.LANCZOS).save(foto, "WEBP", quality=86)

sale, vistas, accesos, mallas, nodos = b"", [], [], [], []
def poner(d):
    global sale; sale += b"\0" * (-len(sale) % 4); vistas.append(dict(buffer=0, byteOffset=len(sale), byteLength=len(d))); sale += d; return len(vistas) - 1
def acceso(i): a = dict(g["accessors"][i]); a["bufferView"] = poner(vista(a["bufferView"])); a.pop("byteOffset", None); accesos.append(a); return len(accesos) - 1
materiales = [dict(name="pintura", pbrMetallicRoughness=dict(baseColorTexture=dict(index=0)))]
for nombre, sera in (("rally-car_body", "carroceria"), ("rally-car_windows", "vidrios"), ("rally-car_wheel_fl", "rueda")):
    nodo = next(q for q in g["nodes"] if q["name"] == nombre); partes = []
    for p in g["meshes"][nodo["mesh"]]["primitives"]:
        q = g["materials"][p["material"]]; con_foto = q["name"] == "rally-car_body_pbr"
        if not con_foto:
            color = [.03, .031, .034, 1] if "tire" in q["name"] else [.012, .017, .02, 1] if "glass" in q["name"] else [.52, .53, .55, 1] if "rim" in q["name"] else [.12, .12, .13, 1]
            materiales.append(dict(name=q["name"].split("_")[1], pbrMetallicRoughness=dict(baseColorFactor=color)))
        partes.append(dict(attributes={k: acceso(v) for k, v in p["attributes"].items() if k != "TEXCOORD_0" or con_foto}, indices=acceso(p["indices"]), material=0 if con_foto else len(materiales) - 1))
    mallas.append(dict(primitives=partes)); nodos.append(dict(name=sera, mesh=len(mallas) - 1, **({"translation": nodo["translation"]} if sera != "rueda" else {})))
foto = poner(foto.getvalue()); sale += b"\0" * (-len(sale) % 4)
j = json.dumps(dict(asset=dict(version="2.0"), scene=0, scenes=[dict(nodes=[0, 1, 2])], nodes=nodos, meshes=mallas, materials=materiales, accessors=accesos, bufferViews=vistas,
    images=[dict(bufferView=foto, mimeType="image/webp")], textures=[dict(source=0)], buffers=[dict(byteLength=len(sale))]), separators=(",", ":")).encode(); j += b" " * (-len(j) % 4)
fin = RAIZ / "app/public/texturas/auto/rally.glb"; fin.parent.mkdir(exist_ok=True)
fin.write_bytes(struct.pack("<4sII", b"glTF", 2, 28 + len(j) + len(sale)) + struct.pack("<I4s", len(j), b"JSON") + j + struct.pack("<I4s", len(sale), b"BIN\0") + sale); print(fin, fin.stat().st_size // 1024, "KB")
