import { describe, expect, it } from 'vitest';
import { bordesDe, geometriaCanto, geometriaHojas, porCuadros } from '../app/src/cordones';

/** La cara vertical de 4 m de un cordón de 15 cm que va hacia el este y mira al sur, más un triángulo de la tapa. */
const CARA = [0, 0, 100, 4, 0, 100, 4, 0, 100.15, 0, 0, 100, 4, 0, 100.15, 0, 0, 100.15, 0, 0, 100.15, 4, 0, 100.15, 4, 0.15, 100.15];

describe('cordones de cerca', () => {
  const bordes = bordesDe(CARA, [0, 0]);

  it('saca de la cara vertical el borde de arriba, mirando a la calle', () => {
    expect(bordes).toHaveLength(1);
    const [q] = bordes;
    expect([q.ay, q.by, q.ap, q.bp]).toEqual([100.15, 100.15, 100, 100]);
    expect(q.nz).toBeCloseTo(1); // al sur es +z
  });

  it('el canto asoma apenas sobre la vereda y sale hacia la calle', () => {
    const g = geometriaCanto(bordes); g.computeBoundingBox(); const { min, max } = g.boundingBox!;
    expect(max.y).toBeGreaterThan(100.16); expect(max.y).toBeLessThan(100.2);
    expect(max.z).toBeGreaterThan(0); expect(max.z).toBeLessThan(0.05);
    expect(min.x).toBeGreaterThan(-0.01); expect(max.x).toBeLessThan(4.01);
  });

  it('las hojas quedan sobre la calle, no abajo', () => {
    const g = geometriaHojas(bordes, 20, () => 100.04), p = g.getAttribute('position');
    expect(p.count).toBeGreaterThan(0);
    for (let i = 0; i < p.count; i++) expect(p.getY(i)).toBeGreaterThan(100.03);
  });

  it('reparte los bordes en cuadros', () => {
    expect(porCuadros(bordes, 24)).toHaveLength(1);
  });
});
