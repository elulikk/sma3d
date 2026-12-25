/*
 * La vista isométrica, como en los juegos de estrategia: se mira el pueblo desde arriba, siempre con la misma inclinación, y el mapa se corre llevando el
 * cursor a los bordes. La cámara es la de siempre con un lente muy largo, así las paredes salen casi paralelas y todo lo demás (elegir, arrastrar, trazar)
 * sigue igual. Lo que se guarda es el punto del suelo que se mira y a cuántos metros.
 */
export const LENTE = 25, NORMAL = 60, INCLINA = -0.72, BORDE = 34, ESPERA = 0.12;
/** Cuánto más angosto ve este lente que el normal: a la misma distancia, las cosas se ven 1/ESTIRA veces más grandes. */
export const ESTIRA = Math.tan((LENTE * Math.PI) / 360) / Math.tan((NORMAL * Math.PI) / 360);
/** Hasta dónde se acerca y se aleja, en metros de la cámara normal. */
export const CERCA = 14, LEJOS = 1100;
export const acotar = (lejos: number) => Math.min(LEJOS, Math.max(CERCA, lejos));
export interface Marco { left: number; top: number; right: number; bottom: number }

/**
 * Para dónde empuja el cursor, de -1 a 1 (x a la derecha, y hacia abajo). Cuenta el borde del mapa por adentro, de a poco, y el filo de la ventana, aunque
 * ahí haya un panel: es el gesto de tirar el mouse contra la pared.
 */
export function empujeDeBorde(x: number, y: number, mapa: Marco, ancho: number, alto: number): [number, number] {
  const filoX = x <= 1 ? -1 : x >= ancho - 2 ? 1 : 0, filoY = y <= 1 ? -1 : y >= alto - 2 ? 1 : 0;
  if (x < mapa.left || x > mapa.right || y < mapa.top || y > mapa.bottom) return [filoX, filoY];
  const tira = (d: number) => (d >= BORDE ? 0 : 0.35 + 0.65 * (1 - Math.max(0, d) / BORDE));
  return [filoX || tira(mapa.right - x) - tira(x - mapa.left), filoY || tira(mapa.bottom - y) - tira(y - mapa.top)];
}
/** Lo que se corre el mapa, en metros [x, z], para un empuje de la pantalla con la cámara girada `giro`. */
export function correr(dx: number, dy: number, giro: number): [number, number] { const c = Math.cos(giro), s = Math.sin(giro); return [dx * c + dy * s, dy * c - dx * s]; }
/** De la cámara al punto que mira, por metro. */
export const haciaElSuelo = (giro: number, inclina: number): [number, number, number] => [-Math.sin(giro) * Math.cos(inclina), Math.sin(inclina), -Math.cos(giro) * Math.cos(inclina)];
/** El cuarto de vuelta que sigue, en las diagonales de las manzanas del centro (la trama está girada unos 23°). */
export function cuartoDeVuelta(giro: number, sentido: number): number { const p = Math.PI / 2, base = Math.PI / 4 + (23 * Math.PI) / 180; return base + (Math.round((giro - base) / p) + sentido) * p; }
