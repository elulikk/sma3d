import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cajaDe, Manzanas } from '../app/src/centro';
import type { DatosChunk, IndiceChunks } from '../app/src/chunks';
import { BALDOSA, CLASE, Sembrador, cuantas, nuevaSiembra } from '../app/src/pasto';
import { Relieve, cotaAgua, dentroDe, type Mundo } from '../app/src/relieve';

const ruta = (f: string) => new URL(`../app/public/datos/${f}`, import.meta.url), json = (f: string) => JSON.parse(readFileSync(ruta(f), 'utf-8'));
const mundo: Mundo = json('mundo.json'), indice: IndiceChunks = json('chunks/indice.json'), crudo = readFileSync(ruta('terreno.bin'));
const r = new Relieve(Float32Array.from(new Uint16Array(crudo.buffer.slice(crudo.byteOffset, crudo.byteOffset + crudo.length)), (v) => v / 20), mundo.n, mundo.paso, mundo.x0, mundo.y1);
const manzanas = new Manzanas(indice.manzanas, indice.alto, indice.tierra, indice.borde), escalon = (x: number, z: number) => manzanas.escalon(x, z);
const todos = Object.keys(indice.chunks).map((k) => json(`chunks/${k}.json`) as DatosChunk);
const cerca = (x: number, y: number) => todos.filter((d) => x > d.origen[0] - 60 && x < d.origen[0] + 310 && y < d.origen[1] + 60 && y > d.origen[1] - 310);
const sembrador = new Sembrador(r, mundo, indice, escalon);

interface Mata { x: number; y: number; z: number; alto: number; clase: number }
/** Todas las matas de un cuadrado de `lado` metros con centro en (x, z). */
function matas(x: number, z: number, lado: number, s = sembrador, tope = 700): Mata[] {
  const l: Mata[] = [], q = nuevaSiembra(tope);
  for (let j = Math.floor((z - lado / 2) / BALDOSA); j * BALDOSA < z + lado / 2; j++) for (let i = Math.floor((x - lado / 2) / BALDOSA); i * BALDOSA < x + lado / 2; i++) {
    const g = s.sembrar(i, j, cerca(i * BALDOSA + 5, -j * BALDOSA - 5), q); let p = g.next(); while (!p.done) p = g.next();
    for (let k = 0; k < p.value; k++) l.push({ x: q.pos[k * 4], y: q.pos[k * 4 + 1], z: q.pos[k * 4 + 2], alto: q.pos[k * 4 + 3], clase: q.dat[k * 4 + 1] });
  }
  return l;
}
const LUGARES = { plaza: [81, -72, 200], avenida: [-150, 60, 120], altos: [1077, -904, 260], arroyo: [-60, -560, 200] } as const;
const sembrado = Object.entries(LUGARES).map(([n, [x, z, l]]) => [n, matas(x, z, l)] as const);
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

describe('pasto', () => {
  it.each(sembrado)('%s: hay, y ninguna mata cae en asfalto, calle, agua, vereda, sendero, cordón ni casa', (_, l) => {
    expect(l.length).toBeGreaterThan(2000);
    const mal: Record<string, number> = {}, anotar = (q: string) => (mal[q] = (mal[q] ?? 0) + 1);
    for (const m of l) {
      const x = m.x, y = -m.z;
      if (pisa(rios, x, y) || cotaAgua(mundo.lagos, x, m.z) > m.y) anotar('agua');
      for (const { que, a } of pisos.en(x, y)) if ((que === 'casa' || m.clase !== CLASE.terreno) && dentroDe(a, x, y)) anotar(que);
      if (m.clase !== CLASE.terreno) continue; // el asfalto se mete 30 cm debajo de manzanas y canteros, y ahí el piso tapa también lo pintado
      if (pisa(asfalto, x, y)) anotar('asfalto');
      for (const [ax, ay, bx, by, medio] of calles.en(x, y)) {
        const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
        if (Math.hypot(ax + dx * t - x, ay + dy * t - y) < medio) anotar('calle');
      }
    }
    expect(mal).toEqual({});
  });
  it('apoya justo en el piso, y en la plaza es más corto y parejo que en baldíos y ladera', () => {
    for (const [, l] of sembrado) for (const m of l) expect(Math.abs(m.y - r.altura(m.x, m.z) - escalon(m.x, m.z))).toBeLessThan(0.001);
    const de = (c: number) => sembrado.flatMap(([, l]) => l.filter((m) => m.clase === c).map((m) => m.alto)), max = (l: number[]) => l.reduce((a, b) => Math.max(a, b), 0);
    for (const c of Object.values(CLASE)) expect(de(c).length, `clase ${c}`).toBeGreaterThan(50);
    expect(max(de(CLASE.pasto))).toBeLessThan(0.12); expect(max(de(CLASE.lote))).toBeGreaterThan(0.3); expect(max(de(CLASE.terreno))).toBeGreaterThan(0.3); expect(max(de(CLASE.terreno))).toBeLessThan(0.6);
  });
  it('no sale en paredones, en la cumbre ni donde el filtro dice que no', () => {
    const chapelco = mundo.lugares.find((l) => l[1] === 'Cerro Chapelco Grande')!; expect(matas(chapelco[2], -chapelco[3], 40)).toEqual([]);
    for (const [, l] of sembrado) for (const m of l) expect(Math.hypot(...r.pendiente(m.x, m.z, 0.5))).toBeLessThan(0.81);
    const mitad = matas(1900, -1500, 40, new Sembrador(r, mundo, indice, escalon, (x) => x < 1900)); expect(mitad.length).toBeGreaterThan(500); expect(mitad.every((m) => m.x < 1900)).toBe(true);
  });
  it('siembra siempre lo mismo, y ralea con la distancia sin saltos', () => {
    expect(matas(1077, -904, 20)).toEqual(matas(1077, -904, 20));
    for (let d = 0, antes = 1; d < 56; d += 0.25) { const c = cuantas(d); expect(c).toBeLessThanOrEqual(antes); expect(antes - c).toBeLessThan(0.05); antes = c; }
    expect(cuantas(60)).toBe(0);
  });
});
