import { describe, expect, it } from 'vitest';
import { Derrumbe } from '../app/src/derrumbe';

// Un edificio de 10 x 10 que arranca en x = 5
const armar = () => new Derrumbe(() => 0, (x, z) => (x >= 5 && x <= 15 && Math.abs(z) <= 5 ? { alto: 6 } : null));

describe('romper a golpes', () => {
  it('a fondo se abre de una y por ahí se pasa', () => {
    const d = armar(), g = d.golpe(4.9, 0, 1, 0, 28);
    expect(g?.roto).toBe(true); expect(d.rotura.roto(5.5, 0)).toBe(true); expect(d.rotura.roto(14, 4)).toBe(false); expect(d.escombros.cuantos).toBeGreaterThan(20);
  });
  it('despacio aguanta varios golpes', () => {
    const d = armar(), roturas = Array.from({ length: 4 }, () => d.golpe(4.9, 0, 1, 0, 4)!.roto);
    expect(roturas).toEqual([false, false, false, true]);
  });
  it('donde no hay nada no rompe, y al borrar vuelve entero', () => {
    const d = armar(); expect(d.golpe(-20, 0, 1, 0, 28)).toBeNull();
    d.golpe(4.9, 0, 1, 0, 28); d.borrar(); expect(d.rotura.roto(5.5, 0)).toBe(false); expect(d.escombros.cuantos).toBe(0);
  });
});

describe('cercos', () => {
  it('ceden al primer golpe', () => {
    const d = new Derrumbe(() => 0, (x) => (Math.abs(x - 5) < 0.5 ? { alto: 2, blando: true } : null));
    expect(d.golpe(4.7, 0, 1, 0, 4)?.roto).toBe(true); expect(d.rotura.roto(5.1, 0)).toBe(true);
  });
});

describe('árboles', () => {
  it('uno fino cae de un golpe fuerte y uno grueso aguanta', () => {
    const d = new Derrumbe(() => 0, () => null);
    expect(d.arbol({ x: 0, z: 0, r: 0.15, alto: 8 }, 1, 0, 16)).toBe(true); expect(d.rotura.roto(0, 0)).toBe(true);
    expect(d.arbol({ x: 9, z: 0, r: 0.6, alto: 20 }, 1, 0, 16)).toBe(false); expect(d.arbol({ x: 9, z: 0, r: 0.6, alto: 20 }, 1, 0, 16)).toBe(true);
    expect(d.caidos.cuantos).toBe(2);
  });
});
