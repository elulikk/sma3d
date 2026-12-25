"""El catálogo de props (app/public/texturas/props.json) para los scripts. `prop(clave, datos)` da el modelo y sus datos completos."""
import json
from pathlib import Path

CATALOGO = {p["clave"]: p for p in json.loads((Path(__file__).resolve().parent.parent / "app/public/texturas/props.json").read_text(encoding="utf8"))["props"]}


def prop(clave, datos=None):
    if clave not in CATALOGO:
        raise SystemExit(f"'{clave}' no está en app/public/texturas/props.json")
    p = CATALOGO[clave]; sobra = set(datos or ()) - set(p["parametros"])
    if sobra:
        raise SystemExit(f"'{clave}' no tiene {sorted(sobra)}")
    return p["tipo"], {**p.get("datos", {}), **(datos or {})} or None
