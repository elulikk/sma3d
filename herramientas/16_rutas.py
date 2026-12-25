"""Las rutas asfaltadas fuera del casco y de los barrios -> app/public/datos/rutas.json. Las dibuja app/src/rutas.ts (líneas y alambrado) y calles.ts (asfalto y banquina).

Usa mundo.json, terreno.bin, casas.bin, chunks/, arroyos.json y arboles/, que ya carga la app, y de datos/crudo/osm.json solo qué manos van separadas y qué es rotonda.
Se corre después de 15_puentes.py y cada vez que cambien calles, edificios o árboles. No toca ningún otro archivo.  16_rutas.py [otra carpeta de crudos]

Qué es ruta: NOMBRES, si es de asfalto y de doble mano. Dónde es casco o barrio: con CASAS edificios o más a 80 m (promediado a lo largo), dentro del
centro detallado, o donde 4_hornear.py ya le dio ancho de calle de pueblo. La banquina, los cortes de las líneas y el alambrado son reglas, no datos medidos.

{"tramos": [{nombre, p: [este, norte, medio asfalto, banquina izquierda, banquina derecha, ...], blancas: [[lado, desde, hasta]], amarillas: [[desde, hasta, modo]],
cerco: [[este, norte, ...]]}], "vias": {número de vía de mundo.json: [[desde, hasta]]}}. Metros; izquierda y lado 1, mirando hacia donde avanza el tramo; lado -1, derecha.
modo: 1 doble continua, 2 continua a la izquierda y cortada a la derecha, 3 al revés. "vias": lo que calles.ts deja de pintar como calle, porque lo pinta el tramo."""
import json, struct, sys, zlib
from pathlib import Path
import numpy as np
from scipy import ndimage as nd
from shapely import STRtree, distance, points, prepare
from shapely.geometry import LineString, Point, Polygon
from zona import A_LOCAL, CRUDO, SALIDA

NOMBRES = {"Ruta Nacional 40": "RN 40", "Camino de los Siete Lagos": "RN 40", "Cuesta de los Andes": "RN 40", "Avenida Rodolfo Koessler": "RN 40",
           "Ruta Provincial 48": "RP 48", "Ruta Provincial 62": "RP 62", "Cuesta Alihuén": "RP 62", "Avenida Coraceros General Lavalle": "RP 62", "Ruta Alternativa Norte": "RP 1 v. 62"}
MEDIO = {"RN 40": 3.8, "RP 48": 3.5, "RP 62": 3.5, "RP 1 v. 62": 3.5}   # medio asfalto, metros: dos carriles y un poco más allá de la línea
CASAS, MINIMO, HUECO = 6, 250, 150          # edificios a 80 m; metros de ruta que valen la pena; barrio más corto que esto, se saltea
BANQUINA, CORTA, PLANO = 2.5, 1.7, .10      # ancho común, el de la ladera (caminos.ts deja 1,3 m planos más allá de la calle) y desde qué cuesta de costado
TRANSICION, PASO = 35, 2.0                  # metros en que se angosta y nace la banquina; cada cuánto se mira
CURVA, CUESTA, AVISO = 260, .055, 60        # radio y pendiente desde donde no se pasa (doble continua), y metros antes
CERCO, CERCO_MIN = 13.0, 60                 # metros del eje al alambrado, y largo mínimo
crudo = Path(sys.argv[1]) if len(sys.argv) > 1 else CRUDO

mundo = json.loads((SALIDA / "mundo.json").read_text(encoding="utf-8")); GRILLA, N, X0, Y1 = mundo["paso"], mundo["n"], mundo["x0"], mundo["y1"]
h = np.fromfile(SALIDA / "terreno.bin", "<u2").reshape(N, N) / 20
pares = lambda a, x=0, y=0: [(a[i] + x, a[i + 1] + y) for i in range(0, len(a), 2)]
suave = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))


def altura(x, y):
    """Igual que Relieve.base en la app."""
    u, v = np.clip((x - X0) / GRILLA, 0, N - 1.001), np.clip((Y1 - y) / GRILLA, 0, N - 1.001); i, j = u.astype(int), v.astype(int); a, b = u - i, v - j
    no, ne, so, se = h[j, i], h[j, i + 1], h[j + 1, i], h[j + 1, i + 1]
    return np.where(a + b <= 1, no + a * (ne - no) + b * (so - no), se + (1 - a) * (so - se) + (1 - b) * (ne - se))


def casas():
    b = zlib.decompress((SALIDA / "casas.bin").read_bytes()); largo, = struct.unpack_from("<I", b); d = json.loads(b[4:4 + largo]); o = 4 + largo
    for i, j, n, *_ in d["cuadrados"]:
        lados = b[o + 5 * n:o + 6 * n]; o += 13 * n; v = np.frombuffer(b, "<i2", sum(lados) * 2, o).reshape(-1, 2).cumsum(0) / 10 + [d["esquina"][0] + i * d["lado"], d["esquina"][1] + j * d["lado"]]
        o += sum(lados) * 4; k = 0
        for q in lados: yield Polygon(v[k:k + q]).buffer(0); k += q


def arboles():
    """Este, norte y radio de copa de todos (leerTesela, en arboles.ts)."""
    d = json.loads((SALIDA / "arboles/indice.json").read_text(encoding="utf-8")); lado, celda = d["lado"], d["celda"]; c = lado // celda
    for k in d["teselas"]:
        b = np.frombuffer(zlib.decompress((SALIDA / f"arboles/{k}.bin").read_bytes()), "u1"); n = (len(b) - c * c) // 4; i, j = map(int, k.split("_"))
        q = np.repeat(np.arange(c * c), b[:c * c]); e, s, _, r = b[c * c:].reshape(4, n)
        yield np.c_[X0 + i * lado + (q % c) * celda + (e & 31) + .5, Y1 - j * lado - (q // c) * celda - s - .5, (r >> 3) / 4]


indice = json.loads((SALIDA / "chunks/indice.json").read_text(encoding="utf-8")); arroyos = json.loads((SALIDA / "arroyos.json").read_text(encoding="utf-8"))
edificios = list(casas())
for k in indice["chunks"]:
    d = json.loads((SALIDA / f"chunks/{k}.json").read_text(encoding="utf-8")); edificios += [Polygon(pares(e["anillos"][0], *d["origen"])).buffer(0) for e in d["edificios"]]
edificios += [Polygon(pares(e["anillos"][0], *indice["hitos"]["origen"])).buffer(0) for e in indice["hitos"]["edificios"]]; arbol_casas = STRtree(edificios)
centro = [Polygon(pares(a)).buffer(0) for a in indice["manzanas"]] + [Polygon(pares(p[0]), [pares(q) for q in p[1:]]).buffer(0) for p in indice["asfalto"]]
troncos = np.concatenate(list(arboles())); arbol_troncos = STRtree(points(troncos[:, :2]))
vias = [LineString(pares(v[3])) for v in mundo["vias"]]; arbol_vias = STRtree(vias)
A_PIE = ("footway", "path", "cycleway", "steps", "pedestrian")
agua = [Polygon(pares(p[0]), [pares(q) for q in p[1:]]).buffer(0) for p in [*mundo["rios"], *arroyos["huecos"]]] + [vias[k].buffer(v[1] / 2) for k, v in enumerate(mundo["vias"]) if v[0] == 2]
lagos = [Polygon(pares(p[0])).buffer(0) for l in mundo["lagos"] for p in l["area"]]
puentes = [vias[k].buffer(v[1] / 2 + 1, cap_style="flat") for k, v in enumerate(mundo["vias"]) if v[5] and v[0] < 2]

A_CASAS, A_AGUA, A_LAGOS, A_CENTRO, A_PUENTES = (STRtree(l) for l in (edificios, agua, lagos, centro, puentes))   # una sola vez: armarlos es lo que tarda

# Manos separadas y rotondas: mundo.json no lo dice
sueltas = [LineString([A_LOCAL.transform(p["lon"], p["lat"]) for p in e["geometry"] if p]) for e in json.loads((crudo / "osm.json").read_text(encoding="utf-8"))["elements"]
           if e["type"] == "way" and e.get("tags", {}).get("highway") in ("primary", "secondary") and (e["tags"].get("oneway") in ("yes", "-1") or e["tags"].get("junction"))]
arbol_sueltas = STRtree(sueltas)
de_una_mano = lambda l: len(arbol_sueltas.query(l.interpolate(.5, normalized=True), "dwithin", .7)) > 0

# ---------- cadenas de vías que siguen una a la otra
eje = {k: v for k, v in enumerate(mundo["vias"]) if v[0] == 0 and v[2] in NOMBRES and v[4] in ("primary", "secondary") and len(v[3]) >= 4 and not de_una_mano(vias[k])}
nodos = {}
for k, v in eje.items():
    for q in (tuple(v[3][:2]), tuple(v[3][-2:])): nodos.setdefault(q, []).append(k)
cadenas, usadas = [], set()
def seguir(k, q):
    """Vías desde el extremo `q` de `k` en adelante: [(vía, al revés)]."""
    l = []
    while len(nodos[q]) == 2 and nodos[q][0] != nodos[q][1]:
        k = nodos[q][0] if nodos[q][1] == k else nodos[q][1]
        if k in usadas: break
        usadas.add(k); p = eje[k][3]; vuelta = tuple(p[:2]) != q; l.append((k, vuelta)); q = tuple(p[:2]) if vuelta else tuple(p[-2:])
    return l
for k, v in eje.items():
    if k in usadas: continue
    usadas.add(k); despues = seguir(k, tuple(v[3][-2:])); antes = seguir(k, tuple(v[3][:2]))
    cadenas.append([(q, not r) for q, r in reversed(antes)] + [(k, False)] + despues)


def corridas(si):
    """[desde, hasta) de cada racha de verdaderos."""
    d = np.flatnonzero(np.diff(np.r_[0, np.asarray(si, int), 0])); return list(zip(d[::2], d[1::2]))

def cerrar(si, metros, valor):
    """Da vuelta las rachas de `valor` más cortas que `metros`, salvo las de las puntas."""
    si = np.array(si, bool)
    for a, b in corridas(si == valor):
        if (b - a) * PASO < metros and a > 0 and b < len(si): si[a:b] = not valor
    return si

def parejo(v, por_metro=.08):
    """Que no cambie más que eso por metro: siempre para abajo."""
    v = v.copy()
    for i in range(1, len(v)): v[i] = min(v[i], v[i - 1] + por_metro * PASO)
    for i in range(len(v) - 2, -1, -1): v[i] = min(v[i], v[i + 1] + por_metro * PASO)
    return v

def alisar(p, metros=5):
    n = min(len(p) - 1, int(metros * 4 / PASO)); return p if n < 1 else nd.gaussian_filter1d(np.concatenate([2 * p[0] - p[n:0:-1], p, 2 * p[-1] - p[-2:-n - 2:-1]]), metros / PASO, axis=0)[n:n + len(p)]

r2 = lambda v: round(float(v), 2); r1 = lambda v: round(float(v), 1)
tramos, quita, total = [], {}, {}
for cadena in cadenas:
    puntos, de = [], []      # cada tantos metros: el punto, y de qué vía salió y a qué distancia de su comienzo
    for k, vuelta in cadena:
        l = vias[k]; q = np.linspace(0, l.length, max(2, round(l.length / PASO) + 1)); q = q[::-1] if vuelta else q
        for i, s in enumerate(q):
            if i or not puntos: puntos.append(l.interpolate(s).coords[0])
            if i: de.append((k, q[i - 1], s))
    if len(puntos) * PASO < MINIMO: continue
    P = np.array(puntos); G = points(P); n = len(P); nombre = NOMBRES[mundo["vias"][cadena[0][0]][2]]
    ancho = np.array([mundo["vias"][k][1] for k, _, _ in de] + [mundo["vias"][de[-1][0]][1]])
    cuantas = np.bincount(arbol_casas.query(G, "dwithin", 80)[0], minlength=n).astype(float)
    poblado = (nd.gaussian_filter1d(cuantas, 30 / PASO, mode="nearest") >= CASAS) | (ancho >= 10)
    poblado[np.unique(A_CENTRO.query(G, "dwithin", 12)[0])] = True
    poblado = cerrar(cerrar(poblado, HUECO, True), MINIMO, False)
    for a, b in corridas(~poblado):
        if (b - a) * PASO < MINIMO: continue
        p = alisar(P[a:b]); n = len(p); s = np.r_[0, np.hypot(*np.diff(p, axis=0).T).cumsum()]; L = s[-1]
        for k, u, v in de[a:b - 1]:
            u, v = sorted((u, v)); l = quita.setdefault(k, [])
            if l and abs(l[-1][1] - u) < .01: l[-1][1] = v
            elif l and abs(l[-1][0] - v) < .01: l[-1][0] = u
            else: l.append([u, v])
        t = np.gradient(p, axis=0); t /= np.hypot(*t.T)[:, None]; izq = np.c_[-t[:, 1], t[:, 0]]; linea = LineString(p); prepare(linea); suyas = {k for k, _, _ in de}
        en = lambda o: points(p + izq * o)
        # Con qué ancho llega a cada punta: el de la calle que sigue
        def punta(i, k):
            v = [mundo["vias"][q][1] for q in arbol_vias.query(Point(P[i]), "dwithin", .3) if mundo["vias"][q][0] == 0 and mundo["vias"][q][2] in NOMBRES]; return max([ancho[k], *v]) / 2
        medio = MEDIO[nombre]; m0, m1 = punta(a, a), punta(b - 1, b - 1); borde = np.minimum(s, L - s)
        asfalto = medio + (m0 - medio) * (1 - suave(0, TRANSICION, s)) + (m1 - medio) * (1 - suave(0, TRANSICION, L - s))
        # ---------- banquina: lo que entre antes de casas, agua, troncos y puentes
        puente = np.zeros(n, bool); puente[np.unique(A_PUENTES.query(en(0), "dwithin", 1)[0])] = True
        cuesta = nd.gaussian_filter1d(nd.maximum_filter1d(np.abs(altura(*(p + izq * 11).T) - altura(*(p - izq * 11).T)) / 22, 9), 8, mode="nearest")
        ancha = BANQUINA + (CORTA - BANQUINA) * suave(PLANO * .6, PLANO * 1.4, cuesta); lados = []
        for lado in (1, -1):
            cabe = ancha.copy()
            for o in np.arange(.25, BANQUINA + .6, .25):   # se avanza hacia afuera hasta chocar con algo
                g = points(p + izq * (lado * (asfalto + o))[:, None]); mal = np.zeros(n, bool)
                for l, aire in ((A_CASAS, .3), (A_AGUA, .4), (A_LAGOS, .4), (A_CENTRO, 0)): mal[np.unique(l.query(g, "dwithin", aire)[0])] = True
                cabe[mal] = np.minimum(cabe[mal], max(0, o - .5))
            for i, w in zip(*arbol_troncos.query(en(0), "dwithin", asfalto.max() + BANQUINA + .5)):   # los árboles quedan en el pasto
                d = p[i] - troncos[w, :2]; o = -(d @ izq[i]) * lado
                if o > 0 and abs(d @ t[i]) < PASO: cabe[i] = min(cabe[i], max(0, o - asfalto[i] - .5))
            cabe[puente] = 0; lados.append(parejo(cabe * suave(0, TRANSICION, borde), .15))
        # ---------- cortes: puentes, bocacalles y accesos
        otras = [k for k in arbol_vias.query(linea, "dwithin", 20) if mundo["vias"][k][0] < 2 and mundo["vias"][k][4] not in A_PIE and k not in suyas]
        def tapan(o, aire, cuales):
            v = np.zeros(n, bool)
            if cuales: v[np.unique(STRtree([vias[k].buffer(mundo["vias"][k][1] / 2 + aire) for k in cuales]).query(en(o), "intersects")[0])] = True
            return v
        punto = (borde < 12) | nd.binary_dilation(puente, iterations=1)
        calles = [k for k in otras if mundo["vias"][k][4] not in ("service", "track")]; blancas, amarillas = [], []
        for lado in (1, -1):
            no = punto | (asfalto > medio + .6) | tapan(lado * (medio - .35), .8, otras)   # donde la calzada se abre para empalmar, sin borde pintado
            blancas += [[lado, r1(s[i]), r1(s[j - 1])] for i, j in corridas(~no) if s[j - 1] - s[i] > 5]
        cruza = punto | nd.binary_dilation(tapan(0, 1.5, calles), iterations=1)
        rumbo = np.unwrap(np.arctan2(t[:, 1], t[:, 0])); curva = np.abs(nd.gaussian_filter1d(np.gradient(rumbo, s), 12 / PASO, mode="nearest"))
        z = nd.gaussian_filter1d(altura(*p.T), 40 / PASO, mode="nearest"); sube = np.abs(np.gradient(z, s))
        no_pasa = cerrar(nd.binary_dilation((curva > 1 / CURVA) | (sube > CUESTA), iterations=int(AVISO / PASO)), 120, False)
        modo = np.ones(n, int)
        for i, j in corridas(~no_pasa): m = (i + j) // 2; modo[i:m] = 2; modo[m:j] = 3   # la continua, del lado del que se acerca a la curva
        for q in (1, 2, 3): amarillas += [[r1(s[i]), r1(s[min(j, n - 1)] if j < n and not cruza[j] else s[j - 1]), q] for i, j in corridas((modo == q) & ~cruza) if s[j - 1] - s[i] > 3]
        # ---------- alambrado: solo campo abierto
        cercos = []
        for lado in (1, -1):
            c = p + izq * lado * CERCO; g = points(c); no = borde < TRANSICION
            for l, aire in ((A_CASAS, 28), (A_AGUA, 3), (A_LAGOS, 60), (A_PUENTES, 8), (A_CENTRO, 30)): no[np.unique(l.query(g, "dwithin", aire)[0])] = True
            for k in arbol_vias.query(linea, "dwithin", 40):    # ninguna calle ni senda, y lugar para el acceso
                if mundo["vias"][k][0] < 2 and k not in suyas: no[np.unique(STRtree([vias[k]]).query(g, "dwithin", mundo["vias"][k][1] / 2 + (1.5 if mundo["vias"][k][4] in A_PIE else 3.5))[0])] = True
            no[distance(linea, g) < CERCO - 1.5] = True      # del lado de adentro de una curva cerrada se metería en la ruta
            q, w = arbol_troncos.query(g, "dwithin", 15); no |= np.bincount(q, minlength=n) >= 4; q, w = arbol_troncos.query(g, "dwithin", 35); no |= np.bincount(q, minlength=n) >= 14   # monte
            q, w = arbol_troncos.query(g, "dwithin", 1.2); no[np.unique(q)] = True
            fuera = [altura(*(p + izq * lado * o).T) for o in (6, CERCO, CERCO + 8)]; no |= (np.abs(fuera[1] - fuera[0]) / (CERCO - 6) > .22) | (np.abs(fuera[2] - fuera[1]) / 8 > .22)
            no |= np.abs(np.gradient(nd.gaussian_filter1d(fuera[1], 3), s)) > .18
            for i, j in corridas(~no):
                if s[j - 1] - s[i] >= CERCO_MIN: cercos.append([r2(v) for v in np.array(LineString(c[i:j]).simplify(.08).coords).ravel()])
        # ---------- lo que hace falta para dibujarlo: los puntos de la curva y los de los anchos
        guarda = {0, n - 1}; fino = np.c_[p * 1.0, np.c_[asfalto, lados[0], lados[1]] * 3]
        pila = [(0, n - 1)]
        while pila:                                        # Douglas-Peucker con los anchos como tres medidas más
            i, j = pila.pop()
            if j - i < 2: continue
            f = ((s[i:j + 1] - s[i]) / (s[j] - s[i]))[:, None]; e = np.linalg.norm(fino[i:j + 1] - (fino[i] + (fino[j] - fino[i]) * f), axis=1); m = int(e.argmax())
            if e[m] > .06 or s[j] - s[i] > 60: m = m if e[m] > .06 else (j - i) // 2; guarda.add(i + m); pila += [(i, i + m), (i + m, j)]
        g = sorted(guarda); corto = np.r_[0, np.hypot(*np.diff(p[g].round(2), axis=0).T).cumsum()]; al = lambda v: r1(np.interp(v, s[g], corto))   # la cuerda es un pelo más corta que la curva
        tramos.append(dict(nombre=nombre, p=[f(v) for i in g for f, v in ((r2, p[i, 0]), (r2, p[i, 1]), (r2, asfalto[i]), (r2, lados[0][i]), (r2, lados[1][i]))],
                           blancas=[[q, al(u), al(v)] for q, u, v in blancas], amarillas=[[al(u), al(v), q] for u, v, q in sorted(amarillas)], cerco=cercos))
        total[nombre] = total.get(nombre, 0) + L
        cerca = arbol_troncos.query(linea, "dwithin", medio + BANQUINA); print(len(cerca), "troncos cerca |", f"{nombre}: {L:6.0f} m, de E {p[0, 0]:.0f} N {p[0, 1]:.0f} a E {p[-1, 0]:.0f} N {p[-1, 1]:.0f} | asfalto en las puntas {m0 * 2:.0f} y {m1 * 2:.0f} m | banquina media {np.mean(lados):.1f} m | "
              f"doble continua {100 * no_pasa.mean():.0f} % | cortes {sum(q[0] == 1 for q in blancas) - 1} y {sum(q[0] == -1 for q in blancas) - 1} | alambrado {sum(LineString(pares(c)).length for c in cercos):.0f} m")

t = json.dumps(dict(tramos=tramos, vias={k: [[r2(a), r2(b)] for a, b in l] for k, l in quita.items()}), separators=(",", ":"), ensure_ascii=False); (SALIDA / "rutas.json").write_text(t, encoding="utf-8")
print({k: f"{v / 1e3:.1f} km" for k, v in total.items()}, "|", sum(len(q["p"]) // 5 for q in tramos), "puntos |", round(len(t) / 1e3), "kB,", round(len(zlib.compress(t.encode())) / 1e3), "comprimido")
