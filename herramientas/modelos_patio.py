"""Muebles del patio de un bar -> app/public/texturas/patio/*.glb, livianos.

    .venv\\Scripts\\python herramientas\\modelos_patio.py [carpeta de los originales]

Barril, mesa, silla, pizarra y cantero salen de modelos CC0 de Poly Haven (ver docs/recursos-gratis.md), que van en datos/crudo/modelos-patio y no se
publican. Acá se les sacan las caras que nunca se ven, se bajan los triángulos (simplificar.mjs, necesita Node) y se corrigen los colores de la foto.
El remate curvo, la tiza de las pizarras y las plantas están hechos por código. Los ubica muebles_pueblo.py y los dibuja app/src/patio.ts;
la versión simple, que se ve de lejos, está en app/src/sueltos.ts.
"""
import json, math, subprocess, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from arboles_realistas import glb, hoja, tono, uno, webp
from arbustos_realistas import tallo
from zona import RAIZ

ORIGEN = Path(sys.argv[1]) if len(sys.argv) > 1 else RAIZ / "datos/crudo/modelos-patio"
DESTINO = RAIZ / "app/public/texturas/patio"
NADA = webp(Image.new("RGB", (4, 4), (90, 100, 60)))
LUZ = np.array([.30, .59, .11])


# ---------------------------------------------------------------- leer y achicar
def leer(nombre):
    """{nodo/material: (vértices, normales, uv, caras)}"""
    d = ORIGEN / nombre; g = json.loads((d / f"{nombre}_1k.gltf").read_text()); b = (d / f"{nombre}.bin").read_bytes(); sal = {}
    def dato(i):
        a = g["accessors"][i]; v = g["bufferViews"][a["bufferView"]]; k = dict(VEC3=3, VEC2=2, SCALAR=1)[a["type"]]
        return np.frombuffer(b, {5126: "<f4", 5123: "<u2", 5125: "<u4"}[a["componentType"]], a["count"] * k, v.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, k)
    for nodo in g["nodes"]:
        for p in g["meshes"][nodo["mesh"]]["primitives"]:
            q = p["attributes"]; sal[nodo["name"] + "/" + g["materials"][p["material"]]["name"]] = (dato(q["POSITION"]).astype(float), dato(q["NORMAL"]).astype(float), dato(q["TEXCOORD_0"]).astype(float), dato(p["indices"]).reshape(-1, 3).astype(int))
    return sal


def foto(nombre, cual, lado): return Image.open(ORIGEN / nombre / "textures" / f"{nombre}_{cual}diff_1k.jpg").convert("RGB").resize((lado, lado), Image.LANCZOS)


def sumar(*l):
    v, n, u, c, b = [], [], [], [], 0
    for q in l: v.append(q[0]); n.append(q[1]); u.append(q[2]); c.append(q[3] + b); b += len(q[0])
    return np.vstack(v), np.vstack(n), np.vstack(u), np.vstack(c)


def limpia(m):
    k, i = np.unique(m[3], return_inverse=True); return m[0][k], m[1][k], m[2][k], i.reshape(-1, 3)


def achicar(m, n):
    v, no, uv, c = limpia(m)
    r = json.loads(subprocess.run(["node", str(Path(__file__).parent / "simplificar.mjs")], input=json.dumps(dict(v=np.round(v, 6).ravel().tolist(), a=np.round(np.c_[no, uv], 5).ravel().tolist(), i=c.ravel().tolist(), n=n)), capture_output=True, text=True, check=True).stdout)
    s = limpia((v, no, uv, np.array(r["i"]).reshape(-1, 3))); print("     ", len(c), "->", len(s[3]), "triángulos, error", round(r["error"], 4)); return s


def caras(m): v = m[0][m[3]]; return v.mean(1), uno(np.cross(v[:, 1] - v[:, 0], v[:, 2] - v[:, 0]) + 1e-12)
def sin(m, saca): return m[0], m[1], m[2], m[3][~saca]
def mover(m, k=1., d=(0, 0, 0)): return m[0] * k + d, m[1], m[2], m[3]
def en_atlas(m, x, y, w, h): return m[0], m[1], np.clip(m[2], .001, .999) * [w, h] + [x, y], m[3]
def parte(m, mat=0, luz=None): return mat, m[0], uno(m[1]), m[2], m[3], np.ones(len(m[0])) if luz is None else luz


def guardar(nombre, mallas, imagen, calada=None, calidad=80):
    ruta = DESTINO / f"{nombre}.glb"; glb(ruta, mallas, [webp(imagen, quality=calidad) if imagen else NADA, webp(calada, quality=74, alpha_quality=80, exact=True) if calada else NADA])
    print("  ", ruta.name, round(ruta.stat().st_size / 1e3), "KB |", {k: sum(len(p[4]) for p in q) for k, q in mallas.items()})


# ---------------------------------------------------------------- los bajados
def barril():
    d = leer("wine_barrel_01"); q = d["wine_barrel_01/wine_barrel_01"]; c, n = caras(q); r = np.hypot(c[:, 0], c[:, 2]); hacia = (n[:, 0] * c[:, 0] + n[:, 2] * c[:, 2]) / r
    fuera = sin(q, ((hacia < -.35) & (c[:, 1] < .82)) | (c[:, 1] < .003)); u = fuera[2][fuera[3]].mean(1); es_aro = ((u[:, 0] > .863) & (u[:, 1] < .745)) | ((u[:, 0] > .863) & (u[:, 0] < .93) & (u[:, 1] < .93))
    aros = achicar(sin(fuera, ~es_aro), 1100); aros = (aros[0] + np.c_[aros[0][:, 0], np.zeros(len(aros[0])), aros[0][:, 2]] / np.hypot(aros[0][:, 0], aros[0][:, 2])[:, None] * .004, *aros[1:])      # apenas salidos: que las duelas simplificadas no los atraviesen
    cuerpo = sumar(achicar(sin(fuera, es_aro), 2300), aros); t = d["wine_barrel_01_Lid/wine_barrel_01"]
    tapa = sin(t, caras(t)[1][:, 1] < .5); tapon = achicar(d["wine_barrel_01_bung/wine_barrel_01"], 40)
    m = mover(sumar(cuerpo, tapa, tapon), 1.06)
    im = foto("wine_barrel_01", "", 1024); a = np.asarray(im).astype(float) / 255; y, x = np.mgrid[0:1024, 0:1024] / 1024; l = (a @ LUZ)[..., None]
    aro = ((x > .863) & (y < .745)) | ((x > .863) & (x < .93) & (y > .73) & (y < .93)); madera = np.clip(l * np.array([1.38, .92, .68]) * .52 + a * np.array([1.06, .80, .66]) * .52, 0, 1); madera = madera * .68 + (madera @ LUZ)[..., None] * .30   # marrón rojizo
    a = np.where(aro[..., None], l * np.array([.50, .49, .50]), madera); guardar("barril", dict(barril=[parte(m)]), Image.fromarray((np.clip(a, 0, 1) * 255).astype("uint8")).resize((768, 768), Image.LANCZOS))


def derecha(m):
    """La silla viene girada: se la endereza, centrada y con el respaldo hacia +z (el que se sienta mira a -z)."""
    def girar(g): c, s = math.cos(g), math.sin(g); R = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]); return m[0] @ R.T, m[1] @ R.T
    v, n = min((girar(math.radians(q / 4)) for q in range(-120, 121)), key=lambda q: np.prod(np.ptp(q[0][:, [0, 2]], 0)))
    if v[v[:, 1] > .7][:, 2].mean() < v[v[:, 1] < .5][:, 2].mean(): v, n = v * [-1, 1, -1], n * [-1, 1, -1]
    medio = (v.min(0) + v.max(0)) / 2; return v - [medio[0], v[:, 1].min(), medio[2]], n, m[2], m[3]


def mesa():
    s = "outdoor_table_chair_set_01"; d = leer(s); im = Image.new("RGB", (1024, 512)); im.paste(foto(s, "table_", 512), (0, 0)); im.paste(foto(s, "chair_", 512), (512, 0))
    a = np.asarray(im).astype(float) / 255; l = (a @ LUZ)[..., None]; color = np.ptp(a, axis=2)[..., None] > .12; a = np.where(color, (a * .58 + l * .42) * [1.0, .97, .95], a * .62)     # la madera, menos naranja; los herrajes, oscuros
    m = d[f"{s}_table/{s}_table"]; m = achicar((m[0] - [(m[0][:, 0].min() + m[0][:, 0].max()) / 2, 0, (m[0][:, 2].min() + m[0][:, 2].max()) / 2], *m[1:]), 1100); silla = achicar(derecha(d[f"{s}_chair_02/{s}_chair"]), 1300)
    print("      silla", np.round(np.ptp(silla[0], 0), 2), "mesa", np.round(np.ptp(m[0], 0), 2))
    guardar("mesa", dict(mesa=[parte(en_atlas(m, 0, 0, .5, 1))], silla=[parte(en_atlas(silla, .5, 0, .5, 1))]), Image.fromarray((np.clip(a, 0, 1) * 255).astype("uint8")))


def tizas(r, ancho, alto, fondo, tinta):
    """Garabatos que parecen un menú y no dicen nada."""
    k = 3; im = Image.new("RGB", (ancho * k, alto * k), fondo); nube = Image.new("L", (ancho // 16, alto // 16)); nube.putdata([int(v) for v in np.clip(r.normal(60, 45, (ancho // 16) * (alto // 16)), 0, 255)])
    im = Image.composite(Image.new("RGB", im.size, tuple(int(f * .86 + t * .14) for f, t in zip(fondo, tinta[0]))), im, nube.resize(im.size, Image.BICUBIC).filter(ImageFilter.GaussianBlur(20))); D = ImageDraw.Draw(im); W, H = im.size
    def renglon(x0, x1, y, h, color, g):
        x = x0
        while x < x1:
            n = int(r.integers(3, 8)); p = []      # una "palabra": una onda irregular de lápiz
            for i in range(n * 4): p.append((x + i * h * .17, y - abs(math.sin(i * 1.45 + r.uniform(-.4, .4))) * h * (r.uniform(.45, .62) if r.random() < .84 else 1)))
            p = [q for q in p if q[0] < x1]
            if len(p) > 3: D.line(p, fill=color, width=g, joint="curve")
            x += n * 4 * h * .17 + h * .55
    renglon(W * .22, W * .78, H * .13, H * .055, tinta[0], 9); D.line([(W * .2 + i * W * .03, H * .165 + math.sin(i) * 5) for i in range(21)], fill=tinta[1], width=7)
    y = .25
    for i in range(7):
        renglon(W * .12, W * r.uniform(.5, .68), H * y, H * .032, tinta[0], 6); renglon(W * .78, W * .9, H * y, H * .032, tinta[1 + i % 2], 6); y += .072
    c = (W * .5, H * .86); D.arc([c[0] - W * .11, c[1] - H * .06, c[0] + W * .11, c[1] + H * .06], 10, 330, fill=tinta[2], width=9)      # un firulete al pie
    for s in (-1, 1): D.line([(c[0] + s * (W * .15 + i * W * .011), c[1] + math.sin(i * .9) * H * .018) for i in range(18)], fill=tinta[1], width=7)
    mota = r.normal(0, 7, (alto * k // 3, ancho * k // 3, 1)); a = np.asarray(im.resize((ancho, alto), Image.LANCZOS)).astype(float) + mota[:alto, :ancho]; return Image.fromarray(np.clip(a, 0, 255).astype("uint8"))


def pizarra():
    s = "standing_chalkboard_01"; d = leer(s); r = np.random.default_rng(11); im = Image.new("RGB", (1024, 512)); im.paste(foto(s, "frame_", 512), (0, 0))
    im.paste(tizas(r, 256, 512, (30, 33, 32), ((226, 224, 214), (214, 190, 120), (170, 200, 206))), (512, 0)); im.paste(tizas(r, 256, 512, (226, 223, 212), ((52, 58, 66), (150, 62, 48), (56, 92, 120))), (768, 0))
    marco = d[f"{s}/{s}_frame"]; t = d[f"{s}/{s}_board"]; v, n = t[0], t[1]; x0, x1, y0, y1 = v[:, 0].min(), v[:, 0].max(), v[:, 1].min(), v[:, 1].max(); mx = (marco[0][:, 0].min() + marco[0][:, 0].max()) / 2; alto = marco[0][:, 1].max(); medio = (np.ptp(marco[0][:, 0]) / 2) - .012
    marco = achicar(marco, 900); mallas = {}
    for cual, x in (("negra", .5), ("blanca", .75)):
        U = lambda px, py, sent: np.c_[x + .25 * np.clip(.01 + .98 * ((px - x0) / (x1 - x0) if sent > 0 else (x1 - px) / (x1 - x0)), .005, .995), np.clip(.01 + .98 * (y1 - py) / (y1 - y0), .005, .995)]
        tabla = (v, n, np.vstack([U(p[:1], p[1:2], q[2]) for p, q in zip(v, n)]), t[3]); remates = []
        for z in (1, -1):                       # el remate curvo de cada hoja: medio óvalo de tabla con su aro de madera, inclinado como la hoja
            f = v[(n[:, 2] * z > .1)]; arr, aba = f[f[:, 1] > 1][0], f[f[:, 1] < 1][0]; cae = (arr[2] - aba[2]) / (arr[1] - aba[1]); base = alto - .012; zb = arr[2] + cae * (base - arr[1]); g = np.linspace(0, math.pi, 15); R = medio; A = .27
            P = lambda k, y, prof: np.c_[mx + np.cos(g) * R * k, base + np.sin(g) * A * y, zb + cae * np.sin(g) * A * y - z * prof]
            normal = np.array([0, -cae * z, z]); normal /= np.linalg.norm(normal)
            def cinta(a, b, no, uv):
                k = len(a); c = np.array([[(i, i + 1, k + i + 1), (i, k + i + 1, k + i)] for i in range(k - 1)]).reshape(-1, 3); q = (np.vstack([a, b]), np.vstack([no, no]) if np.ndim(no) > 1 else np.tile(no, (2 * k, 1)), uv, c); m_ = caras(q)[1]; return q if (m_ * q[1][c[:, 0]]).sum() > 0 else (*q[:3], c[:, ::-1])
            veta = lambda ancho, a0: np.vstack([np.c_[np.full(15, .07 + a0), .3 + g / math.pi * .55], np.c_[np.full(15, .07 + a0 + ancho), .3 + g / math.pi * .55]]) * [.5, 1]
            fuera, dentro, atras = P(1, 1, -.012), P(.87, .80, -.012), P(1, 1, .03); luna = P(.87, .80, 0); radial = uno(np.c_[np.cos(g) / R, np.sin(g) / A, np.zeros(15)])
            piso = luna * 1.; piso[:, 1] = base; piso[:, 2] = zb
            remates += [cinta(fuera, dentro, normal, veta(.03, 0)), cinta(fuera, atras, radial, veta(.03, .045)), cinta(dentro, luna, -radial, veta(.012, .02)),
                        cinta(luna, piso, normal, np.vstack([np.c_[x + .02 + .21 * (.5 + np.cos(g) * .45), .075 - np.sin(g) * .06], np.c_[x + .02 + .21 * (.5 + np.cos(g) * .45), np.full(15, .076)]]))]
            nuca = P(1, 1, .03); llano = nuca * 1.; llano[:, 1] = base; llano[:, 2] = zb - z * .03; remates.append(cinta(nuca, llano, -normal, veta(.05, 0)))
        m = sumar(en_atlas(marco, 0, 0, .5, 1), tabla, *remates); mallas[cual] = [parte(mover((m[0] - [mx, 0, 0], *m[1:]), .84))]
    print("      alto", round(max(p[0][1][:, 1].max() for p in mallas.values()), 2)); guardar("pizarra", mallas, im)


def cantero():
    m = leer("planter_box_02")["planter_box_02/planter_box_02"]; c, n = caras(m); dentro = (np.abs(c[:, 0]) < .56) & (np.abs(c[:, 2]) < .17) & (c[:, 1] < .30); m = achicar(sin(m, dentro | (c[:, 1] < .004)), 2400)
    a = np.asarray(foto("planter_box_02", "", 1024)).astype(float) / 255; l = (a @ LUZ)[..., None]; madera = np.clip((np.ptp(a, axis=2)[..., None] - .035) / .05, 0, 1); y = np.clip(.30 + l * 1.55, 0, 1.15)
    a = a * (1 - madera) + madera * np.array([.74, .54, .33]) * y                   # la madera, a miel; tierra y tornillos quedan
    guardar("cantero", dict(cantero=[parte(m)]), Image.fromarray((np.clip(a, 0, 1) * 255).astype("uint8")).resize((768, 768), Image.LANCZOS))


# ---------------------------------------------------------------- plantas
def plantas():
    """Una sola imagen de cuatro casillas: ramita de boj, pared de hojas de boj (tapa todo), ramita de la planta del barril y otra con flores."""
    r = np.random.default_rng(3); L, S = 256, 1024; atlas = Image.new("RGBA", (L * 4, L), (0, 0, 0, 0)); boj, clara = (68, 90, 45), (90, 114, 58)
    def ramita(color, largo, ancho, forma, flores=False):
        im = Image.new("RGBA", (S, S), (0, 0, 0, 0)); D = ImageDraw.Draw(im); guia = tallo(r, S / 2, S * .99, -math.pi / 2, S * .84, 12); ejes = [guia] + [tallo(r, *guia[k][:2], guia[k][2] + (1 if k % 2 else -1) * r.uniform(.5, 1), S * (.5 - .03 * k), 7) for k in range(1, 10)]; todas = []
        for q in ejes:
            D.line([p[:2] for p in q], fill=(96, 82, 50, 255), width=8)
            for p in q[1:]: todas += [(p[0], p[1], p[2] + s * r.uniform(.4, 1.2)) for s in (1, -1)]
            todas.append(q[-1])
        r.shuffle(todas)
        for i, (x, y, a) in enumerate(todas):
            l = S * largo * r.uniform(.8, 1.2)
            if S * .02 < x + math.cos(a) * l < S * .98 and y + math.sin(a) * l > S * .02: hoja(D, x, y, a, l, ancho, forma, tono(color, r, i / len(todas)), r)
        if flores:
            for q in ejes[1:]:
                x, y = q[-1][:2]; w = S * .032
                for b in range(5): u, v = x + math.cos(b * 1.257) * w * .8, y + math.sin(b * 1.257) * w * .8; D.ellipse([u - w * .6, v - w * .6, u + w * .6, v + w * .6], fill=(206, 66, 62, 255))
                D.ellipse([x - w * .3, y - w * .3, x + w * .3, y + w * .3], fill=(238, 204, 96, 255))
        return im
    pared = Image.new("RGBA", (S, S), (34, 48, 22, 255)); D = ImageDraw.Draw(pared)
    for i in range(1500): hoja(D, r.uniform(-60, S + 60), r.uniform(-60, S + 60), r.uniform(0, 6.3), S * .075 * r.uniform(.8, 1.2), .6, "redonda", tono(boj, r, i / 1500), r)
    for k, im in enumerate((ramita(boj, .10, .62, "redonda"), pared, ramita(clara, .17, .46, "ovada"), ramita(clara, .13, .5, "ovada", True))):
        a = np.asarray(im.resize((L, L), Image.LANCZOS)).astype(float); fondo = np.array(boj if k < 2 else clara) * .7; w = a[..., 3:] / 255; atlas.paste(Image.fromarray(np.dstack([np.where(w > .25, a[..., :3], fondo), a[..., 3]]).astype("uint8"), "RGBA"), (k * L, 0))

    class Mata:
        def __init__(s): s.v, s.n, s.u, s.c, s.l = [], [], [], [], []
        def poner(s, v, n, u, c, l): b = sum(map(len, s.v)); s.v.append(np.array(v, float)); s.n.append(np.array(n, float)); s.u.append(np.array(u, float)); s.c.append(np.array(c) + b); s.l.append(np.array(l, float))
        def tarjeta(s, base, d, lado, largo, ancho, casilla, n, luz, cae=0., partes=1):
            v, u = [], []; e = (casilla + .015) / 4, (casilla + .985) / 4; e = e if r.random() < .5 else e[::-1]
            for k in range(partes + 1):
                t = k / partes; p = base + d * largo * t - np.array([0, cae * largo * t * t, 0])
                for z in (0, 1): v.append(p + lado * ancho * (z - .5)); u.append((e[z], .99 - .98 * t))
            s.poner(v, np.tile(uno(n), (len(v), 1)), u, [q for k in range(partes) for q in ((2 * k, 2 * k + 1, 2 * k + 3), (2 * k, 2 * k + 3, 2 * k + 2))], np.full(len(v), luz) * np.linspace(.86, 1.04, len(v)))
        def lista(s): return [(1, np.vstack(s.v), uno(np.vstack(s.n)), np.vstack(s.u), np.vstack(s.c), np.concatenate(s.l))]

    # Boj recortado de 1 m de largo: un cuerpo macizo de esquinas redondeadas, cubierto de ramitas casi al ras. Las puntas se tapan con el de al lado.
    H, A, seto = .46, .23, Mata(); corte = np.array([(-A, 0), (-A - .012, .12), (-A - .008, .30), (-A + .035, H - .05), (-A + .09, H), (0, H + .012), (A - .09, H), (A - .035, H - .05), (A + .008, .30), (A + .012, .12), (A, 0)]); dz, dy = np.gradient(corte[:, 0]), np.gradient(corte[:, 1]); no = np.c_[-dy, dz]; largo_ = np.r_[0, np.cumsum(np.hypot(*np.diff(corte, axis=0).T))]
    for i in range(4):
        x0, x1 = -.5 + i / 4, -.25 + i / 4
        for k in range(len(corte) - 1):
            v = [(x0, corte[k][1], corte[k][0]), (x1, corte[k][1], corte[k][0]), (x1, corte[k + 1][1], corte[k + 1][0]), (x0, corte[k + 1][1], corte[k + 1][0])]; w = (largo_[[k, k + 1]] * 2) % 1; w = w if w[1] > w[0] else np.array([.4, .9])
            n = [(0, no[j][1], no[j][0]) for j in (k, k, k + 1, k + 1)]
            seto.poner(v, n, [(.255 + (i % 2) * .12, w[0]), (.375 + (i % 2) * .12, w[0]), (.375 + (i % 2) * .12, w[1]), (.255 + (i % 2) * .12, w[1])], [(0, 1, 2), (0, 2, 3)], [.42 + .4 * q[1] / H for q in v])
    for x in (-.5, .5):              # y las dos tapas
        v = [(x, 0.2, 0)] + [(x, y, z) for z, y in corte]; seto.poner(v, [(np.sign(x), .1, 0)] * len(v), [(.375 + z * .45, .5 - y) for _, y, z in v], [(0, k + 1, k + 2) if x < 0 else (0, k + 2, k + 1) for k in range(len(corte) - 1)], [.42 + .4 * q[1] / H for q in v])
    total = largo_[-1]
    for k in range(330):
        s_ = (k % 22 + r.random()) / 22 * total; x = -.5 + (k // 22 + r.random()) / 15; j = min(len(corte) - 2, int(np.searchsorted(largo_, s_, "right") - 1)); f = (s_ - largo_[j]) / (largo_[j + 1] - largo_[j]); z, y = corte[j] * (1 - f) + corte[j + 1] * f; t = corte[j + 1] - corte[j]; n = uno(np.array([0, t[0], -t[1]]))
        d = uno(uno(np.cross(n, r.normal(size=3))) + n * r.uniform(.15, .55)); T = r.uniform(.105, .15); luz = (.62 + .38 * y / H) * r.uniform(.85, 1.1); seto.tarjeta(np.array([x, y, z]) - d * T * .5 + n * .012, d, uno(np.cross(d, n)), T, T, 0, uno(n + [0, .3, 0]), min(1, luz))
    for k in range(52):              # las puntas también llevan ramitas; entre tramo y tramo quedan adentro
        x = -.5 if k % 2 else .5; n = np.array([np.sign(x), 0, 0]); d = uno(uno(np.cross(n, r.normal(size=3))) + n * r.uniform(.1, .4)); T = r.uniform(.105, .15); y = r.uniform(.03, H - .03)
        seto.tarjeta(np.array([x, y, r.uniform(-A + .03, A - .03)]) - d * T * .5 + n * .01, d, uno(np.cross(d, n)), T, T, 0, uno(n + [0, .3, 0]), min(1, (.62 + .38 * y / H) * r.uniform(.85, 1.1)))
    # Planta de arriba del barril: sale de una maceta baja y cae por los bordes
    def maceta(casilla, n, alto, cae):
        p = Mata()
        for k in range(n):
            a = k * 2.39996; q = math.sqrt((k + .5) / n); f = np.array([math.cos(a), 0, math.sin(a)]); d = uno(f * (.15 + 1.25 * q) + [0, 1.05 - .55 * q, 0]); T = alto * r.uniform(.85, 1.15); p.tarjeta(f * .10 * q, d, uno(np.cross(d, [0, 1, 0]) + r.normal(0, .25, 3)), T, T * .85, casilla, uno(f * q + [0, .8, 0]), r.uniform(.5, .7) + .32 * q, cae * q, 3)
        return p.lista()
    guardar("plantas", {"seto": seto.lista(), "mata": maceta(2, 46, .27, .6), "flor": maceta(3, 46, .25, .45)}, None, atlas)


if __name__ == "__main__":
    DESTINO.mkdir(parents=True, exist_ok=True)
    for f in (barril, mesa, pizarra, cantero, plantas): print(f.__name__); f()
