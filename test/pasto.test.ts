import { describe, expect, it } from 'vitest';
import { BALDOSA, cuantas, nuevaSiembra, sembrar } from '../app/src/pasto';
import { CLASE } from '../app/src/suelos';
import { LUGARES, cerca, escalon, mundo, pisando, r, suelos } from './suelo';

interface Mata { x: number; y: number; z: number; alto: number; clase: number }
/** Todas las matas de un cuadrado de `lado` metros con centro en (x, z). */
function matas(x: number, z: number, lado: number, s = suelos, tope = 700): Mata[] {
  const l: Mata[] = [], q = nuevaSiembra(tope);
  for (let j = Math.floor((z - lado / 2) / BALDOSA); j * BALDOSA < z + lado / 2; j++) for (let i = Math.floor((x - lado / 2) / BALDOSA); i * BALDOSA < x + lado / 2; i++) {
    const g = sembrar(s, i, j, cerca(i * BALDOSA + 5, -j * BALDOSA - 5), q); let p = g.next(); while (!p.done) p = g.next();
    for (let k = 0; k < p.value; k++) l.push({ x: q.pos[k * 4], y: q.pos[k * 4 + 1], z: q.pos[k * 4 + 2], alto: q.pos[k * 4 + 3], clase: q.dat[k * 4 + 1] });
  }
  return l;
}
const sembrado = Object.entries(LUGARES).map(([n, [x, z, l]]) => [n, matas(x, z, l)] as const);

describe('pasto', () => {
  it.each(sembrado)('%s: hay, y ninguna mata cae en asfalto, calle, agua, vereda, sendero, cordón ni casa', (n, l) => {
    if (n === 'avenida') expect(l.length).toBeLessThan(200); else expect(l.length).toBeGreaterThan(2000); // en el casco los fondos son patios (patios.ts)
    const mal: Record<string, number> = {}; for (const m of l) pisando(m, mal);
    expect(mal).toEqual({});
  }, 20000);
  it('apoya justo en el piso, y en la plaza es más corto y parejo que en baldíos y ladera', () => {
    for (const [, l] of sembrado) for (const m of l) expect(Math.abs(m.y - r.altura(m.x, m.z) - escalon(m.x, m.z))).toBeLessThan(0.001);
    const de = (c: number) => sembrado.flatMap(([, l]) => l.filter((m) => m.clase === c).map((m) => m.alto)), max = (l: number[]) => l.reduce((a, b) => Math.max(a, b), 0);
    for (const c of Object.values(CLASE)) expect(de(c).length, `clase ${c}`).toBeGreaterThan(50);
    // Matas por metro cuadrado de esa clase, no de la caja entera: la plaza San Martín también tiene partes de copa cerrada
    const m2 = (lugar: keyof typeof LUGARES, c: number) => {
      const [x, z, l] = LUGARES[lugar], g = suelos.mirar({ x0: x - l / 2, y0: -z - l / 2, x1: x + l / 2, y1: -z + l / 2 }, cerca(x, -z)); let p = g.next(), area = 0; while (!p.done) p = g.next();
      for (let a = -l / 2 + 1; a < l / 2; a += 2) for (let b = -l / 2 + 1; b < l / 2; b += 2) if (p.value.en(x + a, z + b) && p.value.clase === c) area += 4;
      return sembrado.find(([n]) => n === lugar)![1].filter((m) => m.clase === c).length / area;
    };
    expect(m2('sarmiento', CLASE.umbria)).toBeLessThan(m2('plaza', CLASE.pasto) * 0.7); // bajo los maitenes hay poco pasto
    expect(max(de(CLASE.pasto))).toBeLessThan(0.12); expect(max(de(CLASE.lote))).toBeGreaterThan(0.3); expect(max(de(CLASE.terreno))).toBeGreaterThan(0.3); expect(max(de(CLASE.terreno))).toBeLessThan(1.2);
  }, 20000);
  it('no sale en paredones ni en la cumbre', () => {
    const chapelco = mundo.lugares.find((l) => l[1] === 'Cerro Chapelco Grande')!; expect(matas(chapelco[2], -chapelco[3], 40)).toEqual([]);
    for (const [, l] of sembrado) for (const m of l) expect(Math.hypot(...r.pendiente(m.x, m.z, 0.5))).toBeLessThan(0.81);
  }, 20000);
  it('siembra siempre lo mismo, y ralea con la distancia sin saltos', () => {
    expect(matas(1077, -904, 20)).toEqual(matas(1077, -904, 20));
    for (let d = 0, antes = 1; d < 56; d += 0.25) { const c = cuantas(d); expect(c).toBeLessThanOrEqual(antes); expect(antes - c).toBeLessThan(0.05); antes = c; }
    expect(cuantas(60)).toBe(0);
  });
});
