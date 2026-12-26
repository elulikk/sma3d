import { azarDe } from './suelos';

/** En los cerros (Curruhuinca, Comandante Díaz y los demás) la mitad de los árboles son grandes de verdad: el doble o el triple. Lo pidió el usuario, que vive ahí. */
const ALTURA = 700, FALDA = 660; // metros sobre el mar: el pueblo está a unos 650; desde la falda cuenta si ya hay pendiente
const CERCA = [-14, 0, 14]; // metros: con algo construido así de cerca, el árbol queda como estaba, para no tapar casas

/** Ruido suave de 0 a 1, parejo alrededor de 0,5: dónde hay un rodal viejo. */
function rodal(x: number, z: number) {
  const i = Math.floor(x), j = Math.floor(z), s = (t: number) => t * t * (3 - 2 * t), u = s(x - i), v = s(z - j);
  const a = azarDe(i, j) * (1 - u) + azarDe(i + 1, j) * u, b = azarDe(i, j + 1) * (1 - u) + azarDe(i + 1, j + 1) * u;
  return a * (1 - v) + b * v;
}

/** La copa crece menos que el alto: un árbol viejo es más esbelto, no una bola inflada. */
export const anchoGigante = (g: number) => g ** 0.75;

/** Por cuánto se agranda (alto el árbol que está en (x, z): 1 en el pueblo y en la mitad del monte. Sale siempre igual en cada lugar. */
export function agrandar(x: number, z: number, piso: number, pendiente: () => readonly number[], ocupado: ((x: number, y: number) => boolean) | undefined): number {
  if (piso < FALDA) return 1;
  if (piso < ALTURA && Math.hypot(...pendiente()) < 0.25) return 1;
  if (ocupado && CERCA.some((u) => CERCA.some((v) => ocupado(x + u, v - z)))) return 1;
  // Los grandes van en rodales, no salteados de a uno; los demás acompañan con tamaños intermedios, sin salto
  const n = 0.65 * rodal(x / 70, z / 70) + 0.35 * azarDe(x, z);
  return n >= 0.5 ? Math.min(3, 2 + (n - 0.5) * 3) : 1 + Math.max(0, n - 0.2) * 2;
}
