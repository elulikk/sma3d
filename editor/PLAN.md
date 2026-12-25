# SMA 3D Editor: plan y decisiones

Página `app/editor.html` (código en `app/editor/`), servida por Vite con `editor/vite.config.ts`. `npm run build` solo empaqueta `app/index.html`: el editor no llega a la página publicada.

## Decisiones
- Los cambios van en `app/public/datos/ediciones.json`. Los cuadrados y las teselas generados **no se tocan**: el juego y el editor aplican la capa al cargarlos (`app/src/ediciones.ts`). Regenerar no la pisa, y el original siempre está para volver atrás.
- `11_chunks.py` aplica los cambios de edificios a `lejos.bin` (lo que se ve de lejos), con `herramientas/ediciones.py`. Hasta regenerar, de lejos se ve el volumen viejo.
- Edificios: por id de OpenStreetMap. Árboles y objetos: por tipo y posición original, el más cercano a menos de 1,5 m. Mover es sacar de un lugar y poner en otro; así agregar y duplicar usan lo mismo.
- Sin dueño: el editor los marca en la lista de cambios, y 10_arboles.py y 11_chunks.py los dicen al terminar.
- Guardar: el servidor escucha en 127.0.0.1, escribe solo ese archivo y antes deja una copia en `datos/respaldos/`.

## Entregas
1. Cámara, selección, panel de edificios, mover / girar / borrar, deshacer, guardar, ver en el juego. 
2. Lista para buscar por nombre, calle o tipo; paleta para agregar; balcones y cartel por lado; casas simples (`casas.bin`).
3. Actualizaciones estilo ERIK; el volumen lejano al día sin regenerar.
