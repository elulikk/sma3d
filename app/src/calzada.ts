import type { Mundo } from './relieve';

/** Sobre qué se maneja: de ahí salen el agarre, el ruido y el color del polvo. */
export type Superficie = 'asfalto' | 'tierra' | 'pasto' | 'vereda';
interface Tramo { ax: number; az: number; bx: number; bz: number; medio: number; tierra: boolean; maneja: boolean }
/** Por acá no se anda en auto: no sirven para dejarlo estacionado. */
const A_PIE = new Set(['footway', 'path', 'steps', 'cycleway', 'pedestrian', 'track']);
const CELDA = 32;

/** Las calles repartidas en una grilla, para saber qué hay bajo cada rueda sin recorrer el mapa entero. Sin three.js: se prueba solo. */
export class Calzada {
  private grilla = new Map<string, Tramo[]>();
  constructor(vias: Mundo['vias'], private escalon: (x: number, z: number) => number = () => 0) {
    for (const [tipo, ancho, , p, clase = ''] of vias) if (tipo < 2) for (let i = 0; i + 3 < p.length; i += 2) {
      const t: Tramo = { ax: p[i], az: -p[i + 1], bx: p[i + 2], bz: -p[i + 3], medio: ancho / 2, tierra: tipo === 1, maneja: !A_PIE.has(clase) }, m = t.medio + 1;
      for (let a = Math.floor((Math.min(t.ax, t.bx) - m) / CELDA); a <= Math.floor((Math.max(t.ax, t.bx) + m) / CELDA); a++)
        for (let b = Math.floor((Math.min(t.az, t.bz) - m) / CELDA); b <= Math.floor((Math.max(t.az, t.bz) + m) / CELDA); b++) { const k = `${a}_${b}`, l = this.grilla.get(k); if (l) l.push(t); else this.grilla.set(k, [t]); }
    }
  }
  en(x: number, z: number): Superficie {
    if (this.escalon(x, z) > 0.02) return 'vereda';
    let hay: Superficie = 'pasto';
    for (const t of this.grilla.get(`${Math.floor(x / CELDA)}_${Math.floor(z / CELDA)}`) ?? []) if (cercano(t, x, z).d < t.medio + 0.4) { if (!t.tierra) return 'asfalto'; hay = 'tierra'; }
    return hay;
  }
  /** El carril derecho de la calle más cercana, mirando lo más parecido posible a `giro`. Nada si no hay ninguna a `hasta` metros. */
  carril(x: number, z: number, giro: number, hasta = 90): { x: number; z: number; giro: number } | null {
    let mejor: { t: Tramo; x: number; z: number; d: number } | null = null; const n = Math.ceil(hasta / CELDA), i = Math.floor(x / CELDA), j = Math.floor(z / CELDA);
    for (let a = i - n; a <= i + n; a++) for (let b = j - n; b <= j + n; b++) for (const t of this.grilla.get(`${a}_${b}`) ?? []) if (t.maneja) { const c = cercano(t, x, z); if (c.d < hasta && (!mejor || c.d < mejor.d)) mejor = { t, ...c }; }
    if (!mejor) return null;
    const { t } = mejor, l = Math.hypot(t.bx - t.ax, t.bz - t.az) || 1; let dx = (t.bx - t.ax) / l, dz = (t.bz - t.az) / l;
    if (-Math.sin(giro) * dx - Math.cos(giro) * dz < 0) { dx = -dx; dz = -dz; }
    const lado = Math.max(0, Math.min(t.medio / 2, t.medio - 1.3)); return { x: mejor.x - dz * lado, z: mejor.z + dx * lado, giro: Math.atan2(-dx, -dz) };
  }
}
function cercano(t: Tramo, x: number, z: number) {
  const u = t.bx - t.ax, v = t.bz - t.az, f = Math.min(1, Math.max(0, ((x - t.ax) * u + (z - t.az) * v) / (u * u + v * v || 1))), px = t.ax + u * f, pz = t.az + v * f; return { x: px, z: pz, d: Math.hypot(px - x, pz - z) };
}
