import type { DatosArroyos } from './arroyo';
import { campoDe, medioDe, type CampoCauce, type Cauces } from './campoCauce';
import { Correr, contorno } from './callesCambiadas';
import { alBorde, curva } from './caminoPropio';
import type { Lugar } from './ediciones';
import { dentroDe, type Mundo } from './relieve';

/*
 * Los arroyos con los cambios del editor: los tramos corridos (campoCauce.ts) y los dibujados. De acá sale lo mismo que trae datos/arroyos.json, así que
 * el agua, el lecho, las piedras y el hueco en el terreno se arman como siempre. El agua nunca sube: si el terreno no da, `falla` dice por qué.
 */
/** `puntos`: [este, norte, ancho?], como los caminos. Para dónde corre lo decide el terreno. */
export interface ArroyoPropio { id: string; ancho: number; puntos: number[][] }
export const ANCHOS_ARROYO: [number, number] = [1.5, 16];
/** Una pasarela de madera en otro lugar o con otro ancho. `era`: sus dos puntas en el mapa. `en`: por dónde cruza ahora; va de orilla a orilla del arroyo que haya ahí. */
export interface PasarelaMovida { era: [number, number, number, number]; en: Lugar; ancho: number }
export type Pasarelas = Record<string, PasarelaMovida>;
export const ANCHOS_PASARELA: [number, number] = [1, 5];
export interface Agregado { cauces?: Cauces; arroyos?: ArroyoPropio[]; pasarelas?: Pasarelas }
type Alto = (x: number, y: number) => number;
/** Lo más hondo que puede quedar el agua bajo la orilla. Los del mapa llegan a 2,6 m. */
export const HONDO = 4.5;
const JUSTO = 0.35, CADA = 2, r2 = (v: number) => Math.round(v * 100) / 100, L = Math.hypot;

export interface Nivel { agua: number[]; /** Cuánto tendría que subir el agua, como mucho; de 0 para abajo está bien. */ sube: number; hondo: number }
/** El agua a lo largo de un tramo: cerca de `hondo` metros bajo la orilla, sin subir nunca, y entre lo que trae de arriba y lo que hay abajo. */
export function nivelar(borde: readonly number[], hondo: readonly number[], arriba = Infinity, abajo = -Infinity): Nivel {
  let a = borde.map((b, i) => b - hondo[i]); for (let v = 0; v < 6; v++) a = a.map((x, i) => (!i || i === a.length - 1 ? x : (a[i - 1] + 2 * x + a[i + 1]) / 4));
  let tope = arriba; a = a.map((x, i) => (tope = Math.min(tope, Math.max(abajo, Math.min(x, borde[i] - JUSTO))))); let sube = -Infinity, h = 0; a.forEach((x, i) => { sube = Math.max(sube, x - borde[i] + JUSTO); h = Math.max(h, borde[i] - x); });
  return { agua: a, sube, hondo: h };
}
export const fallaDe = (n: Nivel): string => (n.sube > 0.05 ? 'Por ahí el agua tendría que subir.' : n.hondo > HONDO ? 'Por ahí el terreno sube mucho: el agua quedaría en un pozo.' : '');

const estaciones = (e: readonly number[]) => Array.from({ length: e.length / 7 }, (_, i) => e.slice(i * 7, i * 7 + 7));
/** En qué estación empieza un tramo guardado. -1 si el mapa ya no lo tiene así. */
export function dondeEmpieza(e: readonly number[][], eje: readonly (readonly number[])[]): number { const i = e.findIndex((q) => L(q[0] - eje[0][0], q[1] - eje[0][1]) < 0.3), u = e[i + eje.length - 1], f = eje[eje.length - 1]; return i >= 0 && u && L(u[0] - f[0], u[1] - f[1]) < 0.3 ? i : -1; }
/** Las estaciones de un tramo corrido, cada dos metros, con sus alturas y el agua. */
export function correrTramo(e: readonly number[][], i0: number, c: Cauces[string], alto: Alto): { e: number[][]; nivel: Nivel } {
  const { es } = campoDe(c), n = es.length, s = [0]; for (let i = 1; i < n; i++) { const a = medioDe(es[i - 1]), b = medioDe(es[i]); s.push(s[i - 1] + L(b[0] - a[0], b[1] - a[1])); }
  const m = Math.max(2, Math.round(s[n - 1] / CADA)), sale: number[][] = [], hondo: number[] = []; let k = 0;
  for (let j = 0; j <= m; j++) {
    const q = (s[n - 1] * j) / m; while (k < n - 2 && s[k + 1] < q) k++; const f = Math.min(1, Math.max(0, (q - s[k]) / (s[k + 1] - s[k] || 1))), o = es[k].map((v, i) => r2(v + (es[k + 1][i] - v) * f)), a = e[i0 + k], b = e[i0 + k + 1], de = (i: number) => a[i] + (b[i] - a[i]) * f;
    sale.push([...o, r2(alto(o[0], o[1])), r2(alto(o[2], o[3])), 0]); hondo.push(Math.min(de(4), de(5)) - de(6));
  }
  // Una punta corrida llega con el mismo nivel de agua: la hondura se acomoda de a poco
  for (const [o, p] of (c.puntas ?? []).entries()) if (p) { const fin = o ? m : 0, falta = Math.min(sale[fin][4], sale[fin][5]) - e[i0 + (o ? n - 1 : 0)][6]; hondo.forEach((h, j) => { const f = Math.max(0, 1 - Math.abs(j - fin) / 15); hondo[j] = h + (falta - h) * f; }); }
  if (!c.puntas?.[0]) sale[0] = [...e[i0]]; if (!c.puntas?.[1]) sale[m] = [...e[i0 + n - 1]]; const nivel = nivelar(sale.map((q) => Math.min(q[4], q[5])), hondo, e[i0][6], e[i0 + n - 1][6]); nivel.agua.forEach((v, i) => { sale[i][6] = r2(v); }); return { e: sale, nivel };
}

interface Suelo { vias: Mundo['vias']; lagos: Mundo['lagos'] }
export interface Hecho { e: number[][]; huecos: number[][][]; puentes: DatosArroyos['puentes']; nivel: Nivel; /** Si alguna punta se une a otro arroyo o llega a un lago. */ une: boolean; cruza: boolean }
/** El cauce de un arroyo dibujado: sus estaciones aguas abajo, los huecos en el terreno y un tablero donde lo cruza una calle. */
export function armarArroyo(a: ArroyoPropio, cauces: DatosArroyos['cauces'], { vias, lagos }: Suelo, alto: Alto): Hecho | null {
  const c = curva(a, 1), s = [0]; for (let i = 1; i < c.length; i++) s.push(s[i - 1] + L(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1])); const T = s[s.length - 1]; if (!(T >= 4)) return null;
  const m = Math.round(T / CADA); let k = 0, p = Array.from({ length: m + 1 }, (_, j) => { const q = (T * j) / m; while (k < c.length - 2 && s[k + 1] < q) k++; const f = Math.min(1, (q - s[k]) / (s[k + 1] - s[k] || 1)); return c[k].map((v, i) => v + (c[k + 1][i] - v) * f); });
  const todas = cauces.map((q) => estaciones(q.e)), junto = ([x, y]: number[]) => { let d = Infinity, agua = NaN; for (const l of todas) for (const e of l) { const o = medioDe(e), r = L(o[0] - x, o[1] - y) - L(e[0] - e[2], e[1] - e[3]) / 2; if (r < d) { d = r; agua = e[6]; } } return d < 0.5 ? agua : null; };
  const lago = ([x, y]: number[]) => lagos.find((g) => g.area.some((r) => dentroDe(r, x, y)))?.cota ?? null, nivelEn = (q: number[]) => junto(q) ?? lago(q); let u = nivelEn(p[0]), v = nivelEn(p[p.length - 1]);
  if ((v ?? alto(p[p.length - 1][0], p[p.length - 1][1]) - (u === null ? 0 : 1)) > (u ?? alto(p[0][0], p[0][1]) - (v === null ? 0 : 1))) { p = [...p].reverse(); [u, v] = [v, u]; } // corre para donde baja
  if (v !== null && junto(p[p.length - 1]) === null) { let i = p.length - 1; while (i > 2 && lago(p[i]) !== null) i--; p = p.slice(0, i + 2); } // en el lago termina apenas entra
  // En otro arroyo termina apenas llega a su agua, y las puntas sueltas no quedan debajo de una calle
  const dentro = ([x, y]: number[]) => todas.some((l) => l.some((e) => { const o = medioDe(e); return L(o[0] - x, o[1] - y) < 0.3 * L(e[0] - e[2], e[1] - e[3]); })); if (v !== null) while (p.length > 3 && dentro(p[p.length - 2])) p.pop(); if (u !== null) while (p.length > 3 && dentro(p[1])) p.shift();
  const calles = vias.filter(([t, w, , l]) => { if (t > 1 || w < 2.5) return false; const X = p.map((q) => q[0]), Y = p.map((q) => q[1]), [x0, x1, y0, y1] = [Math.min(...X) - 9, Math.max(...X) + 9, Math.min(...Y) - 9, Math.max(...Y) + 9]; let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity; for (let i = 0; i < l.length; i += 2) { a = Math.min(a, l[i]); b = Math.max(b, l[i]); c = Math.min(c, l[i + 1]); d = Math.max(d, l[i + 1]); } return a < x1 + w && b > x0 - w && c < y1 + w && d > y0 - w; }).map(([, w, , l]) => Array.from({ length: l.length / 2 }, (_, i) => [l[i * 2], l[i * 2 + 1], w]));
  const bajoCalle = (q: number[]) => calles.some((l) => alBorde(l, q[0], q[1]) < 1 + q[2] / 2); if (u === null) while (p.length && bajoCalle(p[0])) p.shift(); if (v === null) while (p.length && bajoCalle(p[p.length - 1])) p.pop(); if (p.length < 3) return null;
  const N = p.length, e = p.map(([x, y, w], i) => {
    const q = p[Math.max(0, i - 2)], r = p[Math.min(N - 1, i + 2)], d = L(r[0] - q[0], r[1] - q[1]) || 1, punta = Math.min(1, u === null ? 0.35 + i / 5 : 1, v === null ? 0.35 + (N - 1 - i) / 5 : 1), vaiven = 1 + 0.07 * Math.sin(i * 0.61 + x) + 0.05 * Math.sin(i * 0.23 + y), h = (w / 2) * punta * vaiven, nx = (-(r[1] - q[1]) / d) * h, ny = ((r[0] - q[0]) / d) * h;
    return [r2(x + nx), r2(y + ny), r2(x - nx), r2(y - ny), r2(alto(x + nx, y + ny)), r2(alto(x - nx, y - ny)), 0];
  });
  const borde = e.map((q) => Math.min(q[4], q[5])), hondo = borde.map((b, i) => { const n = Math.min(1.05, 0.45 + a.ancho * 0.12), f = v === null ? 0 : Math.max(0, 1 - (N - 1 - i) / 15), g = u === null ? 0 : Math.max(0, 1 - i / 15); return n * (1 - Math.max(f, g)) + (f > g ? f * (b - v!) : g * (b - (u ?? 0))); });
  const nivel = nivelar(borde, hondo, u ?? Infinity, v ?? -Infinity); nivel.agua.forEach((x, i) => { e[i][6] = r2(x); }); if (v !== null) e[N - 1][6] = r2(Math.min(e[N - 1][6], Math.max(v, e[N - 1][6])));
  // Donde lo cruza una calle queda el suelo, y abajo un tablero
  const tapa = e.map((q) => [0, 0.25, 0.5, 0.75, 1].some((f) => calles.some((l) => alBorde(l, q[0] + (q[2] - q[0]) * f, q[1] + (q[3] - q[1]) * f) < 0.8))); let cruza = false; const huecos: number[][][] = [], puentes: Hecho['puentes'] = [];
  for (let i = 0; i < N;) {
    let j = i; while (j + 1 < N && tapa[j + 1] === tapa[i]) j++;
    if (!tapa[i]) { const a = Math.max(0, i - (i ? 1 : 0)), b = Math.min(N - 1, j + (j < N - 1 ? 1 : 0)), l = e.slice(a, b + 1); if (l.length > 1) huecos.push([[...l.flatMap((q) => [q[0], q[1]]), ...[...l].reverse().flatMap((q) => [q[2], q[3]])]]); }
    else { cruza = true; const l = e.slice(i, j + 1); if (l.length > 1) puentes.push({ piso: l.slice(1).flatMap((q, n) => { const o = l[n]; return [o[0], o[1], o[2], o[3], q[2], q[3], o[0], o[1], q[2], q[3], q[0], q[1]]; }), lados: [l[0], l[l.length - 1]].filter((_, n) => (n ? j < N - 1 : i > 0)).map((q) => q.slice(0, 4)), vereda: false }); }
    i = j + 1;
  }
  return { e, huecos, puentes, nivel, une: u !== null || v !== null, cruza };
}

/** Los arroyos del mapa con los cambios. Sin ninguno, los mismos datos. */
export function conArroyos(d: DatosArroyos, { cauces, arroyos, pasarelas }: Agregado, m: Suelo, alto: Alto): DatosArroyos {
  if (!cauces && !arroyos?.length && !pasarelas) return d; let l = d.cauces, { huecos, puentes } = d; const van: CampoCauce[] = [];
  for (const c of Object.values(cauces ?? {})) {
    let hay = false; l = l.map((q) => { if (q.nombre !== c.nombre) return q; const e = estaciones(q.e), i = dondeEmpieza(e, c.eje); if (i < 0) return q; hay = true; return { ...q, e: [...e.slice(0, i), ...correrTramo(e, i, c, alto).e, ...e.slice(i + c.eje.length)].flat() }; });
    if (hay) van.push(campoDe(c));
  }
  if (van.length) { const k = new Correr({}, van); huecos = huecos.map((h) => h.map((a) => { const n: number[] = []; let movio = false; for (let i = 0; i < a.length; i += 2) { const p: Lugar = [a[i], a[i + 1]], q = k.ir(p); movio ||= q !== p; n.push(...q); } return movio ? n : a; })); }
  for (const a of arroyos ?? []) { const h = armarArroyo(a, l, m, alto); if (!h) continue; l = [...l, { nombre: `propio ${a.id}`, e: h.e.flat() }]; huecos = [...huecos, ...h.huecos]; puentes = [...puentes, ...h.puentes]; }
  return { ...d, cauces: l, huecos, puentes, ...(pasarelas ? { pasarelas: d.pasarelas.map((p) => { const q = pasarelas[clavePasarela(p)]; return q && q.era.every((v, i) => Math.abs(v - p[i]) < 0.3) ? cruzar(q, l, alto) ?? p : p; }) } : {}) };
}
const medioPasarela = (p: readonly number[]): Lugar => [(p[0] + p[2]) / 2, (p[1] + p[3]) / 2];
/** Con qué nombre se guarda una pasarela del mapa. */
export const clavePasarela = (p: readonly number[]) => `p${medioPasarela(p).map(Math.round).join('_')}`;
/** La pasarela puesta: derecha de orilla a orilla del arroyo más cercano, y pisando un metro y medio de cada lado. Null si por ahí no hay arroyo. */
export function cruzar({ era, en: [x, y], ancho }: PasarelaMovida, cauces: DatosArroyos['cauces'], alto: Alto): number[] | null {
  const lista = (a: number[]) => [...a.map(r2), ancho, r2(alto(a[0], a[1])), r2(alto(a[2], a[3]))]; if (L(medioPasarela(era)[0] - x, medioPasarela(era)[1] - y) < 0.3) return lista(era);
  let d = 25, q: number[] | null = null; for (const { e } of cauces) for (let i = 0; i + 13 < e.length; i += 7) {
    const a = medioDe(e.slice(i, i + 4)), b = medioDe(e.slice(i + 7, i + 11)), u = b[0] - a[0], v = b[1] - a[1], f = Math.min(1, Math.max(0, ((x - a[0]) * u + (y - a[1]) * v) / (u * u + v * v || 1))), m = L(a[0] + u * f - x, a[1] + v * f - y); if (m < d) { d = m; q = [0, 1, 2, 3].map((o) => e[i + o] + (e[i + 7 + o] - e[i + o]) * f); }
  }
  if (!q) return null; const w = L(q[0] - q[2], q[1] - q[3]) || 1, u = ((q[0] - q[2]) / w) * 1.5, v = ((q[1] - q[3]) / w) * 1.5; return lista([q[0] + u, q[1] + v, q[2] - u, q[3] - v]);
}
/** El agua que se pinta de lejos, con los mismos cambios. */
export function conRios(m: Mundo, { cauces, arroyos }: Agregado): Mundo {
  if (!cauces && !arroyos?.length) return m; const k = new Correr({}, Object.values(cauces ?? {}).map(campoDe));
  const vias = m.vias.map((v): Mundo['vias'][number] => { if (v[0] !== 2) return v; const p = contorno(v[3], k, false); return p === v[3] ? v : [...v.slice(0, 3), p, ...v.slice(4)] as Mundo['vias'][number]; });
  return { ...m, rios: m.rios.map((r) => r.map((a) => contorno(a, k, true))), vias: [...vias, ...(arroyos ?? []).map((a) => [2, a.ancho, '', curva(a, 3).flatMap(([x, y]) => [r2(x), r2(y)]), 'stream'] as unknown as Mundo['vias'][number])] };
}
