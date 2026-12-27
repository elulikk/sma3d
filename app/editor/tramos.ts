import type { DatosArroyos } from '../src/arroyo';
import { armarArroyo, correrTramo, dondeEmpieza, fallaDe, type ArroyoPropio } from '../src/arroyosCambiados';
import { ANCHO_K, campoDe, medioDe, metrosDe, repartir, type CauceCambiado, type Cauces, type NodoCauce } from '../src/campoCauce';
import { correrTodo } from '../src/callesCambiadas';
import type { Ediciones, Lugar } from '../src/ediciones';
import { dentroDe, type Mundo } from '../src/relieve';

/*
 * Los arroyos del mapa de a un tramo, de un puente al siguiente: cuál es el de un lugar, sus nodos, y hasta dónde se puede correr o ensanchar.
 */
export interface TramoCauce { clave: string; nombre: string; eje: CauceCambiado['eje']; s: number[]; largo: number }
const r2 = (v: number) => Math.round(v * 100) / 100, L = Math.hypot, CADA = 25;
const estaciones = (e: readonly number[]) => Array.from({ length: e.length / 7 }, (_, i) => e.slice(i * 7, i * 7 + 7));
const enAnillos = (es: readonly (readonly number[])[], x: number, y: number) => es.some((q, i) => i > 0 && dentroDe([[es[i - 1][0], es[i - 1][1], q[0], q[1], q[2], q[3], es[i - 1][2], es[i - 1][3]]], x, y));

export class Tramos {
  readonly lista: TramoCauce[] = [];
  constructor(private d: DatosArroyos) {
    const pisos = d.puentes.flatMap((p) => Array.from({ length: p.piso.length / 6 }, (_, i) => p.piso.slice(i * 6, i * 6 + 6))), medios = d.cauces.map((c) => estaciones(c.e).map(medioDe));
    const fijo = ([x, y]: Lugar, k: number) => pisos.some((t) => Math.min(t[0], t[2], t[4]) < x + 40 && Math.max(t[0], t[2], t[4]) > x - 40 && Math.min(t[1], t[3], t[5]) < y + 40 && Math.max(t[1], t[3], t[5]) > y - 40 && (dentroDe([t], x, y) || [0, 2, 4].some((i) => alSegmento(t[i], t[i + 1], t[(i + 2) % 6], t[(i + 3) % 6], x, y) < 3)))
      || d.pasarelas.some(([a, b, c, e, w]) => alSegmento(a, b, c, e, x, y) < w / 2 + 3) || medios.some((l, j) => j !== k && l.some(([a, b]) => L(a - x, b - y) < 12));
    d.cauces.forEach((c, k) => {
      const e = estaciones(c.e); let i = 1; for (let j = 1; j < e.length; j++) {
        if (j < e.length - 1 && !fijo(medios[k][j], k)) continue; const eje = e.slice(i, j).map((q) => q.slice(0, 4) as CauceCambiado['eje'][number]); i = j + 1; if (eje.length < 11) continue;
        const s = metrosDe(eje); this.lista.push({ clave: `r${[...medioDe(eje[0]), ...medioDe(eje[eje.length - 1])].map(Math.round).join('_')}`, nombre: c.nombre, eje, s, largo: s[s.length - 1] });
      }
    });
  }
  de(clave: string) { return this.lista.find((t) => t.clave === clave) ?? null; }
  /** El tramo que pasa por un lugar, como está ahora. */
  en([x, y]: Lugar, cauces: Cauces = {}): TramoCauce | null { return this.lista.find((t) => enAnillos(cauces[t.clave] ? campoDe(cauces[t.clave]).es : t.eje, x, y)) ?? null; }
  /** Las estaciones del cauce entero, con sus alturas. */
  cauce(t: TramoCauce) { return estaciones(this.d.cauces.find((c) => c.nombre === t.nombre)!.e); }
  /** Si el mapa todavía tiene un tramo guardado. */
  sigue(c: CauceCambiado) { return this.d.cauces.some((q) => q.nombre === c.nombre && dondeEmpieza(estaciones(q.e), c.eje) >= 0); }
}
function alSegmento(a: number, b: number, c: number, d: number, x: number, y: number) { const u = c - a, v = d - b, t = Math.min(1, Math.max(0, ((x - a) * u + (y - b) * v) / (u * u + v * v || 1))); return L(a + u * t - x, b + v * t - y); }

/** El tramo con sus nodos: los guardados, o uno cada 25 m donde el arroyo está. */
export function conNodos(t: TramoCauce, ya?: CauceCambiado): CauceCambiado {
  if (ya) return ya; const n = Math.max(1, Math.round(t.largo / CADA) - 1); return { nombre: t.nombre, eje: t.eje, nodos: Array.from({ length: n }, (_, i) => ({ s: r2((t.largo * (i + 1)) / (n + 1)), mueve: [0, 0] as Lugar, k: 1, aire: [8, 8] as [number, number] })) };
}
export const quieto = (c: CauceCambiado) => c.nodos.every((n) => L(...n.mueve) < 0.05 && Math.abs(n.k - 1) < 0.01 && L(...(n.lados ?? [0, 0])) < 0.05);
/** El mismo tramo sin lo que se corrió cada orilla por su lado. */
const sinLados = (c: CauceCambiado): CauceCambiado => ({ ...c, nodos: c.nodos.map(({ lados: _, ...n }) => n) });
const conSusLados = (n: NodoCauce, [a, b]: [number, number]): NodoCauce => { const { lados: _, ...q } = n; return Math.abs(a) > 0.005 || Math.abs(b) > 0.005 ? { ...q, lados: [r2(a), r2(b)] } : q; };
/** Las dos orillas a `s` metros: como están y como venían. */
function orillasEn(c: CauceCambiado, s: number): [number[], number[]] {
  const k = campoDe(c); let i = 0; while (i < k.s.length - 2 && k.s[i + 1] < s) i++; const f = Math.min(1, Math.max(0, (s - k.s[i]) / (k.s[i + 1] - k.s[i] || 1))), en = (l: CauceCambiado['eje']) => l[i].map((v, j) => v + (l[i + 1][j] - v) * f); return [en(k.es), en(c.eje)];
}
/** Una orilla a `s` metros: dónde está, para dónde queda afuera y cuánto se corrió desde como venía. */
export function bordeTramo(c: CauceCambiado, s: number, lado: 0 | 1): { en: Lugar; fuera: Lugar; corrido: number } {
  const [q, era] = orillasEn(c, s), o = lado * 2, w = L(q[0] - q[2], q[1] - q[3]) || 1, u = (lado ? -1 : 1) * (q[0] - q[2]) / w, v = (lado ? -1 : 1) * (q[1] - q[3]) / w;
  return { en: [q[o], q[o + 1]], fuera: [u, v], corrido: afuera(era, q)[lado] };
}
/** Cuánto se corrió una orilla: en un nodo, o en el medio del tramo. */
export const corridoTramo = (c: CauceCambiado, i: number | null, lado: 0 | 1) => bordeTramo(c, i === null ? campoDe(c).largo / 2 : c.nodos[i].s, lado).corrido;
/** Corre una sola orilla hasta que quede `v` metros más afuera que como venía: en un nodo, o en todos la misma cantidad. */
export function conBordeTramo(c: CauceCambiado, i: number | null, lado: 0 | 1, v: number): CauceCambiado {
  const mas = v - corridoTramo(c, i, lado);
  return { ...c, nodos: c.nodos.map((n, j) => { if (i !== null && j !== i) return n; const l: [number, number] = [...(n.lados ?? [0, 0])]; l[lado] = Math.min(40, Math.max(-40, l[lado] + Math.max(mas, 1 - lugarEnTramo(c, n.s)[2]))); return conSusLados(n, l); }) };
}
/** Lleva el medio de un nodo a `p`, sin cambiar lo que mide cada orilla. */
export function moverNodo(c: CauceCambiado, i: number, p: Lugar): CauceCambiado {
  const s = c.nodos[i].s, era = lugarEnTramo({ ...c, nodos: [] }, s), hoy = lugarEnTramo(c, s), sin = lugarEnTramo(sinLados(c), s);
  return { ...c, nodos: c.nodos.map((o, j) => (j === i ? { ...o, mueve: [r2(p[0] - era[0] - (hoy[0] - sin[0])), r2(p[1] - era[1] - (hoy[1] - sin[1]))] as Lugar } : o)) };
}
/** Dónde está y qué ancho tiene el cauce a `s` metros. */
export function lugarEnTramo(c: CauceCambiado, s: number): [number, number, number] {
  const k = campoDe(c); let i = 0; while (i < k.s.length - 2 && k.s[i + 1] < s) i++; const f = Math.min(1, Math.max(0, (s - k.s[i]) / (k.s[i + 1] - k.s[i] || 1))), q = k.es[i].map((v, j) => v + (k.es[i + 1][j] - v) * f); return [...medioDe(q), L(q[0] - q[2], q[1] - q[3])];
}
/** Otro nodo en el medio de dos, sin cambiar nada. `p`: adónde va. */
export function sumarNodo(c: CauceCambiado, i: number, p: Lugar): CauceCambiado {
  const l = [...c.nodos].sort((a, b) => a.s - b.s), T = metrosDe(c.eje).at(-1)!, a = l[i - 1]?.s ?? 0, b = l[i]?.s ?? T, s = r2((a + b) / 2), base = sinLados(c), visto = lugarEnTramo(c, s), hoy = lugarEnTramo(base, s), era = lugarEnTramo({ ...c, nodos: [] }, s), q: Lugar = [p[0] - (visto[0] - hoy[0]), p[1] - (visto[1] - hoy[1])];
  const de = (o: 0 | 1) => repartir([0, ...l.map((n) => n.s), T], [0, ...l.map((n) => n.lados?.[o] ?? 0), 0])(s), n: NodoCauce = conSusLados({ s, mueve: [r2(hoy[0] - era[0] + q[0] - hoy[0]), r2(hoy[1] - era[1] + q[1] - hoy[1])], k: r2(hoy[2] / era[2]), aire: [8, 8] }, [de(0), de(1)]);
  return { ...c, nodos: [...l.slice(0, i), n, ...l.slice(i)] };
}

export interface Libre { izq: number[]; der: number[] }
/** Metros libres para afuera de cada orilla, hasta la casa o la calle más cercana. */
export function medirLibre(t: TramoCauce, estorba: (x: number, y: number) => boolean, tope = 60): Libre {
  const lado = (o: 0 | 2) => t.eje.map((q) => { const a = 2 - o, w = L(q[0] - q[2], q[1] - q[3]) || 1, u = (q[o] - q[a]) / w, v = (q[o + 1] - q[a + 1]) / w; for (let m = 0.5; m < tope; m += 1) if (estorba(q[o] + u * m, q[o + 1] + v * m)) return m - 0.5; return tope; }); return { izq: lado(0), der: lado(2) };
}
/** Cuánto se corre para afuera cada orilla de una estación. */
const afuera = (q: readonly number[], n: readonly number[]): [number, number] => { const w = L(q[0] - q[2], q[1] - q[3]) || 1, u = (q[0] - q[2]) / w, v = (q[1] - q[3]) / w; return [(n[0] - q[0]) * u + (n[1] - q[1]) * v, -(n[2] - q[2]) * u - (n[3] - q[3]) * v]; };
/** Hasta dónde acompaña lo del costado, según cuánto se corre cada nodo y lo que hay cerca. Lo que hay cerca nunca frena: si la orilla se corre más, se lo lleva. */
export function conAire(c: CauceCambiado, l: Libre): CauceCambiado {
  const { s, largo, es } = campoDe(c), nodos = [...c.nodos].sort((a, b) => a.s - b.s), sale = es.map((q, i) => afuera(c.eje[i], q));
  return { ...c, nodos: nodos.map((n, i) => { const antes = nodos[i - 1]?.s ?? 0, despues = nodos[i + 1]?.s ?? largo, a = (n.s + antes) / 2, b = (n.s + despues) / 2, tope = 8 + 1.8 * (L(...n.mueve) + 8 * Math.max(0, n.k - 1) + Math.max(0, ...(n.lados ?? []))), m = (v: number[], o: 0 | 1) => r2(Math.min(500, Math.max(0.5, Math.min(tope, ...v.filter((_, j) => s[j] >= a && s[j] <= b)), ...sale.filter((_, j) => s[j] >= antes && s[j] <= despues).map((q) => q[o] / 0.85)))); return { ...n, aire: [m(l.izq, 0), m(l.der, 1)] }; }) };
}
/** Por qué no se puede dejar así, o nada. */
export function fallaTramo(c: CauceCambiado, cauce: readonly number[][], alto: (x: number, y: number) => number): string {
  const { es, aires } = campoDe(c);
  for (let i = 0; i < es.length; i++) if (afuera(c.eje[i], es[i]).some((v, o) => v > 0.9 * aires[i][o])) return 'No se puede correr tanto de una vez: sumale un punto en el medio.';
  for (let i = 1; i < es.length; i++) { const a = medioDe(es[i - 1]), b = medioDe(es[i]); for (const o of [0, 2]) { const u = es[i][o] - es[i - 1][o], v = es[i][o + 1] - es[i - 1][o + 1]; if (u * (b[0] - a[0]) + v * (b[1] - a[1]) < -0.02) return 'Ahí la curva se cierra demasiado.'; } }
  const i0 = dondeEmpieza(cauce, c.eje); return i0 < 0 ? 'Este tramo ya no está en el mapa.' : fallaDe(correrTramo(cauce, i0, c, alto).nivel);
}
/** Lo más cerca de lo pedido que se puede, desde como estaba. `porque`: qué lo frenó. */
export function limitar(antes: CauceCambiado, pide: CauceCambiado, l: Libre, cauce: readonly number[][], alto: (x: number, y: number) => number): { c: CauceCambiado; porque: string } {
  const ver = (c: CauceCambiado) => { const q = conAire(c, l); return { c: q, porque: fallaTramo(q, cauce, alto) }; }, todo = ver(pide); if (!todo.porque) return todo;
  const en = (f: number): CauceCambiado => ({ ...pide, nodos: pide.nodos.map((n) => { const s = antes.nodos.find((q) => q.s === n.s), a = s ?? { mueve: [0, 1].map((o) => lugarEnTramo(sinLados(antes), n.s)[o] - lugarEnTramo({ ...antes, nodos: [] }, n.s)[o]) as Lugar, k: n.k, lados: n.lados }; const [x0, y0] = a.lados ?? [0, 0], [x1, y1] = n.lados ?? [0, 0]; return { ...conSusLados(n, [x0 + (x1 - x0) * f, y0 + (y1 - y0) * f]), mueve: [0, 1].map((o) => r2(a.mueve[o] + (n.mueve[o] - a.mueve[o]) * f)) as Lugar, k: r2(a.k + (n.k - a.k) * f) }; }) });
  let a = 0, b = 1, bien = { c: antes, porque: '' }; for (let i = 0; i < 7; i++) { const f = (a + b) / 2, q = ver(en(f)); if (q.porque) b = f; else { a = f; bien = q; } } return { c: bien.c, porque: todo.porque };
}
export const conK = (c: CauceCambiado, i: number | null, k: number): CauceCambiado => ({ ...c, nodos: c.nodos.map((n, j) => (i === null || i === j ? { ...n, k: r2(Math.min(ANCHO_K[1], Math.max(ANCHO_K[0], k))) } : n)) });
/** Un nodo `k` veces como venía. Si de un lado no hay lugar, crece para el otro. */
export function ensancharNodo(c: CauceCambiado, i: number, k: number, l: Libre, cauce: readonly number[][], alto: (x: number, y: number) => number): { c: CauceCambiado; porque: string } {
  const pide = conK(c, i, k), n = pide.nodos[i], era = { ...c, nodos: [] }, a = lugarEnTramo(era, Math.max(0, n.s - 2)), b = lugarEnTramo(era, n.s + 2), d = L(b[0] - a[0], b[1] - a[1]) || 1, m = ((n.k - c.nodos[i].k) * lugarEnTramo(era, n.s)[2]) / 2, u = [(-(b[1] - a[1]) / d) * m, ((b[0] - a[0]) / d) * m];
  let sale = limitar(c, pide, l, cauce, alto); if (!sale.porque || n.k <= c.nodos[i].k) return sale;
  for (const s of [1, -1]) { const q = limitar(c, { ...pide, nodos: pide.nodos.map((o, j) => (j === i ? { ...o, mueve: [r2(o.mueve[0] + u[0] * s), r2(o.mueve[1] + u[1] * s)] as Lugar } : o)) }, l, cauce, alto); if (!q.porque) return q; if (q.c.nodos[i].k > sale.c.nodos[i].k + 0.01) sale = q; } return sale;
}
/** Todo el tramo `k` veces como venía. Donde no entra, cada nodo llega hasta donde puede. */
export function ensanchar(c: CauceCambiado, k: number, l: Libre, cauce: readonly number[][], alto: (x: number, y: number) => number): { c: CauceCambiado; porque: string } {
  const todo = conAire(conK(c, null, k), l); if (!fallaTramo(todo, cauce, alto)) return { c: todo, porque: '' }; let q = c; for (let i = 0; i < c.nodos.length; i++) q = ensancharNodo(q, i, k, l, cauce, alto).c; return { c: q, porque: q.nodos.every((n, i) => Math.abs(n.k - todo.nodos[i].k) < 0.03) ? '' : 'En los lugares donde no entra quedó más angosto.' };
}

/** Pone, cambia o saca (null) un tramo. Lo que se agregó en la orilla la acompaña. */
export function conTramo(ed: Ediciones, clave: string, c: CauceCambiado | null): Ediciones {
  const { cauces = {}, ...resto } = ed, { [clave]: _, ...otros } = cauces, l: Cauces = c && !quieto(c) ? { ...otros, [clave]: c } : otros; return acompanar(ed, { ...resto, ...(Object.keys(l).length ? { cauces: l } : {}) });
}
/** Lo que se agregó sobre algo que se corrió, corrido igual. */
export function acompanar(ed: Ediciones, n: Ediciones): Ediciones {
  const A = correrTodo(ed), B = correrTodo(n), cosas = ed.cosas.map((c) => { if (!c.a) return c; const q = B.ir(A.vuelta(c.a.en)); return L(q[0] - c.a.en[0], q[1] - c.a.en[1]) < 0.02 ? c : { ...c, a: { ...c.a, en: [r2(q[0]), r2(q[1])] as Lugar } }; }); return cosas.every((c, i) => c === ed.cosas[i]) ? n : { ...n, cosas };
}

export const conArroyo = (ed: Ediciones, a: ArroyoPropio): Ediciones => ({ ...ed, arroyos: ed.arroyos?.some((q) => q.id === a.id) ? ed.arroyos.map((q) => (q.id === a.id ? a : q)) : [...(ed.arroyos ?? []), a] });
export function sinArroyo(ed: Ediciones, id: string): Ediciones { const { arroyos = [], ...n } = ed, l = arroyos.filter((a) => a.id !== id); return l.length ? { ...n, arroyos: l } : n; }
/** Por qué no se puede armar un arroyo así, o nada: solo lo que dejaría el agua mal. `cauces`: los otros. */
export function fallaArroyo(a: ArroyoPropio, cauces: DatosArroyos['cauces'], m: Pick<Mundo, 'vias' | 'lagos'>, alto: (x: number, y: number) => number): string {
  const h = armarArroyo(a, cauces, m, alto); return h ? fallaDe(h.nivel) : 'Es demasiado corto.';
}
/** Qué tiene de raro un arroyo, para avisar. Nunca lo impide. */
export function reparosArroyo(a: ArroyoPropio, cauces: DatosArroyos['cauces'], m: Pick<Mundo, 'vias' | 'lagos'>, alto: (x: number, y: number) => number, estorba: (x: number, y: number) => '' | 'casa' | 'manzana'): string {
  const h = armarArroyo(a, cauces, m, alto); if (!h) return ''; const otros = cauces.map((c) => estaciones(c.e)), hay = new Set<string>();
  for (const [i, q] of h.e.entries()) {
    for (const t of [0, 0.5, 1]) { const que = estorba(q[0] + (q[2] - q[0]) * t, q[1] + (q[3] - q[1]) * t); if (que) hay.add(que); }
    if (i > 8 && i < h.e.length - 9 && otros.some((l) => enAnillos(l, ...medioDe(q)))) hay.add('cruce');
  }
  const l = ([['casa', 'pasa por encima de una casa'], ['manzana', 'adentro de una manzana del centro puede no verse'], ['cruce', 'cruza otro arroyo']] as const).filter(([k]) => hay.has(k)).map(([, t]) => t); return l.length ? `Ojo: ${l.join('; ')}.` : '';
}
/** El medio del arroyo más cercano, para unir una punta. */
export function unirArroyo([x, y]: Lugar, cauces: DatosArroyos['cauces'], aire = 3): Lugar | null {
  let d = Infinity, p: Lugar | null = null; for (const c of cauces) for (let i = 0; i < c.e.length; i += 7) { const q = c.e.slice(i, i + 4), m = medioDe(q), r = L(m[0] - x, m[1] - y); if (r < L(q[0] - q[2], q[1] - q[3]) / 2 + aire && r < d) { d = r; p = m; } } return p && [r2(p[0]), r2(p[1])];
}
