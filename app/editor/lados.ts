import * as T from 'three';
import type { Lugar } from '../src/ediciones';
import { deslizador } from './cercar';

/*
 * Editar un solo lado de una calle, un camino o un arroyo: cómo se llama cada borde, de qué color va, y cómo se mueve en lo dibujado.
 * `lado` 0: a la izquierda del recorrido; 1: a la derecha. En pantalla se nombran por el punto cardinal, que es lo que se entiende.
 */
export type Lado = 0 | 1;
export const LADOS: [Lado, Lado] = [0, 1];
export const COLOR_LADO = [0x1fe5c4, 0xff55c8] as const;
export const MATERIAL_LADO = COLOR_LADO.map((color) => new T.MeshBasicMaterial({ color, toneMapped: false, fog: false, side: T.DoubleSide }));

/** Hacia dónde queda la izquierda de quien va de `a` a `b`. */
export function izquierda(a: readonly number[], b: readonly number[]): Lugar { const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / d, (b[0] - a[0]) / d]; }
const rumbo = ([x, y]: Lugar) => (Math.abs(y) >= Math.abs(x) * 0.95 ? (y > 0 ? 'norte' : 'sur') : x > 0 ? 'este' : 'oeste');
/** Los nombres de los dos lados, según para dónde queda el izquierdo. */
export const nombresDeLado = (izq: Lugar): [string, string] => [rumbo(izq), rumbo([-izq[0], -izq[1]])];
/** Qué lado de un recorrido es el que mira para `hacia`. */
export const ladoHacia = (a: readonly number[], b: readonly number[], hacia: Lugar): Lado => { const [x, y] = izquierda(a, b); return x * hacia[0] + y * hacia[1] >= 0 ? 0 : 1; };

/** Una cinta del color de su lado, apoyada a lo largo de un borde. */
export function cinta(borde: readonly (readonly number[])[], lado: Lado, suelo: (x: number, z: number) => number, ancho = 0.3): T.Mesh {
  const v: number[] = [], lados = borde.map((p, i) => { const [u, w] = izquierda(borde[Math.max(0, i - 1)], borde[Math.min(borde.length - 1, i + 1)]); return [-1, 1].map((s) => { const x = p[0] + u * s * ancho / 2, y = p[1] + w * s * ancho / 2; return [x, suelo(x, -y) + 0.35, -y]; }); });
  for (let i = 1; i < lados.length; i++) { const [a, b] = lados[i - 1], [c, d] = lados[i]; v.push(...a, ...b, ...c, ...c, ...b, ...d); }
  return new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(v, 3)), MATERIAL_LADO[lado]);
}

/** El deslizador de un lado, con su color. */
export function deslizadorLado(lado: Lado, nombre: string, v: number, min: number, max: number, alCambiar: (v: number) => void): HTMLElement {
  const e = deslizador(Math.min(max, Math.max(min, v)), min, max, alCambiar, nombre); e.classList.add('borde', `borde${lado}`); return e;
}

// ---------- lo dibujado (caminos y arroyos nuevos): [este, norte, ancho, borde izquierdo, borde derecho]
export interface Dibujado { ancho: number; puntos: number[][] }
const r2 = (v: number) => Math.round(v * 100) / 100;
export const punto = (c: Pick<Dibujado, 'ancho'>, x: number, y: number, w: number | undefined, i = 0, d = 0): number[] => (Math.abs(i) > 0.005 || Math.abs(d) > 0.005 ? [x, y, w ?? c.ancho, r2(i), r2(d)] : w === undefined ? [x, y] : [x, y, w]);
/** El nodo `k` como se ve: dónde quedó el medio, cuánto mide, y para dónde queda la izquierda. */
export function nodoVisto(c: Dibujado, k: number): { en: Lugar; ancho: number; izq: Lugar; corre: number } {
  const p = c.puntos, [x, y, w = c.ancho, i = 0, d = 0] = p[k], izq = izquierda(p[Math.max(0, k - 1)], p[Math.min(p.length - 1, k + 1)]), corre = (i - d) / 2;
  return { en: [x + izq[0] * corre, y + izq[1] * corre], ancho: w + i + d, izq, corre };
}
/** Cuánto está corrido un borde: en un nodo, o el promedio de todos. */
export const bordeDe = (c: Dibujado, k: number | null, lado: Lado) => (k === null ? c.puntos.reduce((s, p) => s + (p[3 + lado] ?? 0), 0) / c.puntos.length : c.puntos[k][3 + lado] ?? 0);
/** Corre un borde en un nodo, o en todos la misma cantidad. El otro no se toca. `limites`: el ancho total que se permite. */
export function conBorde<D extends Dibujado>(c: D, k: number | null, lado: Lado, v: number, [min, max]: readonly [number, number]): D {
  const mas = v - bordeDe(c, k, lado);
  return { ...c, puntos: c.puntos.map((p, j) => {
    if (k !== null && j !== k) return p;
    const [x, y, w, i = 0, d = 0] = p, lados = [i, d], hay = (w ?? c.ancho) + lados[1 - lado], antes = lados[lado];
    lados[lado] = Math.max(Math.min(min - hay, antes), Math.min(Math.max(max - hay, antes), antes + mas)); return punto(c, x, y, w, lados[0], lados[1]);
  }) };
}
/** El nodo que se suma entre `k` y `k + 1`, en `p` (donde se ve), con lo que ya hay ahí. */
export function puntoEnMedio(c: Dibujado, k: number, p: Lugar): number[] {
  const a = c.puntos[k], b = c.puntos[k + 1], i = ((a[3] ?? 0) + (b[3] ?? 0)) / 2, d = ((a[4] ?? 0) + (b[4] ?? 0)) / 2; if (!i && !d) return [...p];
  const [u, v] = izquierda(a, b), m = (i - d) / 2; return punto(c, r2(p[0] - u * m), r2(p[1] - v * m), r2(((a[2] ?? c.ancho) + (b[2] ?? c.ancho)) / 2), i, d);
}
