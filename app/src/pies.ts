import type { DatosSuelo } from './centro';

/*
 * El cuadrado de tierra al pie de un árbol de vereda, cuando el editor lo mueve: la baldosa se cierra donde estaba y se corta donde queda.
 * Lo mismo que hace herramientas/11_chunks.py con los originales, sobre los datos ya cortados.
 */
/** Metros relativos al cuadrado (este, norte), giro del borde y metros de lado. */
export interface Pie { en: [number, number]; giro: number; lado: number; /** Dónde estaba: si ahí había pasto y no tierra, sigue con pasto. */ de?: [number, number] }
const HUNDE = 0.05, CERCA = 0.98, CHICO = 5e-5; // cuánto baja la tierra; hasta dónde llegan los triángulos de un cuadrado de 1,3 m; m² de un triángulo que no vale la pena
type Punto = [number, number, number];
/** Las veredas que se cortan: ni caminos de lote ni plazas. */
export const conCuadrados = (id: string) => !id.startsWith('caminos-') && !id.startsWith('explanada-');

const abanico = (p: Punto[], v: number[], baja = 0) => {
  for (let i = 1; i + 1 < p.length; i++) {
    const [a, b, c] = [p[0], p[i], p[i + 1]]; if (Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2 < CHICO) continue;
    for (const q of [a, b, c]) v.push(q[0], q[1], q[2] - baja);
  }
};
/** Parte un polígono convexo por una recta: primero lo que queda del lado de adentro (d <= 0). */
function partir(p: Punto[], d: (q: Punto) => number): [Punto[], Punto[]] {
  const adentro: Punto[] = [], afuera: Punto[] = [];
  p.forEach((a, i) => {
    const b = p[(i + 1) % p.length], da = d(a), db = d(b); (da <= 0 ? adentro : afuera).push(a); if (da <= 0 === db <= 0) return;
    const f = da / (da - db), m: Punto = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; adentro.push(m); afuera.push(m);
  });
  return [adentro, afuera];
}
/** Saca un cuadrado de una lista de triángulos: lo que queda y lo que había adentro. Null si no lo toca. */
export function recortar(v: number[], { en: [x, y], giro, lado }: Pie): { queda: number[]; sale: number[] } | null {
  const queda: number[] = [], sale: number[] = [], c = Math.cos(giro), s = Math.sin(giro), m = lado / 2, r = lado;
  const lados = [[c, s], [-c, -s], [-s, c], [s, -c]].map(([nx, ny]) => (q: Punto) => (q[0] - x) * nx + (q[1] - y) * ny - m);
  for (let i = 0; i < v.length; i += 9) {
    let p: Punto[] = [0, 3, 6].map((o): Punto => [v[i + o], v[i + o + 1], v[i + o + 2]]);
    const lejos = p.every((q) => q[0] < x - r) || p.every((q) => q[0] > x + r) || p.every((q) => q[1] < y - r) || p.every((q) => q[1] > y + r), restos: Punto[][] = [];
    if (!lejos) for (const d of lados) { const [a, b] = partir(p, d); if (b.length > 2) restos.push(b); p = a; if (p.length < 3) break; }
    const antes = sale.length; if (!lejos && p.length > 2) abanico(p, sale);
    if (sale.length === antes) for (let q = 0; q < 9; q++) queda.push(v[i + q]); else for (const q of restos) abanico(q, queda);
  }
  return sale.length ? { queda, sale } : null;
}
/** Separa los triángulos que están enteros a menos de `CERCA` de alguno de los lugares. */
function separar(v: number[], lugares: [number, number][]): [resto: number[], suyos: number[]] {
  const resto: number[] = [], suyos: number[] = [];
  for (let i = 0; i < v.length; i += 9) { const t = v.slice(i, i + 9), en = lugares.some(([x, y]) => [0, 3, 6].every((o) => Math.hypot(t[o] - x, t[o + 1] - y) < CERCA)); (en ? suyos : resto).push(...t); }
  return [resto, suyos];
}

/** El piso de un cuadrado de 250 m con unos cuadrados de tierra cerrados (`quitar`) y otros abiertos (`poner`). Si ninguno cae en sus veredas, el mismo objeto. */
export function mudarPies<D extends DatosSuelo>(d: D, quitar: [number, number][], poner: Pie[]): D {
  if (!quitar.length && !poner.length) return d;
  let veredas = d.veredas, pasto = d.pasto, umbria = d.umbria ?? [], cambio = false; const conPasto = (pie: Pie) => !!pie.de && separar(d.pasto, [pie.de])[1].length > 0;
  if (quitar.length) {
    veredas = veredas.map((s) => { if (!s.tapa || !conCuadrados(s.id)) return s; const [resto, suyos] = separar(s.tapa, quitar); if (!suyos.length) return s; cambio = true; return { ...s, v: [...s.v, ...suyos], tapa: resto }; });
    const [p, ap] = separar(pasto, quitar), [u, au] = separar(umbria, quitar); if (ap.length || au.length) { cambio = true; pasto = p; umbria = u; }
  }
  for (const pie of poner) veredas = veredas.map((s) => {
    if (!conCuadrados(s.id)) return s; const r = recortar(s.v, pie); if (!r) return s;
    const tierra = r.sale.map((q, i) => (i % 3 === 2 ? q - HUNDE : q)); cambio = true; if (conPasto(pie)) pasto = [...pasto, ...tierra]; else umbria = [...umbria, ...tierra]; return { ...s, v: r.queda, tapa: [...(s.tapa ?? []), ...r.sale] };
  });
  return cambio ? { ...d, veredas, pasto, umbria } : d;
}
