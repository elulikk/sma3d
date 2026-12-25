# Cómo detallar un edificio

Receta sacada de Dublin (`816348645`), para repetirla en menos tiempo.

## Los pasos

1. **Leer** el bloque del edificio en `referencias/INDICE.txt`. Abrir la captura solo si falta algo: es para mirar, no se calca ni se copia.
2. **Ubicar el frente.** Es lo que más cambia el parecido. Listar los lados del contorno (número, largo, hacia dónde miran) y decidir cuál da a la
   calle. Si la entrada está en la esquina y OpenStreetMap trae la esquina recta, cortarla con `contorno`.
3. **Elegir tres o cuatro rasgos propios** (una torre, un pórtico, un color, un cartel). Con eso se reconoce; lo demás acompaña.
4. **Escribir la ficha** en `app/public/texturas/edificios.json`, con los colores tal como se ven.
5. **La vereda:** mesas, canteros, pizarras o faroles en `PATIOS` (`herramientas/muebles_pueblo.py`). Dejar 1,5 m para caminar y la puerta libre.
6. **Regenerar una vez por tanda** y mirar cada edificio de frente y de costado, a pie. Corregir todo junto y mirar una segunda vez.
7. **Al final de la tanda:** pruebas, las cinco calidades y el costo por cuadro.

## Qué regenerar

| Cambió | Pasos |
|---|---|
| colores, piezas, carteles | 6, 11 |
| `galeria`, `porches`, `portico` | 6, 10 (`veredas`), 10_calle, 11 |
| `contorno` | 5_centro, 7, 6, 9, 10 (`veredas`), 10_calle, 11 |
| solo `PATIOS` | 9, 10 (`veredas`), 10_calle, 11 |
| solo `ochava.ts` o `edificios.ts` | nada: recargar |

## Las piezas

`frente_ochava` rearma la pared de un lado. Todas las partes son opcionales y las medidas son metros:

| Clave | Qué es |
|---|---|
| `lado` | número del lado, contado desde 0 |
| `torres` | dos torres en las puntas: `ancho`, `pisos`, `punta`, `aguja` |
| `vidrio` | muro de vidrio quebrado y en punta: `alto`, `quiebre`, `punta` |
| `balcon`, `banderas`, `cartel` | balcón curvo, banderas argentinas y cartel gótico (solo con `vidrio`) |
| `puerta` | `ancho`, `alto`, `color`, `arco` |
| `vidriera` | `ancho`, `alto`, `antepecho`, `color` del marco |
| `ventanas` | lista de `s`, `z`, `ancho`, `alto`, `tipo` (`arco` o `postigos`), `color` |
| `hastial` | frente en punta que pasa el alero: `ancho`, `desde`, `sube`, `punta`, `hondo`, `forma` (`quebrada`, `chanfle`), `cercha` |
| `portico` | dos postes y techito con cercha: `ancho`, `sale`, `alto`, `punta` |
| `letrero` | `texto`, `ancho`, `alto`, `z`, `o`, `fondo`, `letra`, `borde` |

Para paredes que no son la esquina, y más de una por edificio:

| Clave | Qué es |
|---|---|
| `frentes` | lista con las mismas partes de `frente_ochava`, más `lado`, `en` (de 0 a 1 a lo largo) y `toldo` (`ancho`, `z`, `sale`, `cae`, `color`, `rayas`) |
| `volumenes` | cuerpos con techo de una caída: `lado`, `en`, `ancho`, `sale`, `hondo`, `desde`, `alto`, `atras`, `muro`, `color`, `techo`. Sirven para volúmenes escalonados, pilares, cajas y tableros |
| `portico` | dos puntos [este, norte]: pérgola de listones sobre la boca de un pasaje |
| `losas` | lista de cuatro esquinas [este, norte]: patio embaldosado. Sumar su contorno a `PATIOS_DE_LOSAS` (`singulares.ts`) para que no asome pasto |

Del resto de la ficha: `contorno`, `lado` dentro de `hastiales`, `porches` y `torres` (para decir en qué pared van), `balcon_en`, `galeria_en`,
`galeria_sale`, `ventanas`, `zocalo`, `chimeneas`, `madera`, `marco`, `pilar`.

En la vereda: `mesa-bar` (`con: sombrilla`, `color`), `cantero-madera` (`largo`), `barril` (`con: flores`), `pizarra` (`fondo`, `letra`),
`cartel-madera`, `farola`, `parada`, `tacho`, `maceton`. De cerca se cambian solos por los modelos detallados (`app/src/patio.ts`).

## Qué llevó tiempo de más en Dublin

- **Regenerar por un color o un mueble.** Juntar los cambios; un color se puede probar en el juego antes de escribirlo.
- **Medir y mirar en las cinco calidades a cada vuelta.** Alcanza con media mientras se trabaja y las cinco al final.
- **Colores.** El juego los muestra más saturados: arrancar un poco más apagado que lo que se ve.
- **Caras en el mismo plano parpadean.** Separar cada capa 2 cm o más. `test/ochava.test.ts` lo revisa.
- **El alero del techo atraviesa lo que sale de la pared.** Un hastial va por delante del alero (`vuelo`, 0,5 m).
- **El poste con los nombres de las calles** cae justo en la esquina. Si tapa la puerta, correrlo en `A_MANO` (`7_carteles.py`).
- **Los árboles.** Delante de un `frente_ochava` no se plantan; en otros frentes hay que mirar si tapan.

## Lo que no se hace

- No inventar nombres de comercios. Sin nombre confirmado, un tablero liso (`letrero` sin `texto`).
- No poner marcas ajenas ni tocar `app/public/datos/ediciones.json`.
- Lo que el índice no dice se estima, y se anota como estimado.
