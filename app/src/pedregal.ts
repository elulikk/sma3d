/**
 * Dónde la montaña es piedra: en lo que no tiene árboles (datos/pedregal.z, de herramientas/20_paredones.py).
 * Una celda de 10 m por byte: 0 nada, 170 piedra en el suelo, 255 pared grande, que además queda sin árboles.
 * El terreno lo pinta (terreno.ts, en el canal que le sobra a la textura de normales: no hay lugar para otra) y el pasto, las matas y los árboles preguntan acá para no nacer encima.
 */
let celdas: Uint8Array | undefined, n = 0, x0 = 0, z0 = 0, paso = 1;

/** `b`: ya descomprimido. La fila 0 es la del norte; `x`, `z` y `lado`: la esquina noroeste y los metros del mapa, en el mundo. */
export function ponerPedregal(b: ArrayBuffer, x: number, z: number, lado: number) {
  const d = new Uint8Array(b); n = Math.round(Math.sqrt(d.length)); x0 = x; z0 = z; paso = lado / n;
  celdas = d;
}

/** El byte de la celda, o 0 afuera del mapa o si todavía no llegó. */
export const celda = (x: number, z: number) => {
  if (!celdas) return 0;
  const i = Math.floor((x - x0) / paso), j = Math.floor((z - z0) / paso);
  return i < 0 || j < 0 || i >= n || j >= n ? 0 : celdas[j * n + i];
};
export const esPiedra = (x: number, z: number) => celda(x, z) > 0;
export const esPared = (x: number, z: number) => celda(x, z) === 255;
