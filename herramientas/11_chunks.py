"""Reparte el centro en cuadrados de 250 m -> datos/chunks/<columna>_<fila>.json, indice.json y lejos.bin.

Se corre después de 5_centro.py, 6_edificios.py, 9_muebles.py, 10_arboles.py y 10_calle.py. Lo único que cambia de lo que ellos arman: corta la vereda al pie de cada árbol.
- Cada cuadrado trae completo lo suyo: piso, edificios y muebles. Lo que cruza un borde va entero al cuadrado de su centro.
- indice.json: qué cuadrados hay, con la huella de su contenido (así solo se vuelve a bajar lo que cambió), y lo que hace falta en todos lados.
- lejos.bin: volúmenes y pisos de todo, con el color promedio de cada textura. Está siempre cargado y se ve donde no hay cuadrado completo.
Los troncos (10_arboles.py) y los carteles de calles (7_carteles.py) ya se cargan solos por cercanía, aparte.
"""
import hashlib, json, shutil, zlib
from collections import defaultdict
import numpy as np
import shapely
from PIL import Image
from shapely import STRtree
import ediciones
from arboles_vereda import cuadrado
from estaciones import estaciones
from sobre_vereda import acomodar
from zona import *

LADO, FINO, HUNDE = 250, .02, .05      # metros del cuadrado, y precisión de los volúmenes lejanos (enteros de 16 bits: hasta 655 m); y cuánto baja la tierra al pie de un árbol
TEXTURAS = RAIZ / "app/public/texturas"
leer = lambda n: json.loads((CRUDO / f"{n}.json").read_text(encoding="utf-8"))
centro, casas, muebles = leer("centro"), leer("edificios"), leer("muebles")
ox, oy = centro["origen"]; assert casas["origen"] == muebles["origen"] == [ox, oy]
cat_casas, cat_veredas = (json.loads((TEXTURAS / f"{n}.json").read_text(encoding="utf-8")) for n in ("edificios", "veredas"))


def cual(x, y):
    """Cuadrado de un punto del mundo: columna desde el oeste, fila desde el norte."""
    return int((x - X0) // LADO), int((Y1 - y) // LADO)


esquina = lambda k: (X0 + k[0] * LADO, Y1 - k[1] * LADO)      # la del noroeste
nuevo = lambda: dict(veredas=[], cordon=[], pasto=[], lote=[], cebra=[], edificios=[], puestos=defaultdict(list), calle=dict(puestos=defaultdict(list), cables=[]), arbolado=dict(puestos=defaultdict(list)), enteras=[], al_pie=[])
chunks = defaultdict(nuevo)


def mover(v, k, paso):
    """De relativo a la plaza a relativo a la esquina del cuadrado."""
    ex, ey = esquina(k); v = np.array(v, float).reshape(-1, paso); v[:, 0] += ox - ex; v[:, 1] += oy - ey
    return v.round(2).ravel().tolist()


# ---------- el cuadrado de tierra de cada árbol de vereda: se le saca a la baldosa, y lo de adentro pasa a ser tierra o pasto, un poco más abajo
alcorques = json.loads((CRUDO / "alcorques.json").read_text(encoding="utf-8"))
huecos = [(cuadrado(x - ox, y - oy, (ex, ey), lado), capa) for x, y, ex, ey, lado, capa, _ in alcorques["cuadrados"]]; arbol_huecos = STRtree([h for h, _ in huecos])
al_pie = {"umbria": [], "pasto": []}
enteras = {s["id"]: s["v"] for s in centro["veredas"]}       # de lejos no se ven: el volumen lejano va sin cortar


def en_triangulos(g, t, baja=0):
    """Un pedazo del triángulo `t`, en triángulos sobre su mismo plano."""
    if abs(np.linalg.det(np.column_stack([t[:, :2], np.ones(3)]))) < 1e-4:
        return []      # un triángulo sin superficie (puntos en fila al redondear): no hay nada que cortar
    M = np.linalg.solve(np.column_stack([t[:, :2], np.ones(3)]), t[:, 2]); out = []
    for p in getattr(g, "geoms", [g]):
        if p.geom_type == "Polygon" and p.area > 2e-4:
            for q in shapely.constrained_delaunay_triangles(p).geoms:
                c = np.array(shapely.geometry.polygon.orient(q, 1).exterior.coords)[:3, :2]
                if q.area > 5e-5:
                    out.append(np.column_stack([c, c @ M[:2] + M[2] - baja]).ravel())
    return out


for s in centro["veredas"]:
    if not s["v"] or s["id"].startswith(("caminos-", "explanada-")):
        continue
    t = np.array(s["v"]).reshape(-1, 3, 3); forma = shapely.polygons(t[:, :, :2]); tocados, cuales = arbol_huecos.query(forma, predicate="intersects"); sale, tapa = [], []
    for i in np.unique(tocados):
        resto = forma[i]
        for j in cuales[tocados == i]:
            hueco, capa = huecos[j]; al_pie[capa] += en_triangulos(forma[i].intersection(hueco), t[i], HUNDE); tapa += en_triangulos(resto.intersection(hueco), t[i]); resto = resto.difference(hueco)
        sale += en_triangulos(resto, t[i])
    if len(tocados):
        s["v"] = np.concatenate([np.delete(t, np.unique(tocados), 0).ravel(), *sale]).round(3).tolist()
    if tapa:                    # la baldosa que iría en los cuadrados: la app la dibuja cuando no hay árboles
        s["tapa"] = np.concatenate(tapa).round(3).tolist()
arbolado = defaultdict(list)       # lo del pie de cada árbol: aparte, porque sin árboles no se dibuja
for x, y, ex, ey, lado, _, con in alcorques["cuadrados"]:
    arbolado["alcorque"].append([x - ox, y - oy, round(float(np.arctan2(ey, ex)), 3), lado, *([{"con": con}] if con else [])])
for tipo, x, y, giro, tam in alcorques["muebles"]:
    arbolado[tipo].append([x - ox, y - oy, giro, tam])

for s in centro["veredas"]:
    v = np.concatenate([np.array(s["v"]).reshape(-1, 3)[:, :2], np.array(s.get("borde", [])).reshape(-1, 4)[:, :2]]); k = cual(*(v.min(0) + v.max(0)) / 2 + (ox, oy))
    chunks[k]["enteras"].append(mover(enteras[s["id"]], k, 3)); chunks[k]["veredas"].append({**s, "v": mover(s["v"], k, 3), **({"borde": mover(s["borde"], k, 4)} if "borde" in s else {}), **({"tapa": mover(s["tapa"], k, 3)} if "tapa" in s else {})})
for capa in ("cordon", "pasto", "lote", "cebra", "umbria"):       # triángulo por triángulo: no se corta nada, no quedan rendijas
    t = np.array(centro[capa]).reshape(-1, 9); c = np.column_stack([t[:, [0, 3, 6]].mean(1) + ox, t[:, [1, 4, 7]].mean(1) + oy])
    donde = defaultdict(list)
    for i, p in enumerate(c):
        donde[cual(*p)].append(i)
    for k, i in donde.items():
        chunks[k][capa] = mover(t[i], k, 3)
for capa, l in al_pie.items():
    for t in l:
        chunks[cual(t[::3].mean() + ox, t[1::3].mean() + oy)]["al_pie"].append((capa, t))
print("sobre la vereda ancha:", acomodar(casas["edificios"], centro))      # cercos y porches estimados; edificios.json no cambia
for e in casas["edificios"]:
    a = np.array(e["anillos"][0]).reshape(-1, 2); k = cual(*(a.min(0) + a.max(0)) / 2 + (ox, oy))
    chunks[k]["edificios"].append({**e, "anillos": [mover(r, k, 2) for r in e["anillos"]], **{q: mover(e[q], k, 3) for q in ("tejado", "cierre", "filo")}, **({"detalle": {**e["detalle"], **{q: [np.array(mover(r, k, 3)).reshape(-1, 3).tolist() for r in e["detalle"][q]] if q == "cerco" else
        np.array(mover(e["detalle"][q], k, 3)).reshape(-1, 3).tolist() for q in ("cerco", "chimeneas", "mastil", "portico", "senda", "playa", "losas", "adoquin") if e["detalle"].get(q)}}} if e.get("detalle") else {}), **({"cerco": [e["cerco"][0], *(mover(r, k, 3) for r in e["cerco"][1:])]} if e.get("cerco") else {})})
def repartir(puestos, donde):
    """Cada puesto, al cuadrado de su lugar; `donde(cuadrado)` es la lista por tipo que lo recibe."""
    for tipo, l in puestos.items():
        for q in l:
            k = cual(q[0] + ox, q[1] + oy); ex, ey = esquina(k)
            donde(chunks[k])[tipo].append([round(q[0] + ox - ex, 2), round(q[1] + oy - ey, 2), *q[2:]])


calle = leer("calle"); assert calle["origen"] == [ox, oy]           # postes, cables y demás (10_calle.py): aparte, para poder apagarlos
repartir(muebles["puestos"], lambda c: c["puestos"])
repartir(calle["puestos"], lambda c: c["calle"]["puestos"])
repartir(arbolado, lambda c: c["arbolado"]["puestos"])
for x1, y1, x2, y2, t in calle["cables"]:                           # cada tendido va al cuadrado de su medio
    k = cual((x1 + x2) / 2 + ox, (y1 + y2) / 2 + oy); ex, ey = esquina(k); dx, dy = ox - ex, oy - ey
    chunks[k]["calle"]["cables"].append([round(x1 + dx, 2), round(y1 + dy, 2), round(x2 + dx, 2), round(y2 + dy, 2), t])

# ---------- lo lejano: mismas formas, sin texturas
a_lineal = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
a_srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 0) ** (1 / 2.4) - .055)
hexa = lambda h: a_lineal(np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255)
promedio = lambda f: a_lineal(np.asarray(Image.open(f).convert("RGB"), float) / 255).mean((0, 1))
casa = {n: promedio(TEXTURAS / "edificios" / f) for n, f in cat_casas["texturas"].items()}
vereda = {n: promedio(TEXTURAS / "veredas" / t["archivo"]) for n, t in cat_veredas["texturas"].items()}
vereda["comun"] = vereda["comun"] * np.array((.69, .55, .49))     # de lejos, el promedio de los tonos que le pone centro.ts
ripio = promedio(TEXTURAS / "suelos/ripio.jpg")
MEDIOS = {n: hexa(f["medio"]) for n, f in cat_casas["fotos"].items() if n != "tejuela"}

def tinte(e, muro, h):
    """Como `aTinte` en edificios.ts: un color de ficha es el que se quiere ver."""
    c, m, luz = hexa(h), MEDIOS.get(muro), np.array((.2126, .7152, .0722))
    return np.minimum(c / m, 3) if m is not None and h in e.get("finales", ()) and c @ luz <= 2.5 * (m @ luz) else c
SUELOS = {"cordon": (.315, .315, .3025), "pasto": (.1025, .1375, .045), "lote": (.15, .1575, .0725), "umbria": (.0725, .07, .035), "cebra": tuple(hexa("#cfcfc8"))}     # el medio de los dos tonos de centro.ts


class Malla:
    """Vértices sin repetir, con color, e índices de triángulos."""
    def __init__(self):
        self.v, self.i = {}, []

    def suma(self, tris, color):
        c = tuple(np.clip(np.round(a_srgb(np.array(color)) * 255), 0, 255).astype(int).tolist())
        for p in np.round(np.asarray(tris, float).reshape(-1, 3) / FINO).astype(int).tolist():
            self.i.append(self.v.setdefault((*p, *c), len(self.v)))

    def bytes(self):
        a = np.array(list(self.v), int).reshape(-1, 6); assert len(a) < 65536 and (not len(a) or np.abs(a[:, :3]).max() < 32768)
        return a[:, :3].astype("<i2").tobytes() + np.array(self.i, "<u2").tobytes() + a[:, 3:].astype("u1").tobytes(), [len(a), len(self.i)]


def volumen(m, e, base):
    alero = e["piso"] + e["pisos"] * e["alto"]; bajo = "piedra" if e["bajo"] == "vidriera" else e["bajo"]
    color_bajo = e.get("color_bajo") or (e["color"] if bajo == e["muro"] else "#ffffff"); n = 0
    for r in e["anillos"]:
        q = np.array(r).reshape(-1, 2)
        for a, b in zip(q, np.roll(q, -1, 0)):
            cara = e["caras"][n]; n += 1
            ventana = "-ventana" if cara and np.hypot(*(b - a)) >= 1.8 and e["alto"] >= 2.9 else ""
            pisos = []
            for p in range(e["pisos"]):
                if p and p == e["pisos"] - 1 and e.get("ultimo"):
                    c = casa.get(e["ultimo"] + ventana, casa[e["ultimo"]]) * tinte(e, e["ultimo"], e["color_ultimo"])
                elif p:
                    c = casa.get(e["muro"] + ventana, casa[e["muro"]]) * tinte(e, e["muro"], e["color"])
                else:
                    c = casa["vidriera"] if ventana and cara == 2 else casa.get(bajo + ventana, casa[bajo]) * tinte(e, bajo, color_bajo)
                z0, z1 = (e["fondo"] if not p else e["piso"] + p * e["alto"]), e["piso"] + (p + 1) * e["alto"]
                if pisos and np.allclose(pisos[-1][2], c, atol=.004):
                    pisos[-1][1] = z1
                else:
                    pisos.append([z0, z1, c])
            for z0, z1, c in pisos:
                A, B, C, D = [*a, z0 - base], [*b, z0 - base], [*b, z1 - base], [*a, z1 - base]
                m.suma([A, B, C, A, C, D], c)
    alzar = lambda v, z: np.array(v, float).reshape(-1, 3) + (0, 0, z - base)
    m.suma(alzar(e["tejado"], alero + .06), casa[e["techo"]] * tinte(e, e["techo"], e["tinte"]))
    if e["cierre"]:
        m.suma(alzar(e["cierre"], alero), casa["madera"] * (tinte(e, "madera", e["color"]) if e["muro"] == "madera" else hexa("#e6cfb4")))
    d = e.get("detalle", {})
    for f in ([d["frente_ochava"]] if d.get("frente_ochava") else []) + d.get("frentes", []):
        frente_ochava(m, e, base, f)
    for v in d.get("volumenes", []):
        q = np.array(e["anillos"][0]).reshape(-1, 2); a, b = q[v["lado"]], q[(v["lado"] + 1) % len(q)]; u = (b - a) / np.hypot(*(b - a)); n = np.array([u[1], -u[0]]); z = e["piso"] - base
        r = [[*(a + u * (v["en"] + s * v["ancho"] / 2) + n * o), h] for o, h in ((v["sale"], v["alto"]), (-v["hondo"], v["atras"])) for s in (-1, 1)]; A, B, D, C = [[x, y, z + h] for x, y, h in r]
        baja = lambda k: [k[0], k[1], z + v["desde"] if v["desde"] else e["fondo"] - base]
        for s, t in ((A, B), (B, C), (C, D), (D, A)):
            m.suma([baja(s), baja(t), t, baja(s), t, s], casa[v["muro"]] * tinte(e, v["muro"], v["color"]))
        m.suma([A, B, C, A, C, D], casa["chapa"] * tinte(e, "chapa", v.get("techo") or e["tinte"]))


def frente_ochava(m, e, base, f):
    """Las torres y el cuerpo de vidrio de una ochava (app/src/ochava.ts), en pocas caras."""
    q = np.array(e["anillos"][0]).reshape(-1, 2); a = q[f["lado"]]; b = q[(f["lado"] + 1) % len(q)]
    L = float(np.hypot(*(b - a))); d = (b - a) / L; n = np.array([d[1], -d[0]]); z0 = e["piso"] - base; medio = f.get("en", L / 2); p = lambda s, o, z: [*(a + d * s + n * o), z]
    pared, techo, vidrio = casa["madera"] * tinte(e, "madera", e["color"]), casa[e["techo"]] * tinte(e, e["techo"], e["tinte"]), casa["vidriera"]
    def caja(s0, s1, o0, o1, desde, hasta, color):
        r = [(s0, o1), (s1, o1), (s1, o0), (s0, o0)]
        for (s, o), (t, u) in zip(r, r[1:] + r[:1]):
            A, B, C, D = p(s, o, desde), p(t, u, desde), p(t, u, hasta), p(s, o, hasta); m.suma([A, B, C, A, C, D], color)
        return r
    def aguas(ancho, o0, o1, z, alto):
        c = ancho / 2 + .3
        for s in (-c, c):
            A, B, C, D = p(medio + s, o0, z), p(medio + s, o1, z), p(medio, o1, z + alto), p(medio, o0, z + alto); m.suma([A, B, C, A, C, D], techo)
    if f.get("hastial"):
        h = f["hastial"]; v, alero, c = h.get("vuelo", .5), z0 + e["pisos"] * e["alto"], h["ancho"] / 2; t = h.get("muro") or ("madera" if e["muro"] == "revoque" else e["muro"])
        color = casa[t] * tinte(e, t, h.get("color") or (e["color"] if t == e["muro"] else (e["detalle"].get("madera") or "#c4935c"))); desde = z0 + h["desde"] * e["alto"] if h["desde"] else e["fondo"] - base
        if h["sube"]:
            caja(medio - c, medio + c, -h["hondo"], v, alero, alero + h["sube"], color)
        if h["desde"] < e["pisos"]:
            caja(medio - c, medio + c, 0, v, desde, alero, casa[e["muro"]] * tinte(e, e["muro"], e["color"]))
        m.suma([p(medio - c, v, alero + h["sube"]), p(medio + c, v, alero + h["sube"]), p(medio, v, alero + h["sube"] + h["punta"])], color); aguas(h["ancho"], -h["hondo"], v + .5, alero + h["sube"], h["punta"])
    if f.get("portico"):
        q = f["portico"]; aguas(q["ancho"], 0, q["sale"] + .35, z0 + q["alto"], q["punta"])
    W = f.get("torres", {}).get("ancho", 0)
    if W:
        tope = z0 + f["torres"]["pisos"] * 2.9
        for s in (0, L - W):
            r = caja(s, s + W, .4 - W, .4, e["fondo"] - base, tope, pared); c = (s + W / 2, .4 - W / 2); alero = [(c[0] + (x - c[0]) * 1.3, c[1] + (y - c[1]) * 1.3) for x, y in r]
            for (x, y), (t, u) in zip(alero, alero[1:] + alero[:1]):
                m.suma([p(x, y, tope), p(t, u, tope), p(*c, tope + f["torres"]["punta"])], techo)
    if f.get("vidrio"):
        v = f["vidrio"]; bajo, z1, z2 = z0 + 2.95, z0 + 2.95 + v["alto"], z0 + 2.95 + v["alto"] + v["punta"]; c, o = L / 2, .3 + v["quiebre"]
        for s, t in ((W, 1), (L - W, -1)):
            A, B, C, D = p(s, .3, bajo), p(c, o, bajo), p(c, o, z2), p(s, .3, z1); m.suma([A, B, C, A, C, D] if t > 0 else [B, A, D, B, D, C], vidrio)
            A, B, C, D = p(s, .75, z1 + .12), p(c, o + .45, z2 + .12), p(c, -3.4, z2 + .12), p(s, -3.4, z1 + .12); m.suma([A, B, C, A, C, D] if t > 0 else [B, A, D, B, D, C], techo)
        r = caja(W, L - W, -8.5, -3, z0 + e["pisos"] * e["alto"] - .3, z2 - .45, pared); m.suma([p(*r[k], z2 - .4) for k in (0, 1, 2, 0, 2, 3)], techo)


destino = SALIDA / "chunks"
if destino.exists():
    shutil.rmtree(destino)
destino.mkdir()
indice, lejos = {}, b""
for k in sorted(chunks):
    c = chunks[k]; ex, ey = esquina(k); enteras_k, al_pie_k = c.pop("enteras"), c.pop("al_pie")
    if not (c["calle"]["puestos"] or c["calle"]["cables"]):
        del c["calle"]
    if not c["arbolado"]["puestos"]:
        del c["arbolado"]
    alturas = [v for s in c["veredas"] for v in s["v"][2::3] + s.get("borde", [])[2::4]] + c["cordon"][2::3] + c["lote"][2::3] + [e["piso"] for e in c["edificios"]]
    base = round(float(np.median(alturas))) if alturas else 0      # un cuadrado puede tener solo muebles
    lejanas, suelo = Malla(), Malla()
    for e in c["edificios"]:
        if not ediciones.se_fue(e):
            volumen(lejanas, ediciones.con_cambios(e), base)       # el cuadrado va sin cambios: los pone la app
    bajar = lambda v: np.array(v).reshape(-1, 3) - (0, 0, base)
    for s, v in zip(c["veredas"], enteras_k):
        suelo.suma(bajar(v), vereda.get(cat_veredas["veredas"].get(s["id"]), vereda["comun"]))
        for t in np.array(s.get("borde", [])).reshape(-1, 3, 4):      # del ripio de la calle al pasto del lote
            f = min(1, t[:, 3].mean() * 1.2); suelo.suma(t[:, :3] - (0, 0, base), ripio * (1 - f) + np.array(SUELOS["lote"]) * f)
    for capa, color in SUELOS.items():
        if c.get(capa):
            suelo.suma(bajar(c[capa]), color)
    for capa, t in al_pie_k:
        c.setdefault(capa, []).extend(mover(t, k, 3))
    texto = json.dumps({"origen": [ex, ey], **c}, ensure_ascii=False, separators=(",", ":")).encode()
    nombre = f"{k[0]}_{k[1]}"; (destino / f"{nombre}.json").write_bytes(texto)
    partes = [m.bytes() for m in (lejanas, suelo)]; lejos += b"".join(b for b, _ in partes)
    indice[nombre] = {"huella": hashlib.sha256(texto).hexdigest()[:10], "base": base, "casas": partes[0][1], "suelo": partes[1][1]}
    print(nombre, len(c["edificios"]), "edificios,", len(c["veredas"]), "veredas,", sum(map(len, c["puestos"].values())), "muebles,", round(len(texto) / 1e3), "kB | lejos", partes[0][1], partes[1][1])
(destino / "lejos.bin").write_bytes(zlib.compress(lejos, 9))
hitos = [{q: e[q] for q in ("id", "piso", "anillos")} for e in casas["edificios"] if cat_casas["edificios"].get(e["id"], {}).get("hito")]
(destino / "indice.json").write_text(json.dumps({"lado": LADO, "esquina": [X0, Y1], "fino": FINO, "alto": centro["alto"], "borde": centro["borde"], "tierra": centro["tierra"], "manzanas": centro["manzanas"], "rampas": centro["rampas"], "asfalto": centro["asfalto"], "hormigon": centro["hormigon"], "estaciones": estaciones(),
    "hitos": {"origen": [ox, oy], "edificios": hitos}, "chunks": indice}, separators=(",", ":")), encoding="utf-8")
print(len(indice), "cuadrados |", sum(len(c["edificios"]) for c in chunks.values()), "edificios | lejos.bin", round((destino / "lejos.bin").stat().st_size / 1e3), "kB | indice", round((destino / "indice.json").stat().st_size / 1e3), "kB | hitos", len(hitos))
hay = defaultdict(list)
for grupo in (muebles["puestos"], calle["puestos"], arbolado):
    for tipo, l in grupo.items():
        hay[tipo] += [(q[0] + ox, q[1] + oy) for q in l]
ediciones.avisar("edificio", ediciones.edificios_sin_duenio(casas["edificios"], ediciones.casas_simples())); ediciones.avisar("objeto", ediciones.sin_duenio("objeto", hay))
