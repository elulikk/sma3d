"""Rampas de los puentes de calle -> `rampa`, `estribos`, `aletas` y `cordon` de cada puente, y los `lados` hasta la esquina, en datos/arroyos.json. La forma la arma app/src/rampas.ts.

Usa solo lo que ya carga la app (arroyos.json, mundo.json, terreno.bin, casas.bin, chunks/): no hace falta datos/crudo ni rehornear nada.
Se corre después de 12_arroyo.py (que lo borra) y cada vez que cambien calles o edificios. Correrlo dos veces da lo mismo.

La calle llega como viene, sube por una rampa corta, cruza un tablero apenas arqueado y baja por otra rampa. No es un dato medido: alturas y largos
son estimados y salen de REGLA. Donde la rampa no entra antes de la bocacalle, se acorta y baja el tablero. Con EXCEPCIONES se corrige uno solo.
Los "puentes" sin calle que cruce son franjas de vereda que asoman sobre el cauce: quedan como están.
"""
import json, struct, sys, zlib
import numpy as np
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union
from zona import SALIDA

REGLA = dict(
    alto=(.8, 1.1), por_metro=.05, luz=4.5,   # tablero sobre la calle: lo menos y lo más, y cuánto crece por cada metro de cruce que pasa de `luz`
    pendiente=.10, tope=.12,                  # la de la rampa si hay lugar, y lo máximo contando la cuesta de la calle
    acuerdo=2.0,                              # metros de curva que suman el arranque y la llegada de la rampa
    largo=18,                                 # y lo más que se estira una rampa, metros
    minimo=.12, arco=.08, talud=1.8,          # menos que `minimo` no vale la pena; comba del tablero; metros en que cae el costado
)
# Por nombre de calle: cualquier clave de REGLA, y además `alza` (metros, manda sobre el cálculo), `hormigon` (paños también en las rampas), `cordon` y `hierro` (baranda de caño).
EXCEPCIONES = {
    "Amancay": dict(alza=.15, arco=.02, hierro=True),                 # a nivel con la calle, baranda fina de caño rojizo: foto del usuario, 25/12/2026
    "El Bosque": dict(alza=.15, arco=.02, hierro=True),
    "Perito Moreno": dict(alza=.95, hormigon=True, cordon=True),      # paños de hormigón y cordón sin vereda: visto en una captura
}
SOLO_A_PIE = ("footway", "path", "cycleway", "steps", "pedestrian")

mundo = json.loads((SALIDA / "mundo.json").read_text(encoding="utf-8")); PASO, N, X0, Y1 = mundo["paso"], mundo["n"], mundo["x0"], mundo["y1"]
h = np.fromfile(SALIDA / "terreno.bin", "<u2").reshape(N, N) / 20
pares = lambda a, x=0, y=0: [(a[i] + x, a[i + 1] + y) for i in range(0, len(a), 2)]
suave = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))


def altura(x, y):
    """Igual que Relieve.base en la app."""
    u, v = (x - X0) / PASO, (Y1 - y) / PASO; i, j = int(u), int(v); a, b = u - i, v - j
    no, ne, so, se = h[j, i], h[j, i + 1], h[j + 1, i], h[j + 1, i + 1]
    return no + a * (ne - no) + b * (so - no) if a + b <= 1 else se + (1 - a) * (so - se) + (1 - b) * (ne - se)


def casas():
    b = zlib.decompress((SALIDA / "casas.bin").read_bytes()); largo, = struct.unpack_from("<I", b); d = json.loads(b[4:4 + largo]); o = 4 + largo
    for i, j, n, *_ in d["cuadrados"]:
        lados = b[o + 5 * n:o + 6 * n]; o += 13 * n; v = np.frombuffer(b, "<i2", sum(lados) * 2, o).reshape(-1, 2).cumsum(0) / 10 + [d["esquina"][0] + i * d["lado"], d["esquina"][1] + j * d["lado"]]
        o += sum(lados) * 4; k = 0
        for q in lados: yield Polygon(v[k:k + q]).buffer(0); k += q


indice = json.loads((SALIDA / "chunks/indice.json").read_text(encoding="utf-8")); edificios = list(casas())
for k in indice["chunks"]:
    d = json.loads((SALIDA / f"chunks/{k}.json").read_text(encoding="utf-8")); edificios += [Polygon(pares(e["anillos"][0], *d["origen"])).buffer(0) for e in d["edificios"]]
edificios += [Polygon(pares(e["anillos"][0], *indice["hitos"]["origen"])).buffer(0) for e in indice["hitos"]["edificios"]]; arbol = STRtree(edificios)
calles = [(v, np.array(pares(v[3]))) for v in mundo["vias"] if v[0] < 2 and v[1] >= 3.9 and v[4] not in SOLO_A_PIE and len(v[3]) >= 4]


def grados(a, b):
    return np.degrees(np.arccos(np.clip(a @ b / (np.hypot(*a) * np.hypot(*b) + 1e-9), -1, 1)))


def seguir(p, largo, usadas):
    """Alarga un eje por su punta, por la calle que sigue más derecho, hasta `largo` metros o hasta que haya que doblar."""
    p = [np.array(q) for q in p]
    while LineString(p).length < largo:
        rumbo, mejor = p[-1] - p[-2], None
        for k, (_, q) in enumerate(calles):
            for i in np.nonzero(np.hypot(*(q - p[-1]).T) < .6)[0]:
                for sale in (q[i + 1:], q[:i][::-1]):
                    if len(sale) and (k, tuple(sale[0])) not in usadas:
                        g = grados(rumbo, sale[0] - p[-1])
                        if g < 40 and (mejor is None or g < mejor[0]): mejor = (g, k, sale)
        if not mejor: break
        usadas |= {(mejor[1], tuple(a)) for a in mejor[2]}; p += [np.array(a) for a in mejor[2] if np.hypot(*(a - p[-1])) > .05]
    return p


def rampa(p):
    """Eje con la alzada de cada punto, medio ancho a cada lado y lo que ocupa el talud. None si no cruza ninguna calle."""
    t = pares(p["piso"]); tablero = unary_union([Polygon(t[i:i + 3]).buffer(.01) for i in range(0, len(t), 3)]); mejor = None
    for k, (v, q) in enumerate(calles):
        cruza = LineString(q).intersection(tablero).length
        if cruza > 2 and (mejor is None or cruza > mejor[0]): mejor = (cruza, k)
    if not mejor: return None
    luz, k = mejor; v, q = calles[k]; r = {**REGLA, **EXCEPCIONES.get(v[2], {})}
    centro = LineString(q).project(LineString(q).intersection(tablero).centroid); l = LineString(q)
    corte = [np.array(l.interpolate(s).coords[0]) for s in (centro - .5, centro + .5)]
    usadas = {(k, tuple(a)) for a in q}
    mitad = lambda sg: [corte[(1 - sg) // 2], corte[(1 + sg) // 2]] + [a for a in (q if sg > 0 else q[::-1]) if (l.project(Point(a)) - centro) * sg > .6]
    ade, atr = seguir(mitad(1), 45, usadas), seguir(mitad(-1), 45, usadas)
    eje = LineString(atr[:1:-1] + [corte[0], corte[1]] + ade[2:]); s0 = eje.project(Point(corte[0])) + .5
    # Tablero en metros a lo largo del eje y a cada lado
    u = np.array(eje.interpolate(s0 + .5).coords[0]) - np.array(eje.interpolate(s0 - .5).coords[0]); u /= np.hypot(*u); c = np.array(eje.interpolate(s0).coords[0])
    d = np.array(tablero.exterior.coords) - c; ancho = d @ [-u[1], u[0]]
    izq, der = (min(x + .35, v[1] / 2 + 3.5) for x in (ancho.max(), -ancho.min()))      # la calzada y sus veredas; más afuera, el tablero baja con el talud
    # Lo parejo es lo que cruza por los carriles: en los costados el cauce se abre, y ahí el borde del tablero ya acompaña la rampa
    carril = (np.array(tablero.intersection(LineString([c - u * 40, c + u * 40]).buffer(2.5)).convex_hull.exterior.coords) - c) @ u; a, b = s0 + carril.min() - .2, s0 + carril.max() + .2
    # Hasta dónde puede llegar cada rampa: la primera calle que cruza
    propia = v[1] / 2 - .5; otras = [LineString(q).buffer(w[1] / 2, cap_style="flat") for w, q in calles]; rumbos = [q for _, q in calles]
    def libre(desde, sg):
        s = desde
        while 0 < s < eje.length and abs(s - desde) < r["largo"]:
            m, n = (np.array(eje.interpolate(s + e).coords[0]) for e in (-.5, .5)); w = (n - m) / (np.hypot(*(n - m)) + 1e-9); g = (m + n) / 2; cruz = LineString([g + [-w[1] * propia, w[0] * propia], g - [-w[1] * propia, w[0] * propia]])
            for o, q in zip(otras, rumbos):
                if o.intersects(cruz):
                    i = min(range(len(q) - 1), key=lambda i: LineString(q[i:i + 2]).distance(cruz)); x = grados(q[i + 1] - q[i], w)
                    if min(x, 180 - x) > 35: return abs(s - desde)
            s += sg * .25
        return abs(s - desde)
    hay = [libre(a, -1), libre(b, 1)]
    en = lambda s: altura(*eje.interpolate(s).coords[0]); ac = r["acuerdo"]
    # Cuánto se puede subir de cada lado: la cuesta que ya trae la calle descuenta
    cuesta = [(en(a) - en(max(0, a - 10))) / 10, (en(b) - en(min(eje.length, b + 10))) / 10]
    tope = [np.clip(r["tope"] - max(0, g), .02, r["tope"]) for g in cuesta]
    curva = [min(ac, x / 3) for x in hay]
    alza = min(r.get("alza", np.clip(r["alto"][0] + r["por_metro"] * (luz - r["luz"]), *r["alto"])), *(t * (x - o) for t, x, o in zip(tope, hay, curva)))
    if alza < r["minimo"]: print("  sin lugar para rampa:", v[2], round(alza, 2)); return None
    largos = [min(x, alza / min(t, r["pendiente"]) + o) for t, x, o in zip(tope, hay, curva)]
    def subida(x, L, o):
        """De 0 a 1 en L metros: pendiente pareja, con una curva de `o` metros repartida entre el arranque y la llegada."""
        e = o; x = np.clip(x, 0, L); p = 1 / (L - e)
        return np.where(x < e, p * x * x / (2 * e), np.where(x > L - e, 1 - p * (L - x) ** 2 / (2 * e), p * (x - e / 2)))
    S = np.unique(np.r_[a - largos[0], np.arange(a - largos[0], b + largos[1], .75), a, b, b + largos[1]])
    z = np.where(S < a, alza * subida(S - a + largos[0], largos[0], curva[0]), np.where(S > b, alza * subida(b + largos[1] - S, largos[1], curva[1]), alza + r["arco"] * (1 - np.cos(2 * np.pi * (S - a) / (b - a))) / 2))
    puntos = np.array([eje.interpolate(s).coords[0] for s in S])
    # El costado cae en talud; contra una casa, más parado, para no taparla
    traza = LineString(puntos); taludes = []
    for w, sg in ((izq, 1), (der, -1)):
        cerca = [traza.distance(edificios[i]) for i in arbol.query(traza, "dwithin", w + r["talud"] + 1) if LineString([traza.interpolate(traza.project(edificios[i].centroid)), edificios[i].centroid]).length and
                 (lambda s: (np.array(traza.interpolate(min(traza.length, s + .5)).coords[0]) - np.array(traza.interpolate(max(0, s - .5)).coords[0])))(traza.project(edificios[i].centroid)) @ (lambda e: [e[1], -e[0]])(np.array(edificios[i].centroid.coords[0]) - np.array(traza.interpolate(traza.project(edificios[i].centroid)).coords[0])) * sg > 0]
        taludes.append(float(np.clip(min(cerca, default=99) - w - .7, .3, r["talud"])))
    total = np.abs(np.diff([en(s) + x for s, x in zip(S, z)]) / np.diff(S)).max()
    print(f"  {v[2] or v[4]:<28} cruce {luz:.1f} m | lugar {hay[0]:.1f} y {hay[1]:.1f} | cuesta {cuesta[0]:+.2f} {cuesta[1]:+.2f} | tablero +{alza:.2f} | rampas {largos[0]:.1f} y {largos[1]:.1f} m"
          f" | pendiente {np.abs(np.gradient(z, S)).max():.1%}, con la de la calle {total:.1%} | ancho {izq:.1f} y {der:.1f} | talud {taludes[0]:.1f} y {taludes[1]:.1f}")
    salida = dict(eje=[round(float(x), 2) for e in zip(*puntos.T, z) for x in e], ancho=[round(float(izq), 2), round(float(der), 2)], talud=[round(x, 2) for x in taludes])
    if r.get("hormigon"): salida["hormigon"] = v[1]
    return salida, tablero, traza, v[1] / 2, r


def alzada(q, x, y):
    """Igual que Rampas en app/src/rampas.ts, sin la grilla."""
    e = np.array(q["eje"]).reshape(-1, 3); a, d = e[:-1, :2], np.diff(e[:, :2], axis=0); f = np.clip(((np.array([x, y]) - a) * d).sum(1) / (d * d).sum(1), 0, 1)
    o = np.array([x, y]) - a - d * f[:, None]; i = np.hypot(*o.T).argmin(); lado = 0 if d[i, 0] * o[i, 1] - d[i, 1] * o[i, 0] > 0 else 1
    return (e[i, 2] + (e[i + 1, 2] - e[i, 2]) * f[i]) * (1 - suave(0, q["talud"][lado], np.hypot(*o[i]) - q["ancho"][lado]))


def hasta_la_esquina(p, orillas):
    """12_arroyo.py corta los costados 25 cm antes de la orilla, y la viga dejaba una ranura contra el murete. Los estira hasta la esquina del tablero. Repetirlo no cambia nada."""
    t = pares(p["piso"]); borde = unary_union([Polygon(t[i:i + 3]).buffer(.005) for i in range(0, len(t), 3)]).exterior; agua = orillas.buffer(.06)
    for l in p["lados"]:
        q = [np.array(a) for a in pares(l)]
        for punta, antes in ((0, 1), (-1, -2)):
            u = (q[punta] - q[antes]) / np.hypot(*(q[punta] - q[antes])); mejor = None
            for c in t:
                v = np.array(c) - q[punta]; s = v @ u
                if .02 < s < .9 and abs(v @ [-u[1], u[0]]) < .2 and borde.distance(Point(c)) < .02 and agua.contains(Point(c)) and (mejor is None or s < mejor[0]): mejor = (s, np.array(c))
            if mejor: q[punta] = mejor[1]
        l[:] = [round(float(x), 2) for a in q for x in a]


def main():
    f = SALIDA / "arroyos.json"; datos = json.loads(f.read_text(encoding="utf-8")); orillas = unary_union([LineString(pares(a) + pares(a)[:1]) for g in datos["huecos"] for a in g]); con = 0
    linea = lambda g, corto=.6: [[round(c, 2) for q in l.coords for c in q] for l in getattr(g, "geoms", [g]) if l.geom_type == "LineString" and l.length > corto]
    for i, p in enumerate(datos["puentes"]):
        for k in ("rampa", "estribos", "aletas", "cordon", "hierro"): p.pop(k, None)
        print("puente", i, end=""); q = rampa(p)
        if not q: print("  franja de vereda sobre el cauce"); continue
        q, tablero, traza, medio, r = q; con += 1; p["rampa"] = q; hasta_la_esquina(p, orillas)
        if r.get("hierro"): p["hierro"] = True
        # Hormigón que sostiene la tierra: bajo las puntas del tablero, y donde la rampa pasa pegada al cauce
        p["estribos"] = linea(tablero.exterior.simplify(.05).difference(unary_union([LineString(pares(l)) for l in p["lados"]]).buffer(.03)))
        zona = orillas.intersection(traza.buffer(max(q["ancho"]) + 2)).difference(tablero.buffer(.01)); aletas = []
        for l in getattr(zona, "geoms", [zona]):
            if l.geom_type != "LineString" or l.length < .3: continue
            puntos = [l.interpolate(s).coords[0] for s in np.linspace(0, l.length, int(l.length / .5) + 2)]; tramo = []
            for x in puntos + [None]:
                if x and alzada(q, *x) > .1: tramo.append(x)
                else:
                    if len(tramo) > 1: aletas.append(LineString(tramo))
                    tramo = []
        p["aletas"] = [l for a in aletas for l in linea(a, .4)]
        for x in [e for l in p["lados"] for e in (l[:2], l[-2:])]:          # el murete nace en la punta de la viga, sin luz entre los dos
            d, k, i = min(((np.hypot(l[i] - x[0], l[i + 1] - x[1]), k, i) for k, l in enumerate(p["aletas"]) for i in (0, len(l) - 2)), default=(9, 0, 0))
            if .03 < d < .6: p["aletas"][k] = [*p["aletas"][k], *x] if i else [*x, *p["aletas"][k]]
        if r.get("cordon"):          # a los dos lados de la calzada, y en cada punta dobla hacia afuera
            p["cordon"] = []
            for sg in (1, -1):
                e = np.array(traza.simplify(.02).coords); w = np.gradient(e, axis=0); w /= np.hypot(*w.T)[:, None]; c = e + np.column_stack([-w[:, 1], w[:, 0]]) * sg * medio
                def doblez(p0, p1, sg):
                    u = (p1 - p0) / np.hypot(*(p1 - p0)); n = np.array([-u[1], u[0]]) * sg; R = 2.5
                    return [p1 + u * R * np.sin(g) + n * R * (1 - np.cos(g)) for g in np.linspace(.2, np.pi / 2, 7)]
                p["cordon"].append([round(float(x), 2) for a in [*doblez(c[1], c[0], -sg)[::-1], *c, *doblez(c[-2], c[-1], sg)] for x in a])
    # Ningún edificio puede quedar levantado
    for p in datos["puentes"]:
        if "rampa" in p:
            t = LineString(np.array(p["rampa"]["eje"]).reshape(-1, 3)[:, :2])
            peor = max((alzada(p["rampa"], *c) for i in arbol.query(t, "dwithin", 14) for c in edificios[i].segmentize(.5).exterior.coords), default=0)
            if peor > .02: print("OJO: un edificio queda", round(peor, 2), "m levantado cerca de", p["rampa"]["eje"][:2])
    f.write_text(json.dumps(datos, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(con, "con rampa de", len(datos["puentes"]), "|", round(f.stat().st_size / 1e3), "kB")


if __name__ == "__main__":
    main()
