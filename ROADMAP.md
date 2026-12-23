# Hoja de ruta

## 1. Terreno (v0.1, hecha)
Relieve, color de satélite, calles pintadas, lagos, caminar / bici / volar, mapa con coordenadas, aviso de versión nueva.

## 1b. Centro con detalle (v0.2, en marcha)
Hecho: 13 manzanas alrededor de la plaza con cordón, vereda y canteros (`5_centro.py`), y un catálogo para cambiarle la textura a
cada vereda por separado (`app/public/texturas/LEEME.md`).
Falta: rampas en las esquinas.

## 1b-bis. Todo el centro y alrededores, simple (lo que sigue después de los árboles)
Pedido del usuario: primero ampliar todo en versión simple; después sumar detalle de a poco, con lo que vaya pasando.
- Alcance propuesto: 1 km alrededor de la plaza, unas 80 manzanas y 4.500 edificios (hoy son 13 y 298). A 500 m son 46 y 1.309.
- Simple: cordón y vereda común en todas las manzanas; edificios con contorno real, altura, techo y materiales por regla, con las mismas texturas.
- Peso: hoy cada edificio ocupa 1 kB, así que 4.500 serían unos 4,5 MB. Hay que guardar solo contorno y parámetros, armar el techo en la app,
  repartir en bloques que se cargan por cercanía y dibujar cajas simples a lo lejos (ver sección 6).
- El detalle va siempre por los catálogos (`edificios.json`, `veredas.json`, `hitos.ts`), así ampliar o regenerar no pisa lo corregido a mano.
- Alturas que faltan: estimarlas con los edificios vecinos de altura conocida, y si hay pocos, con la regla general. En toda la zona solo
  182 tienen altura y 158 pisos, así que sirve sobre todo donde el usuario vaya corrigiendo: cada dato bueno mejora a sus vecinos.
- Antes de armar, dibujar un mapa plano con todos los edificios por altura: muestra en segundos si falta algo o quedó mal.

### Chunks (primer paso de la ampliación, antes de sumar manzanas)
Pedido del usuario: va a agregar muchos más detalles, así que el mundo se parte en cuadrados que se cargan y se sueltan solos.
- Cuadrados de 250 m, alineados con los bloques de 1 km del terreno (4 x 4 por bloque). Un archivo por chunk: `datos/chunks/<x>_<y>.json`.
- Cada chunk trae todo lo suyo: veredas, edificios, muebles, árboles, carteles e hitos. Lo que cruza un borde va entero al chunk de su centro.
- Tres niveles por distancia: completo cerca, simple a media distancia, y lejos solo volúmenes livianos de todo el pueblo, siempre cargados.
- Carga: primero lo que está adelante del jugador, de a poco por cuadro para que no haya tirones, y con margen para no cargar y soltar en el borde.
  Al soltar un chunk se libera su memoria. Los modelos y texturas son compartidos: se bajan una sola vez.
- Choques, sombras y nombres miran solo los chunks cercanos.
- Lo corregido a mano sigue en los catálogos, por id: regenerar un chunk no lo pisa. Se puede regenerar uno solo.
- El actualizador baja solo los chunks que cambiaron.
- El tamaño de 250 m es un punto de partida: se confirma midiendo.

## 1c. Imagen satelital nítida (falta decidir la fuente)
La actual es de 10 m por píxel. Esri World Imagery tiene 34 cm en el centro (enero de 2026). No se puede bajar ni guardar en el repo:
se carga en vivo, con cuenta y clave de Esri y su crédito a la vista. Google no permite este uso.
Lo mejor sería una foto propia de dron, desde arriba y con mucha superposición: sin límites de uso y más nítida.

## 2. Árboles (primera versión hecha)
Salen del mapa de altura de copas a 1 m de Meta / WRI (`8_bajar_copas.py`, `10_arboles.py`) y se dibujan en toda la zona (`app/src/arboles.ts`).

| | Total | Detectados u OSM | Relleno |
|---|---|---|---|
| Centro (13 manzanas) | 233 | 171 | 62 |
| Pueblo (2,9 km2) | 5.175 | 3.388 | 1.787 |
| Zona completa | 3.503.261 | 1.416.990 | 2.086.271 |

- Medido: dónde hay copas y su altura (fotos de 2015 a 2019; el pueblo, de febrero de 2019). Detectado: un máximo de altura = un árbol.
- Estimado: en bosque cerrado el mapa muestra grupos de copas y no árboles, así que se completa con una separación supuesta
  (relleno, marcado aparte en los datos). La cantidad en el monte es un orden de magnitud, no un conteo.
- En las cortinas de OSM, los huecos se llenan con un árbol cada 5 m (también supuesto; cuentan en la columna del medio).
- Supuesto: la especie, por altura y zona (`especies()`), salvo los pocos que nombra OSM. Se corrige con las fotos del usuario.
- El mapa de copas estaba corrido 4 m al oeste y 3 al sur de las calles; se corrige en `10_arboles.py`.
- Se dibuja: hasta 80 m el modelo completo, hasta 260 m el simple (los dos con sombra), hasta 2,2 km un volumen de 15 triángulos,
  cada vez menos y del color del satélite; más lejos, solo el suelo. En pantallas táctiles, 45 / 150 / 1.300 m.
- Teselas de 1 km que se bajan alrededor del que mira (9 MB en total, unos 0,4 MB desde la plaza).

Falta:
- Corregir especies y colores con fotos. En el pueblo, lo que pasa de 10 m se sortea entre conífera ornamental, pino, coihue y araucaria.
  Vistas a ojo y sin ubicar todavía: coníferas muy altas y una araucaria en la esquina de la plaza de Pérez y Rosas; una conífera azulada
  grande delante de la torre de la parroquia San José y otra más chica sobre Roca. Sumar roble pellín, raulí, ciprés, maitén y radal, que hoy caen en otros grupos.
- Un hueco del mapa de origen: unos 2 x 3,5 km al norte (x de -5.000 a -3.000, y de 5.500 a 9.000) donde el satélite muestra bosque y
  el mapa casi nada; al lado, una zona a cuadros poco confiable. Probar con la versión 2 del mapa (CHMv2).
- Arbustos y pasto (menos de 3 m no entra). Movimiento con el viento. Que los carteles se tapen con los árboles.
- Reemplazar las formas mínimas provisorias (26 a 52 triángulos) por modelos gratuitos bajados, con licencia revisada, de a uno (`app/public/texturas/LEEME.md`).

### Modelos gratis bajados para reemplazar los provisorios
Los tres son CC0 y están en `datos/crudo/modelos/` (fuera del repo): Trekkerac (9 pinos), flo-bit (3 pinos y 3 de hoja), Quaternius (pinos, de hoja,
abedules y sauces; con color propio, porque los suyos salen muy oscuros). Tienen entre 800 y 3.000 triángulos contra 26 a 52 de los provisorios:
van solo en `cerca` (80 m), midiendo la fluidez en el monte.
- Propuesta: conífera = Trekkerac; pino = PineTree_3; coihue = CommonTree_1; lenga = CommonTree_2; vereda = CommonTree_5; ñire = common_tree_2.
- Sin modelo parecido todavía: álamo y araucaria, siguen los provisorios. Faltan ciprés y haya de Sketchfab, que piden cuenta.

## 2b. Piedras
Ninguna fuente actual ve piedras sueltas (satélite 10 m, relieve 30 m). Entonces:
- Roca grande: de OpenStreetMap, que ya trae acantilados, roca desnuda y acarreos en `3_bajar_osm.py`.
- Piedras sueltas: cantidad estimada según pendiente, suelo desnudo, lechos de arroyo y costa. Es una estimación, no un conteo.
- Las piedras conocidas, a mano, con coordenadas y foto.
- Si aparece una imagen de 50 cm o menos con licencia que lo permita, contar ahí las de más de 2 m.

## 2c. Modelos reemplazables (regla para árboles, piedras y todo lo que se repite)
Las posiciones van separadas de los modelos. Los datos solo dicen "lenga, acá, 18 m, este giro"; un catálogo
dice con qué archivo se dibuja cada tipo. Cambiar un árbol simple por uno detallado = cambiar el archivo en el catálogo.
- Cada tipo: modelo glTF/GLB, altura real, apoyo en el suelo, variantes y versiones de cerca / media / lejos.
- Se empieza con modelos simples propios y se reemplazan después, de a uno.
- Antes de sumar un modelo bajado, revisar la licencia: el repo es público y muchas (Megascans entre ellas) pueden no
  permitir que el archivo original quede descargable. Los CC0 no tienen ese problema.

## Fotos de referencia
El usuario va a pasar fotos de distintos lugares: de ahí salen los colores del suelo, las especies y las piedras de cada
zona. Anotar de cada una lugar, coordenadas y época del año. No subirlas al repo, que es público.

## 3. Edificios
Los contornos están: 15.051 en OpenStreetMap (ya bajados por `3_bajar_osm.py`; 4.847 en el centro). Microsoft tiene 12.589 en
la misma zona, sin alturas: sirve para contrastar. Lo que falta es todo lo demás: solo 182 tienen altura, 158 pisos y 237 forma de techo.
- Contorno real + altura, techo y materiales inventados con reglas según tamaño, uso y barrio, siempre iguales para cada edificio.
- Las reglas salen de las fotos del usuario: pendiente de techos, aleros, madera, piedra, chapa, colores.
- Hecho en v0.3: las 13 manzanas de la plaza (`6_edificios.py`). Falta el resto del pueblo.
- Los edificios conocidos se corrigen a mano, de a uno, sin tocar las reglas (ver 4).

## 4. Lugares propios
Modelos a mano de lo reconocible (plaza, costanera, muelle, centro cívico, base de Chapelco) con coordenadas y fotos de referencia.

## 5. Vida
Hora del día, estaciones (otoño de lengas, nieve), sonido, autos, gente.

## 5b. Detalles vistos en las capturas de referencia
- Hecho en v0.4: carteles de madera, laja, torre de la Parroquia San José (`app/src/hitos.ts`, para sumar otros hitos).
- Hecho en v0.5: explanada, monumento, fuentes, monolito, bancos, faroles, farolas, arbustos, parada y sendas peatonales (`9_muebles.py`,
  modelos en `app/src/muebles.ts`). Reales: explanada, monumento, fuentes y cruces. El resto está puesto por regla y se corrige con fotos.
  Falta la forma verdadera del monumento, el sendero de la cuarta esquina (OpenStreetMap no lo tiene) y las rampas. Los árboles van aparte.
- Hecho en v0.6: Administración de Parques. Para comparar: pegar en el mapa el enlace de Street View y sacar la captura desde el mismo punto (`vista.ts`).
- Galerías techadas sobre la vereda con postes de madera, cordón amarillo en las esquinas, atrio con escalones en la parroquia.
- Hecho en v0.4.1: Municipalidad. Le faltan los ventanales anchos, el ciervo de bronce, los rosales y los escalones de la entrada.
- Alturas de los carteles: solo 139 de 2222 tablas tienen dato; el resto se completa con direcciones nuevas en OpenStreetMap o a mano.

- Modelos de árboles para más adelante: ya hechos, livianos y CC0; alcanza con que sean de la misma especie o parecida, no hace falta que
  sean iguales. Antes de bajar cada uno, revisar licencia y peso. Un generador pago solo si no aparecen lenga, coihue o araucaria.

## 6. Rendimiento
- Nivel de detalle para edificios, árboles y piedras: de cerca completo, a media distancia simple, lejos solo volumen o color. El terreno ya lo hace.
- Bajar la resolución sola si el equipo no da abasto, y subirla cuando afloja (hoy es fija, hasta 2x). Importa sobre todo en celulares.
- Experimental (idea del usuario): caminando a mitad de cuadra, dibujar solo las manzanas pegadas, porque las casas tapan el resto.
  Cuidado: las casas son bajas y hay pendiente, así que por arriba de los techos se ve lo de atrás. Lo seguro es calcular de antemano
  qué se ve desde cada cuadra. En las bocacalles y volando, apagado.

## Pendientes sueltos
- Relieve más fino: buscar si el IGN tiene el modelo de 5 m para la zona.
- Orilla del lago más suave (hoy se notan escalones en las barrancas).
- Landing en el sitio de Tiniebla Studio.
- Sol: medir en la foto satelital la dirección de las sombras y poner el sol de la app igual, para que no se contradigan.

## Referencias
- Roma en 3D para recorrer en el navegador, de Jordan Gizmos ([video](https://www.youtube.com/watch?v=ErXOEkNMImU),
  [guía](https://gizmo-labs.com/guides/claude-code-blender-city/)). De ahí salen las alturas por vecinos, el mapa plano de control, la
  resolución que se adapta y el sol medido en la foto. Su detalle fino llega a 1,5 km del centro; el resto son bloques en cuadrados de 500 m.
