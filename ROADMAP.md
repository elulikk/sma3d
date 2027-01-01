# Hoja de ruta

## 1. Terreno (v0.1, hecha)
Relieve, color de satélite, calles pintadas, lagos, caminar / bici / volar, mapa con coordenadas, aviso de versión nueva.

## 1b. Centro con detalle (v0.2, en marcha)
Hecho: 13 manzanas alrededor de la plaza con cordón, vereda y canteros (`5_centro.py`), y un catálogo para cambiarle la textura a
cada vereda por separado (`app/public/texturas/LEEME.md`).
Falta: rampas en las esquinas.

## 1b-bis. Casco céntrico y alrededores, simple (v0.9, hecho)
Pedido del usuario: primero llenar todo en versión simple; después sumar detalle de a poco, con lo que vaya pasando.
- Hasta 1 km de la plaza: 104 manzanas, 428 veredas y 4.497 edificios. Unos 1.700 edificios están fuera de manzanas cerradas (laderas,
  calles sin salida): van igual, sin vereda.
- Contorno real; altura, techo y materiales por regla. Los comercios se concentran a menos de 330 m de la plaza (supuesto).
- Alturas que faltan: estimarlas con los edificios vecinos de altura conocida, y si hay pocos, con la regla general. En toda la zona solo
  182 tienen altura y 158 pisos, así que sirve sobre todo donde el usuario vaya corrigiendo: cada dato bueno mejora a sus vecinos.
- El detalle va siempre por los catálogos (`edificios.json`, `veredas.json`, `hitos.ts`), así ampliar o regenerar no pisa lo corregido a mano.
- Para ampliar más: sumar un círculo a `DETALLE` en `zona.py`, y volver a correr del 5 al 11.

### Altos del Sol y calles de tierra (v0.11, hecho)
- Zona nueva: 500 m alrededor del nodo de OpenStreetMap (`DETALLE` en `zona.py`). El límite del barrio no está mapeado: el círculo es un supuesto, y entran también
  VAMEP 36 y parte de Pirén. Son 270 edificios más; `lejos.bin` pasó de 1.289 a 1.377 kB.
- En lo sumado, las manzanas de más de 3 hectáreas o con menos de 15 % construido quedan "abiertas": terreno natural, sin vereda, también sobre Perito Moreno
  (en las fotos de febrero de 2025 ahí hay banquina de tierra). En el casco no se tocó ninguna.
- Tierra o pavimento: manda `surface` de OpenStreetMap; sin dato, la regla de `superficies.py` (mismo nombre, rutas, fuera del pueblo, mayoría de las que toca).
  De las calles sin dato, 35 km quedaron de tierra y 1,7 de pavimento.
- Donde la manzana da a la tierra no hay cordón ni laja: 3,15 m que suben de a poco, de ripio a pasto. 52 veredas, 18 de ellas enteras; todas conservan su nombre.
- Calzada: ripio propio (`texturas_suelo.py`), orilla irregular y huellas (`vias.ts`, `ripio.ts`). Sin senda peatonal, y por regla sin comercios.
- Referencia: Mapillary, Kaart_Local, 17/2/2025: Pérez y Calderón, y Perito Moreno y Los Pañiles. Adentro del barrio no hay fotos libres: alturas, materiales y anchos son supuestos.
- Costo por cuadro medido contra la v0.10, en cinco lugares: unos 0,4 ms más en promedio (de 4,5-7,9 a 5-8,2; la plaza es la más cara).
- Falta: pasto con más definición de cerca donde el terreno sale del satélite, cunetas, cercos, y corregir casas con fotos.

### Arroyos y puentes (v0.12, hecho: `12_arroyo.py`, `texturas_arroyo.py` y `app/src/arroyo.ts`)
- Pocahullo, Trabunco y Calbuco (`CAUCES` en `zona.py`). Trazado de OpenStreetMap; ancho real solo en el Pocahullo, 5,4 m supuestos en los otros.
- `4_hornear.py` corrige el relieve hasta 90 m del cauce para que el agua siempre baje: el de origen tenía lomas falsas de hasta 15 m. Después hay que correr 5, 6, 9, 11 y 12.
- El terreno se recorta donde va el cauce solo a menos de unos 200 m; de más lejos se ve el agua pintada.
- Puentes de calle con rampa (`15_puentes.py`, después de `12_arroyo.py`; `rampas.ts` y `rampasMalla.ts`): 12 de los 26. Los otros 14 son franjas de vereda que asoman sobre el cauce. Alturas y largos estimados, en `REGLA`; uno solo se corrige en `EXCEPCIONES`.
- Supuesto: profundidad, piedras y modelo de los puentes. Se corrigen con fotos. Falta: que la baranda frene, sonido de agua, vegetación de orilla.

### Pasto, relieve, casas simples y ajustes (v0.13, hecho)
- Pasto (`pasto.ts`, `suelos.ts`): baldosas de 10 m alrededor del que mira, sin cruzar calles, veredas, casas con detalle ni cauces.
- Relieve (`normales.ts`, `herramientas/normales.py`): mapas de normales a menos de 60 m; se bajan al acercarse.
- Casas simples (`casas.ts`, `13_edificios_lejos.py`): 10.204 fuera de las zonas con detalle, sin ventanas. Contorno de OpenStreetMap; altura, color y techo supuestos.
- Ajustes (`ajustes.ts`, `graficos.ts`, `panel.ts`): cada módulo registra su control. Todo tiene que poder apagarse sin costo.
- Texturas y modelos gratis para elegir: `docs/recursos-gratis.md`.

### Bosque lejano, maleza y modo Papa (v0.14, hecho)
- Bosque lejano (`manto.ts`, `13_bosque.py`, `datos/bosque.webp`): textura de copas y sombra horneada sobre el relieve, solo donde hay monte. No suma triángulos.
- Maleza (`maleza.ts`, `convertir_maleza.py`): arbustos, coirones, yuyos y piedras. Es decorado sembrado por tipo de suelo, no un relevamiento.
- «Papa» apaga todo; lo apagado desde el arranque no se baja. Medido: unos 3 ms por cuadro contra 8-9 en Alta (RTX 3060 Ti, con otras cosas usando la placa).

### Iluminación, ventanas en los barrios y árbol realista (v0.15, hecho)
- Luz (`render.ts`, `atmosfera.ts`, `posproceso.ts`, `vidrios.ts`): tres mapas de sombra hasta 1,6 km, luz ambiente que sale del cielo, nubes, bruma, reflejos y oclusión. Tres niveles e interruptor por efecto.
- Los materiales con sombreador propio reciben la luz porque se parchan los trozos de three: no repetir ahí nombres de variables (`cara`, `soleado`, `directa`).
- Ventanas y puertas de las casas simples: dibujadas en el sombreador de `casas.ts`, sin mallas nuevas. Inventadas.
- Árbol de vereda y jardín realista, hecho por código (`arboles_realistas.py`).

### Árboles realistas, asfalto y celular (v0.16, hecho)
- Todas las especies salen de `arboles_realistas.py` (2,9 MB, se bajan solo con «Árboles realistas»). Baja y Papa siguen con formas simples.
- Asfalto, cordones y tapas (`asfalto.ts`, `tapas.ts`, `textura_asfalto.py`): van con el ajuste de relieve. Ubicación supuesta.
- Arranque: `terreno.z` reemplaza a `terreno.bin` en la app. Si cambia `terreno.bin`, correr `comprimir-terreno.mjs`; una prueba avisa si quedaron distintos.
- Celular: revisado solo emulado. Falta probar en un teléfono de verdad.

### Frentes del centro, arbustos y rendimiento (v0.17, hecho)
- `6_edificios.py`: los edificios hechos a mano fuera de la avenida arman su frente mirando a su calle más cercana.
- Falta mirar: calle Moreno, el resto de Pérez y Drury, y el Centro Cívico (Cooperativa Telefónica, Museo Primeros Pobladores, Artesanías Neuquinas). Diez edificios siguen por regla porque no tienen foto útil.
- Arbustos, piedras y césped (`maleza.ts`, `arbustos_realistas.py`, `textura_cesped.py`): van con «Árboles y arbustos realistas». Los arbustos lejanos todavía se ven algo redondos.
- Falta medir en una placa más floja y en un celular de verdad.

### Muros y techos con foto (v0.18, hecho)
- `fotos.ts` y `texturas_fotos.py`; van con el ajuste de relieve. Para cambiar una por una foto propia: `app/public/texturas/LEEME.md`.
- `bola` (piedra irregular) está puesta en un solo edificio. `tablas` (entablonado parado) está lista, sin asignar: falta saber qué edificios la llevan.
- Falta una foto de pared de troncos.

### Edificios que faltaban y esquinas con vida (v0.19, hecho)
- Contornos de Microsoft (ODbL) para lo que no está en OpenStreetMap: `5_contornos.py`, antes de `6_edificios.py`, `10_arboles.py` y `13_edificios_lejos.py`.
- Muebles de esquina: una línea por pieza en `muebles_pueblo.py`. Ubicaciones a ojo. Falta saber a quién representa el monumento de San Martín y Emilio Frei.
- Sendas peatonales por regla en San Martín, Roca y Villegas (`5_centro.py`), supuestas salvo las de OpenStreetMap. Falta la rampa en las esquinas.
- La avenida San Martín es de hormigón en placas; la app la dibuja de asfalto.

### Viento, clima y pájaros (v0.20, hecho)
- `viento.ts`, `clima.ts`, `pajaros.ts` y `entorno.ts` (mapa de alturas para lo que queda bajo techo). Ajustes en el grupo Ambiente.
- Falta: hora del día con el sol real y la sombra de los cerros; sonido, sin decidir.

### Hora del día (v0.21, hecho)
- `hora.ts`, `sol.ts` y `faroles.ts`. La sombra de los cerros sale del relieve; falta comparar los horarios con lo que se ve en el pueblo.
- En Baja el sol se tapa para toda la imagen a la vez; en Papa la hora queda fija. La luna está siempre llena.

### Plazas y frentes (v0.22, hecho)
- MAG y sus dos vecinos tienen contorno estimado. Falta el resto de esa manzana, la calle Moreno por los extremos y los árboles de las veredas.

### Traje de vuelo (v0.23, hecho)
- `vuelo.ts`: modelo propio, de piezas simples. No da sombra: los mapas de sombra se guardan entre cuadros y quedaría pegada al piso.

### Manzana de MAG y extremos de Mariano Moreno (v0.24, hecho)
- Formas y colores casa por casa, estimados a ojo con pocas fotos de Mapillary por tramo.
- `edificios.json`: `oculto` saca un edificio del mapa que se reemplaza por contornos del catálogo. `zona.py`: `TIERRA_SUELTA` marca estacionamientos sin pavimento.
- Falta: cartel de madera de la veterinaria, losas de la vereda de Elordi y borde en ondas del frente azul.

### Pérez, Drury y el Museo Primeros Pobladores (v0.25, hecho)
- Estimados con pocas fotos de Mapillary por tramo. Del Museo no apareció ninguna: hace falta una foto.

### Ocho manzanas alrededor de la plaza (v0.26, hecho)
- Catálogo: `ventanas` (por lado y piso), `zocalo` y `chimeneas`.
- Sin foto útil: escuela CPEM 13, Belgrano y Villegas, Mariano Moreno junto a la avenida, avenida y Villegas, Mariano Moreno y Roca, y los interiores de manzana de Rivadavia.
- Sigue: la manzana al norte de Perito Moreno entre Mariano Moreno y Pérez, y el resto del centro.

### Segunda tanda del centro (v0.27, hecho)
- Ventanas de los genéricos: `VANOS` en `6_edificios.py`, según tamaño y uso. Solo en el centro: en toda la ciudad sumaba 53 % de triángulos.
- Falta: partir en volúmenes los techos muy grandes de un solo paño, y fotos de la manzana de Villegas en E 229 N -131.

### Techos por alas (v0.28, hecho)
- `herramientas/alas.py`: parte la planta en alas a dos aguas sin cambiar el contorno. Es estimado; con foto, `alas` en el catálogo lo pide.
- Falta: edificios en ladera. El piso va a la altura media del terreno y el lado de arriba queda enterrado; se nota en el ex hotel Sol de los Andes.

### Ex hotel Sol y edificios en ladera (v0.29, hecho)
- `herramientas/ladera.py`: el piso sube cuando la loma lo pasa por más de 80 cm; la misma regla para las casas lejanas.
- El hotel sale de una foto de Wikimedia Commons, que puede ser vieja. Falta el remate en zigzag del techo y el vallado.
- Falta: en las laderas más empinadas el basamento queda demasiado alto, como una torre.

### Basamentos en ladera (v0.30, hecho)
- Zócalo de piedra de 1 m y basamento a la vista de hasta unos 4 m; más solo si el alero lo pide.
- El centro queda a la espera de fotos propias: en Mapillary los árboles tapan casi todo lo que falta.

### Carga en etapas (v0.31, hecho)
- (v0.171.0) La pantalla espera todo lo que se ve (`faltan` en `main.ts`: bajadas, manzanas, materiales y armado); los modelos se cuentan solos (`portero.ts`). Topes en `carga.ts`. Jugando: imagen quieta al viajar, precarga hacia adelante (`porDelante`) y cartel «Cargando…». Lo nuevo que se baje tiene que quedar contado ahí.
- `carga.ts` (etapas), `cola.ts` (una sola cola, con unos ms por cuadro), `portero.ts` (nada se dibuja hasta tener su sombreador) y `calles.worker.ts`.
- Queda algún cuadro de 54 a 99 ms al entrar por primera vez. Falta medir en un celular real y con internet lenta.

### Caminos que cortan la ladera (v0.32, hecho)
- `14_caminos.py` arma el perfil, `caminos.ts` la forma del corte y `caminosMalla.ts` los triángulos de cerca (hasta 650 m).
- Senderos, calles residenciales y de servicio no se cortan. Falta probar en celular y en una placa floja.
- Para mejorar: de lejos el borde del talud se ve muy parejo, sin pasto que lo corte.

### Árboles de vereda (v0.33, hecho)
- `arboles_vereda.py`: qué cuadras llevan fila sale de mirar fotos de calle; el lugar de cada tronco es supuesto y la especie, estimada.
- Sin fila donde la galería llega casi al cordón, como San Martín entre Belgrano y Elordi, vereda sur.
- Falta: en Papa quedan los cuadrados sin árbol; los rosales del Banco Nación pisan algún borde; un modelo de ciruelo de copa redonda; mirar los barrios de cerca.

### Diez edificios según la calle (v0.34, hecho)
- Formas y colores estimados a ojo. `edificios.json` suma `mira` (rumbo del frente), `madera`, `reloj`, `cerco`, `nombre` y torres con material propio.
- Falta: bolardos y senda de la YPF, coníferas y hastial de piedra de la escuela, y el resto de la lista de la comparación (puestos 11 a 28).

### Diez edificios más según la calle (v0.35, hecho)
- Suma a `edificios.json`: `pasaje` (paso abierto en la planta baja), torres de varios lados y hastiales con material propio. Los árboles sueltos a mano van en `SUELTOS` (`10_arboles.py`).
- Falta: senda de la YPF, mástil de la Policía, casita con reloj junto a El Maitén, chapa acanalada celeste en Turismo, y los puestos 21 a 28 de la lista.

### Últimos edificios de la lista (v0.36, hecho)
- Los 28 puestos de la comparación están hechos o retocados, con formas y colores estimados a ojo.
- Los detalles que faltaban (Spirit Patagonia, farmacia, Patagonia Plaza, Riche, YPF) se hicieron en la v0.40.
- De la misma comparación siguen los objetos de la calle: postes con cables, faroles de brazo curvo, cordón amarillo, canteros y tachos.

### Postes, cables y cosas de la calle (v0.37, hecho)
- `10_calle.py` ubica todo (estimado, salvo calles y cestos de OSM) y va entre los árboles y `11_chunks.py`; con edificios nuevos hay que volver a correrlo. `calle.ts` dibuja los cables y el ajuste.
- Falta: 159 de unos 900 tramos de cable pasan por copas, casi todas coníferas grandes de patios.

### Aspecto general de edificios y veredas (v0.38, hecho)
- `variantes.ts` cambia marcos, pilares e interior de vidrieras en el sombreador, sin dibujos de más; `parches.ts` suma retoques a un material sin pisar los que ya tiene.
- Los interiores están pintados por código, sin marcas. Los bancos no muestran mercadería.

### Techos empinados y coníferas de vereda (v0.39, hecho)
- `hastiales.py` suma hastiales donde encajan sin huecos; `sin_coniferas` (`arboles_vereda.py`) cambia las coníferas que tapaban frentes a menos de 500 m de la plaza.
- Los techos grandes y lisos se hicieron en la v0.40.

### Plantas grandes y carteles confirmados (v0.40, hecho)
- Regla `NAVE` (`6_edificios.py`): las plantas de más de 900 m² sin ficha llevan cuerpos paralelos a dos aguas. Fichas propias para La Anónima, la Escuela 134 y la Cooperativa Obrera.
- Nombres confirmados por el usuario: Mamuschka, Spirit Patagonia y La Vieja Aldea (en OSM figura como Heladería San Martín).
- Estimados, sin foto que los confirme: el doble techo de Riche y la posición de la senda de la YPF.
- Falta: playa de estacionamiento y cartel de troncos de La Anónima; piso alto del costado izquierdo y ladrillo a la vista en la Cooperativa Obrera.
- Los cables entre las copas quedan así: es como se ve el pueblo.

### Avenida San Martín, primera tanda (v0.41, hecho)
- Tres cuadras comparadas con fotos libres; La Anónima con `playa` (`6_edificios.py`) y la Cooperativa Obrera con su cuerpo alto.
- Falta: entrada de autos a la playa de La Anónima; cuadra Pérez–Rosas; hotel de ladrillo de cuatro pisos y edificio de piedra moderno entre Rosas y Drury; motas blancas bajo los vidrios del Caupolicán.

### Aterrizaje en picada (v0.42, hecho)
- `aterrizaje.ts`: curva desde la dirección de vuelo hasta el piso; arranca a la velocidad que traía y solo acelera. El sacudón baja a la quinta parte si Windows pide menos movimiento.

### Árboles urbanos, hormigón y rampas (v0.43, hecho)
- `arboles_urbanos.py`: 35.485 árboles marcados como podados; la app sube la copa en metros. Alturas estimadas por las notas de calle.
- Avenida San Martín en hormigón desde E -452 (OpenStreetMap y dos fotos libres); rampas en 33 manzanas.
- Falta: 288 copas que pasan una pared más de 1,5 m; barras de senda cortadas en punta junto a algunas rampas; ropa en la vidriera de la farmacia; OpenStreetMap marca de hormigón casi todo el centro y solo se hizo la avenida; el edificio Kplov y la esquina Dublin, sin ubicar.

### Paralelas, transversales, hormigón y copas (v0.44, hecho)
- Villegas de Rohde a Sarmiento y Roca de Moreno a Elordi, con fotos libres; qué foto corresponde a cada edificio es estimado.
- `copas_paredes.py`: 4.567 copas pasaban más de 50 cm una pared, ahora 0 (2.260 corridas, 4.488 angostadas, 10 sacadas).
- Falta: Roca de Rohde a Moreno y de Elordi a Sarmiento, Rohde, Rivadavia y Sarmiento, la obra junto a Don Queso y la casa verde con torre cerca de Belgrano, sin ubicar.

### Roca y Sarmiento (v0.45, hecho)
- 16 fichas en Roca y Villegas y 7 en Sarmiento, con fotos libres; Roca 796, 797, 806 y Remises son aproximados.
- Falta: las paralelas y transversales por fuera de Roca y Villegas, Rohde a fondo y la obra junto a Don Queso.

### Perito Moreno y Obeid (v0.46, hecho)
- 10 fichas en Perito Moreno y 9 en Obeid; qué casa de la foto corresponde a cada edificio es estimado.
- Falta: unas 250 casas sin ficha al norte de Roca (los árboles tapan las fotos; conviene mejorar el armado automático), Obeid de Rohde a Moreno y de Belgrano a Sarmiento, Banco Provincia y la obra junto a Don Queso.

### Casas de barrio automáticas (v0.47, hecho)
- 3.834 casas sin ficha con rasgos por semilla; triángulos de edificios +36 % en Media y Alta, 2 llamadas de dibujo más. En el barrio denso, 8 ms por cuadro en Alta en la PC de desarrollo.
- Falta: frentes de techo forrados en madera y cercos altos de tablas, muy comunes acá; mirar más fotos de barrio.

### Cercos y testeros (v0.48, hecho)
- 1.647 cercos y 564 testeros por semilla; no frenan al caminar y no se dibujan en Papa ni Baja. Cuánto lleva cada barrio es estimado: Mapillary casi no cubre Altos del Sol, El Oasis, Buenos Aires Chico ni Vallejos.
- Falta: leñeras que tapan una ventana; ligustros muy lisos de cerca.

### Banco Provincia y retoques (v0.49, hecho)
- 4 fichas con foto (836905449, 836815441, 836905457, 836905464) y dos carteles. La obra de Elordi se ve como edificio terminado: el catálogo no tiene pisos abiertos de hormigón.
- Falta con foto: Rotary Club, Club de Leones, Complejo Belgrano, Cumbres Blancas, 836905463, 836905468, 1375917443, 1375882759 y 947824220. Ligustros con hojas de verdad: reusar las de los arbustos (`setos` en `maleza.ts`).

### Obra, ligustros y repaso de barrios (v0.50, hecho)
- `obra.ts`: opción `obra` del catálogo. Hojas de `maleza.ts` sobre los ligustros hasta 24 m.
- 553 casas quedan sin puerta porque no hay pared libre; porches 989, cercos 1.370.
- Falta: la madera anaranjada se repite demasiado al norte y al oeste; costanera y avenida Koessler; Complejo Belgrano no tiene fotos libres.

### Costanera, Koessler y colores (v0.51, hecho)
- 13 fichas con foto (qué foto va con cada edificio es estimado); la foto de la terminal es de 2014.
- Casas sin ficha: 1.650 de revoque, 1.500 de madera, 370 de piedra y 320 de ladrillo, a ojo.
- Falta: Koessler entre E 1000 y 1400, costanera norte, el techo de surtidores del ACA, las letras del muelle, las torres de escalada; las fichas de madera con tinte naranja; 533 casas sin puerta.

### Color de la madera (v0.52, hecho)
- El color de una ficha sobre madera es el color final: la app lo divide por el medio de la textura (lineal, tope 3).
- Falta: hacer lo mismo con la piedra (sale a la mitad de claro, 22 fichas), chapa (20 % más oscura, 371) y revoque (15 %, 173); algunos edificios quedaron algo amarillos desde el aire.

### Cosas singulares y colores (v0.53, hecho)
- Letras, muros y techos de surtidores con fotos libres; posiciones con unos 5 m de margen. El techo de la estación de La Vega es genérico, sin foto.
- Falta: se atraviesan caminando las columnas, letras y muros; tres fichas de piedra para revisar (1377033118, 836892629 y 836899933), que pueden haber quedado claras.
- Pedido: app editora del mapa en 3D, estilo motor de juegos.

### Veredas anchas y editor (v0.54, hecho)
- Veredas de unos 6 m desde el cordón o hasta la pared. Un 17 % del frente queda bajo 4,5 m (38 % en la avenida) porque la casa está ahí.
- SMA 3D Editor, primera entrega: se abre desde el ícono del escritorio y guarda en `app/public/datos/ediciones.json`. Antes de publicar cambios del editor, correr `11_chunks.py`.
- Corregido en `6_edificios.py`: los postes de esquina y el asfalto se comparaban en coordenadas corridas 81 y 72 m.
- Falta en el editor: buscador, paleta para agregar cosas, balcones y carteles por frente, edificios hechos a mano y actualizaciones estilo ERIK.

### Troncos del derecho (v0.54.1, hecho)
- Las caras de la corteza miraban hacia adentro en los nueve modelos de árbol. Corregido en los archivos y en `arboles_realistas.py`, con prueba en `test/troncos.test.ts`.

### Primeros cambios con el editor (v0.55, hecho)
- `ediciones.json` ya trae cambios del usuario: no pisarlo ni vaciarlo.
- Editor 0.3: se actualiza solo desde una copia en `%USERPROFILE%/SMA3D-Editor`.
- Encargado, en este orden: cercos, mover y agrandar edificios, calles, interfaz con barra de íconos.

### Modo Potato (v0.55.1, hecho)
- Cambió solo el nombre visible; en el código sigue siendo `papa`, para no perder el ajuste guardado de nadie.

### Árboles junto al cordón y monte alto (v0.56, hecho)
- `arboles_vereda.py`: los detectados por satélite se corren hasta 6 m a lo largo de la vereda para quedar junto al cordón, con 3,5 m entre troncos; los que el usuario movió con el editor no se tocan. Quitados 91 que no entraban.
- `10_arboles.py`: fuera de los barrios, el doble de altos (tope 45 m), con 120 m de transición. Falta el bosque tupido y centenario, guardado para cuando el usuario lo pida.

### Dublin, puentes con rampa y editor 0.5 (v0.57, hecho)
- Dublin en la ochava (`ochava.ts`, `patio.ts`). Falta revisar las demás esquinas con frente en diagonal.
- Puentes: `15_puentes.py`, siempre al final (después de `12_arroyo.py` y de regenerar calles). La baranda todavía no frena, y el editor los muestra planos.
- Editor 0.4 (cercos) y 0.5 (Publicar, guardados anteriores). Sigue la casa propia con el suelo que se aplana.

### Casa propia (v0.58, editor 0.6, hecho)
- `propias.ts`, `casar.ts`: casa procedural con suelo que se aplana. Con casas, `ediciones.json` pasa a formato 3.
- Sigue: manijas para estirar cada lado, carteles, galerías y balcones; después mover y agrandar edificios existentes.

### Estirar la casa (v0.58.1, editor 0.6.1, hecho)
- Manijas en cada pared y en el ala; carteles, galerías y balcones por frente. En curso: que el cerco acompañe al estirar, y mover y agrandar edificios existentes.

### Mover y agrandar edificios (v0.59, editor 0.7, hecho)
- `mudados.ts`: mover, girar, agrandar y borrar edificios del mapa y casas simples; el cerco acompaña. Con eso `ediciones.json` pasa a formato 4.
- Sigue: duplicar edificios, revisar que el mapa del juego muestre el lugar nuevo, y caminos y senderos.

### Esquinas, Moreno y editor 0.8 (v0.60, hecho)
- Receta en `docs/como-detallar-un-edificio.md`; claves `frentes`, `volumenes`, `toldo`, `losas`.
- Editor: caminos y senderos con ancho por punto, duplicar edificios, mapa del juego con los cambios.
- Sigue: Rosas y Pérez, catálogo de props para el editor, y materiales para arrastrar.

### Escala al caminar (v0.60.1, hecho)
- `campoPie` (54°) aparte de `campo` (68°); ojos a 1,55 m (`OJOS` en `jugador.ts`). Con la pantalla parada se usa el amplio.

### Colores naturales y vuelo (v0.61, hecho)
- `colores.ts`: retoque después de la curva de película, igual en todas las calidades; `OSCURO` 0,86. La iluminación sigue para el final.
- `poses.ts` y `propulsores.ts`: poses mezcladas y empuje según la velocidad. Sin probar en celular.

### Arranque y despegue (v0.61.1, hecho)
- `salida` en `main.ts` (E 912 N 365, rumbo 233); `DESPEGUE` en `jugador.ts` (3,3 m en 0,9 s).
- Sigue: detallar toda esa zona (YPF, 1301, 1398 y las cuatro esquinas), que es lo primero que se ve.

### Avenida San Martín con detalle (v0.62, hecho)
- Rosas y Pérez, Drury, Belgrano, Paseo del Solar, Rivadavia y 1261 a 1398. Catálogo `texturas/props.json`.
- Sigue: el cruce del arranque (YPF y 1398), y después plazas y edificios públicos.
- A corregir: cantero sobre el asfalto en el cruce del arranque; vidrieras con mercadería en la Policía Federal; letrero de Turismo con poco contraste.

### Editor 0.10 (v0.62.1, hecho)
- Los 37 objetos del catálogo en Agregar, con sus opciones; los de pared van con el edificio. Materiales para arrastrar a paredes, techos, cercos, veredas y caminos.
- `ediciones.json` pasa a formato 8 al guardar. Sigue: ancho y tipo de las calles existentes, y ríos.

### Rutas fuera del pueblo (v0.63.0, hecho)
- Líneas, banquina de ripio y alambrado en RN 40, RP 62, RP 48 y RP 1; se arman por pedazos al acercarse.
- El mapa se puede regenerar en GitHub Actions (`mapa.yml`) y sacar capturas (`pruebas.yml`).
- Falta: mostrarlas en el editor; en Potato la entrada sur se ve trepada a la ladera porque esa calidad apaga «Caminos de montaña».

### El cruce del arranque (v0.64.0, hecho)
- YPF, Loretta II, Curruhuinca 783, cabaña, pinturería y dos locales vecinos. Esos dos no están en OpenStreetMap: ubicación estimada a la vista.
- Surtidor y defensa de caño suman al catálogo del editor.
- Sigue: plaza San Martín y edificios públicos.

### Plaza, Municipalidad y calles en el editor (v0.65.0, hecho)
- Municipalidad y plaza San Martín con más detalle; el ciervo suma al catálogo (40 props). Lugares del ciervo, rosales, bolardos y cartel: estimados.
- Editor 0.11.0: ancho y piso de las calles del mapa, por cuadra o calle entera (`ediciones.json` formato 9). Sigue: ríos y arroyos con nodos.

### Carteles y árboles a su altura, arroyos en el editor (v0.66.0, hecho)
- Alturas estimadas a ojo contra puertas y personas de las fotos (`referencias/REPASO.md`).
- Editor 0.12.0: arroyos con nodos (`ediciones.json` formato 10). Falta mover puentes y desembocaduras.
- Mobiliario de vereda y cordón amarillo en esquinas de San Martín.
- Editor 0.13.0: lee una copia completa del último mapa publicado y guarda en el mismo `ediciones.json`.

### Seis lugares de San Martín (v0.67.0, hecho)
- Paseo del Solar, La Vieja Aldea, Mamuschka, 815761710, 1261 y 1301; lugares y medidas a ojo. Catálogo: 43 props.
- Medido en la PC del estudio a 1024x768, en el arranque y en San Martín: de 4 a 9 ms por cuadro en Potato, Baja, Media y Alta.
- Falta: poste azul de parada, arbustos rojos del 1301, segunda matrioshka y mirar el cartel redondo del 1261.

### Más esquinas de San Martín (v0.68.0, hecho)
- Escuela, 1061, San Martín y Belgrano, 801, Rivadavia, 775, 599 y Parques Nacionales; lugares y medidas a ojo.
- Sigue: lo que falta de la tabla (`referencias/REPASO.md`) y después Elordi.

### Carteles a la vista (v0.69.0, hecho)
- Una prueba revisa que ningún cartel quede detrás de aleros, hastiales o torres.
- Sigue: lo que falta de la tabla (`referencias/REPASO.md`), y fotos de Elordi, terminal, hospital, costanera y muelle.

### Despegue suave y barandas que frenan (v0.70.0, hecho)
- La velocidad de vuelo sube en unos 3 segundos al salir del piso.
- Junto a la YPF: playón y gomería sin nombre; falta una foto para detallarla.
- Editor 0.15.0: anchos por tramos (formato 11). A medias: mover pasarelas y desembocaduras.
- Sigue: Parques, Bomberos y Villegas (rama de edificios, falta rearmar el mapa).

### El hospital y el muelle del Lácar (v0.71.0, hecho)
- Hospital (`hospital.ts`) y muelle (`muelle.ts`): plantas de OpenStreetMap; alturas, colores y barcos mirados de capturas, estimados.
- `reemplazos.ts`: los edificios del mapa que se dibujan a mano; se sigue chocando contra ellos.
- Falta: el resto de la costanera hacia el norte, y las canchas y calles internas alrededor del hospital.
- Sigue: Parques, Bomberos y Villegas (rama de edificios, falta rearmar el mapa).

### Parques, Bomberos y Villegas (v0.72.0, hecho)
- Fichas nuevas en `edificios.json`; mapa rearmado entero en la nube.
- Prop nuevo en el catálogo: poste de hormigón con caja.
- Sigue: sacar el pasto y los baldíos del centro, empezando por enfrente de la YPF; alrededores del hospital y del muelle.

### El centro sin baldíos (v0.73.0, hecho)
- `patios.ts`: qué zona es casco, qué queda verde y cómo se pinta cada lote; sin rearmar el mapa. `enfrente.ts`: la cuadra del otro lado de Koessler.
- Los materiales de cada patio son inventados: el mapa no los trae.
- Sigue: más construcciones y medianeras en las manzanas con pocos edificios; alrededores del hospital y del muelle.

### Manzanas más llenas (v0.74.0, hecho)
- `5_rellenos.py` busca huecos en las manzanas del casco y guarda `herramientas/rellenos.json`; entran al mapa como cualquier edificio (identificadores desde 4100000000).
- Son inventadas: si aparece una foto del lugar, se borra la línea del archivo y se hace el edificio real.

### Mamuschka, Elordi y Villegas (v0.75, hecho)

- Modelos a mano en `app/src/mamuschka.ts` y `app/src/elordi.ts`, con las piezas comunes de `app/src/maqueta.ts`. Lo que no se ve en las fotos (fondos, contrafrentes) es estimado.
- `herramientas/lote.py` dice qué hay hoy en un lote; `herramientas/subir_version.py` sube la versión.
- Editor 0.16: vista isométrica con movimiento por los bordes (`app/editor/iso.ts`).
- Pendiente: repasar en las esquinas ya hechas que la puerta esté en la ochava cuando en la realidad lo está.

### Lago y punto de inicio (v0.76, hecho)

- Salpicadura y estela al volar bajo (`app/src/salpicadura.ts`); la marca la dibuja el sombreador del agua. Solo en el lago: en los arroyos, no.
- Ajuste «Reflejo del lago», de fábrica en 55 %.
- Editor 0.17: punto de inicio. Se guarda en `ediciones.json` como `inicio` (formato 12).

### Orillas y corte de los caminos (v0.77, hecho)

- `app/src/ribera.ts`: árboles por regla a los lados de cada arroyo, con los cambios del editor. `datos/ocupado.bin` (`17_ocupado.py`) dice dónde hay casas y veredas.
- `14_caminos.py` corta también las calles de tierra de los barrios; el talud quiebra al borde de la banquina.
- Falta, de lo automático: puentes al dibujar una calle, muro donde no entra el talud, y veredas que corren los edificios.

### Los Cipreses, El Bosque y Calbuco (v0.78, hecho)

- Fondo de valle llano: `herramientas/llanos.py`, que usa `4_hornear.py`; después, `12_arroyo.py`, `alturas_arroyos.py` y `15_puentes.py`.
- Lo de las fotos: `app/src/calbuco.ts` y `plantados.ts`; caminos, anchos y pasto en `zona.py`.
- Falta: paredón de roca detrás del arroyo, cables, casas de la zona (sin foto de frente) y sauces de verdad.

### Ancho del Calbuco y arboledas (v0.78.1, hecho)

- `ANCHO_VISTO_ARROYO` en `zona.py`: ancho por tramo; 18 m medidos a ojo en una foto del puente de Amancay. Aguas arriba de E 1660 (cañadón) 7 a 9 m, supuesto.
- `ARBOLEDAS` en `plantados.ts`: contornos a ojo de las fotos. Falta: paredón de roca, cables, casas y sauces.

### Modo dios (v0.79, hecho)

- Todo en `app/src/dios/`. Lo destruido es una máscara en la placa (`dano.ts`): no toca los datos y no se guarda. Contornos de edificios: `herramientas/huellas.mjs`, sale como `datos/huellas.json` al compilar.
- Apagado no gasta: el código de los sombreadores está detrás de `NUM_CLIPPING_PLANES`.
- Tope: 16 cráteres o volcanes a la vez; las huellas de quemado en el suelo, 40.

### La Islita (v0.80.0, hecho)

- `isla.ts`: contornos de OpenStreetMap y la forma del terreno, de a 1,25 m; `islita.ts`: piso, agua clara, piedras y troncos; árboles en `ARBOLEDAS`.
- Supuestos hasta tener fotos: alto de la loma (unos 6 m), piedra, hondo del paso (0,85 m) y qué hay en la playa. Falta: Playa Bonita, el islote de E -3653 N 167 y las demás islas del Lácar.

### Lava como fluido (v0.81, hecho)

- `app/src/dios/fluido.ts`: grilla de 320 × 320 (200 en el celular) con espesor y temperatura por celda; la lava dura pasa a ser suelo. `lava.ts` la dibuja. Caudal en `correr` (`desastres.ts`); fluidez y enfriado, arriba de `fluido.ts`.
- Largan lava los dos volcanes más nuevos; los anteriores se apagan. Falta: que el tsunami la enfríe.
- Onda de los meteoritos: `expandir` en `desastres.ts`; alcance, `ONDA` (radios de cráter).

### La costa del Lácar (v0.82, hecho: `herramientas/costa.py`)
- El terreno tiene un punto cada 20 m y la orilla era un escalón: el agua la cortaba en zigzag. Ahora los puntos pegados a la costa guardan la proporción de su distancia al contorno de OpenStreetMap.
- Lo corre `4_hornear.py`. El `terreno.bin` actual se corrigió aparte, dejando quieto lo que sostiene veredas, edificios y arroyos.
- Falta: la bahía de la boca del Pocahullo sale más en punta que la real, en algunas barrancas la costa se aparta varios metros, y la playa del pueblo no tiene el pedregullo ni el agua clara de La Islita.

### Parca, wingsuit y barrera del sonido (v0.83, hecho)
- `velocidad.ts` (tope según altura y edificios, barrera, planeo), `tela.ts` (tela simulada), `humo.ts`, `parca.ts`, `alas.ts`, `estampido.ts`, `cordillera.ts` con los datos de `18_cordillera.py` (Copernicus GLO-90, celdas de 600 m)
- La cordillera no tiene bosque ni lagos propios: es relieve con color, para mirar de lejos

### Vehículos, estilo Forza (v0.114, primer auto hecho)
- `auto.ts` (física sola, sin three.js, a 120 pasos por segundo: agarre por rueda, peso, suspensión, cambios, freno de mano, choques), `calzada.ts` (qué se pisa y el carril más cercano), `restos.ts` (lo que sale volando), `polvareda.ts` (humo, polvo, astillas y marcas), `autoSonido.ts`, `autoVista.ts` (modelo y cámaras) y `manejo.ts`, que los junta. Pruebas en `test/auto.test.ts`
- **Sumar un vehículo**: una ficha en `VEHICULOS` (`vehiculos.ts`: medidas, peso, suspensión, agarre por piso, motor, sonido, modelo y cámara) y su `.glb` en `texturas/auto` con las piezas `carroceria`, `vidrios` y `rueda`. `manejo.elegir(id)` cambia de uno a otro. `test/vehiculos.test.ts` revisa cada ficha. Con el segundo va el selector en pantalla. Para lo que no apoya en cuatro puntos (lancha, helicóptero) hace falta otra física
- **Sumar un traje**: su grupo en `trajes` (`main.ts`), el nombre en `Estilo` y un botón con `data-estilo`. **Sumar un poder**: una línea en `PODERES` (`dios/modo.ts`) y qué hace, en `dios/desastres.ts`. Los dos ya eran listas; falta juntarlos con los vehículos en un solo selector si llegan a ser muchos
- Qué frena cada cosa: `FRENA` en `manejo.ts`; lo que no se rompe: `FIRMES`. Lo roto vuelve al recargar
- El modelo sale de `herramientas/auto.py`; el original (CC0) queda en `datos/crudo/auto`
- Falta: camioneta, vista de adentro, ayudas que se prenden y apagan, barro y nieve, abolladuras. Los cercos y los árboles hoy son firmes

### Volar sin límite (v0.84, hecho)
- Tecla V y ajuste `velocidadLibre`. Se sacaron el wingsuit y la bici: no convencieron. No volver a proponerlos (la bici volvió en v0.151 porque la pidió el usuario)

### Obeid y Sarmiento a nivel (v0.84.1, hecho)

- `AL_PIE` en `herramientas/llanos.py`: calles al pie del cerro que el relieve de origen (30 m) trepa. Se agrega el eje con su altura y se corre la cadena de datos.
- Tachos: `repetido` en `10_calle.py` no pone uno a menos de 4 m de otro (las fotos, `LUGARES` y la regla de la avenida anotaban el mismo).
- Editor 0.21: carteles de esquina editables (`app/src/esquinas.ts`, `ediciones.json` formato 14).

### Parroquia San José (v0.84.3, hecho)
- `parroquia.ts`; medidas tomadas de una captura (±10 %). Supuestos: contrafrente, costado de Drury y lo que tapa el cedro.
- Falta: foto del costado de Drury y del frente sin el cedro adelante.

### Roca y Elordi (v0.84.4, hecho)
- `tienda.ts`: Tienda Elordi, Paimún y MAG, de dos capturas. Supuestos: los tachos, el contrafrente y el fondo de los locales.

### Barra de la parca, riscos y orilla transparente (v0.85, hecho)
- Barra (`dios/modo.ts`): usa los mismos desastres del modo dios; la mira va en el medio de la pantalla. Al tomar la parca se preparan los sombreadores, una vez. Arranca en «Nada», el primer botón, sin ningún poder: la rueda elige, el clic tira, T cambia el tamaño y R reconstruye; 1, 2 y 3 siempre cambian de modo.
- Riscos (`19_riscos.py`, `riscos.ts`): 24.076, puestos por regla donde no hay árboles y hay ladera; lejos de calles, casas, agua, pistas de esquí y campos. La forma sale de una piedra escaneada de Poly Haven (CC0). Hay que volver a correrlo si cambian los árboles.
- Costo medido de los riscos: cerca de 0,9 ms por cuadro con unos 5.000 a la vista.
- Paredones y piedras (`20_paredones.py`, después del 19): unos 5.800 paredones donde la ladera pasa los 32 grados y 31.700 piedras grandes, con rocas de Poly Haven (CC0). Props nuevos: peñasco y paredón de roca. Medido desde una ladera: repartir los niveles lleva unos 3 ms (solo al moverse o girar) y los paredones y piedras suman cerca de 3 % de triángulos sobre las moles. Sin medir en el celular.
- Lago (`ambiente.ts`): `CLARA` es cuánto tapa cada metro de agua y `ORILLA` cuánto se ve en el borde.

### Jumbo Express (v0.85.1, hecho)
- `jumbo.ts`, de tres fotos; medidas ±10 %. La ochava del mapa (6,4 m) se corrigió a 3,9 m. Supuestos: contrafrente, medianera y qué dice cada vidriera.

### Pampero (v0.86, hecho)
- `pampero.ts`, con la planta corregida de OpenStreetMap 836815444. Medidas sacadas de una foto de frente: el fondo, los costados y el cuerpo de atrás son supuestos.

### El local rojo de Roca (v0.87.0, hecho)
- `rojo.ts`, del borde de una foto; medidas ±15 %. Supuestos: qué vende, los afiches, el techo de atrás y las paredes del fondo.
- Falta: el nombre del cartel ovalado, y el pórtico blanco y el edificio naranja que siguen hacia Belgrano.

- Spirit Patagonia hecho a mano (v0.88). Falta: fotos del costado sobre la otra calle para confirmar vidrieras, carteles y el largo del local; los árboles de hoja morada del frente izquierdo.

- Galería del Paseo de Compras (v0.90, hecho): faltan fotos desde adentro del patio para ajustar anchos, alturas y costados.

### Gendarmería Nacional (v0.93, hecho)
- Esquina de Roca y Belgrano con su ala sobre Roca y la vereda. Alturas, ventanas lejos de la esquina y fondos: estimados, faltan fotos.

### Parques Nacionales de Elordi (v0.94, hecho: `app/src/parques.ts`)
- Esquina de Elordi y Perito Moreno con su explanada. Medidas estimadas; faltan fotos de las dos alas y del fondo para corregirlas.

### Deco Store (v0.95, hecho: `app/src/deco.ts`)
- Esquina noroeste de Elordi y Perito Moreno con su vereda. Alturas y fondos estimados (±1 m); faltan fotos del contrafrente.

### Comisaría 23 (v0.96, hecho: `app/src/comisaria.ts`)
- Supuestos (no se ven en las capturas): el costado de Perito Moreno, el fondo, el patio y las medidas.

### BPN (v0.97, hecho: `app/src/bpn.ts`)
- Belgrano y Gabriel Obeid, con jardín, vereda y playa; la puerta da a Obeid. Props nuevos: camioneta y camión blindado.
- Medidas estimadas y fondos supuestos. La torre blanca de las fotos viejas se tomó como reemplazada. Los vehículos no frenan al caminar.

### Costanera del Lácar (v0.98, hecho)
- De Roca al muelle, según capturas de calle. Falta revisar en el lugar anchos y posiciones, las casillas de la isleta (fotos de 2014) y el texto del cartel del portón.

### Teatro San José (v0.99, hecho)
- Modelado a mano con una captura de calle. Estimados: ancho, alturas, retiro del frente, costados y fondo. Falta el árbol colgante de la izquierda.

### La Vieja Deli (hecho)
- Alturas, fondos y el lado este son estimados; faltan fotos de atrás.

- [ ] La Anónima y el Club Lácar: faltan fotos para corregir alturas, aberturas y el frente del club.

### Parroquia San José, costado de Drury (v0.102, hecho)
- Costado de piedra, jardín y las casas vecinas, a ojo sobre capturas de calle. Falta el edificio moderno de atrás de la casa crema; con fotos propias se corrigen medidas.

- La montaña sin árboles es piedra (`pedregal.z`, `20_paredones.py`); el Abanico, una pared sin árboles. No se midió en el celular.
### Vía Bon y sus vecinos (v0.108, hecho)
- Kiosco de Gral. Roca 1032 y los dos edificios de al lado, a ojo sobre fotos y capturas de calle. Alturas y anchos estimados, contrafrentes supuestos; no se miró de noche.

### Bunker (v0.113, hecho: `app/src/bunker.ts`)
- La esquina de San Martín y Sarmiento con sus dos vecinos y la vereda. Medidas estimadas de tres capturas; faltan fotos de los contrafrentes.

### Terminal de ómnibus (v0.119, hecho: `app/src/terminal.ts`)
- Posiciones y plantas sobre un satélite y OpenStreetMap, sin detalle. Alturas, paredes y vehículos supuestos; faltan fotos del frente y los andenes. A los micros y autos no se les choca.
- Nivel de detalle de cada edificio: `docs/niveles.md` (se rearma con `herramientas/niveles.py`; Dublin es 10).

### Manejar más suave (v0.125, hecho)
- Cordón es solo un salto brusco, y en asfalto las ruedas promedian el terreno 2 m adelante y atrás (`auto.ts`).
- Falta: el perfil de las rutas (la trepada del Camino de los Siete Lagos viene del mapa de alturas) y poder mover sus nodos en el editor.

### La ruta sin ondas (v0.129, hecho)
- Pasada la punta de cada pedazo, el corte sigue con su pendiente (`caminos.ts`): antes cada vecino tiraba del piso y dejaba una escalera.
- Falta: la bajada al lago junto a E -449 N -1333 sigue cerca del 30 % (viene del mapa de alturas).

### Plaza San Martín, lado de la avenida (v0.130, hecho)
- Parada ECO-TAXI, bus turístico, monumento ecuestre, arces de otoño y entrada, por capturas de 5/2026 (posiciones a ojo).
- Falta: los otros tres lados de la plaza y el food truck.

### La bajada al lago (v0.132, hecho)
- Las rutas no pasan del 13 % (`tender` en `14_caminos.py`): mitad larga corte, algo de relleno. Las calles del pueblo no cambian.

### Más real (v0.143, hecho)
- Nivel `maxima` y preajuste `superultra`: `realismo.ts` (materiales, copas lejanas) y `posrealismo.ts` (oclusión con rebote, rayos de sol, exposición).
- De Media para arriba: detalle y relieve de césped, hormigón y asfalto (`pisos.ts`) y de las cortezas (`relieveDeCorteza`, con la misma foto de altura).
- Sombra entre las hojas, copas que tapan más el sol, pasto más ancho. Las bolas verdes de los modelos se dibujan con hojas (`plantas.ts`).
- Faroles (`faroles.ts`): cada modelo declara su luz con `Piezas.luz(x, y, z, radio)`. Los 12 más cercanos alumbran de verdad, menos en Baja; el resto deja su mancha en el piso. Un farol nuevo sin `luz` no alumbra.
- Árboles de Unreal (Megascans): probados solo en esta PC con `?arbol=ornamental:/@fs/…`. No se publican: la licencia no deja repartir los archivos y el repo es público.

### Veredas parejas (v0.142, hecho)
- La baldosa común va de un solo tono (`TONO_COMUN` en `centro.ts`), sin cambios por tramo.

### Travesía y el local de al lado (hecho)
San Martín 999 esquina Elordi (`travesia.ts`). Medidas estimadas por capturas; fondos y costados supuestos.

### Dársena de taxis en la plaza Sarmiento (hecha)
Sobre Elordi, frente a Pampero (`DARSENAS` en `herramientas/zona.py`). Largo y hondo estimados por una captura.

### Bici (v0.151, hecho)
- Pedida otra vez por el usuario (la de v0.85 se había sacado). Ficha `bici` en `vehiculos.ts` con la física de `auto.ts` (`pedales`, `liviano`); dibujo y postura del personaje con IK en `app/src/biciVista.ts`.
- Modelo «Bike» de Poly by Google (CC BY 3.0), https://poly.pizza/m/edNZoeH3lVP, sin modificar en `texturas/auto/bici.glb`.
- Sin sonido propio; si se quiere timbre o rueda libre, que sea grabación CC0.

### Caminar en tercera persona (v0.149, hecho)
- Personaje `app/src/personaje.ts` (Quaternius, CC0), reutilizable para bici, paracaídas, escoba e hipogrifo; cámara en `app/src/camaraPie.ts`.

### Paracaídas (v0.154, hecho)

- [x] Avión sobre el pueblo, caída libre dirigida, paracaídas y aterrizaje caminando en tercera persona.

### Escoba voladora (v0.155, hecho)

- [x] Física propia (`app/src/escoba.ts`, con test) y vista (`escobaVista.ts`): despega, vuela, pasa sobre las casas y aterriza.

### Hipogrifo (v0.156, hecho)

- [x] Física (`app/src/hipogrifo.ts`, extiende la escoba, con test): camina, galopa, despega, vuela y aterriza.
- [x] Diseño propio (`app/src/hipogrifoModelo.ts`): «White Horse» de Quaternius (CC0) repintado, con cabeza de águila, golilla y alas de plumas hechas por código.
- Sin sonido de cascos; si se quiere, que sea grabación CC0.

### Pickups en el editor (v0.158, editor 0.29, hecho)
- Los pickups (`ediciones.json`, `recogibles`; `app/src/recogibles.ts`) arrancan juntos en la plaza. Se editan con el botón de la estrella del editor.
- El progreso se guarda por lo que da cada uno, no por el pickup.

### Inicio y objetos (v0.157, hecho)

- [x] Un solo botón «Iniciar»: caída en paracaídas sobre la plaza San Martín (`salto.llegar`, con test).
- [x] Todo menos caminar se gana al encontrarlo (`app/src/desbloqueos.ts`, `objetos.ts`); queda guardado en el navegador.
- El comienzo elegido en el editor ya no se usa (solo su rumbo): falta sacarlo del editor.

### Armadura de vuelo (v0.159.0, hecho)
- Modelo con esqueleto en el modo vuelo, comprimido de 46 MB a 284 KB (`herramientas/traje.mjs`, `app/src/trajeModelo.ts`).

### La cuadra de San Martín al 779 (v0.169)
- Medidas a ojo; los fondos de los edificios son volúmenes simples. El mural es un dibujo propio.

### La plaza San Martín (v0.170)
- Especies, lugares y medidas a ojo, por capturas de 2016. Faltan la feria de techo azul como se ve hoy y los bancos claros y oscuros por separado.

### Avenida San Martín (v0.10, hecho)
85 edificios definidos a mano en `texturas/edificios.json`, mirando fotos de Mapillary (Kaart_Local, 17/2/2025) y Commons. Las medidas de alto y el fondo de cada uno siguen siendo estimados. Sin foto útil: 815761702, 815761705, 815761688 y los que están al este de Perito Moreno y hacia la costanera.

### Chunks (v0.9, hecho: `11_chunks.py` y `app/src/chunks.ts`)
- Cuadrados de 250 m con piso, edificios y muebles, uno por archivo. Lo que cruza un borde va entero al cuadrado de su centro.
- Completos a menos de 360 m (240 en celular) y se sueltan a los 480, liberando la memoria. Primero los de adelante, y se arma una parte por cuadro.
- Lo demás se ve como volúmenes con el color promedio de cada textura (`lejos.bin`, siempre cargado).
- Cada archivo lleva la huella de su contenido: con una versión nueva solo se bajan los que cambiaron.
- Árboles y carteles de calles ya se cargaban solos por cercanía, por separado.
- Falta: bajar el peso guardando solo contorno y parámetros, y armando el techo en la app (hoy 1 kB por edificio).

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

## 5b. Detalles vistos en las capturas de referencia
- Hecho en v0.4: carteles de madera, laja, torre de la Parroquia San José (`app/src/hitos.ts`, para sumar otros hitos).
- Hecho en v0.5: explanada, monumento, fuentes, monolito, bancos, faroles, farolas, arbustos, parada y sendas peatonales (`9_muebles.py`,
  modelos en `app/src/muebles.ts`). Reales: explanada, monumento, fuentes y cruces. El resto está puesto por regla y se corrige con fotos.
  Falta la forma verdadera del monumento, el sendero de la cuarta esquina (OpenStreetMap no lo tiene) y las rampas. Los árboles van aparte.
- Hecho en v0.6: Administración de Parques. Para comparar: pegar en el mapa el enlace de Street View y sacar la captura desde el mismo punto (`vista.ts`).
- Llevar al resto del centro los frentes de la avenida (galerías, hastiales, porches): hoy el generador solo los pone en la avenida.
- Cordón amarillo en las esquinas, atrio con escalones en la parroquia.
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

## 7. SMA 3D Editor
- Hecho (0.20.0): interfaz nueva al estilo de Cities: Skylines. Mapa a pantalla completa, categorías abajo con bandeja y pestañas (`abrirCatalogo` en `app/editor/main.ts`), ventana flotante para lo elegido.
- Hecho (0.1.0): cámara libre, elegir con resaltado, edificios (pisos, techo, paredes, planta baja, vidriera, balcones, cartel), mover, girar,
  escalar, duplicar y borrar árboles y objetos, deshacer, guardar, volver a como venía y ver en el juego.
- Hecho (0.2.0): paleta para agregar árboles y objetos, buscador por nombre, calle o tipo, cuadrado de tierra que sigue al árbol y cierra la baldosa,
  cartel, galería y balcones por frente, casas simples de las afueras, ayuda la primera vez y ventana chica.
- Entrega 3: elegir y mover varios elementos a la vez.
- Hecho (0.3.0): actualizaciones al estilo ERIK, con copia propia en `%USERPROFILE%/SMA3D-Editor`. Se publica una versión sumándola a `editor/cambios.json`
  en main. Quien cambie el formato del mapa suma 1 en `editor/mapa.json`.
- Hecho (0.4.0): cercos de diez tipos para cualquier edificio o casa, de a uno, por cuadra o a mano.
- Hecho (0.5.0): botón Publicar y guardados anteriores, para avanzar el mapa sin Claude.
- Hecho (0.19.0): sendas y marcas de la calle que se agarran y se mueven (`ediciones.json` formato 13), y W A S D en la vista isométrica.
- Sigue: casa propia con el suelo aplanado, mover y agrandar edificios (A), calles (B) y la interfaz nueva (C). El diseño está en `editor/PLAN.md`.
- Volumen lejano al día sin correr `11_chunks.py`.
- Límites: los cables no siguen al poste que se mueve, y los edificios hechos a mano
  (`app/src/hitos.ts`) no se editan.

## Pedidos del usuario (25/12/2026)
- Idea, sin empezar: pinceles en el editor para subir, bajar y alisar el terreno, y para pintarle texturas (hoy solo se pintan calles, veredas, casas y cercos, de a una pieza).

## Pendientes sueltos
- Relieve más fino: buscar si el IGN tiene el modelo de 5 m para la zona.
- Orilla del lago más suave (hoy se notan escalones en las barrancas).
- Landing en el sitio de Tiniebla Studio.
- Sol: medir en la foto satelital la dirección de las sombras y poner el sol de la app igual, para que no se contradigan.

## Referencias
- Roma en 3D para recorrer en el navegador, de Jordan Gizmos ([video](https://www.youtube.com/watch?v=ErXOEkNMImU),
  [guía](https://gizmo-labs.com/guides/claude-code-blender-city/)). De ahí salen las alturas por vecinos, el mapa plano de control, la
  resolución que se adapta y el sol medido en la foto. Su detalle fino llega a 1,5 km del centro; el resto son bloques en cuadrados de 500 m.

### El agua del Lácar con hondura (v0.112.0, hecho: `fondo.ts`, `ambiente.ts`)
- El terreno bajo el agua sigue parejo: la hondura es estimada en el sombreador a partir de la distancia a la orilla que se ve. Verde claro en la orilla, verde azulado y azul casi negro en lo hondo; el Lácar real llega a 277 m (IGN). De la bahía no hay batimetría.
- Algas en la bahía del pueblo (la playa de arena no), la pared del Abanico bajo el agua, orilla con espuma y paños de calma y rizado. Sin mallas ni texturas descargadas.
- [ ] Al pie del Abanico queda una franja de tierra y pasto entre la pared y el agua: es del terreno, no del agua.

### El mapa en 3D (v0.115.0, hecho: `mapa3d.ts`, `mapaSombras.ts`, `mapaLugares.ts`)
- La tecla M abre el pueblo en ángulo, en dos estilos (Skyrim y dibujado). Se baja y se arma al abrirlo, con lienzo propio; mientras está abierto el juego no dibuja. En el celular se libera al cerrarlo.
- Cada lugar nuevo que se modele se suma a mano en `mapaLugares.ts`.
- Las casas son los volúmenes de lejos, no los modelos detallados.

### Lancha (v0.153, hecho)
- Física arcade en `app/src/lancha.ts` (sin three, con pruebas) y dibujo, sonido y subir/bajar en `app/src/lanchaVista.ts`; amarre y obstáculos del muelle en `muelle.ts`.
- Modelo «Boat» de Poly by Google (CC BY 3.0), https://poly.pizza/m/8vekojz4Abf, sin modificar en `texturas/auto/lancha.glb`; motor: grabación CC0 de kyles (freesound 637744), en `herramientas/sonidos.py`.
- Solo el lago Lácar. La estela es la de `salpicadura.ts`, y `Jinete` (biciVista.ts) sirve para sentar al personaje en otra cosa.

### Veredas de cerca (v0.172.0)
- `cordones.ts`: canto del cordón y hojas caídas, armados desde las caras verticales del cordón al acercarse (`acercar` en normales.ts), en cuadros de 24 m con `T.LOD`.
