import type { Tablero } from './calles';
import type { DatosChunk, IndiceChunks } from './chunks';
import { campoDe, type CampoCauce, type Cauces } from './campoCauce';
import type { Lugar } from './ediciones';
import type { Mundo } from './relieve';
import type { DatosRutas } from './rutasDatos';

/*
 * Las calles del mapa con otro ancho u otro piso (editor). Se guarda de a una cuadra, con su recorrido y cómo era, así no depende del orden de los datos.
 * En el centro el cordón y la vereda son triángulos ya hechos: no se cortan de nuevo, se corren de costado. Lo que gana la calzada lo cede la vereda, y a
 * `CEDE` metros del cordón ya no se mueve nada, así que las casas quedan donde estaban.
 */
export type TipoCalle = 'asfalto' | 'hormigon' | 'ripio';
export const TIPOS_CALLE: Record<TipoCalle, string> = { asfalto: 'Asfalto', hormigon: 'Hormigón', ripio: 'Ripio' };
/** `bocas`: medio ancho de la calle que cruza en cada punta, o 0 si ahí no cruza ninguna. `cordon`: cómo era, con el ancho medido entre cordones. */
export interface NodoAncho { /** Metros desde el principio de la cuadra. */ s: number; ancho: number; /** Metros que se corre ahí el medio de la calzada, a la izquierda del recorrido. */ corre?: number }
/** `nodos`: el ancho en cada lugar, si cambia a lo largo; entonces `ancho` es el promedio. */
export interface CalleCambiada { nodos?: NodoAncho[]; nombre: string; puntos: Lugar[]; bocas: [number, number]; era: { ancho: number; tipo: TipoCalle; cordon?: true; /** Lo que medía la vereda, si se la cambió. */ vereda?: number }; ancho: number; tipo: TipoCalle; /** Lo que mide la vereda, del cordón para adentro, a los dos lados. Sin esto, cede o gana lo que cambia la calzada. */ vereda?: number; /** La de un lado solo, a la izquierda y a la derecha del recorrido. */ veredaIzq?: number; veredaDer?: number; /** Metros que se corre el medio de la calzada a la izquierda: así cambia un borde y el otro no. Con `nodos`, lo de cada uno. */ corre?: number }
export type Calles = Record<string, CalleCambiada>;
export const ANCHOS: [number, number] = [2.5, 26];
/** Los nodos que entran en una cuadra. */
export const NODOS_CALLE = 200;
/** Metros desde el cordón que acompañan. Es lo que mide la vereda en el centro (ANCHA, en herramientas/5_centro.py). */
export const CEDE = 6;
/** Metros en que se pasa de un ancho a otro donde no hay esquina. */
const PASA = 3;

/** El ancho a `s` metros. Entre dos nodos pasa de a poco de uno a otro; antes del primero y después del último no cambia. */
export function anchoEn(c: Pick<CalleCambiada, 'ancho' | 'nodos'>, s: number): number {
  const l = c.nodos; if (!l?.length) return c.ancho; if (s <= l[0].s) return l[0].ancho; const i = l.findIndex((n) => n.s >= s); if (i < 0) return l[l.length - 1].ancho; const a = l[i - 1], b = l[i], f = (s - a.s) / (b.s - a.s || 1); return a.ancho + (b.ancho - a.ancho) * f * f * (3 - 2 * f);
}
/** Cuánto está corrido el medio de la calzada a `s` metros, pasando de a poco como el ancho. */
export function correEn(c: Pick<CalleCambiada, 'corre' | 'nodos'>, s: number): number {
  const l = c.nodos; if (!l?.length) return c.corre ?? 0; const de = (n: NodoAncho) => n.corre ?? 0; if (s <= l[0].s) return de(l[0]); const i = l.findIndex((n) => n.s >= s); if (i < 0) return de(l[l.length - 1]); const a = l[i - 1], b = l[i], f = (s - a.s) / (b.s - a.s || 1); return de(a) + (de(b) - de(a)) * f * f * (3 - 2 * f);
}
/** La vereda que se le puso a un lado (0: izquierda del recorrido), o nada si acompaña a la calzada. */
export const veredaPuesta = (c: Pick<CalleCambiada, 'vereda' | 'veredaIzq' | 'veredaDer'>, lado: 0 | 1): number | undefined => (lado ? c.veredaDer : c.veredaIzq) ?? c.vereda;
const corrida = (c: CalleCambiada) => (c.nodos ?? [c]).some((n) => Math.abs(n.corre ?? 0) > 0.01);
const otroAncho = (c: CalleCambiada) => veredaPuesta(c, 0) !== undefined || veredaPuesta(c, 1) !== undefined || corrida(c) || (c.nodos ?? [c]).some((n) => Math.abs(n.ancho - c.era.ancho) > 0.01);
/** Metros de terreno, pasando la vereda, en que se reparte lo que esta gana o cede. */
const LOTE = 3;
/** A qué distancia del eje ya no se mueve nada, de un lado. */
function hasta(c: CalleCambiada, lado: 0 | 1): number { const h0 = c.era.ancho / 2, v = veredaPuesta(c, lado); return v === undefined ? h0 + CEDE : Math.max(h0 + c.era.vereda!, Math.max(...(c.nodos ?? [c]).map((n) => n.ancho / 2 + (lado ? -1 : 1) * (n.corre ?? 0))) + v) + LOTE; }
/** A qué distancia del eje queda lo que estaba a `d` (más allá de la calzada): la vereda y el terreno se estiran cada uno por su lado. */
function costado(c: CalleCambiada, d: number, h1: number, R: number, v: number | undefined): number {
  const h0 = c.era.ancho / 2; if (v === undefined) return R - ((R - d) * (R - h1)) / (R - h0);
  const b0 = h0 + c.era.vereda!, b1 = h1 + v; return d <= b0 ? h1 + ((d - h0) * v) / c.era.vereda! : R - ((R - d) * (R - b1)) / (R - b0);
}
/** Metros a lo largo, metros de costado y el punto más cercano del recorrido. Las puntas siguen derecho. */
/** `n`: hacia la izquierda del recorrido, ahí. */
export function sobre(p: readonly Lugar[], x: number, y: number): { t: number; d: number; en: Lugar; n: Lugar } {
  let mejor = { t: 0, d: Infinity, en: p[0] as Lugar, n: [0, 1] as Lugar }, va = 0;
  for (let i = 0; i + 1 < p.length; i++) {
    const [ax, ay] = p[i], u = p[i + 1][0] - ax, v = p[i + 1][1] - ay, L = Math.hypot(u, v) || 1e-6; let f = ((x - ax) * u + (y - ay) * v) / (L * L);
    if (i) f = Math.max(0, f); if (i + 2 < p.length) f = Math.min(1, f);
    const en: Lugar = [ax + u * f, ay + v * f], d = Math.hypot(x - en[0], y - en[1]); if (d < mejor.d) mejor = { t: va + L * f, d, en, n: [-v / L, u / L] }; va += L;
  }
  return mejor;
}
export const largo = (p: readonly Lugar[]) => p.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0);
const pares = (p: readonly number[]): Lugar[] => Array.from({ length: p.length >> 1 }, (_, i) => [p[i * 2], p[i * 2 + 1]]);
/** Un pedazo de recorrido, de `a` a `b` metros. */
export function tramo(p: readonly Lugar[], a: number, b: number): Lugar[] {
  const l: Lugar[] = []; let va = 0;
  for (let i = 0; i + 1 < p.length; i++) {
    const [x, y] = p[i], u = p[i + 1][0] - x, v = p[i + 1][1] - y, L = Math.hypot(u, v), f0 = Math.max(0, (a - va) / L), f1 = Math.min(1, (b - va) / L);
    if (L && f1 > f0) { if (!l.length) l.push([x + u * f0, y + v * f0]); l.push([x + u * f1, y + v * f1]); } va += L;
  }
  return l;
}

/** Cuánto vale el cambio a `t` metros del principio: en el cruce se reparte con la cuadra que sigue. */
function cuanto(c: CalleCambiada, L: number, t: number): number { const a = c.bocas[0] || PASA, b = c.bocas[1] || PASA; return Math.max(0, Math.min(1, (t + a) / (2 * a), (L + b - t) / (2 * b))); }
/** Un recorrido por el medio de la calzada, corrido donde un borde se movió más que el otro. */
export function porElMedio(puntos: Lugar[], c: CalleCambiada): Lugar[] {
  if (!corrida(c)) return puntos; const L = largo(c.puntos), fino: Lugar[] = []; for (let i = 0; i + 1 < puntos.length; i++) { const [x, y] = puntos[i], u = puntos[i + 1][0] - x, v = puntos[i + 1][1] - y, n = Math.max(1, Math.ceil(Math.hypot(u, v))); for (let k = 0; k < n; k++) fino.push([x + (u * k) / n, y + (v * k) / n]); } fino.push(puntos[puntos.length - 1]);
  return fino.map(([x, y]) => { const { t, n } = sobre(c.puntos, x, y), m = correEn(c, t) * cuanto(c, L, t); return [x + n[0] * m, y + n[1] * m]; });
}
/** Hacia dónde se corre lo que está al costado de las calles que cambiaron de ancho y de los arroyos que se movieron. */
export class Correr {
  private l: { c: CalleCambiada; L: number; R: [number, number]; x0: number; y0: number; x1: number; y1: number }[];
  /** Cuánto se acerca `vuelta` en cada intento: menos, si algo se estira mucho. */ private paso = 0.8;
  constructor(calles: Calles = {}, private campos: readonly CampoCauce[] = []) {
    this.l = Object.values(calles).filter(otroAncho).map((c) => {
      const R: [number, number] = [hasta(c, 0), hasta(c, 1)], m = Math.max(...R) + Math.max(...c.bocas, PASA), xs = c.puntos.map((p) => p[0]), ys = c.puntos.map((p) => p[1]);
      for (const l of [0, 1] as const) { const v = veredaPuesta(c, l); if (v !== undefined) this.paso = Math.min(this.paso, (1.4 * c.era.vereda!) / v); } return { c, R, L: largo(c.puntos), x0: Math.min(...xs) - m, y0: Math.min(...ys) - m, x1: Math.max(...xs) + m, y1: Math.max(...ys) + m };
    });
  }
  /** Si en ese rectángulo se corre algo. */
  toca(x0: number, y0: number, x1: number, y1: number) { const si = (q: { x0: number; y0: number; x1: number; y1: number }) => q.x0 < x1 && q.x1 > x0 && q.y0 < y1 && q.y1 > y0; return this.l.some(si) || this.campos.some(si); }
  /** Si ahí hay una calle que cambia de ancho a lo largo: los triángulos largos hay que partirlos para que la sigan. */
  dobla(x0: number, y0: number, x1: number, y1: number) { return this.l.some((q) => !!q.c.nodos && q.x0 < x1 && q.x1 > x0 && q.y0 < y1 && q.y1 > y0); }
  /** Dónde queda un punto del mapa. El mismo si no se corre. */
  ir(p: Lugar): Lugar {
    let [x, y] = p, movio = false;
    for (const { c, L, R, x0, y0, x1, y1 } of this.l) {
      if (x < x0 || x > x1 || y < y0 || y > y1) continue; const { t, d, en, n: izq } = sobre(c.puntos, x, y), s = (x - en[0]) * izq[0] + (y - en[1]) * izq[1] >= 0 ? 1 : -1, lado = s > 0 ? 0 : 1; if (d >= R[lado]) continue;
      const f = cuanto(c, L, t); if (!f) continue; const co = correEn(c, t); if (d < 1e-6 && !co) continue;
      const w = anchoEn(c, t) / 2, h0 = c.era.ancho / 2, queda = d <= h0 ? co + (s * d * w) / h0 : s * costado(c, d, w + s * co, R[lado], veredaPuesta(c, lado)), nueva = d + (s * queda - d) * f; // a este lado del eje
      if (d < 1e-6) { x = en[0] + izq[0] * s * nueva; y = en[1] + izq[1] * s * nueva; } else { const k = nueva / d; x = en[0] + (x - en[0]) * k; y = en[1] + (y - en[1]) * k; } movio = true;
    }
    let sale: Lugar = movio ? [x, y] : p; for (const c of this.campos) sale = c.ir(sale); return sale;
  }
  /** Al revés: qué punto del mapa quedó acá. */
  vuelta(q: Lugar): Lugar {
    let p = q; for (let i = 0; i < 80; i++) { const r = this.ir(p); if (r === p && !i) return q; const n: Lugar = [p[0] + (q[0] - r[0]) * this.paso, p[1] + (q[1] - r[1]) * this.paso]; if (Math.hypot(n[0] - p[0], n[1] - p[1]) < 1e-4) return n; p = n; }
    return p;
  }
}
const corridas = new WeakMap<Calles, Correr>(), NADA = new Correr();
export function correrDe(c?: Calles): Correr { if (!c) return NADA; let q = corridas.get(c); if (!q) corridas.set(c, (q = new Correr(c))); return q; }

const SIN: Calles = {}, juntas = new WeakMap<Calles, WeakMap<Cauces, Correr>>();
/** Las calles y los arroyos a la vez: siempre el mismo para los mismos cambios. */
export function correrTodo({ calles, cauces }: { calles?: Calles; cauces?: Cauces }): Correr {
  if (!cauces) return correrDe(calles); const c = calles ?? SIN; let m = juntas.get(c); if (!m) juntas.set(c, (m = new WeakMap())); let q = m.get(cauces); if (!q) m.set(cauces, (q = new Correr(c, Object.values(cauces).map(campoDe)))); return q;
}

/** Parte un recorrido del mapa donde empieza y termina la cuadra. Null si no pasa por ella. */
export function partir(p: readonly Lugar[], c: Pick<CalleCambiada, 'puntos'>): { puntos: Lugar[]; adentro: boolean }[] | null {
  const L = largo(p), cortes = [0, L]; if (L < 0.01) return null;
  for (const [x, y] of [c.puntos[0], c.puntos[c.puntos.length - 1]]) { const s = sobre(p, x, y); if (s.d < 1 && s.t > 0.3 && s.t < L - 0.3) cortes.push(s.t); }
  cortes.sort((a, b) => a - b); const LC = largo(c.puntos), l: { puntos: Lugar[]; adentro: boolean }[] = [];
  for (let i = 0; i + 1 < cortes.length; i++) {
    const [a, b] = [cortes[i], cortes[i + 1]]; if (b - a < 0.01) continue; const en = (f: number) => tramo(p, a, a + (b - a) * f).at(-1)!;
    const adentro = [0.25, 0.5, 0.75].every((f) => { const s = sobre(c.puntos, ...en(f)); return s.d < 1 && s.t > -0.5 && s.t < LC + 0.5; }); l.push({ puntos: tramo(p, a, b), adentro }); // tres puntos: una que cruza solo la toca en uno
  }
  return l.some((q) => q.adentro) ? l : null;
}
const cerca = (p: readonly Lugar[], c: CalleCambiada) => { const m = (l: readonly Lugar[], o: 0 | 1, f: 'min' | 'max') => Math[f](...l.map((q) => q[o])); return ([0, 1] as const).every((o) => m(p, o, 'min') < m(c.puntos, o, 'max') + 2 && m(p, o, 'max') > m(c.puntos, o, 'min') - 2); };
const chato = (p: Lugar[]) => p.flat().map((v) => Math.round(v * 100) / 100);
/** La cuadra sin los cruces, que son de la otra calle. */
export const entreBocas = (c: CalleCambiada) => tramo(c.puntos, c.bocas[0], largo(c.puntos) - c.bocas[1]);

/** Un pedazo de la cuadra en partes de un solo ancho, para pintarlo. Cada una, apenas más ancha que lo justo: así no queda luz contra el cordón. */
function porAncho(puntos: Lugar[], c: CalleCambiada): { puntos: Lugar[]; ancho: number }[] {
  if (!c.nodos) return [{ puntos, ancho: c.ancho }]; const L = largo(puntos), n = Math.max(1, Math.ceil(L)), l: { de: number; ancho: number }[] = [];
  for (let i = 0; i < n; i++) { const p = tramo(puntos, 0, (L * (i + 0.5)) / n).at(-1)!, ancho = Math.ceil(anchoEn(c, sobre(c.puntos, ...p).t) * 5 - 0.01) / 5; if (l.at(-1)?.ancho !== ancho) l.push({ de: (L * i) / n, ancho }); }
  return l.map((q, i) => ({ puntos: tramo(puntos, q.de, l[i + 1]?.de ?? L + 1), ancho: q.ancho }));
}
/** Las calles del mapa con los cambios. Los pedazos nuevos van al final: así las demás conservan su número, y con él sus parches. */
export const conCalles = (m: Mundo, calles?: Calles): Mundo => partidas(m, calles).m;
/** Las rutas, que se ubican por número de calle y metros, sobre las calles ya partidas. */
export const rutasPartidas = (m: Mundo, d: DatosRutas, calles?: Calles): DatosRutas => partidas(m, calles, d).d!;
function partidas(m: Mundo, calles?: Calles, d?: DatosRutas): { m: Mundo; d?: DatosRutas } {
  if (!calles) return { m, d }; const vias = [...m.vias], tramos = d && { ...d.vias };
  for (const c of Object.values(calles)) for (let i = 0, n = vias.length; i < n; i++) {
    const v = vias[i], [tipo, , nombre, p, clase, puente] = v; if (tipo > 1 || nombre !== c.nombre) continue; const l = pares(p); if (!cerca(l, c)) continue; const q = partir(l, c)?.flatMap((o) => (o.adentro ? porAncho(o.puntos, c).map((x) => ({ ...x, adentro: true })) : [{ ...o, ancho: 0 }])); if (!q) continue;
    const nuevas = q.map(({ puntos, adentro, ancho }) => (adentro ? [c.tipo === 'ripio' ? 1 : 0, ancho, nombre, chato(porElMedio(puntos, c)), clase, puente] : [...v.slice(0, 3), chato(puntos), ...v.slice(4)]) as Mundo['vias'][number]);
    const saca = tramos?.[i]; if (tramos && saca) { // cada pedazo se queda con lo suyo, contado desde donde empieza
      let va = 0; delete tramos[i]; q.forEach(({ puntos }, j) => { const L = largo(puntos), l = saca.flatMap(([a, b]): [number, number][] => (Math.min(b, va + L) - Math.max(a, va) > 0.01 ? [[Math.max(a, va) - va, Math.min(b, va + L) - va]] : [])); if (l.length) tramos[j ? vias.length + j - 1 : i] = l; va += L; });
    }
    vias[i] = nuevas[0]; vias.push(...nuevas.slice(1));
  }
  return { m: { ...m, vias }, d: d && { ...d, vias: tramos! } };
}
/** Lo que calles.ts pinta encima del asfalto: el hormigón en tramos cortos, como `losas` de caminoPropio.ts, y el ripio de las cuadras del centro. */
export function pisosDe(calles: Calles = {}): Tablero[] {
  return Object.values(calles).flatMap((c): Tablero[] => {
    const l = entreBocas(c), sobra = c.era.cordon ? 0.6 : 0, nada = { ancho: [0, 0], talud: [0, 0], hormigon: 0, eje: [] } as Tablero['rampa']; if (l.length < 2) return [];
    if (c.tipo === 'ripio') return c.era.cordon && c.era.tipo !== 'ripio' ? porAncho(l, c).map((q) => ({ piso: [], rampa: nada, ripio: { ancho: q.ancho, puntos: chato(porElMedio(q.puntos, c)) } })) : [];
    if (c.tipo !== 'hormigon') return [];
    const L = largo(l), n = Math.ceil(L / 2), eje: Lugar[] = c.nodos || corrida(c) ? Array.from({ length: n + 1 }, (_, i) => (i ? tramo(l, 0, (L * i) / n).at(-1)! : l[0])) : l, fino = porElMedio(eje, c);
    return fino.slice(1).map(([x, y], i) => { const [a, b] = fino[i], d = Math.hypot(x - a, y - b) || 1, u = ((x - a) / d) * 0.2, v = ((y - b) / d) * 0.2; return { piso: [], rampa: { ...nada, eje: [a - u, b - v, 0, (a + x) / 2, (b + y) / 2, 0, x + u, y + v, 0], hormigon: anchoEn(c, sobre(c.puntos, (a + x) / 2, (b + y) / 2).t) + sobra } }; });
  });
}

/** Un contorno con puntos cada pocos metros cerca de lo que se corre, y corrido. */
export function contorno(a: number[], k: Correr, cerrado: boolean): number[] {
  const l = pares(a), xs = l.map((p) => p[0]), ys = l.map((p) => p[1]); if (!k.toca(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys))) return a;
  const n: number[] = []; for (let i = 0; i < l.length; i++) {
    n.push(...k.ir(l[i])); const b = l[(i + 1) % l.length]; if (!cerrado && i === l.length - 1) break; const [x, y] = l[i], d = Math.hypot(b[0] - x, b[1] - y), m = Math.ceil(d / 3);
    for (let j = 1; j < m; j++) { const p: Lugar = [x + ((b[0] - x) * j) / m, y + ((b[1] - y) * j) / m], q = k.ir(p); if (q !== p) n.push(...q); }
  }
  return n;
}
/** El índice con las manzanas, el hormigón y las bajadas donde quedaron. */
export function conIndice(d: IndiceChunks, calles?: Calles): IndiceChunks {
  if (!calles) return d; const k = correrDe(calles), lineas = (r: Record<string, number[][]>) => Object.fromEntries(Object.entries(r).map(([i, l]) => [i, l.map((p) => contorno(p, k, false))])); let hormigon = d.hormigon;
  for (const c of Object.values(calles)) hormigon = hormigon.flatMap((h) => { const p: Lugar[] = [[h[0], h[1]], [h[2], h[3]]], q = cerca(p, c) && partir(p, c); return q ? q.filter((o) => !o.adentro).map((o) => [...o.puntos[0], ...o.puntos[o.puntos.length - 1], h[4]]) : [h]; });
  return { ...d, hormigon, manzanas: d.manzanas.map((m) => contorno(m, k, true)), tierra: lineas(d.tierra), rampas: { ...d.rampas, lineas: lineas(d.rampas.lineas) } };
}

/**
 * Parte los triángulos largos donde el corrimiento no es parejo. Cada lado se parte mirando solo sus dos puntas, así dos triángulos vecinos lo parten
 * igual y no queda luz. `paso`: números por punto (los primeros tres, este, norte y altura). Sin nada que partir, la misma lista.
 */
export function afinar(l: number[], paso: number, k: Correr, ox: number, oy: number): number[] {
  type P = number[]; const sale: number[] = []; let partio = false; const flojo = (a: P, b: P) => {
    const u = b[0] - a[0], v = b[1] - a[1], L = Math.hypot(u, v); if (L < 1.5) return false; const A = k.ir([a[0] + ox, a[1] + oy]), B = k.ir([b[0] + ox, b[1] + oy]), n = Math.max(2, Math.ceil(L / 3));
    for (let i = 1; i < n; i++) { const f = i / n, q = k.ir([a[0] + u * f + ox, a[1] + v * f + oy]); if (Math.hypot(q[0] - A[0] - (B[0] - A[0]) * f, q[1] - A[1] - (B[1] - A[1]) * f) > 0.03) return true; } return false;
  }, medio = (a: P, b: P) => a.map((q, i) => (q + b[i]) / 2), junto = (a: P, b: P) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) < 1e-6;
  /** Una astilla de menos de 2 cm: no se parte más. Un pedazo de un lado parejo puede dar flojo aunque el lado entero no, y partirla no terminaba nunca. */
  const chata = (a: P, b: P, c: P) => Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) < 0.02 * Math.max(Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(c[0] - b[0], c[1] - b[1]), Math.hypot(a[0] - c[0], a[1] - c[1]));
  const tri = (a: P, b: P, c: P) => { const L = [[a, b], [b, c], [c, a]].map(([p, q]) => (flojo(p, q) ? Math.hypot(p[0] - q[0], p[1] - q[1]) : 0)), m = Math.max(...L); if (!m || chata(a, b, c)) return void sale.push(...a, ...b, ...c); partio = true; const [p, q, r] = m === L[0] ? [a, b, c] : m === L[1] ? [b, c, a] : [c, a, b], x = medio(p, q); tri(p, x, r); tri(x, q, r); };
  /** La cara del cordón, de abajo a arriba: se parte entera, para que cada pedazo siga teniendo su filo. */
  const cara = (a: P, b: P, B: P, A: P) => { if (!flojo(a, b)) return void sale.push(...a, ...b, ...B, ...a, ...B, ...A); partio = true; const x = medio(a, b), X = medio(A, B); cara(a, x, X, A); cara(x, b, B, X); };
  const en = (i: number) => l.slice(i, i + paso), T = 3 * paso;
  for (let i = 0; i < l.length; i += T) {
    const [a, b, c] = [en(i), en(i + paso), en(i + 2 * paso)], xs = [a[0], b[0], c[0]], ys = [a[1], b[1], c[1]]; if (!k.dobla(Math.min(...xs) + ox, Math.min(...ys) + oy, Math.max(...xs) + ox, Math.max(...ys) + oy)) { for (let j = 0; j < T; j++) sale.push(l[i + j]); continue; }
    if (i + 2 * T <= l.length && junto(b, c) && !junto(a, b)) { const [d, e, f] = [en(i + T), en(i + T + paso), en(i + T + 2 * paso)]; if (junto(a, d) && junto(c, e) && junto(a, f) && d[2] === a[2] && e[2] === c[2]) { cara(a, b, c, f); i += T; continue; } }
    tri(a, b, c);
  }
  return partio ? sale : l;
}

const hechas = new WeakMap<number[], { k: Correr; l: number[] }>(); // lo último corrido de cada lista: así un cambio de otra cosa no rehace el piso
/** El piso de un cuadrado corrido. `suelo`: la altura del terreno, para que lo corrido siga apoyado. Sin nada que correr, el mismo. */
export function correrPiso(d: DatosChunk, k: Correr, lado: number, suelo: (x: number, z: number) => number): DatosChunk {
  const [ox, oy] = d.origen; if (!k.toca(ox - 60, oy - lado - 60, ox + lado + 60, oy + 60)) return d; const fino = k.dobla(ox - 60, oy - lado - 60, ox + lado + 60, oy + 60);
  const lista = <L extends number[] | undefined>(l: L, paso: number): L => {
    if (!l?.length) return l; const ya = hechas.get(l); if (ya?.k === k) return ya.l as L; let n: number[] | null = null; const v = fino ? afinar(l, paso, k, ox, oy) : l;
    for (let i = 0; i < v.length; i += paso) { const p: Lugar = [v[i] + ox, v[i + 1] + oy], q = k.ir(p); if (q === p) continue; n ??= [...v]; n[i] = q[0] - ox; n[i + 1] = q[1] - oy; n[i + 2] = v[i + 2] + suelo(q[0], -q[1]) - suelo(p[0], -p[1]); }
    hechas.set(l, { k, l: n ?? l }); return (n ?? l) as L;
  };
  const veredas = d.veredas.map((v) => { const n = { ...v, v: lista(v.v, 3), ...(v.borde ? { borde: lista(v.borde, 4) } : {}), ...(v.tapa ? { tapa: lista(v.tapa, 3) } : {}) }; return n.v === v.v && n.borde === v.borde && n.tapa === v.tapa ? v : n; });
  const n: DatosChunk = { ...d, veredas: veredas.every((v, i) => v === d.veredas[i]) ? d.veredas : veredas, cordon: lista(d.cordon, 3), pasto: lista(d.pasto, 3), lote: lista(d.lote, 3), cebra: lista(d.cebra, 3), ...(d.umbria ? { umbria: lista(d.umbria, 3) } : {}) };
  if (d.calle?.cables.length) { const va = (x: number, y: number) => { const p: Lugar = [x + ox, y + oy], q = k.ir(p); return q === p ? [x, y] : [q[0] - ox, q[1] - oy]; }; n.calle = { ...d.calle, cables: d.calle.cables.map((c) => { const [a, b, e, f, ...r] = c as unknown as number[]; return [...va(a, b), ...va(e, f), ...r] as unknown as typeof c; }) }; }
  return n;
}
