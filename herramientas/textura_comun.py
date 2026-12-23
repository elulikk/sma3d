"""Baldosa común de vereda (40 cm, 4 x 4 por imagen), dibujada para repetirse sin costura."""
import numpy as np
from PIL import Image
from scipy import ndimage as nd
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
