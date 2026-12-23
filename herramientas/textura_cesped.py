"""Césped visto desde arriba -> app/public/texturas/suelos/cesped.webp. Hecho de cero, se repite sin costura cada 1,5 m.

Va en grises, con promedio 0,5: en la app multiplica al color del piso (granulado, en centro.ts), así de lejos no cambia el tono.
"""
import math
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from zona import RAIZ

L, METROS = 512, 1.5
S = L * 2; r = np.random.default_rng(23); px = S / METROS
im = Image.new("L", (S, S), 58); D = ImageDraw.Draw(im); n = 15000
mata = nd.gaussian_filter(r.normal(size=(S, S)), 26, mode="wrap"); mata /= mata.std()
for k in range(n):
    x, y = r.uniform(0, S, 2); m = mata[int(y), int(x)]
    if m < -.9 and r.random() < .6: continue                        # claros: asoma la sombra de abajo
    a = r.uniform(0, 2 * math.pi) if r.random() < .6 else m * 2 + r.normal(0, .5); l = r.uniform(.03, .065) * px; w = r.uniform(.0032, .0055) * px; f = k / n
    luz = (62 + 105 * f ** .8) * r.uniform(.78, 1.24) * (1 + .07 * m) + (34 if r.random() < .05 else 0); dobla = r.normal(0, .5); p = [(x, y)]
    for q in range(3): p.append((p[-1][0] + math.cos(a + dobla * q / 3) * l / 3, p[-1][1] + math.sin(a + dobla * q / 3) * l / 3))
    for dx in (-S, 0, S):
        for dy in (-S, 0, S):
            if not (-80 < x + dx < S + 80 and -80 < y + dy < S + 80): continue
            for q in range(3): D.line([(p[q][0] + dx, p[q][1] + dy), (p[q + 1][0] + dx, p[q + 1][1] + dy)], fill=int(min(255, luz * (.72 + .2 * q))), width=max(1, round(w * (1 - .25 * q))))
v = np.asarray(im).astype(float).reshape(L, 2, L, 2).mean((1, 3)); v = .5 + (v - v.mean()) / v.std() * .135; v += .5 - np.clip(v, 0, 1).mean()
f = RAIZ / "app/public/texturas/suelos/cesped.webp"; Image.fromarray((np.clip(v, 0, 1) * 255).round().astype("uint8")).save(f, "WEBP", quality=58, method=6); print(f.name, f.stat().st_size // 1000, "kB", "promedio", round(float(v.mean()), 3))
