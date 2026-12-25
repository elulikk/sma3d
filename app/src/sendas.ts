import * as T from 'three';
import { piezas, type CaminoPropio } from './caminoPropio';

const LEJOS = 420, POR_MALLA = 150; // metros a los que un tablón ya no se distingue; piezas por malla
/** Los escalones y tablones de los senderos propios (ver caminoPropio.ts). */
export class Sendas {
  readonly grupo = new T.Group();
  private material = new T.MeshLambertMaterial({ vertexColors: true }); private hechos = new Map<CaminoPropio, T.Mesh[]>();
  constructor(private suelo: (x: number, z: number) => number) {}
  editar(cs: readonly CaminoPropio[]) {
    const van = new Set(cs); for (const [c, l] of this.hechos) if (!van.has(c)) { this.quitar(l); this.hechos.delete(c); }
    for (const c of cs) if (!this.hechos.has(c)) { const l = this.armar(c); this.hechos.set(c, l); if (l.length) this.grupo.add(...l); }
  }
  /** Los vuelve a apoyar: se movió el suelo. */
  apoyar() { const l = [...this.hechos.keys()]; this.editar([]); this.editar(l); }
  private quitar(l: T.Mesh[]) { for (const m of l) { this.grupo.remove(m); m.geometry.dispose(); } }
  private armar(c: CaminoPropio): T.Mesh[] {
    const p = piezas(c, this.suelo), sale: T.Mesh[] = [], tono = new T.Color();
    for (let i = 0; i < p.length; i += POR_MALLA) {
      const pos: number[] = [], col: number[] = [], cara = (...v: [number, number, number][]) => { for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(...v[k]); col.push(tono.r, tono.g, tono.b); } };
      p.slice(i, i + POR_MALLA).forEach(({ q, grueso }, k) => {
        tono.set(c.tipo === 'tablones' ? '#8d7a62' : '#6b553f').multiplyScalar(0.82 + 0.36 * ((Math.abs(Math.sin((i + k) * 12.9898)) * 43758.5453) % 1)); const b = q.map(([x, y, z]): [number, number, number] => [x, y - grueso, z]);
        cara(q[0], q[1], q[2], q[3]); for (let j = 0; j < 4; j++) { const n = (j + 1) % 4; cara(q[j], b[j], b[n], q[n]); }
      });
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); g.computeBoundingSphere();
      const m = new T.Mesh(g, this.material); m.castShadow = m.receiveShadow = true; sale.push(m);
    }
    return sale;
  }
  actualizar(cam: T.Vector3) { for (const m of this.grupo.children as T.Mesh[]) { const s = m.geometry.boundingSphere!; m.visible = s.center.distanceTo(cam) - s.radius < LEJOS; } }
}
