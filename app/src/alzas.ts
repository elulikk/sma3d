/** Algo que sube o baja el suelo (los puentes, los planos de planos.ts): acomoda el piso que ya viene con su altura puesta. */
export abstract class Alzas {
  /** Metros que se mueve el suelo en un punto de la escena. */
  abstract en(x: number, z: number): number;
  /** Si un rectángulo de la escena puede moverse. */
  abstract toca(xa: number, za: number, xb: number, zb: number): boolean;
  protected hueco: (x: number, y: number) => boolean = () => false;

  /**
   * Levanta triángulos sueltos ya apoyados en el terreno: `v`, de a `por` números por vértice, los tres primeros (este, norte, altura) relativos a (ox, oy).
   * Los que caen en una rampa se parten hasta que siguen la curva; los demás quedan como estaban. Un borde compartido se parte igual de los dos lados.
   * Sobre el cauce no queda nada: contra la orilla se sigue partiendo hasta ORILLA.
   */
  subir(v: number[], por: number, ox: number, oy: number): number[] {
    const sale: number[] = []; let cambio = false;
    const partir = (a: number[], b: number[], c: number[]) => {
      const ab = Math.hypot(a[0] - b[0], a[1] - b[1]), bc = Math.hypot(b[0] - c[0], b[1] - c[1]), ca = Math.hypot(c[0] - a[0], c[1] - a[1]), l = Math.max(ab, bc, ca);
      const en = l < LADO ? +this.hueco(a[0] + ox, a[1] + oy) + +this.hueco(b[0] + ox, b[1] + oy) + +this.hueco(c[0] + ox, c[1] + oy) : 0;
      if (l < LADO && (en === 3 || (en && l < ORILLA && this.hueco((a[0] + b[0] + c[0]) / 3 + ox, (a[1] + b[1] + c[1]) / 3 + oy)))) return;
      if (l < ORILLA || (l < LADO && !en)) { for (const p of [a, b, c]) { const q = p.slice(); q[2] += this.en(p[0] + ox, -p[1] - oy); sale.push(...q); } return; }
      const medio = (p: number[], q: number[]) => p.map((x, i) => (x + q[i]) / 2);
      if (l === ab) { const m = medio(a, b); partir(a, m, c); partir(m, b, c); } else if (l === bc) { const m = medio(b, c); partir(a, b, m); partir(a, m, c); } else { const m = medio(c, a); partir(a, b, m); partir(m, b, c); }
    };
    for (let i = 0; i < v.length; i += por * 3) {
      const xs = [v[i], v[i + por], v[i + 2 * por]], ys = [v[i + 1], v[i + por + 1], v[i + 2 * por + 1]];
      if (!this.toca(Math.min(...xs) + ox, -Math.max(...ys) - oy, Math.max(...xs) + ox, -Math.min(...ys) - oy)) { for (let k = i; k < i + por * 3; k++) sale.push(v[k]); continue; }
      cambio = true; partir(v.slice(i, i + por), v.slice(i + por, i + 2 * por), v.slice(i + 2 * por, i + 3 * por));
    }
    return cambio ? sale : v;
  }
  /** El piso de un cuadrado (veredas, cordón, pasto, lotes y sendas) apoyado en las rampas. Si no hay ninguna, devuelve el mismo. */
  piso<D extends Piso>(d: D): D {
    const [ox, oy] = d.origen, todo = [...d.veredas.flatMap((s) => [s.v, s.borde, s.tapa]), ...CAPAS.map((c) => d[c])]; let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    todo.forEach((v, k) => { if (v) for (let i = 0, por = k < d.veredas.length * 3 && k % 3 === 1 ? 4 : 3; i < v.length; i += por) { x0 = Math.min(x0, v[i]); x1 = Math.max(x1, v[i]); y0 = Math.min(y0, v[i + 1]); y1 = Math.max(y1, v[i + 1]); } });
    if (!(x1 > x0) || !this.toca(x0 + ox, -y1 - oy, x1 + ox, -y0 - oy)) return d;
    const s = { ...d, veredas: d.veredas.map((q) => ({ ...q, v: this.subir(q.v, 3, ox, oy), ...(q.borde && { borde: this.subir(q.borde, 4, ox, oy) }), ...(q.tapa && { tapa: this.subir(q.tapa, 3, ox, oy) }) })) };
    for (const c of CAPAS) if (d[c]) (s as Piso)[c] = this.subir(d[c]!, 3, ox, oy);
    return s;
  }
  /** Lo mismo para un volumen lejano (x, y, z del mundo, con color y numerado). Los números de más van al final. */
  volumen(d: { pos: Float32Array; color: Float32Array; indice: Uint16Array }): typeof d {
    const { pos, color, indice } = d, v: number[] = [], quedan: number[] = [];
    for (let i = 0; i < indice.length; i += 3) {
      const t = [indice[i], indice[i + 1], indice[i + 2]], xs = t.map((k) => pos[k * 3]), zs = t.map((k) => pos[k * 3 + 2]);
      if (!this.toca(Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs))) { quedan.push(...t); continue; }
      for (const k of t) v.push(pos[k * 3], -pos[k * 3 + 2], pos[k * 3 + 1], color[k * 3], color[k * 3 + 1], color[k * 3 + 2]);
    }
    if (!v.length) return d;
    const n = pos.length / 3, u = this.subir(v, 6, 0, 0), P = [...pos], C = [...color];
    for (let i = 0; i < u.length; i += 6) { quedan.push(n + i / 6); P.push(u[i], u[i + 2], -u[i + 1]); C.push(u[i + 3], u[i + 4], u[i + 5]); }
    if (P.length / 3 > 65535) return d; // no entra en 16 bits: de lejos, mejor hundido que roto
    return { pos: Float32Array.from(P), color: Float32Array.from(C), indice: Uint16Array.from(quedan) };
  }
}
/** Metros: lado más largo de un triángulo apoyado en una rampa. */
const LADO = 0.9, ORILLA = 0.16;
const CAPAS = ['cordon', 'pasto', 'lote', 'cebra', 'umbria'] as const;
export type Piso = { origen: [number, number]; veredas: { v: number[]; borde?: number[]; tapa?: number[] }[]; cordon: number[]; pasto: number[]; lote: number[]; cebra: number[]; umbria?: number[] };
