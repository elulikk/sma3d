"""Pisos de cerca -> app/public/texturas/suelos/piso-*.webp: césped, hormigón y asfalto de Poly Haven (CC0), los mismos de la versión Unreal.
Uso: python pisos_detalle.py <carpeta con T_*_CH.png y T_*_NRO.png>  (las arma Origen/pisos_bajar.py del proyecto de Unreal).
Por cada piso, el color y la normal (rojo: este, verde: sur; azul: aspereza). La app los carga con app/src/pisos.ts."""
import sys
from pathlib import Path
from PIL import Image
de, a = Path(sys.argv[1]), Path(__file__).resolve().parents[1] / "app/public/texturas/suelos"
for n in ("cesped", "hormigon", "asfalto"):
    for k, sufijo, q in (("CH", "", 74), ("NRO", "-n", 80)):
        im = Image.merge("RGB", Image.open(de / f"T_{n}_{k}.png").split()[:3]).resize((1024, 1024), Image.LANCZOS)
        f = a / f"piso-{n}{sufijo}.webp"; im.save(f, "WEBP", quality=q, method=6); print(f.name, f.stat().st_size // 1000, "kB")
