"""Texturas del arroyo, dibujadas para repetirse sin costura: lecho de canto rodado (2,5 m), roca (2 m), y ondas del agua.

agua.png no es una foto: rojo y verde son la inclinación de la superficie, azul es la trama de la espuma. Los -n son mapas de relieve.
"""
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from zona import RAIZ

DESTINO = RAIZ / "app/public/texturas/suelos"; DESTINO.mkdir(exist_ok=True)
r = np.random.default_rng(1898)


def ruido(S, s):
    v = nd.gaussian_filter(r.normal(size=(S, S)), s, mode="wrap"); return v / v.std()


def normales(alto, fuerza):
    """Mapa de relieve (convención OpenGL) a partir de alturas en píxeles."""
    dx = (np.roll(alto, -1, 1) - np.roll(alto, 1, 1)) / 2 * fuerza; dy = (np.roll(alto, 1, 0) - np.roll(alto, -1, 0)) / 2 * fuerza
    n = np.stack([-dx, -dy, np.ones_like(dx)], -1); return n / np.linalg.norm(n, axis=-1, keepdims=True)


def guardar(nombre, im, **k):
    Image.fromarray((np.clip(im, 0, 1) * 255).round().astype("uint8")).save(DESTINO / nombre, **k); print(nombre, (DESTINO / nombre).stat().st_size // 1000, "kB")


# ---------- lecho: piedras redondeadas de todos los tamaños, las grandes arriba
S = 1024; alto = ruido(S, 2) * .4; tono = np.ones((S, S, 3)) * np.array([.27, .25, .21]) * (1 + ruido(S, 3)[..., None] * .1)
R = 120; y, x = np.mgrid[-R:R + 1, -R:R + 1]
COLORES = np.array([[.47, .46, .43], [.38, .38, .38], [.55, .52, .46], [.44, .39, .33], [.31, .32, .33], [.60, .58, .54], [.42, .36, .34]])      # andesita, basalto, granito, tobas
veta = ruido(S, 2.2); veta2 = ruido(S, 14)
for radio, cuantas in ((6, 9000), (11, 3000), (20, 900), (34, 230), (56, 40)):
    for _ in range(cuantas):
        cy, cx = r.integers(0, S, 2); a = r.uniform(0, np.pi); e = r.uniform(.6, .95); q = radio * r.uniform(.75, 1.3); k = min(R, int(q * 1.3) + 2); c = slice(R - k, R + k + 1)
        X, Y = x[c, c], y[c, c]; u, w = (X * np.cos(a) + Y * np.sin(a)) / q, (Y * np.cos(a) - X * np.sin(a)) / (q * e)
        t = np.arctan2(w, u); d = (np.abs(u) ** 2.4 + np.abs(w) ** 2.4) ** (1 / 2.4) + .05 * np.sin(2 * t + a * 7) + .035 * np.sin(5 * t + a * 3)
        m = np.clip((1 - d) * q * .8, 0, 1); f, g = (cy + Y) % S, (cx + X) % S
        lomo = np.sqrt(np.clip(1 - d ** 2, 0, 1)) * q * .55 + radio * .25
        color = COLORES[r.integers(len(COLORES))] * r.uniform(.8, 1.15) * (1 + veta[f, g] * .05 + veta2[f, g] * .05)[..., None]
        sombra = np.clip((1.22 - d) / .22, 0, 1) * (1 - m) * .5
        tono[f, g] = tono[f, g] * (1 - sombra[..., None]) * (1 - m[..., None]) + color * (.62 + .38 * np.clip(1.25 - d, 0, 1))[..., None] * m[..., None]
        alto[f, g] = alto[f, g] * (1 - m) + lomo * m
guardar("lecho.jpg", tono, quality=84)
guardar("lecho-n.jpg", normales(nd.gaussian_filter(alto, .8, mode="wrap"), .9) * .5 + .5, quality=88)

# ---------- roca: granito gris con grietas, manchas de líquen
S = 512; grande, medio, fino = ruido(S, 26), ruido(S, 7), ruido(S, 1.1)
grieta = np.exp(-np.abs(ruido(S, 17)) * 16) * np.clip(ruido(S, 30) + .6, 0, 1)
v = .43 + grande * .035 + medio * .03 + fino * .035 - grieta * .16; liquen = np.clip(ruido(S, 9) * .8 + ruido(S, 3) * .35 - 1.15, 0, 1)
im = np.stack([v * 1.02, v, v * .955], -1); im = im * (1 - liquen[..., None] * .7) + np.array([.52, .52, .40]) * liquen[..., None] * .7
guardar("roca.jpg", im, quality=86)
guardar("roca-n.jpg", normales(grande * 4 + medio * 2.2 + fino * .55 - grieta * 7, .55) * .5 + .5, quality=88)

# ---------- agua: suma de ondas cortas en todas direcciones, con crestas marcadas
S = 512; fy, fx = np.meshgrid(np.fft.fftfreq(S) * S, np.fft.fftfreq(S) * S, indexing="ij"); k = np.hypot(fx, fy); k[0, 0] = 1


def ondas(pico, ancho):
    amp = np.exp(-((np.log(k) - np.log(pico)) ** 2) / (2 * ancho ** 2)) / k; amp[0, 0] = 0
    v = np.fft.ifft2(np.fft.fft2(r.normal(size=(S, S))) * amp).real; return v / v.std()


a = ondas(7, .5); b = ondas(19, .45); cresta = (1 - np.abs(a) * .7) + .35 * (1 - np.abs(b) * .7) + .25 * b     # las crestas finas dan el aspecto de agua que corre
n = normales(nd.gaussian_filter(cresta, 1, mode="wrap") * 9, 1); n[..., :2] /= np.abs(n[..., :2]).max() / 1
burbuja = np.clip(1 - np.abs(ondas(12, .35)) * 1.1, 0, 1) * .6 + np.clip(1 - np.abs(ondas(34, .35)) * 1.1, 0, 1) * .4
guardar("agua.png", np.stack([n[..., 0] * .5 + .5, n[..., 1] * .5 + .5, np.clip(burbuja + ruido(S, 1) * .05, 0, 1)], -1), optimize=True)
