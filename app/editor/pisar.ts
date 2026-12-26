import type { DatosChunk } from '../src/chunks';
import { tramos } from '../src/cercos';
import type { Cerco } from '../src/ediciones';
import { dentroDe, type Mundo } from '../src/relieve';
import type { Pisa } from './lote';

const CELDA = 10, A_PIE = /footway|path|steps|cycleway|pedestrian|service|track/;
type Via = [ax: number, ay: number, bx: number, by: number, medio: number, clase: 'agua' | 'pie' | 'calle'];
const lejos = (ax: number, ay: number, bx: number, by: number, x: number, y: number) => { const u = bx - ax, v = by - ay, f = Math.min(1, Math.max(0, ((x - ax) * u + (y - ay) * v) / (u * u + v * v || 1))); return Math.hypot(ax + u * f - x, ay + v * f - y); };

/** Lo que un cerco no puede pisar, repartido en una grilla de 10 m para preguntar punto por punto. */
export class Suelos {
  private vias = new Map<string, Via[]>(); private veredas = new Map<string, number[][]>(); private hechos = new Set<string>();
  constructor(private mundo: Pick<Mundo, 'vias' | 'lagos'>, private enManzana: (x: number, z: number) => boolean, private enHueco: (x: number, z: number) => boolean, private edificio: (x: number, z: number) => string | null) {
    for (const [, ancho, , l, tipo = ''] of mundo.vias) {
      const agua = /stream|river|canal/.test(tipo), medio = ancho / 2 + (agua ? 1 : 0.4), clase = agua ? 'agua' : A_PIE.test(tipo) ? 'pie' : 'calle';
      for (let i = 0; i + 3 < l.length; i += 2) { const s: Via = [l[i], l[i + 1], l[i + 2], l[i + 3], medio, clase]; this.celdas(Math.min(s[0], s[2]) - medio, Math.min(s[1], s[3]) - medio, Math.max(s[0], s[2]) + medio, Math.max(s[1], s[3]) + medio, (k) => { const q = this.vias.get(k); q ? q.push(s) : this.vias.set(k, [s]); }); }
    }
  }
  private celdas(x0: number, y0: number, x1: number, y1: number, con: (k: string) => void) { for (let i = Math.floor(x0 / CELDA); i <= x1 / CELDA; i++) for (let j = Math.floor(y0 / CELDA); j <= y1 / CELDA; j++) con(`${i}_${j}`); }
  /** Suma las veredas, las sendas de plaza y las playas de estacionamiento de un cuadrado ya bajado. */
  sumar(k: string, d: DatosChunk) {
    if (this.hechos.has(k)) return; this.hechos.add(k); const [ox, oy] = d.origen;
    const suma = (t: number[]) => { const xs = t.filter((_, i) => !(i % 2)), ys = t.filter((_, i) => i % 2); this.celdas(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), (c) => { const q = this.veredas.get(c); q ? q.push(t) : this.veredas.set(c, [t]); }); };
    for (const s of d.veredas) for (const [v, n] of [[s.v, 3], [s.tapa ?? [], 3], [s.borde ?? [], 4]] as [number[], number][]) for (let i = 0; i + n * 3 <= v.length; i += n * 3) suma([v[i] + ox, v[i + 1] + oy, v[i + n] + ox, v[i + n + 1] + oy, v[i + 2 * n] + ox, v[i + 2 * n + 1] + oy]);
    for (const e of d.edificios) for (const q of e.detalle?.playa ? [e.detalle.playa] : []) for (let i = 0; i + 3 < q.length; i += 4) suma(q.slice(i, i + 4).flatMap((p) => [p[0] + ox, p[1] + oy]));
  }
  /** `casa`: el edificio que se cerca. `cercos`: los que ya están, menos el que se está haciendo. */
  para(casa: string | undefined, cercos: readonly Cerco[]): Pisa {
    const otros = cercos.flatMap(({ porton: _, ...c }) => tramos(c)); // la entrada también es suya: el vecino no se la tapa
    return (x, y) => {
      const c = `${Math.floor(x / CELDA)}_${Math.floor(y / CELDA)}`, manzana = this.enManzana(x, -y), e = this.edificio(x, -y);
      if (e) return e === casa ? 'casa' : 'vecino'; if (this.veredas.get(c)?.some((t) => dentroDe([t], x, y))) return 'vereda';
      for (const [ax, ay, bx, by, medio, clase] of this.vias.get(c) ?? []) if (!(manzana && clase !== 'agua') && lejos(ax, ay, bx, by, x, y) < medio) return clase === 'agua' ? 'agua' : 'calle'; // adentro de una manzana la calle ya está recortada a su ancho de verdad, y los senderos que se ven vienen como veredas: los otros no están dibujados
      if (this.enHueco(x, -y) || this.mundo.lagos.some((l) => l.area.some((a) => dentroDe(a, x, y)))) return 'agua';
      return otros.some((t) => lejos(t.a[0], t.a[1], t.b[0], t.b[1], x, y) < 0.3) ? 'cerco' : '';
    };
  }
}
