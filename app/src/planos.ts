import { PARTES, type Cortes } from './caminos';
import { Alzas } from './alzas';
import type { Rampa } from './rampas';
import type { Relieve } from './relieve';

/** Un pedazo de suelo a nivel: rectángulos `[centro x, centro z, medio largo, medio fondo]` girados `giro` (de este a norte), todos a la altura `y`. */
export interface Plano { y: number; giro: number; rect: [number, number, number, number][] }
/** Lo que Relieve y caminosMalla.ts necesitan de un corte. */
export type Corte = Pick<Cortes, 'cual' | 'celdas' | 'en' | 'influencia' | 'tierra'> & Partial<Pick<Aplanado, 'fino' | 'exacta'>>;

/** Hasta este desnivel alcanza con el talud; de ahí en más, muro. */
export const TALUD = 1.2;
const MURO = 2.6, PARADO = 0.85, ALCANCE = 26; // alto máximo del muro, cuesta del talud y hasta dónde puede llegar, en metros
const suave = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Alto del muro para un desnivel. Crece de a poco, así no aparece de golpe. */
export const muroDe = (d: number) => Math.min(MURO, Math.max(0, (d - TALUD) * 1.5));

/** Metros desde un punto hasta el plano: 0 o menos, adentro. */
export function distancia(p: Plano, x: number, z: number): number {
  const c = Math.cos(p.giro), s = Math.sin(p.giro); let d = Infinity;
  for (const [cx, cz, a, b] of p.rect) { const u = Math.abs((x - cx) * c - (z - cz) * s) - a, v = Math.abs((x - cx) * s + (z - cz) * c) - b; d = Math.min(d, u > 0 && v > 0 ? Math.hypot(u, v) : Math.max(u, v)); }
  return d;
}
/** Dónde está el muro, en metros desde el plano. */
export const EJE_MURO = 0.79;
/** Hasta dónde llega la franja fina que une el muro con el terreno dibujado. */
const FRANJA = 5.2;
/**
 * Cómo queda el terreno `d` metros afuera de un plano a la altura `y`, si ahí estaba en `base`. Donde hay muro, salta justo en él.
 * `dibujo`: para la malla de 1,25 m, que no puede hacer ese salto: se retira del muro lo que mide un triángulo, así no lo tapa, y lo que falta lo pone `franja`.
 */
export function perfil(y: number, d: number, base: number, dibujo = false): number {
  const hueco = base - y, m0 = muroDe(Math.abs(hueco)), hay = Math.min(1, m0 / 0.5), eje = EJE_MURO * hay; if (d <= (dibujo ? hay * (hueco > 0 ? 2.7 : -1.2) : eje)) return y;
  const f = 1 - suave(ALCANCE * 0.7, ALCANCE, d), m = m0 + Math.max(0, d - eje) * PARADO, h = hueco > 0 ? Math.min(base, y + m) : Math.max(base, y - m);
  return base + (h - base) * f;
}
/** Metros desde un punto hasta donde empieza a subir un puente: 0 o menos, sobre la rampa o su talud. */
export function hastaRampa(l: readonly Rampa[], x: number, z: number): number {
  let d = Infinity; const y = -z;
  for (const { eje, ancho, talud } of l) for (let i = 0; i + 5 < eje.length; i += 3) {
    const dx = eje[i + 3] - eje[i], dy = eje[i + 4] - eje[i + 1], px = x - eje[i], py = y - eje[i + 1], t = Math.min(1, Math.max(0, (px * dx + py * dy) / (dx * dx + dy * dy || 1))), ox = px - dx * t, oy = py - dy * t, q = dx * oy - dy * ox > 0 ? 0 : 1; d = Math.min(d, Math.hypot(ox, oy) - ancho[q] - talud[q]);
  }
  return d;
}
/** La altura que deja parecido lo que se corta y lo que se rellena. */
export function alturaPareja(p: Omit<Plano, 'y'>, base: (x: number, z: number) => number): number {
  const c = Math.cos(p.giro), s = Math.sin(p.giro); let suma = 0, area = 0;
  for (const [cx, cz, a, b] of p.rect) { const n = Math.max(2, Math.ceil(a)), m = Math.max(2, Math.ceil(b)), w = (a * b) / (n * m); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const u = a * ((2 * i + 1) / n - 1), v = b * ((2 * j + 1) / m - 1); suma += base(cx + u * c + v * s, cz - u * s + v * c) * w; area += w; } }
  return Math.round((suma / area) * 100) / 100;
}

/** Los planos, encima de los cortes de los caminos si los hay. Donde no llega ninguno, no cambia nada ni cuesta. */
export class Aplanado implements Corte {
  readonly cual: Uint16Array; readonly celdas: number; influencia = 0; tierra = 0;
  private de: number[][] = []; private antes: number; private cerca: Rampa[][];
  constructor(r: Relieve, private caminos: Cortes | undefined, private planos: readonly Plano[]) {
    this.cerca = planos.map((p) => (r.rampas?.lista ?? []).filter((q) => q.eje.some((_, i) => !(i % 3) && distancia(p, q.eje[i], -q.eje[i + 1]) < ALCANCE + 40)));
    const { n } = r; this.cual = caminos ? caminos.cual.slice() : new Uint16Array(n * n); let celdas = this.antes = caminos?.celdas ?? 0;
    planos.forEach((p, q) => { for (const k of celdasDe(r, p)) { const c = (this.cual[k] ||= ++celdas); (this.de[c] ??= []).push(q); } });
    if (celdas > 65535) throw new Error('demasiadas celdas de terreno cambiadas'); this.celdas = celdas;
  }
  /** Si ahí el suelo no sigue la malla dibujada sino la franja del muro. */
  fino(c: number, x: number, z: number, base: number): boolean { return !!this.de[c]?.some((q) => { const p = this.planos[q]; return Math.abs(base - p.y) > TALUD && distancia(p, x, z) < FRANJA; }); }
  /** La altura de verdad, con el salto justo en el muro. `en` da la de la malla. */
  exacta(c: number, x: number, z: number, base: number) { return this.mover(c, x, z, base, false); }
  en(c: number, x: number, z: number, base: number) { return this.mover(c, x, z, base, true); }
  private mover(c: number, x: number, z: number, base: number, dibujo: boolean): number {
    this.influencia = this.tierra = 0; let y = base; const k = this.caminos;
    if (k && c <= this.antes) { y = k.en(c, x, z, base); this.influencia = k.influencia; this.tierra = k.tierra; }
    for (const q of this.de[c] ?? []) {
      const p = this.planos[q], d = distancia(p, x, z); if (d >= ALCANCE) continue;
      const libre = this.cerca[q].length ? suave(0.6, 4, hastaRampa(this.cerca[q], x, z)) : 1; if (!libre) continue; // el suelo de un puente no se toca
      const h = y + (perfil(p.y, d, y, dibujo) - y) * libre, mueve = Math.abs(h - y), sobre = d <= 0;
      this.influencia = Math.max(this.influencia, sobre ? 1 : suave(0.03, 0.3, mueve)); if (sobre) this.tierra = d < -1.4 ? 1 : 0.35; else if (mueve > 0.05) this.tierra = suave(0.08, 0.6, mueve) * 0.7 * (h > y ? -1 : 1); // el talud agarra algo de pasto
      y = h;
    }
    return y;
  }
}
/** La franja de suelo pegada a los muros, en cuadraditos de 35 cm: triángulos (x, y, z) sueltos. `base`: el terreno sin el plano. */
export function franja(p: Plano, base: (x: number, z: number) => number): number[] {
  const c = Math.cos(p.giro), s = Math.sin(p.giro), L = 0.35, v: number[] = [], hechos = new Set<string>(), [ox, oz] = p.rect[0];
  const caja = (u: number, w: number) => { const x = ox + u * c + w * s, z = oz - u * s + w * c; let d = Infinity; for (const [cx, cz, a, b] of p.rect) d = Math.min(d, Math.max(Math.abs((x - cx) * c - (z - cz) * s) - a, Math.abs((x - cx) * s + (z - cz) * c) - b)); return { x, z, d }; };
  for (const [cx, cz, a, b] of p.rect) {
    const u0 = (cx - ox) * c - (cz - oz) * s, w0 = (cx - ox) * s + (cz - oz) * c, i0 = Math.floor((u0 - a - FRANJA) / L), i1 = Math.ceil((u0 + a + FRANJA) / L), j0 = Math.floor((w0 - b - FRANJA) / L), j1 = Math.ceil((w0 + b + FRANJA) / L);
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
      const k = `${i}_${j}`; if (hechos.has(k)) continue; hechos.add(k); const m = caja((i + 0.5) * L, (j + 0.5) * L), alto = base(m.x, m.z) - p.y; if (m.d > FRANJA || m.d < -3.4 || Math.abs(alto) <= TALUD) continue;
      const afuera = m.d > EJE_MURO; if (alto > 0 !== afuera) continue; // arriba del corte, detrás del muro; en el relleno, adelante
      const q = [[i, j], [i, j + 1], [i + 1, j], [i + 1, j + 1]].map(([e, f]) => { const g = caja(e * L, f * L), d = distancia(p, g.x, g.z); return [g.x, 0.03 + (afuera ? perfil(p.y, Math.max(d, EJE_MURO + 0.001), base(g.x, g.z)) : p.y), g.z]; });
      for (const o of [0, 1, 2, 2, 1, 3]) v.push(...q[o]);
    }
  }
  return v;
}
/** Lo que un plano sube o baja, para el piso que ya trae su altura: veredas, cordones y pasto. */
export class Movido extends Alzas {
  constructor(private r: Relieve, private celdas: ReadonlySet<number>) { super(); }
  en(x: number, z: number) { return this.r.llano(x, z) - this.r.natural(x, z); }
  toca(xa: number, za: number, xb: number, zb: number) { const { x0, z0, n, paso } = this.r, f = (v: number) => Math.min(n - 2, Math.max(0, Math.floor(v / paso))); for (let j = f(za - z0); j <= f(zb - z0); j++) for (let i = f(xa - x0); i <= f(xb - x0); i++) if (this.celdas.has(j * n + i)) return true; return false; }
}
/** Las celdas del relieve que puede mover un plano. */
export function celdasDe(r: Relieve, p: Plano): number[] {
  const l: number[] = [], { n, paso } = r, cel = (v: number, o: number) => Math.min(n - 2, Math.max(0, Math.floor((v - o) / paso))), R = ALCANCE + Math.max(...p.rect.map((q) => Math.hypot(q[2], q[3]))), X = p.rect.map((q) => q[0]), Z = p.rect.map((q) => q[1]);
  for (let j = cel(Math.min(...Z) - R, r.z0); j <= cel(Math.max(...Z) + R, r.z0); j++) for (let i = cel(Math.min(...X) - R, r.x0); i <= cel(Math.max(...X) + R, r.x0); i++) {
    let toca = false; // solo si ahí el terreno se mueve de verdad: en lo plano, el talud termina enseguida
    for (let v = 0; v <= PARTES && !toca; v += 2) for (let u = 0; u <= PARTES && !toca; u += 2) { const x = r.x0 + (i + u / PARTES) * paso, z = r.z0 + (j + v / PARTES) * paso, d = distancia(p, x, z); toca = d <= 3 || (d < ALCANCE && Math.abs(perfil(p.y, d, r.base(x, z)) - r.base(x, z)) > 1e-4); }
    if (toca) l.push(j * n + i);
  }
  return l;
}
