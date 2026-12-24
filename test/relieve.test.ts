import { describe, expect, it } from 'vitest';
import { Relieve, type Mundo } from '../app/src/relieve';

const mundo = (clase: string, puente = false): Mundo => ({
  x0: 0, y1: 40, paso: 20, n: 3, lagos: [], rios: [], lugares: [],
  vias: [[0, clase === 'path' ? 1.2 : 6, '', [0, 20, 40, 20], clase, puente]],
});

describe('caminos que cortan la ladera', () => {
  it('nivela la calzada y empalma el talud con la ladera', () => {
    const r = new Relieve(Float32Array.from([0, 0, 0, 10, 10, 10, 20, 20, 20]), 3, 20, 0, 40);
    const original = r.altura(20, -17), fuera = r.altura(20, -36);
    r.cortarCaminos(mundo('tertiary'), true);
    expect(r.altura(20, -17)).toBeCloseTo(10, 1); // mantiene pareja la cota en el ancho de la calzada
    expect(r.altura(20, -36)).toBe(fuera); // el borde del talud vuelve a la ladera
    r.cortarCaminos(mundo('tertiary'), false);
    expect(r.altura(20, -17)).toBe(original);
  });

  it('deja el terreno llano igual y limita la intervención en senderos', () => {
    const llano = new Relieve(new Float32Array(9).fill(12), 3, 20, 0, 40);
    llano.cortarCaminos(mundo('tertiary'), true);
    expect(llano.altura(20, -17)).toBe(12);

    const ladera = new Relieve(Float32Array.from([0, 0, 0, 10, 10, 10, 20, 20, 20]), 3, 20, 0, 40);
    const antes = ladera.altura(20, -17);
    ladera.cortarCaminos(mundo('path'), true);
    expect(Math.abs(ladera.altura(20, -17) - antes)).toBeLessThanOrEqual(0.15001);
  });

  it('respeta los puentes', () => {
    const r = new Relieve(Float32Array.from([0, 0, 0, 10, 10, 10, 20, 20, 20]), 3, 20, 0, 40);
    const antes = r.altura(20, -17);
    r.cortarCaminos(mundo('primary', true), true);
    expect(r.altura(20, -17)).toBe(antes);
  });
});
