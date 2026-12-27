"""Caminos que cortan la ladera: app/public/datos/caminos.json, con el perfil de cada camino de montaña. La forma del corte la arma app/src/caminos.ts.

Usa solo lo que ya carga la app (mundo.json, terreno.bin, casas.bin, chunks/, arroyos.json): no hace falta datos/crudo.
Correrlo cada vez que cambie algo de eso. En lo llano, contra las casas, en las manzanas, los puentes y los cauces no corta nada.

{"tramos": [[medio ancho en dm, [este, norte, altura, alcance del talud, cuesta de costado, ...]], ...]}: los dos primeros en dm, la altura en cm, el alcance en dm y la cuesta en
centésimos; los tres primeros, como diferencia con el punto anterior."""
import json, struct, zlib, numpy as np
from scipy import ndimage as nd
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon
from zona import SALIDA

mundo = json.loads((SALIDA / "mundo.json").read_text(encoding="utf-8")); PASO, N, X0, Y1 = mundo["paso"], mundo["n"], mundo["x0"], mundo["y1"]
h = np.fromfile(SALIDA / "terreno.bin", "<u2").reshape(N, N) / 20
CLASES = ("primary", "primary_link", "secondary", "secondary_link", "tertiary", "tertiary_link", "unclassified", "track", "residential", "living_street", "service")  # en este orden mandan en los cruces
ALCANCE, CADA, PUNTOS = 14.0, 2.0, 12.0  # metros: hasta dónde llega el talud, cada cuánto se mide y cada cuánto se guarda

def altura(x, y):
    """Igual que Relieve.altura: los triángulos que se dibujan."""
    u, v = np.clip((x - X0) / PASO, 0, N - 1.001), np.clip((Y1 - y) / PASO, 0, N - 1.001); i, j = u.astype(int), v.astype(int); a, b = u - i, v - j
    no, ne, so, se = h[j, i], h[j, i + 1], h[j + 1, i], h[j + 1, i + 1]
    return np.where(a + b <= 1, no + a * (ne - no) + b * (so - no), se + (1 - a) * (so - se) + (1 - b) * (ne - se))

def casas():
    b = zlib.decompress((SALIDA / "casas.bin").read_bytes()); largo, = struct.unpack_from("<I", b); d = json.loads(b[4:4 + largo]); o = 4 + largo
    for i, j, n, *_ in d["cuadrados"]:
        lados = b[o + 5 * n:o + 6 * n]; o += 13 * n; v = np.frombuffer(b, "<i2", sum(lados) * 2, o).reshape(-1, 2).cumsum(0) / 10 + [d["esquina"][0] + i * d["lado"], d["esquina"][1] + j * d["lado"]]
        o += sum(lados) * 4; k = 0
        for q in lados: yield Polygon(v[k:k + q]); k += q
    assert o == len(b)

pares = lambda a, x=0, y=0: [(a[i] + x, a[i + 1] + y) for i in range(0, len(a), 2)]
indice = json.loads((SALIDA / "chunks/indice.json").read_text(encoding="utf-8"))
quieto = list(casas()) + [Polygon(pares(a)) for a in indice["manzanas"]] + [Polygon(pares(p[0])) for p in indice["asfalto"]]
for k in indice["chunks"]:
    d = json.loads((SALIDA / f"chunks/{k}.json").read_text(encoding="utf-8")); quieto += [Polygon(pares(e["anillos"][0], *d["origen"])) for e in d["edificios"]]
quieto += [Polygon(pares(e["anillos"][0], *indice["hitos"]["origen"])) for e in indice["hitos"]["edificios"]]
quieto += [Polygon(pares(p[0])) for p in json.loads((SALIDA / "arroyos.json").read_text(encoding="utf-8"))["huecos"]]
quieto += [LineString(pares(v[3])).buffer(v[1] / 2) for v in mundo["vias"] if v[5] and v[0] < 2]  # puentes
fijo = STRtree(quieto)
lagos = [(Polygon(pares(p[0])), l["cota"]) for l in mundo["lagos"] for p in l["area"]]; arbol_lagos = STRtree([p for p, _ in lagos])

def alisar(v, metros):
    """Gaussiano que respeta las puntas y la pendiente con que se llega a ellas (reflejo impar)."""
    n = min(len(v) - 1, int(metros * 4 / CADA)); return v if n < 1 else nd.gaussian_filter1d(np.concatenate([2 * v[0] - v[n:0:-1], v, 2 * v[-1] - v[-2:-n - 2:-1]]), metros / CADA)[n:n + len(v)]

PENDIENTE = 0.13  # lo más empinado que queda una ruta: donde el mapa de alturas trepa más que eso, se corta el cerro (y se rellena un poco abajo)
def tender(v, paso):
    """El perfil sin pasar de PENDIENTE. Donde ya no pasaba, queda igual."""
    baja, alta, tope = v.copy(), v.copy(), PENDIENTE * paso
    for orden, k0 in ((range(1, len(v)), -1), (range(len(v) - 2, -1, -1), 1)):
        for k in orden: baja[k] = min(baja[k], baja[k + k0] + tope); alta[k] = max(alta[k], alta[k + k0] - tope)
    return alisar(0.7 * baja + 0.3 * alta, 20)

suave = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
tramos, hechos, celdas = [], [], {}  # hechos: (x, y, altura, medio ancho) de lo ya resuelto, en celdas de 12 m, para que el que viene después empalme
km = kmc = 0
for via in sorted((v for v in mundo["vias"] if v[4] in CLASES and not v[5] and (v[0] == 1 or CLASES.index(v[4]) < 8)), key=lambda v: CLASES.index(v[4])):
    p = np.array(pares(via[3])); largos = np.hypot(*np.diff(p, axis=0).T); p = p[np.r_[True, largos > 0.05]]
    if len(p) < 2: continue
    s = np.r_[0, np.hypot(*np.diff(p, axis=0).T).cumsum()]; total = s[-1]
    if total < 6: continue
    medio = max(1.5, via[1] / 2); q = np.linspace(0, total, max(3, round(total / CADA) + 1)); x, y = np.interp(q, s, p[:, 0]), np.interp(q, s, p[:, 1])
    dx, dy = np.gradient(nd.gaussian_filter1d(x, 2, mode="nearest")), np.gradient(nd.gaussian_filter1d(y, 2, mode="nearest")); l = np.maximum(np.hypot(dx, dy), 1e-6); dx, dy = dx / l, dy / l
    base = altura(x, y); cuesta = np.abs(altura(x - dy * 11, y + dx * 11) - altura(x + dy * 11, y - dx * 11)) / 22
    cuesta = nd.gaussian_filter1d(nd.maximum_filter1d(cuesta, 9), 8, mode="nearest")
    m = suave(0.15, 0.5, cuesta); z = alisar(base, 18) * (1 - m) + alisar(base, 45) * m  # cuanto más empinada la ladera, más serrucho mete el mapa de alturas
    for k in range(len(q)):
        for w in arbol_lagos.query(Point(x[k], y[k]), "dwithin", 25): z[k] = max(z[k], lagos[w][1] + 0.9)
    # Empalmes: donde pisa un camino ya resuelto toma su altura, y la corrección se reparte en 70 m
    clavos = []
    for k in range(len(q)):
        mejor = None; ci, cj = int(x[k] // 12), int(y[k] // 12)
        for i in range(ci - 1, ci + 2):
            for j in range(cj - 1, cj + 2):
                for a in celdas.get((i, j), ()):
                    d = np.hypot(a[0] - x[k], a[1] - y[k])
                    if d < a[3] and (mejor is None or d < mejor[0]): mejor = (d, a[2])
        if mejor: clavos.append((k, mejor[1] - z[k]))
    if clavos:
        kk, cc = np.array([c[0] for c in clavos]), np.array([c[1] for c in clavos]); f = np.arange(len(q)); der = np.searchsorted(kk, f); suma = np.zeros(len(q))
        for k in f:
            a, b = der[k] - 1, der[k]
            if b < len(kk) and kk[b] == k: suma[k] = cc[b]; continue
            hueco = (kk[b] - kk[a]) * CADA if a >= 0 and b < len(kk) else 1e9; r = min(70, hueco)
            if a >= 0: suma[k] += cc[a] * (1 - suave(0, r, (k - kk[a]) * CADA))
            if b < len(kk): suma[k] += cc[b] * (1 - suave(0, r, (kk[b] - k) * CADA))
        z = z + suma
    if via[0] == 0 and str(via[2]).startswith(("Ruta ", "Camino de los Siete Lagos", "Cuesta ")):  # las calles del pueblo quedan como están: tienen casas y muros al borde
        t = tender(z, q[1] - q[0]); corrido = np.abs(t - z)
        if corrido.max() > 1: z = t; cuesta = np.maximum(cuesta, 0.1 * suave(0.05, 0.6, corrido)); print(f"  {via[2]}: pendiente tendida, hasta {corrido.max():.1f} m")
    for k in range(len(q)): celdas.setdefault((int(x[k] // 12), int(y[k] // 12)), []).append((x[k], y[k], z[k], medio))
    # Lo que no se toca: el talud termina 2,4 m antes. Si no entra, el camino queda como estaba
    puntos = [Point(a) for a in zip(x, y)]; lejos = np.full(len(q), 60.0); a, b = fijo.query(puntos, "dwithin", 40)
    for i, j in zip(a, b): lejos[i] = min(lejos[i], puntos[i].distance(quieto[j]))
    alcance = np.clip(nd.minimum_filter1d(lejos, 5) - medio - 1.3 - 2.4, 0, ALCANCE)
    corta = (suave(1, 3.5, alcance) * suave(0.04, 0.1, cuesta)) > 0
    km += total / 1000; kmc += corta.sum() * CADA / 1000
    # Se guardan los puntos del camino y otros intermedios, solo de lo que corta (con uno de más en cada punta, que es donde se apaga)
    s_todo = np.unique(np.concatenate([np.linspace(a, b, max(2, int(np.ceil((b - a) / PUNTOS)) + 1)) for a, b in zip(s[:-1], s[1:])]).round(3))
    vale = np.interp(s_todo, q, nd.maximum_filter1d(corta.astype(float), 11)) > 0
    marcas, cant = nd.label(vale)
    for c in range(1, cant + 1):
        t = s_todo[marcas == c]
        if len(t) < 2: continue
        f = np.stack([np.interp(t, s, p[:, 0]) * 10, np.interp(t, s, p[:, 1]) * 10, np.interp(t, q, z) * 100], 1).round().astype(int); f[1:] = np.diff(f, axis=0)
        extra = np.stack([np.interp(t, q, alcance) * 10, np.interp(t, q, cuesta) * 100], 1).astype(int)
        tramos.append([round(medio * 10), np.hstack([f, extra]).ravel().tolist()])

t = json.dumps(dict(tramos=tramos), separators=(",", ":")); (SALIDA / "caminos.json").write_text(t, encoding="utf-8")
print(f"{km:.0f} km de caminos, {kmc:.0f} km cortan ladera; {len(tramos)} tramos, {sum(len(p) // 5 for _, p in tramos)} puntos, {len(t) / 1e3:.0f} kB ({len(zlib.compress(t.encode())) / 1e3:.0f} comprimidos)")
