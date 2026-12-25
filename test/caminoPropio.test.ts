import { describe, expect, it } from 'vitest';
import { aTramos, aVias, alBorde, curva, largoDe, losas, piezas, pisado, type CaminoPropio } from '../app/src/caminoPropio';
import { Cortes } from '../app/src/caminos';
import { Relieve } from '../app/src/relieve';

const c = (q: Partial<CaminoPropio> = {}): CaminoPropio => ({ id: 'a', tipo: 'ripio', ancho: 5, puntos: [[-100, 0], [0, 20], [80, -10]], ...q });
/** Ladera que sube al norte 0,4 por metro, con serrucho. */
const n = 41, h = Float32Array.from({ length: n * n }, (_, k) => 800 - Math.floor(k / n) * 8 + ((k * 7) % 3)), r = () => new Relieve(h, n, 20, -400, 400);

describe('caminos propios', () => {
  it('la curva pasa por los nodos, sin rulos, y acompaña el ancho', () => {
    const l = curva(c({ puntos: [[-100, 0], [0, 20, 9], [80, -10]] })); for (const p of [[-100, 0, 5], [0, 20, 9], [80, -10, 5]]) expect(l.some((q) => q.every((v, i) => Math.abs(v - p[i]) < 1e-6))).toBe(true); for (let i = 1; i < l.length; i++) expect(Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1])).toBeLessThan(2.6);
    expect(largoDe(l)).toBeLessThan(200); expect(curva(c({ puntos: [[0, 0], [0, 0], [10, 0]] })).at(-1)).toEqual([10, 0, 5]);
  });
  it('va como calle, entera, y con ancho que cambia en pedazos que se tocan', () => {
    const [v, ...mas] = aVias(c()); expect(mas).toHaveLength(0); expect(v[0]).toBe(1); expect(v[1]).toBe(5); expect(v[3].slice(0, 2)).toEqual([-100, 0]); expect(v[3].slice(-2)).toEqual([80, -10]);
    const l = aVias(c({ puntos: [[0, 0, 4], [60, 0, 8]] })); expect(l.length).toBeGreaterThan(5); for (let i = 1; i < l.length; i++) expect(l[i][3].slice(0, 2)).toEqual(l[i - 1][3].slice(-2)); expect(aVias(c({ tipo: 'asfalto' }))[0][0]).toBe(0); expect(losas(c({ tipo: 'hormigon' })).length).toBeGreaterThan(20); expect(losas(c())).toEqual([]);
  });
  it('corta la ladera: la calzada queda plana a lo ancho y las puntas empalman con lo que hay', () => {
    const R = r(), q = c({ puntos: [[-150, 0], [0, 10], [150, 0]] }), t = aTramos(q, R, (x, z) => R.base(x, z)); expect(t).toHaveLength(1); const k = new Cortes(R, { tramos: t }); R.cortar({ tramos: t });
    const ancho = (f: (x: number, z: number) => number) => Math.abs(f(0, -8) - f(0, -12)); expect(ancho((x, z) => R.base(x, z))).toBeGreaterThan(1); expect(ancho((x, z) => R.altura(x, z))).toBeLessThan(0.35); expect(k.celdas).toBeGreaterThan(10); expect(R.altura(-150, 0)).toBeCloseTo(R.base(-150, 0), 0);
    expect(aTramos(c({ tipo: 'tierra' }), R, () => 0)).toEqual([]); const pegado = aTramos({ ...q, libre: [2] }, R, (x, z) => R.base(x, z)); expect(pegado[0][1].filter((_, i) => i % 5 === 3).every((v) => v === 0)).toBe(true);
  });
  it('sabe qué pisa', () => { expect(alBorde(curva(c()), 0, 20)).toBeCloseTo(-2.5, 1); expect(pisado([c()], 0, 22)).toBe(true); expect(pisado([c()], 0, 30)).toBe(false); });
  it('los escalones van donde sube, y los tablones siempre', () => {
    const e = c({ tipo: 'escalones', ancho: 1.6, puntos: [[0, 0], [0, 20]] }), llano = piezas(e, () => 5).length, sube = piezas(e, (_, z) => -z * 0.5).length; expect(sube).toBeGreaterThan(llano * 2); expect(piezas({ ...e, tipo: 'tablones' }, () => 5).length).toBeGreaterThan(100); expect(piezas(c(), () => 5)).toEqual([]);
  });
});
