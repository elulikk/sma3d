import * as T from 'three';
import { marcar } from './dios/dano';

/*
 * Cascotes, losas, ladrillos, tablas, chapas y vidrios que caen de lo que se rompe y quedan en el piso. Son dos figuras repetidas (dos dibujos): una piedra
 * y una placa, estirada según de qué sea. Hay un tope según el equipo y, pasado eso, se reusan los más viejos. Los quietos no cuestan nada.
 */
const CABEN = 1200, G = 9.81;
/** Cuántos pedazos quedan a la vez, entre las dos figuras: celular o calidad baja, normal y Superultra. */
export const TOPES = [450, 900, 2400] as const;
export type Clase = 'piedra' | 'losa' | 'ladrillo' | 'tabla' | 'chapa' | 'vidrio';
interface Cascote { p: T.Vector3; v: T.Vector3; q: T.Quaternion; w: T.Vector3; t: T.Vector3; quieto: boolean }
const m = new T.Matrix4(), dq = new T.Quaternion(), e = new T.Vector3(), giro = new T.Euler(), ARRIBA = new T.Vector3(0, 1, 0);
const color = (l: number[]) => l.map((c) => new T.Color(c));
/** Revoque roto, ladrillo, hormigón, madera y chapa: se mezclan con el color de la pared. */
const OTROS = color([0x8d877c, 0x6f6a63, 0x9a5a40, 0x5c3d26, 0x4a4d50]);
const PROPIOS: Partial<Record<Clase, T.Color[]>> = { ladrillo: color([0x9a5a40, 0x8a4a34, 0xab6a4c]), tabla: color([0x5c3d26, 0x7a5a3a, 0x8f6d46]), chapa: color([0x4a4d50, 0x7d8388, 0x33363a]), vidrio: color([0xbfdde0, 0xe4f4f6, 0x8fbcc4]) };
/** Largo, alto y ancho de cada clase, en veces el tamaño, con cuánto varía. */
const FORMA: Record<Clase, [number, number, number]> = { piedra: [1, 0.6, 0.9], losa: [1.9, 0.28, 1.4], ladrillo: [1.3, 0.5, 0.7], tabla: [3, 0.16, 0.36], chapa: [1.8, 0.07, 1.1], vidrio: [1.1, 0.07, 0.75] };

/** Todos los pedazos de una figura: un dibujo. */
class Monton {
  readonly malla: T.InstancedMesh; private l: Cascote[] = []; private moviendo = new Set<number>(); private proximo = 0; tope: number = TOPES[1] / 2;
  constructor(forma: T.BufferGeometry, private suelo: (x: number, z: number) => number, private plano: boolean) {
    this.malla = new T.InstancedMesh(forma, new T.MeshLambertMaterial({ flatShading: true }), CABEN); marcar(this.malla.material, 'DANO_NO');
    this.malla.count = 0; this.malla.frustumCulled = false; this.malla.receiveShadow = true; this.malla.name = 'escombros'; this.malla.visible = false;
    this.malla.setColorAt(0, OTROS[0]);
  }
  soltar(x: number, y: number, z: number, vx: number, vy: number, vz: number, tono: T.Color, largo: number, alto: number, ancho: number) {
    const i = this.proximo < this.tope ? this.proximo : 0; this.proximo = i + 1;
    const c = (this.l[i] ??= { p: new T.Vector3(), v: new T.Vector3(), q: new T.Quaternion(), w: new T.Vector3(), t: new T.Vector3(), quieto: false });
    c.p.set(x, y, z); c.v.set(vx, vy, vz); c.w.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(14); c.q.setFromEuler(giro.set(Math.random() * 6.3, Math.random() * 6.3, Math.random() * 6.3)); c.t.set(largo, alto, ancho); c.quieto = false;
    this.malla.setColorAt(i, tono); this.malla.instanceColor!.needsUpdate = true;
    this.malla.count = Math.max(this.malla.count, i + 1); this.malla.visible = true; this.moviendo.add(i); this.ubicar(i);
  }
  apartar(x: number, z: number, vx: number, vz: number) {
    for (let i = 0; i < this.malla.count; i++) { const c = this.l[i]; if (!c.quieto || Math.abs(c.p.x - x) > 1.5 || Math.abs(c.p.z - z) > 1.5 || c.t.x > 0.8 || Math.random() > 0.25) continue; c.quieto = false; c.v.set(vx * 0.5 + (Math.random() - 0.5) * 3, 1 + Math.random() * 2, vz * 0.5 + (Math.random() - 0.5) * 3); c.w.set(Math.random() * 8, Math.random() * 8, Math.random() * 8); this.moviendo.add(i); }
  }
  paso(h: number) {
    for (const i of this.moviendo) {
      const c = this.l[i]; c.v.y -= G * h; c.p.addScaledVector(c.v, h); const a = c.w.length(); if (a > 0.01) c.q.premultiply(dq.setFromAxisAngle(e.copy(c.w).divideScalar(a), a * h));
      const piso = this.suelo(c.p.x, c.p.z) + c.t.y * 0.4;
      if (c.p.y < piso) {
        c.p.y = piso; if (c.v.y < -2.5) c.v.y *= -0.25; else c.v.y = 0; c.v.x *= 0.6; c.v.z *= 0.6; c.w.multiplyScalar(0.5);
        if (c.v.lengthSq() < 0.15) { c.quieto = true; this.moviendo.delete(i); if (this.plano) c.q.setFromAxisAngle(ARRIBA, Math.random() * 6.3); } // las placas quedan acostadas
      }
      this.ubicar(i);
    }
  }
  private ubicar(i: number) { const c = this.l[i]; this.malla.setMatrixAt(i, m.compose(c.p, c.q, c.t)); this.malla.instanceMatrix.needsUpdate = true; }
  borrar() { this.malla.count = 0; this.malla.visible = false; this.l = []; this.moviendo.clear(); this.proximo = 0; }
}

export class Escombros {
  private piedras: Monton; private placas: Monton; readonly grupo = new T.Group();
  constructor(suelo: (x: number, z: number) => number) {
    this.piedras = new Monton(new T.DodecahedronGeometry(0.6, 0), suelo, false); this.placas = new Monton(new T.BoxGeometry(1, 1, 1), suelo, true);
    this.grupo.add(this.piedras.malla, this.placas.malla);
  }
  get cuantos() { return this.piedras.malla.count + this.placas.malla.count; }
  /** Cuántos quedan a la vez: ver TOPES. */
  set tope(n: number) { const cada = n / 2; if (cada === this.piedras.tope) return; if (cada < this.piedras.tope) this.borrar(); this.piedras.tope = this.placas.tope = cada; }
  get tope() { return this.piedras.tope * 2; }
  /** Suelta un pedazo en (x, y, z) a (vx, vy, vz). `tam`: metros. */
  soltar(x: number, y: number, z: number, vx: number, vy: number, vz: number, pared: T.Color, tam: number, clase: Clase = 'piedra') {
    const propios = PROPIOS[clase], tono = propios ? propios[(Math.random() * propios.length) | 0] : Math.random() < 0.6 ? pared : OTROS[(Math.random() * OTROS.length) | 0], [a, b, c] = FORMA[clase];
    (clase === 'piedra' ? this.piedras : this.placas).soltar(x, y, z, vx, vy, vz, tono, tam * a * (0.7 + Math.random() * 0.6), tam * b * (0.7 + Math.random() * 0.6), tam * c * (0.7 + Math.random() * 0.6));
  }
  /** El auto les pasa por encima y los desparrama. */
  apartar(x: number, z: number, vx: number, vz: number) { if (Math.hypot(vx, vz) < 3) return; this.piedras.apartar(x, z, vx, vz); this.placas.apartar(x, z, vx, vz); }
  paso(dt: number) { const h = Math.min(0.05, dt); this.piedras.paso(h); this.placas.paso(h); }
  borrar() { this.piedras.borrar(); this.placas.borrar(); }
}
