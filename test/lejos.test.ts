import { describe, expect, it } from 'vitest';
import { asoma } from '../app/src/cordillera';
import { callesParaAutos, conChimenea, enCalle, focosDeCalle, humoSegun } from '../app/src/lejos';
import type { Mundo } from '../app/src/relieve';

describe('lo de lejos', () => {
  it('humea más a la mañana y con lluvia', () => {
    expect(humoSegun(8, 0)).toBeGreaterThan(humoSegun(15, 0));
    expect(humoSegun(15, 1)).toBeGreaterThan(humoSegun(15, 0));
  });
  it('las chimeneas son primero las del pueblo', () => {
    const casa = (x: number) => ({ anillo: [x, 0, x + 5, 0, x + 5, 5] });
    const casas = [...Array(40)].map((_, i) => casa(i < 20 ? 100 : 60000));
    expect(conChimenea(casas, 10).every((i) => i < 20)).toBe(true);
  });
  it('pone focos cada tanto por las calles, no por los senderos', () => {
    const vias: Mundo['vias'] = [[0, 8, '', [0, 0, 200, 0], 'residential'], [1, 2, '', [0, 500, 200, 500], 'path']];
    const f = focosDeCalle(vias);
    expect(f.length).toBe(4);
    expect(f.every(([, z]) => Math.abs(z) < 10)).toBe(true);
  });
  it('los autos siguen la calle, con el norte para arriba', () => {
    const [c] = callesParaAutos([[0, 8, '', [0, 0, 100, 0, 100, 100], 'primary']]);
    expect(c.largo).toBeCloseTo(200);
    expect(enCalle(c, 150)).toMatchObject({ x: 100, z: -50, dz: -1 });
  });
  it('un cerro tapa el sol bajo y no el alto', () => {
    const n = 20, h = new Float32Array(n * n);
    for (let j = 0; j < n; j++) h[j * n + 12] = 2000; // un cordón al este del punto
    const g = { n, h, x0: 0, z0: 0 };
    expect(asoma(g, 8, 10, { x: 1, y: 0.3, z: 0 })).toBe(0);
    expect(asoma(g, 8, 10, { x: 1, y: 2, z: 0 })).toBe(1);
    expect(asoma(g, 8, 10, { x: -1, y: 0.3, z: 0 })).toBe(1);
  });
});
