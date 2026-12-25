import { ShapeUtils, Vector2 } from 'three';

/*
 * Techos para los edificios editados (ediciones.ts), con las mismas formas que herramientas/techos.py. Las listas van como en los cuadrados:
 * x, y en los ejes del contorno y altura sobre el alero.
 */
export interface Techo { tejado: number[]; cierre: number[]; filo: number[] }
export const FORMAS = ['dos-aguas', 'faldones', 'plano'] as const;
export type Forma = (typeof FORMAS)[number];
type P = [number, number];
const pares = (r: number[]): P[] => Array.from({ length: r.length / 2 }, (_, i) => [r[i * 2], r[i * 2 + 1]]);
export const area = (c: P[]) => c.reduce((s, [x, y], i) => { const [u, v] = c[(i + 1) % c.length]; return s + (x * v - u * y) / 2; }, 0);

/** El rectángulo más chico que encierra el contorno, en sentido antihorario y con el lado largo primero. */
function rectangulo(c: P[]): P[] {
  let mejor: { a: number; r: P[] } | undefined;
  c.forEach(([x, y], i) => {
    const [u, v] = c[(i + 1) % c.length], l = Math.hypot(u - x, v - y); if (l < 1e-6) return;
    const e: P = [(u - x) / l, (v - y) / l], s = c.map(([a, b]) => a * e[0] + b * e[1]), t = c.map(([a, b]) => -a * e[1] + b * e[0]);
    const s0 = Math.min(...s), s1 = Math.max(...s), t0 = Math.min(...t), t1 = Math.max(...t), a = (s1 - s0) * (t1 - t0);
    if (mejor && a >= mejor.a - 1e-9) return;
    const q = (m: number, n: number): P => [m * e[0] - n * e[1], m * e[1] + n * e[0]];
    mejor = { a, r: [q(s0, t0), q(s1, t0), q(s1, t1), q(s0, t1)] };
  });
  const r = mejor!.r, d = (i: number) => Math.hypot(r[i + 1][0] - r[i][0], r[i + 1][1] - r[i][1]);
  return d(0) < d(1) ? [r[1], r[2], r[3], r[0]] : r;
}

/** Corre cada lado `d` metros hacia afuera (negativo: hacia adentro). Null si algún lado se da vuelta: no entra. */
function correr(c: P[], d: number): P[] | null {
  const n = c.length, dir = c.map(([x, y], i): P => { const [u, v] = c[(i + 1) % n], l = Math.hypot(u - x, v - y) || 1; return [(u - x) / l, (v - y) / l]; });
  const s = c.map(([x, y], i): P => {
    const a = dir[(i + n - 1) % n], b = dir[i], k = 1 + a[0] * b[0] + a[1] * b[1], f = d / Math.max(k, 0.5); // en puntas muy agudas, cortado
    return [x + (a[1] + b[1]) * f, y - (a[0] + b[0]) * f];
  });
  return s.every(([x, y], i) => { const [u, v] = s[(i + 1) % n]; return (u - x) * dir[i][0] + (v - y) * dir[i][1] > 0; }) ? s : null;
}
const triangulos = (c: P[], huecos: P[][] = []): P[] => {
  const v = (l: P[]) => l.map(([x, y]) => new Vector2(x, y)), todos = [c, ...huecos].flat();
  return ShapeUtils.triangulateShape(v(c), huecos.map(v)).flat().map((i) => todos[i]);
};

/** `pegado`: comparte pared con un vecino, así que casi no vuela. */
export function armarTecho(anillos: number[][], forma: Forma, pegado: boolean): Techo {
  const sinRepetir = (c: P[]) => c.filter(([x, y], i) => { const [u, v] = c[(i + 1) % c.length]; return Math.hypot(u - x, v - y) > 0.02; });
  let c = sinRepetir(pares(anillos[0])); if (area(c) < 0) c = c.reverse();
  const huecos = anillos.slice(1).map(pares), r = rectangulo(c), W = Math.hypot(r[2][0] - r[1][0], r[2][1] - r[1][1]);
  const pend = Math.min(Math.tan((38 * Math.PI) / 180), 5.5 / (W / 2));
  if (forma === 'dos-aguas') {
    const vuela = pegado ? 0.12 : 0.5, L = Math.hypot(r[1][0] - r[0][0], r[1][1] - r[0][1]), e: P = [(r[1][0] - r[0][0]) / L, (r[1][1] - r[0][1]) / L], w: P = [-e[1], e[0]], H = (W / 2) * pend, baja = -vuela * pend;
    const q = (s: number, t: number, z: number) => [r[0][0] + e[0] * s + w[0] * t, r[0][1] + e[1] * s + w[1] * t, z];
    const A = q(-vuela, -vuela, baja), B = q(L + vuela, -vuela, baja), C = q(L + vuela, W + vuela, baja), D = q(-vuela, W + vuela, baja), P = q(-vuela, W / 2, H), Q = q(L + vuela, W / 2, H);
    return { tejado: [A, B, Q, A, Q, P, C, D, P, C, P, Q].flat(), cierre: [q(0, 0, 0), q(0, W, 0), q(0, W / 2, H), q(L, 0, 0), q(L, W, 0), q(L, W / 2, H)].flat(), filo: [A, B, B, Q, Q, C, C, D, D, P, P, A].flat() };
  }
  if (forma === 'faldones' && !huecos.length) for (const d of [4, 3.2, 2.5, 1.9, 1.4, 1, 0.7, 0.4]) {
    const dentro = correr(c, -d); if (!dentro || area(dentro) <= 1) continue;
    const vuela = pegado ? 0.12 : 0.45, fuera = correr(c, vuela) ?? c, H = d * pend, baja = -vuela * pend, t: Techo = { tejado: triangulos(dentro).flatMap(([x, y]) => [x, y, H]), cierre: [], filo: [] };
    fuera.forEach(([x, y], i) => {
      const j = (i + 1) % c.length, a = [x, y, baja], b = [...fuera[j], baja], q = [...dentro[j], H], p = [...dentro[i], H];
      t.tejado.push(...a, ...b, ...q, ...a, ...q, ...p); t.filo.push(...a, ...b);
    });
    return t;
  }
  return { tejado: triangulos(c, huecos).flatMap(([x, y]) => [x, y, 0]), cierre: [], filo: [] };
}
