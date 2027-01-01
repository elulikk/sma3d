/**
 * Lo que se desbloquea: cada forma de recorrer el pueblo, salvo caminar, se gana al juntar un pickup que la da.
 * Queda guardado en el navegador. No sabe nada de three.js, así se puede probar solo.
 */
import type { Estilo, Modo } from './jugador';

/** El centro de la plaza San Martín, donde se cae al entrar (este 104, norte 66; en el mundo z va hacia el sur). */
export const CENTRO = { x: 104, z: -66 };

export type Clave = 'bici' | 'auto' | 'lancha' | 'volar' | 'salto' | 'escoba' | 'parca' | 'hipogrifo';
export interface Objeto {
  id: Clave; nombre: string; tecla: number; modo: Modo; estilo?: Estilo;
  /** A cuántos metros hay que pasar para juntarlo. */ radio: number;
}

/** Lo que hay para juntar. Dónde está cada pickup: recogibles.ts. */
export const OBJETOS: Objeto[] = [
  { id: 'bici', nombre: 'Bici', tecla: 5, modo: 'bici', radio: 2.5 },
  { id: 'volar', nombre: 'Traje de vuelo', tecla: 2, modo: 'volar', radio: 3 },
  { id: 'escoba', nombre: 'Escoba voladora', tecla: 8, modo: 'escoba', radio: 3 },
  { id: 'parca', nombre: 'La parca', tecla: 3, modo: 'volar', estilo: 'parca', radio: 3 },
  { id: 'salto', nombre: 'Paracaídas', tecla: 7, modo: 'salto', radio: 3 },
  { id: 'lancha', nombre: 'Lancha', tecla: 6, modo: 'lancha', radio: 3 },
  { id: 'auto', nombre: 'Auto', tecla: 4, modo: 'auto', radio: 3.5 },
  { id: 'hipogrifo', nombre: 'Hipogrifo', tecla: 9, modo: 'hipogrifo', radio: 3.5 },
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
