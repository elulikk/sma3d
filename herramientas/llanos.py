"""Fondos de valle que el relieve de origen (30 m) trae en rampa: ahí el piso es llano hasta el arroyo, y recién después arranca la montaña, más empinada.

Lo usa 4_hornear.py antes de acomodar los cauces. Cada llano: hasta dónde llega (`borde`, puntos este, norte de oeste a este), desde qué línea se copia la altura
(`desde`, norte) y cuánto sube por metro hacia el norte. Al norte del borde la ladera se apura para llegar a su altura de siempre en `ladera` metros."""
import numpy as np

# Entre Los Cipreses y el arroyo Calbuco, por fotos y aclaración del usuario (25/12/2026): Amancay es casi plana hasta el puente
LLANOS = [dict(borde=[(1100, 634), (1150, 642), (1200, 635), (1250, 640), (1300, 654), (1320, 650), (1340, 632), (1360, 620), (1400, 623), (1440, 615), (1480, 607), (1520, 604), (1560, 609), (1600, 618), (1640, 652), (1690, 728)],
               desde=530, sube=.008, ladera=62, este=(1595, 1720), oeste=(1180, 1100))]
suave = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))


def aplanar(h, x0, y1, paso):
    """Devuelve el relieve con los llanos puestos. Solo baja el piso, nunca lo sube."""
    n = len(h); x = x0 + np.arange(n) * paso; y = y1 - np.arange(n) * paso; sale = h.copy()
    for l in LLANOS:
        bx, by = np.array(l["borde"], float).T; norte = np.interp(x, bx, by)
        j = (y1 - l["desde"]) / paso; a = int(j); base = h[a] * (1 - (j - a)) + h[a + 1] * (j - a); base = np.convolve(np.pad(base, 2, "edge"), np.ones(5) / 5, "valid")
        X, Y = np.meshgrid(x, y); meta = base[None] + (Y - l["desde"]) * l["sube"]
        w = (1 - suave(0, l["ladera"], Y - norte[None])) * suave(l["desde"] - 10, l["desde"] + 20, Y) * (1 - suave(*l["este"], X)) * (1 - suave(*l["oeste"], X) if l["oeste"][0] < l["oeste"][1] else suave(l["oeste"][1], l["oeste"][0], X))
        sale += np.minimum(meta - h, 0) * w
    return sale
