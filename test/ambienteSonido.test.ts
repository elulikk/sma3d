import { describe, expect, it } from 'vitest';
import { CAPAS, distanciaAlAgua, distanciaAlArroyo, mezcla, type Donde } from '../app/src/ambienteSonido';

const plaza: Donde = { sol: 30, alto: 0, msnm: 650, vel: 0, lluvia: 0, viento: 1, lago: Infinity, arroyo: Infinity, centro: 0, enAuto: false };

describe('sonido ambiente', () => {
  it('pájaros de día y grillos de noche', () => {
    expect(mezcla(plaza).pajaros).toBeGreaterThan(0.4); expect(mezcla(plaza).grillos).toBe(0);
    const noche = mezcla({ ...plaza, sol: -20 }); expect(noche.grillos).toBeGreaterThan(0.2); expect(noche.pajaros).toBe(0);
  });
  it('arriba queda el viento', () => {
    const m = mezcla({ ...plaza, alto: 400 });
    expect(m.viento).toBeGreaterThan(0.6); expect(m.pajaros + m.pueblo + m.grillos + m.lago).toBe(0);
  });
  it('el agua se oye de cerca y la lluvia tapa a los pájaros', () => {
    expect(mezcla({ ...plaza, lago: 10 }).lago).toBeGreaterThan(0.9); expect(mezcla({ ...plaza, lago: 300 }).lago).toBe(0);
    expect(mezcla({ ...plaza, arroyo: 3 }).arroyo).toBe(1);
    const m = mezcla({ ...plaza, lluvia: 1 }); expect(m.lluvia).toBe(1); expect(m.pajaros).toBe(0);
  });
  it('el murmullo es del centro, y todo queda entre 0 y 1', () => {
    expect(mezcla({ ...plaza, centro: 2000 }).pueblo).toBe(0); expect(mezcla(plaza).pueblo).toBeGreaterThan(0.9);
    const m = mezcla({ ...plaza, alto: 2000, msnm: 2000, vel: 400, viento: 4 });
    for (const c of CAPAS) { expect(m[c]).toBeGreaterThanOrEqual(0); expect(m[c]).toBeLessThanOrEqual(1); }
  });
  it('mide la distancia al agua y al arroyo', () => {
    expect(distanciaAlAgua(0, 0, (x) => x > 25)).toBe(30); expect(distanciaAlAgua(0, 0, () => false)).toBe(Infinity);
    expect(distanciaAlArroyo(10, -20, [{ e: [8, 20, 12, 20, 0, 0, 0] }])).toBeCloseTo(0);
  });
});
