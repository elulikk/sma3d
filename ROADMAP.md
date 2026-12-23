# Hoja de ruta

## 1. Terreno (v0.1, hecha)
Relieve, color de satélite, calles pintadas, lagos, caminar / bici / volar, mapa con coordenadas, aviso de versión nueva.

## 1b. Centro con detalle (v0.2, en marcha)
Hecho: 13 manzanas alrededor de la plaza con cordón, vereda y canteros (`5_centro.py`), y un catálogo para cambiarle la textura a
cada vereda por separado (`app/public/texturas/LEEME.md`).
Falta: sendas peatonales, rampas, el círculo embaldosado de la plaza central (OSM no lo tiene y hoy figura como pasto).

## 1c. Imagen satelital nítida (falta decidir la fuente)
La actual es de 10 m por píxel. Esri World Imagery tiene 34 cm en el centro (enero de 2026). No se puede bajar ni guardar en el repo:
se carga en vivo, con cuenta y clave de Esri y su crédito a la vista. Google no permite este uso.
Lo mejor sería una foto propia de dron, desde arriba y con mucha superposición: sin límites de uso y más nítida.

## 2. Árboles (primera versión hecha)
Salen del mapa de altura de copas a 1 m de Meta / WRI (`8_bajar_copas.py`, `9_arboles.py`) y se dibujan en toda la zona (`app/src/arboles.ts`).

| | Total | Detectados u OSM | Relleno |
|---|---|---|---|
| Centro (13 manzanas) | 233 | 171 | 62 |
| Pueblo (2,9 km2) | 5.176 | 3.390 | 1.786 |
| Zona completa | 3.503.266 | 1.416.992 | 2.086.274 |

- Medido: dónde hay copas y su altura (fotos de 2015 a 2019; el pueblo, de febrero de 2019). Detectado: un máximo de altura = un árbol.
- Estimado: en bosque cerrado el mapa muestra grupos de copas y no árboles, así que se completa con una separación supuesta
  (relleno, marcado aparte en los datos). La cantidad en el monte es un orden de magnitud, no un conteo.
- En las cortinas de OSM, los huecos se llenan con un árbol cada 5 m (también supuesto; cuentan en la columna del medio).
- Supuesto: la especie, por altura y zona (`especies()`), salvo los pocos que nombra OSM. Se corrige con las fotos del usuario.
- El mapa de copas estaba corrido 4 m al oeste y 3 al sur de las calles; se corrige en `9_arboles.py`.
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
- Ya hay modelos CC0 de cerca para 7 de los 8 tipos. Falta una araucaria (la única libre encontrada es un escaneo de 3 millones de caras) y
  probar el ciprés y la haya de Sketchfab, que piden cuenta para bajarlos (`app/public/texturas/LEEME.md`).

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

## 6. Rendimiento
- Nivel de detalle para edificios, árboles y piedras: de cerca completo, a media distancia simple, lejos solo volumen o color. El terreno ya lo hace.
- Experimental (idea del usuario): caminando a mitad de cuadra, dibujar solo las manzanas pegadas, porque las casas tapan el resto.
  Cuidado: las casas son bajas y hay pendiente, así que por arriba de los techos se ve lo de atrás. Lo seguro es calcular de antemano
  qué se ve desde cada cuadra. En las bocacalles y volando, apagado.

## Pendientes sueltos
- Relieve más fino: buscar si el IGN tiene el modelo de 5 m para la zona.
- Orilla del lago más suave (hoy se notan escalones en las barrancas).
- Landing en el sitio de Tiniebla Studio.
