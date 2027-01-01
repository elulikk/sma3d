# Texturas de las veredas

Cada lado de cada manzana es una vereda con nombre propio, por ejemplo `belgrano-entre-roca-y-drury-norte`.
Parado arriba de una, la app muestra el nombre abajo a la izquierda, y la tecla C lo copia junto con las coordenadas.

Para cambiarle el piso a una:

1. Foto desde arriba, pareja y sin sombras, recortada para que se repita sin que se note. Va en `veredas/`.
2. En `veredas.json`, sumarla a `texturas` con los metros reales que abarca la foto de lado a lado.
3. En `veredas`, poner el nombre de la vereda y la textura que lleva. Las que no figuran usan `comun`.

```json
{
  "texturas": {
    "comun": { "archivo": "comun.jpg", "metros": 1.6 },
    "laja-municipalidad": { "archivo": "laja-municipalidad.jpg", "metros": 2 }
  },
  "veredas": {
    "belgrano-entre-roca-y-drury-norte": "laja-municipalidad"
  }
}
```

`npm run check` avisa si un nombre o un archivo está mal escrito.
De cerca el cambio se ve solo; para que el color acompañe también de lejos, correr `11_chunks.py`.

## Calles de tierra

Donde la manzana da a una calle de tierra no hay cordón ni baldosas: el borde va de ripio a pasto y sube de a poco. El nombre de la vereda es el mismo.
Sale de `surface` en OpenStreetMap (`herramientas/superficies.py`). Si en la realidad es distinto, sumarlo a `bordes` en `veredas.json`:

```json
"bordes": { "jose-calderon-entre-moreno-y-perez-sur": "vereda", "belgrano-entre-roca-y-san-martin-oeste": "tierra" }
```

- `vereda`: cordón y baldosas aunque la calle sea de tierra. `tierra`: borde sin cordón aunque la calle sea de pavimento.
- Cambia toda la vereda. Después hay que correr, en `herramientas/`, del `5_centro.py` al `11_chunks.py` (el 8 no hace falta).

El ripio es `suelos/ripio.jpg`: abarca 3 m de lado y se puede reemplazar por otra imagen que se repita sin costura.
Lo dibuja `texturas_suelo.py`, hecho de cero. Si cambia mucho de color, ajustar `medio` en `app/src/ripio.ts`, que es como se ve de lejos.

# Edificios

Al mirar un edificio, la app muestra su nombre o número, y la tecla C lo copia. Para corregir uno, sumarlo a `edificios` en
`edificios.json` con lo que se quiera cambiar; lo demás sigue por reglas:

```json
"edificios": {
  "815953968": { "pisos": 2, "forma": "dos-aguas", "muro": "piedra", "planta_baja": "piedra", "color": "#ffffff", "techo": "tejuela", "color_techo": "#ffffff" }
}
```

- `forma`: `dos-aguas`, `faldones` o `plano`. `muro`: `madera` (tablas acostadas), `tablas` (paradas), `piedra` (laja), `bola` (piedra irregular), `revoque` o `ladrillo`. `techo`: `chapa` o `tejuela`.
- `ultimo` y `color_ultimo`: material y color del último piso, si es distinto. `alero` (metros) y `pendiente` (0.3 = suave) ajustan el techo.
- `liso`: `true` le saca las ventanas comunes, para edificios con frente propio en `app/src/hitos.ts`.
- Después hay que correr, en `herramientas/`, `6_edificios.py` y `11_chunks.py`.
- `hito`: `true` si tiene un modelo propio en `app/src/hitos.ts`; así se ve también de lejos.

Sobre la avenida San Martín, además, se pueden sumar rasgos al frente. `en` es el lugar, de 0 (izquierda) a 1 (derecha) mirando desde la calle:

- `vidriera`: `true` pone locales en la planta baja. `galeria`: color del techo sobre la vereda (sale hasta 2,4 m, según el ancho que haya).
- `hastiales`: frentes en punta. Un número los reparte parejos; o una lista, `[{ "en": 0.5, "ancho": 6, "desde": 1, "cristal": true }]` (`desde`: piso donde arranca).
- `porches`: techitos a dos aguas con postes, `[{ "en": 0.2, "ancho": 4 }]`. `balcon`: pisos con balcón corrido, `[1, 2]`. `entramado`: `true`.
- `torres`: `[{ "en": 0, "ancho": 4, "pisos": 4, "punta": 3 }]` (`punta`: alto del techo).
- `cartel`: nombre del comercio; sin esto usa el de OpenStreetMap, y `""` lo saca.

Si cambia una galería conviene correr también `10_arboles.py`, que saca los troncos de abajo.

## Cambiar la foto de un material

En calidad Media y Alta (con "Relieve en paredes y pisos" prendido) los muros y techos usan fotos, en `edificios/fotos/`. Para poner una propia:

1. Foto de frente, pareja y sin sombras, recortada para que se repita sin costura. Hasta 1024 píxeles de lado, en `.webp` o `.jpg`. Copiarla a `edificios/fotos/`.
2. En `edificios.json`, en `fotos`, cambiar el renglón del material: `archivo` y `metros`, el ancho y el alto reales de lo que abarca la foto.
3. Sacar `relieve` y `hiladas`, que son de la foto anterior. Se pueden volver a poner si la nueva los tiene.

```json
"fotos": {
  "madera": { "archivo": "fotos/mi-madera.webp", "metros": [2, 1.5], "medio": "#87725e" }
}
```

- `medio`: no hace falta tocarlo. La app lleva sola el color medio de la foto a ese, y así los `color` del catálogo siguen saliendo igual con cualquier foto.
- `relieve`: su mapa de normales (abajo dice el formato). Sin eso, ese material queda sin relieve, también en sus ventanas.
- `hiladas`: cuántas tablas o hiladas parejas tiene la foto de alto, con una junta justo en el borde. Cada una se corre distinto y la repetición no se nota.
  Sin esto se mezclan dos partes de la foto, de a manchas: va bien con piedra y revoque, no con tablas o ladrillos.
- Las ventanas y vidrieras no van en la foto: son `aberturas`, imágenes con fondo transparente que se dibujan encima, de 3 m de ancho por 2,9 m de alto (un piso).
- Baja y Papa no usan ni bajan nada de esto: siguen con las texturas simples de `edificios/`, de 3 m por 2,9 m con la ventana ya dibujada (`texturas_edificios.py`).
  Para que el cambio se vea también ahí, reemplazar además esos archivos. De ellos sale el color de los edificios lejanos (`11_chunks.py`).

Las actuales salen de `herramientas/texturas_fotos.py`, que empareja, achica y comprime los originales (no están en el repo). Todas son CC0:

| Material | Original | Sitio |
|---|---|---|
| madera | [Planks037A](https://ambientcg.com/a/Planks037A) | ambientCG |
| tejuela | [WoodSiding013](https://ambientcg.com/a/WoodSiding013), sin el musgo | ambientCG |
| ladrillo | [Bricks085](https://ambientcg.com/a/Bricks085) | ambientCG |
| piedra | [Rustic Stone Wall 02](https://polyhaven.com/a/rustic_stone_wall_02) | Poly Haven |
| bola | [Coral Stone Wall](https://polyhaven.com/a/coral_stone_wall) | Poly Haven |
| chapa | [Corrugated Iron](https://polyhaven.com/a/corrugated_iron) | Poly Haven |
| revoque | [Painted Plaster Wall](https://polyhaven.com/a/painted_plaster_wall) | Poly Haven |
| tablas | [Wood Trunk Wall](https://polyhaven.com/a/wood_trunk_wall) | Poly Haven |
| ventana, vidriera | — | propias |

Los pisos de cerca (`suelos/piso-*.webp`, con `herramientas/pisos_detalle.py`) son de Poly Haven (CC0): césped, [Leafy Grass](https://polyhaven.com/a/leafy_grass); hormigón,
[Gravel Embedded Concrete](https://polyhaven.com/a/gravel_embedded_concrete); asfalto, [Asphalt 04](https://polyhaven.com/a/asphalt_04).

# Relieve (mapas de normales)

Es opcional, textura por textura: una segunda imagen que dice para dónde mira cada punto, y con eso el sol marca juntas, tablas y piedras.
Solo se usa a menos de 60 m y se baja al acercarse.

- Muros y techos: en `edificios.json`, el `relieve` de cada foto; `relieves` es el de las texturas simples, para un material que no tenga foto. Veredas: en `veredas.json`, `"relieve": "laja-n.jpg"` al lado de `archivo`.
- El ripio (`suelos/ripio-n.jpg`) y el granito (`edificios/granito-n.jpg`) van por nombre fijo.
- El asfalto son dos imágenes que no son fotos, `suelos/asfalto-n.jpg` (piedritas) y `asfalto-m.jpg` (grietas y aceite): qué va en cada color está en `herramientas/textura_asfalto.py`.
  Parches, huellas, tapas y bocas de tormenta los ubica el código (`vias.ts`, `tapas.ts`) y son inventados.
- **Al cambiar una textura a mano, cambiar también su relieve o sacar su renglón** (en el ripio y el granito, borrar el `-n.jpg` y su nombre de la prueba en `test/mundo.test.ts`);
  si no, se ven las juntas de la imagen vieja sobre la nueva.
- Formato: convención OpenGL (verde hacia arriba), mismo encuadre que la imagen. En DirectX el verde va al revés y las juntas parecen salir para afuera.
- Vidrios: donde el azul baja de la mitad, la app dibuja reflejo de cielo. Un mapa común nunca llega ahí; para marcar un vidrio, pintar `(128, 128, 0)`.
- Los propios salen de las mismas alturas con que se dibuja cada textura: `textura_comun.py`, `texturas_edificios.py` y `texturas_suelo.py`, en `herramientas/`.

# Árboles

Los datos solo dicen "coihue, acá, 18 m de alto, 4 m de copa". Con qué se dibuja cada tipo lo dice `arboles.json`, y los
modelos están en `arboles/`. Para cambiar un árbol simple por uno detallado:

1. Copiar el modelo a `arboles/`, en glTF binario (`.glb`, con las texturas adentro y sin compresión Draco ni Meshopt).
   Revisar antes la licencia: el repo es público y el archivo queda descargable. Los CC0 no tienen problema.
2. En `arboles.json`, poner el nombre del archivo en `cerca` (hasta 80 m) y en `media` (de 80 a 260 m).
3. Nada más: el tamaño del archivo no importa, se mide solo y se lleva a `alto`. El tronco va en el origen, con el eje Y para
   arriba y el suelo en y = 0; lo que esté por debajo (raíces) queda enterrado.

```json
"lenga": {
  "nombre": "Lenga", "cerca": "lenga-cerca.glb", "media": "lenga-media.glb",
  "alto": 15, "tronco": 0.25, "color": "#ffffff",
  "lejos": { "color": "#5c7038", "base": 0.3, "abajo": 0.85, "arriba": 1 }
}
```

- `alto`: metros reales del árbol que representa el modelo. Cada árbol se escala desde ahí a su altura medida.
- `tronco`: radio del tronco en metros a esa altura. Es contra lo que se choca.
- `color`: tiñe el follaje (blanco = como viene), o sea todo material que no se llame corteza, tronco, bark, trunk o wood. `colorReal`: el del modelo realista, si es otro.
  Los árboles de la ciudad van podados: la app corre la copa para que empiece entre 2,6 y 3 m del piso, sea cual sea el modelo. Todo material que no sea de madera cuenta como copa.
  Dos tipos pueden usar el mismo archivo con distinto color: el ciruelo es el ornamental teñido de púrpura.
- `real`: el modelo realista, un `.glb` con varias variantes (nodos `cerca-1`, `media-1`, `cerca-2`...). Si falta, se usa el simple.
  `realLejos`: su color de lejos, si no es el de `lejos`. Se ven con "Árboles realistas" en Ajustes; Baja y Papa usan los simples.
- `lejos`: más allá de 260 m se dibuja un volumen sin textura: su color, a qué altura empieza la copa (0 a 1) y qué parte
  del ancho tiene abajo y arriba (un pino, 1 y 0,5; una copa redonda, 0,85 y 1).

Conviene que `cerca` no pase de unos 5.000 triángulos y `media` de 300: en el bosque hay cientos y miles a la vez.
De dónde salen los actuales (las dos fuentes son CC0; no son las especies reales sino las formas más parecidas):

| Tipo | `cerca` | Autor |
|---|---|---|
| lenga, álamo | BirchTree 1 y 2 | [Quaternius](https://quaternius.itch.io/150-lowpoly-nature-models) |
| coihue, ornamental, pino | CommonTree 4 y 5, PineTree 5 | Quaternius |
| ñire, conífera | common_tree_2, pine_tree_1 | [flo-bit](https://flo-bit.itch.io/low-poly-nature-pack) |
| araucaria, maitén, y todos los `media` | formas mínimas provisorias | propios |

Los realistas (`*-real.glb`) son propios, ramas, hojas y corteza hechas por código: `herramientas/arboles_realistas.py`, con las medidas de cada especie en `ESPECIES`.
Los simples se rehacen con `modelos_arboles.py` y después `convertir_arboles.py`, en `herramientas/` (pisan los archivos con esos nombres).
La especie de cada árbol es una suposición por altura y zona (`especies()` en `herramientas/10_arboles.py`).

# Arbustos, yuyos y piedras

`maleza.json` trae las formas, ya convertidas por `herramientas/convertir_maleza.py`. No están relevados: se reparten por regla
(`app/src/maleza.ts`), siempre iguales en cada lugar. Tamaños, colores y qué tan seguido sale cada uno están en `MODELOS` y `DE`, ahí mismo.

Con "Árboles y arbustos realistas" prendido se usa `maleza-real.glb`, hecho por código con `herramientas/arbustos_realistas.py`: rosa mosqueta,
radal (`mata`), retama (`redondo`), coirón, helecho (`hojas`) y las hojas de los arbustos recortados de la plaza (`seto`). Las piedras lisas las arma
`roca` en `maleza.ts`. El césped del piso, `suelos/cesped.webp`, sale de `herramientas/textura_cesped.py`.

Los de formas simples, para la calidad baja:

| Modelo | Original | Autor (CC0) |
|---|---|---|
| mata, mosqueta, hojas | Bush_2, BushBerries_2, Plant_1 | [Quaternius](https://quaternius.itch.io/150-lowpoly-nature-models) |
| piedra1, piedra2, piedra3 | Rock_3, Rock_5, Rock_7 | Quaternius |
| redondo, canto | bush_3, stone_1 | [flo-bit](https://flo-bit.itch.io/low-poly-nature-pack) |
| coirón, y las hojas sueltas de los arbustos | — | propios |

# Patio de un bar

`patio/*.glb`: barril, mesa y silla, pizarras y cantero, de [Poly Haven](https://polyhaven.com) (CC0) y achicados con `herramientas/modelos_patio.py`, que
también dibuja las plantas. El detalle de cada uno está en `docs/recursos-gratis.md`. Los dibuja `app/src/patio.ts` al acercarse; de lejos se ve la
versión simple de `app/src/sueltos.ts`. Dónde va cada cosa: `PATIOS` en `herramientas/muebles_pueblo.py`.
