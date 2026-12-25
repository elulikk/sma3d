"""Después de tocar el relieve: pone en datos/arroyos.json solo las alturas nuevas de los cauces y del agua. Los contornos, puentes y huecos quedan como estaban,
que 12_arroyo.py los rehace con pequeñas diferencias. Uso: copiar arroyos.json, correr 12_arroyo.py, `python alturas_arroyos.py copia.json` y al final 15_puentes.py."""
import json, sys
import numpy as np
from zona import SALIDA

ruta = SALIDA / "arroyos.json"; antes = json.loads(open(sys.argv[1], encoding="utf-8").read()); ahora = json.loads(ruta.read_text(encoding="utf-8"))
for a, b in zip(antes["cauces"], ahora["cauces"], strict=True):
    p, q = (np.reshape(c["e"], (-1, 7)) for c in (a, b))
    if p.shape != q.shape or np.abs(p[:, :4] - q[:, :4]).max() > .02: raise SystemExit(f"{a['nombre']}: cambió el dibujo, no solo la altura; dejar lo de 12_arroyo.py")
    print(a["nombre"], "agua:", (q[:, 6] - p[:, 6]).min().round(2), "a", (q[:, 6] - p[:, 6]).max().round(2)); a["e"] = b["e"]
ruta.write_text(json.dumps(antes, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
