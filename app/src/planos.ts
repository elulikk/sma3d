import { PARTES, type Cortes } from './caminos';
import type { Relieve } from './relieve';

/** Un pedazo de suelo a nivel: rectángulos `[centro x, centro z, medio largo, medio fondo]` girados `giro` (de este a norte), todos a la altura `y`. */
export interface Plano { y: number; giro: number; rect: [number, number, number, number][] }
/** Lo que Relieve y caminosMalla.ts necesitan de un corte. */
export type Corte = Pick<Cortes, 'cual' | 'celdas' | 'en' | 'influencia' | 'tierra'>;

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
/** Cómo queda el terreno `d` metros afuera de un plano a la altura `y`, si ahí estaba en `base`. */
export function perfil(y: number, d: number, base: number): number {
  if (d <= 0) return y; const f = 1 - suave(ALCANCE * 0.7, ALCANCE, d), hueco = base - y, m = muroDe(Math.abs(hueco)) + d * PARADO, h = hueco > 0 ? Math.min(base, y + m) : Math.max(base, y - m);
  return base + (h - base) * f;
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
  private de: number[][] = []; private antes: number;
  constructor(r: Relieve, private caminos: Cortes | undefined, private planos: readonly Plano[]) {
    const { n } = r; this.cual = caminos ? caminos.cual.slice() : new Uint16Array(n * n); let celdas = this.antes = caminos?.celdas ?? 0;
    planos.forEach((p, q) => { for (const k of celdasDe(r, p)) { const c = (this.cual[k] ||= ++celdas); (this.de[c] ??= []).push(q); } });
    if (celdas > 65535) throw new Error('demasiadas celdas de terreno cambiadas'); this.celdas = celdas;
  }
  en(c: number, x: number, z: number, base: number): number {
    this.influencia = this.tierra = 0; let y = base; const k = this.caminos;
    if (k && c <= this.antes) { y = k.en(c, x, z, base); this.influencia = k.influencia; this.tierra = k.tierra; }
    for (const q of this.de[c] ?? []) {
      const p = this.planos[q], d = distancia(p, x, z); if (d >= ALCANCE) continue;
      const h = perfil(p.y, d, y), mueve = Math.abs(h - y), sobre = d <= 0;
      this.influencia = Math.max(this.influencia, sobre ? 1 : suave(0.03, 0.3, mueve)); if (sobre) this.tierra = d < -1.4 ? 1 : 0.35; else if (mueve > 0.05) this.tierra = suave(0.08, 0.6, mueve) * 0.7 * (h > y ? -1 : 1); // el talud agarra algo de pasto
      y = h;
    }
    return y;
  }
}
/** Las celdas del relieve que puede mover un plano. */
export function celdasDe(r: Relieve, p: Plano): number[] {
  const l: number[] = [], { n, paso } = r, cel = (v: number, o: number) => Math.min(n - 2, Math.max(0, Math.floor((v - o) / paso))), R = ALCANCE + Math.max(...p.rect.map((q) => Math.hypot(q[2], q[3]))), X = p.rect.map((q) => q[0]), Z = p.rect.map((q) => q[1]);
  for (let j = cel(Math.min(...Z) - R, r.z0); j <= cel(Math.max(...Z) + R, r.z0); j++) for (let i = cel(Math.min(...X) - R, r.x0); i <= cel(Math.max(...X) + R, r.x0); i++) {
    let toca = false; // solo si ahí el terreno se mueve de verdad: en lo plano, el talud termina enseguida
    for (let v = 0; v <= PARTES && !toca; v += 2) for (let u = 0; u <= PARTES && !toca; u += 2) { const x = r.x0 + (i + u / PARTES) * paso, z = r.z0 + (j + v / PARTES) * paso, d = distancia(p, x, z); toca = d <= 1.8 || (d < ALCANCE && Math.abs(perfil(p.y, d, r.base(x, z)) - r.base(x, z)) > 1e-4); }
    if (toca) l.push(j * n + i);
  }
  return l;
}
