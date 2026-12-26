"""Fondos de valle que el relieve de origen (30 m) trae en rampa: ahí el piso es llano hasta el arroyo, y recién después arranca la montaña, más empinada.

Lo usa 4_hornear.py antes de acomodar los cauces. Cada llano: hasta dónde llega (`borde`, puntos este, norte de oeste a este), desde qué línea se copia la altura
(`desde`, norte) y cuánto sube por metro hacia el norte (negativo: baja hacia el arroyo, que corre más abajo que las calles). Al norte del borde la ladera se apura para llegar a su altura de siempre en `ladera` metros."""
import numpy as np

# Entre Los Cipreses y el arroyo Calbuco, por fotos y aclaración del usuario (25/12/2026): Amancay es casi plana hasta el puente
LLANOS = [dict(borde=[(1000, 615), (1050, 630), (1100, 658), (1150, 664), (1200, 657), (1250, 662), (1300, 676), (1320, 672), (1340, 656), (1360, 644), (1400, 646), (1440, 638), (1480, 632), (1520, 628), (1560, 632), (1600, 641), (1640, 668), (1690, 735)],
               desde=530, sube=-.01, ladera=62, este=(1630, 1730), oeste=(1090, 1000))]
# Calles al pie del cerro que el relieve de origen trepa: `eje` (este, norte, altura) y, a cada lado, `piso` metros a nivel (más que una celda de 20 m, si no la
# calle queda torcida) y `ladera` metros en los que el cerro recupera su altura.
# Obeid y Sarmiento, por aclaración del usuario (25/12/2026): la esquina no es en subida; el origen la ponía 8 m arriba.
AL_PIE = [dict(eje=[(598, 93, 651.9), (631, 11, 652.3), (627, 5, 652.3), (546, -58, 651.6), (534, -65, 651.5)], piso=26, ladera=80)]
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
    return al_pie(sale, x, y)


def al_pie(h, x, y):
    """Baja lo que tapa las calles de AL_PIE. Tampoco sube nada."""
    X, Y = np.meshgrid(x, y); sale = h.copy()
    for l in AL_PIE:
        cerca, meta = np.full(h.shape, np.inf), np.zeros(h.shape); e = np.array(l["eje"], float)
        for (ax, ay, az), (bx, by, bz) in zip(e[:-1], e[1:]):
            dx, dy = bx - ax, by - ay; t = np.clip(((X - ax) * dx + (Y - ay) * dy) / (dx * dx + dy * dy), 0, 1); d = np.hypot(X - ax - t * dx, Y - ay - t * dy)
            meta = np.where(d < cerca, az + t * (bz - az), meta); cerca = np.minimum(cerca, d)
        sale += np.minimum(meta - h, 0) * (1 - suave(l["piso"], l["piso"] + l["ladera"], cerca))
    return sale


if __name__ == "__main__":  # para ponérselo a un terreno.bin ya hecho; después, comprimir-terreno.mjs
    from zona import SALIDA, X0, Y1
    f = SALIDA / "terreno.bin"; a = np.fromfile(f, "<u2"); n = round(len(a) ** .5); h = a.reshape(n, n) / 20
    b = (al_pie(h, X0 + np.arange(n) * 20, Y1 - np.arange(n) * 20) * 20).round().astype("<u2"); b.tofile(f); print("puntos movidos:", (a != b.ravel()).sum())
