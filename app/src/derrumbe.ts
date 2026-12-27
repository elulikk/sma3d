import * as T from 'three';
import { Caidos } from './caidos';
import { Escombros } from './escombros';
import { Rotura } from './rotura';

/** Lo que se sabe de algo duro que se puede ir rompiendo: su alto y el color de sus pedazos. */
export interface Duro { alto: number; color?: string; /** Un cerco: cede al primer golpe y suelta poca cosa. */ blando?: boolean }
/** Qué pasó con un golpe: se abrió un boquete (`roto`) o solo quedó marcado. */
export interface Golpe { roto: boolean; x: number; z: number; blando?: boolean }

/** Cuánto aguanta: la suma de lo que cada golpe pasa de AMORTIGUA (m/s) tiene que llegar a AGUANTE. A fondo se rompe de una; despacio, a la cuarta o quinta. */
const AMORTIGUA = 1.5, AGUANTE = 9, JUNTOS = 2.8;
const COMUN = new T.Color(0xcfc6b4);

export class Derrumbe {
  readonly rotura = new Rotura(); readonly escombros: Escombros;
  readonly caidos = new Caidos(); private arboles = new Map<string, number>(); private muebles = new WeakMap<object, number>();
  private zonas: { x: number; z: number; dano: number; veces: number }[] = [];
  constructor(private piso: (x: number, z: number) => number, private duro: (x: number, z: number, margen: number) => Duro | null) { this.escombros = new Escombros(piso); }

  /** Golpe en (x, z) yendo hacia (dx, dz), a `vel` m/s contra la pared. Null si ahí no hay nada que se rompa. */
  golpe(x: number, z: number, dx: number, dz: number, vel: number): Golpe | null {
    let que: Duro | null = null, px = x, pz = z;
    for (const s of [0.5, 0.1, 1, 1.5]) { px = x + dx * s; pz = z + dz * s; if (!this.rotura.roto(px, pz) && (que = this.duro(px, pz, 0.15))) break; }
    if (!que) return null;
    let zona = this.zonas.find((q) => Math.hypot(q.x - px, q.z - pz) < JUNTOS); if (!zona) this.zonas.push((zona = { x: px, z: pz, dano: 0, veces: 0 }));
    zona.dano += Math.max(0, vel - AMORTIGUA);
    if (zona.dano < (que.blando ? 1 : AGUANTE)) { this.rotura.marcar(x, z, this.piso, 0.12 + vel * 0.03); this.llover(px, pz, this.piso(px, pz) + 0.8, -dx, -dz, 1 + vel * 0.4, que, 0.14); return { roto: false, x: px, z: pz }; }
    zona.dano = 0; const veces = zona.veces++, radio = 1.5 + Math.min(1.6, vel * 0.07) + veces * 0.45, alto = 2.3 + Math.min(1.5, vel * 0.06) + veces * 2.6;
    const celdas = this.rotura.abrir(px, pz, radio, Math.min(alto, que.alto + 7), this.piso, (X, Z) => !!this.duro(X, Z, 0.8));
    if (!celdas.length) return null;
    // los pedazos salen de donde estaban las paredes: salen empujados hacia adelante y caen
    const cuantos = que.blando ? Math.min(30, 10 + celdas.length) : Math.min(130, 30 + celdas.length);
    for (let i = 0; i < cuantos; i++) {
      const [X, Z, y0, y1] = celdas[(Math.random() * celdas.length) | 0], y = y0 + Math.random() * Math.min(y1 - y0, que.alto + 1), atras = i % 3 ? 1 : -0.7, v = vel * (0.08 + Math.random() * 0.22) * atras;
      this.llover(X, Z, y, dx * v, dz * v, 1, que, que.blando ? 0.1 + Math.random() * 0.16 : i % 7 === 0 ? 0.6 : 0.16 + Math.random() * 0.24);
    }
    return { roto: true, x: px, z: pz, blando: que.blando };
  }
  /** Golpe contra un tronco: los gruesos aguantan más. Cuando cede, se cae hacia donde se venía. */
  arbol(t: { x: number; z: number; r: number; alto: number }, dx: number, dz: number, vel: number): boolean {
    const k = `${t.x.toFixed(1)}_${t.z.toFixed(1)}`, lleva = (this.arboles.get(k) ?? 0) + Math.max(0, vel - AMORTIGUA);
    if (lleva < 5 + t.r * 24) { this.arboles.set(k, lleva); return false; }
    this.arboles.delete(k); this.rotura.quitar(t.x, t.z, this.piso); this.caidos.voltear(t.x, this.piso(t.x, t.z), t.z, t.r, t.alto, dx, dz, vel);
    this.llover(t.x, t.z, this.piso(t.x, t.z) + 0.5, dx * vel * 0.15, dz * vel * 0.15, 8, { alto: 1, color: '#6b4a2c' }, 0.14);
    return true;
  }
  /** Golpe contra un mueble firme (piedra, monumento, auto estacionado): cuando junta bastante, sale volando. */
  mueble(p: object, vel: number): boolean { const lleva = (this.muebles.get(p) ?? 0) + Math.max(0, vel - AMORTIGUA); this.muebles.set(p, lleva); return lleva >= AGUANTE; }
  private color = new T.Color();
  private llover(x: number, z: number, y: number, vx: number, vz: number, n: number, que: Duro, tam: number) {
    const c = que.color ? this.color.set(que.color) : COMUN;
    for (let i = 0; i < n; i++) this.escombros.soltar(x, y, z, vx + (Math.random() - 0.5) * 2.6, Math.random() * 2.2, vz + (Math.random() - 0.5) * 2.6, c, tam);
  }
  borrar() { this.zonas = []; this.arboles.clear(); this.muebles = new WeakMap(); this.rotura.borrar(); this.escombros.borrar(); this.caidos.borrar(); }
}
