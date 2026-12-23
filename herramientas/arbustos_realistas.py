"""Arbustos y yuyos con ramas y hojas, hechos por código -> app/public/texturas/maleza-real.glb

    .venv\\Scripts\\python herramientas\\arbustos_realistas.py

La misma técnica que arboles_realistas.py, sin nada bajado, pero todo comparte una sola imagen: arriba las ramitas de cerca, abajo las
matas de lejos y, en una franja, la corteza de los tallos. Cada planta mide 1 de alto y el radio `ancho` de MODELOS en app/src/maleza.ts;
trae dos nodos, <nombre>-cerca y <nombre>-lejos. El color de vértice es la sombra propia: más oscuro adentro y abajo.
"""
import io, math, sys
import numpy as np
from PIL import Image, ImageDraw
from arboles_realistas import cano, glb, hoja, lineal, ruido, tono, uno, webp
from zona import RAIZ

DESTINO = RAIZ / "app" / "public" / "texturas" / "maleza-real.glb"
L = 512                         # píxeles de cada dibujo; se hacen al triple y se achican
S = L * 3
FRANJA = 56                     # ancho de la corteza, a la derecha del dibujo del helecho
CASILLA = dict(mosqueta=(0, 0), radal=(1, 0), retama=(2, 0), coiron=(3, 0), mosqueta_mata=(0, 1), radal_mata=(1, 1), retama_mata=(2, 1), helecho=(3, 1))
COLOR = dict(mosqueta=(90, 104, 60), radal=(84, 98, 62), retama=(88, 104, 60), coiron=(134, 124, 86), helecho=(80, 100, 56))
arriba = np.array([0, 1., 0])


# ---------------------------------------------------------------- dibujos
def lienzo():
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0)); return im, ImageDraw.Draw(im)


def tallo(r, x, y, a, largo, pasos=12, curva=0., tiembla=.05):
    p = [(x, y, a)]
    for _ in range(pasos): a += curva / pasos + r.normal(0, tiembla); x += math.cos(a) * largo / pasos; y += math.sin(a) * largo / pasos; p.append((x, y, a))
    return p


def raya(D, p, ancho, color): D.line([q[:2] for q in p], fill=tuple(int(c) for c in color) + (255,), width=max(2, int(ancho)), joint="curve")
def entra(x, y, m=.02): return S * m < x < S * (1 - m) and S * m < y < S * (1 - m)


def mosqueta(r):
    """Hojas compuestas de siete hojitas a los lados de la rama, y algunos frutos chicos en las puntas."""
    im, D = lienzo(); palo = np.array((116, 74, 52)); compuestas, frutos = [], []; guia = tallo(r, S / 2, S * .995, -math.pi / 2, S * .86, 14); raya(D, guia, S * .010, palo)
    for k, (x, y, a) in enumerate(guia[1:-1], 1):
        if k % 2:
            ramita = tallo(r, x, y, a + (1 if k % 4 == 1 else -1) * r.uniform(.6, 1), S * (.40 - .018 * k), 7); raya(D, ramita, S * .006, palo)
            compuestas += [(q[0], q[1], q[2] + (1 if i % 2 else -1) * r.uniform(.5, 1.1)) for i, q in enumerate(ramita[1:])] + [ramita[-1]]; frutos.append(ramita[-1])
        compuestas.append((x, y, a + r.choice([-1, 1]) * r.uniform(.7, 1.3)))
    compuestas.append(guia[-1]); r.shuffle(compuestas)
    for i, (x, y, a) in enumerate(compuestas):
        eje = tallo(r, x, y, a, S * r.uniform(.10, .135), 4, r.uniform(-.4, .4), .02); raya(D, eje, S * .003, (104, 116, 60)); c = tono(COLOR["mosqueta"], r, i / len(compuestas))
        for k, (u, v, b) in enumerate(eje[1:], 1):
            for lado in ((1, -1) if k < 4 else (0,)):
                if entra(u, v, .05): hoja(D, u, v, b + lado * 1.05, S * .046 * r.uniform(.85, 1.15), .62, "ovada", c * r.uniform(.93, 1.07), r)
    for x, y, a in frutos[::2]:
        for q in (-.5, .45):
            b = -math.pi / 2 + q + r.normal(0, .3); l = S * .034; u, v = x + math.cos(b) * l, y + math.sin(b) * l; D.line([(x, y), (u, v)], fill=(120, 96, 50, 255), width=5)
            w = S * .0125; D.ellipse([u - w, v - w * 1.3, u + w, v + w * 1.3], fill=(168, 40, 22, 255)); D.ellipse([u - w * .5, v - w * .8, u, v - w * .1], fill=(214, 92, 58, 255))
    return im


def radal(r):
    """Hojas grandes y duras, de borde ondulado, alternas alrededor de la rama."""
    im, D = lienzo(); palo = (104, 78, 56); todas = []; guia = tallo(r, S / 2, S * .995, -math.pi / 2, S * .82, 12); raya(D, guia, S * .012, palo); ramas = [guia]
    for k in range(2, 10, 2):
        x, y, a = guia[k]; q = tallo(r, x, y, a + (1 if k % 4 else -1) * r.uniform(.6, .95), S * (.42 - .02 * k), 7); raya(D, q, S * .007, palo); ramas.append(q)
    for q in ramas:
        for k, (x, y, a) in enumerate(q[1:], 1): todas += [(x, y, a + s * r.uniform(.5, 1.25)) for s in ((1, -1) if r.random() < .75 else (1 if k % 2 else -1,))]
        todas += [(*q[-1][:2], q[-1][2] + s) for s in (-.4, .1, .5)]
    r.shuffle(todas)
    for i, (x, y, a) in enumerate(todas):
        l = S * r.uniform(.088, .13)
        if entra(x + math.cos(a) * l, y + math.sin(a) * l): hoja(D, x, y, a, l, r.uniform(.52, .72), "redonda", tono(COLOR["radal"], r, i / len(todas)), r)
    return im


def retama(r, varas=30, abre=.42):
    """Varas verdes finas, casi sin hojas, con flores amarillas del medio para arriba."""
    im, D = lienzo(); flores = []
    for k in range(varas):
        q = r.uniform(-1, 1); a = -math.pi / 2 + q * abre; largo = S * r.uniform(.62, .95) * (1 - .15 * abs(q)); p = tallo(r, S / 2 + q * S * .10, S * .995, a, largo, 14, -q * .15, .03); c = tono(COLOR["retama"], r, k / varas); raya(D, p, S * .0062, c)
        for i, (x, y, b) in enumerate(p[3:], 3):
            if r.random() < .8:
                w = tallo(r, x, y, b + r.choice([-1, 1]) * r.uniform(.2, .45), S * r.uniform(.08, .2), 4, 0, .04); raya(D, w, S * .0045, c * r.uniform(.9, 1.2))
                if entra(*w[-1][:2], .04): hoja(D, *w[2], S * .024, .4, "lanza", c * 1.1, r)
            if i > 6 and r.random() < .30: flores.append((x, y))
    for x, y in flores:
        if not entra(x, y, .05): continue
        w = S * .0115 * r.uniform(.8, 1.15); c = np.array((224, 184, 36)) * r.uniform(.86, 1.06); a = r.uniform(0, 6.3)
        for b, z in ((a, .8), (a + 2.2, 1), (a + 4.1, .92)): u, v = x + math.cos(b) * w * .7, y + math.sin(b) * w * .7; D.ellipse([u - w * .8, v - w * .8, u + w * .8, v + w * .8], fill=tuple(int(q) for q in c * z) + (255,))
    return im


def coiron(r, briznas=125):
    """Mata de briznas finas que se abren en arco: las de atrás más oscuras, y secas las de afuera."""
    im, D = lienzo()
    for k in range(briznas):
        q = r.normal(0, .42); q = float(np.clip(q, -1.1, 1.1)); f = k / briznas; p = tallo(r, S / 2 + q * S * .09 + r.normal(0, S * .012), S * .998, -math.pi / 2 + q * .55, S * r.uniform(.55, .97) * (1 - .22 * abs(q)), 14, q * r.uniform(.5, 1.5), .012)
        p = [v for v in p if entra(v[0], v[1], .008) or v[1] > S * .9]; c = np.array(COLOR["coiron"]) * (.5 + .55 * f) * r.uniform(.85, 1.12); c = c * (np.array([.74, .95, .66]) if r.random() < .34 else np.array([1.04, 1, .94])); w = S * r.uniform(.0052, .0078)
        for i in range(len(p) - 1): raya(D, p[i:i + 2], w * (1 - .6 * i / 14), np.clip(c * (.55 + .6 * i / 14), 0, 255))
    return im


def helecho(r):
    """Dos frondas lado a lado, en lo que deja libre la franja de la corteza."""
    im, D = lienzo(); ancho = (S - FRANJA * 3) / 2
    for k in range(2):
        eje = tallo(r, ancho * (k + .5), S * .995, -math.pi / 2, S * .96, 34, r.uniform(-.1, .1), .008); raya(D, eje, S * .008, (112, 104, 58))
        for i, (x, y, a) in enumerate(eje[2:], 2):
            t = i / 34; l = ancho * .47 * min(1, t * 5) * (1 - t) ** .62 + S * .008
            for lado in (1, -1): hoja(D, x, y, a + lado * (1.22 - .35 * t) + r.normal(0, .05), l * r.uniform(.9, 1.05), .3, "lanza", tono(COLOR["helecho"], r, .5 + .5 * r.random()), r)
    return im


def mata(ramas, r, veces=2.3, n=30, parada=False):
    """Lo mismo visto de lejos: muchas ramitas achicadas; `parada`, todas para arriba."""
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0)); t = int(S / veces)
    for k in range(n):
        f = k / n; s = int(t * r.uniform(.85, 1.15)); luz = .74 + .34 * f
        if parada: x, y, giro = S * (.5 + .52 * ((k * .618) % 1 - .5)), S * (.30 + .42 * f), r.uniform(-18, 18)
        else: a = k * 2.4; d = math.sqrt(1 - f) * S * .34; x, y = S / 2 + math.cos(a) * d, S / 2 + math.sin(a) * d; giro = -math.degrees(a) - 90 + r.uniform(-40, 40)
        q = ramas[k % len(ramas)].resize((s, s), Image.LANCZOS).rotate(giro, resample=Image.BICUBIC, expand=True)
        q = Image.merge("RGBA", [c.point(lambda v: min(255, int(v * luz))) for c in q.split()[:3]] + [q.split()[3]])
        im.alpha_composite(q, (int(np.clip(x - q.width / 2, 0, S - q.width)), int(np.clip(y - q.height / 2, 0, S - q.height))))
    return im


def pareja(im, color, flores=False):
    """Color promedio al pedido, y por detrás de lo transparente el mismo color: sin eso, de lejos aparece un borde oscuro."""
    a = np.asarray(im.resize((L, L), Image.LANCZOS)).astype(float); alfa = a[..., 3] / 255; prom = (lineal(a[..., :3]) * alfa[..., None]).sum((0, 1)) / alfa.sum()
    col = (lineal(a[..., :3]) * (lineal(color).mean() / prom.mean() if flores else lineal(color) / prom)) ** (1 / 2.2) * 255; fondo, w = col * alfa[..., None], alfa.copy()
    for s in (1, 2, 4, 8, 16, 32):
        for eje in (0, 1): fondo = fondo + (np.roll(fondo, s, eje) + np.roll(fondo, -s, eje)) * .5; w = w + (np.roll(w, s, eje) + np.roll(w, -s, eje)) * .5
        fondo /= 4; w /= 4
    return np.dstack([np.clip(np.where(alfa[..., None] > .5, col, fondo / np.maximum(w, 1e-9)[..., None]), 0, 255), a[..., 3]]), float((alfa > .5).mean())


def atlas(r):
    m, d, t = mosqueta(r), radal(r), retama(r); D = dict(mosqueta=m, radal=d, retama=t, coiron=coiron(r), helecho=helecho(r), mosqueta_mata=mata([m, mosqueta(r)], r), radal_mata=mata([d, radal(r)], r), retama_mata=mata([t], r, 1.75, 16, True))
    todo = np.zeros((L * 2, L * 4, 4))
    for n, (i, j) in CASILLA.items(): todo[j * L:(j + 1) * L, i * L:(i + 1) * L], q = pareja(D[n], COLOR[n.split("_")[0]], "retama" in n); print("  ", n, "cubre", round(q, 2))
    for k, c in enumerate(((108, 80, 60), (92, 106, 58))):   # corteza: parda arriba, verde (retama) abajo
        v = 1 + .16 * ruido(r, L // 2, FRANJA, 5, 60) + .06 * ruido(r, L // 2, FRANJA, 3, 6); todo[L + k * L // 2:L + (k + 1) * L // 2, -FRANJA:] = np.dstack([np.clip(np.array(c) * v[..., None], 0, 255), np.full(v.shape, 255)])
    return Image.fromarray(todo.astype("uint8"), "RGBA")


# ---------------------------------------------------------------- formas
class Forma:
    """Junta tarjetas y tallos. Las normales son las del bulto de la planta, no las de cada tarjeta: la luz se ve suave."""
    def __init__(s, radio, medio=.42): s.v, s.n, s.uv, s.c, s.luz, s.radio, s.medio = [], [], [], [], [], radio, medio
    def _sumar(s, v, uv, c, n=None, luz=None, centro=None):
        v = np.asarray(v, float); q = v if centro is None else v * .5 + np.asarray(centro) * .5; d = (q - [0, s.medio, 0]) / [s.radio, .58, s.radio]
        b = sum(len(x) for x in s.v); s.v.append(v); s.n.append(uno(uno(d) + [0, .35, 0]) if n is None else n); s.uv.append(np.asarray(uv, float)); s.c.append(np.asarray(c) + b)
        fuera = np.clip(np.linalg.norm(d, axis=1), 0, 1.1); s.luz.append((.46 + .32 * fuera ** 1.5 + .28 * np.clip(q[:, 1], 0, 1)) * (1 if luz is None else luz))
    def tarjeta(s, base, d, lado, largo, ancho, cual, r, x=(0., 1.), cae=0, partes=1, luz=None):
        """`x`: qué parte del dibujo; `cae`: cuánto se dobla hacia abajo la punta."""
        i, j = CASILLA[cual]; m = .004; u = [(i + m + q * (1 - 2 * m)) / 4 for q in x]; u = u[::-1] if r.random() < .5 else u; v, uv, c = [], [], []
        for k in range(partes + 1):
            t = k / partes; p = base + d * largo * t - arriba * cae * largo * t * t
            for z, w in ((-.5, u[0]), (.5, u[1])): v.append(p + lado * ancho * z); uv.append((w, (j + 1 - m - t * (1 - 2 * m)) / 2))
        for k in range(partes): b = k * 2; c += [(b, b + 1, b + 3), (b, b + 3, b + 2)]
        s._sumar(v, uv, c, centro=np.mean(v, 0), luz=(r.uniform(.88, 1.08) if luz is None else luz))
    def tallo(s, p, r0, r1, lados=3, verde=False):
        p = np.asarray(p); v, n, uv, c = cano(p, np.linspace(r0, r1, len(p)), lados, .2); alto = uv[:, 1] - uv[:, 1].min(); alto = alto / max(1e-6, alto.max()); vuelta = np.tile(np.linspace(0, 1, lados + 1), len(p))
        s._sumar(v, np.c_[1 - (FRANJA - 6) / L / 4 + vuelta * (FRANJA - 12) / L / 4, (1.02 + (.5 if verde else 0) + alto * .46) / 2], c, uno(n + [0, .2, 0]))
    def lista(s, ancho, alto=1):
        v = np.vstack(s.v); R = np.hypot(v[:, 0], v[:, 2]); print("      alto", round(v[:, 1].max(), 2), "radio", round(R.max(), 2), "triángulos", sum(len(c) for c in s.c))
        k = min(1, ancho * .95 / np.percentile(R, 96)); v[:, [0, 2]] *= (k * np.minimum(1, ancho * 1.05 / np.maximum(R * k, 1e-6)))[:, None]; v[:, 1] /= max(1, v[:, 1].max() / alto)   # nada se sale del radio que se usó para sembrar
        return [(1, v, np.vstack(s.n), np.vstack(s.uv), np.vstack(s.c), np.vstack([q[:, None] for q in s.luz])[:, 0])]


def arco(base, a, abre, alto, cae, n=6):
    """Vara que sube, se abre hacia `a` y al final cae."""
    t = np.linspace(0, 1, n)[:, None]; f = np.array([math.cos(a), 0, math.sin(a)]); return np.array(base) + f * abre * t ** 1.3 + arriba * (alto * (t * (1 + cae) - cae * t ** 3) - .05)


def en(p, t):
    k = min(len(p) - 2, int(t * (len(p) - 1))); q = t * (len(p) - 1) - k; return p[k] * (1 - q) + p[k + 1] * q, uno(p[k + 1] - p[k])


def arbusto(r, R, dibujo, varas, tarjetas, tam, fino, cae, sube, medio=.42, grueso=.014, desde=.18, verde=False):
    F = Forma(R, medio); P = []
    for k in range(varas):
        a = k * 2.4 + r.uniform(-.3, .3); f = math.sqrt((k + .5) / varas); abre = R * (.12 + .74 * f) * r.uniform(.85, 1.1); alto = (.92 - .38 * f * f) * r.uniform(.88, 1.06)
        p = arco((math.cos(a) * R * .1 * f, 0, math.sin(a) * R * .1 * f), a, abre, alto, cae); p += np.cumsum(r.normal(0, .008, p.shape), 0); P.append(p); F.tallo(p, grueso, grueso * .4, 3, verde)
    for i in range(tarjetas):
        p = P[i % varas]; t = desde + (1 - desde) * ((i // varas + r.uniform(0, 1)) / math.ceil(tarjetas / varas)) ** .8; q, d = en(p, min(.999, t)); fuera = uno((q - [0, medio * .8, 0]) * [1, .8, 1] + 1e-6)
        d = uno(d * .55 + fuera * .6 + r.normal(0, .38, 3) + arriba * sube); lado = uno(np.cross(d, r.normal(0, 1, 3))); T = tam * r.uniform(.8, 1.15); F.tarjeta(q - d * T * .22, d, lado, T, T * fino, dibujo, r)
    return F.lista(R)


def bulto_lejos(r, R, dibujo, n, tam, medio=.46, parada=False):
    """De lejos: pocas tarjetas grandes cruzadas alrededor del medio."""
    F = Forma(R, medio)
    for k in range(n):
        a = k * 2.4 + r.uniform(-.2, .2); f = math.sqrt((k + .3) / n); c = np.array([math.cos(a) * R * .52 * f, medio * (.78 + .75 * (1 - f) * r.uniform(.6, 1.1)), math.sin(a) * R * .52 * f]); T = tam * r.uniform(.9, 1.1)
        fuera = np.array([math.cos(a), 0, math.sin(a)]); lado = uno(np.cross(arriba, fuera) + r.normal(0, .35, 3) * [1, .3, 1]); d = uno(arriba + fuera * .25 + r.normal(0, .12, 3)) if parada else uno(np.cross(lado, fuera) * -1 + fuera * r.uniform(-.3, .5))
        F.tarjeta(c - d * T * .5, d, lado, T, T, dibujo, r)
    return F.lista(R)


def seto(r, dibujo, n, tam):
    """Arbusto recortado en bola de los canteros: solo la cáscara de hojas, alrededor del cuerpo liso que ya dibuja muebles.ts."""
    F = Forma(.8, .42)
    for k in range(n):
        y = 1 - 1.35 * (k + .5) / n; a = k * 2.39996; c = math.sqrt(1 - y * y); n0 = np.array([c * math.cos(a), y, c * math.sin(a)]); q = np.array([0, .42, 0]) + n0 * [.79, .58, .79]
        t = uno(np.cross(n0, r.normal(0, 1, 3))); d = uno(t + n0 * r.uniform(.25, .95)); T = tam * r.uniform(.8, 1.15); F.tarjeta(q - d * T * .55, d, uno(np.cross(d, n0) + r.normal(0, .2, 3)), T, T, dibujo, r)
    return F.lista(.97, 1.3)


def yuyo(r, R, dibujo, n, abre, ancho, alto, partes, cae, medias=False):
    """Todo sale del pie: briznas de coirón o frondas de helecho."""
    F = Forma(R, .1)
    for k in range(n):
        a = k * 2.4 + r.uniform(-.25, .25); f = np.array([math.cos(a), 0, math.sin(a)]); q = abre * ((k + .4) / n) ** .7; d = uno(arriba + f * q); lado = np.cross(arriba, f); m = .5 * (1 - FRANJA / L)
        F.tarjeta(f * .03 * R - arriba * .04, d, lado, alto * r.uniform(.86, 1.04), ancho, dibujo, r, ((k % 2) * m, (k % 2 + 1) * m) if medias else (0, 1), cae * q, partes)
    return F.lista(R)


def armar():
    r = np.random.default_rng(5); im = atlas(r); M = {}
    for nombre, cerca, lejos in (
        ("mosqueta", lambda: arbusto(r, .59, "mosqueta", 15, 190, .36, .9, .55, -.02), lambda: bulto_lejos(r, .59, "mosqueta_mata", 13, .86)),
        ("mata", lambda: arbusto(r, .61, "radal", 11, 170, .36, .92, .1, .12, grueso=.017), lambda: bulto_lejos(r, .61, "radal_mata", 13, .84)),
        ("redondo", lambda: arbusto(r, .76, "retama", 16, 120, .56, .8, .12, .55, desde=.1, verde=True), lambda: bulto_lejos(r, .76, "retama_mata", 12, .92, .47, True)),
        ("coiron", lambda: yuyo(r, .45, "coiron", 10, .8, .8, 1.06, 3, .3), lambda: yuyo(r, .45, "coiron", 3, .3, .86, 1, 1, 0)),
        ("hojas", lambda: yuyo(r, 1.1, "helecho", 11, 1.5, .52, 1.34, 3, .34, True), lambda: yuyo(r, 1.1, "helecho", 6, 1.2, .62, 1.2, 1, 0, True)),
        ("seto", lambda: seto(r, "radal", 360, .25), lambda: seto(r, "radal_mata", 50, .46)),
    ):
        print("  ", nombre); M[f"{nombre}-cerca"] = cerca(); M[f"{nombre}-lejos"] = lejos()
    glb(DESTINO, M, [webp(Image.new("RGB", (4, 4), (110, 84, 64))), webp(im, quality=66, alpha_quality=66, exact=True)]); print(DESTINO.name, round(DESTINO.stat().st_size / 1e3), "KB"); return im


if __name__ == "__main__":
    im = armar()
    if len(sys.argv) > 1: f = Image.new("RGBA", im.size, (150, 160, 170, 255)); f.alpha_composite(im); f.convert("RGB").save(sys.argv[1])   # para mirar los dibujos
