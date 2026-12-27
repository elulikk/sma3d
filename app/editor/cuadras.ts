import type { CalleCambiada, Calles, NodoAncho, TipoCalle } from '../src/callesCambiadas';
import { ANCHOS, CEDE, TIPOS_CALLE, anchoEn, correEn, largo, tramo, veredaPuesta } from '../src/callesCambiadas';
import type { Ediciones, Lugar } from '../src/ediciones';
import type { Mundo } from '../src/relieve';
import { ladoHacia, type Lado } from './lados';
import { acompanar } from './tramos';

/*
 * Las calles del mapa de a una cuadra: cuál es la de un lugar, cómo es y cuánto se puede ensanchar.
 */
type Via = Mundo['vias'][number];
const A_PIE = /footway|path|steps|cycleway|pedestrian/, CHICA = /service|track/;
/** Las que se pueden cambiar: por donde pasan autos, y sin puente propio. */
const sirve = (v: Via) => v[0] <= 1 && v[1] >= 3.5 && !A_PIE.test(v[4] ?? '') && !v[5];
const corta = (v: Via) => sirve(v) && !CHICA.test(v[4] ?? '');
const pares = (p: readonly number[]): Lugar[] => Array.from({ length: p.length >> 1 }, (_, i) => [p[i * 2], p[i * 2 + 1]]);
const junto = (a: Lugar, b: Lugar) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.35, r2 = (v: number) => Math.round(v * 100) / 100;
/** Una cuadra como vino del mapa. `clave`: siempre la misma para la misma cuadra. */
export interface Cuadra { clave: string; nombre: string; puntos: Lugar[]; bocas: [number, number]; ancho: number; tierra: boolean; entre: [string, string] }

export class Cuadras {
  private vias: { v: Via; p: Lugar[]; x0: number; y0: number; x1: number; y1: number }[];
  constructor(m: Pick<Mundo, 'vias'>) {
    this.vias = m.vias.filter(sirve).map((v) => { const p = pares(v[3]), xs = p.map((q) => q[0]), ys = p.map((q) => q[1]); return { v, p, x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }; }).filter((q) => q.p.length > 1);
  }
  /** La calle entera de la que es parte una vía, siguiendo las que continúan con el mismo nombre y ancho. */
  private cadena(i: number): { p: Lugar[]; de: Set<number> } {
    const { v } = this.vias[i], de = new Set([i]); let p = this.vias[i].p;
    for (const alFinal of [true, false]) for (;;) {
      const punta = alFinal ? p[p.length - 1] : p[0], l = this.vias.flatMap((q, k) => (!de.has(k) && q.v[2] === v[2] && q.v[1] === v[1] && q.v[0] === v[0] && (junto(q.p[0], punta) || junto(q.p[q.p.length - 1], punta)) ? [k] : []));
      if (l.length !== 1 || !v[2] && this.vias.some((q, k) => !de.has(k) && k !== l[0] && (junto(q.p[0], punta) || junto(q.p[q.p.length - 1], punta)))) break;
      const q = this.vias[l[0]].p, r = junto(q[0], punta) === alFinal ? q : [...q].reverse(); de.add(l[0]); p = alFinal ? [...p, ...r.slice(1)] : [...r.slice(0, -1), ...p];
    }
    return { p, de };
  }
  /** Las cuadras de una vía, con las que la continúan. */
  private partes(i: number): Cuadra[] {
    const { v } = this.vias[i], { p, de } = this.cadena(i), L = largo(p), cruces: { t: number; medio: number; nombre: string }[] = [], xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), caja = [Math.min(...xs) - 1, Math.min(...ys) - 1, Math.max(...xs) + 1, Math.max(...ys) + 1];
    this.vias.forEach((q, k) => {
      if (de.has(k) || !corta(q.v) || q.x0 > caja[2] || q.x1 < caja[0] || q.y0 > caja[3] || q.y1 < caja[1]) return; let va = 0;
      for (let a = 0; a + 1 < p.length; a++) {
        const [x, y] = p[a], u = p[a + 1][0] - x, w = p[a + 1][1] - y, l = Math.hypot(u, w); if (!l) continue;
        for (let b = 0; b + 1 < q.p.length; b++) {
          const [c, d] = q.p[b], e = q.p[b + 1][0] - c, f = q.p[b + 1][1] - d, det = u * f - w * e, m = Math.hypot(e, f); if (!m || Math.abs(det) < 0.2 * l * m) continue; // casi paralelas: no es un cruce
          const s = ((c - x) * f - (d - y) * e) / det, t = ((c - x) * w - (d - y) * u) / det; if (s > -0.3 / l && s < 1 + 0.3 / l && t > -0.3 / m && t < 1 + 0.3 / m) cruces.push({ t: va + Math.max(0, Math.min(1, s)) * l, medio: q.v[1] / 2, nombre: q.v[2] });
        }
        va += l;
      }
    });
    cruces.sort((a, b) => a.t - b.t); const esquinas: typeof cruces = [];
    for (const c of cruces) { const u = esquinas[esquinas.length - 1]; if (u && c.t - u.t < 6) { u.medio = Math.max(u.medio, c.medio); u.nombre ||= c.nombre; } else esquinas.push({ ...c }); } // una avenida con dos manos es un solo cruce
    if (!esquinas.length || esquinas[0].t > 4) esquinas.unshift({ t: 0, medio: 0, nombre: '' }); if (esquinas[esquinas.length - 1].t < L - 4) esquinas.push({ t: L, medio: 0, nombre: '' });
    return esquinas.slice(1).flatMap((b, k) => {
      const a = esquinas[k]; let puntos = tramo(p, a.t, b.t).map(([x, y]): Lugar => [r2(x), r2(y)]), bocas: [number, number] = [a.medio, b.medio], entre: [string, string] = [a.nombre, b.nombre]; if (puntos.length < 2 || b.t - a.t < Math.max(10, a.medio + b.medio + 6)) return []; // lo que es puro cruce no es una cuadra
      const [q, r] = [puntos[0], puntos[puntos.length - 1]]; if (q[0] > r[0] || q[0] === r[0] && q[1] > r[1]) { puntos = [...puntos].reverse(); bocas = [b.medio, a.medio]; entre = [b.nombre, a.nombre]; }
      return [{ clave: [puntos[0], puntos[puntos.length - 1]].flat().map(Math.round).join('_'), nombre: v[2], puntos, bocas, ancho: v[1], tierra: v[0] === 1, entre }];
    });
  }
  /** La cuadra que pasa por un lugar. */
  en([x, y]: Lugar): Cuadra | null {
    let mejor = -1, d = Infinity;
    this.vias.forEach((q, i) => { const m = q.v[1] / 2 + 1; if (x < q.x0 - m || x > q.x1 + m || y < q.y0 - m || y > q.y1 + m) return; const s = lejos(q.p, x, y); if (s < m && s - (q.v[2] ? 0.5 : 0) < d) { d = s - (q.v[2] ? 0.5 : 0); mejor = i; } });
    if (mejor < 0) return null; let c: Cuadra | null = null, e = Infinity; for (const q of this.partes(mejor)) { const s = lejos(q.puntos, x, y); if (s < e) { e = s; c = q; } } return c;
  }
  /** Para dónde va la calle más cercana, a menos de 150 m: radianes, del este al norte. */
  rumbo([x, y]: Lugar): number | null {
    let g: number | null = null, d = 150; for (const q of this.vias) if (x > q.x0 - d && x < q.x1 + d && y > q.y0 - d && y < q.y1 + d) for (let i = 1; i < q.p.length; i++) { const s = lejos([q.p[i - 1], q.p[i]], x, y); if (s < d) { d = s; g = Math.atan2(q.p[i][1] - q.p[i - 1][1], q.p[i][0] - q.p[i - 1][0]); } } return g;
  }
  /** Todas las cuadras de una calle con nombre. */
  de(nombre: string): Cuadra[] { const m = new Map<string, Cuadra>(); if (nombre) this.vias.forEach((q, i) => { if (q.v[2] === nombre) for (const c of this.partes(i)) m.set(c.clave, c); }); return [...m.values()]; }
}
function lejos(p: readonly Lugar[], x: number, y: number) { let d = Infinity; for (let i = 0; i + 1 < p.length; i++) { const [a, b] = p[i], u = p[i + 1][0] - a, v = p[i + 1][1] - b, f = Math.min(1, Math.max(0, ((x - a) * u + (y - b) * v) / (u * u + v * v || 1))); d = Math.min(d, Math.hypot(a + u * f - x, b + v * f - y)); } return d; }

/** Lo que hay alrededor, tal como vino del mapa. */
export interface Entorno { manzana(x: number, z: number): boolean; edificio(x: number, z: number): boolean; puente(p: Lugar): boolean; /** Si pasa el eje de una ruta de afuera del pueblo. */ ruta?(p: Lugar): boolean; /** Si hay baldosa. */ baldosa?(x: number, z: number): boolean; hormigon: number[][] }
/** Cómo es hoy una cuadra del mapa, y hasta dónde llega. `tope`: el ancho máximo; `porque`: qué lo limita. */
export interface Medida { /** En cada lugar, cada pocos metros: el ancho máximo, y desde cuál pisa un edificio (solo para avisar). */ topes: { s: number; tope: number; roce: number }[]; era: CalleCambiada['era']; tope: number; porque: string; puente: boolean; /** Es una ruta: ni el ancho ni el piso se cambian. */ ruta: boolean; /** Lo que mide la vereda donde nada la corta, si tiene. */ vereda?: number; /** Del eje a la pared más cercana. */ muro: number }
export function medir(c: Cuadra, e: Entorno): Medida {
  const L = largo(c.puntos), a0 = Math.min(c.bocas[0] + 6, L * 0.3), a1 = L - Math.min(c.bocas[1] + 6, L * 0.3), n = Math.max(2, Math.ceil((a1 - a0) / 3)), anchos: number[] = [], casas: { s: number; m: number }[] = [], baldosas: number[] = []; let lados = 0, casa = Infinity, puente = false, hormigon = 0, ruta = 0;
  for (let i = 0; i <= n; i++) {
    const s = a0 + ((a1 - a0) * i) / n, [q, r] = [tramo(c.puntos, Math.max(0, s - 0.5), s), tramo(c.puntos, s, Math.min(L, s + 0.5))], p = r[0] ?? q[q.length - 1], de = q[0] ?? p, a = r[r.length - 1] ?? p, d = Math.hypot(a[0] - de[0], a[1] - de[1]) || 1, u = (a[0] - de[0]) / d, v = (a[1] - de[1]) / d;
    if (e.puente(p)) puente = true; if (e.ruta?.(p)) ruta++; const al = [1, -1].map((k) => { for (let m = 1; m < c.ancho / 2 + 2; m += 0.1) if (e.manzana(p[0] - v * k * m, -(p[1] + u * k * m))) return m; return NaN; }), hay = al.filter((m) => !Number.isNaN(m));
    if (hay.length) { lados++; anchos.push(hay.length === 2 ? hay[0] + hay[1] : hay[0] * 2); }
    if (e.baldosa) al.forEach((m, i) => { if (Number.isNaN(m)) return; const k = i ? -1 : 1, hay = (x: number) => e.baldosa!(p[0] - v * k * (m + x), -(p[1] + u * k * (m + x))); let w = 0.4; if (!hay(w)) return; while (w < 14 && (hay(w + 0.2) || hay(w + 0.4))) w += 0.2; baldosas.push(w); });
    let suya = Infinity; for (const k of [1, -1]) for (let m = 2; m < Math.min(suya, ANCHOS[1] / 2 + 1.5); m += 0.25) if (e.edificio(p[0] - v * k * m, -(p[1] + u * k * m))) { suya = m; break; } casa = Math.min(casa, suya); casas.push({ s, m: suya });
    if (e.hormigon.some(([x, y, z, w]) => lejos([[x, y], [z, w]], ...p) < 1.5 && Math.abs((z - x) * u + (w - y) * v) > 0.9 * Math.hypot(z - x, w - y))) hormigon++;
  }
  const cordon = lados > n / 2; anchos.sort((a, b) => a - b); baldosas.sort((a, b) => a - b); const suVereda = { muro: casa, ...(cordon && baldosas.length > n / 2 ? { vereda: Math.round(baldosas[Math.floor(baldosas.length * 0.8)] * 5) / 5 } : {}) }, ancho = cordon ? Math.round(anchos[anchos.length >> 1] * 5) / 5 : c.ancho, tipo: TipoCalle = c.tierra ? 'ripio' : hormigon > n / 2 ? 'hormigon' : 'asfalto';
  // la vereda se puede achicar casi entera: el terreno no cede más de `CEDE` metros. Los edificios no frenan, solo se avisa
  const porVereda = cordon ? ancho + 2 * (CEDE - 0.5) : ANCHOS[1], tope = Math.max(ancho, Math.floor(Math.min(porVereda, ANCHOS[1]) * 5) / 5);
  const topes = casas.map(({ s, m }) => ({ s, tope, roce: m === Infinity ? Infinity : Math.max(ancho, 2 * (m - 1.2)) }));
  if (ruta > n * 0.2) return { topes, era: { ancho, tipo, ...(cordon ? { cordon: true as const } : {}) }, tope: ancho, porque: 'Es una ruta: sale de otro trazado y desde acá no se cambia.', puente, ruta: true, ...suVereda };
  return { topes, era: { ancho, tipo, ...(cordon ? { cordon: true as const } : {}) }, tope: puente ? ancho : tope, porque: puente ? 'Por acá pasa un puente: el ancho queda como está.' : cordon ? 'Más ancha no se puede: el terreno cede hasta ahí.' : '', puente, ruta: false, ...suVereda };
}

/** Lo más ancho que se le puede pedir a una cuadra. */
export const topeEntero = (m: Medida) => (m.puente || m.ruta ? m.tope : Math.max(m.tope, ...m.topes.map((t) => t.tope)));
const BAJA = 0.5; // metros de ancho que se pierden por metro de calle al acercarse a algo que frena
/** Una cuadra entera con un ancho. Si en algún lugar no entra, ahí queda lo más ancha posible y se vuelve a abrir de a poco. */
export function anchoEntero(m: Medida, v: number): { ancho: number; nodos?: NodoAncho[] } {
  v = r2(Math.max(ANCHOS[0], Math.min(topeEntero(m), v))); if (v <= m.tope + 0.001) return { ancho: v }; const t = m.topes, cabe = t.map((q, i) => Math.min(v, q.tope, t[i - 1]?.tope ?? Infinity, t[i + 1]?.tope ?? Infinity)), w = t.map((q, i) => Math.min(...cabe.map((c, j) => c + Math.abs(t[j].s - q.s) * BAJA), cabe[i]));
  const nodos = t.map((q, i) => ({ s: r2(q.s), ancho: Math.floor(w[i] * 100 + 1e-6) / 100 })).filter((n, i, l) => !i || i === l.length - 1 || Math.abs(n.ancho - l[i - 1].ancho) > 0.01 || Math.abs(n.ancho - l[i + 1].ancho) > 0.01); return { ancho: r2(w.reduce((a, b) => a + b, 0) / w.length), nodos };
}
/** Lo que mide hoy la vereda de una cuadra. */
export const veredaDe = (m: Medida, c?: CalleCambiada, lado?: Lado): number | undefined => (m.vereda === undefined ? undefined : (c && veredaPuesta(c, lado ?? 0)) ?? r2(m.vereda - (lado === undefined ? ((c?.ancho ?? m.era.ancho) - m.era.ancho) / 2 : (c ? mitad(c, lado) : m.era.ancho / 2) - m.era.ancho / 2)));
/** Lo que mide la calzada de un lado del eje, en promedio. */
const mitad = (c: Pick<CalleCambiada, 'ancho' | 'corre' | 'nodos'>, lado: Lado) => c.ancho / 2 + (lado ? -1 : 1) * (c.nodos ? c.nodos.reduce((s, n) => s + (n.corre ?? 0), 0) / c.nodos.length : c.corre ?? 0);
/** Hasta dónde puede ir la vereda. `calle`: el lugar sale de la calzada; `terreno`: de los lotes, sin tocar la calzada. */
export function limitesVereda(m: Medida, de: 'calle' | 'terreno', c?: CalleCambiada): [number, number] {
  const { vereda: v = 0, era } = m, h1 = (c?.nodos ? Math.max(...c.nodos.map((n) => n.ancho)) : c?.ancho ?? era.ancho) / 2; if (de === 'terreno') return [MINIMA, r2(Math.max(12, v - (h1 - era.ancho / 2)))];
  return [r2(Math.max(MINIMA, v - (topeEntero(m) - era.ancho) / 2)), r2(v + (era.ancho - Math.min(4, era.ancho)) / 2)];
}
const MINIMA = 1.5;
/** Le pone un tamaño a la vereda de cuadras enteras, a los dos lados. Las que no tienen, quedan como están. */
export function conVereda(ed: Ediciones, l: readonly { c: Cuadra; m: Medida }[], v: number, de: 'calle' | 'terreno'): Ediciones {
  for (const q of l) { const { m, c } = q; if (m.vereda === undefined || m.ruta || m.puente) continue; const [a, b] = limitesVereda(m, de, ed.calles?.[c.clave]), n = Math.min(b, Math.max(a, v)); ed = conCuadras(ed, [q], de === 'calle' ? { ancho: r2(m.era.ancho + 2 * (m.vereda - n)), vereda: null } : { vereda: r2(n) }); } return ed;
}

/** Le pone ancho, piso y vereda a varias cuadras a la vez. Lo que queda como era sale de la lista. Lo que se agregó sobre la vereda la acompaña. */
export function conCuadras(ed: Ediciones, l: readonly { c: Cuadra; m: Medida }[], cambio: { ancho?: number; tipo?: TipoCalle; vereda?: number | null }): Ediciones {
  const calles: Calles = { ...ed.calles };
  for (const { c, m } of l) {
    if (m.ruta) continue;
    const ya = calles[c.clave], { vereda: suya, ...era } = ya?.era ?? m.era, entero = cambio.ancho === undefined ? { ancho: r2(ya?.ancho ?? era.ancho), nodos: ya?.nodos } : anchoEntero(m, cambio.ancho), tipo = cambio.tipo ?? ya?.tipo ?? era.tipo, ancho = entero.ancho, base = suya ?? m.vereda;
    // Lo que un borde se movió más que el otro se conserva al cambiar el ancho entero, mientras entre
    let nodos = entero.nodos, corre = ya?.corre ?? 0;
    if (cambio.ancho !== undefined && ya && (ya.corre || ya.nodos?.some((n) => n.corre))) {
      const era0 = ya.nodos ? ya.nodos.reduce((s, n) => s + (n.corre ?? 0), 0) / ya.nodos.length : corre, cabe = (v: number, w: number) => { const t = Math.max(0, Math.min((m.tope - w) / 2, w / 2 - 1.25)); return r2(Math.min(t, Math.max(-t, v))); };
      corre = cabe(era0, ancho); nodos = nodos?.map((n) => ({ ...n, ...(cabe(era0, n.ancho) ? { corre: cabe(era0, n.ancho) } : {}) }));
    }
    if (nodos) corre = 0;
    const igual = !nodos && !corre && Math.abs(ancho - era.ancho) < 0.05, tope = limitesVereda({ ...m, vereda: base }, 'terreno', { ...c, era, ancho, nodos, tipo })[1];
    const queda = (v: number | undefined) => { if (v === undefined || base === undefined) return undefined; const q = Math.min(v, tope); return igual && Math.abs(q - base) < 0.05 ? undefined : q; };
    const lados: [number | undefined, number | undefined] = cambio.vereda === null ? [undefined, undefined] : cambio.vereda !== undefined ? [queda(cambio.vereda), queda(cambio.vereda)] : [queda(ya && veredaPuesta(ya, 0)), queda(ya && veredaPuesta(ya, 1))];
    poner(calles, c, { era, ancho, tipo, nodos, corre, base, lados });
  }
  return conLista(ed, calles);
}
/** Guarda una cuadra, o la saca si quedó como venía. `lados`: la vereda puesta a la izquierda y a la derecha. */
function poner(calles: Calles, c: Cuadra, q: { era: CalleCambiada['era']; ancho: number; tipo: TipoCalle; nodos?: NodoAncho[]; corre?: number; base?: number; lados: [number | undefined, number | undefined] }) {
  const { era, ancho, tipo, nodos, corre, base, lados: [a, b] } = q, hay = a !== undefined || b !== undefined;
  if (!nodos && !corre && !hay && tipo === era.tipo && Math.abs(ancho - era.ancho) < 0.05) { delete calles[c.clave]; return; }
  const veredas = a === b ? (a === undefined ? {} : { vereda: a }) : { ...(a === undefined ? {} : { veredaIzq: a }), ...(b === undefined ? {} : { veredaDer: b }) };
  calles[c.clave] = { nombre: c.nombre, puntos: c.puntos, bocas: c.bocas, era: hay ? { ...era, vereda: base } : era, ancho, tipo, ...(nodos ? { nodos } : {}), ...(corre ? { corre } : {}), ...veredas };
}
/** Los nodos de una cuadra, o uno solo si es pareja: para correr un borde de punta a punta. */
export const nodosParejos = (ya: CalleCambiada | undefined, m: Medida): NodoAncho[] => ya?.nodos ?? [{ s: 0, ancho: ya?.ancho ?? m.era.ancho, ...(ya?.corre ? { corre: ya.corre } : {}) }];
/**
 * Corre un solo borde de la calzada hasta que quede `v` metros más afuera que como venía: en el nodo `i`, o en todos la misma cantidad (tomando
 * como referencia el que se ve a los `enS` metros). El otro borde no se toca.
 */
export function conBorde(m: Medida, nodos: readonly NodoAncho[], i: number | null, lado: Lado, v: number, enS = 0): { nodos: NodoAncho[]; queda: number; porque: string } {
  const s = lado ? -1 : 1, h0 = m.era.ancho / 2, mio = (n: NodoAncho) => n.ancho / 2 + s * (n.corre ?? 0), ref = i === null ? anchoEn({ ancho: 0, nodos: [...nodos] }, enS) / 2 + s * correEn({ nodos: [...nodos] }, enS) : mio(nodos[i]), mas = h0 + v - ref; let porque = '';
  const l = nodos.map((n, j): NodoAncho => {
    if (i !== null && j !== i) return n; const yo = mio(n), otro = n.ancho - yo, lo = Math.min(yo, Math.max(1.25, Math.min(m.era.cordon ? 4 : 3, m.era.ancho) - otro)), hi = Math.max(yo, Math.min(m.tope / 2, ANCHOS[1] - otro)), q = Math.min(hi, Math.max(lo, yo + mas));
    if (yo + mas > hi + 0.05) porque = 'Más para ese lado no se puede: el terreno cede hasta ahí.'; const corre = r2((s * (q - otro)) / 2), { corre: _, ...resto } = n; return { ...resto, ancho: r2(q + otro), ...(corre ? { corre } : {}) };
  });
  const k = i ?? 0, queda = (i === null ? anchoEn({ ancho: 0, nodos: l }, enS) / 2 + s * correEn({ nodos: l }, enS) : mio(l[k])) - h0; return { nodos: l, queda: r2(queda), porque };
}
/** Cuánto se corrió un borde desde como venía. */
export function corridoCalle(ya: CalleCambiada | undefined, m: Medida, lado: Lado, enS: number, i: number | null = null, nodos?: readonly NodoAncho[]): number {
  const l = [...(nodos ?? nodosParejos(ya, m))], s = lado ? -1 : 1, q = i === null ? anchoEn({ ancho: 0, nodos: l }, enS) / 2 + s * correEn({ nodos: l }, enS) : l[i].ancho / 2 + s * (l[i].corre ?? 0); return r2(q - m.era.ancho / 2);
}
/** Corre el borde que mira para `hacia` en cuadras enteras. */
export function conBordes(ed: Ediciones, l: readonly { c: Cuadra; m: Medida }[], hacia: Lugar, v: number): Ediciones {
  for (const q of l) { const { c, m } = q; if (m.ruta || m.puente) continue; const lado = ladoHacia(c.puntos[0], c.puntos[c.puntos.length - 1], hacia); ed = conAnchos(ed, q, conBorde(m, nodosParejos(ed.calles?.[c.clave], m), null, lado, v, largo(c.puntos) / 2).nodos); }
  return ed;
}
/** La vereda de un solo lado, en cuadras enteras. «calle»: el lugar sale de ese borde de la calzada; «terreno»: de los lotes. */
export function conVeredaDeLado(ed: Ediciones, l: readonly { c: Cuadra; m: Medida }[], hacia: Lugar, v: number, de: 'calle' | 'terreno'): Ediciones {
  for (const q of l) {
    const { c, m } = q; if (m.vereda === undefined || m.ruta || m.puente) continue; const lado = ladoHacia(c.puntos[0], c.puntos[c.puntos.length - 1], hacia), [lo, hi] = limitesDeLado(m, de, lado, ed.calles?.[c.clave]), n = r2(Math.min(hi, Math.max(lo, v)));
    const antes = ed.calles?.[c.clave], otra = antes && veredaPuesta(antes, lado ? 0 : 1);
    if (de === 'calle') ed = conAnchos(ed, q, conBorde(m, nodosParejos(antes, m), null, lado, m.vereda - n, largo(c.puntos) / 2).nodos);
    const calles: Calles = { ...ed.calles }, ya = calles[c.clave], { vereda: suya, ...era } = ya?.era ?? antes?.era ?? m.era, base = suya ?? antes?.era.vereda ?? m.vereda, mia = de === 'calle' || Math.abs(n - base) < 0.05 && !ya?.nodos && !ya?.corre && Math.abs((ya?.ancho ?? era.ancho) - era.ancho) < 0.05 ? undefined : n;
    poner(calles, c, { era, ancho: ya?.ancho ?? era.ancho, tipo: ya?.tipo ?? era.tipo, nodos: ya?.nodos, corre: ya?.corre, base, lados: lado ? [otra, mia] : [mia, otra] }); ed = conLista(ed, calles);
  }
  return ed;
}
/** Hasta dónde puede ir la vereda de un lado. */
export function limitesDeLado(m: Medida, de: 'calle' | 'terreno', lado: Lado, c?: CalleCambiada): [number, number] {
  const { vereda: v = 0, era } = m, h = c ? mitad(c, lado) : era.ancho / 2; if (de === 'terreno') return [MINIMA, r2(Math.max(12, v - (h - era.ancho / 2)))];
  return [r2(Math.max(MINIMA, v - (m.tope - era.ancho) / 2)), r2(v + Math.max(0, era.ancho / 2 - Math.min(2, era.ancho / 2)))];
}
/** Le pone a una cuadra un ancho en cada nodo. Si quedan todos iguales, es una cuadra pareja, como siempre. */
export function conAnchos(ed: Ediciones, q: { c: Cuadra; m: Medida }, nodos: readonly NodoAncho[]): Ediciones {
  const { c, m } = q; if (m.ruta || m.puente) return ed; const w = nodos.map((n) => n.ancho), co = nodos.map((n) => n.corre ?? 0), parejo = Math.max(...w) - Math.min(...w) < 0.05 && Math.max(...co) - Math.min(...co) < 0.03;
  const ya = ed.calles?.[c.clave], sinCorrer = co.every((v) => Math.abs(v) < 0.005) && !ya?.corre && !ya?.nodos?.some((n) => n.corre); if (parejo && sinCorrer) return conCuadras(ed, [{ c, m: { ...m, tope: Math.max(m.tope, w[0]) } }], { ancho: w[0] });
  const { vereda: suya, ...era } = ya?.era ?? m.era, calles: Calles = { ...ed.calles }, corre = parejo && Math.abs(co[0]) >= 0.005 ? r2(co[0]) : 0;
  poner(calles, c, { era, ancho: r2(w.reduce((a, b) => a + b, 0) / w.length), tipo: ya?.tipo ?? era.tipo, corre, base: suya ?? m.vereda, lados: [ya && veredaPuesta(ya, 0), ya && veredaPuesta(ya, 1)], nodos: parejo ? undefined : nodos.map((n) => ({ s: r2(n.s), ancho: r2(n.ancho), ...(Math.abs(n.corre ?? 0) >= 0.005 ? { corre: r2(n.corre!) } : {}) })) });
  return conLista(ed, calles);
}
export function sinCuadras(ed: Ediciones, claves: readonly string[]): Ediciones { const calles = { ...ed.calles }; for (const k of claves) delete calles[k]; return conLista(ed, calles); }
function conLista(ed: Ediciones, calles: Calles): Ediciones { const { calles: _, ...resto } = ed; return acompanar(ed, { ...resto, ...(Object.keys(calles).length ? { calles } : {}) }); }
export const nombreDeCuadra = (nombre: string, [a, b]: [string, string] | []) => `${nombre || 'Calle sin nombre'}${a && b ? `, entre ${a} y ${b}` : a || b ? `, desde ${a || b}` : ''}`;
/** Los dos bordes de la calzada, en pares de puntos. */
export function bordeCalle(puntos: readonly Lugar[], ancho: number | Pick<CalleCambiada, 'ancho' | 'nodos' | 'corre'>, suelo: (x: number, z: number) => number): number[] {
  const de: Pick<CalleCambiada, 'ancho' | 'nodos' | 'corre'> = typeof ancho === 'number' ? { ancho } : ancho, cada = de.nodos ? 2 : 5; let va = 0;
  const corre: number[] = [], v: number[] = [], L = largo(puntos), l = [...tramo(puntos, 0, L)], fino: Lugar[] = []; for (let i = 0; i + 1 < l.length; i++) { const n = Math.max(1, Math.ceil(Math.hypot(l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1]) / cada)); for (let k = 0; k < n; k++) fino.push([l[i][0] + ((l[i + 1][0] - l[i][0]) * k) / n, l[i][1] + ((l[i + 1][1] - l[i][1]) * k) / n]); } fino.push(l[l.length - 1]); const w = fino.map((p, i) => { va += i ? Math.hypot(p[0] - fino[i - 1][0], p[1] - fino[i - 1][1]) : 0; corre.push(correEn(de, va)); return anchoEn(de, va); });
  const lados = [1, -1].map((s) => fino.map(([x, y], i) => { const a = fino[Math.max(0, i - 1)], b = fino[Math.min(fino.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, X = x - ((b[1] - a[1]) / d) * (corre[i] + s * w[i] / 2), Y = y + ((b[0] - a[0]) / d) * (corre[i] + s * w[i] / 2); return [X, suelo(X, -Y) + 0.15, -Y]; }));
  for (const p of lados) for (let i = 0; i + 1 < p.length; i++) v.push(...p[i], ...p[i + 1]); for (const i of [0, fino.length - 1]) v.push(...lados[0][i], ...lados[1][i]); return v;
}
export { TIPOS_CALLE };
