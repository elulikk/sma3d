import * as T from 'three';
import { PARTES } from './caminos';
import type { Relieve } from './relieve';

const LADO = 10; // celdas del relieve por baldosa: 200 m
const ALCANCE = 650, SUELTA = 760; // metros: más lejos, un corte de tres metros ya no se nota y queda el relieve común
const N = PARTES + 1, CUPO = LADO * LADO;

interface Baldosa { i: number; j: number; x: number; y: number; z: number; celdas: number[]; malla?: T.Mesh }

/**
 * Las celdas que corta un camino (ver caminos.ts), en triángulos de 1,25 m y solo cerca. Reemplazan a las del relieve común, que ahí se saca:
 * si quedara abajo, asomaría por el lado cavado. Se arman de a poco, sin pasarse de unos milisegundos por cuadro.
 */
export class CaminosMalla {
  readonly grupo = new T.Group();
  /** Lo que tardó el armado en el último cuadro, en ms (para medir). */
  armado = 0;
  private baldosas: Baldosa[] = [];
  private faltan: Baldosa[] = []; private obra: { b: Baldosa; k: number; pos: Float32Array; corte: Int8Array } | null = null;
  private indice?: T.BufferAttribute; private pos = new T.Vector3(1e9, 0, 0);
  private g = new Float32Array((N + 2) * (N + 2));

  /** `cambio`: avisa qué celda (la de la esquina de la baldosa) cambió, para que el relieve común saque o vuelva a poner las suyas. */
  constructor(private r: Relieve, private material: T.Material, private cambio: (i: number, j: number) => void) {}

  /** Toma los cortes que tenga ahora el relieve. */
  rehacer() {
    for (const b of this.baldosas) this.soltar(b);
    this.obra = null; this.faltan = []; this.baldosas = []; this.pos.x = 1e9;
    const { r } = this, { n, paso } = r, cual = r.cortes?.cual; if (!cual) return;
    const m = new Map<number, Baldosa>();
    for (let k = 0; k < cual.length; k++) if (cual[k]) {
      const i = Math.floor((k % n) / LADO), j = Math.floor(k / n / LADO), q = j * n + i; let b = m.get(q);
      if (!b) m.set(q, (b = { i: i * LADO, j: j * LADO, x: r.x0 + (i + 0.5) * LADO * paso, y: r.h[k], z: r.z0 + (j + 0.5) * LADO * paso, celdas: [] }));
      b.celdas.push(k);
    }
    this.baldosas = [...m.values()];
  }

  /** Si esa celda la dibuja una baldosa fina. */
  tapa(i: number, j: number) { return this.puestas.has(j * this.r.n + i); }
  private puestas = new Set<number>();

  actualizar(cam: T.Vector3) {
    this.armado = 0; if (!this.baldosas.length) return;
    const lejania = (b: Baldosa) => Math.hypot(cam.x - b.x, cam.y - b.y, cam.z - b.z);
    if (this.pos.distanceToSquared(cam) > 400) {
      this.pos.copy(cam); this.faltan = [];
      for (const b of this.baldosas) { const d = lejania(b); if (b.malla) { if (d > SUELTA) this.soltar(b); } else if (d < ALCANCE && b !== this.obra?.b) this.faltan.push(b); }
      this.faltan.sort((a, b) => lejania(b) - lejania(a)); // la más cercana, al final
      if (this.obra && lejania(this.obra.b) > SUELTA) this.obra = null;
    }
    if (!this.obra && !this.faltan.length) return;
    const t0 = performance.now(), tope = this.faltan.length > 12 ? 3 : 1; // recién llegado a un lugar, un poco más rápido
    do {
      if (!this.obra) { const b = this.faltan.pop(); if (!b) break; this.obra = { b, k: 0, pos: new Float32Array(b.celdas.length * N * N * 3), corte: new Int8Array(b.celdas.length * N * N * 4) }; }
      const o = this.obra; this.celda(o.b.celdas[o.k], o.k, o.pos, o.corte);
      if (++o.k === o.b.celdas.length) { this.poner(o.b, o.pos, o.corte); this.obra = null; }
    } while (performance.now() - t0 < tope);
    this.armado = performance.now() - t0;
  }

  /** Alturas y normales de una celda. Se calcula un punto de más por lado, para que la luz no marque la junta. */
  private celda(k: number, orden: number, pos: Float32Array, corte: Int8Array) {
    const { r, g } = this, c = r.cortes!, n = c.cual[k], p = r.paso / PARTES, x0 = r.x0 + (k % r.n) * r.paso, z0 = r.z0 + Math.floor(k / r.n) * r.paso, M = N + 2;
    let o = orden * N * N;
    for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
      const x = x0 + (i - 1) * p, z = z0 + (j - 1) * p; g[j * M + i] = c.en(n, x, z, r.base(x, z));
      if (!i || !j || i > N || j > N) continue;
      pos[o * 3] = x; pos[o * 3 + 1] = g[j * M + i]; pos[o * 3 + 2] = z;
      corte[o * 4 + 1] = c.tierra * 127; corte[o * 4 + 3] = (1 - c.influencia) * 127; o++;
    }
    o = orden * N * N;
    for (let j = 1; j <= N; j++) for (let i = 1; i <= N; i++, o++) {
      const q = j * M + i, nx = (g[q - 1] - g[q + 1]) / (2 * p), nz = (g[q - M] - g[q + M]) / (2 * p), s = 127 / Math.hypot(nx, 1, nz);
      corte[o * 4] = nx * s; corte[o * 4 + 2] = nz * s;
    }
  }

  private poner(b: Baldosa, pos: Float32Array, corte: Int8Array) {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('corte', new T.BufferAttribute(corte, 4, true));
    g.setIndex((this.indice ??= indice())); g.setDrawRange(0, b.celdas.length * PARTES * PARTES * 6); g.computeBoundingSphere();
    b.malla = new T.Mesh(g, this.material); b.malla.receiveShadow = true; b.malla.matrixAutoUpdate = false; b.malla.renderOrder = 5; this.grupo.add(b.malla);
    for (const k of b.celdas) this.puestas.add(k); this.cambio(b.i, b.j);
  }
  private soltar(b: Baldosa) {
    if (!b.malla) return;
    this.grupo.remove(b.malla); b.malla.geometry.setIndex(null); b.malla.geometry.dispose(); b.malla = undefined; // el índice es de todas: se saca antes
    for (const k of b.celdas) this.puestas.delete(k); this.cambio(b.i, b.j);
  }

  /** Para mostrar o depurar. */
  cuenta() { const p = this.baldosas.filter((b) => b.malla); return { baldosas: p.length, de: this.baldosas.length, faltan: this.faltan.length + +!!this.obra, triangulos: p.reduce((s, b) => s + b.celdas.length * PARTES * PARTES * 2, 0) }; }
}

/** Una celda tras otra, con la misma diagonal que el relieve común. */
function indice() {
  const v = new Uint16Array(CUPO * PARTES * PARTES * 6); let o = 0;
  for (let c = 0; c < CUPO; c++) for (let j = 0; j < PARTES; j++) for (let i = 0; i < PARTES; i++) {
    const a = c * N * N + j * N + i; v[o++] = a; v[o++] = a + N; v[o++] = a + 1; v[o++] = a + 1; v[o++] = a + N; v[o++] = a + N + 1;
  }
  return new T.BufferAttribute(v, 1);
}
