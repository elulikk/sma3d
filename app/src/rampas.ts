import { Alzas } from './alzas';
import { enAlguno, type Relieve } from './relieve';

/**
 * Rampa de un puente de calle (herramientas/15_puentes.py): `eje`, ternas (este, norte, alzada en metros sobre el terreno);
 * `ancho`, metros a la izquierda y a la derecha del eje que suben parejos; `talud`, en cuántos más cae el costado;
 * `hormigon`, ancho de la calzada si también la rampa va en paños.
 */
export interface Rampa { eje: number[]; ancho: [number, number]; talud: [number, number]; hormigon?: number }

/** En cuántas partes se divide cada celda del relieve (20 m) donde hay una rampa: 62,5 cm. Es el doble de PARTES (caminos.ts), para que los triángulos calcen. */
export const PASOS = 32;
const N = PASOS + 1;
const suave = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Cuánto levanta una rampa el suelo en un punto (este, norte): la cuenta exacta, sin la grilla. */
export function alzada({ eje, ancho, talud }: Rampa, x: number, y: number): number {
  let mejor = Infinity, z = 0, lado = 0;
  for (let i = 0; i + 5 < eje.length; i += 3) {
    const dx = eje[i + 3] - eje[i], dy = eje[i + 4] - eje[i + 1], px = x - eje[i], py = y - eje[i + 1], t = Math.min(1, Math.max(0, (px * dx + py * dy) / (dx * dx + dy * dy || 1)));
    const ox = px - dx * t, oy = py - dy * t, d = Math.hypot(ox, oy);
    if (d < mejor) { mejor = d; z = eje[i + 2] + (eje[i + 5] - eje[i + 2]) * t; lado = dx * oy - dy * ox > 0 ? 0 : 1; }
  }
  return z * (1 - suave(0, talud[lado], mejor - ancho[lado]));
}

/**
 * Lo que suben los puentes de calle por encima del relieve. Sin three.js, así se prueba solo. Lo consulta `Relieve.altura`: con eso ya se apoya ahí
 * todo lo que pregunta la altura (quien camina, árboles, muebles, pasto). Lejos de los puentes es mirar un número.
 */
export class Rampas extends Alzas {
  /** Por celda del relieve, su número de celda levantada; 0 si no la toca ninguna rampa. */
  private cual: Uint8Array;
  /** Las celdas de cada rampa, y la alzada en los nudos de cada una. */
  readonly celdas: number[][] = [];
  private nudos: Float32Array[] = [new Float32Array(0)];

  /** `huecos`: los del cauce. La vereda que sale del tablero y queda sobre el agua se recorta en la orilla. */
  constructor(private r: Pick<Relieve, 'x0' | 'z0' | 'n' | 'paso'>, readonly lista: Rampa[], huecos: number[][][] = []) {
    super(); this.hueco = enAlguno(huecos);
    const { x0, z0, n, paso } = r; this.cual = new Uint8Array(n * n);
    for (const q of lista) {
      const m = Math.max(q.ancho[0] + q.talud[0], q.ancho[1] + q.talud[1]) + 1, es = q.eje.filter((_, i) => i % 3 === 0), ns = q.eje.filter((_, i) => i % 3 === 1), suyas: number[] = [];
      const i0 = Math.floor((Math.min(...es) - m - x0) / paso), i1 = Math.floor((Math.max(...es) + m - x0) / paso), j0 = Math.floor((-Math.max(...ns) - m - z0) / paso), j1 = Math.floor((-Math.min(...ns) + m - z0) / paso);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const v = new Float32Array(N * N); let hay = false;
        for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) { const z = alzada(q, x0 + (i + a / PASOS) * paso, -z0 - (j + b / PASOS) * paso); if (z > 0.002) { v[b * N + a] = z; hay = true; } }
        if (!hay) continue;
        const k = j * n + i; suyas.push(k); let c = this.cual[k];
        if (c) { const u = this.nudos[c]; for (let o = 0; o < v.length; o++) u[o] = Math.max(u[o], v[o]); continue; } // dos puentes en la misma celda
        c = this.nudos.push(v) - 1; if (c > 255) throw new Error('arroyos.json: demasiadas rampas'); this.cual[k] = c;
      }
      this.celdas.push(suyas);
    }
  }
  /** Alzada en los nudos de una celda del relieve (PASOS + 1 por lado, de norte a sur), o undefined. */
  de(k: number): Float32Array | undefined { return this.cual[k] ? this.nudos[this.cual[k]] : undefined; }
  /** Metros que sube el suelo en un punto de la escena. Sigue los mismos triángulos que dibuja rampasMalla.ts, con la diagonal del relieve. */
  en(x: number, z: number): number {
    const { x0, z0, n, paso } = this.r, u = (x - x0) / paso, w = (z - z0) / paso, i = Math.floor(u), j = Math.floor(w);
    if (!(i >= 0 && j >= 0 && i < n - 1 && j < n - 1)) return 0;
    const c = this.cual[j * n + i]; if (!c) return 0;
    const v = this.nudos[c], s = (u - i) * PASOS, t = (w - j) * PASOS, p = Math.floor(s), q = Math.floor(t), a = s - p, b = t - q, k = q * N + p, ne = v[k + 1], so = v[k + N];
    if (a + b <= 1) return v[k] + a * (ne - v[k]) + b * (so - v[k]);
    const se = v[k + N + 1]; return se + (1 - a) * (so - se) + (1 - b) * (ne - se);
  }
  /** Si un rectángulo de la escena toca alguna celda levantada. */
  toca(xa: number, za: number, xb: number, zb: number): boolean {
    const { x0, z0, n, paso } = this.r, f = (v: number) => Math.min(n - 2, Math.max(0, Math.floor(v / paso)));
    for (let j = f(za - z0); j <= f(zb - z0); j++) for (let i = f(xa - x0); i <= f(xb - x0); i++) if (this.cual[j * n + i]) return true;
    return false;
  }
}
