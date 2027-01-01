/**
 * Lo que se desbloquea: cada forma de recorrer el pueblo, salvo caminar, está como un objeto en algún lugar y se gana al encontrarlo.
 * Queda guardado en el navegador. No sabe nada de three.js, así se puede probar solo.
 */
import type { Estilo, Modo } from './jugador';

/** El centro de la plaza San Martín, donde se cae al entrar (este 104, norte 66; en el mundo z va hacia el sur). */
export const CENTRO = { x: 104, z: -66 };

export type Clave = 'bici' | 'auto' | 'lancha' | 'volar' | 'salto' | 'escoba' | 'parca' | 'hipogrifo';
export interface Objeto {
  id: Clave; nombre: string; tecla: number; modo: Modo; estilo?: Estilo; /** Dónde buscar. */ pista: string;
  /** Dónde está (metros al este y al norte). La lancha espera en el muelle. */ en: [number, number]; /** A cuántos metros hay que pasar. */ radio: number;
}

/** De lo más cerca a lo más lejos. */
export const OBJETOS: Objeto[] = [
  { id: 'bici', nombre: 'Bici', tecla: 5, modo: 'bici', pista: 'En la plaza San Martín, cerca de la entrada de la avenida', en: [100, 46], radio: 2.8 },
  { id: 'volar', nombre: 'Traje de vuelo', tecla: 2, modo: 'volar', pista: 'Enfrente de Gendarmería', en: [286, 236], radio: 3 },
  { id: 'escoba', nombre: 'Escoba voladora', tecla: 8, modo: 'escoba', pista: 'En la puerta del Jumbo Express, como para barrer', en: [385, 267], radio: 3 },
  { id: 'parca', nombre: 'La parca', tecla: 3, modo: 'volar', estilo: 'parca', pista: 'Rondando el Bunker', en: [561, 212], radio: 3 },
  { id: 'salto', nombre: 'Paracaídas', tecla: 7, modo: 'salto', pista: 'En el cuartel de Bomberos Voluntarios', en: [632, 367], radio: 3 },
  { id: 'lancha', nombre: 'Lancha', tecla: 6, modo: 'lancha', pista: 'Amarrada en el muelle del Lácar', en: [-446, -457], radio: 9 },
  { id: 'auto', nombre: 'Auto', tecla: 4, modo: 'auto', pista: 'Cargando nafta en la YPF del ACA', en: [909, 344], radio: 5 },
  { id: 'hipogrifo', nombre: 'Hipogrifo', tecla: 9, modo: 'hipogrifo', pista: 'En la playa de La Islita, en la otra punta del lago: a pie por la costa o en lancha', en: [-3772, 362], radio: 5 },
];

/** Qué objeto hace falta para un modo (caminar, ninguno). */
export const claveDe = (modo: Modo, estilo: Estilo = 'traje'): Clave | undefined => (modo === 'caminar' ? undefined : modo === 'volar' && estilo === 'parca' ? 'parca' : modo);

const GUARDADO = 'sma3d.objetos';
type Almacen = Pick<Storage, 'getItem' | 'setItem'>;

export class Desbloqueos {
  private hay = new Set<Clave>();
  constructor(private almacen?: Almacen) {
    try { const g = JSON.parse(almacen?.getItem(GUARDADO) ?? '[]'); if (Array.isArray(g)) for (const o of OBJETOS) if (g.includes(o.id)) this.hay.add(o.id); } catch { /* guardado roto o sin permiso: se empieza de cero */ }
  }
  get cuantos() { return this.hay.size; }
  tiene(id: Clave) { return this.hay.has(id); }
  permite(modo: Modo, estilo?: Estilo) { const c = claveDe(modo, estilo); return !c || this.hay.has(c); }
  /** Devuelve true si es nuevo. */
  encontrar(id: Clave) { if (this.hay.has(id)) return false; this.hay.add(id); this.guardar(); return true; }
  reiniciar() { this.hay.clear(); this.guardar(); }
  private guardar() { try { this.almacen?.setItem(GUARDADO, JSON.stringify([...this.hay])); } catch { /* vale por esta vez */ } }
}
