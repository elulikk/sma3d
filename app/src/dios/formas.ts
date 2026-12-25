/** Las cuentas del modo dios que no saben nada de three.js: se prueban solas. */

/** Un pedazo de terreno deformado: `h` metros de alto (volcán) o de hondo (cráter), y `g`, de 0 a 1, cuánto lleva hecho. */
export interface Alza { que: 'crater' | 'volcan'; x: number; z: number; r: number; h: number; g: number }
const suave = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export { suave };

/** Boca del volcán, como parte del radio. */
export const BOCA = 0.13;
/** Radio que ocupa ahora: el volcán se ensancha mientras crece. */
export const radioDe = (a: Alza) => (a.que === 'volcan' ? a.r * (0.3 + 0.7 * a.g) : a.r);
/** Cuánto sube (o baja) el suelo a `d` metros del centro, mirando hacia `ang`. En el borde, nada. */
export function perfil(a: Alza, d: number, ang = 0): number {
  const r = radioDe(a), q = d / r; if (q >= 1 || a.g <= 0) return 0;
  if (a.que === 'crater') {
    const borde = a.h * 0.22, t = q / 0.78; // pozo, y alrededor un anillo levantado
    return a.g * (t < 1 ? -a.h + (a.h + borde) * t * t : borde * (1 - suave(0.78, 1, q)));
  }
  const cono = (s: number) => (1 - s) ** 1.45, surcos = 1 + 0.16 * Math.sin(ang * 7 + 1.3 * Math.sin(ang * 3)) * q * (1 - q) * 4 * (0.6 + 0.4 * Math.sin(ang * 17));
  const h = q < BOCA ? cono(BOCA) - 0.1 * (1 - (q / BOCA) ** 2) : cono(q) * (1 + (surcos - 1) * suave(BOCA, BOCA * 2.5, q));
  return a.h * a.g * h;
}

/** Por dónde baja la lava: sigue la cuesta con algo de envión, y en lo llano se va frenando. Devuelve x, z, x, z… cada `paso` metros. */
export function trazarLava(alto: (x: number, z: number) => number, x: number, z: number, ang: number, largo: number, frena: (x: number, z: number) => boolean = () => false, paso = 6): number[] {
  const l = [x, z]; let dx = Math.cos(ang), dz = Math.sin(ang), llano = 0;
  for (let s = 0; s < largo; s += paso) {
    const e = 9, gx = (alto(x + e, z) - alto(x - e, z)) / (2 * e), gz = (alto(x, z + e) - alto(x, z - e)) / (2 * e), c = Math.hypot(gx, gz), w = Math.min(0.55, c * 2.2);
    if (c > 1e-4) { dx = dx * (1 - w) - (gx / c) * w; dz = dz * (1 - w) - (gz / c) * w; }
    const m = Math.sin(s * 0.021 + ang * 5) * 0.05, k = Math.hypot(dx, dz) || 1, ux = dx / k, uz = dz / k; dx = ux - uz * m; dz = uz + ux * m;
    x += dx * paso; z += dz * paso; l.push(x, z);
    llano = c < 0.035 ? llano + paso : Math.max(0, llano - paso); if (llano > 380 || frena(x, z)) break;
  }
  return l;
}

/** La ola: metros sobre el lago a `d` metros de donde nace, `t` segundos después. `alto`: el de la cresta. Igual que OLA_GLSL. */
export interface Ola { alto: number; vel: number; dura: number }
export function nivelOla(o: Ola, d: number, t: number): number {
  const q = o.vel * t - d; if (q <= 0) return 0;
  return o.alto * suave(0, 55, q) * (0.62 * Math.exp(-q / 2600) + 0.38 * Math.exp(-(((q - 62) / 52) ** 2))) * (1 - suave(o.dura, o.dura + 32, t)) / (1 + d / 9000);
}
export const OLA_GLSL = `uniform vec4 ola; // alto, velocidad, cuánto dura, ahora
  float olaNivel(float d){ float q = ola.y * ola.w - d; if (q <= 0.) return 0.; float c = (q - 62.) / 52.;
    return ola.x * smoothstep(0., 55., q) * (.62 * exp(-q / 2600.) + .38 * exp(-c * c)) * (1. - smoothstep(ola.z, ola.z + 32., ola.w)) / (1. + d / 9000.); }`;

/** Dónde toca el suelo un rayo, o null. `alto`: altura del piso o del agua. */
export function apuntar(alto: (x: number, z: number) => number, o: { x: number; y: number; z: number }, d: { x: number; y: number; z: number }, lejos = 14000): { x: number; y: number; z: number } | null {
  const abajo = (s: number) => o.y + d.y * s < alto(o.x + d.x * s, o.z + d.z * s); let a = 0, s = 0.5;
  while (s < lejos && !abajo(s)) { a = s; s += Math.max(0.5, s * 0.012); }
  if (s >= lejos) return null;
  for (let i = 0; i < 14; i++) { const m = (a + s) / 2; if (abajo(m)) s = m; else a = m; }
  const x = o.x + d.x * s, z = o.z + d.z * s; return { x, y: alto(x, z), z };
}

/** Lo destruido, por celdas de 4 m, para saber sin mirar la placa si ahí queda algo en pie. */
export class Celdas {
  private s = new Set<number>();
  private n(i: number, j: number) { return (i + 8192) * 32768 + j + 8192; }
  tiene(x: number, z: number) { return this.s.size > 0 && this.s.has(this.n(Math.floor(x / 4), Math.floor(z / 4))); }
  circulo(x: number, z: number, r: number) {
    for (let i = Math.floor((x - r) / 4); i <= (x + r) / 4; i++) for (let j = Math.floor((z - r) / 4); j <= (z + r) / 4; j++) if (Math.hypot(i * 4 + 2 - x, j * 4 + 2 - z) < r + 1) this.s.add(this.n(i, j));
  }
  punto(x: number, z: number) { this.s.add(this.n(Math.floor(x / 4), Math.floor(z / 4))); }
  borrar() { this.s.clear(); }
  get cuantas() { return this.s.size; }
}
