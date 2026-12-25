import { Cortes, PARTES, type DatosCaminos } from './caminos';
import { Aplanado, Movido, celdasDe, type Corte, type Plano } from './planos';
import type { Piso } from './alzas';
import { ConIsla } from './isla';
import { Rampas, type Rampa } from './rampas';

export interface Lago { nombre: string; cota: number; area: number[][][] }
export interface Mundo {
  x0: number; y1: number; paso: number; n: number;
  lagos: Lago[]; rios: number[][][];
  vias: [tipo: number, ancho: number, nombre: string, puntos: number[], clase?: string, puente?: boolean][];
  lugares: [clase: 'cerro' | 'barrio', nombre: string, x: number, y: number, mayor: number][];
}

/** Abre terreno.z ya descomprimido (herramientas/comprimir-terreno.mjs): cada altura es la diferencia con lo que anuncian sus vecinas, primero los bytes bajos y después los altos. */
export function abrirAlturas(b: Uint8Array, n: number): Float32Array {
  const m = n * n, u = new Uint16Array(m), h = new Float32Array(m);
  if (b.length !== m * 2) throw new Error(`terreno.z: ${b.length} bytes, se esperaban ${m * 2}`);
  for (let k = 0; k < m; k++) {
    const z = b[k] | (b[k + m] << 8), izq = k % n ? u[k - 1] : 0, arr = k >= n ? u[k - n] : 0, dia = k % n && k >= n ? u[k - n - 1] : 0;
    u[k] = izq + arr - dia + ((z >> 1) ^ -(z & 1)); h[k] = u[k] / 20;
  }
  return h;
}

/** Alturas en grilla regular. `altura` sigue los mismos triángulos que se dibujan, para no flotar ni hundirse. */
export class Relieve {
  readonly x0: number; readonly z0: number; readonly lado: number;
  /** Todo lo que mueve el terreno: los caminos y, encima, los planos. */
  cortes?: Corte; private caminos?: Cortes; private planos: readonly Plano[] = []; private movido?: Movido;
  /** Lo que levantan los puentes de calle. */ rampas?: Rampas;
  constructor(readonly h: Float32Array, readonly n: number, readonly paso: number, x0: number, y1: number) {
    this.x0 = x0; this.z0 = -y1; this.lado = (n - 1) * paso;
  }
  /** La altura del modelo, sin los cortes de los caminos ni las rampas de los puentes. */
  base(x: number, z: number): number {
    const { n, h } = this, m = n - 1.001;
    const u = Math.min(m, Math.max(0, (x - this.x0) / this.paso)), v = Math.min(m, Math.max(0, (z - this.z0) / this.paso));
    const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * n + i;
    const no = h[k], ne = h[k + 1], so = h[k + n], se = h[k + n + 1];
    // Diagonal de NE a SO
    return a + b <= 1 ? no + a * (ne - no) + b * (so - no) : se + (1 - a) * (so - se) + (1 - b) * (ne - se);
  }
  altura(x: number, z: number): number { const y = this.rampas ? this.llano(x, z) + this.rampas.en(x, z) : this.llano(x, z); return this.alza ? this.alza(x, z, y) : y; }
  /** Cráteres y volcanes del modo dios: recibe la altura de siempre y devuelve la de ahora. */
  alza?: (x: number, z: number, y: number) => number;
  /** Con los cortes de los caminos, pero sin las rampas de los puentes. */
  llano(x: number, z: number): number {
    const c = this.cortada(x, z); if (!c) return this.base(x, z); const k = this.cortes!, b0 = this.base(x, z); if (k.fino?.(c, x, z, b0)) return k.exacta!(c, x, z, b0);
    // Los mismos triángulos chicos que dibuja caminosMalla.ts, con la misma diagonal
    const p = this.paso / PARTES, u = (x - this.x0) / p, v = (z - this.z0) / p, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
    const en = (i: number, j: number) => { const X = this.x0 + i * p, Z = this.z0 + j * p; return this.cortes!.en(c, X, Z, this.base(X, Z)); };
    const ne = en(i + 1, j), so = en(i, j + 1);
    if (a + b <= 1) { const no = en(i, j); return no + a * (ne - no) + b * (so - no); }
    const se = en(i + 1, j + 1); return se + (1 - a) * (so - se) + (1 - b) * (ne - se);
  }
  /** Número de celda cortada por un camino en ese punto, o 0. */
  cortada(x: number, z: number): number {
    if (!this.cortes) return 0;
    const i = Math.floor((x - this.x0) / this.paso), j = Math.floor((z - this.z0) / this.paso);
    return i < 0 || j < 0 || i > this.n - 2 || j > this.n - 2 ? 0 : this.cortes.cual[j * this.n + i];
  }
  /** Cuánto se apartó el terreno por un camino: 0 donde quedó igual, 1 donde el talud está pelado. */
  talud(x: number, z: number): number {
    const c = this.cortada(x, z); if (!c) return 0;
    this.cortes!.en(c, x, z, this.base(x, z)); return Math.abs(this.cortes!.tierra);
  }
  /** Corta la ladera en los caminos, para todo el que pregunte la altura; sin datos, vuelve a la del modelo. */
  cortar(d?: DatosCaminos) { this.caminos = d && new Cortes(this, d); this.aplanar(this.planos); }
  /** Pone a nivel esos pedazos de suelo, en lugar de los que hubiera (ver planos.ts). */
  aplanar(l: readonly Plano[]) { this.planos = l; this.movido = l.length ? new Movido(this, new Set(l.flatMap((p) => celdasDe(this, p)))) : undefined; const c = l.length ? new Aplanado(this, this.caminos, l) : this.caminos; this.cortes = this.isla ? new ConIsla(this, c) : c; }
  /** Le da su forma a La Islita y a sus playas (isla.ts). */
  conIsla() { this.isla = true; this.aplanar(this.planos); return this; } private isla = false;
  get conCaminos() { return !!this.caminos; }
  /** La altura con los caminos, sin los planos ni las rampas. */
  natural(x: number, z: number): number { const c = this.cortes; this.cortes = this.caminos; const h = this.llano(x, z); this.cortes = c; return h; }
  /** Suma las rampas de los puentes de calle (arroyos.json), para todo el que pregunte la altura. */
  levantar(l: Rampa[], huecos?: number[][][]) { this.rampas = new Rampas(this, l, huecos); }
  /** El piso de un cuadrado, que trae su altura puesta, apoyado en los planos y en los puentes. Si no hay nada ahí, devuelve el mismo. */
  piso<D extends Piso>(d: D): D { const q = this.movido ? this.movido.piso(d) : d; return this.rampas ? this.rampas.piso(q) : q; }
  adentro(x: number, z: number, margen = 0): boolean {
    return x > this.x0 + margen && z > this.z0 + margen && x < this.x0 + this.lado - margen && z < this.z0 + this.lado - margen;
  }
  /** Pendiente (dh/dx, dh/dz) promediada en `d` metros. */
  pendiente(x: number, z: number, d = 6): [number, number] {
    if (d > 2 && (this.cortada(x, z) || this.rampas?.en(x, z))) d = 2; // que el talud no cuente como cuesta del camino
    return [(this.altura(x + d, z) - this.altura(x - d, z)) / (2 * d), (this.altura(x, z + d) - this.altura(x, z - d)) / (2 * d)];
  }
}

export function dentroDe(anillos: number[][], x: number, y: number): boolean {
  let s = false;
  for (const a of anillos)
    for (let i = 0, j = a.length - 2; i < a.length; j = i, i += 2)
      if (a[i + 1] > y !== a[j + 1] > y && x < ((a[j] - a[i]) * (y - a[i + 1])) / (a[j + 1] - a[i + 1]) + a[i]) s = !s;
  return s;
}
/** Lo mismo para muchos polígonos y muchos puntos: los lados quedan repartidos en franjas de norte a sur, y cada punto mira solo la suya. */
export function enAlguno(poligonos: number[][][], franja = 8) {
  const filas = poligonos.map((anillos) => {
    const f = new Map<number, number[]>();
    for (const a of anillos) for (let i = 0, j = a.length - 2; i < a.length; j = i, i += 2) {
      const y0 = Math.min(a[i + 1], a[j + 1]), y1 = Math.max(a[i + 1], a[j + 1]);
      for (let k = Math.floor(y0 / franja); k <= Math.floor(y1 / franja); k++) { const l = f.get(k); l ? l.push(a[i], a[i + 1], a[j], a[j + 1]) : f.set(k, [a[i], a[i + 1], a[j], a[j + 1]]); }
    }
    return f;
  });
  return (x: number, y: number) => filas.some((f) => {
    const l = f.get(Math.floor(y / franja)); let s = false; if (!l) return false;
    for (let i = 0; i < l.length; i += 4) if (l[i + 1] > y !== l[i + 3] > y && x < ((l[i + 2] - l[i]) * (y - l[i + 1])) / (l[i + 3] - l[i + 1]) + l[i]) s = !s;
    return s;
  });
}

/** Cota del agua en un punto, o -Infinity si no hay lago. */
export function cotaAgua(lagos: Lago[], x: number, z: number): number {
  for (const l of lagos) for (const p of l.area) if (dentroDe(p, x, -z)) return l.cota;
  return -Infinity;
}

/** Si ese punto está bajo el Lácar. Mira primero la altura: buscar en el contorno del lago cuesta mucho más. */
export function bajoElLago(lagos: Lago[], r: Relieve, x: number, z: number): boolean {
  const y = r.altura(x, z); return y < 641 && cotaAgua(lagos, x, z) > y;
}

/** Punto más cercano sobre una calle asfaltada, mirando a lo largo de ella hacia el lago (oeste). */
export function calleCercana(m: Mundo, x: number, z: number) {
  let mejor = Infinity, r = { x, z, giro: Math.PI / 2 };
  for (const [tipo, ancho, , p] of m.vias) {
    if (tipo !== 0 || ancho < 5) continue;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const ax = p[i], az = -p[i + 1], dx = p[i + 2] - ax, dz = -p[i + 3] - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
      const d = Math.hypot(ax + dx * t - x, az + dz * t - z);
      if (d >= mejor) continue;
      mejor = d; const s = dx > 0 ? -1 : 1;
      r = { x: ax + dx * t, z: az + dz * t, giro: Math.atan2(-dx * s, -dz * s) };
    }
  }
  return r;
}
