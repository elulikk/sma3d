"""Paredones de roca en las laderas paradas y piedras grandes al pie y sueltas. Se suman a app/public/datos/riscos.z (los dibuja app/src/riscos.ts).

Se corre después de 19_riscos.py (y de nuevo cada vez que se corre ese o cambian los árboles): 20_paredones.py carpeta [carpeta datos/crudo, si no es la de siempre]
La carpeta trae, en glTF, de https://polyhaven.com (CC0): namaqualand_cliff_02, rock_face_02 y boulder_01.
- Casi toda la piedra va a ras: la pinta el terreno. Sobresalen solo algunas moles, paredones y piedras.
- Formas 0 a 5: las moles de 19_riscos.py; quedan una de cada cinco, más bajas (una sola vez: la cabecera lo anota). 6 a 8: paredones (miran a +z). 9 y 10: piedras.
- datos/pedregal.z (app/src/pedregal.ts): en la montaña, todo lo que no tiene árboles es piedra; las paredes grandes (el Abanico) además quedan sin árboles.
- Un paredón va donde la ladera es muy parada, cruzado a la pendiente y mirando para abajo. La parte de atrás baja hasta el suelo: desde arriba no se ve hueco.
"""
import json, struct, subprocess, sys, zlib
import numpy as np
from pathlib import Path
from PIL import Image, ImageDraw
from scipy import ndimage as nd
import lector_osm
if len(sys.argv) > 2: lector_osm.CRUDO = Path(sys.argv[2])
from lector_osm import *

G, N = 10, (X1 - X0) // 10
BASE = 6                                   # cuántas formas son de 19_riscos.py
CHICO = 20                                 # la usa la cuenta que informa 19_riscos.py
PARADA = .55                               # pendiente desde la que asoma la roca (0.55 = 29 grados)
ABANICO = (-5142, -2300, 1100)             # el cerro Abanico (este, norte, radio): su cara al lago es una sola piedra
azar = np.random.default_rng(20)

# Las funciones de malla y los mapas de por dónde no, tal cual están en 19_riscos.py
otro = (RAIZ / "herramientas/19_riscos.py").read_text(encoding="utf-8")
exec(otro[otro.index("# ---------- la forma"):otro.index("def armar(base)")])

def modelo(carpeta, nombre, cuantos):
    g = json.loads((carpeta / f"{nombre}.gltf").read_text()); b = (carpeta / f"{nombre}.bin").read_bytes(); p = g["meshes"][0]["primitives"][0]
    def leer_(i, t, k):
        a = g["accessors"][i]; v = g["bufferViews"][a["bufferView"]]; return np.frombuffer(b, t, a["count"] * k, v.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, k)
    i = p["indices"]; v = leer_(p["attributes"]["POSITION"], "<f4", 3).astype(float); i = leer_(i, "<u4" if g["accessors"][i]["componentType"] == 5125 else "<u2", 1).ravel().astype(int)
    v = v - [(v[:, 0].max() + v[:, 0].min()) / 2, 0, (v[:, 2].max() + v[:, 2].min()) / 2]
    v /= (v[:, 0].max() - v[:, 0].min()) / 2; v, t, _ = soldar(v, i); return simplificar(v, t, cuantos)     # medio ancho 1, el piso en y = 0

def unir(piezas):
    """piezas: (malla, escala xyz, giro, lugar xyz)."""
    vs, ts, o = [], [], 0
    for (v0, t0), e, giro, donde in piezas:
        v = v0 * e; c, q = np.cos(giro), np.sin(giro); v = np.c_[v[:, 0] * c + v[:, 2] * q, v[:, 1], -v[:, 0] * q + v[:, 2] * c]
        vs.append(v + donde); ts.append(t0 + o); o += len(v)
    return np.vstack(vs), np.vstack(ts)

def ajustar(v, t):
    v = v.copy(); v[:, [0, 2]] -= (v[:, [0, 2]].max(0) + v[:, [0, 2]].min(0)) / 2; v[:, [0, 2]] /= np.hypot(v[:, 0], v[:, 2]).max(); return v, t

def paredon(cara, losa):
    piezas = [(cara, np.array([1, azar.uniform(1., 1.35), 1.]), azar.uniform(-.08, .08), [0, -.05, 0])]
    for lado in (-1, 1):                                    # a los costados, más bajas y corridas
        s = azar.uniform(.32, .5); piezas.append((losa, s * np.array([1, azar.uniform(.6, 1.), .9]), lado * azar.uniform(.1, .5), [lado * azar.uniform(.6, .9), -.08, azar.uniform(-.05, .15)]))
    s = azar.uniform(.2, .3); piezas.append((losa, s, azar.uniform(-.6, .6), [azar.uniform(-.4, .4), -.06, azar.uniform(.18, .3)]))
    v, t = unir(piezas); v[:, 2] *= .38                    # angosto de fondo: en una ladera parada, lo hondo se estira cuesta abajo
    atras = np.clip((v[:, 2] - v[:, 2].min()) / ((v[:, 2].max() - v[:, 2].min()) * .5), 0, 1)        # por detrás y en las puntas se hunde en la ladera
    punta = np.clip((np.abs(v[:, 0]).max() - np.abs(v[:, 0])) / .25, 0, 1)
    v[:, 1] = (v[:, 1] + .1) * np.minimum(atras, .25 + .75 * punta) - .1
    return ajustar(v, t)

def monton(piedra_):
    piezas = []
    for k in range(int(azar.integers(2, 5))):
        a = azar.random() * 6.28; lejos = 0 if k == 0 else azar.uniform(.6, 1.1); s = 1. if k == 0 else azar.uniform(.3, .65)
        piezas.append((piedra_, s * np.array([azar.uniform(.8, 1.1), azar.uniform(.6, 1.), azar.uniform(.7, 1.)]), azar.random() * 6.28, [np.cos(a) * lejos, -.2 * s, np.sin(a) * lejos]))
    return ajustar(*unir(piezas))

src = Path(sys.argv[1]); cara = modelo(src, "namaqualand_cliff_02", 3200); losa = modelo(src, "rock_face_02", 900); piedra_ = modelo(src, "boulder_01", 500)

# ---------- el archivo que dejó 19_riscos.py
b = zlib.decompress((SALIDA / "riscos.z").read_bytes()); largo, = struct.unpack_from("<I", b); cab = json.loads(b[4:4 + largo]); o = 4 + largo
mallas, datos = [], b""
for m in cab["mallas"]:
    n = m["v"] * 12 + m["t"] * 6
    if m["forma"] < BASE: mallas.append(m); datos += b[o:o + n]
    o += n
viejos = np.frombuffer(b[o:], "<i2", cab["n"] * 6).reshape(-1, 6); viejos = viejos[viejos[:, 3] < BASE]
if not cab.get("ralas"):
    viejos = viejos[np.random.default_rng(22).random(len(viejos)) < .2].copy(); viejos[:, 5] = (viejos[:, 5] * .65).round()

for f, (v, t), niveles in ([(BASE + k, paredon(cara, losa), (4200, 900, 120)) for k in range(3)] + [(BASE + 3 + k, monton(piedra_), (700, 180, 36)) for k in range(2)]):
    for q in niveles:
        w, s = simplificar(v, t, q); m = normales(w, s); assert len(w) < 65536 and np.abs(w).max() < 1.6
        mallas.append(dict(forma=f, v=len(w), t=len(s))); datos += (w * 20000).round().astype("<i2").tobytes() + (m * 32000).round().astype("<i2").tobytes() + s.astype("<u2").tobytes()

# ---------- dónde
exec(otro[otro.index("# ---------- dónde"):otro.index("# De los grandes")])
baja_x, baja_z = -gx, -gy                  # hacia dónde baja la ladera, en el mundo (la fila de la grilla crece hacia el sur, que es +z)
libres = libre.copy(); libres[:9] = libres[-9:] = 0; libres[:, :9] = libres[:, -9:] = 0

malla = {}
def entra(X, Y, R, aire):
    if np.hypot(X, Y) < 620: return False              # el pueblo queda limpio
    i, j = int(X // 200), int(Y // 200)
    if any((X - a) ** 2 + (Y - c) ** 2 < ((R + d) * aire) ** 2 for u in range(i - 2, i + 3) for w in range(j - 2, j + 3) for a, c, d in malla.get((u, w), ())): return False
    malla.setdefault((i, j), []).append((X, Y, R)); return True

# ---------- la piedra del suelo: por celda, 0 nada, 170 piedra, 255 pared (además sin árboles)
ejeX, ejeY = X0 + (np.arange(N) + .5) * G, Y1 - (np.arange(N) + .5) * G
centro = np.hypot(ejeX[None, :], ejeY[:, None])
abierto = nd.binary_opening(claro > 0, iterations=1)          # los huecos sueltos entre copas no cuentan: de lejos el monte saldría salpicado
fuera = (lejos_de(sendas) > 4) & (lejos_de(agua) > 6) & (lejos_de(casas) > 30) & (~np.asarray(campo)) & (centro >= 620)
del_abanico = np.hypot(ejeX[None, :] - ABANICO[0], ejeY[:, None] - ABANICO[1]) < ABANICO[2]
muro = ((del_abanico & (cuesta > .75)) | (cuesta > 1.05)) & (lejos_de(agua) > 8) & (lejos_de(casas) > 40) & (lejos_de(sendas) > 8) & (centro >= 620)
repisa = nd.zoom(azar.random((N // 6, N // 6)), 6, order=1) > .73     # manchones de árboles que quedan agarrados a la pared
piedra = np.where((montania & abierto & fuera) | muro, 170, 0).astype(np.uint8); piedra[muro & ~repisa] = 255
(SALIDA / "pedregal.z").write_bytes(zlib.compress(piedra.tobytes(), 9))
print(f"piedra {(piedra > 0).sum() * G * G / 1e6:.0f} km2, de eso pared {(piedra == 255).sum() * G * G / 1e6:.1f} km2 | {(SALIDA / 'pedregal.z').stat().st_size / 1e3:.0f} kB")

paredones, piedras = [], []
def piedra_en(X, Y, R):
    c, f = int((X - X0) // G), int((Y1 - Y) // G)
    if 0 <= c < N and 0 <= f < N and libres[f, c] > R + 2 and np.hypot(X, Y) >= 620: piedras.append((X, Y, R, BASE + 3 + azar.integers(2), azar.random() * 628, azar.uniform(55, 120)))

hueco = nd.zoom(azar.random((N // 30, N // 30)), 30, order=1)
# las paredes grandes primero: paredones encimados y bajos, que dan las costillas de la piedra
fj, ci = np.nonzero(piedra == 255)
for k in azar.permutation(len(fj)):
    f, c = fj[k], ci[k]; R = 24 + 40 * azar.random() ** 1.5; X, Y = X0 + (c + .5) * G, Y1 - (f + .5) * G
    if libre[f, c] < R * .5 or not entra(X, Y, R, 1.5): continue
    giro = np.arctan2(baja_x[f, c], baja_z[f, c]) + np.pi / 2 + azar.uniform(.15, .45); paredones.append((X, Y, R, BASE + azar.integers(3), giro * 100, azar.uniform(14, 28)))   # acostados cuesta abajo, algo torcidos: las canaletas de la piedra
en_pared = len(paredones)
fj, ci = np.nonzero((cuesta > PARADA) & (libres > 25) & (claro > 12)); orden = np.argsort(-cuesta[fj, ci] - azar.random(len(fj)) * .35)   # entre árboles no se verían
for k in orden:
    f, c = fj[k], ci[k]; R = min(18 + 46 * azar.random() ** 2, libres[f, c] - 5); X, Y = X0 + (c + .5) * G, Y1 - (f + .5) * G
    if not entra(X, Y, R, 2.2 + 2.2 * hueco[f, c]): continue
    giro = np.arctan2(baja_x[f, c], baja_z[f, c]); paredones.append((X, Y, R, BASE + azar.integers(3), giro * 100, azar.uniform(32, 75) * min(1, .55 + (cuesta[f, c] - PARADA))))
    n = np.hypot(baja_x[f, c], baja_z[f, c]); dx, dn = baja_x[f, c] / n, -baja_z[f, c] / n        # derrumbe: piedras al pie
    for _ in range(int(azar.integers(1, 5))):
        d, l = R * azar.uniform(.55, 1.8), R * azar.uniform(-.8, .8); piedra_en(X + dx * d - dn * l, Y + dn * d + dx * l, 2 + 6 * azar.random() ** 2)
de_pie = len(piedras)
# sueltas, en manchones, por las laderas
fj, ci = np.nonzero((cuesta > .3) & (libres > 14) & (hueco > .52) & (piedra > 0))
for k in azar.choice(len(fj), min(len(fj), 6000), replace=False):
    f, c = fj[k], ci[k]; piedra_en(X0 + (c + azar.random()) * G, Y1 - (f + azar.random()) * G, 1.8 + 5 * azar.random() ** 3)

nuevos = np.array(paredones + piedras).round().astype("<i2"); p = np.vstack([viejos, nuevos])
cab = json.dumps(dict(mallas=mallas, n=len(p), ralas=True), separators=(",", ":")).encode(); cab += b" " * (-len(cab) % 4)
z = zlib.compress(struct.pack("<I", len(cab)) + cab + datos + p.tobytes(), 9); (SALIDA / "riscos.z").write_bytes(z)
print(f"{len(viejos)} moles + {len(paredones)} paredones ({en_pared} en las paredes grandes) + {len(piedras)} piedras ({de_pie} al pie) | {len(z) / 1e3:.0f} kB")
