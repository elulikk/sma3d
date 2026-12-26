import { azarDe } from './suelos';

/** En los cerros (Curruhuinca, Comandante Díaz y los demás) la mitad de los árboles son grandes de verdad: el doble o el triple. Lo pidió el usuario, que vive ahí. */
const ALTURA = 700, FALDA = 660; // metros sobre el mar: el pueblo está a unos 650; desde la falda cuenta si ya hay pendiente
const CERCA = [-14, 0, 14]; // metros: con algo construido así de cerca, el árbol queda como estaba, para no tapar casas

/** Por cuánto se agranda (alto y copa) el árbol que está en (x, z): 1 en el pueblo y en la mitad del monte. Sale siempre igual en cada lugar. */
export function agrandar(x: number, z: number, piso: number, pendiente: () => readonly number[], ocupado: ((x: number, y: number) => boolean) | undefined): number {
  if (piso < FALDA || azarDe(x, z) >= 0.5) return 1;
  if (piso < ALTURA && Math.hypot(...pendiente()) < 0.25) return 1;
  if (ocupado && CERCA.some((u) => CERCA.some((v) => ocupado(x + u, v - z)))) return 1;
  return 2 + azarDe(z, x);
}
