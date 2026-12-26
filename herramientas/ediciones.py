"""Los cambios hechos con SMA 3D Editor (app/public/datos/ediciones.json). La app los aplica sola al cargar (app/src/ediciones.ts): acá solo hace falta
ponerlos en los volúmenes lejanos (11_chunks.py) y avisar si alguno se quedó sin su edificio, árbol u objeto. Nada de esto escribe en ese archivo."""
import json, math, zlib
import numpy as np
from shapely.geometry import LineString, Polygon
from shapely.geometry.polygon import orient
from techos import PEGADO, techo_dos_aguas, techo_faldones
from zona import SALIDA

TOLERANCIA = 1.5        # metros: igual que en ediciones.ts
_f = SALIDA / "ediciones.json"
EDICIONES = json.loads(_f.read_text(encoding="utf-8")) if _f.exists() else {"formato": 1, "edificios": {}, "cosas": []}
assert EDICIONES["formato"] in (1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15), "ediciones.json: formato desconocido"


def techo(e, forma):
    """Techo nuevo para un edificio ya armado, en los ejes de su contorno."""
    p = orient(Polygon(*(lambda r: (r[0], r[1:]))([np.array(a).reshape(-1, 2) for a in e["anillos"]])).buffer(0), 1)
    r = p.minimum_rotated_rectangle.exterior.coords; W = min(LineString(c).length for c in zip(r, r[1:])); pend = min(math.tan(math.radians(38)), 5.5 / (W / 2)); pegado = 0 in e["caras"]
    t = techo_dos_aguas(p, PEGADO if pegado else .5, pend) if forma == "dos-aguas" else techo_faldones(p, PEGADO if pegado else .45, pend) if forma == "faldones" else None
    if not t:
        import shapely
        t = [[[x, y, 0] for x, y in list(k.exterior.coords)[:3]] for k in shapely.constrained_delaunay_triangles(p).geoms], [], []
    return [[float(v) for k in q for punto in k for v in punto] for q in t[:3]]


def se_fue(e):
    """Movido o borrado con el editor: su cuadrado ya no lo dibuja, tampoco de lejos (mudados.ts dibuja los movidos a cualquier distancia)."""
    c = EDICIONES["edificios"].get(e["id"], {}).get("cambios", {}); return "lugar" in c or "fuera" in c


def con_cambios(e):
    """El edificio como lo dejó el editor, en lo que se nota de lejos."""
    c = EDICIONES["edificios"].get(e["id"])
    if not c:
        return e
    c = c["cambios"]; n = {**e}; finales = set(e.get("finales", ()))
    def visto(color):
        if color.lower() != "#ffffff":
            finales.add(color)
        return color
    n["pisos"] = c.get("pisos", e["pisos"])
    if c.get("muro", e["muro"]) != e["muro"]:
        n["muro"] = c["muro"]; n["color"] = "#ffffff"; n["bajo"] = c["muro"] if e["bajo"] == e["muro"] else e["bajo"]
    if "color" in c:
        n["color"] = visto(c["color"])
    if "planta_baja" in c:      # también si es la que traía: las paredes pueden haberla arrastrado a su material nuevo
        n["bajo"] = c["planta_baja"]
        if c["planta_baja"] != e["bajo"]:
            n.pop("color_bajo", None)
        elif n["muro"] != e["muro"] and e["bajo"] == e["muro"]:
            n.setdefault("color_bajo", e["color"])
    if "color_bajo" in c:
        n["color_bajo"] = visto(c["color_bajo"])
    if c.get("techo", e["techo"]) != e["techo"]:
        n["techo"] = c["techo"]; n["tinte"] = "#ffffff"
    if "color_techo" in c:
        n["tinte"] = visto(c["color_techo"])
    if c.get("forma", e["forma"]) != e["forma"]:
        n["forma"] = c["forma"]; n["tejado"], n["cierre"], n["filo"] = techo(e, c["forma"])
    if finales:
        n["finales"] = sorted(finales)
    return n


def sin_duenio(clase, hay):
    """Los cambios cuyo original ya no está. `hay`: {tipo: [(este, norte), ...]} de todo lo generado."""
    sale = []
    for c in EDICIONES["cosas"]:
        if c["clase"] == clase and "de" in c:
            l = np.array(hay.get(c["tipo"], []), float).reshape(-1, 2)
            if not len(l) or np.hypot(*(l - c["de"]).T).min() > TOLERANCIA:
                sale.append(f"{c['tipo']} en E {c['de'][0]:.0f} N {c['de'][1]:.0f}")
    return sale


def casas_simples():
    """Ids de las casas de fuera de los cuadrados, como quedaron en casas.bin (13_edificios_lejos.py)."""
    f = SALIDA / "casas.bin"
    if not f.exists():
        return set()
    b = zlib.decompress(f.read_bytes()); o = 4 + int.from_bytes(b[:4], "little"); ids = set()
    cuadrados = json.loads(b[4:o])["cuadrados"]
    for _, _, n, *_ in cuadrados:      # por cuadrado: ids, parte, lados, 5 columnas de un byte, piso y los vértices
        q = np.frombuffer(b, "<u4", n, o); partes = np.frombuffer(b, "u1", n, o + 4 * n); vertices = int(np.frombuffer(b, "u1", n, o + 5 * n).sum())
        ids |= {f"{i}-{p}" if p else str(i) for i, p in zip(q, partes)}; o += 13 * n + 4 * vertices
    assert o == len(b), "casas.bin: no coincide con lo que se espera"
    return ids


def edificios_sin_duenio(edificios, simples):
    """Los cambios de edificios que ya no están, y los de frentes de un contorno que ahora tiene otros lados."""
    propios = {i: c for i, c in EDICIONES["edificios"].items() if "copia" not in c}; copias = {i: c["copia"] for i, c in EDICIONES["edificios"].items() if "copia" in c}
    lados = {e["id"]: sum(len(a) // 2 for a in e["anillos"]) for e in edificios}
    cercos = {c["casa"] for c in EDICIONES.get("cercos", ()) if "casa" in c} - set(EDICIONES["edificios"])
    return sorted(i for i in cercos if i not in lados and i not in simples) + sorted(i for i, c in propios.items() if (c["cambios"].get("frentes", {}).get("lados", lados[i]) != lados[i] if i in lados else i not in simples)) + sorted(i for i, de in copias.items() if de not in lados and de not in simples)


def avisar(que, sale):
    if sale:
        print(f"ATENCIÓN: {len(sale)} cambios del editor sin su {que}: {'; '.join(sale)}. Abrí el editor para revisarlos.")
