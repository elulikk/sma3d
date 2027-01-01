import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { marcar } from './dios/dano';

/*
 * Árboles volteados. El que estaba plantado deja de dibujarse (rotura.ts) y en su lugar cae este: tronco y copa sencillos, que giran desde el pie hasta
 * quedar acostados, y en el lugar queda el tocón. Pasado el tope se saca el más viejo.
 */
const TOPE = 30;
const tronco = new T.CylinderGeometry(0.6, 1, 1, 7).translate(0, 0.5, 0);
// la copa: varios manojos desparejos, para que de cerca no parezca una pelota
const copa = mergeGeometries([[0, 0, 0, 0.75], [0.55, -0.25, 0.2, 0.55], [-0.5, -0.1, -0.35, 0.6], [0.1, 0.5, -0.25, 0.55], [-0.25, -0.45, 0.45, 0.5], [0.3, 0.2, 0.55, 0.45], [-0.45, 0.35, 0.25, 0.45]].map(([x, y, z, r], i) => new T.IcosahedronGeometry(r, 0).rotateX(i * 1.3).rotateY(i * 2.1).translate(x, y, z)));
const tocon = new T.CylinderGeometry(0.9, 1.1, 1, 7).translate(0, 0.5, 0);
const madera = new T.MeshLambertMaterial({ color: 0x5a4430, flatShading: true }), hojas = new T.MeshLambertMaterial({ color: 0x35501f, flatShading: true }); marcar([madera, hojas], 'DANO_NO');

interface Caido { g: T.Group; tocon: T.Mesh; eje: T.Vector3; a: number; v: number; tope: number; punta: [number, number]; toco: boolean }
export class Caidos {
  readonly grupo = new T.Group(); private l: Caido[] = [];
  /** Voltea un árbol de `alto` metros y tronco de radio `r`, plantado en (x, y, z), hacia (dx, dz). */
  voltear(x: number, y: number, z: number, r: number, alto: number, dx: number, dz: number, vel: number) {
    const g = new T.Group(); g.position.set(x, y, z);
    const t = new T.Mesh(tronco, madera); t.scale.set(r, alto * 0.75, r);
    const c = new T.Mesh(copa, hojas); c.scale.set(alto * 0.2, alto * 0.26, alto * 0.2); c.position.y = alto * 0.74;
    t.receiveShadow = c.receiveShadow = true; g.add(t, c);
    const pie = new T.Mesh(tocon, madera); pie.position.set(x, y, z); pie.scale.set(r, Math.min(0.7, 0.25 + r), r); pie.receiveShadow = true;
    this.grupo.add(g, pie);
    const largo = alto * 0.74, l = Math.hypot(dx, dz) || 1;
    // queda apoyado sobre la copa, no atravesando el piso
    this.l.push({ g, tocon: pie, punta: [x + (dx / l) * largo, z + (dz / l) * largo], toco: false, eje: new T.Vector3(dz, 0, -dx).normalize(), a: 0.04, v: 0.15 + vel * 0.04, tope: Math.PI / 2 - Math.atan2(alto * 0.18, alto * 0.74) });
    while (this.l.length > TOPE) { const q = this.l.shift()!; this.grupo.remove(q.g, q.tocon); }
  }
  /** Devuelve dónde dieron contra el piso las copas que acaban de caer. */
  paso(dt: number): [number, number][] {
    const dieron: [number, number][] = [];
    for (const q of this.l) {
      if (q.a >= q.tope && q.v === 0) continue;
      q.v += Math.sin(q.a) * 4.5 * dt; q.a += q.v * dt;
      if (q.a >= q.tope) { q.a = q.tope; q.v = q.v > 0.8 ? -q.v * 0.2 : 0; if (!q.toco) { q.toco = true; dieron.push(q.punta); } }
      q.g.quaternion.setFromAxisAngle(q.eje, q.a);
    }
    return dieron;
  }
  get cuantos() { return this.l.length; }
  borrar() { this.grupo.clear(); this.l = []; }
}
