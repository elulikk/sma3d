"""La música de la parca: arma app/public/sonidos/metal.mp3, una vuelta sin costura sacada de «Dragged Through Hellfire».

Tema de Zander Noriega (CC BY 3.0): https://opengameart.org/content/dragged-through-hellfire
Uso: python herramientas/metal.py "ruta/al/Zander Noriega - Dragged Through Hellfire.mp3"
"""
import pathlib
import subprocess
import sys

import numpy as np

HZ, LARGO, MEZCLA, MARGEN = 44100, 112.0, 2.0, 0.5  # MARGEN: el mismo de app/src/ambienteSonido.ts
SALE = pathlib.Path(__file__).resolve().parent.parent / "app" / "public" / "sonidos" / "metal.mp3"


def main(entra: str) -> None:
    crudo = subprocess.run(["ffmpeg", "-v", "error", "-i", entra, "-f", "f32le", "-ac", "2", "-ar", str(HZ), "-"],
                           check=True, capture_output=True).stdout
    a = np.frombuffer(crudo, np.float32).reshape(-1, 2)
    n, m, x = int(LARGO * HZ), int(MARGEN * HZ), int(MEZCLA * HZ)
    t = np.linspace(0, np.pi / 2, x, dtype=np.float32)[:, None]
    # lo que seguía después del corte se funde sobre el comienzo: al volver a empezar no hay salto
    vuelta = np.concatenate([a[n:n + x] * np.cos(t) + a[:x] * np.sin(t), a[x:n]])
    todo = np.concatenate([vuelta[-m:], vuelta, vuelta[:m]])
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ac", "2", "-ar", str(HZ), "-i", "-",
                    "-af", "volume=-10dB,alimiter=limit=0.9:level=false", "-b:a", "96k", str(SALE)],
                   input=todo.tobytes(), check=True)
    print(f"{SALE.name}: {SALE.stat().st_size / 1e6:.2f} MB")


if __name__ == "__main__":
    main(sys.argv[1])
