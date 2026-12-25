import type { Lugar } from './ediciones';

/*
 * Lo pintado en la calle: las sendas peatonales que trae el mapa (capa `cebra` de cada cuadrado) y las marcas que pone el editor. Todas son lo mismo:
 * barras derechas de pintura, apoyadas en el asfalto. Mover una del mapa es sacar la suya y pintar otra.
 */
export const TIPOS_MARCA = {
  senda: { nombre: 'Senda peatonal', largo: [1.5, 8], ancho: [2, 30] }, frenado: { nombre: 'Línea de frenado', largo: [1, 20], ancho: null },
  linea: { nombre: 'Línea continua', largo: [1, 60], ancho: null }, cortada: { nombre: 'Línea cortada', largo: [3, 60], ancho: null },
} as const;
export type TipoMarca = keyof typeof TIPOS_MARCA;
/** Una barra: a cuántos metros está hacia el costado, desde dónde y hasta dónde va, y su ancho. */
export type Barra = [costado: number, desde: number, hasta: number, ancho: number];
/** El medio, y para dónde corren las barras (radianes, del este al norte). */
export interface Pintada { en: Lugar; giro: number; barras: Barra[] }
/** Una marca cambiada. `de`: el rectángulo de la que venía en el mapa, que no se pinta; sin él, es nueva. `a`: cómo queda; null, se borró. */
export interface Marca { id: string; tipo: TipoMarca; de?: { en: Lugar; giro: number; largo: number; ancho: number }; a: Pintada | null }
const ALTO = 0.015, PASO = 0.5, HOLGURA = 0.12, r2 = (v: number) => Math.round(v * 100) / 100;

/** Las barras de una marca pareja. `ancho`: metros de calle que cruza una senda. */
export function barrasDe(tipo: TipoMarca, largo: number, ancho = 8): Barra[] {
  const m = largo / 2; if (tipo === 'senda') { const n = Math.max(1, Math.round(ancho)); return Array.from({ length: n }, (_, i): Barra => [i - (n - 1) / 2, r2(-m), r2(m), 0.5]); }
  if (tipo !== 'cortada') return [[0, r2(-m), r2(m), tipo === 'frenado' ? 0.4 : 0.12]]; const l: Barra[] = []; for (let s = -m; s < m - 0.5; s += 5) l.push([0, r2(s), r2(Math.min(m, s + 2.5)), 0.12]); return l;
}
/** Metros a lo largo de las barras y a lo ancho, contando la pintura. */
export function medidas(b: readonly Barra[]) { const s0 = Math.min(...b.map((q) => q[1])), s1 = Math.max(...b.map((q) => q[2])), c0 = Math.min(...b.map((q) => q[0] - q[3] / 2)), c1 = Math.max(...b.map((q) => q[0] + q[3] / 2)); return { s0, s1, c0, c1, largo: s1 - s0, ancho: c1 - c0 }; }
/** Un punto visto desde una marca: a lo largo y hacia el costado. */
const desde = (en: Lugar, giro: number, x: number, y: number): [number, number] => { const c = Math.cos(giro), s = Math.sin(giro), u = x - en[0], v = y - en[1]; return [u * c + v * s, v * c - u * s]; };
/** Si un punto cae en una marca, contando el asfalto entre barra y barra. */
export function sobreMarca(p: Pintada, [x, y]: Lugar, aire = 0.15): boolean { const [s, c] = desde(p.en, p.giro, x, y), m = medidas(p.barras); return s > m.s0 - aire && s < m.s1 + aire && c > m.c0 - aire && c < m.c1 + aire; }

/** Triángulos (este, norte, altura) de una marca, relativos a `origen`. Las barras largas van en pedazos, para seguir la calle. `lugar`: dónde va cada punto. */
export function triangulos(p: Pintada, [ox, oy]: Lugar, suelo: (x: number, z: number) => number, lugar: (q: Lugar) => Lugar = (q) => q): number[] {
  const v: number[] = [], c = Math.cos(p.giro), s = Math.sin(p.giro), en = (u: number, w: number) => { const [x, y] = lugar([p.en[0] + u * c - w * s, p.en[1] + u * s + w * c]); return [x - ox, y - oy, suelo(x, -y) + ALTO]; };
  for (const [w, a, b, ancho] of p.barras) { const n = Math.max(1, Math.ceil((b - a) / PASO)); for (let i = 0; i < n; i++) { const u0 = a + ((b - a) * i) / n, u1 = a + ((b - a) * (i + 1)) / n, [A, B, C, D] = [en(u0, w - ancho / 2), en(u1, w - ancho / 2), en(u1, w + ancho / 2), en(u0, w + ancho / 2)]; v.push(...A, ...B, ...C, ...A, ...C, ...D); } }
  return v;
}
/** Una lista de triángulos sin los de las marcas que se sacaron. Si no saca ninguno, la misma. */
export function despintar(v: number[], [ox, oy]: Lugar, de: readonly NonNullable<Marca['de']>[]): number[] {
  const n: number[] = []; for (let i = 0; i < v.length; i += 9) {
    const x = (v[i] + v[i + 3] + v[i + 6]) / 3 + ox, y = (v[i + 1] + v[i + 4] + v[i + 7]) / 3 + oy;
    if (!de.some((q) => { const [s, c] = desde(q.en, q.giro, x, y); return Math.abs(s) < q.largo / 2 + HOLGURA && Math.abs(c) < q.ancho / 2 + HOLGURA; })) for (let k = 0; k < 9; k++) n.push(v[i + k]);
  } return n.length === v.length ? v : n;
}

/** Las sendas que hay en unos cuadrados como vinieron: junta los triángulos en barras y las barras vecinas en sendas. */
export function sendasDe(l: readonly { origen: readonly number[]; cebra?: number[] }[]): Pintada[] {
  const tri: number[][] = []; for (const { origen: [ox, oy], cebra = [] } of l) for (let i = 0; i < cebra.length; i += 9) tri.push([0, 3, 6].flatMap((k) => [cebra[i + k] + ox, cebra[i + k + 1] + oy]));
  const grupos = <V>(todos: V[], centro: (v: V) => number[], radio: number, juntos: (a: V, b: V) => boolean): V[][] => { // por cercanía, con una grilla
    const casillas = new Map<string, number[]>(), en = todos.map((v) => centro(v).map((q) => Math.floor(q / radio))), padre = todos.map((_, i) => i), raiz = (i: number): number => { while (padre[i] !== i) i = padre[i] = padre[padre[i]]; return i; };
    en.forEach((q, i) => { const k = q.join(); casillas.get(k)?.push(i) ?? casillas.set(k, [i]); });
    en.forEach(([x, y], i) => { for (const u of [-1, 0, 1]) for (const w of [-1, 0, 1]) for (const j of casillas.get(`${x + u},${y + w}`) ?? []) if (j < i && raiz(i) !== raiz(j) && juntos(todos[i], todos[j])) padre[raiz(i)] = raiz(j); });
    const r = new Map<number, V[]>(); todos.forEach((v, i) => { const k = raiz(i); r.get(k)?.push(v) ?? r.set(k, [v]); }); return [...r.values()];
  };
  /** Metros de un punto a un segmento. */
  const lejos = (x: number, y: number, a: number, b: number, c: number, d: number) => { const u = c - a, v = d - b, t = Math.min(1, Math.max(0, ((x - a) * u + (y - b) * v) / (u * u + v * v || 1))); return Math.hypot(a + u * t - x, b + v * t - y); };
  const toca = (a: number[], b: number[]) => [[a, b], [b, a]].some(([p, q]) => [0, 2, 4].some((i) => [0, 2, 4].some((j) => lejos(p[i], p[i + 1], q[j], q[j + 1], q[(j + 2) % 6], q[(j + 3) % 6]) < 0.06)));
  const medio = (t: number[]) => [(t[0] + t[2] + t[4]) / 3, (t[1] + t[3] + t[5]) / 3], barras = grupos(tri, medio, 3.2, toca).map((g) => {
    let mejor = { area: Infinity, giro: 0, en: [0, 0] as Lugar, largo: 0, ancho: 0 }; const xs = g.flat(); // el rectángulo más chico que la contiene
    for (const t of g) for (const i of [0, 2, 4]) {
      const u = t[(i + 2) % 6] - t[i], v = t[(i + 3) % 6] - t[i + 1], h = Math.hypot(u, v); if (h < 0.3) continue; const c = u / h, s = v / h; let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
      for (let k = 0; k < xs.length; k += 2) { const p = xs[k] * c + xs[k + 1] * s, q = xs[k + 1] * c - xs[k] * s; a0 = Math.min(a0, p); a1 = Math.max(a1, p); b0 = Math.min(b0, q); b1 = Math.max(b1, q); }
      const area = (a1 - a0) * (b1 - b0); if (area < mejor.area - 1e-3) { const p = (a0 + a1) / 2, q = (b0 + b1) / 2, gira = a1 - a0 < b1 - b0; mejor = { area, giro: Math.atan2(s, c) + (gira ? Math.PI / 2 : 0), en: [p * c - q * s, p * s + q * c], largo: Math.max(a1 - a0, b1 - b0), ancho: Math.min(a1 - a0, b1 - b0) }; }
    } return mejor;
  }).filter((b) => b.area < Infinity);
  type B = (typeof barras)[number]; const vecinas = (a: B, b: B) => { if (Math.abs(Math.sin(a.giro - b.giro)) > 0.2) return false; const [s, c] = desde(a.en, a.giro, ...b.en); return Math.abs(c) < 1.8 && Math.abs(s) < 1.6; };
  return grupos(barras, (b) => b.en, 2.6, vecinas).map((g) => {
    const giro = g.reduce((m, b) => (b.largo > m.largo ? b : m)).giro, suyas = g.map((b): Barra => { const [s, c] = desde(g[0].en, giro, ...b.en); return [c, s - b.largo / 2, s + b.largo / 2, b.ancho]; }), m = medidas(suyas), s = (m.s0 + m.s1) / 2, c = (m.c0 + m.c1) / 2, C = Math.cos(giro), S = Math.sin(giro);
    return { en: [r2(g[0].en[0] + s * C - c * S), r2(g[0].en[1] + s * S + c * C)] as Lugar, giro: Math.round(giro * 1000) / 1000, barras: suyas.map((b): Barra => [r2(b[0] - c), r2(b[1] - s), r2(b[2] - s), r2(b[3])]).sort((a, b) => a[0] - b[0]) };
  });
}
/** Lo que ocupa una senda del mapa: con esto se la vuelve a encontrar. */
export function huellaDeSenda(p: Pintada): NonNullable<Marca['de']> { const { largo, ancho } = medidas(p.barras); return { en: p.en, giro: p.giro, largo: r2(largo), ancho: r2(ancho) }; }
/** Si una senda del mapa es la de ese rectángulo. */
export const esLaMisma = (p: Pintada, de: NonNullable<Marca['de']>) => Math.hypot(p.en[0] - de.en[0], p.en[1] - de.en[1]) < 1.5 && Math.abs(Math.sin(p.giro - de.giro)) < 0.3;

/** Revisa una marca leída del archivo. */
export function marcaSana(m: any): m is Marca {
  const num = (v: unknown, a: number, b: number) => typeof v === 'number' && v >= a && v <= b, lugar = (v: unknown) => Array.isArray(v) && v.length === 2 && v.every((n) => num(n, -20000, 20000)); if (!Object.hasOwn(TIPOS_MARCA, m.tipo) || m.a === undefined || !m.de && !m.a) return false;
  if (m.de !== undefined && !(m.de && lugar(m.de.en) && num(m.de.giro, -100, 100) && num(m.de.largo, 0.1, 100) && num(m.de.ancho, 0.1, 100))) return false; const { a } = m;
  return a === null || typeof a === 'object' && lugar(a.en) && num(a.giro, -100, 100) && Array.isArray(a.barras) && a.barras.length > 0 && a.barras.length <= 100 && a.barras.every((b: unknown) => Array.isArray(b) && b.length === 4 && num(b[0], -60, 60) && num(b[1], -60, 60) && num(b[2], -60, 60) && b[2] > b[1] && num(b[3], 0.05, 3));
}
