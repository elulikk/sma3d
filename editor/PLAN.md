# SMA 3D Editor: plan y decisiones

Página `app/editor.html` (código en `app/editor/`), servida por Vite con `editor/vite.config.ts`. `npm run build` solo empaqueta `app/index.html`: el editor no llega a la página publicada.

## Decisiones
- Los cambios van en `app/public/datos/ediciones.json`. Los cuadrados y las teselas generados **no se tocan**: el juego y el editor aplican la capa al cargarlos (`app/src/ediciones.ts`). Regenerar no la pisa, y el original siempre está para volver atrás.
- `11_chunks.py` aplica los cambios de edificios a `lejos.bin` (lo que se ve de lejos), con `herramientas/ediciones.py`. Hasta regenerar, de lejos se ve el volumen viejo.
- Edificios: por id de OpenStreetMap. Árboles y objetos: por tipo y posición original, el más cercano a menos de 1,5 m. Mover es sacar de un lugar y poner en otro; así agregar y duplicar usan lo mismo.
- Sin dueño: el editor los marca en la lista de cambios, y 10_arboles.py, 11_chunks.py y 13_edificios_lejos.py los dicen al terminar.
- El cuadrado de tierra va con su árbol. Es otro cambio de la lista, con `sigue` = id del árbol; no se muestra aparte. `app/src/pies.ts` cierra la baldosa donde estaba y la corta donde queda, al cargar. Fuera de una vereda no queda cuadrado. Si el árbol pasa a otro cuadrado de 250 m, lo que era pasto queda como tierra oscura.
- Frentes: `cambios.frentes = { lados, de: { lado: { cartel, galeria, balcon } } }`, solo los lados tocados. Si al regenerar el contorno tiene otra cantidad de lados no se aplica y queda sin dueño, porque no se sabe cuál era.
- Casas simples (`casas.bin`): los mismos `edificios` por id, pero solo pisos, forma (dos aguas o plano) y colores.
- Paleta (`app/editor/paleta.ts`): lo que ya existe en `muebles.ts` y las especies de `arboles.json`. Sumar algo es agregar un renglón. El cuadrado de tierra no está: aparece solo al poner un árbol en una vereda.
- Buscador: lee todos los cuadrados del pueblo la primera vez (unos 2 s). Los árboles se buscan solo a 700 m de la cámara. Las casas simples no figuran: no tienen nombre.
- Guardar: el servidor escucha en 127.0.0.1, escribe solo ese archivo y antes deja una copia en `datos/respaldos/`.

## Entregas
1. Cámara, selección, panel de edificios, mover / girar / borrar, deshacer, guardar, ver en el juego. 
2. Paleta para agregar, buscador, cuadrado de tierra que sigue al árbol, frentes, casas simples, ayuda inicial y ventana chica.
3. Actualizaciones estilo ERIK (abajo, sin programar); el volumen lejano al día sin regenerar.

## Actualizaciones estilo ERIK: diseño, para hablar antes de programar
Lo que hace ERIK: busca al minuto de abrir y cada 3 h, prepara una copia aparte, instala dependencias si cambiaron, comprueba que arranque y recién ahí toca su carpeta. Un botón muestra las novedades y el progreso. Si algo falla antes, queda como estaba.

**Qué cambia acá.** El editor no es un instalado: corre desde la carpeta del proyecto, la misma donde trabajan las sesiones, y `ediciones.json` está en git. Un `git pull` ahí puede chocar con cambios a medio hacer o con lo que el usuario acaba de guardar.

**Propuesta: separar el programa de los datos.**
- El editor corre desde una copia propia, `%LOCALAPPDATA%/SMA3D-Editor/versiones/<versión>/`, con un archivo `actual.json` que dice cuál se usa. El ícono abre siempre `abrir.mjs`, que lee `actual.json`.
- `ediciones.json` y los respaldos quedan en la carpeta del proyecto, como ahora. Actualizar nunca los escribe.

**De dónde sale la versión.** `editor/cambios.json` de `origin/main` tiene la versión y las novedades: `git fetch` y `git show origin/main:editor/cambios.json`, sin tocar la carpeta ni pedir clave. Sin internet no se avisa nada y se reintenta a las 3 h.

**Pasos, con barra.**
1. Bajar: `git fetch`, y sacar la versión nueva con `git archive` a una carpeta aparte.
2. Dependencias: solo si cambió `package-lock.json`, `npm ci` en esa carpeta; si no, se reusan.
3. Revisar que arranque: servidor de la copia en otro puerto, `/api/quien`, `/editor.html`, y que la versión nueva lea el `ediciones.json` actual.
4. Instalar: cambiar `actual.json` (escribir al lado y renombrar). Es lo único que toca lo que está en uso, y es de un paso.

**En pantalla.** Botón «Actualizar SMA 3D Editor» en la barra, solo si hay versión nueva. Abre las novedades, «Actualizar ahora» y el progreso; se puede seguir editando. Al terminar, «Reiniciar para usar la 0.3.0»: si hay cambios sin guardar, primero pide guardarlos o descartarlos. La página espera a que el servidor nuevo conteste y se recarga en el mismo lugar del mapa.

**Si algo falla.** Pasos 1 a 3: se borra la copia y sigue la versión de siempre, con el motivo escrito. Si la nueva no abre después del reinicio, `abrir.mjs` vuelve a la anterior: se guarda siempre una de más.

**Falta decidir.**
- Si el editor se separa de la carpeta del proyecto, como se propone. La alternativa es actualizar esa misma carpeta solo cuando no hay nada a medio hacer: menos trabajo, pero no andaría mientras una sesión trabaja ahí.
- El mapa: ¿cada versión trae sus datos generados (unos 15 MB de cuadrados, más texturas y modelos) o los lee de la carpeta del proyecto? Conviene lo segundo, con una comprobación de formato.
- Si más adelante lo usa otra persona, hace falta un instalador NSIS con Node adentro; ahí la versión saldría de un paquete publicado y no de git.
