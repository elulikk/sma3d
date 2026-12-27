"""Árboles realistas hechos por código -> app/public/texturas/arboles/<tipo>-real.glb

    .venv\\Scripts\\python herramientas\\arboles_realistas.py [tipo ...]      # sin nada, todos

No usa nada bajado: las ramas crecen hacia puntos sembrados adentro de la copa ("colonización del espacio"), las hojas van en
tarjetas con recorte, y las texturas de hoja y corteza se dibujan acá. Cada archivo trae, con las mismas dos texturas:
- cerca-1, cerca-2...: variantes completas (tronco, ramas y ramitas con hojas chicas).
- media-1, media-2...: las mismas variantes con pocas tarjetas grandes. Salen de la misma copa, para que el cambio no salte.
Las normales del follaje no son las de cada tarjeta sino las del bulto de copa donde está: la luz se ve suave.
El color de vértice es la sombra propia: más oscuro adentro y abajo.
"""
import io, json, math, struct, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy.spatial import cKDTree
from zona import RAIZ

DESTINO = RAIZ / "app" / "public" / "texturas" / "arboles"
HONDO = .9                      # metros de tronco bajo tierra: en las laderas asoma el lado de abajo
LADO = 512                      # píxeles de cada dibujo de hojas; el atlas es de 2 x 2: arriba dos ramitas, abajo dos matas
lineal = lambda c: (np.asarray(c, float) / 255) ** 2.2
uno = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)

# alto, copa (radio) y tronco (radio) en metros; tronco / alto como en arboles.json, que es contra lo que se choca. nubes: bultos de la copa (centro x, y, z; radios xz, y), en partes de copa y alto.
# Coníferas: perfil = radio de la copa según la altura; pisos = cuántas coronas de ramas; ramas = cuántas por corona; levanta = ángulo de la rama al nacer y en la punta.
ESPECIES = {
    # Ornamental (solo hay en la ciudad): de vereda, podado; fino y alto, para donde la copa tiene poco lugar; y de copa más ancha que alta, para las plazas
    "ornamental": dict(semilla=11, variantes=3, alto=8, copa=3.9, tronco=.24, cruz=.32, guia=.56, piso=.36, nubes=[(0, .67, 0, .8, .32)], lobulos=(9, .42, .15), puntos=1500,
                       otras={2: dict(copa=2.5, tronco=.18, cruz=.34, guia=.76, sube=.2, torcido=.03, nubes=[(0, .67, 0, .8, .32)], lobulos=(11, .5, .13), tarjeta=1.05), 3: dict(copa=5.4, tronco=.32, cruz=.32, guia=.42, plano=.25, nubes=[(0, .69, 0, .84, .27)], lobulos=(11, .4, .13), tarjeta=1.08)},
                       tarjeta=1.15, tarjetas=830, media=(134, 2.05), hoja=dict(forma="ovada", largo=.085, ancho=.72, n=300, color=(90, 108, 52)), corteza=dict(color=(112, 102, 88), tipo="grietas")),
    # Maitén (solo hay en la ciudad): tronco grueso, a veces abierto en dos, podado abajo; copa ancha y cerrada, de hoja chica y puntas que cuelgan
    "maiten": dict(semilla=91, variantes=2, alto=10, copa=4.7, tronco=.34, otras={2: dict(pies=2, abre=.3)}, torcido=.05, cruz=.26, guia=.45, piso=.32, sube=.02, nubes=[(0, .64, 0, .84, .33)], lobulos=(11, .42, .15), puntos=1700, fina=.055,
                   caida=-.6, tarjeta=1.62, tarjetas=760, calidad=62, media=(134, 1.95), hoja=dict(forma="lanza", largo=.05, ancho=.46, ramas=2, n=720, color=(83, 97, 49)), corteza=dict(color=(98, 90, 80), tipo="grietas")),
    # Coihue: tronco alto, ramas gruesas y el follaje en pisos chatos
    "coihue": dict(semilla=21, variantes=3, alto=14, copa=5.2, tronco=.35, cruz=.34, guia=.72, sube=.02, plano=.55, puntos=1700, fina=.06,
                   nubes=[(.05, .93, 0, .42, .06), (-.3, .82, .2, .55, .06), (.4, .76, -.2, .55, .06), (0, .66, .45, .55, .06), (-.42, .6, -.3, .52, .06), (.45, .52, .25, .5, .055), (-.2, .45, .45, .4, .05)],
                   tarjeta=1.7, tarjetas=900, media=(134, 1.95), hoja=dict(forma="lanza", largo=.055, ancho=.62, ramas=2, n=560, color=(74, 94, 50)), corteza=dict(color=(100, 92, 82), tipo="grietas")),
    # Lenga: fuste derecho y claro, copa ovalada y alta
    "lenga": dict(semilla=31, variantes=2, alto=12, copa=3.9, tronco=.2, cruz=.3, guia=.78, sube=.16, plano=.3, nubes=[(0, .65, 0, .72, .35)], lobulos=(12, .42, .11), puntos=1600,
                  tarjeta=1.4, tarjetas=870, media=(134, 2.05), hoja=dict(forma="redonda", largo=.055, ancho=.75, ramas=2, n=380, color=(84, 104, 52)), corteza=dict(color=(128, 122, 112), tipo="lisa")),
    # Ñire: bajo, retorcido y de varios troncos
    "nire": dict(semilla=41, variantes=2, alto=5, copa=2.9, tronco=.17, pies=4, abre=.42, torcido=.11, cruz=.2, guia=.5, nubes=[(0, .58, 0, .78, .4)], lobulos=(8, .45, .17), puntos=1200, fina=.04,
                 tarjeta=.85, tarjetas=780, media=(130, 2.1), hoja=dict(forma="redonda", largo=.05, ancho=.75, n=300, color=(104, 114, 58)), corteza=dict(color=(98, 90, 80), tipo="grietas")),
    # Álamo criollo: columna angosta, con las ramas pegadas al tronco
    "alamo": dict(semilla=51, variantes=1, alto=16, copa=2.3, tronco=.2, cruz=.1, guia=.93, sube=.75, torcido=.012, nubes=[(0, .34, 0, .72, .24), (0, .56, 0, .72, .27), (.05, .78, 0, .5, .21)], puntos=1700,
                  tarjeta=1.35, tarjetas=900, media=(134, 1.95), hoja=dict(forma="ovada", largo=.075, ancho=.95, n=280, color=(98, 118, 54)), corteza=dict(color=(126, 120, 106), tipo="grietas")),
    # Abedul (de jardín y de vereda), amarillo de otoño como en las fotos: tronco blanco, copa ovalada y rala de hoja chica, con las puntas que cuelgan; a veces de tres pies
    "abedul": dict(semilla=101, variantes=2, alto=12, copa=3.0, tronco=.19, cruz=.3, guia=.86, sube=.2, torcido=.022, nubes=[(0, .66, 0, .76, .33)], lobulos=(12, .38, .11), puntos=1500, fina=.045,
                   otras={2: dict(pies=3, abre=.2, tronco=.15, cruz=.36, guia=.8)}, caida=-.55, tarjeta=1.2, tarjetas=820, media=(134, 1.95),
                   hoja=dict(forma="ovada", largo=.06, ancho=.8, n=300, color=(204, 166, 44)), corteza=dict(color=(188, 186, 178), tipo="abedul")),
    # Ciprés de la cordillera: cono ancho y tupido, casi desde el piso, con ramitas aplanadas de escamas
    "conifera": dict(semilla=61, variantes=2, alto=18, copa=4.6, tronco=.5, cruz=.07, perfil=[(.07, .72), (.16, 1), (.4, .8), (.7, .46), (.9, .17), (1, .03)], pisos=26, ramas=6, levanta=(.3, .45), plano=.35, fina=.09, caida=-.12,
                     tarjeta=1.9, fino=.62, calidad=58, tarjetas=1010, media=(130, 1.75), hoja=dict(forma="escama", largo=.05, ancho=.5, n=0, color=(62, 82, 50)), corteza=dict(color=(102, 86, 74), tipo="fibras")),
    # Pino (ponderosa, murrayana): tronco a la vista abajo, ramas separadas y agujas en penachos
    "pino": dict(semilla=71, variantes=2, alto=16, copa=4.3, tronco=.42, cruz=.24, perfil=[(.24, .75), (.34, 1), (.6, .74), (.82, .43), (.95, .17), (1, .03)], pisos=14, ramas=6, levanta=(.05, .6), fina=.075, caida=.1,
                 tarjeta=1.6, fino=.68, calidad=62, tapa=90, tarjetas=1010, media=(130, 1.85), hoja=dict(forma="aguja", largo=.19, ancho=.02, n=850, color=(64, 86, 50)), corteza=dict(color=(122, 98, 80), tipo="placas")),
    # Araucaria (pehuén): tronco pelado y sombrilla de ramas arqueadas, como sogas
    "araucaria": dict(semilla=81, variantes=1, alto=18, copa=5.2, tronco=.36, cruz=.55, perfil=[(.55, .8), (.68, 1), (.82, .9), (.93, .6), (1, .16)], pisos=9, ramas=8, levanta=(-.18, .75), fina=.1, caida=.12, lejos=.12,
                      tarjeta=1.5, tarjetas=920, media=(130, 1.75), hoja=dict(forma="soga", largo=.06, ancho=.45, n=2600, color=(50, 72, 42)), corteza=dict(color=(104, 98, 92), tipo="placas")),
}


# ---------------------------------------------------------------- esqueleto
def sembrar(e, r):
    """Puntos hacia donde crecen las ramas: adentro de los bultos, más cerca de la superficie."""
    R, H = e["copa"], e["alto"]; nubes = [np.array(n, float) * [R, H, R, R, H] for n in e["nubes"]]
    if "lobulos" in e:          # bultos chicos sobre la superficie del grande: el contorno sale irregular
        n, q, alto = e["lobulos"]; cx, cy, cz, a, b = nubes[0]
        for k in range(n):
            t = k * 2.4 + r.uniform(-.4, .4); s = 1 - 2 * (k + .5) / n * .82; c = math.sqrt(1 - s * s)
            nubes.append(np.array([cx + a * .72 * c * math.cos(t), cy + b * .72 * s, cz + a * .72 * c * math.sin(t), R * q * r.uniform(.8, 1.15), H * alto * r.uniform(.8, 1.15)]))
    vol = np.array([n[3] ** 2 * n[4] for n in nubes]); cual = r.choice(len(nubes), e["puntos"], p=vol / vol.sum())
    d = uno(r.normal(size=(len(cual), 3))) * r.uniform(.15, 1, (len(cual), 1)) ** (1 / 4)
    N = np.array(nubes)[cual]
    return N[:, :3] + d * N[:, [3, 4, 3]]


def crecer(e, r):
    """Nodos (posición, padre): tronco hasta la cruz y de ahí en más colonización del espacio."""
    H, R = e["alto"], e["copa"]; paso = H * .028; P, padre = [np.array([0., -HONDO, 0.]), np.array([0., 0., 0.])], [-1, 0]
    for pie in range(e.get("pies", 1)):                                             # ñire: varios troncos desde la base
        a = pie * 2.4 + r.uniform(0, 1); abre = e.get("abre", 0) * np.array([math.cos(a), 0, math.sin(a)]); d = uno(np.array([0, 1., 0]) + abre); k = 1
        tope = H * (e["guia"] if pie == 0 else e["cruz"] * r.uniform(.8, 1.2))
        while P[k][1] < tope:
            d = uno(d + r.normal(size=3) * e.get("torcido", .06) + [0, .05, 0]); P.append(P[k] + d * paso); padre.append(k); k = len(P) - 1
    puntos = sembrar(e, r); puntos = puntos[puntos[:, 1] > H * e.get("piso", .1)]; P = [np.array(p) for p in P]
    desde = H * e["cruz"]
    for _ in range(160):
        libres = np.array([i for i, p in enumerate(P) if p[1] >= desde * .95]); d, k = cKDTree(np.array(P)[libres]).query(puntos)
        cerca = d < R * .85
        if not cerca.any(): break
        empuje = {}
        for q, i in zip(puntos[cerca], libres[k[cerca]]): empuje.setdefault(i, []).append(uno(q - P[i]))
        n = len(P)
        for i, v in empuje.items():
            d = np.sum(v, 0) / len(v) + r.normal(size=3) * .12 + np.array([0, e.get("sube", .12), 0])
            nuevo = P[i] + uno(d) * paso
            P.append(nuevo); padre.append(i)
        d, _ = cKDTree(np.array(P[n:])).query(puntos); puntos = puntos[d > paso * 1.35]
        if len(P) > 2600 or not len(puntos): break
    P = np.array(P); return P * [1, H * .95 / P[:, 1].max(), 1], np.array(padre)


def crecer_conifera(e, r):
    """Un solo tronco hasta la punta y coronas de ramas que se acortan hacia arriba, cada una con sus ramitas a los costados."""
    H, R = e["alto"], e["copa"]; n = 34; P, padre = [np.array([0., -HONDO, 0.])], [-1]; torcer = r.normal(size=(n + 1, 2)).cumsum(0) * H * .0012
    for k in range(1, n + 1): P.append(np.array([torcer[k, 0], H * .97 * (k - 1) / (n - 1), torcer[k, 1]])); padre.append(k - 1)
    pf = np.array(e["perfil"]); giro = 0
    def rama(i, a, largo, sube0, sube1, pasos, costados):
        for s in range(1, pasos + 1):
            t = s / pasos; q = sube0 + (sube1 - sube0) * t ** 1.5; a += r.normal(0, .04); d = np.array([math.cos(a) * math.cos(q), math.sin(q), math.sin(a) * math.cos(q)])
            P.append(P[i] + d * largo / pasos); padre.append(i); i = len(P) - 1
            if costados and t > .22 and s < pasos:
                for lado in (1, -1): rama(i, a + lado * r.uniform(.6, 1), largo * (.42 - .26 * t) * r.uniform(.75, 1.2), q * .5 + .02, q + .15, 3, False)
    for k in range(e["pisos"]):
        y = e["cruz"] + (.985 - e["cruz"]) * (k / (e["pisos"] - 1)) ** .92; base = int(np.clip(round(y / .97 * n), 1, n)); q = float(np.interp(y, pf[:, 0], pf[:, 1])); m = max(3, round(e["ramas"] * (1 - .35 * y)))
        for b in range(m):
            giro += 2.4; largo = R * q * r.uniform(.74, 1.08); sube = e["levanta"][0] + (e["levanta"][1] - .1) * max(0, y - .75) * 2.2
            rama(max(1, base - int(r.integers(2))), giro + r.uniform(-.25, .25), largo * .92, sube + r.normal(0, .07), e["levanta"][1] + r.normal(0, .08), 7 if q > .3 else 4, q > .25)
    P = np.array(P); return P, np.array(padre)


def grosores(P, padre, tronco, punta=.012, ley=2.35):
    """Ley de los caños: la sección de una rama es la suma de las que salen de ella."""
    s = np.zeros(len(P)); hijos = np.bincount(padre[1:], minlength=len(P))
    for i in range(len(P) - 1, -1, -1):
        if hijos[i] == 0: s[i] = 1
        if padre[i] >= 0: s[padre[i]] += s[i]
    q = s ** (1 / ley); return punta + (tronco - punta) * (q - 1) / (q[0] - 1), hijos


def cadenas(P, padre, radio):
    """Ramas de punta a punta: cada una sigue por el hijo más grueso."""
    hijos = [[] for _ in P]
    for i, p in enumerate(padre):
        if p >= 0: hijos[p].append(i)
    todas, pila = [], [(0, None)]
    while pila:
        i, desde = pila.pop(); c = [i] if desde is None else [desde, i]
        while hijos[c[-1]]:
            h = sorted(hijos[c[-1]], key=lambda k: -radio[k]); c.append(h[0]); pila += [(k, c[-2]) for k in h[1:]]
        todas.append(c)
    return todas


def cano(ps, rs, lados, mosaico):
    """Rama: tubo sin tapas, con la corteza dando vueltas enteras alrededor."""
    d = uno(np.gradient(ps, axis=0)); a = uno(np.cross(d[0], [1, 0, .01])); v, n, uv, ca, largo = [], [], [], [], 0
    vueltas = max(1, round(2 * math.pi * rs[0] / mosaico))
    for k, p in enumerate(ps):
        a = uno(a - d[k] * (a @ d[k])); b = np.cross(d[k], a); largo += np.linalg.norm(p - ps[k - 1]) if k else 0
        for i in range(lados + 1):
            t = 2 * math.pi * i / lados; q = a * math.cos(t) + b * math.sin(t); v.append(p + q * rs[k]); n.append(q); uv.append((vueltas * i / lados, largo / mosaico / 2))
    for k in range(len(ps) - 1):
        for i in range(lados):
            s = k * (lados + 1) + i; ca += [(s, s + 1, s + lados + 1), (s + 1, s + lados + 2, s + lados + 1)]      # mirando hacia afuera
    return np.array(v), np.array(n), np.array(uv), np.array(ca)


def madera(P, padre, radio, triangulos, lados, minimo, mosaico, pie=1.35):
    """Las ramas más gruesas que entren en esa cantidad de triángulos."""
    partes, usados = [], 0
    for c in sorted(cadenas(P, padre, radio), key=lambda c: -radio[c[1] if len(c) > 1 else c[0]] * len(c) ** .3):
        c = [k for i, k in enumerate(c) if i < 2 or radio[k] >= minimo]
        if len(c) < 2: continue
        r0 = radio[c[1]]; q = lados if r0 > radio[0] * .55 else max(3, lados - 2) if r0 > radio[0] * .25 else 3
        salto = 3 if lados > 4 else 6; c = [k for i, k in enumerate(c) if i % salto == 0 or i in (1, len(c) - 1)]
        rs = radio[c].copy()
        if padre[c[1]] == c[0] and c[0] != 0: rs[0] = min(rs[0], r0 * 1.25)      # nace adentro de la rama madre
        if c[0] == 0: rs[0] *= pie * 1.1; rs[1] *= pie
        rs[-1] *= .4; t = (len(c) - 1) * q * 2
        if usados + t > triangulos: continue
        usados += t; partes.append(cano(P[c], rs, q, mosaico))
    base = 0; v, n, uv, ca = [], [], [], []
    for a, b, c, d in partes: v.append(a); n.append(b); uv.append(c); ca.append(d + base); base += len(a)
    return np.vstack(v), np.vstack(n), np.vstack(uv), np.vstack(ca)


# ---------------------------------------------------------------- follaje
def repartidos(p, n, r):
    """n puntos lo más separados posible (el siguiente es siempre el más lejano)."""
    k = [int(r.integers(len(p)))]; d = np.linalg.norm(p - p[k[0]], axis=1)
    while len(k) < min(n, len(p)): k.append(int(d.argmax())); d = np.minimum(d, np.linalg.norm(p - p[k[-1]], axis=1))
    return np.array(k)


def bulto(q, nodos, H, R):
    """Normal del bulto de copa en cada punto y cuánta copa tiene encima (sombra propia)."""
    arriba, fuera = np.zeros_like(q), np.zeros(len(q)); s = R * .3; centro = nodos.mean(0)
    for a in range(0, len(q), 2000):
        d = q[a:a + 2000, None] - nodos[None]; l2 = (d ** 2).sum(-1); w = np.exp(-l2 / (2 * s * s))
        arriba[a:a + 2000] = (d * w[..., None]).sum(1) / w.sum(1)[:, None]
        L = np.sqrt(l2) + 1e-6; cielo = np.clip(-(d @ np.array([.0, 1., 0.])) / L, 0, 1)                      # nodos que quedan por encima
        fuera[a:a + 2000] = (np.exp(-L / (R * .38)) * (.25 + cielo)).sum(1) / len(nodos)
    g = uno((q - centro) / [R, H * .4, R]); n = uno(uno(arriba) * .9 + g * .8 + [0, .28, 0])
    t = fuera / np.percentile(fuera, 92); return n, np.clip(1.1 - .5 * t, .5, 1)


def hojas(e, P, padre, radio, hijos, r, cerca):
    """Tarjetas: cerca, ramitas que siguen a su rama; a media distancia, matas grandes repartidas en la misma copa."""
    H, R = e["alto"], e["copa"]; finas = np.where((radio < e.get("fina", .05)) & (P[:, 1] > H * e["cruz"] * .8) & (np.hypot(P[:, 0], P[:, 2]) > R * e.get("lejos", .02) * (P[:, 1] < H * .9)))[0]; T = e["tarjeta"]; v, uv, ca, centro = [], [], [], []
    nodos = P[finas]; medio = nodos.mean(0)
    if cerca:
        peso = np.where(hijos[finas] == 0, 5., 1.); k = r.choice(finas, e["tarjetas"], p=peso / peso.sum())
        
        if "perfil" in e:                                                                   # una parte tapa el tronco de la cruz para arriba, y la punta queda cubierta
            eje = np.arange(1, 35); eje = eje[P[eje, 1] > H * (e["cruz"] + .06)]; m = e.get("tapa", 130); k[:m] = eje[(np.linspace(0, .999, m) ** .8 * len(eje)).astype(int)]
        rama = uno(P[k] - P[padre[k]]); afuera = uno((P[k] - medio) / [1, .7, 1]); d = uno(rama * .7 + afuera * .55 + r.normal(size=(len(k), 3)) * (.26 if "perfil" in e else .42) + [0, e.get("caida", -.05), 0])
        base = P[k] - d * T * .18 + r.normal(size=(len(k), 3)) * T * .08; tam = T * r.uniform(.72, 1.18, len(k)); fila = 0
        if "perfil" in e:
            a = np.arange(m) * 2.4; y = P[k[:m], 1] / H; fuera = np.c_[np.cos(a), np.zeros(m), np.sin(a)]; d[:m] = uno(fuera * np.clip(1.15 - y, .12, 1)[:, None] + [0, .25, 0] + r.normal(size=(m, 3)) * .12 + np.c_[y * 0, (y > .85) * 1.2, y * 0]); base[:m] = P[k[:m]] - [0, H * .01, 0]
    else:
        n, veces = e["media"]; k = finas[repartidos(nodos, n, r)]
        if "perfil" in e:                                                                   # la punta, siempre cubierta: si no, queda una mata suelta en el aire
            eje = np.arange(35); k[:10] = [eje[np.abs(P[eje, 1] - H * q).argmin()] for q in np.repeat([.95, .9, .85, .79, .73], 2)]
        afuera = uno((P[k] - medio) / [1, .7, 1])
        d = uno(np.cross(afuera, r.normal(size=(len(k), 3))) + afuera * .25); tam = T * veces * r.uniform(.85, 1.15, len(k)); base = P[k] - d * tam[:, None] * .5 + afuera * tam[:, None] * .04; fila = 1
    if "perfil" in e:                                                                       # arriba, donde la copa es angosta, tarjetas chicas y paradas
        c = np.interp(P[k][:, 1] / H, *np.array(e["perfil"]).T); achica = np.clip(.42 + c * 1.1, .42, 1)
        if not cerca: m = base + d * tam[:, None] * .5; d = uno(afuera * .55 + [0, .75, 0] + r.normal(size=d.shape) * .25)
        tam = tam * achica
        if not cerca: d[:10] = uno([0, 1., 0] + r.normal(size=(10, 3)) * .08); m[:10] = P[k[:10]] + [0, H * .01, 0]; tam[:10] = T * veces * np.repeat([.42, .5, .6, .72, .85], 2)
        base = base if cerca else m - d * tam[:, None] * .5
    lado = uno(np.cross(d, r.normal(size=d.shape))); plano = e.get("plano", 0)
    lado = uno(lado * (1 - plano) + uno(np.cross(d, [0, 1., 0])) * plano)                  # 1 = tarjetas acostadas, en pisos
    if not cerca: lado = uno(lado * .55 + uno(np.cross(d, afuera)) * .8)                   # de frente al que mira de afuera
    for i in range(len(k)):
        c, w = base[i], lado[i] * tam[i] / 2 * (e.get("fino", 1) if cerca else e.get("fino", 1) ** .55); f = d[i] * tam[i]; u0 = .5 * r.integers(2); esp = r.random() < .5
        u = (u0 + .5 - .004, u0 + .004) if esp else (u0 + .004, u0 + .5 - .004); s0, s1 = fila * .5 + .004, fila * .5 + .496
        v += [c - w, c + w, c + w + f, c - w + f]; uv += [(u[0], s1), (u[1], s1), (u[1], s0), (u[0], s0)]
        centro += [c + f / 2] * 4; b = i * 4; ca += [(b, b + 1, b + 2), (b, b + 2, b + 3)]
    v, centro = np.array(v), np.array(centro); n, luz = bulto(v * .6 + centro * .4, nodos, H, R)
    return v, n, np.array(uv), np.array(ca), luz * np.repeat(r.uniform(.9, 1.06, len(k)), 4)


# ---------------------------------------------------------------- texturas
FORMAS = {  # ancho de media hoja a lo largo (0 = pecíolo, 1 = punta)
    "ovada": [(0, 0), (.08, .62), (.25, 1), (.45, .95), (.7, .6), (.9, .2), (1, 0)],
    "lanza": [(0, 0), (.15, .55), (.4, 1), (.65, .75), (.88, .28), (1, 0)],
    "redonda": [(0, 0), (.06, .6), (.22, .98), (.5, 1), (.78, .75), (.94, .35), (1, 0)],
}


def hoja(D, x, y, a, largo, ancho, forma, color, r):
    """Una hoja con sus dos mitades de distinto tono (están dobladas) y la nervadura."""
    ux, uy, f = math.cos(a), math.sin(a), FORMAS[forma]; p = lambda t, w: (x + ux * t * largo - uy * w * ancho * largo / 2, y + uy * t * largo + ux * w * ancho * largo / 2)
    luz = r.uniform(.9, 1.12); medio = [p(t, 0) for t, _ in f[::-1]]
    for lado, q in ((1, luz * 1.09), (-1, luz * .9)):
        D.polygon([p(t, w * lado) for t, w in f] + medio, fill=tuple(int(min(255, c * q)) for c in color) + (255,))
    if largo > 26: D.line([p(0, 0), p(.92, 0)], fill=tuple(int(min(255, c * luz * 1.28)) for c in color) + (255,), width=max(1, int(largo * .035)))


def tono(color, r, fondo):
    """Color de una hoja: las de atrás, más oscuras; algunas tiran al amarillo."""
    q = r.normal(0, .09); c = np.array(color) * (.62 + .42 * fondo) * np.array([1 + q * 1.3, 1 + q * .5, 1 - q]); return np.clip(c * r.uniform(.88, 1.12), 0, 255)


def ramita(e, r, px):
    """Dibujo de una ramita con hojas que sale de abajo al medio. Se dibuja al triple y se achica."""
    h = e["hoja"]; S = px * 3; im = Image.new("RGBA", (S, S), (0, 0, 0, 0)); D = ImageDraw.Draw(im); m = S / e["tarjeta"]            # píxeles por metro
    palo = tuple(int(c * .55) for c in e["corteza"]["color"]) + (255,); tallos = []
    def tallo(x, y, a, largo, ancho, nivel):
        pasos = 10; pts = [(x, y)]
        for k in range(pasos):
            a += r.normal(0, .05); x += math.cos(a) * largo / pasos; y += math.sin(a) * largo / pasos; pts.append((x, y))
            if nivel and k >= 1: tallo(x, y, a + (1 if k % 2 else -1) * r.uniform(.55, 1.0), largo * (.56 - .036 * k) * r.uniform(.8, 1.15), ancho * .55, nivel - 1)
        D.line(pts, fill=palo, width=max(1, int(ancho)), joint="curve"); tallos.append((pts, a))
    f = h["forma"]
    if f == "escama": return abanico(e, r, px)
    tallo(S / 2, S * .995, -math.pi / 2, S * (.8 if f != "aguja" else .7), S * .009, h.get("ramas", 1))
    todas = []
    for pts, a in tallos:
        for k in range(1, len(pts)):
            (x0, y0), (x1, y1) = pts[k - 1], pts[k]; b = math.atan2(y1 - y0, x1 - x0); L = math.hypot(x1 - x0, y1 - y0)
            for _ in range(max(1, round(h["n"] * L / S / 3.2))):
                t = r.random(); todas.append((x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, b + r.choice([-1, 1]) * r.uniform(.4, 1.25)))
        todas.append((*pts[-1], a))
    r.shuffle(todas)
    for i, (x, y, a) in enumerate(todas):
        l = h["largo"] * m * r.uniform(.65, 1.15)
        if f in ("aguja", "soga"): a += (0 if f == "soga" else r.uniform(-.5, .1) * math.copysign(1, math.sin(a + math.pi / 2)))
        fx, fy = x + math.cos(a) * l, y + math.sin(a) * l
        if not (3 < fx < S - 3 and 3 < fy < S - 3): continue
        if f == "aguja": D.line([(x, y), (fx, fy)], fill=tuple(int(v) for v in tono(h["color"], r, i / len(todas))) + (255,), width=max(2, int(S * .0042))); continue
        hoja(D, x, y, a, l, h["ancho"] * r.uniform(.5, 1), "lanza" if f == "soga" else f, tono(h["color"], r, i / len(todas)), r)
    return im.resize((px, px), Image.LANCZOS)


def abanico(e, r, px):
    """Ramita de ciprés: todo se ramifica en un mismo plano, y las puntas son cordones de escamas verdes."""
    S = px * 3; im = Image.new("RGBA", (S, S), (0, 0, 0, 0)); D = ImageDraw.Draw(im); lineas = []
    def tallo(x, y, a, largo, nivel):
        pasos = (17, 9, 6, 4)[nivel]; pts = [(x, y)]; q = r.uniform(-.03, .03)
        for k in range(pasos):
            a += q + r.normal(0, .035); x += math.cos(a) * largo / pasos; y += math.sin(a) * largo / pasos; pts.append((x, y))
            if nivel < 3 and k >= (1 if nivel else 2): tallo(x, y, a + (1 if k % 2 else -1) * r.uniform(.45, .7), largo * (.46 - .3 * k / pasos) * r.uniform(.8, 1.15), nivel + 1)
        lineas.append((nivel, pts))
    tallo(S / 2, S * .995, -math.pi / 2, S * .84, 0); r.shuffle(lineas)
    for i, (nivel, pts) in enumerate(sorted(lineas, key=lambda q: q[0])):
        c = np.array(e["corteza"]["color"]) * .6 if nivel == 0 else tono(e["hoja"]["color"], r, .3 + .7 * i / len(lineas)); w = S * (.008, .0085, .0085, .0075)[nivel]
        D.line(pts, fill=tuple(int(v) for v in c) + (255,), width=int(w), joint="curve")
        if nivel: D.line([(x - w * .2, y - w * .2) for x, y in pts], fill=tuple(int(min(255, v * 1.22)) for v in c) + (255,), width=max(1, int(w * .35)))
    return im.resize((px, px), Image.LANCZOS)


def mata(e, ramas, r, px):
    """Mata para media distancia: muchas ramitas achicadas, más ralas hacia el borde."""
    im = Image.new("RGBA", (px, px), (0, 0, 0, 0)); t = int(px / e["media"][1]); n = 25
    for k in range(n):
        d = math.sqrt((n - k) / n) * px * .35; a = k * 2.4 + r.uniform(-.3, .3); s = int(t * r.uniform(.8, 1.1))
        q = ramas[k % 2].resize((s, s), Image.LANCZOS).rotate(-math.degrees(a) - 90 + r.uniform(-40, 40), resample=Image.BICUBIC, expand=True); luz = .8 + .32 * k / n
        q = Image.merge("RGBA", [c.point(lambda v: min(255, int(v * luz))) for c in q.split()[:3]] + [q.split()[3]])
        im.alpha_composite(q, (max(0, min(px - q.width, int(px / 2 + math.cos(a) * d - q.width / 2))), max(0, min(px - q.height, int(px / 2 + math.sin(a) * d - q.height / 2)))))
    return im


def atlas(e, r):
    ramas = [ramita(e, r, LADO) for _ in range(2)]; im = Image.new("RGBA", (LADO * 2, LADO * 2))
    for k, q in enumerate(ramas + [mata(e, ramas, r, LADO) for _ in range(2)]): im.paste(q, (k % 2 * LADO, k // 2 * LADO))
    a = np.asarray(im).astype(float); alfa = a[..., 3] / 255
    # Color promedio al pedido, y por detrás de lo transparente el mismo verde: sin eso, de lejos aparece un borde oscuro
    prom = (lineal(a[..., :3]) * alfa[..., None]).sum((0, 1)) / alfa.sum(); col = (lineal(a[..., :3]) * (lineal(e["hoja"]["color"]) / prom)) ** (1 / 2.2) * 255
    fondo, w = col * alfa[..., None], alfa.copy()
    for s in (1, 2, 4, 8, 16, 32):
        for eje in (0, 1):
            fondo = fondo + (np.roll(fondo, s, eje) + np.roll(fondo, -s, eje)) * .5; w = w + (np.roll(w, s, eje) + np.roll(w, -s, eje)) * .5
        fondo /= 4; w /= 4
    fondo = fondo / np.maximum(w, 1e-9)[..., None]; col = np.where(alfa[..., None] > .5, col, fondo)
    print("   hojas: cubren", [round(float((alfa[j * LADO:(j + 1) * LADO, i * LADO:(i + 1) * LADO] > .5).mean()), 2) for j in (0, 1) for i in (0, 1)])
    return Image.fromarray(np.dstack([np.clip(col, 0, 255), a[..., 3]]).astype("uint8"), "RGBA")


def ruido(r, alto, ancho, fx, fy, caida=1.0):
    """Ruido que se repite sin costura; fx y fy, tamaño de la mancha en cada sentido (píxeles)."""
    f = np.fft.fft2(r.normal(size=(alto, ancho))); ky, kx = np.fft.fftfreq(alto)[:, None] * fy, np.fft.fftfreq(ancho)[None] * fx; q = np.sqrt(kx ** 2 + ky ** 2)
    v = np.real(np.fft.ifft2(f / (1 + (q * 3) ** 2) ** caida)); return (v - v.mean()) / v.std()


def corteza(e, r, ancho=256, alto=512):
    c = e["corteza"]; t = c["tipo"]; base = np.array(c["color"], float)
    if t == "grietas":          # tejas alargadas con surcos
        g = np.abs(ruido(r, alto, ancho, 22, 95)); h = np.clip(g * 1.5, 0, 1) * .8 + ruido(r, alto, ancho, 5, 14) * .1
    elif t == "placas":         # pino: placas grandes separadas por surcos oscuros
        g = np.minimum(np.abs(ruido(r, alto, ancho, 40, 90)), np.abs(ruido(r, alto, ancho, 60, 45)) * 1.2); h = np.clip(g * 2.4, 0, 1) + ruido(r, alto, ancho, 7, 8) * .1
    elif t == "fibras":         # ciprés: tiras largas y finas
        h = .55 + ruido(r, alto, ancho, 6, 210) * .2 + ruido(r, alto, ancho, 3, 40) * .1
    elif t == "abedul":         # blanca, con rayitas acostadas oscuras y algunas manchas negras
        h = 1.0 + ruido(r, alto, ancho, 50, 50) * .05 - np.clip(ruido(r, alto, ancho, 30, 3) - 1.1, 0, 1) * .75 - np.clip(ruido(r, alto, ancho, 40, 22) - 1.5, 0, 1) * 1.1
    else:                       # lisa: manchas suaves y rayitas acostadas
        h = .7 + ruido(r, alto, ancho, 60, 60) * .08 - np.clip(ruido(r, alto, ancho, 34, 4) - 1.5, 0, 1) * .5 + ruido(r, alto, ancho, 4, 5) * .04
    luz = (np.roll(h, 1, 1) - np.roll(h, -1, 1)) * .55 + (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * .25; mancha = ruido(r, alto, ancho, 70, 120) * .05
    v = np.clip(.42 + .62 * h, .22, 1.25) * (1 + np.clip(luz, -.35, .35)) * (1 + mancha); col = base * v[..., None] * (1 + ruido(r, alto, ancho, 30, 60)[..., None] * np.array([.03, 0, -.04]))
    col *= (lineal(base) / lineal(np.clip(col, 0, 255)).mean((0, 1))) ** (1 / 2.2); return Image.fromarray(np.clip(col, 0, 255).astype("uint8"), "RGB")


# ---------------------------------------------------------------- archivo
def glb(ruta, mallas, texturas):
    """mallas: {nombre: [(material, vértices, normales, uv, caras, luz)]}. Todo cuantizado (KHR_mesh_quantization), sin compresión."""
    datos, vistas, acc, meshes, nodos = b"", [], [], [], []
    def vista(b, **k):
        nonlocal datos
        datos += b"\0" * (-len(datos) % 4); vistas.append(dict(buffer=0, byteOffset=len(datos), byteLength=len(b)) | k); datos += b; return len(vistas) - 1
    for nombre, partes in mallas.items():
        S = float(max(np.abs(p[1]).max() for p in partes)); prims = []
        for mat, v, n, uv, ca, luz in partes:
            q = np.zeros((len(v), 4), "<i2"); q[:, :3] = np.round(v / S * 32767); m = np.zeros((len(v), 4), "i1"); m[:, :3] = np.round(n * 127); c = np.full((len(v), 4), 255, "u1"); c[:, :3] = np.round(np.clip(luz, 0, 1) * 255)[:, None]
            at = {}
            for clave, b, comp, tipo, norma, x in (("POSITION", q, 5122, "VEC3", True, dict(min=q[:, :3].min(0).tolist(), max=q[:, :3].max(0).tolist())), ("NORMAL", m, 5120, "VEC3", True, {}),
                                                   ("COLOR_0", c, 5121, "VEC4", True, {}), ("TEXCOORD_0", *((np.round(uv * 65535).astype("<u2"), 5123, "VEC2", True) if mat else (uv.astype("<f4"), 5126, "VEC2", False)), {})):
                acc.append(dict(bufferView=vista(b.tobytes(), byteStride=b.strides[0], target=34962), componentType=comp, count=len(v), type=tipo) | (dict(normalized=True) if norma else {}) | x); at[clave] = len(acc) - 1
            acc.append(dict(bufferView=vista(ca.astype("<u2").tobytes(), target=34963), componentType=5123, count=ca.size, type="SCALAR")); prims.append(dict(attributes=at, indices=len(acc) - 1, material=mat))
        nodos.append(dict(mesh=len(meshes), name=nombre, scale=[S] * 3)); meshes.append(dict(primitives=prims))
    imagenes = [dict(mimeType="image/webp", bufferView=vista(b)) for b in texturas]; mate = dict(metallicFactor=0, roughnessFactor=1)
    j = dict(asset=dict(version="2.0", generator="SMA 3D, Tiniebla Studio"), extensionsUsed=["KHR_mesh_quantization", "EXT_texture_webp"], extensionsRequired=["KHR_mesh_quantization", "EXT_texture_webp"],
             scene=0, scenes=[dict(nodes=list(range(len(nodos))))], nodes=nodos, meshes=meshes, accessors=acc, bufferViews=vistas, images=imagenes, samplers=[dict(magFilter=9729, minFilter=9987)],
             textures=[dict(sampler=0, extensions=dict(EXT_texture_webp=dict(source=k))) for k in range(2)],
             materials=[dict(name="corteza", pbrMetallicRoughness=mate | dict(baseColorTexture=dict(index=0))),
                        dict(name="follaje", alphaMode="MASK", alphaCutoff=.5, doubleSided=True, pbrMetallicRoughness=mate | dict(baseColorTexture=dict(index=1)))])
    datos += b"\0" * (-len(datos) % 4); j["buffers"] = [dict(byteLength=len(datos))]
    t = json.dumps(j, separators=(",", ":")).encode(); t += b" " * (-len(t) % 4)
    ruta.write_bytes(struct.pack("<III", 0x46546C67, 2, 28 + len(t) + len(datos)) + struct.pack("<II", len(t), 0x4E4F534A) + t + struct.pack("<II", len(datos), 0x004E4942) + datos)


def webp(im, **k):
    b = io.BytesIO(); im.save(b, "WEBP", method=6, **k); return b.getvalue()


def armar(tipo):
    e = ESPECIES[tipo]; r = np.random.default_rng(e["semilla"]); print(tipo); H = e["alto"]
    T = [webp(corteza(e, r), quality=80), webp(atlas(e, r), quality=e.get("calidad", 70), alpha_quality=e.get("calidad", 70), exact=True)]; mallas = {}
    comun = e
    for k in range(1, e["variantes"] + 1):
        e = comun | comun.get("otras", {}).get(k, {})
        P, padre = (crecer_conifera if "perfil" in e else crecer)(e, r); radio, hijos = grosores(P, padre, e["tronco"]); cuenta = []
        for nivel in ("cerca", "media"):
            c = nivel == "cerca"; w = madera(P, padre, radio, 840 if c else 72, 7 if c else 4, .014 if c else .05, .55)
            _, luz = bulto(w[0], P[radio < .05], H, e["copa"]); f = hojas(e, P, padre, radio, hijos, r, c)
            mallas[f"{nivel}-{k}"] = [(0, *w, np.clip(luz * 1.1, .5, 1)), (1, *f)]; cuenta.append(f"{nivel} {len(w[3])} + {len(f[3])}")
        R = np.abs(mallas[f"cerca-{k}"][1][1][:, [0, 2]]).max(); print(f"   {k}: {len(P)} nodos | triángulos (madera + hojas)", ", ".join(cuenta), "| alto", round(float(mallas[f'cerca-{k}'][1][1][:, 1].max()), 1), "copa", round(float(R), 1))
    ruta = DESTINO / f"{tipo}-real.glb"; glb(ruta, mallas, T); print("  ", ruta.name, round(ruta.stat().st_size / 1e3), "KB | corteza", round(len(T[0]) / 1e3), "hojas", round(len(T[1]) / 1e3))
    return T


if __name__ == "__main__":
    for t in sys.argv[1:] or ESPECIES: armar(t)
