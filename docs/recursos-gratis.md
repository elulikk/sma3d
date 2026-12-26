# Recursos gratis para SMA 3D

Relevado el 23/12/2026. **No se bajó ningún archivo del proyecto**: esta es la lista para aprobar.

## Cómo leer los pesos

- **ambientCG**: zip 1K-JPG completo (trae todos los mapas, incluido el normal).
- **Poly Haven**: suma de tres JPG 1K sueltos (color, normal OpenGL y rugosidad).
- En 2K pesa unas 3 a 4 veces más. Para la web alcanza 1K.
- Es el peso de la **descarga**. Lo que se suba al repo se achica y recomprime después.

## Licencias

| Sitio | Licencia leída en su página | ¿Sirve para repo público? |
|---|---|---|
| [ambientCG](https://docs.ambientcg.com/license/) | CC0, sin crédito obligatorio | Sí |
| [Poly Haven](https://polyhaven.com/license) | CC0; permite redistribuir | Sí |
| [cgbookcase](https://www.cgbookcase.com/textures) | CC0 | Sí (no hizo falta usarlo) |
| [Quaternius](https://quaternius.com/packs/stylizednaturemegakit.html) | CC0 | Sí |
| [ez-tree](https://github.com/dgreenheck/ez-tree) | MIT (el código) | Sí, con el aviso de licencia. La de sus texturas incluidas **no la verifiqué** |
| Sketchfab | Según cada modelo (abajo, CC BY 4.0) | Sí, con crédito en "Acerca de" |
| [ShareTextures](https://www.sharetextures.com/p/license) | "CC0 a medida": prohíbe redistribuir en otros sitios o colecciones sin permiso | **No**, quedó afuera |

## 1. Edificios

Elegidas mirando la miniatura de cada una. Van en `app/public/texturas/edificios/`.

| Prioridad | Nombre | Sitio | Licencia | Resolución | Peso | Para qué |
|---|---|---|---|---|---|---|
| 1 | [Planks037A](https://ambientcg.com/a/Planks037A) | ambientCG | CC0 | 1K | 5,8 MB | `madera`: tablas barnizadas |
| 1 | [Wood Trunk Wall](https://polyhaven.com/a/wood_trunk_wall) | Poly Haven | CC0 | 1K | 1,8 MB | Troncos (material nuevo) |
| 1 | [Rustic Stone Wall 02](https://polyhaven.com/a/rustic_stone_wall_02) | Poly Haven | CC0 | 1K | 2,5 MB | `piedra`: laja apilada |
| 1 | [Coral Stone Wall](https://polyhaven.com/a/coral_stone_wall) | Poly Haven | CC0 | 1K | 2,4 MB | Piedra irregular, lo más parecido a piedra bola que encontré |
| 1 | [WoodSiding013](https://ambientcg.com/a/WoodSiding013) | ambientCG | CC0 | 1K | 7,0 MB | `tejuela` de madera |
| 1 | [Corrugated Iron](https://polyhaven.com/a/corrugated_iron) | Poly Haven | CC0 | 1K | 1,9 MB | `chapa` (se tiñe con `color_techo`) |
| 1 | [Painted Plaster Wall](https://polyhaven.com/a/painted_plaster_wall) | Poly Haven | CC0 | 1K | 1,9 MB | `revoque` (se tiñe con `color`) |
| 1 | [Bricks085](https://ambientcg.com/a/Bricks085) | ambientCG | CC0 | 1K | 4,8 MB | `ladrillo` |
| Alternativa | [Rock064](https://ambientcg.com/a/Rock064) | ambientCG | CC0 | 1K | 8,2 MB | Piedra grande redondeada, con musgo |
| Alternativa | [WoodSiding010](https://ambientcg.com/a/WoodSiding010) | ambientCG | CC0 | 1K | 7,7 MB | Tejuela más gris y vieja |
| Alternativa | [CorrugatedSteel005](https://ambientcg.com/a/CorrugatedSteel005) | ambientCG | CC0 | 1K | 5,9 MB | Chapa gastada |

**Subtotal prioridad 1: 28,1 MB.**

## 2. Pisos

| Prioridad | Nombre | Sitio | Licencia | Resolución | Peso | Para qué |
|---|---|---|---|---|---|---|
| 2 | [Rock Tile Floor](https://polyhaven.com/a/rock_tile_floor) | Poly Haven | CC0 | 1K | 2,8 MB | `veredas/laja.jpg` |
| 2 | [Concrete Pavement](https://polyhaven.com/a/concrete_pavement) | Poly Haven | CC0 | 1K | 2,6 MB | `veredas/comun.jpg` (baldosa) |
| 2 | [Asphalt 02](https://polyhaven.com/a/asphalt_02) | Poly Haven | CC0 | 1K | 2,5 MB | Calzada |
| 2 | [Gravel040](https://ambientcg.com/a/Gravel040) | ambientCG | CC0 | 1K | 10,1 MB | `suelos/ripio.jpg` (hay que ajustar `medio` en `ripio.ts`) |
| 2 | [Leafy Grass](https://polyhaven.com/a/leafy_grass) | Poly Haven | CC0 | 1K | 3,2 MB | Pasto |

**Subtotal: 21,2 MB.**

## 3. Árboles

**No encontré modelos hechos que sean a la vez realistas, livianos y libres de coihue, lenga, ñire, ciprés, álamo o araucaria.** Los árboles de Poly Haven son muy pesados (el abeto chico tiene 433.000 triángulos; el pino, 17 millones).

### Recomendado: armarlos con un generador y hojas fotográficas

[ez-tree](https://github.com/dgreenheck/ez-tree) genera el árbol (roble, fresno, álamo temblón, pino y arbustos) y se exporta a `.glb`. Se le ponen hojas y corteza CC0. Es la opción que más control da sobre triángulos y versiones simples. **No está probado**: falta ver cómo quedan y cuántos triángulos salen.

| Prioridad | Nombre | Sitio | Licencia | Resolución / triángulos | Peso | Para qué |
|---|---|---|---|---|---|---|
| 3 | [ez-tree 1.1.0](https://www.npmjs.com/package/@dgreenheck/ez-tree) | npm | MIT | Ajustable | 23,9 MB instalado (solo herramienta) | Generar los `.glb` |
| 3 | [LeafSet024](https://ambientcg.com/a/LeafSet024) | ambientCG | CC0 | 1K | 4,7 MB | Hojas tipo haya: lenga |
| 3 | [LeafSet005](https://ambientcg.com/a/LeafSet005) | ambientCG | CC0 | 1K | 3,3 MB | Hojas chicas dentadas: ñire y coihue |
| 3 | [LeafSet019](https://ambientcg.com/a/LeafSet019) | ambientCG | CC0 | 1K | 5,5 MB | Ramitas de conífera: ciprés y pino |
| 3 | [Pine Bark](https://polyhaven.com/a/pine_bark) | Poly Haven | CC0 | 1K | 2,5 MB | Corteza de coníferas |
| 3 | [Bark Brown 02](https://polyhaven.com/a/bark_brown_02) | Poly Haven | CC0 | 1K | 2,0 MB | Corteza de coihue, lenga y ñire |

**Subtotal (sin ez-tree): 18,0 MB.** La araucaria quedaría como está o habría que modelarla.

### Modelos ya hechos (para probar, con reservas)

No los vi renderizados. Para bajar de Sketchfab hace falta cuenta, así que los tendrías que bajar vos.

| Nombre | Sitio | Licencia | Triángulos | Peso glb | Comentario |
|---|---|---|---|---|---|
| [Low Poly Forest Tree Pack](https://sketchfab.com/3d-models/none-5ff5a51e74324845a4e4905f182dfb2b) (99.Miles) | Sketchfab | CC BY 4.0 | 3.800 según la página (el paquete trae 12 árboles y más) | 14,5 MB | Abetos, abedules, arbustos y rocas |
| [Realistic 3D Tree Model](https://sketchfab.com/3d-models/none-9ea3d3537d524254a089a9e30e254b8c) (Areebacat123) | Sketchfab | CC BY 4.0 | 4.300 | 1,8 MB | Especie sin indicar |
| [Stylized Nature MegaKit](https://quaternius.com/packs/stylizednaturemegakit.html) | Quaternius | CC0 | No verificado | No verificado | 40 árboles, pero **estilo dibujo**, no realista; solo una parte es gratis |

## 4. Otras cosas

Modelos de Poly Haven en glTF 1K. Salvo el banco, conviene reducirles triángulos antes de usarlos.

| Prioridad | Nombre | Licencia | Triángulos | Peso | Para qué |
|---|---|---|---|---|---|
| 4 | [Painted Wooden Bench](https://polyhaven.com/a/painted_wooden_bench) | CC0 | 630 | 2,0 MB | Bancos de plaza |
| 4 | [Street Lamp 02](https://polyhaven.com/a/street_lamp_02) | CC0 | 20.338 | 1,9 MB | Faroles (mirar si el estilo pega) |
| 4 | [Rock 07](https://polyhaven.com/a/rock_07) | CC0 | 27.830 | 2,2 MB | Rocas de arroyo y ladera |
| 4 | [Shrub 03](https://polyhaven.com/a/shrub_03) | CC0 | 16.955 | 1,6 MB | Arbustos |
| 4 | [Fern 02](https://polyhaven.com/a/fern_02) | CC0 | 6.232 | 1,2 MB | Sotobosque |

**Subtotal: 8,8 MB.**

## Qué bajar primero

| Orden | Grupo | Peso |
|---|---|---|
| 1 | Edificios (8 texturas) | 28,1 MB |
| 2 | Pisos (5 texturas) | 21,2 MB |
| 3 | Árboles: hojas y cortezas (5), más ez-tree | 18,0 MB + 23,9 MB |
| 4 | Banco, farol, roca, arbusto, helecho | 8,8 MB |
| | **Total de texturas y modelos** | **76,1 MB** |

## A tener en cuenta al usarlas

- Las texturas actuales abarcan 3 × 2,9 m (un piso). Las nuevas son cuadradas: hay que ajustar la escala de cada una.
- Las `*-ventana.jpg` hay que volver a armarlas con la textura nueva de fondo.
- Para que los mapas de normales se vean, el código tiene que usarlos en los materiales.
- Las fotos de Google Maps quedan solo como referencia, nunca como textura.

## Patio de Dublin (bajado el 25/12/2026, con aprobación)

Los originales (glTF de 1K) quedan en `datos/crudo/modelos-patio`, fuera del repo. `herramientas/modelos_patio.py` los pasa a versiones livianas en `app/public/texturas/patio/`.

| Modelo | Sitio | Licencia | Triángulos: original / publicado | Cambios |
|---|---|---|---|---|
| [Wine Barrel 01](https://polyhaven.com/a/wine_barrel_01) | Poly Haven | CC0 | 10.820 / 3.530 | Marrón rojizo, aros oscuros, sin las caras de adentro; planta hecha por código |
| [Outdoor Table Chair Set 01](https://polyhaven.com/a/outdoor_table_chair_set_01) | Poly Haven | CC0 | mesa 2.324 / 918, silla 3.752 / 1.261 | Madera menos naranja, herrajes oscuros; algunas teñidas de oscuro |
| [Standing Chalkboard 01](https://polyhaven.com/a/standing_chalkboard_01) | Poly Haven | CC0 | 2.372 / 1.188 | Remate curvo, tiza ilegible y una versión blanca |
| [Planter Box 02](https://polyhaven.com/a/planter_box_02) | Poly Haven | CC0 | 10.944 / 2.353 | Madera a miel; el seto recortado es por código |

No se usó "Parasol" de Zsky (poly.pizza, CC-BY 3.0): 160 vértices, sin faldón ni varillas. La sombrilla está hecha por código en `app/src/patio.ts`.

## Auto (bajado el 26/12/2026)

| Modelo | Sitio | Licencia | Publicado | Cambios |
|---|---|---|---|---|
| [Rally Car](https://grab3d.com/models/vehicles/rally-car/) | Grab3D | CC0 | 591 KB | Pintado de rojo, una sola rueda repetida cuatro veces |

El original queda en `datos/crudo/auto`, fuera del repo. `herramientas/auto.py` arma `app/public/texturas/auto/rally.glb`.
