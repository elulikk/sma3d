"""Qué hay hoy en un lote, en las coordenadas del lugar que se va a modelar (x a la derecha del que lo mira de frente, z hacia la calle).

    python herramientas/lote.py E N frente [radio]      E, N: el origen (la punta de la esquina); frente: hacia qué rumbo mira, en grados
    python herramientas/lote.py cruce "Eduardo Elordi" "General Villegas"      dónde se cortan dos calles
"""
import json, math, sys, zlib
import numpy as np
from zona import *

leer = lambda p: json.loads((SALIDA / p).read_text(encoding="utf-8"))
mundo = leer("mundo.json")
if sys.argv[1] == "cruce":
    from shapely.geometry import LineString
    a, b = ([LineString(np.array(v[3]).reshape(-1, 2)) for v in mundo["vias"] if v[2] == n and len(v[3]) > 2] for n in sys.argv[2:4])
    d, p, q = min(((x.distance(y), x, y) for x in a for y in b), key=lambda t: t[0]); from shapely.ops import nearest_points
    c = nearest_points(p, q)[0]; print(f"E {c.x:.1f} N {c.y:.1f} (a {d:.1f} m una de otra)")
    for l in (p, q): u, v = l.coords[0], l.coords[-1]; print("rumbo de la calle:", round(math.degrees(math.atan2(v[0] - u[0], v[1] - u[1])) % 180, 1))
    sys.exit()
E, N, frente = map(float, sys.argv[1:4]); R = float(sys.argv[4]) if len(sys.argv) > 4 else 45; g = math.radians(180 - frente); C, S = math.cos(g), math.sin(g)
def aca(e, n): a, b = e - E, n - N; return round(float(a * C + b * S), 1) + 0., round(float(a * S - b * C), 1) + 0.
cerca = lambda e, n: math.hypot(e - E, n - N) < R
h = np.fromfile(SALIDA / "terreno.bin", "<u2").reshape(mundo["n"], -1) / 20
def altura(e, n):
    u, v = (e - mundo["x0"]) / mundo["paso"], (mundo["y1"] - n) / mundo["paso"]; i, j = int(u), int(v); a, b = u - i, v - j; q = h[j:j + 2, i:i + 2]
    return q[0, 0] + a * (q[0, 1] - q[0, 0]) + b * (q[1, 0] - q[0, 0]) if a + b <= 1 else q[1, 1] + (1 - a) * (q[1, 0] - q[1, 1]) + (1 - b) * (q[0, 1] - q[1, 1])
print("terreno en el origen", round(altura(E, N), 2), "| a 20 m: +x", round(altura(E + 20 * C, N + 20 * S), 2), " -x", round(altura(E - 20 * C, N - 20 * S), 2), " -z", round(altura(E - 20 * S, N + 20 * C), 2))
ind = leer("chunks/indice.json"); fichas = json.loads((RAIZ / "app/public/texturas/edificios.json").read_text(encoding="utf-8"))["edificios"]
for k in ind["chunks"]:
    d = leer(f"chunks/{k}.json"); ox, oy = d["origen"]
    if abs(ox - E) > 700 or abs(oy - N) > 700: continue
    for e in d["edificios"]:
        p = np.array(e["anillos"][0]).reshape(-1, 2) + (ox, oy)
        if any(cerca(*q) for q in p): print("edificio", k, e["id"], e["nombre"] or "-", f"{e['pisos']} pisos", "| con ficha" if e["id"] in fichas else "| INVENTADO: sacarlo de rellenos.json" if e["id"].isdigit() and int(e["id"]) >= 4_100_000_000 else "", [aca(*q) for q in p])
    for capa in ("puestos", "arbolado", "calle"):
        for que, l in (d.get(capa, {}) if capa == "puestos" else d.get(capa, {}).get("puestos", {})).items():
            for q in l:
                if que != "cordon-amarillo" and cerca(q[0] + ox, q[1] + oy): print(que, aca(q[0] + ox, q[1] + oy), *q[4:])
for i, m in enumerate(ind["manzanas"]):
    l = [aca(*q) for q in np.array(m).reshape(-1, 2) if math.hypot(q[0] - E, q[1] - N) < 14]
    if l: print("cordón de la manzana", i, l)
a = leer("arboles/indice.json"); L, ce = a["lado"], a["celda"]; c = L // ce
for k in a["teselas"]:
    i, j = map(int, k.split("_")); x0, y1 = mundo["x0"] + i * L, mundo["y1"] - j * L
    if not (x0 - R < E < x0 + L + R and y1 - L - R < N < y1 + R): continue
    b = np.frombuffer(zlib.decompress((SALIDA / f"arboles/{k}.bin").read_bytes()), "u1"); n = (len(b) - c * c) // 4; q = np.repeat(np.arange(c * c), b[:c * c]); e, s, _, r = b[c * c:].reshape(4, n)
    for x, y, rr in zip(x0 + (q % c) * ce + (e & 31) + .5, y1 - (q // c) * ce - s - .5, (r >> 3) / 4):
        if cerca(x, y): print("árbol", aca(x, y), "copa", rr)
