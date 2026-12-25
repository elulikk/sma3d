import type { Corte } from './planos';
import { PARTES } from './caminos';
import type { Relieve } from './relieve';

// La Islita, en el lago Lácar, con el paso playo hasta su playa y la playa de al lado. Contornos de OpenStreetMap (55700314, 55700310, 562886266 y la
// costa de la relación 3343659), en (este, norte). Sin three.js, así se prueba solo. Supuestos hasta tener fotos: el alto de la loma, la piedra y lo hondo.
type P = [este: number, norte: number];
export const AGUA = 641;
export const ISLA: P[] = [[-3836.1, 363.5], [-3857.1, 367.9], [-3877.8, 373.7], [-3893.1, 377], [-3903, 371.1], [-3907.6, 360.9], [-3908.4, 353.8], [-3891.1, 345.2], [-3888.3, 335.4], [-3883.1, 327.9], [-3867.6, 326.2], [-3864.5, 333.5], [-3851.5, 331.6], [-3847, 327], [-3836.5, 334.4], [-3833, 342], [-3824.3, 355.1]];
/** La costa del pueblo, de norte a sur: la tierra queda a la izquierda del que la recorre. */
const COSTA: P[] = [[-4053.3, 723.9], [-4010.6, 704.1], [-3987.3, 703.1], [-3957.3, 680.1], [-3947, 660.8], [-3940.7, 623], [-3953.5, 591.1], [-3928.9, 546.4], [-3865.2, 478.6], [-3815.3, 446.1], [-3791.8, 418.1], [-3787.5, 365], [-3757.4, 332.2], [-3690.6, 317], [-3646.9, 258.9], [-3610.5, 227.1], [-3581.8, 193], [-3563.2, 174.5], [-3525.5, 152.8]];
export const PLAYAS: P[][] = [
  [[-3787.5, 365], [-3791.7, 416], [-3770.8, 416.2], [-3765, 379.1], [-3750.8, 360.8], [-3740.3, 347.3], [-3689.5, 334.8], [-3690.6, 317], [-3757.4, 332.2]],
  [[-3669.3, 288.7], [-3652.1, 291.8], [-3635.7, 292.7], [-3624.2, 286.8], [-3598.6, 267.2], [-3584.9, 237.2], [-3583.1, 215.8], [-3589, 201.6], [-3610.5, 227.1], [-3646.9, 258.9]],
];
/** Por dónde se cruza caminando con el lago bajo, y hasta dónde llega el agua. */
const PASO: [P, P] = [[-3828, 352], [-3784, 366]], VADO = 0.85;
/** Lo que se modela: este y norte mínimos y máximos. En el borde se funde con el terreno del mapa. */
export const ZONA = { x0: -3970, x1: -3560, y0: 170, y1: 470 };
const FUNDE = 25;

const suave = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const aTramo = (a: P, b: P, x: number, y: number) => { const u = b[0] - a[0], v = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * u + (y - a[1]) * v) / (u * u + v * v || 1))); return Math.hypot(a[0] + u * t - x, a[1] + v * t - y); };
/** Metros al borde de un contorno: positivo adentro. */
export function adentro(l: readonly P[], x: number, y: number): number {
  let d = Infinity, si = false;
  for (let i = 0, j = l.length - 1; i < l.length; j = i++) { const a = l[j], b = l[i]; d = Math.min(d, aTramo(a, b, x, y)); if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) si = !si; }
  return si ? d : -d;
}
const TIERRA: P[] = [...COSTA, [-3000, 152.8], [-3000, 723.9]];
/** Metros tierra adentro desde la costa del pueblo; negativo en el agua. */
export const enTierra = (x: number, y: number) => adentro(TIERRA, x, y);
/** De 0 a 1, cuánto manda una playa. */
export const enPlaya = (x: number, y: number) => Math.max(...PLAYAS.map((p) => suave(-7, 1, adentro(p, x, y))));
const enZona = (x: number, y: number) => x > ZONA.x0 && x < ZONA.x1 && y > ZONA.y0 && y < ZONA.y1;

/** Cómo queda el terreno en un punto donde el mapa lo tiene en `h`. */
export function forma(x: number, y: number, h: number): number {
  if (!enZona(x, y)) return h;
  const f = suave(0, FUNDE, Math.min(x - ZONA.x0, ZONA.x1 - x, y - ZONA.y0, ZONA.y1 - y)); if (!f) return h;
  const i = adentro(ISLA, x, y), t = enTierra(x, y), onda = Math.sin(x * 0.31 + y * 0.17) * Math.sin(y * 0.27 - x * 0.12); let sale: number;
  if (i > 0) { // la isla: canto de roca y una loma; hacia la playa, el canto se afloja
    const manso = suave(-3846, -3828, x); sale = AGUA + (1.25 - 0.7 * manso) * suave(0, 3 + 3 * manso, i) + 5.2 * suave(2, 21, i) + 0.35 * onda * suave(2, 8, i);
  } else if (t > 0) {
    const arena = AGUA + 0.075 * t + 0.04 * onda, resto = Math.max(h, AGUA + Math.min(3, 0.3 * t)), b = enPlaya(x, y) * (1 - suave(2.5, 10, resto - arena)); sale = resto + (Math.min(arena, Math.max(resto, arena)) - resto) * b;
  } else {
    const s = Math.min(-i, -t), hondo = AGUA - Math.min(6, 0.13 * s) - 0.05 * suave(0, 2, s), lejos = hondo + (Math.min(h, hondo) - hondo) * suave(10, 32, s), k = 1 - suave(9, 26, aTramo(...PASO, x, y));
    sale = lejos + (Math.max(lejos, AGUA - VADO + 0.12 * onda) - lejos) * k;
  }
  return h + (sale - h) * f;
}

/** Le suma esa forma a lo que ya corta el terreno (caminos y planos), en los mismos triángulos chicos. */
export class ConIsla implements Corte {
  readonly cual: Uint32Array; readonly celdas: number; influencia = 0; tierra = 0;
  private antes: number; private mias = new Set<number>();
  constructor(r: Relieve, private abajo: Corte | undefined) {
    this.cual = abajo ? abajo.cual.slice() : new Uint32Array(r.n * r.n); let celdas = (this.antes = abajo?.celdas ?? 0);
    const c = (v: number, o: number) => Math.floor((v - o) / r.paso);
    for (let j = c(-ZONA.y1, r.z0); j <= c(-ZONA.y0, r.z0); j++) for (let i = c(ZONA.x0, r.x0); i <= c(ZONA.x1, r.x0); i++) {
      if (i < 0 || j < 0 || i > r.n - 2 || j > r.n - 2) continue; let mueve = false;
      for (let v = 0; v <= PARTES && !mueve; v += 4) for (let u = 0; u <= PARTES && !mueve; u += 4) { const x = r.x0 + (i + u / PARTES) * r.paso, z = r.z0 + (j + v / PARTES) * r.paso, h = r.base(x, z); mueve = Math.abs(forma(x, -z, h) - h) > 1e-3; }
      if (mueve) this.mias.add((this.cual[j * r.n + i] ||= ++celdas));
    }
    this.celdas = celdas;
  }
  fino(c: number, x: number, z: number, base: number) { return !!this.abajo?.fino && c <= this.antes && this.abajo.fino(c, x, z, base); }
  exacta(c: number, x: number, z: number, base: number) { return this.mover(c, x, z, this.abajo!.exacta!(c, x, z, base)); }
  en(c: number, x: number, z: number, base: number) {
    this.influencia = this.tierra = 0; let y = base; const a = this.abajo;
    if (a && c <= this.antes) { y = a.en(c, x, z, base); this.influencia = a.influencia; this.tierra = a.tierra; }
    return this.mover(c, x, z, y);
  }
  private mover(c: number, x: number, z: number, y: number) {
    if (!this.mias.has(c)) return y; const h = forma(x, -z, y), m = Math.abs(h - y); if (m < 1e-4) return y;
    this.influencia = Math.max(this.influencia, suave(0.02, 0.2, m));
    const seco = h - AGUA, pelado = Math.max(1 - suave(0.9, 1.9, seco), enPlaya(x, -z) * (1 - suave(1.8, 3, seco))); this.tierra = Math.max(Math.abs(this.tierra), pelado); return h;
  }
}

/** Dónde no va un árbol: el agua, las playas y el canto de la isla. */
export function pelada(x: number, y: number): boolean {
  if (!enZona(x, y) || Math.min(x - ZONA.x0, ZONA.x1 - x, y - ZONA.y0, ZONA.y1 - y) < FUNDE) return false;
  const i = adentro(ISLA, x, y), t = enTierra(x, y); return i > 0 ? i < 2 : t < 1.5 || (t < 22 && enPlaya(x, y) > 0.35);
}
