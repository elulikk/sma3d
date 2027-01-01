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

describe('derrumbe entero', () => {
  const casa = {}, armarCasa = () => new Derrumbe(() => 0, (x, z) => (x >= 5 && x <= 13 && Math.abs(z) <= 4 ? { alto: 6, de: casa } : null));
  it('al tercer boquete se viene abajo de a poco y queda pasable', () => {
    const d = armarCasa(), golpes = [d.golpe(4.9, -3, 1, 0, 28), d.golpe(4.9, 3, 1, 0, 28), d.golpe(13.1, 0, -1, 0, 28)];
    expect(golpes.map((g) => g!.cayo)).toEqual([false, false, true]);
    const antes = d.escombros.cuantos; for (let i = 0; i < 120; i++) d.paso(1 / 60, 0.001);
    expect(d.escombros.cuantos).toBeGreaterThan(antes);
    for (const [x, z] of [[9, 0], [12, -3], [6, 3]]) expect(d.rotura.roto(x, z)).toBe(true);
  });
  it('en calidad baja quedan menos pedazos', () => {
    const d = armarCasa(); d.nivel(0); for (let i = 0; i < 60; i++) d.ruina(0, 0, 10);
    expect(d.escombros.cuantos).toBeLessThanOrEqual(d.escombros.tope); expect(d.escombros.tope).toBe(450);
  });
  it('lo que se golpea suelta pedazos según de qué es', () => {
    const d = armarCasa(); d.trizas('parada', 0, 1, 0, 10, 0, 1); expect(d.escombros.cuantos).toBeGreaterThan(5);
  });
});

describe('bolas de plasma', () => {
  const casa = {}, armarCasa = () => new Derrumbe(() => 0, (x, z) => (x >= 5 && x <= 13 && Math.abs(z) <= 4 ? { alto: 6, de: casa } : null));
  it('arriba abre un boquete por el que no se pasa a pie, y abajo sí', () => {
    const d = armarCasa(); d.estallido(5.2, 4, 0, 1, 0);
    expect(d.rotura.hueco(5.2, 0, 4)).toBe(true); expect(d.rotura.roto(5.2, 0)).toBe(false); expect(d.escombros.cuantos).toBeGreaterThan(10);
    d.estallido(5.2, 1, 0, 1, 0); expect(d.rotura.roto(5.2, 0)).toBe(true);
  });
  it('varias tiran la casa entera', () => {
    const d = armarCasa(), l = [[-3, 1], [3, 1], [0, 3], [-2, 3], [2, 1], [0, 1]].map(([z, y]) => d.estallido(5.2, y, z, 1, 0));
    expect(l).toEqual([false, false, false, false, false, true]);
  });
  it('contra el piso no rompe ninguna casa', () => {
    const d = armarCasa(); expect(d.estallido(-20, 0.1, 0, 1, 0)).toBe(false); expect(d.rotura.roto(-20, 0)).toBe(false);
  });
});
