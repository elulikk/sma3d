import * as T from 'three';

/** Cuánto se deja hundir la parte de arriba de una pendiente para que la de abajo no quede en el aire. Con más desnivel (un escalón alto) apoya arriba. */
export const HUNDE = 0.25;

/** Desde dónde apoya un modelo: su punto más bajo, si arranca en alto. Lo que baja de cero son patas enterradas a propósito. */
export function fondoDe(formas: readonly T.BufferGeometry[]): number {
  let y = Infinity; for (const g of formas) { const p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) y = Math.min(y, p.getY(i)); }
  return y < Infinity ? Math.max(0, y) : 0;
}

/** Los puntos (x, z del modelo) por donde toca el piso: sus vértices de abajo, uno cada 10 cm, y el medio de todos. */
export function patasDe(formas: readonly T.BufferGeometry[]): [number, number][] {
  const tope = fondoDe(formas) + 0.03, l = new Map<string, [number, number]>();
  for (const g of formas) { const p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) if (p.getY(i) <= tope) l.set(`${Math.round(p.getX(i) * 10)} ${Math.round(p.getZ(i) * 10)}`, [p.getX(i), p.getZ(i)]); }
  const q = [...l.values()]; if (!q.length) return [[0, 0]];
  const xs = q.map((p) => p[0]), zs = q.map((p) => p[1]); q.push([(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2]);
  return q;
}

/**
 * La altura sobre el piso (`datos.sube`) con la que un objeto queda apoyado. `x`, `z`, `giro` y `escala`: dónde está.
 * `suelo`: el piso que se guarda como cero. `apoyo`: lo que hay debajo de cada pata (el piso, o una escalera).
 */
export function gravedad(formas: readonly T.BufferGeometry[], x: number, z: number, giro: number, escala: number, suelo: (x: number, z: number) => number, apoyo = suelo): number {
  const c = Math.cos(giro) * escala, s = Math.sin(giro) * escala, h = patasDe(formas).map(([u, v]) => apoyo(x + u * c + v * s, z - u * s + v * c));
  return Math.max(Math.min(...h), Math.max(...h) - HUNDE) - suelo(x, z) - fondoDe(formas) * escala;
}
