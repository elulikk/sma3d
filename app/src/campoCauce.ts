import type { Lugar } from './ediciones';

/*
 * Un tramo de arroyo corrido o con otro ancho (editor). Va de un puente al siguiente: los puentes de calle no se mueven. Se
 * guarda cómo era, así no depende del orden de los datos, y lo que cambia en cada nodo; entre nodos se reparte suave.
 * Lo que está al costado acompaña y se va quedando quieto: a `aire` metros de la orilla ya no se mueve nada.
 */
/** `s`: metros desde el comienzo del tramo. `mueve`: metros al este y al norte. `k`: cuántas veces el ancho que tenía. `aire`: a la izquierda y a la derecha, aguas abajo. */
export interface NodoCauce { s: number; mueve: Lugar; k: number; aire: [number, number] }
/** `eje`: orilla izquierda y orilla derecha de cada estación, como en arroyos.json. */
export interface CauceCambiado { nombre: string; eje: [number, number, number, number][]; nodos: NodoCauce[]; /** Si se corrió el comienzo o el final: donde se une a otro, o donde llega al lago. */ puntas?: [Punta | null, Punta | null] }
export interface Punta { mueve: Lugar; aire: [number, number] }
export type Cauces = Record<string, CauceCambiado>;
export const ANCHO_K: [number, number] = [0.4, 3];

const mezcla = (a: number, b: number, f: number) => a + (b - a) * f;
/** Curva que pasa por los valores sin pasarse de ninguno. */
export function repartir(s: readonly number[], v: readonly number[]): (x: number) => number {
  const n = s.length, p = Array.from({ length: n - 1 }, (_, i) => (v[i + 1] - v[i]) / (s[i + 1] - s[i] || 1)), m = v.map((_, i) => (!i || i === n - 1 || p[i - 1] * p[i] <= 0 ? 0 : (2 * p[i - 1] * p[i]) / (p[i - 1] + p[i])));
  return (x) => {
    if (x <= s[0]) return v[0]; if (x >= s[n - 1]) return v[n - 1]; let i = 0; while (s[i + 1] < x) i++;
    const h = s[i + 1] - s[i], t = (x - s[i]) / h, u = 1 - t; return v[i] * (1 + 2 * t) * u * u + m[i] * h * t * u * u + v[i + 1] * t * t * (3 - 2 * t) - m[i + 1] * h * t * t * u;
  };
}
export const medioDe = (q: readonly number[]): Lugar => [(q[0] + q[2]) / 2, (q[1] + q[3]) / 2];
/** Metros desde el comienzo hasta cada estación, por el medio del cauce. */
export function metrosDe(eje: readonly (readonly number[])[]): number[] { const s = [0]; for (let i = 1; i < eje.length; i++) { const a = medioDe(eje[i - 1]), b = medioDe(eje[i]); s.push(s[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); } return s; }

export class CampoCauce {
  readonly s: number[]; readonly largo: number; /** Las orillas donde quedan, por estación. */ readonly es: [number, number, number, number][];
  readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number; readonly aires: [number, number][];
  constructor(readonly c: CauceCambiado) {
    const s = this.s = metrosDe(c.eje), L = this.largo = s[s.length - 1], l = [...c.nodos].filter((n) => n.s > 0.01 && n.s < L - 0.01).sort((a, b) => a.s - b.s), S = [0, ...l.map((n) => n.s), L], [P, Q] = c.puntas ?? [null, null], en = (f: (n: Punta) => number, punta: number) => repartir(S, [P ? f(P) : punta, ...l.map(f), Q ? f(Q) : punta]);
    const dx = en((n) => n.mueve[0], 0), dy = en((n) => n.mueve[1], 0), k = repartir(S, [1, ...l.map((n) => n.k), 1]), ai = en((n) => n.aire[0], l[0]?.aire[0] ?? 6), ad = en((n) => n.aire[1], l[0]?.aire[1] ?? 6);
    const antes = c.eje.map(medioDe), ahora = antes.map(([x, y], i): Lugar => [x + dx(s[i]), y + dy(s[i])]), rumbo = (p: Lugar[], i: number) => { const a = p[Math.max(0, i - 2)], b = p[Math.min(p.length - 1, i + 2)]; return Math.atan2(b[1] - a[1], b[0] - a[0]); };
    this.es = c.eje.map((q, i) => {
      const g = rumbo(ahora, i) - rumbo(antes, i), w = k(s[i]), [x, y] = ahora[i]; if (Math.abs(g) + Math.abs(w - 1) + Math.abs(x - antes[i][0]) + Math.abs(y - antes[i][1]) < 1e-9) return q;
      const co = Math.cos(g) * w, si = Math.sin(g) * w, u = q[0] - antes[i][0], v = q[1] - antes[i][1], a = u * co - v * si, b = u * si + v * co; return [x + a, y + b, x - a, y - b];
    });
    this.aires = s.map((q) => [Math.max(0.5, ai(q)), Math.max(0.5, ad(q))]); const m = Math.max(...this.aires.flat()), X = c.eje.flatMap((q) => [q[0], q[2]]), Y = c.eje.flatMap((q) => [q[1], q[3]]);
    this.x0 = Math.min(...X) - m; this.x1 = Math.max(...X) + m; this.y0 = Math.min(...Y) - m; this.y1 = Math.max(...Y) + m;
  }
  /** Dónde queda un punto del mapa. El mismo si no se mueve. */
  ir(p: Lugar): Lugar {
    const [x, y] = p; if (x < this.x0 || x > this.x1 || y < this.y0 || y > this.y1) return p; const { eje, puntas } = this.c; let k = -1, f = 0, d = Infinity, cabo = 0;
    for (let i = 0; i + 1 < eje.length; i++) {
      const a = medioDe(eje[i]), b = medioDe(eje[i + 1]), u = b[0] - a[0], v = b[1] - a[1], t = ((x - a[0]) * u + (y - a[1]) * v) / (u * u + v * v || 1); if (!i && t < 0 || i === eje.length - 2 && t > 1) { const e = t < 0 ? a : b; if (Math.hypot(e[0] - x, e[1] - y) < d) { d = Math.hypot(e[0] - x, e[1] - y); k = -1; cabo = t < 0 ? 0 : 1; } continue; }
      const q = Math.min(1, Math.max(0, t)), r = Math.hypot(a[0] + u * q - x, a[1] + v * q - y); if (r < d) { d = r; k = i; f = q; }
    }
    if (k < 0) { // más allá de la punta: acompaña y se va quedando quieto
      const o = puntas?.[cabo]; if (!o) return p; const i = cabo ? eje.length - 1 : 0, [a, b, c, e] = eje[i], u = c - a, v = e - b, t = Math.min(1, Math.max(0, ((x - a) * u + (y - b) * v) / (u * u + v * v || 1))), q = 1 - Math.hypot(a + u * t - x, b + v * t - y) / Math.min(...this.aires[i]); return q > 0 ? [x + o.mueve[0] * q, y + o.mueve[1] * q] : p;
    }
    const e = eje[k].map((v, j) => mezcla(v, eje[k + 1][j], f)), n = this.es[k].map((v, j) => mezcla(v, this.es[k + 1][j], f)); if (e.every((v, j) => Math.abs(v - n[j]) < 1e-6)) return p;
    const u = e[2] - e[0], v = e[3] - e[1], t = ((x - e[0]) * u + (y - e[1]) * v) / (u * u + v * v || 1), q = Math.min(1, Math.max(0, t)), bx = e[0] + u * q, by = e[1] + v * q, mx = mezcla(n[0], n[2], q) - bx, my = mezcla(n[1], n[3], q) - by;
    const lejos = t < 0 || t > 1 ? Math.hypot(x - bx, y - by) / mezcla(this.aires[k][t < 0 ? 0 : 1], this.aires[k + 1][t < 0 ? 0 : 1], f) : 0; if (lejos >= 1) return p; return [x + mx * (1 - lejos), y + my * (1 - lejos)];
  }
}
const campos = new WeakMap<CauceCambiado, CampoCauce>();
export function campoDe(c: CauceCambiado): CampoCauce { let q = campos.get(c); if (!q) campos.set(c, (q = new CampoCauce(c))); return q; }
