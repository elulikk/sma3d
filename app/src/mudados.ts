import * as T from 'three';
import { Edificios, type Edificio, type MaterialesEdificios } from './edificios';
import { aplicarEdificio, type CambioEdificio, type Ediciones, type EnManzana, type Lugar } from './ediciones';
import { contornoMudado, marco, mudar, type Traslado } from './mudanza';
import { distancia, muroDe, type Plano } from './planos';
import { MARGEN } from './propias';

/** Un edificio como vino del mapa, con el origen de su cuadrado; null si es una casa simple (esas las mueve casas.ts). */
export type Traer = (id: string, en: Lugar) => Promise<{ e: Edificio; origen: Lugar } | null>;
interface Mudado { id: string; c: CambioEdificio; e: Edificio; origen: Lugar; centro: Lugar; radio: number; obra: Edificios; grupo: T.Group }

const planos = new WeakMap<Traslado, Plano>(); // el mismo dato, el mismo plano: así se sabe cuáles cambiaron
/** El suelo a nivel de los edificios mudados que lo piden. */
export function planosDe(ed: Ediciones): Plano[] {
  return Object.values(ed.edificios).flatMap(({ cambios: { lugar: t, fuera } }) => {
    if (!t || fuera || t.plano === undefined) return []; let p = planos.get(t); if (!p) planos.set(t, (p = { ...huella(contornoMudado(t)), y: t.plano })); return [p];
  });
}
export function huella(contorno: number[]): Omit<Plano, 'y'> { const m = marco(contorno); return { giro: m.eje, rect: [[m.centro[0], -m.centro[1], m.S + MARGEN, m.T + MARGEN]] }; }

/** Los edificios del mapa que el editor movió, giró o agrandó. Se dibujan aparte de los cuadrados: pueden terminar en otro, y se ven a cualquier distancia. */
export class Mudados {
  readonly grupo = new T.Group(); private hechos = new Map<string, Mudado>(); private ed?: Ediciones; private bordes: T.Mesh[] = []; private planos: Plano[] = [];
  constructor(private me: MaterialesEdificios, private traer: Traer, private enManzana: EnManzana, private suelo: (x: number, z: number) => number, private base: (x: number, z: number) => number, private muros: (p: Plano) => T.Mesh[]) {}
  get todos() { return this.hechos.values(); }
  de(id: string) { return this.hechos.get(id); }
  /** Muestra los de este estado. Los que hay que traer aparecen cuando llegan. */
  async editar(ed: Ediciones) {
    this.ed = ed; const va = (c?: CambioEdificio) => (c?.lugar && !c.fuera ? c : undefined);
    for (const [id, h] of this.hechos) if (va(ed.edificios[id]?.cambios) !== h.c) this.sacar(h);
    const l = planosDe(ed); if (l.length !== this.planos.length || l.some((p, i) => p !== this.planos[i])) { this.planos = l; this.apoyar(); }
    await Promise.all(Object.entries(ed.edificios).map(async ([id, { en, cambios, copia }]) => {
      if (!va(cambios) || this.hechos.has(id)) return; const q = await this.traer(copia ?? id, en); if (!q || this.ed!.edificios[id]?.cambios !== cambios || this.hechos.has(id)) return;
      const h = this.armar(id, cambios, q); this.hechos.set(id, h); this.grupo.add(h.grupo);
    }));
  }
  armar(id: string, c: CambioEdificio, { e, origen }: { e: Edificio; origen: Lugar }): Mudado {
    const [ox, oy] = origen, t = c.lugar!, n = mudar(aplicarEdificio({ ...e, id }, c, origen, this.enManzana), t, (x, y) => this.suelo(x + ox, -y - oy)), m = marco(n.anillos[0]), obra = new Edificios({ origen, edificios: [n] }, this.me), grupo = new T.Group(); grupo.add(obra.grupo);
    return { id, c, e: n, origen, centro: [m.centro[0] + ox, m.centro[1] + oy], radio: Math.hypot(m.S, m.T) + 3, obra, grupo };
  }
  soltar(h: Mudado) { this.grupo.remove(h.grupo); h.obra.soltar(); }
  private sacar(h: Mudado) { this.hechos.delete(h.id); this.soltar(h); }
  /** Rehace los muros después de cambiar el terreno de abajo. */
  apoyar() { for (const m of this.bordes) { this.grupo.remove(m); m.geometry.dispose(); } this.bordes = this.planos.flatMap((p) => this.muros(p)); if (this.bordes.length) this.grupo.add(...this.bordes); }
  en(x: number, z: number, margen = 0): Edificio | null { for (const h of this.hechos.values()) if (Math.hypot(x - h.centro[0], z + h.centro[1]) < h.radio + margen && h.obra.en(x, z, margen)) return h.e; return null; }
  choca(x: number, z: number): boolean { return !!this.en(x, z, 0.35) || this.planos.some((p) => { const d = distancia(p, x, z); return d > 0.35 && d < 0.95 && muroDe(Math.abs(this.base(x, z) - p.y)) > 0.7; }); }
  /** Si ahí hay un edificio mudado, con `aire` metros alrededor: no crecen árboles. */
  ocupa(x: number, z: number, aire = 2): boolean { return this.contornos().some((p) => distancia(p, x, z) < aire - MARGEN); }
  private cajas?: { ed: Ediciones; l: Plano[] };
  private contornos() { const { ed } = this; if (!ed) return []; if (this.cajas?.ed !== ed) this.cajas = { ed, l: Object.values(ed.edificios).flatMap(({ cambios: { lugar, fuera } }) => (lugar && !fuera ? [{ ...huella(contornoMudado(lugar)), y: 0 }] : [])) }; return this.cajas!.l; }
}
