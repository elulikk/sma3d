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
3. Actualizaciones estilo ERIK (abajo).
4. Elegir varios elementos a la vez; el volumen lejano al día sin regenerar.

## Actualizaciones estilo ERIK (0.3.0)
El programa corre desde una copia propia; el mapa, `ediciones.json` y los respaldos siguen en la carpeta del proyecto. Actualizar nunca los escribe.

```
%USERPROFILE%/SMA3D-Editor/
  actual.json              versión en uso, la anterior y, si pasó, la que no abrió y por qué
  versiones/<versión>/     app (sin public), editor y package*.json; instalado.json se escribe al final: sin él, está a medio hacer
  dependencias/<huella>/   node_modules, compartido por las versiones con el mismo package-lock.json
  actualizar.log           lo que falló, con fecha
```

- **Por qué no en AppData:** lo que crean ahí las sesiones de la app de Claude queda en una copia privada que el usuario no ve.
- **Piezas:** `actualizador.ts` hace el trabajo, y también lo usa `abrir.mjs` con Node solo, así que ahí no puede haber imports del proyecto ni sintaxis que Node no entienda. `actualizaciones.ts` es el estado que ve la página, y `app/editor/actualizar.ts` el botón y el diálogo.
- **Origen:** `git fetch` de `origin/main` al minuto de abrir y cada 3 h. Los archivos se sacan con un índice aparte: no se tocan la carpeta de trabajo, la rama ni el índice del proyecto. Sin internet no dice nada, salvo que se haya tocado «Buscar actualizaciones».
- **Qué cuenta como versión nueva:** el primer número de `editor/cambios.json` en `origin/main`. Publicar una es sumar ahí la entrada, unir a main y subir.
- **Dependencias:** con el mismo `package-lock.json` se copian las del proyecto o se reusan; si cambió, `npm ci --ignore-scripts` en la carpeta nueva.
- **Revisión:** se abre la versión nueva en otro puerto, sin permiso para guardar, y se le pide todo el código, el mapa y los cambios actuales. Recién después se cambia `actual.json`, de un solo paso.
- **Vuelta atrás:** si al abrir no contesta, `abrir.mjs` usa la anterior, y si tampoco, el programa de la carpeta del proyecto. La que falló no se ofrece más hasta que main avance. Si contesta pero la página no puede abrir el mapa, hay un botón «Usar la versión anterior».
- **Formato del mapa:** `editor/mapa.json` dice qué formato tiene el mapa de esa carpeta y qué archivos y claves lee el editor. Quien cambie el formato de los datos suma 1 a `formato`; una prueba avisa si faltan claves. También se suma si las claves son las mismas pero un editor ya instalado no puede con los datos nuevos: pasó con los cortes de `caminos.json` de la v0.77.0, que superaban las celdas que aguantaban los editores de antes (formato 2 desde el 0.18.1). Si no coinciden, el editor lo dice y no abre el mapa, pero el botón de actualizar anda.
- **Seguridad:** solo 127.0.0.1, con el mismo control de origen que para guardar. La página pide «buscar», «empezar», «cancelar», «reiniciar» o «volver», y nada más: lo que venga en el pedido no se lee.
- **Límites:** una falla que solo se ve al dibujar no la encuentra la revisión. Para repartirlo a otra persona haría falta un instalador NSIS con Node adentro.
- **Para probar:** `EDITOR_PUERTO`, `EDITOR_CASA` (otra carpeta en lugar de `SMA3D-Editor`) y `EDITOR_BUSCAR_MS`.

## Cercos (0.4.0, hecho)
Orden pedido: cercos, después edificios (A), calles (B) e interfaz (C). Cada una se entrega aparte. Las herramientas nuevas nacen con el estilo de C: barra abajo, tarjetas con imagen, muestras de color.

- **Guardado:** `cercos` en `ediciones.json`, opcional. Con cercos el archivo pasa a `formato: 2`; sin ninguno se guarda como 1, igual que antes. El editor 0.3.0 no abre un archivo con formato 2: es a propósito, porque al guardar los borraría. Cada uno: `id`, `casa` (id del edificio, si rodea uno), `cerrado`, `puntos` en metros del mundo, `sin` (lados sin cerco), `huecos` (lo que se corta solo: árbol, vereda, cerco del vecino), `porton`, `tipo`, `alto`, `color`. Con `casa` y sin puntos: solo saca el que venía.
- **Dibujo:** módulo propio `app/src/cercos.ts`, por celdas, para todo el mapa (las casas simples no están en ningún cuadrado). De cerca, completo, con las texturas de los edificios; de lejos y en Papa, un paño de color por tramo. No depende de los generadores.
- **Lote:** no hay parcelas en los datos. Sale del rectángulo del edificio: cada lado crece hasta la vereda o la calle, hasta la mitad de lo que hay al vecino, o hasta un tope. El frente sigue la línea de la vereda. Lo que igual pise algo queda como hueco.
- **Choque:** frenan los de 1,3 m o más. El portón cerrado también frena; la entrada abierta deja pasar.
- **Costo** (juego, cuadra de 21 casas cercadas): 4 dibujos y 6.500 triángulos más por cuadro; sin diferencia medible en ms.
- **Al medir en el juego:** `sma.dibujar(performance.now())`, siempre con la hora. Sin ella el jugador queda en `NaN` y la pantalla negra.
- **Falta para la entrega A:** que el cerco acompañe al edificio al moverlo (ya guarda `casa` y `en`).
- **Herramienta:** «Cercos» en la barra de abajo, con tres modos: un edificio, la cuadra, a mano. Con Mayúsculas se juntan varios. En el panel, un plano chico para prender y apagar lados; en el mapa, manijas para correr cada lado y el portón.

## Publicar (0.5.0, hecho)
- **Qué sube:** un commit sobre `origin/main` que toca solo `ediciones.json`. Antes de subirlo se comprueba que no toque otra cosa. Nunca fuerza.
- **Dónde lo arma:** `%USERPROFILE%/SMA3D-Editor/publicar.git`, un repositorio propio sin carpeta de trabajo y con lo mínimo bajado. De la carpeta del proyecto solo se leen `ediciones.json`, la dirección de `origin` y el nombre para el commit.
- **Confirmar vale para lo que se mostró:** el resumen lleva un sello con la huella de lo guardado y de lo publicado. Si cualquiera de los dos cambia, no sube y vuelve a preguntar. Si main avanzó con otra cosa, lo trae y reintenta, hasta 3 veces.
- **Freno:** si el editor en uso es más nuevo que el de main, no publica: el juego de la web podría no entender el archivo.
- **Cuándo está:** compara el `ediciones.json` de la página con lo subido, hasta 15 minutos, y cada minuto pregunta a GitHub si falló el armado.
- **El juego:** `version.json` lleva la huella de `ediciones.json`. Con la misma versión y otra huella ofrece «Actualizar», que recarga. Al abrir, siempre pregunta si `ediciones.json` cambió.
- **Queda pendiente:** la carpeta del proyecto no recibe ese commit sola. Al traer main ahí, git puede avisar que `ediciones.json` tiene cambios locales; son los mismos.
- **Guardados anteriores:** los respaldos de `datos/respaldos/`, desde la ficha Cambios. Elegir uno es un cambio más: se deshace, y queda recién al guardar.
- **Para probar:** `EDITOR_WEB` dice qué página mirar, y `EDITOR_PROYECTO` y `EDITOR_CASA` otras carpetas. Nunca contra el origin real.

## Por dónde seguir (25/12/2026)
Cortado acá por la cuota semanal, que se renueva el lunes 28 a las 15. Orden: A edificios, B calles, C interfaz; cada una con su commit, su versión en `cambios.json` y su aviso.

**Primero, medir y elegir** (no está medido): cuánto tarda cada generador (`4_hornear`, `5_centro`, `6_edificios`, `9_muebles`, `10_arboles`, `10_calle`, `11_chunks`) y qué parte es cargar datos y qué parte calcular. Con eso se decide entre rehacer solo las manzanas tocadas desde Python o calcular la vista previa en el navegador y dejar Python para el definitivo. Anotar los números acá.

**A, edificios:** mover, girar, agrandar por pared y por pisos desde el edificio mismo; imanes a la vereda, al vecino y a la calle, y una tecla que los suelta; verde o rojo, y en rojo no se deja caer; el entorno se acomoda; borrar y duplicar. Ya sirve de los cercos: `app/editor/pisar.ts` (qué se pisa), las manijas de `app/editor/cercar.ts`, la barra de abajo, y `casa` y `en` en cada cerco para que siga al edificio.

**De los cercos, sin probar con el mouse:** arrastrar el portón, apagar lados en el plano, reemplazar o sacar el cerco que ya traía una casa, y juntar varios con Mayúsculas.

### Orden nuevo del usuario (25/12/2026, reemplaza al de arriba)
Medida de listo: que se use de punta a punta sin Claude (hacer, ver, guardar, deshacer, recuperar un respaldo) y **sin correr nada de Python**. Entregas chicas, cada una con su aviso.

1. **Publicar** (0.5.0, hecho): un botón sube a la web solo `ediciones.json`, con un resumen y una confirmación.
2. **Casa propia:** arrastrarla desde la paleta a cualquier punto, también la montaña. Pisos 1 a 3; techo plano, dos aguas o faldones; base en rectángulo, L o T; manijas por lado y por ala; más largo es más ventanas. El suelo se aplana con margen, talud suave y muro de piedra donde el corte es alto; la altura del plano iguala corte y relleno; al moverla o borrarla el terreno vuelve. Avisa sin bloquear si pisa calle, agua u otro edificio. Se guardan datos, no geometría. El aplanado va general y en un archivo aparte de `relieve.ts`: sirve después para edificios y calles.
   - **Hecho en 0.6.0:** poner arrastrando, pisos, techo, base, materiales, medidas con deslizadores, mover, girar, duplicar, borrar y cercar. **0.6.1:** manijas en el mapa para tirar de cada lado y del ala (`lados` y `estirar` en `casar.ts`). También llevan cartel, galería y balcones (`frentes`, por nombre de pared: ver `paredes` en `propias.ts`).
   - **Cómo está hecho:** `ediciones.json` guarda medidas en `casas` (con ellas el archivo pasa a `formato` 3; sin ellas queda en 1 o 2). `app/src/casaPropia.ts` tiene los datos y límites; `app/src/propias.ts` arma contorno, techo y un `Edificio` común, así que paredes, ventanas y choque son los de siempre; `app/src/planos.ts` pone a nivel el suelo por encima de los cortes de caminos y sirve para lo que venga (mover edificios, calles): se le pasan rectángulos con altura a `Relieve.aplanar`. `Relieve.natural` es el terreno sin los planos. La malla del terreno (1,25 m) se retira de los muros para no taparlos, y `franja` cierra ese hueco con cuadraditos de 35 cm. Los planos no tocan la rampa de un puente (`hastaRampa`), y `Relieve.piso` acomoda veredas y pasto, que traen su altura puesta (`app/src/alzas.ts`). La herramienta está en `app/editor/casar.ts`.
3. **Mover y agrandar edificios** (A): hecho en 0.7.0; duplicar en 0.7.1 (`copia` dice de cuál; formato 5). `cambios.lugar` guarda el contorno original (`era`) y cuánto se corrió, giró y creció (`mudanza.ts`); `fuera` es borrado; con ellos el archivo va en formato 4. El cuadrado no los dibuja: los dibuja `mudados.ts`, a cualquier distancia, y `Chunks.vaciar` saca su volumen lejano. La herramienta es `app/editor/mudar.ts`. **Falta:** imán con los rumbos de la calle al girar; los modelos hechos a mano (hitos) no se mueven.
4. **B1, caminos y senderos nuevos:** una línea con nodos (posición y ancho, curva suave). A mano alzada o clic a clic, empalme en las puntas. Asfalto, hormigón, ripio, tierra con huella; senderos de tierra, pisada en el pasto, ripio, escalones o tablones.
   - **Hecho en 0.8.0.** `ediciones.json` guarda los nodos en `caminos` (formato 6). `app/src/caminoPropio.ts` saca de ahí la curva, las calles que se suman a las del mapa (`aVias`, las pinta `vias.ts`), los cortes en la ladera (`cortesDe`, la misma cuenta que `14_caminos.py`, los cava `caminos.ts`) y las piezas de escalones y tablones (`sendas.ts`). `libre` es la distancia a casas y manzanas, medida al guardar, para que el talud no las toque. La herramienta es `app/editor/trazar.ts`.
   - **Falta:** adentro de las manzanas del centro lo pintado no se ve (ahí el piso es otro); no hace puentes: avisa si cruza agua; el ripio y la tierra se pintan igual.
5. **B2, calles existentes:** ancho y tipo; acompañan cordón, vereda, sendas, postes y árboles; límite y aviso si no entra.
   - **Hecho en 0.11.0**, de a una cuadra en vez de con nodos. `ediciones.json` las guarda en `calles` (formato 9): recorrido, cómo era y cómo queda. `app/src/callesCambiadas.ts` tiene las cuentas: lo que está al costado se corre (`Correr`), lo que gana la calzada lo cede la vereda, y a 6 m del cordón ya no se mueve nada. `app/editor/cuadras.ts` busca la cuadra, mide el ancho real entre cordones y pone el límite.
   - **Por tramos (0.15.0, formato 11):** `nodos` en cada calle dice el ancho a tantos metros del principio; `anchoEn` pasa de uno a otro. Sin nodos, todo se guarda y se dibuja como antes. Los triángulos largos de la vereda y el cordón se parten donde hace falta (`afinar`), y la calzada se pinta en partes de un solo ancho (`porAncho`). Límites y bolitas, en `app/editor/anchar.ts`.
   - **Falta:** que crezca para un solo lado; las cuadras con puente no cambian de ancho; las rutas (`rutas.json`) no se cambian, y al partir una calle `rutasPartidas` les corre los metros; en la montaña, el corte de la ladera queda con el ancho de antes; el volumen lejano de las manzanas no cambia.
6. **B3, ríos y arroyos:** los mismos nodos; el agua siempre baja; el puente se alarga o se avisa. El lago, afuera.
   - **Hecho en 0.12.0** (formato 10). Los del mapa se cambian de a un tramo, de un puente al siguiente, y van en `cauces`: cómo eran las orillas y qué cambia en cada nodo. Los dibujados van en `arroyos`, con sus nodos. `app/src/campoCauce.ts` corre el tramo y lo que está al costado; `app/src/arroyosCambiados.ts` devuelve lo mismo que trae `arroyos.json`, así que el agua, el lecho y el hueco se arman como siempre. Sin cambios son los mismos datos. `app/editor/tramos.ts` pone los límites y `regar.ts` es la herramienta.
   - **El agua:** guarda la profundidad que tenía y nunca sube; si tendría que subir o quedar a más de 4,5 m, no deja. Un arroyo nuevo corre para donde baja el terreno, se une a otro o llega al lago.
   - **Puentes:** los del mapa quedan fijos. Donde una calle cruza un arroyo nuevo se hace un tablero simple.
   - **Ancho:** si de un lado hay una vereda o una casa, crece para el otro; donde no entra, cada nodo llega hasta donde puede.
   - **Uniones:** en los dibujados, la orilla de cada uno se abre donde entra el otro (`otros` y `Cauce.en` en `arroyo.ts`). En las que ya trae el mapa todavía cruza la orilla de uno por adentro del otro: no se tocó, porque cambia cómo se ve el juego sin ediciones.
   - **Falta:** mover los puentes y las desembocaduras; las líneas celestes chicas de los cerros no se cambian; un arroyo nuevo no puede cruzar a otro ni entrar en una manzana del centro.
7. **Ayuda:** hecha en 0.14.0. Los temas están en `app/editor/ayuda.ts`; lo que se sume al editor se suma ahí, y una prueba avisa si una herramienta no tiene tema.

## Objetos del catálogo (0.9.0)
Pedido del 25/12/2026: lo que se hace para un edificio queda guardado y se usa en el editor. Va antes que B2.
- **Catálogo:** `app/public/texturas/props.json`, de la sesión de edificios. Lo lee `app/editor/catalogo.ts`. Un objeto nuevo aparece solo; uno que el programa no sabe dibujar se saltea y se cuenta abajo de la paleta.
- **Los del suelo** son `cosas`, como siempre. **Los de pared** van en `pegados` (formato 7): edificio, lado, `s` (0 a 1, a lo largo) y cuánto se subieron. Las cuentas están en `app/src/pegado.ts` y el dibujo, en `pegados.ts`.
- **Se guarda el modelo con todos sus datos**, no la clave: cambiar el catálogo no cambia lo ya puesto.
- **Desconocidos:** no se dibujan y no rompen nada; en el editor se eligen por un cubo y se pueden borrar.
- **Los de pared no frenan al caminar**, tampoco los postes de un pórtico.
- **Falta al unir con el catálogo:** cargarlo también en el editor con `usarCatalogo`, porque los cuadrados pueden nombrar objetos por su clave.

## Materiales para arrastrar (0.10.0)
Pedido del 25/12/2026. Va antes que B2.
- **Las cuentas** están en `app/editor/materiales.ts`: `aplicar` devuelve el estado nuevo y qué parte cambia. La vista previa es el mapa mostrando ese estado; al soltar se guarda el mismo, en un solo paso.
- **Paredes:** soltado arriba, cambia también la planta baja si se veía igual. Soltado abajo, cambia solo la planta baja.
- **Casas simples:** no tienen texturas; toman el color del material.
- **Lo pintado en la calle (0.19.0):** va en `marcas` (formato 13). `app/src/marcas.ts` arma las sendas juntando los triángulos de `cebra`; `de` es el rectángulo de la que se saca y `a`, las barras que se pintan. De lejos, hasta regenerar, se ve la original. Falta mover las líneas de las rutas (`rutas.json`).
- **Baldosas:** van en `veredas` de `ediciones.json` (formato 8), por el id de la vereda. Una textura nueva en `veredas.json` aparece sola.
- **No se puede:** los modelos hechos a mano, el último piso con material propio y los cercos que ya traía el mapa.

### Cuánto costaría por cada pared
Poco: una entrega chica, parecida a la de carteles por frente.
- Los datos ya tienen lugar: `frentes` guarda cosas por lado. Se suman `muro` y `color`, también para las casas propias, y el formato pasa al siguiente.
- El dibujo es lo que falta: `armarCaras` (`edificios.ts`) usa un material para todas las paredes y hay que elegirlo por lado. No suma pasadas de dibujo.
- `detalle.lados` ya pinta un lado con otro material, pero sin ventanas: no alcanza.
- En el editor, el borde y la vista previa marcarían un solo lado; ya se sabe en cuál se hizo clic.
- De lejos seguiría viéndose el color general.
- **Conviene esperar:** `edificios.ts` lo está cambiando la sesión de edificios.

## El mapa que mira el editor (0.13.0)
Antes lo leía en vivo de la carpeta del proyecto, y mientras se regeneraba quedaba mezclado.
- **Leer:** de `%USERPROFILE%/SMA3D-Editor/mapas/<huella>/`, sacado de `origin/main` con git. La huella no cuenta `ediciones.json`: publicar cambios no obliga a copiar otra vez. Se arma aparte y recién entera toma su nombre; al abrir se revisa el peso de cada archivo.
- **Guardar:** donde siempre, `app/public/datos/ediciones.json` del proyecto. El servidor contesta `/datos/ediciones.json` desde ahí, así que el juego local ve lo guardado.
- **Cuándo cambia:** al abrir (`mapaPara`, desde `abrir.mjs`). El buscador de versiones deja copiado el mapa nuevo cada 3 h, sin tocar el que se mira. Quedan el actual y el anterior.
- **Si falla:** la última copia buena que este programa entienda; sin ninguna, la carpeta del proyecto, como antes. El motivo queda en `actualizar.log`.
- **Para ver algo sin publicar:** `EDITOR_MAPA=proyecto`. Una copia de trabajo abierta con Vite directo sigue leyendo sus propios archivos.
- **Empieza a andar** cuando la carpeta del proyecto tiene el `abrir.mjs` nuevo y el editor instalado es 0.13.0 o más.
- **Sin copia (0.14.0):** una franja lo avisa y ofrece prepararla (`Actualizaciones.copiar`); también se prepara sola con la primera búsqueda. Se usa al reiniciar. No aparece con `EDITOR_MAPA=proyecto` ni abriendo Vite directo.
