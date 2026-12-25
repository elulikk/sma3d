import * as T from 'three';
import { Fluido } from './fluido';

const CELDAS = matchMedia('(pointer:coarse)').matches ? 200 : 320, FILAS = 8, VUELTA = 9; // segundos que dura cada tanda del dibujo
/** La lava de un volcán: el fluido y su malla. Solo se dibujan los cuadros por donde pasó. */
export class Lava {
  readonly f: Fluido; readonly malla: T.Mesh<T.BufferGeometry, T.Material>; private pos: T.BufferAttribute; private dato: T.BufferAttribute; private viaje: T.BufferAttribute; private va: Float32Array; private fase = 0; private cuesta: T.BufferAttribute; private indice: T.BufferAttribute; private puesto: Uint8Array; private cuantos = 0; private vistas = 0; private fila = 0; private debe = 0; private desdeDibujo = 0;
  /** `r`: radio del volcán. */
  constructor(x: number, z: number, r: number, private alto: (x: number, z: number) => number, private agua: (x: number, z: number) => number, m: T.ShaderMaterial) {
    const n = CELDAS, lado = (r / 36) * (320 / n) ** 0.7, f = (this.f = new Fluido(x - ((n - 1) / 2) * lado, z - ((n - 1) / 2) * lado, n, lado)), g = new T.BufferGeometry(), propio = m.clone() as T.ShaderMaterial, nuevo = (de: number) => new T.BufferAttribute(new Float32Array(n * n * de), de).setUsage(T.DynamicDrawUsage);
    for (const k of Object.keys(m.uniforms)) if (k !== 'fase') propio.uniforms[k] = m.uniforms[k]; // la luz de la hora es la misma para todas
    this.pos = nuevo(3); this.dato = nuevo(2); this.viaje = nuevo(4); this.va = new Float32Array(n * n * 4); this.cuesta = nuevo(2); this.indice = new T.BufferAttribute(new Uint32Array((n - 1) * (n - 1) * 6), 1).setUsage(T.DynamicDrawUsage); this.puesto = new Uint8Array(n * n); for (let k = 0; k < n * n; k++) this.pos.setXYZ(k, f.x(k), 0, f.z(k));
    g.setAttribute('position', this.pos); g.setAttribute('dato', this.dato); g.setAttribute('viaje', this.viaje); g.setAttribute('cuesta', this.cuesta); g.setIndex(this.indice); g.setDrawRange(0, 0); this.malla = new T.Mesh(g, propio); this.malla.frustumCulled = false; this.malla.renderOrder = 5.5;
  }
  private apoyar(k: number) { const x = this.f.x(k), z = this.f.z(k); this.f.apoyar(k, this.alto(x, z) + 0.35 * Math.sin(k * 127.1) * Math.sin(k * 0.731), this.agua(x, z)); this.pos.setY(k, this.f.base[k]); } // apenas desparejo: así se abre en lenguas
  /** Mientras el volcán crece va midiendo el terreno, de a pocas filas para no frenar. */
  medir(todo = false) { const { n } = this.f; for (let q = 0; this.fila < n && (todo || q < FILAS); q++, this.fila++) for (let i = 0; i < n; i++) this.apoyar(this.fila * n + i); }
  /** El terreno cambió ahí: saca la lava y vuelve a medir. */
  remover(x: number, z: number, r: number) { const l = [...this.f.en(x, z, r)]; for (const k of l) this.f.apoyar(k, this.f.base[k]); for (const k of l) this.apoyar(k); this.desdeDibujo = 1; }

  /** `echa`: metros cúbicos por segundo de cada boca. */
  paso(dt: number, bocas: readonly { x: number; z: number }[], echa: number) {
    const { f } = this, H = f.activas > 22000 ? 1 / 15 : 1 / 30; this.debe = Math.min(this.debe + dt, H * 2);
    for (; this.debe >= H; this.debe -= H) { for (const b of bocas) f.echar(b.x, b.z, echa * H); f.paso(H); }
    this.viajar(dt); if ((this.desdeDibujo += dt) > (f.activas > 22000 ? 0.09 : f.activas > 9000 ? 0.045 : 0)) { this.desdeDibujo = 0; this.volcar(); }
  }
  /** Cuánto se corrió el dibujo en cada celda, en dos tandas que se turnan: cada una arranca de cero cuando no se la ve. Va sumando, así que si la lava frena el dibujo frena, pero nunca vuelve. */
  private viajar(dt: number) {
    const { f, va } = this, { n, caja, vx, vz } = f, antes = this.fase; if (caja.i1 < 0) return; this.fase = (antes + dt / VUELTA) % 1; (this.malla.material as T.ShaderMaterial).uniforms.fase.value = this.fase;
    const otra = this.fase < antes, media = antes < 0.5 && this.fase >= 0.5;
    for (let j = Math.max(0, caja.j0); j <= Math.min(n - 1, caja.j1); j++) for (let k = j * n + Math.max(0, caja.i0), i = Math.max(0, caja.i0); i <= Math.min(n - 1, caja.i1); i++, k++) {
      const o = k * 4, x = Math.min(1, 7 / (Math.hypot(vx[k], vz[k]) || 1)) * dt; if (otra) va[o] = va[o + 1] = 0; if (media) va[o + 2] = va[o + 3] = 0; va[o] += vx[k] * x; va[o + 1] += vz[k] * x; va[o + 2] += vx[k] * x; va[o + 3] += vz[k] * x;
    }
  }
  private volcar() {
    const { f, pos, dato, cuesta, indice, puesto } = this, { n, caja } = f; if (caja.i1 < 0) return; const p = pos.array, d = dato.array, c = cuesta.array, w = this.viaje.array, { va } = this, i0 = Math.max(1, caja.i0 - 2), i1 = Math.min(n - 2, caja.i1 + 2), j0 = Math.max(1, caja.j0 - 2), j1 = Math.min(n - 2, caja.j1 + 2), s = (k: number) => f.suelo[k] + f.h[k], dos = 2 * f.lado;
    for (let j = j0; j <= j1; j++) for (let k = j * n + i0, i = i0; i <= i1; i++, k++) { const e = (f.alto(k) * 4 + (f.alto(k - 1) + f.alto(k + 1) + f.alto(k - n) + f.alto(k + n)) * 2 + f.alto(k - n - 1) + f.alto(k - n + 1) + f.alto(k + n - 1) + f.alto(k + n + 1)) / 16; p[k * 3 + 1] = f.base[k] + e; d[k * 2] = e; // promediado: si no, el borde sale en serrucho
      d[k * 2 + 1] = f.brillo[k]; for (let q = k * 4; q < k * 4 + 4; q++) w[q] = va[q]; c[k * 2] = (s(k + 1) - s(k - 1)) / dos; c[k * 2 + 1] = (s(k + n) - s(k - n)) / dos; }
    for (const a of [pos, dato, cuesta, this.viaje]) { a.clearUpdateRanges(); a.addUpdateRange(j0 * n * a.itemSize, (j1 - j0 + 1) * n * a.itemSize); a.needsUpdate = true; }
    const antes = this.cuantos, x = indice.array; for (; this.vistas < this.tocadas.length; this.vistas++) { const k = this.tocadas[this.vistas]; for (let v = -2; v < 2; v++) for (let u = -2; u < 2; u++) { const q = k + v * n + u; if (q >= 0 && !puesto[q] && q % n < n - 1 && q < n * (n - 1)) { puesto[q] = 1; x.set([q, q + n, q + 1, q + 1, q + n, q + n + 1], this.cuantos); this.cuantos += 6; } } }
    if (this.cuantos > antes) { indice.clearUpdateRanges(); indice.addUpdateRange(antes, this.cuantos - antes); indice.needsUpdate = true; this.malla.geometry.setDrawRange(0, this.cuantos); }
  }
  private tocadas: number[] = [];
  /** Las celdas a las que llegó desde la última vez. */
  llego() { const l = this.f.nuevas; this.f.nuevas = []; for (const k of l) this.tocadas.push(k); return l; }
  /** Si hay lava en ese punto. */
  toca(x: number, z: number) { const k = this.f.celda(x, z); return k >= 0 && this.f.mojada[k] === 1 && this.f.alto(k) > 0.3; }
  /** Si hay lava encendida en ese punto. */
  quema(x: number, z: number) { const k = this.f.celda(x, z); return k >= 0 && this.f.brillo[k] > 0.3; }
  soltar() { this.malla.geometry.dispose(); this.malla.material.dispose(); }
}
