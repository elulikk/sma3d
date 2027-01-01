"""Baldosa común de vereda (40 cm, 4 x 4 por imagen), dibujada para repetirse sin costura. Con su mapa de normales, `<nombre>-n.jpg`."""
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from normales import guardar_normal
from zona import RAIZ
S, K = 1024, 4
r = np.random.default_rng(8370)
fino = nd.gaussian_filter(r.normal(size=(S, S)), 1.2, mode="wrap"); fino /= fino.std()
manchas = nd.gaussian_filter(r.normal(size=(S, S)), 45, mode="wrap"); manchas /= manchas.std()
y, x = np.mgrid[:S, :S]; L = S // K
tono = r.normal(0, .035, (K, K))[y // L, x // L]
borde = np.minimum.reduce([x % L, y % L, L - 1 - x % L, L - 1 - y % L])
v = .60 + tono + fino * .025 + manchas * .025
v = np.where(borde < 3, .36 + fino * .02, v * (1 - .08 * np.exp(-borde / 8)))
im = np.stack([v * 1.02, v, v * .95], -1)
Image.fromarray((np.clip(im, 0, 1) * 255).astype("uint8")).save(RAIZ / "app/public/texturas/veredas/comun.jpg", quality=88)
hundida = r.uniform(-.8, .8, (3, K, K))[:, y // L, x // L]      # cada baldosa asentada un poco distinta: alto e inclinación
guardar_normal(RAIZ / "app/public/texturas/veredas/comun-n.jpg", np.where(borde < 3, -8, -5 * (1 - np.clip((borde - 3) / 11, 0, 1)) ** 2 + fino * .45 + manchas * .4 + hundida[0] + hundida[1] * (x % L) / L * 6 + hundida[2] * (y % L) / L * 6), calidad=68)

# Laja irregular, típica del centro: piedras grandes y planas con junta fina y oscura (2,4 m por imagen)
from scipy.spatial import cKDTree
r = np.random.default_rng(4); n = 34
p = r.random((n, 2)) * S
grilla = np.stack([y, x], -1).reshape(-1, 2).astype(float)
for _ in range(2):      # lleva cada punto al medio de su piedra, para que no queden astillas
    t = np.concatenate([p + [i * S, j * S] for i in (-1, 0, 1) for j in (-1, 0, 1)])
    i = cKDTree(t).query(grilla)[1]; k = i % n; resto = grilla - (t[i] - p[k])
    p = np.stack([np.bincount(k, resto[:, e], n) / np.maximum(1, np.bincount(k, minlength=n)) for e in (0, 1)], -1) % S
t = np.concatenate([p + [i * S, j * S] for i in (-1, 0, 1) for j in (-1, 0, 1)])
def ruido(s):
    v = nd.gaussian_filter(r.normal(size=(S, S)), s, mode="wrap"); return v / v.std()
q = np.stack([y + ruido(16) * 5 + ruido(4) * 1.5, x + ruido(16) * 5 + ruido(4) * 1.5], -1).reshape(-1, 2)
d, i = cKDTree(t).query(q, k=2)
b = (d[:, 1] - d[:, 0]).reshape(S, S); i = i[:, 0].reshape(S, S) % n
v = r.uniform(.46, .60, n)[i] + (grano := ruido(1.5)) * .018 + (ancho := ruido(28)) * .03 + (medio := ruido(7)) * .012
c = r.uniform(-.03, .05, n)[i]
im = np.stack([v * (1 + c), v, v * (1.03 - c)], -1) * np.clip(.75 + b / 40, 0, 1)[..., None]
im = np.where((b < 7)[..., None], (.24 + fino * .03)[..., None] * np.array([1, 1.02, .92]), im)
Image.fromarray((np.clip(im, 0, 1) * 255).astype("uint8")).save(RAIZ / "app/public/texturas/veredas/laja.jpg", quality=88)
guardar_normal(RAIZ / "app/public/texturas/veredas/laja-n.jpg", np.where(b < 7, -4, 5 * np.sqrt(np.clip(b / 40, 0, 1)) + grano * .4 + medio * 1.1 + ancho * 3), calidad=70)
