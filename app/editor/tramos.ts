import type { DatosArroyos } from '../src/arroyo';
import { armarArroyo, correrTramo, dondeEmpieza, fallaDe, type ArroyoPropio } from '../src/arroyosCambiados';
import { ANCHO_K, campoDe, medioDe, metrosDe, type CauceCambiado, type Cauces, type NodoCauce, type Punta } from '../src/campoCauce';
import { correrTodo } from '../src/callesCambiadas';
import type { Ediciones, Lugar } from '../src/ediciones';
import { dentroDe, type Mundo } from '../src/relieve';

/*
 * Los arroyos del mapa de a un tramo, de un puente al siguiente: cuál es el de un lugar, sus nodos, y hasta dónde se puede correr o ensanchar.
 */
export interface TramoCauce { clave: string; nombre: string; eje: CauceCambiado['eje']; s: number[]; largo: number; /** Hasta la punta misma del arroyo, si llega. `desde`: dónde empieza `eje` ahí adentro. */ entero: CauceCambiado['eje']; desde: number; /** Las que se pueden correr: donde llega al lago, o donde se une a otros. */ puntas: [Boca | null, Boca | null] }
export interface Boca { clase: 'lago' | 'union'; /** Los otros que llegan ahí, y con cuál de sus puntas. */ con: { clave: string; lado: 0 | 1 }[] }
const r2 = (v: number) => Math.round(v * 100) / 100, L = Math.hypot, CADA = 25;
const estaciones = (e: readonly number[]) => Array.from({ length: e.length / 7 }, (_, i) => e.slice(i * 7, i * 7 + 7));
const enAnillos = (es: readonly (readonly number[])[], x: number, y: number) => es.some((q, i) => i > 0 && dentroDe([[es[i - 1][0], es[i - 1][1], q[0], q[1], q[2], q[3], es[i - 1][2], es[i - 1][3]]], x, y));

export class Tramos {
  readonly lista: TramoCauce[] = [];
  constructor(private d: DatosArroyos, lagos: Mundo['lagos'] = []) {
    const pisos = d.puentes.flatMap((p) => Array.from({ length: p.piso.length / 6 }, (_, i) => p.piso.slice(i * 6, i * 6 + 6))), medios = d.cauces.map((c) => estaciones(c.e).map(medioDe));
    const puente = ([x, y]: Lugar) => pisos.some((t) => Math.min(t[0], t[2], t[4]) < x + 40 && Math.max(t[0], t[2], t[4]) > x - 40 && Math.min(t[1], t[3], t[5]) < y + 40 && Math.max(t[1], t[3], t[5]) > y - 40 && (dentroDe([t], x, y) || [0, 2, 4].some((i) => alSegmento(t[i], t[i + 1], t[(i + 2) % 6], t[(i + 3) % 6], x, y) < 3)))
      || d.pasarelas.some(([a, b, c, e, w]) => alSegmento(a, b, c, e, x, y) < w / 2 + 3), fijo = ([x, y]: Lugar, k: number) => puente([x, y]) || medios.some((l, j) => j !== k && l.some(([a, b]) => L(a - x, b - y) < 12));
    d.cauces.forEach((c, k) => {
      const e = estaciones(c.e); let i = 1; for (let j = 1; j < e.length; j++) {
        if (j < e.length - 1 && !fijo(medios[k][j], k)) continue; const eje = e.slice(i, j).map((q) => q.slice(0, 4) as CauceCambiado['eje'][number]); i = j + 1; if (eje.length < 11) continue;
        const s = metrosDe(eje); this.lista.push({ clave: `r${[...medioDe(eje[0]), ...medioDe(eje[eje.length - 1])].map(Math.round).join('_')}`, nombre: c.nombre, eje, s, largo: s[s.length - 1], entero: eje, desde: 0, puntas: [null, null] });
      }
    });
    const bocas: { t: TramoCauce; lado: 0 | 1; p: Lugar }[] = []; d.cauces.forEach((c, k) => {
      const e = estaciones(c.e), suyos = this.lista.filter((t) => t.nombre === c.nombre); if (!suyos.length) return;
      for (const lado of [0, 1] as const) {
        const t = suyos[lado ? suyos.length - 1 : 0], i = dondeEmpieza(e, t.eje), extra = lado ? e.slice(i + t.eje.length) : e.slice(0, i), p = medioDe(e[lado ? e.length - 1 : 0]); if (extra.length > 15 || extra.some((q) => puente(medioDe(q)))) continue;
        const lago = lado && lagos.some((g) => g.area.some((r) => dentroDe(r, ...p))), une = medios.some((l, j) => j !== k && [l[0], l[l.length - 1]].some(([a, b]) => L(a - p[0], b - p[1]) < 12)); if (!lago && !une) continue;
        const mas = extra.map((q) => q.slice(0, 4) as CauceCambiado['eje'][number]); t.entero = lado ? [...t.entero, ...mas] : [...mas, ...t.entero]; if (!lado) t.desde = mas.length; t.puntas[lado] = { clase: une ? 'union' : 'lago', con: [] }; if (une) bocas.push({ t, lado, p });
      }
    });
    for (const a of bocas) a.t.puntas[a.lado]!.con = bocas.filter((b) => b !== a && L(a.p[0] - b.p[0], a.p[1] - b.p[1]) < 12).map((b) => ({ clave: b.t.clave, lado: b.lado }));
  }
  de(clave: string) { return this.lista.find((t) => t.clave === clave) ?? null; }
  /** El tramo que pasa por un lugar, como está ahora. */
  en([x, y]: Lugar, cauces: Cauces = {}): TramoCauce | null { return this.lista.find((t) => enAnillos(cauces[t.clave] ? campoDe(cauces[t.clave]).es : t.entero, x, y)) ?? null; }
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
/** Como venía: sin nada corrido. */
export const virgen = (c: CauceCambiado): CauceCambiado => ({ nombre: c.nombre, eje: c.eje, nodos: [] });
/** El mismo cambio, contado desde la punta del arroyo. */
export function aEntero(t: TramoCauce, c: CauceCambiado): CauceCambiado { if (c.eje.length === t.entero.length) return c; const s = metrosDe(t.entero)[t.desde]; return { ...c, eje: t.entero, nodos: c.nodos.map((n) => ({ ...n, s: r2(n.s + s) })) }; }
export function conPunta(c: CauceCambiado, lado: 0 | 1, p: Punta | null): CauceCambiado { const { puntas = [null, null], ...n } = c, l: [Punta | null, Punta | null] = lado ? [puntas[0], p] : [p, puntas[1]]; return l[0] || l[1] ? { ...n, puntas: l } : n; }
export const quieto = (c: CauceCambiado) => !c.puntas?.some((p) => p && L(...p.mueve) >= 0.05) && c.nodos.every((n) => L(...n.mueve) < 0.05 && Math.abs(n.k - 1) < 0.01);
/** Dónde está y qué ancho tiene el cauce a `s` metros. */
export function lugarEnTramo(c: CauceCambiado, s: number): [number, number, number] {
  const k = campoDe(c); let i = 0; while (i < k.s.length - 2 && k.s[i + 1] < s) i++; const f = Math.min(1, Math.max(0, (s - k.s[i]) / (k.s[i + 1] - k.s[i] || 1))), q = k.es[i].map((v, j) => v + (k.es[i + 1][j] - v) * f); return [...medioDe(q), L(q[0] - q[2], q[1] - q[3])];
}
/** Otro nodo en el medio de dos, sin cambiar nada. `p`: adónde va. */
export function sumarNodo(c: CauceCambiado, i: number, p: Lugar): CauceCambiado {
  const l = [...c.nodos].sort((a, b) => a.s - b.s), T = metrosDe(c.eje).at(-1)!, a = l[i - 1]?.s ?? 0, b = l[i]?.s ?? T, s = r2((a + b) / 2), hoy = lugarEnTramo(c, s), era = lugarEnTramo(virgen(c), s), n: NodoCauce = { s, mueve: [r2(hoy[0] - era[0] + p[0] - hoy[0]), r2(hoy[1] - era[1] + p[1] - hoy[1])], k: r2(hoy[2] / era[2]), aire: [8, 8] };
  return { ...c, nodos: [...l.slice(0, i), n, ...l.slice(i)] };
}

export interface Libre { izq: number[]; der: number[] }
/** Metros libres para afuera de cada orilla, hasta la casa o la calle más cercana. */
export function medirLibre(t: Pick<TramoCauce, 'eje'>, estorba: (x: number, y: number) => boolean, tope = 60): Libre {
  const lado = (o: 0 | 2) => t.eje.map((q) => { const a = 2 - o, w = L(q[0] - q[2], q[1] - q[3]) || 1, u = (q[o] - q[a]) / w, v = (q[o + 1] - q[a + 1]) / w; for (let m = 0.5; m < tope; m += 1) if (estorba(q[o] + u * m, q[o + 1] + v * m)) return m - 0.5; return tope; }); return { izq: lado(0), der: lado(2) };
}
/** Cuánto se corre para afuera cada orilla de una estación. */
const afuera = (q: readonly number[], n: readonly number[]): [number, number] => { const w = L(q[0] - q[2], q[1] - q[3]) || 1, u = (q[0] - q[2]) / w, v = (q[1] - q[3]) / w; return [(n[0] - q[0]) * u + (n[1] - q[1]) * v, -(n[2] - q[2]) * u - (n[3] - q[3]) * v]; };
/** Hasta dónde acompaña lo del costado, según cuánto se corre cada nodo y lo que hay cerca. */
export function conAire(c: CauceCambiado, l: Libre): CauceCambiado {
  const { s, largo } = campoDe(c), nodos = [...c.nodos].sort((a, b) => a.s - b.s);
  const en = (n: Punta, k: number, a: number, b: number): [number, number] => { const tope = 8 + 1.8 * (L(...n.mueve) + 8 * Math.max(0, k - 1)), m = (v: number[]) => r2(Math.max(0.5, Math.min(tope, ...v.filter((_, j) => s[j] >= a && s[j] <= b)))); return [m(l.izq), m(l.der)]; };
  const puntas = c.puntas?.map((p, i) => p && { ...p, aire: en(p, 1, i ? ((nodos.at(-1)?.s ?? 0) + largo) / 2 : 0, i ? largo : (nodos[0]?.s ?? largo) / 2) }) as CauceCambiado['puntas'];
  return { ...c, ...(puntas ? { puntas } : {}), nodos: nodos.map((n, i) => { const a = (n.s + (nodos[i - 1]?.s ?? 0)) / 2, b = (n.s + (nodos[i + 1]?.s ?? largo)) / 2; return { ...n, aire: en(n, n.k, a, b) }; }) };
}
/** Por qué no se puede dejar así, o nada. */
export function fallaTramo(c: CauceCambiado, l: Libre, cauce: readonly number[][], alto: (x: number, y: number) => number): string {
  const { es, aires } = campoDe(c);
  for (let i = 0; i < es.length; i++) { const a = afuera(c.eje[i], es[i]); if (a.some((v, o) => v > 0.15 && v > 0.85 * [l.izq, l.der][o][i] - 0.2)) return 'Más allá hay una casa o una calle.'; if (a.some((v, o) => v > 0.9 * aires[i][o])) return 'Más allá hay una casa o una calle.'; }
  for (let i = 1; i < es.length; i++) { const a = medioDe(es[i - 1]), b = medioDe(es[i]); for (const o of [0, 2]) { const u = es[i][o] - es[i - 1][o], v = es[i][o + 1] - es[i - 1][o + 1]; if (u * (b[0] - a[0]) + v * (b[1] - a[1]) < -0.02) return 'Ahí la curva se cierra demasiado.'; } }
  const i0 = dondeEmpieza(cauce, c.eje); return i0 < 0 ? 'Este tramo ya no está en el mapa.' : fallaDe(correrTramo(cauce, i0, c, alto).nivel);
}
/** Lo más cerca de lo pedido que se puede, desde como estaba. `porque`: qué lo frenó. */
export function limitar(antes: CauceCambiado, pide: CauceCambiado, l: Libre, cauce: readonly number[][], alto: (x: number, y: number) => number): { c: CauceCambiado; porque: string } {
  const ver = (c: CauceCambiado) => { const q = conAire(c, l); return { c: q, porque: fallaTramo(q, l, cauce, alto) }; }, todo = ver(pide); if (!todo.porque) return todo;
  const en = (f: number): CauceCambiado => ({ ...pide, nodos: pide.nodos.map((n) => { const s = antes.nodos.find((q) => q.s === n.s), a = s ?? { mueve: [0, 1].map((o) => lugarEnTramo(antes, n.s)[o] - lugarEnTramo(virgen(antes), n.s)[o]) as Lugar, k: n.k }; return { ...n, mueve: [0, 1].map((o) => r2(a.mueve[o] + (n.mueve[o] - a.mueve[o]) * f)) as Lugar, k: r2(a.k + (n.k - a.k) * f) }; }) });
  let a = 0, b = 1, bien = { c: antes, porque: '' }; for (let i = 0; i < 7; i++) { const f = (a + b) / 2, q = ver(en(f)); if (q.porque) b = f; else { a = f; bien = q; } } return { c: bien.c, porque: todo.porque };
}
export const conK = (c: CauceCambiado, i: number | null, k: number): CauceCambiado => ({ ...c, nodos: c.nodos.map((n, j) => (i === null || i === j ? { ...n, k: r2(Math.min(ANCHO_K[1], Math.max(ANCHO_K[0], k))) } : n)) });
/** Un nodo `k` veces como venía. Si de un lado no hay lugar, crece para el otro. */
export function ensancharNodo(c: CauceCambiado, i: number, k: number, l: Libre, cauce: readonly number[][], alto: (x: number, y: number) => number): { c: CauceCambiado; porque: string } {
  const pide = conK(c, i, k), n = pide.nodos[i], era = virgen(c), a = lugarEnTramo(era, Math.max(0, n.s - 2)), b = lugarEnTramo(era, n.s + 2), d = L(b[0] - a[0], b[1] - a[1]) || 1, m = ((n.k - c.nodos[i].k) * lugarEnTramo(era, n.s)[2]) / 2, u = [(-(b[1] - a[1]) / d) * m, ((b[0] - a[0]) / d) * m];
  let sale = limitar(c, pide, l, cauce, alto); if (!sale.porque || n.k <= c.nodos[i].k) return sale;
  for (const s of [1, -1]) { const q = limitar(c, { ...pide, nodos: pide.nodos.map((o, j) => (j === i ? { ...o, mueve: [r2(o.mueve[0] + u[0] * s), r2(o.mueve[1] + u[1] * s)] as Lugar } : o)) }, l, cauce, alto); if (!q.porque) return q; if (q.c.nodos[i].k > sale.c.nodos[i].k + 0.01) sale = q; } return sale;
}
/** Todo el tramo `k` veces como venía. Donde no entra, cada nodo llega hasta donde puede. */
export function ensanchar(c: CauceCambiado, k: number, l: Libre, cauce: readonly number[][], alto: (x: number, y: number) => number): { c: CauceCambiado; porque: string } {
  const todo = conAire(conK(c, null, k), l); if (!fallaTramo(todo, l, cauce, alto)) return { c: todo, porque: '' }; let q = c; for (let i = 0; i < c.nodos.length; i++) q = ensancharNodo(q, i, k, l, cauce, alto).c; return { c: q, porque: q.nodos.every((n, i) => Math.abs(n.k - todo.nodos[i].k) < 0.03) ? '' : 'En los lugares donde no entra quedó más angosto.' };
}

export interface Parte { t: TramoCauce; lado: 0 | 1; c: CauceCambiado; l: Libre; cauce: readonly number[][] }
/** Corre una punta: la desembocadura en el lago, o la unión de varios arroyos, todos a la vez. `mueve`: desde como venía. Si no se puede, lo más cerca. */
export function moverPunta(partes: Parte[], mueve: Lugar, alto: (x: number, y: number) => number, lagos: Mundo['lagos'] = []): { cs: CauceCambiado[]; mueve: Lugar; porque: string } {
  const p0 = partes[0], fin = medioDe(p0.t.entero[p0.lado ? p0.t.entero.length - 1 : 0]), alLago = p0.t.puntas[p0.lado]?.clase === 'lago', suelo0 = alto(...fin), hoy: Lugar = p0.c.puntas?.[p0.lado]?.mueve ?? [0, 0];
  if (alLago) { // sigue la orilla: para adelante o para atrás hasta el mismo alto de playa
    const n = p0.t.entero.length, a = medioDe(p0.t.entero[n - 8]), d = L(fin[0] - a[0], fin[1] - a[1]) || 1, u = [(fin[0] - a[0]) / d, (fin[1] - a[1]) / d]; let mejor = Infinity, k = 0;
    for (let q = -25; q <= 25; q += 0.5) { const v = Math.abs(alto(fin[0] + mueve[0] + u[0] * q, fin[1] + mueve[1] + u[1] * q) - suelo0) + Math.abs(q) * 0.01; if (v < mejor) { mejor = v; k = q; } } mueve = [mueve[0] + u[0] * k, mueve[1] + u[1] * k];
  }
  const ver = (m: Lugar) => {
    const cs = partes.map((p) => conAire(conPunta(aEntero(p.t, p.c), p.lado, L(...m) < 0.05 ? null : { mueve: [r2(m[0]), r2(m[1])], aire: [8, 8] }), p.l)); let porque = ''; const x = fin[0] + m[0], y = fin[1] + m[1];
    if (alLago && L(...m) >= 0.05 && (alto(x, y) > suelo0 + 0.6 || !lagos.some((g) => g.area.some((r) => dentroDe(r, x, y))))) porque = 'Tiene que terminar en la orilla del lago.'; cs.forEach((c, i) => { porque ||= fallaTramo(c, partes[i].l, partes[i].cauce, alto); }); return { cs, mueve: m, porque };
  };
  const todo = ver(mueve); if (!todo.porque) return todo; let a = 0, b = 1, bien = { cs: partes.map((p) => p.c), mueve: hoy }; for (let i = 0; i < 7; i++) { const f = (a + b) / 2, q = ver([hoy[0] + (mueve[0] - hoy[0]) * f, hoy[1] + (mueve[1] - hoy[1]) * f]); if (q.porque) b = f; else { a = f; bien = q; } } return { ...bien, porque: todo.porque };
}

/** Pone, cambia o saca (null) un tramo. Lo que se agregó en la orilla la acompaña. */
export const conTramo = (ed: Ediciones, clave: string, c: CauceCambiado | null): Ediciones => conTramos(ed, [[clave, c]]);
/** Un tramo como venía. Si se había corrido una unión, los otros que llegan ahí también vuelven. */
export function sinTramo(tr: Tramos, ed: Ediciones, clave: string): Ediciones {
  const suyo = ed.cauces?.[clave], t = tr.de(clave), l: [string, CauceCambiado | null][] = [[clave, null]]; if (suyo?.puntas && t) t.puntas.forEach((b, i) => { if (suyo.puntas![i]) for (const o of b?.con ?? []) { const q = ed.cauces?.[o.clave]; if (q) l.push([o.clave, conPunta(q, o.lado, null)]); } }); return conTramos(ed, l);
}
export function conTramos(ed: Ediciones, cs: [string, CauceCambiado | null][]): Ediciones {
  const { cauces = {}, ...resto } = ed, l: Cauces = { ...cauces }; for (const [clave, c] of cs) if (c && !quieto(c)) l[clave] = c; else delete l[clave]; return acompanar(ed, { ...resto, ...(Object.keys(l).length ? { cauces: l } : {}) });
}
/** Lo que se agregó sobre algo que se corrió, corrido igual. */
export function acompanar(ed: Ediciones, n: Ediciones): Ediciones {
  if (ed.pasarelas) { const A = correrTodo(ed), B = correrTodo(n); n = { ...n, pasarelas: Object.fromEntries(Object.entries(ed.pasarelas).map(([k, p]) => { const q = B.ir(A.vuelta(p.en)); return [k, L(q[0] - p.en[0], q[1] - p.en[1]) < 0.02 ? p : { ...p, en: [r2(q[0]), r2(q[1])] as Lugar }]; })) }; }
  const A = correrTodo(ed), B = correrTodo(n), cosas = ed.cosas.map((c) => { if (!c.a) return c; const q = B.ir(A.vuelta(c.a.en)); return L(q[0] - c.a.en[0], q[1] - c.a.en[1]) < 0.02 ? c : { ...c, a: { ...c.a, en: [r2(q[0]), r2(q[1])] as Lugar } }; }); return cosas.every((c, i) => c === ed.cosas[i]) ? n : { ...n, cosas };
}

export const conArroyo = (ed: Ediciones, a: ArroyoPropio): Ediciones => ({ ...ed, arroyos: ed.arroyos?.some((q) => q.id === a.id) ? ed.arroyos.map((q) => (q.id === a.id ? a : q)) : [...(ed.arroyos ?? []), a] });
export function sinArroyo(ed: Ediciones, id: string): Ediciones { const { arroyos = [], ...n } = ed, l = arroyos.filter((a) => a.id !== id); return l.length ? { ...n, arroyos: l } : n; }
/** Por qué no se puede dibujar un arroyo así, o nada. `cauces`: los otros. */
export function fallaArroyo(a: ArroyoPropio, cauces: DatosArroyos['cauces'], m: Pick<Mundo, 'vias' | 'lagos'>, alto: (x: number, y: number) => number, estorba: (x: number, y: number) => '' | 'casa' | 'manzana'): string {
  const h = armarArroyo(a, cauces, m, alto); if (!h) return 'Es demasiado corto.'; const f = fallaDe(h.nivel); if (f) return f; const otros = cauces.map((c) => estaciones(c.e));
  for (const [i, q] of h.e.entries()) {
    for (const t of [0, 0.5, 1]) { const que = estorba(q[0] + (q[2] - q[0]) * t, q[1] + (q[3] - q[1]) * t); if (que) return que === 'casa' ? 'Por ahí pasa por encima de una casa.' : 'Adentro de una manzana del centro no se puede.'; }
    if (i > 8 && i < h.e.length - 9 && otros.some((l) => enAnillos(l, ...medioDe(q)))) return 'Cruza otro arroyo: hacelo terminar ahí.';
  }
  return '';
}
/** El medio del arroyo más cercano, para unir una punta. */
export function unirArroyo([x, y]: Lugar, cauces: DatosArroyos['cauces'], aire = 3): Lugar | null {
  let d = Infinity, p: Lugar | null = null; for (const c of cauces) for (let i = 0; i < c.e.length; i += 7) { const q = c.e.slice(i, i + 4), m = medioDe(q), r = L(m[0] - x, m[1] - y); if (r < L(q[0] - q[2], q[1] - q[3]) / 2 + aire && r < d) { d = r; p = m; } } return p && [r2(p[0]), r2(p[1])];
}
