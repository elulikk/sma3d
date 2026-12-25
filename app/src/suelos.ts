import { esPatio } from './patios';
import { cajaDe } from './centro';
import type { DatosChunk, IndiceChunks } from './chunks';
import type { Mundo, Relieve } from './relieve';
import { banquinas, type DatosRutas } from './rutasDatos';

/** Qué hay en cada punto del suelo y dónde puede crecer algo. Lo usan el pasto (pasto.ts) y los arbustos y piedras (maleza.ts). Sin three.js: se prueba solo. */
export const CLASE = { pasto: 0, lote: 1, borde: 2, terreno: 3, umbria: 4 } as const;

export interface Caja { x0: number; y0: number; x1: number; y1: number }
const toca = (a: Caja, b: Caja, m = 0) => a.x0 < b.x1 + m && a.x1 > b.x0 - m && a.y0 < b.y1 + m && a.y1 > b.y0 - m;
export const suave = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export const resto = (v: number) => v - Math.floor(v);
export const azarDe = (a: number, b: number) => resto(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);
/** Manchones de varios metros, de 0 a 1: dónde el pasto crece más y dónde menos. */
export const manchon = (x: number, z: number) => 0.5 + 0.25 * (Math.sin(x * 0.31 + 2.1 * Math.sin(z * 0.17)) + Math.sin(z * 0.43 - 1.7 * Math.sin(x * 0.23)));

/** Lados de un polígono que importan para saber si un punto de la caja está adentro (se mira hacia el este): en una baldosa quedan muy pocos. */
function lados(anillos: number[][], c: Caja, ox = 0, oy = 0): number[] {
  const l: number[] = [];
  for (const a of anillos) for (let i = 0, j = a.length - 2; i < a.length; j = i, i += 2) {
    const ax = a[i] + ox, ay = a[i + 1] + oy, bx = a[j] + ox, by = a[j + 1] + oy;
    if (Math.max(ay, by) >= c.y0 && Math.min(ay, by) <= c.y1 && Math.max(ax, bx) >= c.x0) l.push(ax, ay, bx, by);
  }
  return l;
}
function dentro(l: number[], x: number, y: number) {
  let s = false;
  for (let i = 0; i < l.length; i += 4) if (l[i + 1] > y !== l[i + 3] > y && x < ((l[i + 2] - l[i]) * (y - l[i + 1])) / (l[i + 3] - l[i + 1]) + l[i]) s = !s;
  return s;
}

type Fijo = Caja & { a: number[][]; filas?: Map<number, number[]> };
const FILA = 16; // metros
/** `lados`, para lo que no se mueve. En los contornos largos (la calzada de todo el pueblo es uno solo) los lados quedan repartidos en filas: se miran solo las de la caja. */
function ladosDe(q: Fijo, c: Caja): number[] {
  if (q.a.reduce((n, a) => n + a.length, 0) < 200) return lados(q.a, c);
  if (!q.filas) {
    q.filas = new Map();
    for (const a of q.a) for (let i = 0, j = a.length - 2; i < a.length; j = i, i += 2) {
      const y0 = Math.floor(Math.min(a[i + 1], a[j + 1]) / FILA), y1 = Math.floor(Math.max(a[i + 1], a[j + 1]) / FILA);
      for (let k = y0; k <= y1; k++) { const l = q.filas.get(k); l ? l.push(a[i], a[i + 1], a[j], a[j + 1], y0) : q.filas.set(k, [a[i], a[i + 1], a[j], a[j + 1], y0]); }
    }
  }
  const l: number[] = [], desde = Math.floor(c.y0 / FILA);
  for (let k = desde; k <= Math.floor(c.y1 / FILA); k++) {
    const f = q.filas.get(k); if (!f) continue;
    for (let i = 0; i < f.length; i += 5) {
      if (Math.max(f[i + 4], desde) !== k) continue; // un lado que cruza varias filas cuenta una sola vez
      const ax = f[i], ay = f[i + 1], bx = f[i + 2], by = f[i + 3];
      if (Math.max(ay, by) >= c.y0 && Math.min(ay, by) <= c.y1 && Math.max(ax, bx) >= c.x0) l.push(ax, ay, bx, by);
    }
  }
  return l;
}
const conCaja = (l: number[][][]): Fijo[] => l.map((a) => ({ a, ...cajaDe(a[0]) }));

export class Suelos {
  private vias: (Caja & { tipo: number; medio: number; p: number[] })[];
  private agua: (Fijo & { cota: number })[];
  /** Si las orillas de los arroyos van más tupidas (ajuste "Orillas frondosas"). */ frondoso = true;
  private asfalto: Fijo[]; private manzanas: Fijo[]; private huecos: Fijo[]; private casas: Fijo[] = [];
  /** `escalon`: cuánto se levanta el piso sobre el relieve. `huecos`: polígonos donde el terreno está sacado (los cauces de arroyo.ts). `rutas`: en su banquina tampoco crece nada. */
  constructor(readonly r: Relieve, m: Mundo, d: Pick<IndiceChunks, 'manzanas' | 'asfalto'>, readonly escalon: (x: number, z: number) => number, huecos: number[][][] = [], rutas?: DatosRutas) {
    this.vias = [...m.vias.map(([tipo, ancho, , p]) => ({ tipo, medio: ancho / 2, p })), ...banquinas(rutas).map((b) => ({ tipo: 1, ...b }))].map((v) => ({ ...v, ...cajaDe(v.p) }));
    this.agua = [...conCaja(m.rios).map((a) => ({ ...a, cota: Infinity })), ...m.lagos.flatMap((l) => conCaja(l.area).map((a) => ({ ...a, cota: l.cota })))];
    this.asfalto = conCaja(d.asfalto); this.manzanas = conCaja(d.manzanas.map((a) => [a])); this.huecos = conCaja(huecos);
  }

  /** Suma edificios que no vienen en los cuadrados (casas.ts): un contorno cada uno, en (este, norte). */
  sumarCasas(anillos: number[][]) { this.casas = this.casas.concat(conCaja(anillos.map((a) => [a]))); }

  /** Junta lo que hay en una caja (este, norte), para después preguntar punto por punto sin recorrer todo el mapa. */
  *mirar(c: Caja, datos: DatosChunk[]): Generator<void, Sitio> {
    const cerca = <E extends Caja>(l: E[], m = 0) => l.filter((q) => toca(q, c, m)), t = new Sitio(this.r);
    t.manzanas = cerca(this.manzanas).map((q) => ladosDe(q, c)); t.asfalto = cerca(this.asfalto).map((q) => ladosDe(q, c)); t.huecos = cerca(this.huecos).map((q) => ladosDe(q, c));
    t.agua = cerca(this.agua).map((q) => ({ l: ladosDe(q, c), cota: q.cota }));
    const tramo = (l: number[], ax: number, ay: number, bx: number, by: number, medio: number, tipo: number, m: number) => {
      if (Math.min(ax, bx) < c.x1 + m && Math.max(ax, bx) > c.x0 - m && Math.min(ay, by) < c.y1 + m && Math.max(ay, by) > c.y0 - m) l.push(ax, ay, bx - ax, by - ay, medio, tipo);
    };
    for (const v of cerca(this.vias, 24)) for (let k = 0; k + 3 < v.p.length; k += 2) {
      tramo(t.tramos, v.p[k], v.p[k + 1], v.p[k + 2], v.p[k + 3], v.medio, v.tipo, v.medio + 2);
      if (v.tipo === 2) tramo(t.costas, v.p[k], v.p[k + 1], v.p[k + 2], v.p[k + 3], v.medio, 2, v.medio + RIBERA);
    }
    for (const q of [...cerca(this.agua, RIBERA), ...cerca(this.huecos, RIBERA)]) for (const a of q.a) for (let i = 0, j = a.length - 2; i < a.length; j = i, i += 2) tramo(t.costas, a[j], a[j + 1], a[i], a[i + 1], 0, 'cota' in q && q.cota !== Infinity ? 3 : 2, RIBERA);
    const ancha = { x0: c.x0 - 1, y0: c.y0 - 1, x1: c.x1 + 1, y1: c.y1 + 1 };
    for (const { a, ...q } of cerca(this.casas, 16)) t.casas.push({ ...q, l: toca(q, c, 1) ? lados(a, ancha) : [] });
    yield;
    for (const d of datos) {
      const [ox, oy] = d.origen;
      const juntar = (v: number[], n: number, clase: number) => {
        for (let k = 0; k < v.length; k += n * 3) {
          const ax = v[k] + ox, ay = v[k + 1] + oy, bx = v[k + n] + ox, by = v[k + n + 1] + oy, ex = v[k + 2 * n] + ox, ey = v[k + 2 * n + 1] + oy;
          if (Math.max(ax, bx, ex) < c.x0 || Math.min(ax, bx, ex) > c.x1 || Math.max(ay, by, ey) < c.y0 || Math.min(ay, by, ey) > c.y1) continue;
          const area = (bx - ax) * (ey - ay) - (ex - ax) * (by - ay); if (Math.abs(area) < 1e-6) continue;
          t.tris.push([clase, ax, ay, bx, by, ex, ey, 1 / area, ...(n === 4 ? [v[k + 3], v[k + 7], v[k + 11]] : [1, 1, 1])]);
        }
      };
      for (const v of d.veredas) juntar(v.v, 3, -1); // primero: donde se tocan, manda la baldosa
      juntar(d.pasto, 3, CLASE.pasto); juntar(d.lote, 3, CLASE.lote); juntar(d.umbria ?? [], 3, CLASE.umbria);
      for (const v of d.veredas) if (v.borde) juntar(v.borde, 4, CLASE.borde);
      yield;
      for (const e of d.edificios) {
        const b = cajaDe(e.anillos[0]), q = { x0: b.x0 + ox, x1: b.x1 + ox, y0: b.y0 + oy, y1: b.y1 + oy };
        if (toca(q, c, 16)) t.casas.push({ ...q, l: toca(q, c, 1) ? lados(e.anillos, ancha, ox, oy) : [] });
      }
      yield;
    }
    return t;
  }
}

/** Hasta cuántos metros del agua se considera orilla. */
export const ORILLA = 8;
/** Hasta cuántos metros de un arroyo o un río la vegetación es más tupida. En los lagos, no. */
export const RIBERA = 13;

/** Lo que hay en una caja. Después de `en`, quedan acá los datos del punto. */
export class Sitio {
  manzanas: number[][] = []; asfalto: number[][] = []; huecos: number[][] = []; agua: { l: number[]; cota: number }[] = [];
  /** Tramos de calle y arroyo, y costas: punta, largo en cada eje, medio ancho y tipo. */
  tramos: number[] = []; costas: number[] = [];
  /** Triángulos del piso: clase (-1 si no lleva pasto), tres vértices, 1/área y la parte de la subida en cada vértice. */
  tris: number[][] = []; casas: (Caja & { l: number[] })[] = [];
  clase = 0; /** De 0, contra una calle, a 1. */ vigor = 1; /** Altura del relieve, sin el escalón. */ piso = 0; /** Metros a la casa más cercana, hasta 16. */ casa = 16;
  constructor(private r: Relieve) {}

  /** Si en ese punto puede crecer algo: no es calzada, vereda, sendero, cordón, casa, agua ni cauce. */
  en(x: number, z: number): boolean {
    const y = -z; let clase: number = CLASE.terreno, parte = 1;
    if (this.manzanas.some((l) => dentro(l, x, y))) {
      clase = -1;
      for (const t of this.tris) {
        const u = ((t[3] - t[1]) * (y - t[2]) - (x - t[1]) * (t[4] - t[2])) * t[7], v = ((x - t[1]) * (t[6] - t[2]) - (t[5] - t[1]) * (y - t[2])) * t[7]; // pesos del tercer vértice y del segundo
        if (u >= 0 && v >= 0 && u + v <= 1) { clase = t[0]; parte = t[8] * (1 - u - v) + t[9] * v + t[10] * u; break; }
      }
      if (clase < 0 || (clase === CLASE.lote && esPatio(x, y))) return false;
    }
    let vigor = clase === CLASE.borde ? suave(0.22, 0.8, parte) : clase === CLASE.umbria ? 0.16 : 1;
    if (clase === CLASE.terreno) {
      if (this.asfalto.some((l) => dentro(l, x, y))) return false;
      const { tramos } = this;
      for (let q = 0; q < tramos.length && vigor > 0; q += 6) {
        const d = aTramo(tramos, q, x, y), orilla = Math.min(1, tramos[q + 4] / 2); // el borde de la tierra se pinta en degradé (ver vias.ts)
        vigor = Math.min(vigor, tramos[q + 5] === 1 ? suave(0.45 * orilla, 1.6 * orilla, d) : suave(0.3, 1, d));
      }
    }
    if (clase === CLASE.terreno) vigor *= 1 - this.r.talud(x, z); // en la tierra recién cavada no crece nada
    if (vigor < 0.02) return false;
    const piso = this.r.altura(x, z);
    if (this.huecos.some((l) => dentro(l, x, y)) || this.agua.some((w) => piso < w.cota + 0.15 && dentro(w.l, x, y))) return false;
    let casa = 16;
    for (const q of this.casas) casa = Math.min(casa, Math.hypot(Math.max(q.x0 - x, 0, x - q.x1), Math.max(q.y0 - y, 0, y - q.y1)));
    if (casa < 0.3 && this.casas.some((q) => q.l.length && (dentro(q.l, x, y) || dentro(q.l, x + 0.25, y) || dentro(q.l, x - 0.25, y) || dentro(q.l, x, y + 0.25) || dentro(q.l, x, y - 0.25)))) return false;
    this.clase = clase; this.vigor = vigor; this.piso = piso; this.casa = casa;
    return true;
  }
  /** Metros a la orilla de agua más cercana, hasta ORILLA. */
  /** De 0, lejos de todo arroyo, a 1 en la orilla. */
  ribera(x: number, z: number) { let d = RIBERA; for (let q = 0; q < this.costas.length; q += 6) if (this.costas[q + 5] === 2) d = Math.min(d, Math.abs(aTramo(this.costas, q, x, -z))); return 1 - suave(4, RIBERA, d); }
  orilla(x: number, z: number) { let d = ORILLA; for (let q = 0; q < this.costas.length; q += 6) d = Math.min(d, Math.abs(aTramo(this.costas, q, x, -z))); return d; }
}

/** Metros de un punto al borde de un tramo; negativo adentro. */
function aTramo(l: number[], q: number, x: number, y: number) {
  const dx = l[q + 2], dy = l[q + 3], px = x - l[q], py = y - l[q + 1], f = Math.min(1, Math.max(0, (px * dx + py * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - dx * f, py - dy * f) - l[q + 4];
}
