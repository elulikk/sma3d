import { describe, expect, it } from 'vitest';
import type { MandoEscoba, Terreno } from '../app/src/escoba';
import { ANDAR, Hipogrifo } from '../app/src/hipogrifo';

// Llano en 0, una casa de 10 m al norte (z entre -40 y -20) y agua honda al este (x > 50)
const terreno: Terreno = {
  suelo: (x) => (x > 50 ? -5 : 0), agua: (x) => (x > 50 ? 0 : -Infinity),
  techo: (x, z) => (z < -20 && z > -40 && Math.abs(x) < 10 ? 10 : -Infinity), adentro: () => true,
};
const quieto: MandoEscoba = { adelante: 0, costado: 0, vertical: 0, rapido: false };
const andar = (h: Hipogrifo, s: number, m: Partial<MandoEscoba> = {}, giro = 0) => { for (let i = 0; i < s * 60; i++) h.paso({ ...quieto, ...m }, giro, 0, 1 / 60); };

describe('hipogrifo', () => {
  it('montado en tierra se queda parado, camina y galopa', () => {
    const h = new Hipogrifo(terreno); h.montar(-30, 0, 0, 0); andar(h, 1);
    expect(h.enPiso).toBe(true); expect(h.vel).toBe(0);
    andar(h, 2, { adelante: 1 }); expect(h.enPiso).toBe(true); expect(h.y).toBe(0); expect(h.vel).toBeCloseTo(ANDAR.paso, 0);
    andar(h, 2, { adelante: 1, rapido: true }); expect(h.vel).toBeCloseTo(ANDAR.galope, 0);
  });
  it('caminando no atraviesa casas ni se mete al agua honda', () => {
    const h = new Hipogrifo(terreno); h.montar(0, 0, 0, 0); andar(h, 10, { adelante: 1 });
    expect(h.z).toBeGreaterThan(-20.1);
    h.montar(45, 0, 0, 0); andar(h, 5, { adelante: 1 }, -Math.PI / 2); expect(h.x).toBeLessThanOrEqual(50);
  });
  it('despega con Espacio, y desde un techo sale volando', () => {
    const h = new Hipogrifo(terreno); h.montar(-30, 0, 0, 0); andar(h, 2, { vertical: 1 });
    expect(h.enPiso).toBe(false); expect(h.y).toBeGreaterThan(2);
    h.montar(0, 10, -30, 0); expect(h.enPiso).toBe(true); andar(h, 4, { adelante: 1 });
    expect(h.enPiso).toBe(false); expect(h.y).toBeGreaterThan(5);
  });
  it('montado en el aire sigue volando, y aterriza', () => {
    const h = new Hipogrifo(terreno); h.montar(0, 80, 0, 0); expect(h.enPiso).toBe(false);
    expect(h.aterrizar()).toBe(true); andar(h, 12); expect(h.enPiso).toBe(true);
  });
});
