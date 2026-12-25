import { rectangulo } from './casas';
import type { Detalle, Edificio } from './edificios';
import { FORMAS, armarTecho, type Forma } from './techos';

/*
 * Mover, girar y agrandar un edificio que ya venía en el mapa. No se estira el dibujo: se corren sus vértices, y paredes, ventanas y techo se rehacen con
 * lo de siempre. Todo se guarda respecto de como vino, así deshacer es sacar el dato.
 */
type Lugar = [number, number];
/**
 * `corre`: metros al este y al norte. `giro`: radianes de este a norte, alrededor de su centro. `crece`: metros que sale cada lado del rectángulo que lo
 * encierra (izquierda, derecha, abajo y arriba, en sus ejes); negativo, se achica. `piso` y `fondo`: a qué altura quedan la planta baja y el pie de las paredes, en metros sobre el mar.
 */
export interface Mudanza { corre?: Lugar; giro?: number; crece?: [number, number, number, number]; piso?: number; fondo?: number }
/** Como se guarda. `era`: el contorno con que vino, en metros del mundo. `plano`: altura del suelo a nivel, si el terreno lo pide. Así el suelo y el hueco que deja se saben sin bajar su cuadrado. */
export interface Traslado extends Mudanza { era: number[]; plano?: number }
export const TOPE = { crece: 25, menor: 3 } as const;
const r3 = (v: number) => Math.round(v * 1000) / 1000;

/** Los ejes de un contorno, desde su centro, y por dónde se lo puede estirar sin tocar sus esquinas: el hueco más ancho entre vértices de cada eje. */
export function marco(anillo: readonly number[]) {
  const a = anillo as number[], r = rectangulo(a), sm = (r.s0 + r.s1) / 2, tm = (r.t0 + r.t1) / 2, cx = a[0] + r.e * sm - r.n * tm, cy = a[1] + r.n * sm + r.e * tm;
  const aca = (x: number, y: number): Lugar => [(x - cx) * r.e + (y - cy) * r.n, (y - cy) * r.e - (x - cx) * r.n], alla = (s: number, t: number): Lugar => [cx + r.e * s - r.n * t, cy + r.n * s + r.e * t];
  const l = Array.from({ length: a.length / 2 }, (_, i) => aca(a[i * 2], a[i * 2 + 1]));
  const hueco = (k: 0 | 1): Lugar => { const o = l.map((p) => p[k]).sort((p, q) => p - q); let m: Lugar = [0, 0]; for (let i = 0; i + 1 < o.length; i++) if (o[i + 1] - o[i] > m[1] - m[0] + 1e-6) m = [o[i], o[i + 1]]; return m; };
  return { centro: [cx, cy] as Lugar, eje: Math.atan2(r.n, r.e), S: (r.s1 - r.s0) / 2, T: (r.t1 - r.t0) / 2, hs: hueco(0), ht: hueco(1), aca, alla };
}
export type Marco = ReturnType<typeof marco>;

/** Deja `crece` en lo que el edificio aguanta: el hueco que se estira no baja de `menor`, o de lo que ya medía si era menos. Se le quita al lado que se pasó. */
export function limitar(m: Marco, crece: readonly number[]): [number, number, number, number] {
  const n = crece.map((v) => Math.min(TOPE.crece, v)), par = (i: number, [a, b]: Lugar) => { const falta = Math.min(b - a, TOPE.menor) - (b - a + n[i] + n[i + 1]); if (falta > 0) n[n[i] < n[i + 1] ? i : i + 1] += falta; };
  par(0, m.hs); par(2, m.ht); return n.map((v) => r3(v) || 0) as [number, number, number, number];
}

const estira = (v: number, [a, b]: Lugar, menos: number, mas: number) => (v <= a ? v - menos : v >= b ? v + mas : a - menos + ((v - a) / (b - a)) * (b - a + menos + mas));
/** Adónde va a parar un punto del edificio, en los ejes en que vino. */
export function llevar(m: Marco, q: Mudanza): (x: number, y: number) => Lugar {
  const [i, d, b, r] = q.crece ?? [0, 0, 0, 0], k = Math.cos(q.giro ?? 0), s = Math.sin(q.giro ?? 0), [cx, cy] = m.centro, [ex, ny] = q.corre ?? [0, 0];
  return (x, y) => { let [u, v] = [x, y]; if (q.crece) { const [p, t] = m.aca(x, y);[u, v] = m.alla(estira(p, m.hs, i, d), estira(t, m.ht, b, r)); } const X = u - cx, Y = v - cy; return [cx + X * k - Y * s + ex, cy + X * s + Y * k + ny]; };
}

/** Para lo que rodea al edificio (su cerco): adónde va un punto cuando pasa de una mudanza a otra. Cada lado queda a la misma distancia de su pared. */
export function acompanar(m: Marco, de: Mudanza, a: Mudanza): (p: Lugar) => Lugar {
  const caja = ({ crece: [i, d, b, r] = [0, 0, 0, 0] }: Mudanza): [Lugar, Lugar] => [[-m.S - i, m.S + d], [-m.T - b, m.T + r]], A = caja(de), B = caja(a), [cx, cy] = m.centro;
  const corre = (v: number, [p, q]: Lugar, [P, Q]: Lugar) => (v <= p ? v + P - p : v >= q ? v + Q - q : P + ((v - p) / (q - p)) * (Q - P)), va = llevar(m, { ...a, crece: undefined }), k = Math.cos(de.giro ?? 0), s = Math.sin(de.giro ?? 0), [ex, ny] = de.corre ?? [0, 0];
  return ([x, y]) => { const X = x - cx - ex, Y = y - cy - ny, [u, v] = m.aca(cx + X * k + Y * s, cy + Y * k - X * s); return va(...m.alla(corre(u, A[0], B[0]), corre(v, A[1], B[1]))).map((q) => Math.round(q * 100) / 100) as Lugar; };
}
/** El contorno donde quedó, en metros del mundo. */
export function contornoMudado(t: Traslado): number[] { const va = llevar(marco(t.era), t), n: number[] = []; for (let i = 0; i < t.era.length; i += 2) n.push(...va(t.era[i], t.era[i + 1])); return n; }

/** El edificio mudado, en los mismos ejes (`origen` no cambia). `suelo`: la altura del terreno en su lugar nuevo, para lo que apoya afuera. La senda y la playa son del suelo: quedan donde estaban. */
export function mudar(e: Edificio, q: Mudanza, suelo?: (x: number, y: number) => number): Edificio {
  const m = marco(e.anillos[0]), va = llevar(m, q), sube = (q.piso ?? e.piso) - e.piso, crece = !!q.crece?.some((v) => v);
  const dos = (l: readonly number[]) => { const n: number[] = []; for (let i = 0; i < l.length; i += 2) n.push(...va(l[i], l[i + 1]).map(r3)); return n; };
  const tres = (l: readonly number[], z: (x: number, y: number, z: number) => number = (_, __, h) => h) => { const n: number[] = []; for (let i = 0; i < l.length; i += 3) { const [x, y] = va(l[i], l[i + 1]); n.push(r3(x), r3(y), r3(z(x, y, l[i + 2]))); } return n; };
  const piso = (x: number, y: number, z: number) => suelo?.(x, y) ?? z + sube, anillos = e.anillos.map(dos);
  // las posiciones de los rasgos son metros desde el comienzo de su lado
  const vertices = e.anillos.flatMap((a, i) => Array.from({ length: a.length / 2 }, (_, k) => { const j = (k + 1) % (a.length / 2), b = anillos[i]; return { a: [a[k * 2], a[k * 2 + 1]], b: [a[j * 2], a[j * 2 + 1]], A: [b[k * 2], b[k * 2 + 1]], B: [b[j * 2], b[j * 2 + 1]] }; }));
  const metro = (k: number, d: number) => { const l = vertices[k]; if (!crece || !l) return d; const L = Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1]) || 1, N = Math.hypot(l.B[0] - l.A[0], l.B[1] - l.A[1]) || 1, [x, y] = va(l.a[0] + ((l.b[0] - l.a[0]) * d) / L, l.a[1] + ((l.b[1] - l.a[1]) * d) / L); return r3(Math.min(N, Math.max(0, ((x - l.A[0]) * (l.B[0] - l.A[0]) + (y - l.A[1]) * (l.B[1] - l.A[1])) / N))); };
  const enLado = <P extends readonly unknown[]>(p: P): P => { const n = [...p]; n[1] = metro(p[0] as number, p[1] as number); return n as unknown as P; };
  const n: Edificio = { ...e, piso: r3(e.piso + sube), fondo: r3(q.fondo ?? e.fondo + sube), anillos };
  if (crece && (FORMAS as readonly string[]).includes(e.forma ?? '')) Object.assign(n, armarTecho(anillos, e.forma as Forma, e.caras.includes(0))); // con su pendiente, y no la vieja estirada
  else { n.tejado = tres(e.tejado); n.cierre = tres(e.cierre); n.filo = tres(e.filo); }
  if (e.casa) { n.casa = [...e.casa]; n.casa[1] = metro(e.casa[0], e.casa[1]); }
  if (e.cerco) { const [tipo, ...tiras] = e.cerco; n.cerco = [tipo, ...tiras.map((t) => tres(t, piso))]; }
  if (e.detalle) {
    const d: Detalle = (n.detalle = { ...e.detalle }), pone = <K extends keyof Detalle>(k: K, f: (v: NonNullable<Detalle[K]>) => Detalle[K]) => { if (d[k]) d[k] = f(d[k] as NonNullable<Detalle[K]>); };
    pone('pasaje', enLado); pone('reloj', enLado); pone('cruz', enLado); pone('frontis', enLado);
    pone('carteles', (l) => l.map(enLado)); pone('hastiales', (l) => l.map(enLado)); pone('porches', (l) => l.map(enLado)); pone('torres', (l) => l.map(enLado)); pone('celosia', (l) => l.map(enLado));
    const medio = <Q extends { lado: number; en?: number }>(l: Q[]) => l.map((v) => (v.en === undefined ? v : { ...v, en: metro(v.lado, v.en) })); pone('frentes', medio); pone('volumenes', (l) => l.map((v) => ({ ...v, en: metro(v.lado, v.en) })));
    pone('mastil', (l) => l.map((p) => tres(p, piso))); pone('portico', (l) => l.map((p) => tres(p, piso))); pone('cerco', (l) => l.map((t) => t.map((p) => tres(p, piso)))); pone('chimeneas', (l) => l.map((p) => tres(p)));
    pone('base', (l) => l.map(([k, z]) => [k, r3(z + sube)]));
  }
  return n;
}
