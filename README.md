# SMA 3D

San Martín de los Andes en 3D, en el navegador: caminando sobre el terreno real, y volando, manejando o navegando con lo que se vaya encontrando.
Por **Tiniebla Studio** · San Martín de los Andes, Argentina.

- App: https://elulikk.github.io/sma3d/

## Desarrollo

```
npm install
npm run dev       # http://localhost:5190
npm run check     # tipos + tests
npm run build     # arma dist/
```

Cada push a `main` publica en GitHub Pages. La versión sale de `package.json`; las novedades, de `app/cambios.json`
(se ven en "Acerca de" y en el botón de actualizar). Al cambiar los datos hay que subir la versión.

## SMA 3D Editor

Aplicación aparte para editar el mapa en 3D: edificios, árboles y objetos de la calle. No se publica con el juego.

```
powershell -ExecutionPolicy Bypass -File editor\crear-acceso.ps1   # ícono en el escritorio
node editor/abrir.mjs                                              # o abrirlo a mano
```

Abre http://127.0.0.1:5203/editor.html (el juego con los cambios está en http://127.0.0.1:5203/). Guarda en
`app/public/datos/ediciones.json`, con copia previa en `datos/respaldos/`. Ese archivo se aplica encima de los datos generados al cargar, en el
juego y en el editor: ningún generador lo escribe, así que regenerar no borra nada. Después de cambiar pisos, techos o colores conviene correr
`11_chunks.py`, que pasa el cambio a los volúmenes lejanos y avisa si alguno quedó sin dueño. El programa corre desde una copia
en `%USERPROFILE%/SMA3D-Editor` y se actualiza solo desde `origin/main`; `node editor/abrir.mjs --preparar` arma esa copia sin abrir nada.
`EDITOR_PUERTO=5204` levanta otro servidor para probar
sin cerrar el que está en uso. **Publicar** sube a la web solo ese archivo, con la
sesión de GitHub de la compu. Las decisiones están en `editor/PLAN.md`.

## Datos

La zona (24 x 24 km) y la proyección están en `herramientas/zona.py`. El mundo se mide en metros, con origen en la plaza
San Martín: x = este, z = sur. `app/src/geo.ts` convierte de y a latitud/longitud.

```
python -m venv .venv
.venv\Scripts\pip install -r herramientas\requirements.txt
.venv\Scripts\python herramientas\1_bajar_elevacion.py
.venv\Scripts\python herramientas\2_bajar_satelite.py
.venv\Scripts\python herramientas\3_bajar_osm.py
.venv\Scripts\python herramientas\4_hornear.py
.venv\Scripts\python herramientas\8_bajar_copas.py
.venv\Scripts\python herramientas\5_centro.py
.venv\Scripts\python herramientas\5_contornos.py
.venv\Scripts\python herramientas\6_edificios.py
.venv\Scripts\python herramientas\7_carteles.py
.venv\Scripts\python herramientas\9_muebles.py
.venv\Scripts\python herramientas\10_arboles.py
.venv\Scripts\python herramientas\arboles_realistas.py
.venv\Scripts\python herramientas\10_calle.py
.venv\Scripts\python herramientas\11_chunks.py
.venv\Scripts\python herramientas\13_edificios_lejos.py
.venv\Scripts\python herramientas\14_caminos.py
.venv\Scripts\python herramientas\15_puentes.py
.venv\Scripts\python herramientas\16_rutas.py
```

Los árboles de vereda están en `arboles_vereda.py`, y el alto y la poda de todos los de la ciudad en `arboles_urbanos.py`; `copas_paredes.py` los aparta de las casas y de los carteles. Para rehacer solo esos, `10_arboles.py veredas` (segundos en vez de minutos) y después `10_calle.py` y `11_chunks.py`,
que corta el cuadrado de tierra al pie de cada uno.

Las zonas con edificios y veredas están en `DETALLE` (`zona.py`). Qué calles son de tierra lo decide `superficies.py`.

| Qué | Fuente | Detalle |
|---|---|---|
| Relieve | Copernicus DEM GLO-30 | 30 m |
| Color | Sentinel-2, 30/01/2024 | 10 m |
| Calles, agua, nombres | OpenStreetMap (ODbL) | vectorial |
| Árboles | Mapa de altura de copas de Meta / WRI, 2024 (CC BY 4.0) | 1 m, fotos de 2015 a 2019 |

Límites conocidos: el relieve de 30 m redondea los picos filosos (Chapelco Grande queda unos 40 m bajo) y no
muestra barrancos chicos; de cerca, el color del satélite se ve borroso.
