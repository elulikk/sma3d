"""Mapas de normales a partir de las mismas alturas con que se dibuja cada textura (convención OpenGL: verde hacia arriba)."""
import numpy as np
from PIL import Image
from scipy import ndimage as nd


def guardar_normal(destino, alto, vidrio=None, suave=.7, calidad=84, azul=None):
    """`alto`: relieve en píxeles de la propia imagen, así la inclinación sale real. Se repite sin costura.
    `vidrio`: dónde refleja (0 a 1). Va en el azul: un mapa común nunca baja de la mitad, así que azul 0 quiere decir vidrio.
    `azul`: otra cosa para guardar en ese canal, en los mapas que solo lee un sombreador propio."""
    h = nd.gaussian_filter(np.asarray(alto, float), suave, mode="wrap")
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2; dy = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) / 2     # la fila 0 es la de arriba
    n = np.stack([-dx, -dy, np.ones_like(h)], -1); n = n / np.linalg.norm(n, axis=-1, keepdims=True) * .5 + .5
    if vidrio is not None: n[..., 2] *= 1 - vidrio
    if azul is not None: n[..., 2] = azul
    Image.fromarray((np.clip(n, 0, 1) * 255).round().astype("uint8")).save(destino, quality=calidad, subsampling=0, optimize=True)
