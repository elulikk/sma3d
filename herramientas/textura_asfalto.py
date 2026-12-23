"""Asfalto de cerca, dibujado para repetirse sin costura. Dos imágenes que no son fotos:
asfalto-n.jpg (2 m por lado): rojo y verde, relieve de las piedritas; azul, qué tan claro es cada punto (la mitad = igual al color de la calle).
asfalto-m.jpg (14 m por lado): rojo, cercanía a una grieta sellada con brea; verde, manchas de aceite; azul, cercanía a una fisura fina."""
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from normales import guardar_normal
from zona import RAIZ
DESTINO = RAIZ / "app/public/texturas/suelos"; r = np.random.default_rng(1978)


def ruido(S, s):
    v = nd.gaussian_filter(r.normal(size=(S, S)), s, mode="wrap"); return v / v.std()


# ---------- piedritas de 6 a 14 mm, medio hundidas en la brea
S = 1024; y, x = np.mgrid[:S, :S]; n = 34000; p = r.random((n, 2)) * S
q = np.stack([y + ruido(S, 1.5) * .8, x + ruido(S, 1.5) * .8], -1).reshape(-1, 2) % S
d, i = cKDTree(p, boxsize=S).query(q, k=2); b = (d[:, 1] - d[:, 0]).reshape(S, S); i = i[:, 0].reshape(S, S)
asoma, gris = r.beta(2, 2.2, n)[i], r.normal(0, 1, n)[i]        # cuánto sale cada piedra, y su color
domo = np.sqrt(np.clip(b / 4.5, 0, 1)); fino = ruido(S, .8)
alto = domo * (.5 + asoma * 1.5) + fino * .1
tono = .30 + domo * (.13 + asoma * .16) + gris * .055 * domo + fino * .02 + (asoma > .82) * (gris > .4) * domo * .16      # alguna piedra blanca suelta
tono -= nd.gaussian_filter(tono, 60, mode="wrap") - .5          # sin manchas grandes: es lo que delataría la repetición
guardar_normal(DESTINO / "asfalto-n.jpg", alto, suave=.6, calidad=72, azul=np.clip(tono, 0, 1))

# ---------- lo que pasa cada tanto
S, M = 512, 14; PX = S / M; y, x = np.mgrid[:S, :S]


def cercania(linea, metros):
    """1 en la línea, 0 a `metros`: así una imagen chica da un borde nítido."""
    t = nd.distance_transform_edt(~np.tile(linea, (3, 3)))[S:2 * S, S:2 * S]; return np.clip(1 - t / (metros * PX), 0, 1)


linea = np.zeros((S, S), bool)
for _ in range(7):      # grietas largas que serpentean, con algún ramal
    todas = [(r.uniform(0, S, 2), r.uniform(0, 2 * np.pi), int(r.uniform(5, 11) * PX))]
    while todas:
        c, a, largo = todas.pop(); a0 = a
        for k in range(largo):
            a += r.normal(0, .16) + (a0 - a) * .06; c = c + [np.sin(a), np.cos(a)]; linea[int(c[0]) % S, int(c[1]) % S] = True
            if r.random() < .004: todas.append((c.copy(), a + r.choice([-1, 1]) * r.uniform(.7, 1.3), int(r.uniform(1, 3) * PX)))
aceite = np.zeros((S, S))
for _ in range(46):
    cy, cx = r.uniform(0, S, 2); R = r.choice([.06, .1, .16, .28], p=[.4, .3, .2, .1]) * PX * r.uniform(.8, 1.3)
    dy, dx = (y - cy + S / 2) % S - S / 2, (x - cx + S / 2) % S - S / 2; aceite = np.maximum(aceite, r.uniform(.5, 1) * np.exp(-(np.hypot(dy, dx * r.uniform(.7, 1)) / R) ** 2))
aceite = np.clip(aceite * (1 + ruido(S, 3) * .25), 0, 1)
v = r.random((900, 2)) * S; w = np.stack([y + ruido(S, 5) * 2, x + ruido(S, 5) * 2], -1).reshape(-1, 2) % S
d, _ = cKDTree(v, boxsize=S).query(w, k=2); fisura = np.clip(1 - (d[:, 1] - d[:, 0]).reshape(S, S) / (.16 * PX), 0, 1)
Image.fromarray((np.stack([cercania(linea, .22), aceite, fisura], -1) * 255).round().astype("uint8")).save(DESTINO / "asfalto-m.jpg", quality=82, subsampling=0, optimize=True)
for f in ("asfalto-n.jpg", "asfalto-m.jpg"): print(f, (DESTINO / f).stat().st_size // 1000, "kB")
