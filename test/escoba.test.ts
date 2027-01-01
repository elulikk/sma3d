import { describe, expect, it } from 'vitest';
import { Escoba, VUELO, type MandoEscoba, type Terreno } from '../app/src/escoba';

// Llano en 0, una casa de 10 m al norte (z entre -40 y -20) y agua al este (x > 50)
const terreno: Terreno = {
  suelo: (x) => (x > 50 ? -5 : 0), agua: (x) => (x > 50 ? 0 : -Infinity),
  techo: (x, z) => (z < -20 && z > -40 && Math.abs(x) < 10 ? 10 : -Infinity), adentro: () => true,
};
const quieto: MandoEscoba = { adelante: 0, costado: 0, vertical: 0, rapido: false };
const andar = (e: Escoba, s: number, m: Partial<MandoEscoba> = {}, giro = 0, cabeceo = 0) => { for (let i = 0; i < s * 60; i++) e.paso({ ...quieto, ...m }, giro, cabeceo, 1 / 60); };

describe('escoba', () => {
  it('al montarse despega sola y queda flotando', () => {
    const e = new Escoba(terreno); e.montar(0, 0, 0, 0); andar(e, 3);
    expect(e.y).toBeGreaterThan(VUELO.despegue - 0.5); expect(e.y).toBeLessThan(VUELO.despegue + 0.5); expect(e.vel).toBeLessThan(0.1);
  });
  it('va para donde se mira, y rápido con Shift', () => {
    const e = new Escoba(terreno); e.montar(-30, 30, 0, 0); andar(e, 2, { adelante: 1 });
    expect(e.z).toBeLessThan(-20); expect(e.vel).toBeCloseTo(VUELO.vel, 0);
    andar(e, 2, { adelante: 1, rapido: true }); expect(e.vel).toBeCloseTo(VUELO.rapido, 0);
  });
  it('pasa por arriba de una casa', () => {
    const e = new Escoba(terreno); e.montar(0, 0, 0, 0);
    for (let i = 0; i < 300; i++) { e.paso({ ...quieto, adelante: 1 }, 0, 0, 1 / 60); if (terreno.techo(e.x, e.z) > 0 && e.z < -25) expect(e.y).toBeGreaterThan(8); }
    expect(e.z).toBeLessThan(-40);
  });
  it('baja hasta posarse y vuelve a despegar', () => {
    const e = new Escoba(terreno); e.montar(0, 50, 0, 0); andar(e, 15, { vertical: -1 });
    expect(e.enPiso).toBe(true); expect(e.y).toBe(0); andar(e, 1); expect(e.enPiso).toBe(true);
    andar(e, 2, { vertical: 1 }); expect(e.enPiso).toBe(false); expect(e.y).toBeGreaterThan(2);
  });
  it('aterriza sola de muy alto en pocos segundos', () => {
    const e = new Escoba(terreno); e.montar(0, 300, 0, 0); expect(e.aterrizar()).toBe(true); andar(e, 12);
    expect(e.enPiso).toBe(true);
  });
  it('sobre el agua no se posa ni se moja', () => {
    const e = new Escoba(terreno); e.montar(80, 20, 0, 0); expect(e.aterrizar()).toBe(false); andar(e, 8, { vertical: -1 });
    expect(e.enPiso).toBe(false); expect(e.y).toBeGreaterThanOrEqual(VUELO.agua - 0.01);
  });
});
