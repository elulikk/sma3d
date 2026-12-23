"""Ripio de las calles de tierra: suelo apisonado con piedras sueltas, dibujado para repetirse sin costura (3 m por imagen). Con su mapa de normales."""
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from normales import guardar_normal
from zona import RAIZ

S, METROS = 1024, 3
r = np.random.default_rng(1107)
def ruido(s):
    v = nd.gaussian_filter(r.normal(size=(S, S)), s, mode="wrap"); return v / v.std()

v = .52 + (n1 := ruido(1)) * .022 + (n5 := ruido(5)) * .022 + ruido(22) * .022 + ruido(70) * .012
tono = np.stack([v * 1.09, v * 1.0, v * .86], -1)       # gris parduzco: polvo volcánico
sombra = np.zeros((S, S)); alto = n1 * .35 + n5 * .9
y, x = np.mgrid[-24:25, -24:25]
for radio, cuantas in ((2.2, 5200), (4, 1500), (7, 260), (11, 34)):        # píxeles: de 6 mm a 3 cm de radio
    for _ in range(cuantas):
        cy, cx = r.integers(0, S, 2); a = r.uniform(0, np.pi); e = r.uniform(.6, 1); q = radio * r.uniform(.7, 1.3)
        u, w = (x * np.cos(a) + y * np.sin(a)) / q, (y * np.cos(a) - x * np.sin(a)) / (q * e)
        d = np.hypot(u, w) + .12 * np.sin(3 * np.arctan2(w, u) + a * 5); m = np.clip((1 - d) * q, 0, 1)
        k = int(q * 1.6) + 3; c = slice(24 - min(24, k), 25 + min(24, k)); f, g = (cy + y[c, c]) % S, (cx + x[c, c]) % S
        m, luz = m[c, c], 1 + (-(x[c, c] + y[c, c]) / q) * .10          # iluminada desde arriba a la izquierda
        gris = r.uniform(.40, .66); piedra = gris * np.array([1.03, 1, .94]) * luz[..., None]
        tono[f, g] = tono[f, g] * (1 - m[..., None]) + piedra * m[..., None]
        alto[f, g] = alto[f, g] * (1 - m) + (np.sqrt(np.clip(1 - d[c, c] ** 2, 0, 1)) * q * .55 + .5) * m      # piedra redondeada, medio enterrada
        sombra[f, g] = np.maximum(sombra[f, g] * (1 - m), .28 * np.clip(1.35 - np.hypot(u - .25, w - .25)[c, c], 0, 1) * (1 - m))
im = np.clip(tono * (1 - sombra[..., None]), 0, 1)
destino = RAIZ / "app/public/texturas/suelos"; destino.mkdir(exist_ok=True)
Image.fromarray((im * 255).astype("uint8")).save(destino / "ripio.jpg", quality=86)
guardar_normal(destino / "ripio-n.jpg", alto, calidad=66)
print((destino / "ripio.jpg").stat().st_size // 1000, "kB")
