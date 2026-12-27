import type { DatosCaminos } from './caminos';
import type { Mundo, Relieve } from './relieve';

/*
 * Caminos y senderos dibujados con el editor. Se guardan los nodos; la curva, el corte en la ladera y los escalones salen de acá.
 * Se suman a las calles del mapa (`aVias`) y a los cortes de los caminos de montaña (`aTramos`): los pinta y los cava lo mismo de siempre.
 */
export type Lugar = [number, number];
export const TIPOS_CAMINO = {
  asfalto: { nombre: 'Asfalto', ancho: 7, min: 3, max: 14, auto: true, tipo: 0 }, hormigon: { nombre: 'Hormigón', ancho: 7, min: 3, max: 14, auto: true, tipo: 0 }, ripio: { nombre: 'Ripio', ancho: 5, min: 3, max: 12, auto: true, tipo: 1 },
  huella: { nombre: 'Huella', ancho: 3, min: 2.6, max: 5, auto: true, tipo: 1 },
  tierra: { nombre: 'Sendero', ancho: 1.6, min: 0.8, max: 2.9, auto: false, tipo: 1 }, pisada: { nombre: 'Pisada', ancho: 0.7, min: 0.5, max: 1.2, auto: false, tipo: 1 },
  escalones: { nombre: 'Escalones', ancho: 1.6, min: 1, max: 3, auto: false, tipo: 1 }, tablones: { nombre: 'Tablones', ancho: 1.6, min: 1, max: 3, auto: false, tipo: 1 },
} as const;
export type TipoCamino = keyof typeof TIPOS_CAMINO;
/** `puntos`: los nodos, en metros del mundo; el tercer número, si está, es el ancho ahí; el cuarto y el quinto, metros que se corre para afuera el borde izquierdo y el derecho (según el orden de los puntos). `libre`: metros hasta la casa o la manzana más cercana, cada `CADA_LIBRE` metros: hasta dónde puede llegar el talud. */
export interface CaminoPropio { id: string; tipo: TipoCamino; ancho: number; puntos: number[][]; libre?: number[] }
export const CADA_LIBRE = 6;
const suave = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** La curva que pasa por los nodos, con cada borde donde quedó: [este, norte, ancho] cada `paso` metros o menos. */
export function curva(c: Pick<CaminoPropio, 'puntos' | 'ancho'>, paso = 2): [number, number, number][] {
  const l = curvaBase(c, paso); if (l.every((q) => !q[3] && !q[4])) return l.map(([x, y, w]) => [x, y, w]);
  return l.map(([x, y, w, i, d], k) => { const a = l[Math.max(0, k - 1)], b = l[Math.min(l.length - 1, k + 1)], h = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, m = (i - d) / 2; return [x - ((b[1] - a[1]) / h) * m, y + ((b[0] - a[0]) / h) * m, Math.max(0.3, w + i + d)]; });
}
/** La curva sin correr los bordes: [este, norte, ancho, borde izquierdo, borde derecho]. */
export function curvaBase(c: Pick<CaminoPropio, 'puntos' | 'ancho'>, paso = 2): [number, number, number, number, number][] {
  const p = c.puntos.filter((q, i, l) => !i || Math.hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1]) > 0.05), W = (i: number) => p[i][2] ?? c.ancho, Iz = (i: number) => p[i][3] ?? 0, De = (i: number) => p[i][4] ?? 0; if (p.length < 2) return p.map((q, i) => [q[0], q[1], W(i), Iz(i), De(i)]);
  const sale: [number, number, number, number, number][] = [[p[0][0], p[0][1], W(0), Iz(0), De(0)]], en = (i: number): Lugar => (i < 0 ? [2 * p[0][0] - p[1][0], 2 * p[0][1] - p[1][1]] : i >= p.length ? [2 * p[i - 1][0] - p[i - 2][0], 2 * p[i - 1][1] - p[i - 2][1]] : [p[i][0], p[i][1]]);
  for (let i = 0; i + 1 < p.length; i++) {
    const [a, b, d, e] = [en(i - 1), en(i), en(i + 1), en(i + 2)], t = (q: Lugar, r: Lugar) => Math.max(0.1, Math.sqrt(Math.hypot(r[0] - q[0], r[1] - q[1]))), t1 = t(a, b), t2 = t1 + t(b, d), t3 = t2 + t(d, e), n = Math.max(1, Math.ceil(Math.hypot(d[0] - b[0], d[1] - b[1]) / paso));
    for (let k = 1; k <= n; k++) { // Catmull-Rom centrípeta: no hace rulos aunque los nodos estén juntos
      if (k === n) { sale.push([d[0], d[1], W(i + 1), Iz(i + 1), De(i + 1)]); break; } const u = t1 + ((t2 - t1) * k) / n, m = (q: Lugar, r: Lugar, x: number, y: number): Lugar => [q[0] + ((r[0] - q[0]) * (u - x)) / (y - x), q[1] + ((r[1] - q[1]) * (u - x)) / (y - x)];
      const A = m(a, b, 0, t1), B = m(b, d, t1, t2), C = m(d, e, t2, t3), D = m(A, B, 0, t2), E = m(B, C, t1, t3), F = m(D, E, t1, t2); sale.push([F[0], F[1], W(i) + ((W(i + 1) - W(i)) * k) / n, Iz(i) + ((Iz(i + 1) - Iz(i)) * k) / n, De(i) + ((De(i + 1) - De(i)) * k) / n]);
    }
  }
  return sale;
}
export const largoDe = (l: readonly (readonly number[])[]) => l.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1]) : 0), 0);
const r1 = (v: number) => Math.round(v * 100) / 100;

/** Como calles del mapa. Con ancho que cambia, un pedazo por cada ancho. La huella son dos rodadas, con pasto en el medio. */
export function aVias(c: CaminoPropio): Mundo['vias'] {
  if (c.tipo === 'huella') { const l = curva(c); return [-1, 1].map((s) => [1, 0.8, '', l.flatMap(([x, y, w], i) => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, o = s * (w / 2 - 0.65); return [r1(x - ((b[1] - a[1]) / d) * o), r1(y + ((b[0] - a[0]) / d) * o)]; }), 'track', false] as Mundo['vias'][number]); }
  const { tipo, auto } = TIPOS_CAMINO[c.tipo], l = curva(c), sale: Mundo['vias'] = []; let ancho = NaN, p: number[] = [];
  const cierra = () => { if (p.length >= 4) sale.push([tipo, ancho, '', p, auto ? (tipo ? 'track' : 'unclassified') : 'path', false] as unknown as Mundo['vias'][number]); };
  l.forEach(([x, y, w], i) => { const a = Math.round(((w + (l[i + 1]?.[2] ?? w)) / 2) * 4) / 4; p.push(r1(x), r1(y)); if (a !== ancho && i < l.length - 1) { cierra(); p = [r1(x), r1(y)]; ancho = a; } }); cierra(); return sale;
}
/** Los de hormigón, en tramos cortos para que los paños sigan la curva (calles.ts los pinta como el piso de un puente). */
export function losas(c: CaminoPropio): { piso: number[]; rampa: { eje: number[]; hormigon: number; ancho: [number, number]; talud: [number, number] } }[] {
  if (c.tipo !== 'hormigon') return []; const l = curva(c, 4); return l.slice(1).map(([x, y, w], i) => { const [a, b] = l[i], d = Math.hypot(x - a, y - b) || 1, u = ((x - a) / d) * 0.4, v = ((y - b) / d) * 0.4; return { piso: [], rampa: { eje: [a - u, b - v, 0, (a + x) / 2, (b + y) / 2, 0, x + u, y + v, 0], hormigon: w, ancho: [w / 2, w / 2], talud: [0, 0] } }; });
}

/**
 * El corte en la ladera, con la misma cuenta que herramientas/14_caminos.py: perfil alisado, y en las puntas y donde cruza una calle toma la altura que ya hay.
 * `suelo`: el terreno con los caminos de antes. Los senderos no cortan nada.
 */
export function aTramos(c: CaminoPropio, r: Pick<Relieve, 'base'>, suelo: (x: number, z: number) => number, cruza: (x: number, y: number) => boolean = () => false): DatosCaminos['tramos'] {
  if (!TIPOS_CAMINO[c.tipo].auto) return []; const l = curva(c), n = l.length; if (n < 3) return []; const s = [0]; for (let i = 1; i < n; i++) s.push(s[i - 1] + Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1])); const total = s[n - 1]; if (total < 6) return [];
  const base = l.map(([x, y]) => r.base(x, -y)), rumbo = l.map((_, i): Lugar => { const a = l[Math.max(0, i - 2)], b = l[Math.min(n - 1, i + 2)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; });
  const alisar = (v: number[], m: number) => v.map((_, i) => { let q = 0, w = 0; for (let j = 0; j < n; j++) { const d = s[j] - s[i]; if (Math.abs(d) > 3 * m) continue; const g = Math.exp(-(d * d) / (2 * m * m)); q += g * v[j]; w += g; } return q / w; });
  const cuesta = alisar(l.map(([x, y], i) => { const [u, v] = rumbo[i]; return Math.abs(r.base(x - v * 11, -(y + u * 11)) - r.base(x + v * 11, -(y - u * 11))) / 22; }), 10), A = alisar(base, 18), B = alisar(base, 45), z = A.map((v, i) => { const m = suave(0.15, 0.5, cuesta[i]); return v * (1 - m) + B[i] * m; });
  const clavos = l.flatMap(([x, y], i) => (!i || i === n - 1 || cruza(x, y) ? [[i, suelo(x, -y) - z[i]]] : []));
  const alto = z.map((v, i) => { let b = clavos.findIndex((k) => k[0] >= i); if (clavos[b][0] === i) return v + clavos[b][1]; const [i0, c0] = clavos[b - 1], [i1, c1] = clavos[b], R = Math.min(70, s[i1] - s[i0]); return v + c0 * (1 - suave(0, R, s[i] - s[i0])) + c1 * (1 - suave(0, R, s[i1] - s[i])); });
  const libre = (d: number) => { const f = c.libre; if (!f?.length) return 60; const k = Math.floor(d / CADA_LIBRE); return Math.min(f[Math.min(k, f.length - 1)], f[Math.min(k + 1, f.length - 1)]); };
  const partes: DatosCaminos['tramos'] = []; let p: number[] = [], medio = NaN, a = [0, 0, 0];
  const pone = (i: number) => { const q = [Math.round(l[i][0] * 10), Math.round(l[i][1] * 10), Math.round(alto[i] * 100)], m = l[i][2] / 2, R = Math.min(14, Math.max(0, libre(s[i]) - m - 4)); p.push(...q.map((v, k) => v - (p.length || k > 2 ? a[k] : 0)), Math.floor(R * 10), Math.floor(cuesta[i] * 100)); a = q; };
  for (let i = 0; i < n; i++) { const m = Math.max(15, Math.round(l[i][2] * 5)); if (Number.isNaN(medio)) medio = m; pone(i); if (Math.abs(m - medio) >= 3 && i < n - 1) { partes.push([medio, p]); p = []; a = [0, 0, 0]; medio = m; pone(i); } } if (p.length > 5) partes.push([medio, p]); return partes;
}

/** Metros desde un punto al borde de un camino; negativo, encima. */
export function alBorde(l: readonly (readonly number[])[], x: number, y: number): number {
  let d = Infinity; for (let i = 1; i < l.length; i++) { const [ax, ay, aw] = l[i - 1], [bx, by, bw] = l[i], u = bx - ax, v = by - ay, t = Math.min(1, Math.max(0, ((x - ax) * u + (y - ay) * v) / (u * u + v * v || 1))); d = Math.min(d, Math.hypot(ax + u * t - x, ay + v * t - y) - (aw + (bw - aw) * t) / 2); } return d;
}
const hechas = new WeakMap<CaminoPropio, { l: [number, number, number][]; caja: number[] }>();
/** Si un punto cae sobre alguno de los caminos, con `aire` metros a los costados: ahí no crecen árboles. */
export function pisado(cs: readonly CaminoPropio[], x: number, y: number, aire = 0.6): boolean {
  return cs.some((c) => { let h = hechas.get(c); if (!h) { const l = curva(c, 3), X = l.map((q) => q[0]), Y = l.map((q) => q[1]), m = Math.max(...l.map((q) => q[2])) / 2; hechas.set(c, (h = { l, caja: [Math.min(...X) - m, Math.min(...Y) - m, Math.max(...X) + m, Math.max(...Y) + m] })); } const [a, b, d, e] = h.caja; return x > a - aire && x < d + aire && y > b - aire && y < e + aire && alBorde(h.l, x, y) < aire; });
}

/** Lo que va apoyado: escalones de tronco donde sube, o tablones uno al lado del otro. Cada pieza, sus cuatro esquinas de arriba (x, y, z) y su grueso. */
export function piezas(c: CaminoPropio, suelo: (x: number, z: number) => number): { q: [number, number, number][]; grueso: number }[] {
  if (c.tipo !== 'escalones' && c.tipo !== 'tablones') return []; const l = curva(c, 0.5), sale: ReturnType<typeof piezas> = [], tabla = c.tipo === 'tablones', cada = tabla ? 0.17 : 0.3, hondo = tabla ? 0.145 : 0.16; let s = 0, sig = cada, antes = suelo(l[0][0], -l[0][1]), ultimo = 0;
  for (let i = 1; i < l.length; i++) {
    const [ax, ay, aw] = l[i - 1], [bx, by] = l[i], d = Math.hypot(bx - ax, by - ay), u = (bx - ax) / (d || 1), v = (by - ay) / (d || 1);
    for (; sig <= s + d; sig += cada) {
      const x = ax + u * (sig - s), y = ay + v * (sig - s), h = suelo(x, -y); if (!tabla && Math.abs(h - antes) < 0.17 && sig - ultimo < 1.4) continue; antes = h; ultimo = sig;
      const e = (o: number, w: number): [number, number, number] => { const X = x + u * o - v * w, Y = y + v * o + u * w; return [X, suelo(X, -Y) + (tabla ? 0.07 : 0.09), -Y]; }, w = aw / 2; sale.push({ q: [e(-hondo / 2, -w), e(hondo / 2, -w), e(hondo / 2, w), e(-hondo / 2, w)], grueso: tabla ? 0.05 : 0.2 });
    }
    s += d;
  }
  return sale;
}

/** Los cortes de todos los caminos propios, cada uno empalmado con las calles que ya están y con los propios de antes. `r` tiene que venir con los cortes del mapa y sin estos. */
export function cortesDe(cs: readonly CaminoPropio[], r: Pick<Relieve, 'base' | 'natural'>, vias: Mundo['vias']): DatosCaminos['tramos'] {
  const todos: DatosCaminos['tramos'] = [], hechos: { l: number[][]; caja: number[] }[] = []; // hechos: [este, norte, ancho, altura]
  for (const c of cs) {
    if (!TIPOS_CAMINO[c.tipo].auto) continue; const l = curva(c), X = l.map((q) => q[0]), Y = l.map((q) => q[1]), caja = [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)], toca = (q: number[]) => q[0] < caja[2] && q[2] > caja[0] && q[1] < caja[3] && q[3] > caja[1];
    const cerca = vias.flatMap(([tipo, ancho, , p, clase = '']) => { if (tipo > 1 || ancho < 3 || /path|steps|footway|cycleway/.test(clase)) return []; const s: number[][] = []; for (let i = 0; i + 3 < p.length; i += 2) if (toca([Math.min(p[i], p[i + 2]) - ancho, Math.min(p[i + 1], p[i + 3]) - ancho, Math.max(p[i], p[i + 2]) + ancho, Math.max(p[i + 1], p[i + 3]) + ancho])) s.push([p[i], p[i + 1], p[i + 2], p[i + 3], ancho / 2]); return s; });
    const propio = (x: number, y: number): number | null => { let d = 0, z: number | null = null; for (const h of hechos) if (x > h.caja[0] - 8 && y > h.caja[1] - 8 && x < h.caja[2] + 8 && y < h.caja[3] + 8) for (let i = 1; i < h.l.length; i++) { const [ax, ay, w, az] = h.l[i - 1], [bx, by, , bz] = h.l[i], u = bx - ax, v = by - ay, t = Math.min(1, Math.max(0, ((x - ax) * u + (y - ay) * v) / (u * u + v * v || 1))), q = Math.hypot(ax + u * t - x, ay + v * t - y) - w / 2; if (q < d) { d = q; z = az + (bz - az) * t; } } return z; };
    const t = aTramos(c, r, (x, z) => propio(x, -z) ?? r.natural(x, z), (x, y) => propio(x, y) !== null || cerca.some(([ax, ay, bx, by, m]) => { const u = bx - ax, v = by - ay, f = Math.min(1, Math.max(0, ((x - ax) * u + (y - ay) * v) / (u * u + v * v || 1))); return Math.hypot(ax + u * f - x, ay + v * f - y) < m; }));
    const n: number[][] = []; for (const [medio, p] of t) for (let k = 0, x = 0, y = 0, z = 0; k < p.length; k += 5) { x += p[k]; y += p[k + 1]; z += p[k + 2]; n.push([x / 10, y / 10, medio / 5, z / 100]); } if (n.length) { hechos.push({ l: n, caja }); todos.push(...t); }
  }
  return todos;
}
/** El mapa con los caminos propios sumados a sus calles. Sin ninguno, el mismo objeto. */
export const conCaminos = (m: Mundo, cs: readonly CaminoPropio[] = []): Mundo => (cs.length ? { ...m, vias: [...m.vias, ...cs.flatMap(aVias)] } : m);
