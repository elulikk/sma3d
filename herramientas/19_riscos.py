"""Riscos en los claros de la montaña -> app/public/datos/riscos.z (los dibuja app/src/riscos.ts).

Se corre después de 10_arboles.py: 19_riscos.py [carpeta con boulder_01.gltf y boulder_01.bin, de https://polyhaven.com/a/boulder_01, CC0]
- Dónde: por regla, no por relevamiento. Ladera o altura, sin árboles, lejos de calles, sendas, casas, agua, pistas de esquí y campos.
- Tamaño: de un cuarto de manzana a dos manzanas, según lo que entre en el claro.
- Forma: varias copias de la misma piedra escaneada, juntas, en tres niveles de detalle.
Archivo, comprimido con zlib: largo de la cabecera (uint32), cabecera JSON, mallas y al final los lugares (este, norte, radio, forma, giro, alto en %: int16).
"""
import json, struct, subprocess, sys, zlib
import numpy as np
from pathlib import Path
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from lector_osm import *

G, N = 10, (X1 - X0) // 10
NIVELES, FORMAS = (6500, 1300, 150), 6
CHICO, GRANDE = 20, 88                 # radio en metros: de menos de media cuadra de ancho a casi dos manzanas
azar = np.random.default_rng(19)

# ---------- la forma
def piedra(carpeta):
    g = json.loads((carpeta / "boulder_01.gltf").read_text()); b = (carpeta / "boulder_01.bin").read_bytes(); p = g["meshes"][0]["primitives"][0]
    def leer_(i, t, k):
        a = g["accessors"][i]; v = g["bufferViews"][a["bufferView"]]; return np.frombuffer(b, t, a["count"] * k, v.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, k)
    i = p["indices"]; return leer_(p["attributes"]["POSITION"], "<f4", 3).astype(float), leer_(i, "<u4" if g["accessors"][i]["componentType"] == 5125 else "<u2", 1).ravel().astype(int)

def soldar(v, i):
    """Junta los vértices repetidos por la textura, que acá no se usa, y calcula normales suaves."""
    _, k, inv = np.unique(np.round(v, 4), axis=0, return_index=True, return_inverse=True); v, t = v[k], inv.ravel()[i].reshape(-1, 3)
    t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]; return v, t, normales(v, t)
def normales(v, t):
    f = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); n = np.zeros_like(v)
    for c in range(3): np.add.at(n, t[:, c], f)
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)
def simplificar(v, t, cuantos):
    n = normales(v, t); a = np.c_[n, np.zeros((len(v), 2))]
    r = subprocess.run(["node", str(RAIZ / "herramientas/simplificar.mjs")], input=json.dumps(dict(v=v.ravel().round(5).tolist(), a=a.ravel().round(4).tolist(), i=t.ravel().tolist(), n=cuantos)), capture_output=True, text=True, check=True, cwd=RAIZ)
    t = np.array(json.loads(r.stdout)["i"]).reshape(-1, 3); u, inv = np.unique(t, return_inverse=True); return v[u], inv.reshape(-1, 3)

def armar(base):
    """Un risco: la piedra mayor y otras alrededor, más bajas. Radio 1, el piso en y = 0; lo de abajo queda enterrado."""
    v0, t0 = base; vs, ts, o = [], [], 0; n = int(azar.integers(4, 7)); fase = azar.random() * 6.28
    for k in range(n):
        a = fase + k * 6.28 / (n - 1) + azar.uniform(-.4, .4); lejos = 0 if k == 0 else azar.uniform(.45, .8); s = 1. if k == 0 else azar.uniform(.4, .85)
        giro = azar.random() * 6.28; e = s * np.array([azar.uniform(.62, .85), azar.uniform(.62, .95), azar.uniform(.55, .7)]); v = v0 * e
        c, q = np.cos(giro), np.sin(giro); v = np.c_[v[:, 0] * c + v[:, 2] * q, v[:, 1], -v[:, 0] * q + v[:, 2] * c]
        vs.append(v + [np.cos(a) * lejos, -.16 * s - .05, np.sin(a) * lejos]); ts.append(t0 + o); o += len(v)
    v, t = np.vstack(vs), np.vstack(ts); v[:, [0, 2]] -= (v[:, [0, 2]].max(0) + v[:, [0, 2]].min(0)) / 2; r = np.hypot(v[:, 0], v[:, 2]).max(); v[:, [0, 2]] /= r; return v, t

if len(sys.argv) > 1:
    v, i = piedra(Path(sys.argv[1])); v = v - [(v[:, 0].max() + v[:, 0].min()) / 2, v[:, 1].min(), (v[:, 2].max() + v[:, 2].min()) / 2]; v, t, _ = soldar(v, i); base = simplificar(v, t, 2600)
    print("piedra:", len(t), "->", len(base[1]), "triángulos"); mallas, datos = [], b""
    for f in range(FORMAS):
        v, t = armar(base)
        for q in NIVELES:
            w, s = simplificar(v, t, q); m = normales(w, s); assert len(w) < 65536 and np.abs(w).max() < 1.6
            mallas.append(dict(forma=f, v=len(w), t=len(s))); datos += (w * 20000).round().astype("<i2").tobytes() + (m * 32000).round().astype("<i2").tobytes() + s.astype("<u2").tobytes()
else:  # las mismas formas, otros lugares
    b = zlib.decompress((SALIDA / "riscos.z").read_bytes()); largo, = struct.unpack_from("<I", b); d = json.loads(b[4:4 + largo]); mallas = d["mallas"]; datos = b[4 + largo:4 + largo + sum(m["v"] * 12 + m["t"] * 6 for m in mallas)]

# ---------- dónde
def mapa(): im = Image.new("1", (N, N)); return im, ImageDraw.Draw(im)
px = lambda pts: [((x - X0) / G, (Y1 - y) / G) for x, y in pts]
lejos_de = lambda im: nd.distance_transform_edt(~np.asarray(im)) * G
a = np.load(CRUDO / "arboles.npy", mmap_mode="r"); x, y = np.asarray(a[:, 0]), np.asarray(a[:, 1])
monte = np.zeros((N, N), bool); monte[((Y1 - y) / G).astype(int).clip(0, N - 1), ((x - X0) / G).astype(int).clip(0, N - 1)] = True
claro = nd.distance_transform_edt(~monte) * G

mundo = json.loads((SALIDA / "mundo.json").read_text(encoding="utf-8")); pares = lambda p: list(zip(p[::2], p[1::2]))
sendas, ds = mapa(); agua, da = mapa(); casas, dc = mapa(); campo, dp = mapa()
for v in mundo["vias"]: ds.line(px(pares(v[3])), fill=1)
ed = json.loads((SALIDA / "ediciones.json").read_text(encoding="utf-8"))
def puntos(o):
    if isinstance(o, dict):
        for k, v in o.items():
            if k == "en" and isinstance(v, list) and len(v) == 2 and all(isinstance(q, (int, float)) for q in v): yield v
            yield from puntos(v)
    elif isinstance(o, list):
        if len(o) == 2 and all(isinstance(q, (int, float)) for q in o): yield o
        else:
            for v in o: yield from puntos(v)
for p in puntos({k: v for k, v in ed.items() if k in ("casas", "caminos", "cosas", "cercos", "cauces", "inicio")}): dc.point(px([p]), fill=1)
for l in mundo["lagos"]:
    for f, *_ in l["area"]: da.polygon(px(pares(f)), fill=1)
for r in mundo["rios"]: da.polygon(px(pares(r[0])), fill=1)
for e in leer():
    t = e.get("tags", {})
    if e["type"] == "node": continue
    if "building" in t: g = poligono(e); [dc.polygon(px(q.exterior.coords), fill=1) for q in partes(g)]
    elif t.get("waterway") in ("river", "stream") and e["type"] == "way": da.line(px(linea(e["geometry"])), fill=1)
    elif "piste:type" in t or "aerialway" in t:
        if e["type"] == "way": (dp.line(px(linea(e["geometry"])), fill=1, width=4) if t.get("area") != "yes" else dp.polygon(px(linea(e["geometry"])), fill=1))
    elif t.get("landuse") in ("farmland", "meadow", "residential", "cemetery", "industrial", "military", "orchard", "grass") or t.get("leisure") in ("golf_course", "pitch", "park") or t.get("natural") in ("wetland", "beach"):
        for q in partes(poligono(e)): dp.polygon(px(q.exterior.coords), fill=1)
libre = np.minimum.reduce([lejos_de(sendas) - 18, lejos_de(agua) - 14, lejos_de(casas) - 70, lejos_de(campo) - 10])

h = np.load(CRUDO / "elevacion.npy").astype("float32"); alto = nd.zoom(h, N / h.shape[0], order=1)[:N, :N]; gy, gx = np.gradient(nd.gaussian_filter(alto, 3), G); cuesta = np.hypot(gx, gy)
montania = (cuesta > .2) | ((alto > 1150) & (cuesta > .1)); montania = nd.binary_opening(montania, iterations=2)
cabe = np.minimum(claro * 1.05, libre) * montania; borde = 9; cabe[:borde] = cabe[-borde:] = 0; cabe[:, :borde] = cabe[:, -borde:] = 0
print(f"claros de montaña: {montania[claro > 15].sum() * G * G / 1e6:.0f} km2; con lugar para un risco: {(cabe >= CHICO).sum() * G * G / 1e6:.0f} km2")

# De los grandes a los chicos, sin pisarse. Cada punto tiene su tamaño pedido: casi todos chicos, algunos enormes
fj, ci = np.nonzero(cabe >= CHICO); quiere = CHICO + (GRANDE - CHICO) * azar.random(len(fj)) ** 2.2; r = np.minimum(quiere, cabe[fj, ci]); orden = np.argsort(-r - azar.random(len(r)) * 6); puestos = []; malla = {}
hueco = nd.zoom(azar.random((N // 40, N // 40)), 40, order=1)          # manchones: en unos lados se juntan, en otros se separan
for k in orden:
    X, Y, R = X0 + (ci[k] + azar.random()) * G, Y1 - (fj[k] + azar.random()) * G, r[k]; i, j = int(X // 200), int(Y // 200); aire = .6 + .9 * hueco[fj[k], ci[k]]
    if any((X - a) ** 2 + (Y - b) ** 2 < ((R + c) * aire) ** 2 for u in range(i - 2, i + 3) for w in range(j - 2, j + 3) for a, b, c in malla.get((u, w), ())): continue
    malla.setdefault((i, j), []).append((X, Y, R)); puestos.append((X, Y, R, azar.integers(FORMAS), azar.random() * 628, azar.uniform(42, 112)))
p = np.array(puestos).round().astype("<i2"); cab = json.dumps(dict(mallas=mallas, n=len(p)), separators=(",", ":")).encode(); cab += b" " * (-len(cab) % 4)
z = zlib.compress(struct.pack("<I", len(cab)) + cab + datos + p.tobytes(), 9); (SALIDA / "riscos.z").write_bytes(z)
print(f"{len(p)} riscos, radio medio {p[:, 2].mean():.0f} m, {(p[:, 2] > 55).sum()} de más de una manzana, tapan {(np.pi * p[:, 2].astype(float) ** 2).sum() * .7 / 1e6:.1f} km2 | {len(z) / 1e3:.0f} kB")
