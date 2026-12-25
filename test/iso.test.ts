import { describe, expect, it } from 'vitest';
import { BORDE, correr, cuartoDeVuelta, empujeDeBorde, haciaElSuelo } from '../app/editor/iso';

const mapa = { left: 260, top: 50, right: 1300, bottom: 850 }, en = (x: number, y: number) => empujeDeBorde(x, y, mapa, 1600, 900);
describe('vista isométrica del editor', () => {
  it('el mapa se corre solo cerca del borde, y más cuanto más cerca', () => {
    expect(en(780, 450)).toEqual([0, 0]); expect(en(260 + BORDE + 1, 450)).toEqual([0, 0]);
    expect(en(262, 450)[0]).toBeLessThan(en(285, 450)[0]); expect(en(285, 450)[0]).toBeLessThan(0); expect(en(1298, 450)[0]).toBeGreaterThan(0.9);
    const [x, y] = en(1299, 51); expect(x).toBeGreaterThan(0); expect(y).toBeLessThan(0); // en la esquina, en diagonal
  });
  it('sobre un panel no se corre, salvo contra el filo de la ventana', () => { expect(en(120, 450)).toEqual([0, 0]); expect(en(0, 450)).toEqual([-1, 0]); expect(en(1599, 450)).toEqual([1, 0]); expect(en(700, 0)).toEqual([0, -1]); expect(en(700, 899)).toEqual([0, 1]); });
  it('arriba en la pantalla es hacia donde se mira, con cualquier giro', () => {
    for (const g of [0, 0.6, 2, -2.5]) { const [x, z] = correr(0, -1, g), d = haciaElSuelo(g, -0.72), l = Math.hypot(d[0], d[2]); expect(x).toBeCloseTo(d[0] / l); expect(z).toBeCloseTo(d[2] / l); const r = correr(1, 0, g); expect(r[0] * x + r[1] * z).toBeCloseTo(0); }
  });
  it('gira de a cuartos', () => { const a = cuartoDeVuelta(0.3, 0); expect(cuartoDeVuelta(a, 1) - a).toBeCloseTo(Math.PI / 2); expect(cuartoDeVuelta(a, -1) - a).toBeCloseTo(-Math.PI / 2); });
});
