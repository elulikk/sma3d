import type { Lugar } from './ediciones';

/*
 * Los carteles de madera de las esquinas, con el nombre de las dos calles: los que trae el mapa (carteles.json, de 7_carteles.py) y los que cambia el editor.
 * Los dibuja carteles.ts. Acá no hay nada de three: también lo usa el servidor del editor.
 */
/** Cada poste: este, norte y dos calles (dirección, nombre, sentido); al final, la altura de cada cuadra o -1. */
export interface DatosCarteles { nombres: string[]; postes: number[][] }
/** Una calle del cartel. `giro`: para dónde apunta el nombre (radianes, del este al norte). `sentido`: la flecha, 1 hacia el nombre, -1 al revés, 0 doble mano. `altura`: la de la cuadra, o -1. Sin nombre, no se dibuja. */
export interface Tabla { nombre: string; giro: number; sentido: -1 | 0 | 1; altura: number }
export interface Esquina { en: Lugar; tablas: [arriba: Tabla, abajo: Tabla] }
/** Un cartel cambiado. `de`: dónde estaba el del mapa; sin él, es nuevo. `a`: cómo queda; null, se borró. */
export interface CartelEsquina { id: string; de?: Lugar; a: Esquina | null }

export const LARGO_NOMBRE = 60, ALTO_POSTE = 3.1, TABLA = { ancho: 0.98, alto: 0.42 }, FLECHA = 0.34, ALTURAS = [2.52, 2.0] as const;
/** Metros que puede haberse corrido uno al regenerar y seguir siendo el mismo. */
const CERCA = 1.5, mil = (v: number) => Math.round(v * 1000) / 1000;

export const postesDe = (d: DatosCarteles): Esquina[] => d.postes.map((p) => ({ en: [p[0], p[1]], tablas: [2, 6].map((o, i): Tabla => ({ nombre: d.nombres[p[o + 2]], giro: mil(Math.atan2(p[o + 1], p[o])), sentido: Math.sign(p[o + 3]) as Tabla['sentido'], altura: p[10 + i] ?? -1 })) as Esquina['tablas'] }));
/** El del mapa que corresponde a cada cambio: el más cercano, y cada uno para uno solo. */
export function originales(vienen: readonly Esquina[], l: readonly CartelEsquina[]): Map<Esquina, CartelEsquina> {
  const m = new Map<Esquina, CartelEsquina>(), hechos = new Set<CartelEsquina>();
  for (const [, e, c] of l.flatMap((c) => (c.de ? vienen.map((e) => [Math.hypot(e.en[0] - c.de![0], e.en[1] - c.de![1]), e, c] as const).filter(([d]) => d <= CERCA) : [])).sort((a, b) => a[0] - b[0])) if (!m.has(e) && !hechos.has(c)) { m.set(e, c); hechos.add(c); }
  return m;
}
/** Los que quedan, cada uno con el cambio que lo puso, si hay. */
export function conCarteles(vienen: readonly Esquina[], l: readonly CartelEsquina[] = []): { e: Esquina; cambio?: CartelEsquina }[] {
  const fuera = originales(vienen, l); return [...vienen.filter((e) => !fuera.has(e)).map((e) => ({ e })), ...l.flatMap((c) => (c.a ? [{ e: c.a, cambio: c }] : []))];
}
/** Lo mismo, girado entero. */
export const girada = (e: Esquina, giro: number): Esquina => ({ ...e, tablas: e.tablas.map((t) => { const g = t.giro + giro - e.tablas[0].giro; return { ...t, giro: mil(Math.atan2(Math.sin(g), Math.cos(g))) }; }) as Esquina['tablas'] });
export const nombreDeEsquina = (e: Esquina | null | undefined) => e?.tablas.map((t) => t.nombre).filter(Boolean).join(' y ') || 'Cartel de esquina';

export function esquinaSana(c: Record<string, any>): boolean {
  const num = (v: unknown, a: number, b: number) => typeof v === 'number' && v >= a && v <= b, lugar = (v: unknown) => Array.isArray(v) && v.length === 2 && v.every((n) => num(n, -20000, 20000)), { a } = c;
  if (a === undefined || !c.de && !a || c.de !== undefined && !lugar(c.de)) return false;
  return a === null || typeof a === 'object' && lugar(a.en) && Array.isArray(a.tablas) && a.tablas.length === 2 && a.tablas.every((t: any) => !!t && typeof t === 'object' && typeof t.nombre === 'string' && t.nombre.length <= LARGO_NOMBRE && num(t.giro, -100, 100) && [-1, 0, 1].includes(t.sentido) && Number.isInteger(t.altura) && num(t.altura, -1, 99999));
}
