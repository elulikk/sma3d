/** Datos reales y reglas del suelo que comparten las pruebas del pasto y de la maleza. */
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { Casas } from '../app/src/casas';
import { cajaDe, Manzanas } from '../app/src/centro';
import type { DatosChunk, IndiceChunks } from '../app/src/chunks';
import { Suelos } from '../app/src/suelos';
import { Arroyos } from '../app/src/arroyo';
import { Relieve, cotaAgua, dentroDe, type Mundo } from '../app/src/relieve';

export const ruta = (f: string) => new URL(`../app/public/datos/${f}`, import.meta.url), json = (f: string) => JSON.parse(readFileSync(ruta(f), 'utf-8'));
export const mundo: Mundo = json('mundo.json'), indice: IndiceChunks = json('chunks/indice.json'), crudo = readFileSync(ruta('terreno.bin'));
export const r = new Relieve(Float32Array.from(new Uint16Array(crudo.buffer.slice(crudo.byteOffset, crudo.byteOffset + crudo.length)), (v) => v / 20), mundo.n, mundo.paso, mundo.x0, mundo.y1).conIsla();
export const manzanas = new Manzanas(indice.manzanas, indice.alto, indice.tierra, indice.borde, indice.rampas), escalon = (x: number, z: number) => manzanas.escalon(x, z);
const todos = Object.keys(indice.chunks).map((k) => json(`chunks/${k}.json`) as DatosChunk);
export const cerca = (x: number, y: number) => todos.filter((d) => x > d.origen[0] - 60 && x < d.origen[0] + 310 && y < d.origen[1] + 60 && y > d.origen[1] - 310);
export const arroyos = new Arroyos(json('arroyos.json')), suelos = new Suelos(r, mundo, indice, escalon, arroyos.d.huecos);
const casas = new Casas(new Uint8Array(inflateSync(readFileSync(ruta('casas.bin'))))); suelos.sumarCasas(casas.todas.map((c) => c.anillo));

export const LUGARES = { plaza: [81, -72, 200], avenida: [-150, 60, 120], altos: [1077, -904, 260], arroyo: [-60, -560, 200], casas: [4980, -2700, 160], sarmiento: [472, -238, 90] } as const;
/** Triángulos y tramos de calle repartidos en celdas de 10 m, para no recorrerlos todos con cada mata. */
class Grilla<E> {
  private m = new Map<string, E[]>();
  poner(e: E, xs: number[], ys: number[], margen = 0) {
    for (let i = Math.floor((Math.min(...xs) - margen) / 10); i * 10 <= Math.max(...xs) + margen; i++) for (let j = Math.floor((Math.min(...ys) - margen) / 10); j * 10 <= Math.max(...ys) + margen; j++) {
      const k = `${i}_${j}`; this.m.has(k) ? this.m.get(k)!.push(e) : this.m.set(k, [e]);
    }
  }
  en(x: number, y: number) { return this.m.get(`${Math.floor(x / 10)}_${Math.floor(y / 10)}`) ?? []; }
}
const pisos = new Grilla<{ que: string; a: number[][] }>(), calles = new Grilla<number[]>();
for (const d of todos) {
  const [ox, oy] = d.origen, sumar = (que: string, v: number[]) => { for (let i = 0; i < v.length; i += 9) { const t = [v[i] + ox, v[i + 1] + oy, v[i + 3] + ox, v[i + 4] + oy, v[i + 6] + ox, v[i + 7] + oy]; pisos.poner({ que, a: [t] }, [t[0], t[2], t[4]], [t[1], t[3], t[5]]); } };
  for (const v of d.veredas) sumar('vereda', v.v); sumar('cordón', d.cordon);
  for (const e of d.edificios) { const a = e.anillos.map((l) => l.map((v, i) => v + (i % 2 ? oy : ox))); pisos.poner({ que: 'casa', a }, a[0].filter((_, i) => i % 2 === 0), a[0].filter((_, i) => i % 2)); }
}
for (const [, ancho, , p] of mundo.vias) for (let i = 0; i + 3 < p.length; i += 2) if (Object.values(LUGARES).some(([x, z, l]) => Math.min(p[i], p[i + 2]) < x + l && Math.max(p[i], p[i + 2]) > x - l && Math.min(p[i + 1], p[i + 3]) < l - z && Math.max(p[i + 1], p[i + 3]) > -z - l))
  calles.poner([p[i], p[i + 1], p[i + 2], p[i + 3], ancho / 2], [p[i], p[i + 2]], [p[i + 1], p[i + 3]], ancho / 2);
const conCaja = (l: number[][][]) => l.map((a) => ({ a, ...cajaDe(a[0]) })), rios = conCaja(mundo.rios), asfalto = conCaja(indice.asfalto);
const pisa = (l: typeof rios, x: number, y: number) => l.some((q) => x > q.x0 && x < q.x1 && y > q.y0 && y < q.y1 && dentroDe(q.a, x, y));

/** Anota en `mal` todo lo que un punto no tendría que pisar. */
export function pisando(m: { x: number; y: number; z: number; clase?: number }, mal: Record<string, number>) {
  const x = m.x, y = -m.z, anotar = (q: string) => (mal[q] = (mal[q] ?? 0) + 1), enManzana = indice.manzanas.some((a) => dentroDe([a], x, y));
  if (pisa(rios, x, y) || arroyos.enHueco(x, m.z) || cotaAgua(mundo.lagos, x, m.z) > m.y) anotar('agua');
  if (casas.en(x, m.z)) anotar('casa simple');
  for (const { que, a } of pisos.en(x, y)) if ((que === 'casa' || enManzana) && dentroDe(a, x, y)) anotar(que);
  if (enManzana) return; // el asfalto se mete 30 cm debajo de manzanas y canteros, y ahí el piso tapa también lo pintado
  if (pisa(asfalto, x, y)) anotar('asfalto');
  for (const [ax, ay, bx, by, medio] of calles.en(x, y)) {
    const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
    if (Math.hypot(ax + dx * t - x, ay + dy * t - y) < medio) anotar('calle');
  }
}
