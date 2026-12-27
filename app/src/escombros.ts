import * as T from 'three';
import { marcar } from './dios/dano';

/*
 * Cascotes, tablas y pedazos de techo que caen de lo que se rompe y quedan en el piso. Todos son una sola figura repetida (un dibujo); hay un tope y, pasado
 * eso, se reusan los más viejos. Los quietos no cuestan nada.
 */
const TOPE = 900, G = 9.81;
interface Cascote { p: T.Vector3; v: T.Vector3; q: T.Quaternion; w: T.Vector3; t: T.Vector3; quieto: boolean }
const m = new T.Matrix4(), dq = new T.Quaternion(), e = new T.Vector3();
/** Revoque roto, ladrillo, hormigón, madera y chapa: se mezclan con el color de la pared. */
const OTROS = [0x8d877c, 0x6f6a63, 0x9a5a40, 0x5c3d26, 0x4a4d50].map((c) => new T.Color(c));

export class Escombros {
  readonly malla: T.InstancedMesh;
  private l: Cascote[] = []; private moviendo = new Set<number>(); private proximo = 0;
  constructor(private suelo: (x: number, z: number) => number) {
    const g = new T.DodecahedronGeometry(0.6, 0);
    this.malla = new T.InstancedMesh(g, new T.MeshLambertMaterial({ flatShading: true }), TOPE); marcar(this.malla.material, 'DANO_NO');
    this.malla.count = 0; this.malla.frustumCulled = false; this.malla.receiveShadow = true; this.malla.name = 'escombros';
    this.malla.setColorAt(0, OTROS[0]);
  }
  get cuantos() { return this.malla.count; }
  /** Suelta un pedazo en (x, y, z) a (vx, vy, vz). `tam`: metros. */
  soltar(x: number, y: number, z: number, vx: number, vy: number, vz: number, pared: T.Color, tam: number) {
    const i = this.proximo; this.proximo = (i + 1) % TOPE;
    const c = (this.l[i] ??= { p: new T.Vector3(), v: new T.Vector3(), q: new T.Quaternion(), w: new T.Vector3(), t: new T.Vector3(), quieto: false });
    c.p.set(x, y, z); c.v.set(vx, vy, vz); c.w.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(14); c.q.setFromEuler(new T.Euler(Math.random() * 6.3, Math.random() * 6.3, Math.random() * 6.3)); c.quieto = false;
    const tabla = Math.random() < 0.18; c.t.set(tam * (tabla ? 2.2 : 0.7 + Math.random() * 0.7), tam * (tabla ? 0.14 : 0.35 + Math.random() * 0.5), tam * (tabla ? 0.3 : 0.6 + Math.random() * 0.6));
    this.malla.setColorAt(i, Math.random() < 0.55 ? pared : OTROS[(Math.random() * OTROS.length) | 0]); this.malla.instanceColor!.needsUpdate = true;
    this.malla.count = Math.max(this.malla.count, i + 1); this.moviendo.add(i); this.ubicar(i);
  }
  /** El auto les pasa por encima y los desparrama. */
  apartar(x: number, z: number, vx: number, vz: number) {
    const vel = Math.hypot(vx, vz); if (vel < 3) return;
    for (let i = 0; i < this.malla.count; i++) { const c = this.l[i]; if (!c.quieto || Math.abs(c.p.x - x) > 1.5 || Math.abs(c.p.z - z) > 1.5 || c.t.x > 0.6 || Math.random() > 0.25) continue; c.quieto = false; c.v.set(vx * 0.5 + (Math.random() - 0.5) * 3, 1 + Math.random() * 2, vz * 0.5 + (Math.random() - 0.5) * 3); c.w.set(Math.random() * 8, Math.random() * 8, Math.random() * 8); this.moviendo.add(i); }
  }
  paso(dt: number) {
    if (!this.moviendo.size) return; const h = Math.min(0.05, dt);
    for (const i of this.moviendo) {
      const c = this.l[i]; c.v.y -= G * h; c.p.addScaledVector(c.v, h); const a = c.w.length(); if (a > 0.01) c.q.premultiply(dq.setFromAxisAngle(e.copy(c.w).divideScalar(a), a * h));
      const piso = this.suelo(c.p.x, c.p.z) + c.t.y * 0.4;
      if (c.p.y < piso) {
        c.p.y = piso; if (c.v.y < -2.5) c.v.y *= -0.25; else c.v.y = 0; c.v.x *= 0.6; c.v.z *= 0.6; c.w.multiplyScalar(0.5);
        if (c.v.lengthSq() < 0.15) { c.quieto = true; this.moviendo.delete(i); }
      }
      this.ubicar(i);
    }
  }
  private ubicar(i: number) { const c = this.l[i]; this.malla.setMatrixAt(i, m.compose(c.p, c.q, c.t)); this.malla.instanceMatrix.needsUpdate = true; }
  borrar() { this.malla.count = 0; this.l = []; this.moviendo.clear(); this.proximo = 0; }
}
