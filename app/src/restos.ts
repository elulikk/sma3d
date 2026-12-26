import * as T from 'three';
import { materialDe } from './piezas';
import { juntasDe, type Pieza } from './muebles';

/*
 * Lo que el auto lleva por delante: sale volando, rebota, queda tirado un rato y desaparece. Cada cosa es una caja rígida con ocho puntas que chocan contra el
 * piso; alcanza para que un poste caiga como un poste y un tacho ruede.
 */
const TOPE = 26, QUEDA = 28, G = 9.81;
const v = new T.Vector3(), w = new T.Vector3(), r = new T.Vector3(), u = new T.Vector3(), dq = new T.Quaternion(), inv = new T.Quaternion(), n = new T.Vector3();

/** Un cuerpo suelto, con masa 1. Sin dibujo: se prueba solo. */
export class Cuerpo {
  p = new T.Vector3(); q = new T.Quaternion(); v = new T.Vector3(); w = new T.Vector3(); quieto = 0; private I: T.Vector3;
  constructor(readonly medio: T.Vector3) { const { x, y, z } = medio; this.I = new T.Vector3((y * y + z * z) / 3 + 0.004, (x * x + z * z) / 3 + 0.004, (x * x + y * y) / 3 + 0.004); }
  /** Empujón `j` en el punto `brazo`, medido desde el centro. */
  empujar(j: T.Vector3, brazo: T.Vector3) { this.v.add(j); u.crossVectors(brazo, j).applyQuaternion(inv.copy(this.q).invert()).divide(this.I).applyQuaternion(this.q); this.w.add(u); }
  private cede(brazo: T.Vector3, d: T.Vector3) { u.crossVectors(brazo, d).applyQuaternion(inv.copy(this.q).invert()).divide(this.I).applyQuaternion(this.q).cross(brazo); return 1 + u.dot(d); }
  paso(h: number, suelo: (x: number, z: number) => number) {
    if (this.quieto > 0.6) return;
    this.v.y -= G * h; this.p.addScaledVector(this.v, h); const a = this.w.length(); if (a > 18) this.w.multiplyScalar(18 / a); if (a > 1e-4) this.q.premultiply(dq.setFromAxisAngle(w.copy(this.w).normalize(), Math.min(a, 18) * h)).normalize();
    let hondo = 0, toca = 0; const { x, y, z } = this.medio;
    for (let k = 0; k < 8; k++) {
      r.set(k & 1 ? x : -x, k & 2 ? y : -y, k & 4 ? z : -z).applyQuaternion(this.q); const s = suelo(this.p.x + r.x, this.p.z + r.z) - this.p.y - r.y; if (s <= 0) continue;
      toca++; hondo = Math.max(hondo, s); v.crossVectors(this.w, r).add(this.v); if (v.y < 0) {
        const j = (-(v.y < -1.5 ? 1.28 : 1) * v.y) / this.cede(r, n.set(0, 1, 0)); this.empujar(n.set(0, j, 0), r);
        v.crossVectors(this.w, r).add(this.v); v.y = 0; const l = v.length(); if (l > 1e-3) { v.divideScalar(-l); n.copy(v); this.empujar(v.multiplyScalar(Math.min(0.5 * j, l / this.cede(r, n))), r); }
      }
    }
    if (hondo > 0) this.p.y += hondo * 0.5; if (toca) { this.w.multiplyScalar(Math.exp(-h * 2.2)); this.v.multiplyScalar(Math.exp(-h * 0.8)); }
    this.quieto = toca && this.v.lengthSq() < 0.05 && this.w.lengthSq() < 0.06 ? this.quieto + h : 0;
  }
}

interface Resto { c: Cuerpo; g: T.Group; edad: number }
export class Restos {
  readonly grupo = new T.Group(); private l: Resto[] = [];
  constructor(private suelo: (x: number, z: number) => number, private granito: T.Texture) {}
  /** Suelta una pieza que venía plantada, golpeada en (x, z) por algo que iba a (vx, vz). */
  lanzar(p: Pieza, x: number, z: number, vx: number, vz: number) {
    const juntas = juntasDe(p.tipo, p.datos); if (!juntas.length) return; const caja = new T.Box3(), e = new T.Vector3(), centro = new T.Vector3(), medio = new T.Vector3(), vel = Math.hypot(vx, vz) || 1;
    for (const [, g] of juntas) { if (!g.boundingBox) g.computeBoundingBox(); caja.union(g.boundingBox!); } if (caja.min.y < 0) caja.min.y = Math.min(0, caja.max.y);
    caja.getCenter(centro); caja.getSize(medio).multiplyScalar(0.5); const c = new Cuerpo(new T.Vector3(1, 1, 1)); p.m.decompose(c.p, c.q, e); const cuerpo = new Cuerpo(medio.multiply(e).max(v.set(0.04, 0.04, 0.04)).clone()); cuerpo.q.copy(c.q); cuerpo.p.copy(centro).multiply(e).applyQuaternion(c.q).add(c.p); cuerpo.p.y += 0.12;
    const g = new T.Group(); g.scale.copy(e); for (const [m, forma] of juntas) { const o = new T.Mesh(forma, materialDe(m, this.granito)); o.position.copy(centro).negate(); o.receiveShadow = true; g.add(o); }
    const alto = cuerpo.medio.y * 2, alt = Math.random() - 0.5, dx = vx / vel, dz = vz / vel;
    if (alto > 2.2) { // un poste: la base sale para adelante y la punta se viene para atrás, por arriba del auto
      cuerpo.v.set(vx * 0.34, 1.2 + vel * 0.07, vz * 0.34); const k = Math.min(3.4, 0.55 + (vel * 0.75) / alto); cuerpo.w.set(-dz * k, alt * 1.6, dx * k);
    } else { const s = 0.75 + Math.random() * 0.3, lado = lejos(p, x, z, dx, dz); cuerpo.v.set(vx * s - dz * lado * vel * 0.25, 1.4 + vel * (0.1 + 0.1 * Math.random()), vz * s + dx * lado * vel * 0.25); cuerpo.w.set(dz * vel * 0.5 + alt * 3, alt * 9, -dx * vel * 0.5 + alt * 3); }
    this.l.push({ c: cuerpo, g, edad: 0 }); this.grupo.add(g); this.ubicar(this.l[this.l.length - 1]); while (this.l.length > TOPE) this.quitar(0);
  }
  private ubicar({ c, g, edad }: Resto) { g.position.copy(c.p); g.quaternion.copy(c.q); if (edad > QUEDA) g.position.y -= (edad - QUEDA) * 0.4; }
  private quitar(i: number) { this.grupo.remove(this.l[i].g); this.l.splice(i, 1); } // las formas son compartidas: no se sueltan
  /** El auto pasa por encima o los empuja. */
  apartar(x: number, z: number, vx: number, vz: number) { const vel = Math.hypot(vx, vz); if (vel < 2) return; for (const { c, edad } of this.l) if (edad > 0.6 && Math.hypot(c.p.x - x, c.p.z - z) < 1.7 && c.p.y - this.suelo(x, z) < 1.2) { c.quieto = 0; c.v.set(vx * 0.8, 1 + vel * 0.06, vz * 0.8); c.w.y += (Math.random() - 0.5) * 3; } }
  paso(dt: number) {
    for (let i = this.l.length - 1; i >= 0; i--) { const q = this.l[i]; q.edad += dt; if (q.edad > QUEDA + 4) { this.quitar(i); continue; } if (q.c.quieto > 0.6 && q.edad < QUEDA) continue; const pasos = Math.max(1, Math.ceil(dt / 0.012)); for (let k = 0; k < pasos; k++) q.c.paso(dt / pasos, this.suelo); this.ubicar(q); }
  }
  get cuantos() { return this.l.length; }
}
/** De qué lado de la trompa pegó: -1 a 1. */
const lejos = (p: Pieza, x: number, z: number, dx: number, dz: number) => { const b = p.bultos[0], k = b ? (b.x - x) * -dz + (b.z - z) * dx : 0; return Math.max(-1, Math.min(1, k * 2 + (Math.random() - 0.5) * 0.6)); };
