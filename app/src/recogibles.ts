/**
 * Los pickups: dónde hay algo para juntar y qué da cada uno. Los lee el juego y se editan en el editor (ediciones.json, `recogibles`).
 * Sin three.js. Lo encontrado se guarda por lo que da (desbloqueos.ts), así moverlos o cambiarlos no borra el progreso de nadie.
 */
import { CENTRO, OBJETOS, type Clave } from './desbloqueos';

export interface Recogible { id: string; /** Metros al este y al norte. */ en: [number, number]; /** Lo que da al juntarlo. */ da: Clave }

export const TOPE_RECOGIBLES = 200;
/** Los de siempre: uno de cada uno, en ronda alrededor de donde se aterriza, lejos como para no juntar ninguno al caer. */
export const RECOGIBLES: readonly Recogible[] = OBJETOS.map((o, i) => {
  const a = ((i + 0.5) / OBJETOS.length) * Math.PI * 2, r = 11, m = (v: number) => Math.round(v * 100) / 100;
  return { id: `p-${o.id}`, en: [m(CENTRO.x + Math.cos(a) * r), m(-CENTRO.z + Math.sin(a) * r)], da: o.id };
});

export const recogiblesDe = (e: { recogibles?: Recogible[] }): readonly Recogible[] => e.recogibles ?? RECOGIBLES;

export function recogibleSano(x: unknown): x is Recogible {
  const q = x as Recogible | null;
  return !!q && typeof q.id === 'string' && Array.isArray(q.en) && q.en.length === 2 && q.en.every((v) => Number.isFinite(v) && Math.abs(v) < 1e5) && OBJETOS.some((o) => o.id === q.da);
}
