import * as T from 'three';
import { panos } from './calles';
import { PASOS } from './rampas';
import type { Relieve } from './relieve';

const VER = 700; // metros: más lejos, un metro de alzada no se nota
const N = PASOS + 1;

/**
 * El suelo levantado de los puentes de calle (ver rampas.ts), con el mismo material que el terreno: así sale con el mismo asfalto, tierra o nieve.
 * El terreno común queda abajo, y en el tablero se saca (ver calles.ts) para que se vea el agua. Se arma cada uno la primera vez que se lo tiene cerca.
 */
export class RampasMalla {
  readonly grupo = new T.Group();
  private puentes: { x: number; z: number; malla?: T.Mesh }[] = [];
  constructor(private r: Relieve, private material: T.Material) {
    for (const { eje } of r.rampas?.lista ?? []) { const m = Math.floor(eje.length / 6) * 3; this.puentes.push({ x: eje[m], z: -eje[m + 1] }); }
  }
  /** Después de cambiar los cortes de los caminos: el suelo de abajo puede ser otro. */
  rehacer() { for (const p of this.puentes) if (p.malla) { this.grupo.remove(p.malla); p.malla.geometry.dispose(); p.malla = undefined; } }
  actualizar(cam: T.Vector3) {
    this.puentes.forEach((p, i) => {
      const cerca = Math.hypot(cam.x - p.x, cam.z - p.z) < VER;
      if (cerca && !p.malla) { p.malla = new T.Mesh(this.armar(i), this.material); p.malla.name = 'rampa'; p.malla.receiveShadow = true; p.malla.matrixAutoUpdate = false; p.malla.renderOrder = 5; this.grupo.add(p.malla); }
      if (p.malla) p.malla.visible = cerca;
    });
  }

  private armar(i: number) {
    const { r } = this, { lista, celdas } = r.rampas!, { eje } = lista[i], pos: number[] = [], corte: number[] = [], idx: number[] = [], p = r.paso / PASOS;
    // Para qué lado van los paños de hormigón del tablero: viaja en el cuarto número (ver terreno.ts), que en el terreno común nunca es negativo
    const m = Math.floor(eje.length / 6) * 3, [cruzados, giro] = panos([eje[m - 3], eje[m - 2], eje[m + 3], eje[m + 4]]), seña = -0.1 - (0.85 * (cruzados * 90 + giro + 45)) / 180;
    for (const k of celdas[i]) {
      const v = r.rampas!.de(k)!, x0 = r.x0 + (k % r.n) * r.paso, z0 = r.z0 + Math.floor(k / r.n) * r.paso, num = new Map<number, number>();
      const nudo = (a: number, b: number) => {
        const q = b * N + a; let o = num.get(q); if (o !== undefined) return o;
        const x = x0 + a * p, z = z0 + b * p, y = (X: number, Z: number) => r.altura(X, Z), alza = v[q];
        const nx = (y(x - p, z) - y(x + p, z)) / (2 * p), nz = (y(x, z - p) - y(x, z + p)) / (2 * p), l = 127 / Math.hypot(nx, 1, nz);
        const parado = Math.hypot(nx, nz); // el talud, tierra suelta que el pasto va tapando
        num.set(q, (o = pos.length / 3)); pos.push(x, y(x, z) + 0.004, z); corte.push(nx * l, alza > 0.03 && parado > 0.3 ? -127 * Math.min(0.6, parado) : 0, nz * l, seña * 127); return o;
      };
      for (let b = 0; b < PASOS; b++) for (let a = 0; a < PASOS; a++) {
        const q = b * N + a; if (!(v[q] || v[q + 1] || v[q + N] || v[q + N + 1])) continue;
        const no = nudo(a, b), ne = nudo(a + 1, b), so = nudo(a, b + 1), se = nudo(a + 1, b + 1); idx.push(no, so, ne, ne, so, se);
      }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('corte', new T.BufferAttribute(Int8Array.from(corte), 4, true)); g.setIndex(idx); g.computeBoundingSphere();
    return g;
  }
}
