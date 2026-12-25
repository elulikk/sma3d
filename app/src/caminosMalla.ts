import * as T from 'three';
import { PARTES } from './caminos';
import { cola } from './cola';
import type { Relieve } from './relieve';

const LADO = 10; // celdas del relieve por baldosa: 200 m
const ALCANCE = 650, SUELTA = 760; // metros: más lejos, un corte de tres metros ya no se nota y queda el relieve común
const N = PARTES + 1, CUPO = LADO * LADO;

interface Baldosa { i: number; j: number; x: number; y: number; z: number; celdas: number[]; malla?: T.Mesh; /** Al oeste, este, norte y sur. */ tapas?: (T.Mesh | undefined)[] }

/**
 * Las celdas que corta un camino (ver caminos.ts), en triángulos de 1,25 m y solo cerca. Reemplazan a las del relieve común, que ahí se saca:
 * si quedara abajo, asomaría por el lado cavado. Se arman de a poco, sin pasarse de unos milisegundos por cuadro.
 */
export class CaminosMalla {
  readonly grupo = new T.Group();
  /** Lo que tardó el armado en el último cuadro, en ms (para medir). */
  armado = 0;
  private baldosas: Baldosa[] = [];
  private fila: Baldosa[] = []; private obra: { b: Baldosa; k: number; pos: Float32Array; corte: Int8Array } | null = null;
  private indice?: T.BufferAttribute; private pos = new T.Vector3(1e9, 0, 0);
  private g = new Float32Array((N + 2) * (N + 2));

  /** `cambio`: avisa qué celda (la de la esquina de la baldosa) cambió, para que el relieve común saque o vuelva a poner las suyas. */
  constructor(private r: Relieve, private material: T.Material, private cambio: (i: number, j: number) => void) {}

  /** Toma los cortes que tenga ahora el relieve. Con `tocadas`, solo rearma las baldosas de esas celdas, y las que se veían quedan listas en el momento. */
  rehacer(tocadas?: ReadonlySet<number>) {
    const { n: ancho } = this.r, de = (k: number) => Math.floor(k / ancho / LADO) * ancho + Math.floor((k % ancho) / LADO), sucias = tocadas && new Set([...tocadas].map(de)), viejas = this.por, veian: number[] = [];
    for (const b of this.baldosas) { const q = de(b.celdas[0]); if (sucias && !sucias.has(q)) continue; if (b.malla) veian.push(q); this.soltar(b); }
    this.obra = null; this.fila = []; this.baldosas = []; const cam = this.pos.clone(); this.pos.x = 1e9; this.por = new Map();
    const { r } = this, { n, paso } = r, cual = r.cortes?.cual; if (!cual) return;
    const m = new Map<number, Baldosa>();
    for (let k = 0; k < cual.length; k++) if (cual[k]) {
      const i = Math.floor((k % n) / LADO), j = Math.floor(k / n / LADO), q = j * n + i; let b = m.get(q);
      if (!b) m.set(q, (b = { i: i * LADO, j: j * LADO, x: r.x0 + (i + 0.5) * LADO * paso, y: r.h[k], z: r.z0 + (j + 0.5) * LADO * paso, celdas: [] }));
      b.celdas.push(k);
    }
    if (sucias) for (const [q, b] of viejas) if (!sucias.has(q)) m.set(q, b); // las demás siguen como estaban, ya armadas
    this.baldosas = [...m.values()]; this.por = m; if (!sucias) return;
    for (const q of sucias) { const b = m.get(q); if (!b || (!veian.includes(q) && Math.hypot(cam.x - b.x, cam.y - b.y, cam.z - b.z) > ALCANCE)) continue; const pos = new Float32Array(b.celdas.length * N * N * 3), corte = new Int8Array(b.celdas.length * N * N * 4); b.celdas.forEach((k, o) => this.celda(k, o, pos, corte)); this.poner(b, pos, corte); }
  }

  /** Baldosas que se están por armar alrededor. */
  get faltan() { return this.fila.length + +!!this.obra; }
  /** Si esa celda la dibuja una baldosa fina. */
  tapa(i: number, j: number) { return this.puestas.has(j * this.r.n + i); }
  private puestas = new Set<number>(); private por = new Map<number, Baldosa>();
  private vecina(b: Baldosa, l: number) { return this.por.get((b.j / LADO + [0, 0, -1, 1][l]) * this.r.n + b.i / LADO + [-1, 1, 0, 0][l]); }

  actualizar(cam: T.Vector3) {
    this.armado = 0; if (!this.baldosas.length) return;
    const lejania = (b: Baldosa) => Math.hypot(cam.x - b.x, cam.y - b.y, cam.z - b.z);
    if (this.pos.distanceToSquared(cam) > 400) {
      this.pos.copy(cam); this.fila = [];
      for (const b of this.baldosas) { const d = lejania(b); if (b.malla) { if (d > SUELTA) this.soltar(b); } else if (d < ALCANCE && b !== this.obra?.b) this.fila.push(b); }
      this.fila.sort((a, b) => lejania(b) - lejania(a)); // la más cercana, al final
      if (this.obra && lejania(this.obra.b) > SUELTA) this.obra = null;
    }
    if (!this.obra && !this.fila.length) return;
    const t0 = performance.now(), tope = cola.resto(this.fila.length > 12 ? 3 : 1); // recién llegado a un lugar, un poco más rápido
    // Lo que se pisa no espera: si se llegó de un salto, el relieve sin cortar taparía la vista
    const media = (LADO / 2) * this.r.paso + 10, encima = (b?: Baldosa) => !!b && Math.abs(cam.x - b.x) < media && Math.abs(cam.z - b.z) < media && Math.abs(cam.y - b.y) < 80;
    do {
      if (!this.obra) { const b = this.fila.pop(); if (!b) break; this.obra = { b, k: 0, pos: new Float32Array(b.celdas.length * N * N * 3), corte: new Int8Array(b.celdas.length * N * N * 4) }; }
      const o = this.obra; this.celda(o.b.celdas[o.k], o.k, o.pos, o.corte);
      if (++o.k === o.b.celdas.length) { this.poner(o.b, o.pos, o.corte); this.obra = null; }
    } while (performance.now() - t0 < tope || encima(this.obra?.b ?? this.fila[this.fila.length - 1]));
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
    b.tapas = [0, 1, 2, 3].map((l) => (this.vecina(b, l) ? this.tapar(b, l, pos) : undefined)); this.mirarTapas(b);
  }
  /** Pared entre el corte y la ladera sin cortar, en un lado de la baldosa: sin ella, mientras falta la vecina, por el escalón se vería el cielo. */
  private tapar(b: Baldosa, l: number, pos: Float32Array): T.Mesh | undefined {
    const { r } = this, v: number[] = [];
    b.celdas.forEach((k, c) => {
      if ([k % r.n - b.i, b.i + LADO - 1 - k % r.n, Math.floor(k / r.n) - b.j, b.j + LADO - 1 - Math.floor(k / r.n)][l]) return;
      const punto = (s: number) => { const q = (c * N * N + [s * N, s * N + PARTES, s, PARTES * N + s][l]) * 3; return [pos[q], pos[q + 1], pos[q + 2], r.base(pos[q], pos[q + 2])]; };
      for (let s = 0; s < PARTES; s++) {
        const [x, y, z, h] = punto(s), [X, Y, Z, H] = punto(s + 1); if (Math.max(Math.abs(y - h), Math.abs(Y - H)) < 0.05) continue;
        v.push(x, y, z, X, Y, Z, x, h, z, X, Y, Z, X, H, Z, x, h, z, X, Y, Z, x, y, z, x, h, z, X, H, Z, X, Y, Z, x, h, z); // de los dos lados
      }
    });
    if (!v.length) return undefined;
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.computeBoundingSphere();
    const m = new T.Mesh(g, this.material); m.receiveShadow = true; m.matrixAutoUpdate = false; m.renderOrder = 5; this.grupo.add(m); return m;
  }
  /** Las tapas de una baldosa y las de sus vecinas se ven solo mientras del otro lado no hay nada. */
  private mirarTapas(b: Baldosa) {
    for (let l = 0; l < 4; l++) { const q = this.vecina(b, l), suya = q?.tapas?.[l ^ 1], mia = b.tapas?.[l]; if (mia) mia.visible = !q!.malla; if (suya) suya.visible = !b.malla; }
  }
  private soltar(b: Baldosa) {
    if (!b.malla) return;
    this.grupo.remove(b.malla); b.malla.geometry.setIndex(null); b.malla.geometry.dispose(); b.malla = undefined; // el índice es de todas: se saca antes
    for (const m of b.tapas ?? []) if (m) { this.grupo.remove(m); m.geometry.dispose(); } b.tapas = undefined; this.mirarTapas(b);
    for (const k of b.celdas) this.puestas.delete(k); this.cambio(b.i, b.j);
  }

  /** Para mostrar o depurar. */
  cuenta() { const p = this.baldosas.filter((b) => b.malla); return { baldosas: p.length, de: this.baldosas.length, faltan: this.faltan, triangulos: p.reduce((s, b) => s + b.celdas.length * PARTES * PARTES * 2, 0) }; }
}

/** Una celda tras otra, con la misma diagonal que el relieve común. */
function indice() {
  const v = new Uint16Array(CUPO * PARTES * PARTES * 6); let o = 0;
  for (let c = 0; c < CUPO; c++) for (let j = 0; j < PARTES; j++) for (let i = 0; i < PARTES; i++) {
    const a = c * N * N + j * N + i; v[o++] = a; v[o++] = a + N; v[o++] = a + 1; v[o++] = a + 1; v[o++] = a + N; v[o++] = a + N + 1;
  }
  return new T.BufferAttribute(v, 1);
}
