import * as T from 'three';

/*
 * Tela simulada: una grilla de puntos que cuelga de los que están fijos, no se estira, pesa, la empuja el aire y no se mete en el cuerpo. Las posiciones son
 * respecto del que la lleva puesta, así da igual a qué velocidad vaya: el movimiento le llega como viento y como tirón al acelerar.
 */
export interface Bulto { a: T.Vector3; b: T.Vector3; r: number }
const PASO = 1 / 100, VUELTAS = 5, MAXIMO = 5; // segundos por paso, repasos para que no se estire, pasos por cuadro

export class Tela {
  readonly pos: Float32Array; readonly malla: T.Mesh<T.BufferGeometry, T.Material>;
  private antes: Float32Array; private fijo: Uint8Array; private sale: Float32Array; private llega: Float32Array; private une: Uint16Array; private mide: Float32Array; private cuelga: Float32Array; private resto = 0; private t = 0;

  /** Un tubo de `cols` puntos por vuelta y `filas` de arriba a abajo. `forma` da cada punto en reposo; `fija`, cuáles van sujetos (se mueven con `sujetar`). */
  constructor(readonly cols: number, readonly filas: number, forma: (c: number, f: number, en: T.Vector3) => void, fija: (c: number, f: number) => boolean, material: T.Material) {
    const n = cols * filas, v = new T.Vector3(), une: number[] = [], mide: number[] = [], idx: number[] = [];
    this.pos = new Float32Array(n * 3); this.fijo = new Uint8Array(n);
    for (let f = 0; f < filas; f++) for (let c = 0; c < cols; c++) { forma(c, f, v); v.toArray(this.pos, (f * cols + c) * 3); this.fijo[f * cols + c] = +fija(c, f); }
    this.antes = this.pos.slice(); this.sale = this.pos.slice(); this.llega = this.pos.slice();
    const unir = (a: number, b: number) => { une.push(a, b); mide.push(Math.hypot(...[0, 1, 2].map((k) => this.pos[a * 3 + k] - this.pos[b * 3 + k]))); };
    const en = (c: number, f: number) => f * cols + ((c + cols) % cols);
    for (let f = 0; f < filas; f++) for (let c = 0; c < cols; c++) {
      if (f + 1 < filas) { unir(en(c, f), en(c, f + 1)); unir(en(c, f), en(c + 1, f + 1)); unir(en(c + 1, f), en(c, f + 1)); idx.push(en(c, f), en(c, f + 1), en(c + 1, f), en(c + 1, f), en(c, f + 1), en(c + 1, f + 1)); }
      if (f) unir(en(c, f), en(c + 1, f));
    }
    this.cuelga = new Float32Array(n); for (let i = cols; i < n; i++) this.cuelga[i] = this.cuelga[i - cols] + Math.hypot(...[0, 1, 2].map((k) => this.pos[i * 3 + k] - this.pos[(i - cols) * 3 + k]));
    this.une = new Uint16Array(une); this.mide = new Float32Array(mide);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(this.pos, 3).setUsage(T.DynamicDrawUsage)); g.setIndex(idx); g.computeVertexNormals();
    this.malla = new T.Mesh(g, material); this.malla.frustumCulled = false;
  }
  /** Adónde tiene que estar un punto sujeto al final de este cuadro. */
  sujetar(c: number, f: number, p: T.Vector3) { p.toArray(this.llega, (f * this.cols + c) * 3); }
  /** `aire`: viento que siente, en m/s; `tiron`: aceleración que lo empuja (la contraria a la del cuerpo). */
  paso(dt: number, aire: T.Vector3, tiron: T.Vector3, bultos: readonly Bulto[]) {
    const { pos, antes, fijo, sale, llega, cols, filas } = this, n = cols * filas;
    for (let i = 0; i < n; i++) if (fijo[i]) for (let k = 0; k < 3; k++) sale[i * 3 + k] = pos[i * 3 + k];
    this.resto += Math.min(dt, 0.05); const pasos = Math.min(MAXIMO, Math.floor(this.resto / PASO)); this.resto -= pasos * PASO; if (this.resto > PASO) this.resto = 0;
    for (let s = 1; s <= pasos; s++) {
      this.t += PASO; this.empujar(aire, tiron);
      for (let i = 0; i < n; i++) if (fijo[i]) for (let k = 0, q = i * 3; k < 3; k++, q++) antes[q] = pos[q] = sale[q] + ((llega[q] - sale[q]) * s) / pasos;
      for (let v = 0; v < VUELTAS; v++) { this.atar(); this.ajustar(); if (v % 2 === 0) this.chocar(bultos); }
    }
    const g = this.malla.geometry; g.getAttribute('position').needsUpdate = true; g.computeVertexNormals();
  }
  private empujar(aire: T.Vector3, tiron: T.Vector3) {
    const { pos, antes, fijo, cols, filas, t } = this, h = PASO, v = aire.length();
    for (let f = 0; f < filas; f++) for (let c = 0; c < cols; c++) {
      const i = f * cols + c; if (fijo[i]) continue;
      const q = i * 3, l = (f * cols + ((c + cols - 1) % cols)) * 3, r = (f * cols + ((c + 1) % cols)) * 3, u = q - cols * 3, d = f + 1 < filas ? q + cols * 3 : q;
      // Para dónde mira la tela en ese punto
      const ax = pos[r] - pos[l], ay = pos[r + 1] - pos[l + 1], az = pos[r + 2] - pos[l + 2], bx = pos[d] - pos[u], by = pos[d + 1] - pos[u + 1], bz = pos[d + 2] - pos[u + 2];
      let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const m = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= m; ny /= m; nz /= m;
      const vx = (pos[q] - antes[q]) / h, vy = (pos[q + 1] - antes[q + 1]) / h, vz = (pos[q + 2] - antes[q + 2]) / h;
      // Ondas que bajan por la tela, más rápidas cuanto más viento: es lo que la hace flamear
      const ola = Math.sin(t * (3 + v * 0.55) - f * 0.85 + c * 1.3) + 0.6 * Math.sin(t * (5.3 + v * 0.8) - f * 1.5 - c * 2.1), fl = (0.25 + v * 0.16) * ola;
      const wx = aire.x - vx, wy = aire.y - vy, wz = aire.z - vz, p = (wx * nx + wy * ny + wz * nz) * 2.6 + fl * 2.2;
      const fx = nx * p + wx * 0.55 + tiron.x, fy = ny * p + wy * 0.55 + tiron.y - 8.5, fz = nz * p + wz * 0.55 + tiron.z;
      const mx = (pos[q] - antes[q]) * 0.992 + fx * h * h, my = (pos[q + 1] - antes[q + 1]) * 0.992 + fy * h * h, mz = (pos[q + 2] - antes[q + 2]) * 0.992 + fz * h * h;
      const largo = Math.sqrt(mx * mx + my * my + mz * mz), corta = largo > 0.08 ? 0.08 / largo : 1; // nunca más de 8 m/s respecto del cuerpo: así no lo atraviesa
      antes[q] = pos[q]; antes[q + 1] = pos[q + 1]; antes[q + 2] = pos[q + 2]; pos[q] += mx * corta; pos[q + 1] += my * corta; pos[q + 2] += mz * corta;
    }
  }
  private ajustar() {
    const { pos, fijo, une, mide } = this;
    for (let e = 0; e < mide.length; e++) {
      const i = une[e * 2], j = une[e * 2 + 1], a = i * 3, b = j * 3, pi = fijo[i] ? 0 : 1, pj = fijo[j] ? 0 : 1; if (!(pi + pj)) continue;
      const dx = pos[b] - pos[a], dy = pos[b + 1] - pos[a + 1], dz = pos[b + 2] - pos[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, floja = d < mide[e] ? 0.35 : 1; // se arruga fácil, no se estira
      const k = ((d - mide[e]) / d / (pi + pj)) * floja;
      pos[a] += dx * k * pi; pos[a + 1] += dy * k * pi; pos[a + 2] += dz * k * pi; pos[b] -= dx * k * pj; pos[b + 1] -= dy * k * pj; pos[b + 2] -= dz * k * pj;
    }
  }
  /** Ningún punto se aleja de donde cuelga más que el largo de la tela: con esto no se estira ni con el tirón más fuerte. */
  private atar() {
    const { pos, fijo, cuelga, cols } = this;
    for (let i = cols; i < fijo.length; i++) {
      if (fijo[i]) continue; const q = i * 3, p = (i % cols) * 3, dx = pos[q] - pos[p], dy = pos[q + 1] - pos[p + 1], dz = pos[q + 2] - pos[p + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz), m = cuelga[i] * 1.03; if (d <= m) continue;
      const s = m / d; pos[q] = pos[p] + dx * s; pos[q + 1] = pos[p + 1] + dy * s; pos[q + 2] = pos[p + 2] + dz * s;
    }
  }
  private chocar(bultos: readonly Bulto[]) {
    const { pos, antes, fijo } = this;
    for (const { a, b, r } of bultos) {
      const ex = b.x - a.x, ey = b.y - a.y, ez = b.z - a.z, l = ex * ex + ey * ey + ez * ez || 1e-9;
      for (let i = 0; i < fijo.length; i++) {
        if (fijo[i]) continue; const q = i * 3, k = Math.min(1, Math.max(0, ((pos[q] - a.x) * ex + (pos[q + 1] - a.y) * ey + (pos[q + 2] - a.z) * ez) / l));
        const dx = pos[q] - a.x - ex * k, dy = pos[q + 1] - a.y - ey * k, dz = pos[q + 2] - a.z - ez * k, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d >= r || d < 1e-6) continue;
        const s = r / d - 1; pos[q] += dx * s; pos[q + 1] += dy * s; pos[q + 2] += dz * s;
        for (let m = 0; m < 3; m++) antes[q + m] += (pos[q + m] - antes[q + m]) * 0.3; // roza
      }
    }
  }
}
