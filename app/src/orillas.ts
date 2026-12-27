import type { DatosArroyos } from './arroyo';
import { dentroDe, type Mundo } from './relieve';

/*
 * Orillas irregulares. Los datos traen cada arroyo parejo como una acequia; acá cada orilla entra y sale según el lugar del mapa (siempre igual en cada
 * lugar, así que vale para los del mapa, los corridos y los dibujados) y se rehacen con ellas las alturas del borde y los huecos del terreno.
 * No se mueven: las puntas, los puentes, las pasarelas ni las juntas con otro arroyo; y hacia afuera nunca se llega a una calle ni se entra en una manzana. Sin three.js.
 */
const POR = 7, CADA = 2;
type Alto = (x: number, y: number) => number;
type Tramo = [number, number, number, number, number, ...number[]]; // dos puntas, medio ancho y lo que haga falta

const L = Math.hypot, r2 = (v: number) => Math.round(v * 100) / 100;
const suave = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const sorteo = (i: number, j: number, s: number) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(s, 1442695041); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
/** De -1 a 1, suave. */
export function ruido(x: number, y: number, s: number) {
  const i = Math.floor(x), j = Math.floor(y), u = suave(0, 1, x - i), v = suave(0, 1, y - j), a = sorteo(i, j, s), b = sorteo(i + 1, j, s), c = sorteo(i, j + 1, s), d = sorteo(i + 1, j + 1, s);
  return 2 * (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) - 1;
}

/** Tramos repartidos en celdas, para preguntar solo por los de cerca. `aire`: hasta qué distancia del tramo se lo quiere encontrar. */
class Cerca<T extends Tramo = Tramo> {
  private m = new Map<string, T[]>();
  constructor(private lado: number) {}
  poner(t: T, aire: number) {
    const [a, b, c, d, w] = t, m = aire + w, l = this.lado;
    for (let i = Math.floor((Math.min(a, c) - m) / l); i <= Math.floor((Math.max(a, c) + m) / l); i++) for (let j = Math.floor((Math.min(b, d) - m) / l); j <= Math.floor((Math.max(b, d) + m) / l); j++) { const k = `${i}_${j}`, q = this.m.get(k); q ? q.push(t) : this.m.set(k, [t]); }
  }
  en(x: number, y: number): readonly T[] { return this.m.get(`${Math.floor(x / this.lado)}_${Math.floor(y / this.lado)}`) ?? []; }
}
/** Dónde cae un punto a lo largo de un tramo (0 a 1) y a cuántos metros. */
function sobre([a, b, c, d]: Tramo, x: number, y: number): [number, number] { const u = c - a, v = d - b, t = Math.min(1, Math.max(0, ((x - a) * u + (y - b) * v) / (u * u + v * v || 1))); return [t, L(a + u * t - x, b + v * t - y)]; }
/** Metros al borde del más cercano (hasta `tope`). */
const aire = (c: Cerca, x: number, y: number, tope: number) => c.en(x, y).reduce((m, t) => Math.min(m, sobre(t, x, y)[1] - t[4]), tope);

/** Cuánto entra (negativo) o sale una orilla de `w` metros de ancho en un punto. */
export function vaiven(x: number, y: number, w: number, lado: number): number {
  const ancho = ruido(x / 29, y / 29, 3) * Math.min(2.2, w * 0.14), grande = ruido(x / 11, y / 11, 11 + lado) * Math.min(3.4, w * 0.27), chico = ruido(x / 4.7, y / 4.7, 29 + lado) * Math.min(1.7, w * 0.15);
  return Math.max(-Math.min(3.8, w * 0.22), Math.min(Math.max(0, Math.min(2, (w - 5.8) * 0.3)), (ancho + grande + chico) * 1.25));
}

/** (orilla izquierda, orilla derecha): cuánto se corre cada una, en metros al este y al norte. */
type Ida = [number, number, number, number];

export function conOrillas(d: DatosArroyos, vias: Mundo['vias'], manzanas: number[][], alto: Alto): DatosArroyos {
  const cuadras = manzanas.map((a) => { const x = a.filter((_, i) => !(i % 2)), y = a.filter((_, i) => i % 2); return { a, x0: Math.min(...x), x1: Math.max(...x), y0: Math.min(...y), y1: Math.max(...y) }; });
  const enManzana = (x: number, y: number) => cuadras.some((q) => x > q.x0 && x < q.x1 && y > q.y0 && y < q.y1 && dentroDe([q.a], x, y));
  const quietos = new Cerca(16), calles = new Cerca(16), otros = new Cerca<[number, number, number, number, number, number]>(16);
  for (const p of d.puentes) {
    for (let i = 0; i + 5 < p.piso.length; i += 6) for (let k = 0; k < 3; k++) { const a = i + k * 2, b = i + ((k + 1) % 3) * 2; quietos.poner([p.piso[a], p.piso[a + 1], p.piso[b], p.piso[b + 1], 0], 9); }
    for (const l of [...p.lados, ...(p.aletas ?? []), ...(p.estribos ?? [])]) for (let i = 0; i + 3 < l.length; i += 2) quietos.poner([l[i], l[i + 1], l[i + 2], l[i + 3], 0], 9);
  }
  for (const [ax, ay, bx, by, w] of d.pasarelas) quietos.poner([ax, ay, bx, by, w / 2], 9);
  for (const [tipo, w, , p] of vias) if (tipo < 2) for (let i = 0; i + 3 < p.length; i += 2) calles.poner([p[i], p[i + 1], p[i + 2], p[i + 3], w / 2], 7);
  d.cauces.forEach(({ e }, n) => { for (let o = 0; o + POR < e.length; o += POR) { const q = o + POR; otros.poner([(e[o] + e[o + 2]) / 2, (e[o + 1] + e[o + 3]) / 2, (e[q] + e[q + 2]) / 2, (e[q + 1] + e[q + 3]) / 2, L(e[o] - e[o + 2], e[o + 1] - e[o + 3]) / 2, n], 9); } });

  const bordes = new Cerca<[number, number, number, number, number, number, number, number, number]>(8); // cada tramo de orilla como venía, y cuánto se corre cada punta
  const cauces = d.cauces.map(({ nombre, e }, n) => {
    const m = e.length / POR, sale = [...e], idas: Ida[] = [];
    for (let i = 0; i < m; i++) {
      const o = i * POR, w = L(e[o] - e[o + 2], e[o + 1] - e[o + 3]), punta = suave(1, 10, i * CADA) * suave(1, 10, (m - 1 - i) * CADA), ida: Ida = [0, 0, 0, 0];
      for (const lado of [0, 1]) {
        const k = o + lado * 2, j = o + (1 - lado) * 2, x = e[k], y = e[k + 1], nx = (x - e[j]) / (w || 1), ny = (y - e[j + 1]) / (w || 1);
        let junta = 9; for (const t of otros.en(x, y)) if (t[5] !== n) junta = Math.min(junta, sobre(t, x, y)[1] - t[4]);
        let v = vaiven(x, y, w, lado) * punta * suave(1.5, 8, aire(quietos, x, y, 9)) * suave(1, 8, junta);
        if (v > 0) v = Math.min(v, Math.max(0, aire(calles, x, y, 7) - 4.2)); // ni la calle ni su vereda
        while (v > 0 && [0.5, 1.2].some((m) => enManzana(x + nx * (v + m), y + ny * (v + m)))) v = Math.max(0, v - 0.4); // ni la manzana, con sus casas
        // El borde nunca queda bajo el agua ni muy alto sobre ella: donde el terreno no da, se corre menos
        const antes = alto(x, y), agua = e[o + 6], cota = e[o + 4 + lado];
        for (let intento = 0; v && intento < 4; intento++) { const h = cota + alto(x + nx * v, y + ny * v) - antes; if (h >= Math.min(cota, agua + 0.35) && h <= Math.max(cota, agua + 3)) break; v = intento < 3 ? v / 2 : 0; }
        if (Math.abs(v) < 0.02) continue;
        ida[lado * 2] = nx * v; ida[lado * 2 + 1] = ny * v;
        sale[k] = r2(x + nx * v); sale[k + 1] = r2(y + ny * v); sale[o + 4 + lado] = r2(cota + alto(sale[k], sale[k + 1]) - antes);
      }
      idas.push(ida);
    }
    for (let i = 0; i + 1 < m; i++) for (const q of [0, 2]) { const a = i * POR + q, b = a + POR; bordes.poner([e[a], e[a + 1], e[b], e[b + 1], 0, idas[i][q], idas[i][q + 1], idas[i + 1][q], idas[i + 1][q + 1]], 0.4); }
    return { nombre, e: sale };
  });

  /** Lo que se corre un punto del contorno de un hueco: el de la orilla que pasa por ahí, o nada (los cortes de calles y puentes). */
  const corrido = (x: number, y: number): [number, number] => {
    let mejor = 0.35, va: [number, number] = [x, y];
    for (const t of bordes.en(x, y)) { const [f, l] = sobre([t[0], t[1], t[2], t[3], 0], x, y); if (l < mejor) { mejor = l; va = [r2(x + t[5] + (t[7] - t[5]) * f), r2(y + t[6] + (t[8] - t[6]) * f)]; } }
    return va;
  };
  const huecos = d.huecos.map((h) => h.map((a) => {
    const sale: number[] = [];
    for (let i = 0; i < a.length; i += 2) { // los lados largos se parten, para que sigan la orilla
      const x = a[i], y = a[i + 1], u = a[(i + 2) % a.length] - x, v = a[(i + 3) % a.length] - y, n = Math.max(1, Math.ceil(L(u, v)));
      for (let k = 0; k < n; k++) sale.push(...corrido(x + (u * k) / n, y + (v * k) / n));
    }
    return sale;
  }));
  return { ...d, cauces, huecos };
}
