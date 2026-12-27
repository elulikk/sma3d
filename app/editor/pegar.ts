import type { Box3 } from 'three';
import { acomodar, aSuAltura, panoCerca, panoDe, type Caja, type Obra, type Pano, type Pegado } from '../src/pegado';

/* Poner y mover lo que va pegado a una pared: cuentas, sin pantalla. */

/** Las medidas de un objeto en metros de la pared: su costado derecho puede ser el comienzo o el final de la pared, según para dónde corra. */
export function cajaEn(w: Pano, b: Pick<Box3, 'min' | 'max'>, escala = 1): Caja {
  const alReves = w.afuera[0] * w.va[1] - w.afuera[1] * w.va[0] > 0; return { x0: (alReves ? -b.max.x : b.min.x) * escala, x1: (alReves ? -b.min.x : b.max.x) * escala, y0: b.min.y * escala, y1: b.max.y * escala };
}
type Sitio = Pick<Pegado, 'lado' | 'lados' | 's' | 'alto'>;
const enLado = (o: Obra, w: Pano): Pick<Pegado, 'lado' | 'lados'> => (o.nombres ? { lado: o.nombres[w.lado] } : { lado: w.lado, lados: o.anillos.reduce((s, r) => s + r.length / 2, 0) });

/** Dónde queda al apuntar a un lugar de un edificio (este, norte, y metros sobre el piso). Va a la altura con que viene el objeto; con `suelta`, justo donde se apunta. */
export function apuntar(o: Obra, en: [number, number], arriba: number, b: Pick<Box3, 'min' | 'max'>, escala = 1, suelta = false): { sitio: Sitio; entra: boolean } | null {
  const q = panoCerca(o, en); if (!q) return null; const c = cajaEn(q.pano, b, escala), quiere = arriba - (c.y0 + c.y1) / 2, a = acomodar(q.pano.largo, o.alto, c, q.metro, suelta ? quiere : aSuAltura(quiere, 2.9));
  return { sitio: { ...enLado(o, q.pano), s: a.s, alto: a.alto }, entra: a.entra };
}
/** Lo vuelve a acomodar en su pared: se corrió, o cambió de tamaño. `metro`: dónde se quiere su centro. */
export function asentar(o: Obra, p: Pegado, b: Pick<Box3, 'min' | 'max'>, metro?: number, alto = p.alto): { p: Pegado; entra: boolean } | null {
  const w = panoDe(o, p); if (!w) return null; const c = cajaEn(w, b, p.escala), a = acomodar(w.largo, o.alto, c, metro ?? w.largo * p.s + (c.x0 + c.x1) / 2, alto); return { p: { ...p, s: a.s, alto: a.alto }, entra: a.entra };
}
/** Otro igual al lado, en la misma pared; si no entra, encimado hacia el lado con más lugar. Null si la pared ya no está. */
export function alLado(o: Obra, p: Pegado, id: string, b: Pick<Box3, 'min' | 'max'>): Pegado | null {
  const w = panoDe(o, p); if (!w) return null; const c = cajaEn(w, b, p.escala), ancho = c.x1 - c.x0, d = w.largo * p.s;
  const m = [d + ancho + 0.3, d - ancho - 0.3].find((v) => v + c.x0 >= -0.01 && v + c.x1 <= w.largo + 0.01) ?? Math.min(w.largo, Math.max(0, d + (d < w.largo / 2 ? 0.3 : -0.3))); return { ...p, id, s: Math.round((m / w.largo) * 1000) / 1000 };
}
/** Las esquinas de la huella de un objeto apoyado en el suelo, y su centro. */
export function huellaDe([x, y]: readonly [number, number], giro: number, escala: number, b: Pick<Box3, 'min' | 'max'>): [number, number][] {
  const k = Math.cos(giro), s = Math.sin(giro); return [[0, 0], [b.min.x, b.min.z], [b.max.x, b.min.z], [b.max.x, b.max.z], [b.min.x, b.max.z]].map(([u, w]) => [x + (u * k + w * s) * escala, y - (w * k - u * s) * escala]);
}
