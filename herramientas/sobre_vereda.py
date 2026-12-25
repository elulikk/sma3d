"""Los cercos y porches estimados de 6_edificios.py, acomodados a la vereda ancha. Lo usa 11_chunks.py; edificios.json no cambia.

- Un cerco que quedó sobre la baldosa se corre hacia su casa, hasta salir de la vereda; donde no hay lugar, ese tramo no va.
- Un porche de barrio que caería sobre la baldosa no se pone: sus postes quedarían en el paso.
- El muro con reja puesto a mano va por el borde de la vereda: se corre hacia adentro de la manzana hasta el borde nuevo.
Las galerías y los porches puestos a mano no se tocan: son de cosas que están así en el lugar.
"""
import json, math
import numpy as np
import shapely
from shapely.geometry import LineString, Point, Polygon
from zona import *

AIRE = .25                          # del cerco corrido a la baldosa, y lo mínimo que se despega de la pared
PORCHE = 1.4, 1.45                  # cuánto sale y medio ancho, como los dibuja app/src/casas-rasgos.ts
BORDE_NUEVO = 6.1                   # de la calzada al muro con reja: justo atrás de la vereda ancha (ANCHA de 5_centro.py)

mundo = json.loads((SALIDA / "mundo.json").read_text(encoding="utf-8"))
N, PASO = mundo["n"], mundo["paso"]
h = np.fromfile(SALIDA / "terreno.bin", "<u2").reshape(N, N) / 20


def del_juego(x, y):
    """El terreno como lo dibuja el juego, igual que en 6_edificios.py."""
    u, v = (x - X0) / PASO, (Y1 - y) / PASO; i, j = int(u), int(v); a, b = u - i, v - j
    no, ne, so, se = h[j, i], h[j, i + 1], h[j + 1, i], h[j + 1, i + 1]
    return float(no + a * (ne - no) + b * (so - no) if a + b <= 1 else se + (1 - a) * (so - se) + (1 - b) * (ne - se))


def embaldosado(centro):
    """La unión de la baldosa de las veredas, en metros locales."""
    ox, oy = centro["origen"]
    t = [p for s in centro["veredas"] if s["v"] and not s["id"].startswith(("caminos-", "explanada-"))
         for p in shapely.polygons(np.array(s["v"]).reshape(-1, 3, 3)[:, :, :2] + (ox, oy)) if p.area > 1e-3]
    piso = shapely.union_all(shapely.buffer(t, .02, join_style="mitre")); shapely.prepare(piso)
    return piso


def sin_repetidos(puntos):
    """Puntos (x, y, altura) sin dos seguidos en el mismo lugar: un tramo sin largo rompe el dibujo."""
    sale = []
    for q in puntos:
        if not sale or math.dist(sale[-1][:2], q[:2]) >= .3:
            sale.append(q)
    return sale


def correr(tira, casa, piso, origen):
    """Una tira de cerco (x, y, altura, ...; relativa a la plaza) -> las tiras que quedan fuera de la baldosa. Sin nada encima, la misma."""
    ox, oy = origen
    p = np.array(tira, float).reshape(-1, 3)
    largo = LineString(p[:, :2] + (ox, oy)) if len(p) > 1 else None
    if largo is None or not piso.intersects(largo):
        return [tira]
    seguidos, hechas, antes = [], [], None
    def cortar():
        cada = seguidos[::2] + (seguidos[-1:] if len(seguidos) % 2 == 0 else [])
        puntos = sin_repetidos([(round(x - ox, 1), round(y - oy, 1), round(del_juego(x, y), 1)) for x, y in cada])
        if len(puntos) > 1:
            hechas.append([c for q in puntos for c in q])
        seguidos.clear()
    for d in np.arange(0, largo.length + .01, 1.5):
        q = np.array(largo.interpolate(min(d, largo.length)).coords[0]); punto = Point(q)
        if piso.intersects(punto.buffer(AIRE)):          # sobre la baldosa: hacia la pared más cercana de su casa
            pared = np.array(shapely.shortest_line(punto, casa.exterior).coords[1]); L = np.linalg.norm(pared - q)
            q = next((c for t in np.arange(.25, L - AIRE, .25) for c in [q + (pared - q) / L * t] if not piso.intersects(Point(c).buffer(AIRE))), None) if L > .5 else None
        if q is None or casa.intersects(Point(q).buffer(.1)):
            cortar(); antes = None
            continue
        if antes is not None and (piso.intersects(LineString([antes, q])) or casa.intersects(LineString([antes, q]))):
            cortar()
        seguidos.append((float(q[0]), float(q[1]))); antes = q
    cortar()
    return hechas


def porche_de(e, origen):
    """El contorno en el piso del porche de una casa de barrio."""
    ox, oy = origen; k, s = e["casa"][0], max(e["casa"][1], 0)
    lados = [(u, v) for r in e["anillos"] for q in [np.array(r, float).reshape(-1, 2) + (ox, oy)] for u, v in zip(q, np.roll(q, -1, 0))]
    u, v = lados[k]; L = float(np.linalg.norm(v - u)); t = (v - u) / L; n = np.array([t[1], -t[0]])
    sale, medio = PORCHE; medio = min(medio, L / 2); c = u + t * min(max(s, medio), L - medio)
    return Polygon([c - t * medio + n * .1, c + t * medio + n * .1, c + t * medio + n * sale, c - t * medio + n * sale])


def atras(tramo, manzanas, origen):
    """Un tramo de muro a mano (puntos x, y, altura relativos a la plaza), llevado atrás de la vereda ancha."""
    ox, oy = origen; sale = []
    for x, y, z in tramo:
        p = np.array((x + ox, y + oy))
        m = min(manzanas, key=lambda m: m.distance(Point(p)))
        for _ in range(2):          # en una esquina hay dos cordones: se aparta de uno y después del otro
            c = np.array(shapely.shortest_line(Point(p), m.exterior).coords[1]); d = float(np.linalg.norm(p - c))
            if not .05 < d < BORDE_NUEVO:
                break
            p = c + (p - c) / d * BORDE_NUEVO * (1 if m.contains(Point(p)) else -1)
        sale.append([round(float(p[0] - ox), 2), round(float(p[1] - oy), 2), round(del_juego(*p), 2)])
    return sin_repetidos(sale)


def acomodar(edificios, centro):
    """Cambia en el lugar los `edificios` leídos; devuelve cuántas cosas se movieron o sacaron."""
    piso, origen = embaldosado(centro), centro["origen"]
    ox, oy = origen
    cuenta = dict(porches=0, cercos_corridos=0, cercos_sacados=0, muros_a_mano=0)
    manzanas = [Polygon(list(zip(m[::2], m[1::2]))) for m in centro["manzanas"]]
    for e in edificios:
        if e.get("detalle", {}).get("cerco"):
            e["detalle"] = {**e["detalle"], "cerco": [q for t in e["detalle"]["cerco"] if len(q := atras(t, manzanas, origen)) > 1]}; cuenta["muros_a_mano"] += 1
        if e.get("casa") and e["casa"][2] & 1 and porche_de(e, origen).intersection(piso).area > .2:
            e["casa"] = [e["casa"][0], e["casa"][1], e["casa"][2] - 1, *e["casa"][3:]]; cuenta["porches"] += 1
        if not e.get("cerco"):
            continue
        casa = Polygon(np.array(e["anillos"][0], float).reshape(-1, 2) + (ox, oy)).buffer(0)
        casa = max(getattr(casa, "geoms", [casa]), key=lambda g: g.area)
        tiras = [t for vieja in e["cerco"][1:] for t in correr(vieja, casa, piso, origen)]
        if tiras != e["cerco"][1:]:
            if tiras:
                e["cerco"] = [e["cerco"][0], *tiras]; cuenta["cercos_corridos"] += 1
            else:
                del e["cerco"]; cuenta["cercos_sacados"] += 1
    return cuenta
