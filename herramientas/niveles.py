"""Arma docs/niveles.md: el nivel de detalle (0 a 10, Dublin es 10) de cada edificio. Los hechos a mano salen de niveles.json; el resto de las fichas, de cuánto traen.

    python herramientas/niveles.py
"""
import json, math
from collections import Counter
from zona import RAIZ, SALIDA

leer = lambda p: json.loads(p.read_text(encoding="utf-8"))
mano = leer(RAIZ / "herramientas/niveles.json")
fichas = leer(RAIZ / "app/public/texturas/edificios.json")["edificios"]
vias = [(v[2], list(zip(v[3][::2], v[3][1::2]))) for v in leer(SALIDA / "mundo.json")["vias"] if v[2] and v[0] != 2]
pos = {}
for k in leer(SALIDA / "chunks/indice.json")["chunks"]:
    d = leer(SALIDA / f"chunks/{k}.json"); ox, oy = d["origen"]
    for e in d["edificios"]:
        a = e["anillos"][0]; n = len(a) // 2
        pos[e["id"]] = (e["nombre"], round(sum(a[::2]) / n + ox), round(sum(a[1::2]) / n + oy))

calle = lambda e, n: min((math.hypot(x - e, y - n), c) for c, p in vias for x, y in p)[1]
usados = {i for q in mano for i in q["ids"]}
filas = []
for q in mano:
    p = next((pos[i] for i in q["ids"] if i in pos), None)
    filas.append((q["nivel"], q["nombre"], f"{calle(*p[1:])} (E {p[1]}, N {p[2]})" if p else "", q["nota"]))
for i, f in fichas.items():
    if i in usados or f.get("oculto"):
        continue
    nombre, e, n = pos.get(i, ("", None, None))
    if e is None and f.get("contorno"):
        a = f["contorno"]; e, n = (round(sum(c) / len(a)) for c in zip(*a))
    rasgos = sum(x in f for x in ("frente_ochava", "hastiales", "galeria", "torres", "balcones", "porches"))
    nivel = 5 if "frentes" in f or "volumenes" in f or rasgos >= 4 else 3 if rasgos >= 2 else 2
    filas.append((nivel, f.get("nombre") or nombre or f"Sin nombre ({i})", f"{calle(e, n)} (E {e}, N {n})" if e is not None else "", ""))
filas.sort(key=lambda q: (-q[0], q[2], q[1]))
cuenta = Counter(q[0] for q in filas)
texto = ["# Nivel de detalle de los edificios", "",
         "Escala de 0 a 10. **Dublin es el 10.** Los números son una estimación por cómo se hizo cada uno, no una revisión uno por uno.",
         "Se arma con `python herramientas/niveles.py`: no editar este archivo a mano. Los niveles hechos a mano están en `herramientas/niveles.json`.", "",
         "- **7 a 10:** modelados a mano, con fotos o capturas.", "- **5 y 6:** a mano más aproximados, o ficha con frentes propios.", "- **4:** posiciones y volúmenes correctos, sin detalle.",
         "- **2 y 3:** ficha simple con forma y colores de foto.", "- **0 y 1:** automáticos; no se listan.", "",
         "| Nivel | Cuántos |", "|---|---|", *[f"| {k} | {cuenta[k]} |" for k in sorted(cuenta, reverse=True)], "",
         "| Nivel | Edificio | Dónde | Notas |", "|---|---|---|---|", *["| " + " | ".join(str(x).replace("|", "/") for x in q) + " |" for q in filas]]
(RAIZ / "docs/niveles.md").write_text("\n".join(texto) + "\n", encoding="utf-8")
print(len(filas), "filas", dict(sorted(cuenta.items(), reverse=True)))
