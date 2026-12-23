"""Texturas propias de muros y techos, dibujadas de cero. Cada una abarca 3 m de ancho por un piso (2,9 m) y se repite.

Cada función devuelve el color y las alturas en píxeles (6 mm); de las alturas sale el mapa de normales, `<nombre>-n.jpg`."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from normales import guardar_normal
from zona import RAIZ
S = 512; PX = S / 3
OUT = RAIZ / "app/public/texturas/edificios"
r = np.random.default_rng(1898)
y, x = np.mgrid[:S, :S]

def ruido(sy, sx):
    n = nd.gaussian_filter(r.normal(size=(S, S)), (sy, sx), mode="wrap")
    return n / n.std()

def color(v, c):
    return np.clip(v[..., None] * np.array(c), 0, 1)

def madera():
    k = 18; t = S / k; f = (y // t).astype(int) % k; d = (y % t) / t
    v = .78 + r.normal(0, .06, k)[f] + (veta := ruido(.7, 40)) * .05 + (onda := ruido(4, 120)) * .035
    v *= np.where(d < .09, .45, 1 - .12 * d)
    return color(v, (.76, .64, .53)), np.where(d < .09, -2, d * 2.2 + veta * .16 + onda * .3)      # tinglado: cada tabla sale hacia abajo

def piedra():
    n = 95; p = r.random((n, 2)) * S
    todo = np.concatenate([p + [i * S, j * S] for i in (-1, 0, 1) for j in (-1, 0, 1)])
    q = np.stack([y * 1.35 % (S * 1.35) / 1.35 + ruido(5, 5) * 2.2, x + ruido(5, 5) * 2.2], -1).reshape(-1, 2)
    d, i = cKDTree(todo).query(q, k=2)
    b = (d[:, 1] - d[:, 0]).reshape(S, S); i = i[:, 0].reshape(S, S) % n
    tono, calido = r.uniform(.45, .8, n)[i], r.uniform(-.05, .07, n)[i]
    v = tono + (fino := ruido(1.3, 1.3)) * .035 + (bulto := ruido(9, 9)) * .03
    v = v * np.clip(.6 + b / 22, 0, 1)
    im = np.stack([v * (1 + calido), v, v * (.97 - calido)], -1)
    alto = np.where(b < 3.2, 0, 6 * np.sqrt(np.clip(b / 22, 0, 1)) + tono * 3 + fino * .3 + bulto * .9)
    return np.clip(np.where((b < 3.2)[..., None], .36, im) * .82, 0, 1), alto

def granito():
    """Bloques de piedra clara en hiladas irregulares con junta fina, como la torre de la municipalidad (3 m por imagen)."""
    global r
    r = np.random.default_rng(1970)     # azar propio: no cambia las demás texturas
    filas, col = 12, 6
    p = np.array([[(f + .5 + r.uniform(-.24, .24)) / filas, ((c + .5 * (f % 2) + .5 + r.uniform(-.3, .3)) / col) % 1] for f in range(filas) for c in range(col) if r.random() > .07]) * S
    n = len(p); escala = np.array([1, .62])
    todo = np.concatenate([p + [i * S, j * S] for i in (-1, 0, 1) for j in (-1, 0, 1)]) * escala
    q = np.stack([y + ruido(12, 12) * 2.5 + ruido(3, 3) * .8, x + ruido(12, 12) * 2.5 + ruido(3, 3) * .8], -1).reshape(-1, 2) * escala
    d, i = cKDTree(todo).query(q, k=2)
    b = (d[:, 1] - d[:, 0]).reshape(S, S); i = i[:, 0].reshape(S, S) % n
    v = r.uniform(.56, .74, n)[i] + (fino := ruido(1.2, 1.2)) * .035 + (bulto := ruido(5, 5)) * .03 + ruido(30, 30) * .02
    calido = r.uniform(-.035, .02, n)[i]
    im = np.stack([v * (1 + calido), v, v * (.97 - calido)], -1) * np.clip(.82 + b / 50, 0, 1)[..., None]
    return np.clip(np.where((b < 2.6)[..., None], .47 + ruido(2, 2)[..., None] * .02, im), 0, 1), np.where(b < 2.6, 0, 3.5 * np.sqrt(np.clip(b / 16, 0, 1)) + fino * .3 + bulto * .6)

def revoque():
    fino = ruido(1.1, 1.1); return color(.86 + fino * .018 + (ancho := ruido(35, 35)) * .018, (1, 1, 1)), fino * .15 + ancho * .8

def ladrillo():
    """Ladrillo a la vista, trabado: 12 por hilada y 36 hiladas en un piso."""
    global r
    guardado, r = r, np.random.default_rng(1810)     # azar propio: no cambia las demás texturas
    k, c = 36, 12; f = (y * k // S).astype(int); corr = (x + (f % 2) * S / c / 2) % S; i = (corr * c // S).astype(int)
    d, l = (y * k / S) % 1, (corr * c / S) % 1
    v = r.uniform(.78, 1.05, (k, c))[f, i] + (fino := ruido(1, 1)) * .03
    im = np.where(((d < .14) | (l < .045))[..., None], np.array([.60, .54, .49]), color(v, (.60, .36, .27)))
    r = guardado
    return np.clip(im, 0, 1), np.where((d < .14) | (l < .045), 0, 1.6 + v * .6 + fino * .2)

def con(fondo, dibujo):
    """Dibuja una abertura sobre un muro: color, alturas y dónde hay vidrio."""
    global ALTO, VIDRIO
    base = float(np.percentile(fondo[1], 90)); ALTO, VIDRIO = Image.fromarray((fondo[1] - base).astype("float32")), Image.new("L", (S, S))
    im = Image.fromarray((fondo[0] * 255).astype("uint8")); dibujo(ImageDraw.Draw(im), im)
    return np.asarray(im) / 255, np.asarray(ALTO), np.asarray(VIDRIO) / 255

def vidrio(d, im, a, b, c, e):
    """Vidrio con reflejo del cielo, en metros desde abajo a la izquierda del módulo."""
    X0, X1, Y0, Y1 = int(a * PX), int(b * PX), int(S - e * S / 2.9), int(S - c * S / 2.9)
    g = np.linspace(0, 1, max(1, Y1 - Y0))[:, None, None]
    base = np.array([.42, .52, .58]) * (1 - g) + np.array([.07, .09, .10]) * g
    diag = ((np.arange(X1 - X0)[None, :] + np.arange(Y1 - Y0)[:, None] * .6) % 190 < 45)[..., None] * .05
    ImageDraw.Draw(ALTO).rectangle((X0, Y0, X1 - 1, Y1 - 1), fill=-4.); ImageDraw.Draw(VIDRIO).rectangle((X0, Y0, X1 - 1, Y1 - 1), fill=255)
    im.paste(Image.fromarray((np.clip(np.broadcast_to(base, (Y1 - Y0, X1 - X0, 3)) + diag, 0, 1) * 255).astype("uint8")), (X0, Y0))

def caja(d, a, b, c, e, col, sale=0.):
    """`sale`: píxeles hacia afuera del muro."""
    q = (a * PX, S - e * S / 2.9, b * PX, S - c * S / 2.9)
    d.rectangle(q, fill=col); ImageDraw.Draw(ALTO).rectangle(q, fill=float(sale)); ImageDraw.Draw(VIDRIO).rectangle(q, fill=0)

def ventana(d, im):
    M, m = (74, 48, 30), (96, 64, 40)
    caja(d, .78, 2.22, .82, 2.32, (40, 30, 22), -1); caja(d, .80, 2.20, .86, 2.30, M, 3)
    for a in (.90, 1.55):
        vidrio(d, im, a, a + .55, .98, 2.18)
        caja(d, a, a + .55, 1.72, 1.765, m, 1)
    caja(d, .72, 2.28, .76, .86, m, 6)

def vidriera(d, im):
    M = (66, 43, 28)
    caja(d, .28, 2.72, .0, 2.42, M, 2); vidrio(d, im, .40, 1.72, .42, 2.28); vidrio(d, im, 1.86, 2.60, .06, 2.28)
    caja(d, 2.50, 2.55, .95, 1.25, (190, 180, 160), 5); caja(d, 0, 3, 2.42, 2.9, (92, 62, 40), 4); caja(d, 0, 3, 2.42, 2.47, (50, 33, 22), 1)

def chapa():
    o = np.cos(x / S * 2 * np.pi * 14); v = .8 + o * .12 + ruido(60, 2) * .02
    v *= np.where((y % (S // 2)) < 3, .75, 1)
    return color(v, (1, 1, 1)), o * 2.4 - np.where((y % (S // 2)) < 3, 1.5, 0)

def tejuela():
    k, c = 16, 14; f = (y * k // S).astype(int); corr = (x + (f % 2) * S / c / 2) % S; i = (corr * c // S).astype(int)
    d, l = (y * k / S) % 1, (corr * c / S) % 1
    v = r.uniform(.6, .95, (k, c))[f, i] + (veta := ruido(12, .8)) * .04
    v *= np.where(l < .05, .5, 1) * np.where(d > .9, .5, .8 + .2 * d)
    return color(v, (.60, .54, .48)), np.where((l < .05) | (d > .9), 0, 1 + d * 3 + v * .8 + veta * .2)

M, P, R, L = madera(), piedra(), revoque(), ladrillo()
for n, t in {"madera": M, "madera-ventana": con(M, ventana), "piedra": P, "piedra-ventana": con(P, ventana), "revoque": R,
             "revoque-ventana": con(R, ventana), "ladrillo": L, "ladrillo-ventana": con(L, ventana), "vidriera": con(P, vidriera), "chapa": chapa(), "tejuela": tejuela(), "granito": granito()}.items():
    Image.fromarray((t[0] * 255).astype("uint8")).save(OUT / f"{n}.jpg", quality=86); guardar_normal(OUT / f"{n}-n.jpg", *t[1:])
fs = sorted(f for f in OUT.glob("*.jpg") if not f.stem.endswith("-n")); hoja = Image.new("RGB", (len(fs) * 256, 512))
for i, f in enumerate(fs):
    hoja.paste(Image.open(f).resize((256, 256)), (i * 256, 0)); hoja.paste(Image.open(f).resize((256, 256)), (i * 256, 256))
hoja.save(RAIZ / "datos/crudo/texturas.png"); print(sum(f.stat().st_size for f in fs) // 1000, "kB")
