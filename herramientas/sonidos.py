"""Arma los sonidos del ambiente (app/public/sonidos) a partir de grabaciones CC0 de freesound.org. Pide ffmpeg y numpy.

De cada una toma un tramo, lo cierra sobre sí mismo (para que dé vueltas sin corte), lo deja a la misma sonoridad que las demás
y le repite medio segundo en cada punta: el MP3 corre un poco el comienzo, y así la vuelta (app/src/ambienteSonido.ts) no se nota.
"""
import pathlib
import re
import subprocess
import tempfile
import urllib.request

import numpy as np

HZ = 32000
MARGEN = 0.5  # igual que MARGEN en ambienteSonido.ts
CRUCE = 3.0
SONORIDAD = -24  # dB RMS
SALIDA = pathlib.Path(__file__).resolve().parent.parent / 'app' / 'public' / 'sonidos'
# capa: (número en freesound, desde, cuántos segundos, filtro de ffmpeg)
CAPAS = {
    'pajaros': (385280, 4, 60, 'highpass=f=500'),           # bajko, bosque a la tarde
    'grillos': (522298, 6, 40, 'highpass=f=1500,lowpass=f=9000'),  # Defelozedd94
    'viento': (444921, 2, 60, 'highpass=f=60'),             # NomadApe, viento entre árboles
    'lago': (489388, 2, 50, 'highpass=f=80'),               # halsound13, olas en la playa del lago
    'arroyo': (608141, 5, 40, 'highpass=f=150'),            # EminYILDIRIM, río
    'lluvia': (574864, 6, 40, 'highpass=f=100,lowpass=f=9000'),    # TRP
    'pueblo': (119934, 2, 38, 'highpass=f=90'),             # ftpalad, plaza de pueblo
    'avion': (437922, 10, 14, 'highpass=f=50,lowpass=f=6000'),   # jet por dentro (lo usa saltoVista.ts)
    'lancha': (637744, 30, 20, 'highpass=f=50,lowpass=f=7000'),   # kyles, fuera de borda a fondo (lo usa lanchaVista.ts)
    'escoba': (676854, 2, 16, 'highpass=f=150,lowpass=f=8000'),  # darrenpasemko, viento (lo usa escobaVista.ts)
}


def bajar(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=120).read()


def original(numero, cache):
    archivo = cache / f'{numero}.mp3'
    if not archivo.exists():
        pagina = bajar(f'https://freesound.org/s/{numero}/').decode('utf8', 'replace')
        assert 'creativecommons.org/publicdomain/zero' in pagina, f'{numero}: ya no es CC0'
        url = re.search(rf'https://cdn\.freesound\.org/previews/\d+/{numero}_\d+-[hl]q\.mp3', pagina).group(0)
        archivo.write_bytes(bajar(url.replace('-lq', '-hq')))
    return archivo


def ffmpeg(args, entrada=None):
    return subprocess.run(['ffmpeg', '-v', 'error', '-y', *args], input=entrada, capture_output=True, check=True).stdout


def main():
    cache = pathlib.Path(tempfile.gettempdir()) / 'sma3d-sonidos'
    cache.mkdir(parents=True, exist_ok=True)
    SALIDA.mkdir(parents=True, exist_ok=True)
    for capa, (numero, desde, dura, filtro) in CAPAS.items():
        crudo = ffmpeg(['-ss', str(desde), '-t', str(dura + CRUCE), '-i', str(original(numero, cache)), '-af', filtro, '-ac', '1', '-ar', str(HZ), '-f', 'f32le', '-'])
        x = np.frombuffer(crudo, np.float32).astype(np.float64)
        n, k = len(x) - int(CRUCE * HZ), int(CRUCE * HZ)
        vuelta = x[:n].copy()
        f = np.linspace(0, np.pi / 2, k)  # el final se funde con el comienzo, a potencia pareja
        vuelta[:k] = x[:k] * np.sin(f) + x[n:] * np.cos(f)
        vuelta *= 10 ** (SONORIDAD / 20) / np.sqrt(np.mean(vuelta ** 2))
        vuelta = np.where(np.abs(vuelta) > 0.5, np.sign(vuelta) * (0.5 + 0.4 * np.tanh((np.abs(vuelta) - 0.5) / 0.4)), vuelta)  # los picos, redondeados
        m = int(MARGEN * HZ)
        todo = np.concatenate([vuelta[-m:], vuelta, vuelta[:m]]).astype(np.float32)
        destino = SALIDA / f'{capa}.mp3'
        ffmpeg(['-f', 'f32le', '-ac', '1', '-ar', str(HZ), '-i', '-', '-b:a', '56k', str(destino)], todo.tobytes())
        print(f'{capa}: {len(todo) / HZ:.0f} s, {destino.stat().st_size // 1024} KB')
    # El tirón del paracaídas al abrirse: un golpe suelto, sin vueltas (saltoVista.ts)
    destino = SALIDA / 'paracaidas.mp3'
    ffmpeg(['-t', '1.9', '-i', str(original(620310, cache)), '-af', 'highpass=f=60,afade=t=out:st=1.4:d=0.5,loudnorm=I=-18:TP=-2', '-ac', '1', '-ar', str(HZ), '-b:a', '64k', str(destino)])
    print(f'paracaidas: {destino.stat().st_size // 1024} KB')
    # El remolino de la escoba al despegar, de Qvantor (escobaVista.ts)
    destino = SALIDA / 'escoba-sale.mp3'
    ffmpeg(['-i', str(original(877983, cache)), '-af', 'highpass=f=80,loudnorm=I=-18:TP=-2', '-ac', '1', '-ar', str(HZ), '-b:a', '64k', str(destino)])
    print(f'escoba-sale: {destino.stat().st_size // 1024} KB')
    # El hipogrifo (hipogrifoVista.ts): dos aletazos y el chillido de un águila
    for nombre, numero in (('aletazo1', 389634), ('aletazo2', 389633), ('chillido', 697363)):
        destino = SALIDA / f'{nombre}.mp3'
        ffmpeg(['-i', str(original(numero, cache)), '-af', 'highpass=f=60,loudnorm=I=-18:TP=-2', '-ac', '1', '-ar', str(HZ), '-b:a', '64k', str(destino)])
        print(f'{nombre}: {destino.stat().st_size // 1024} KB')


if __name__ == '__main__':
    main()
