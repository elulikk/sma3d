import type { Datos } from './sueltos';

/*
 * Un objeto pegado a una pared: toldo, cartel, pérgola. Se guarda respecto de la pared y no del mundo, así acompaña al edificio cuando se mueve, se gira
 * o se agranda. Acá van las cuentas; lo dibuja pegados.ts.
 */
type Lugar = [este: number, norte: number];
/**
 * `casa`: el edificio, y `en`, dónde estaba al venir. `lado`: cuál de su contorno, o el nombre de la pared en una casa propia. `lados`: cuántos tenía; si al regenerar
 * son otros no se sabe cuál era, y no se dibuja. `s`: en qué parte de la pared va su centro, de 0 a 1. `alto`: metros que se lo subió. El modelo ya viene a su altura, medida desde el piso de la planta baja.
 */
export interface Pegado { id: string; tipo: string; casa: string; en: Lugar; lado: number | string; lados?: number; s: number; alto: number; escala?: number; datos?: Datos }
/** Lo que hace falta saber de un edificio. `nombres`: el de cada pared, en las casas propias. `alto`: metros del piso al alero. */
export interface Obra { anillos: number[][]; origen: Lugar; piso: number; alto: number; nombres?: readonly string[] }
/** Una pared: dónde empieza, para dónde va, para dónde mira y cuánto mide. */
export interface Pano { lado: number; a: Lugar; va: Lugar; afuera: Lugar; largo: number }

export const ladosDeObra = (o: Pick<Obra, 'anillos'>) => o.anillos.reduce((s, r) => s + r.length / 2, 0);
/** Los contornos vienen dados vuelta a la izquierda y los patios al revés; si alguno viene cambiado, lo dice su área. */
const derecho = (r: number[], patio: boolean) => { let s = 0; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; s += r[i] * r[j + 1] - r[j] * r[i + 1]; } return s > 0 !== patio; };
export function panos({ anillos, origen: [ox, oy] }: Pick<Obra, 'anillos' | 'origen'>): Pano[] {
  const l: Pano[] = [];
  anillos.forEach((r, q) => {
    const bien = derecho(r, q > 0) ? 1 : -1;
    for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length, u = r[j] - r[i], v = r[j + 1] - r[i + 1], largo = Math.hypot(u, v), va: Lugar = largo ? [u / largo, v / largo] : [1, 0]; l.push({ lado: l.length, a: [r[i] + ox, r[i + 1] + oy], va, afuera: [va[1] * bien, -va[0] * bien], largo }); }
  });
  return l;
}
/** La pared de algo pegado, o null si ya no está. */
export function panoDe(o: Obra, p: Pick<Pegado, 'lado' | 'lados'>): Pano | null {
  const l = panos(o), k = typeof p.lado === 'string' ? (o.nombres?.indexOf(p.lado) ?? -1) : p.lados === l.length ? p.lado : -1; return l[k]?.largo > 0.05 ? l[k] : null;
}
/** Dónde queda: este, altura y norte del mundo, y el giro con el que su espalda da contra la pared. */
export function dondeVa(o: Obra, p: Pegado): { x: number; y: number; z: number; giro: number; pano: Pano } | null {
  const w = panoDe(o, p); if (!w) return null; const d = w.largo * p.s, sale = 0.03; // despegado apenas, para que no se mezcle con la pared
  return { x: w.a[0] + w.va[0] * d + w.afuera[0] * sale, y: o.piso + p.alto, z: -(w.a[1] + w.va[1] * d + w.afuera[1] * sale), giro: giroDe(w), pano: w };
}
export const giroDe = (w: Pano) => Math.atan2(-w.afuera[0], w.afuera[1]);
/** La pared más cercana a un punto, y en qué metro de ella cae. */
export function panoCerca(o: Obra, [x, y]: Lugar): { pano: Pano; metro: number } | null {
  let mejor: { pano: Pano; metro: number } | null = null, d = Infinity;
  for (const w of panos(o)) { const m = Math.min(w.largo, Math.max(0, (x - w.a[0]) * w.va[0] + (y - w.a[1]) * w.va[1])), q = Math.hypot(w.a[0] + w.va[0] * m - x, w.a[1] + w.va[1] * m - y); if (q < d && w.largo > 0.05) { d = q; mejor = { pano: w, metro: m }; } }
  return mejor;
}
/** Medidas de un objeto de pared, desde el punto donde se pega: a los costados, para abajo y para arriba. */
export interface Caja { x0: number; x1: number; y0: number; y1: number }
const r3 = (v: number) => Math.round(v * 1000) / 1000;
/**
 * Acomoda algo en una pared, sin que pase de sus puntas su punto de apoyo ni se hunda en el piso. `metro`: dónde se quiere su centro. `alto`: dónde se quiere su punto de apoyo.
 * Lo que llega hasta el piso (un pórtico con sus postes) no se sube.
 */
export function acomodar(largo: number, alero: number, c: Caja, metro: number, alto: number): { s: number; alto: number; entra: boolean } {
  const ancho = c.x1 - c.x0, medio = (c.x0 + c.x1) / 2, entra = ancho <= largo + 0.01, m = Math.min(largo, Math.max(0, metro)) - medio; // puede asomar por los costados: queda donde se lo puso
  // lo que llega hasta el piso se apoya en él
  const y = c.y0 < 0.3 ? 0 : Math.max(-c.y0, Math.min(60, alto)); 
  return { s: r3(Math.min(1, Math.max(0, m / largo))), alto: r3(y), entra };
}
/** Si el lugar donde se apunta queda cerca de la altura con que viene, en ese piso o en otro, va ahí. */
export function aSuAltura(alto: number, porPiso: number): number { const y = Math.max(0, Math.round(alto / porPiso)) * porPiso; return Math.abs(y - alto) < 0.55 ? y : alto; }
/** Datos que se pueden guardar: pocos y simples. */
export const datosSanos = (d: unknown): d is Datos => !!d && typeof d === 'object' && !Array.isArray(d) && Object.keys(d).length <= 40 && Object.values(d).every((v) => typeof v === 'boolean' || Number.isFinite(v) || (typeof v === 'string' && v.length <= 60));
