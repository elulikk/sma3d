import { describe, expect, it } from 'vitest';
import { ESPECIES, VIENTO_U, Viento, rafaga } from '../app/src/viento';
import { Ajustes, calidadDe } from '../app/src/ajustes';

describe('viento', () => {
  it('arranca suave, llega a lo pedido y no pega saltos', () => {
    const v = new Viento(); let antes = v.fuerza;
    for (let i = 0; i < 1200; i++) { v.clima = i > 600 ? 2.4 : 1; v.paso(1 / 60); expect(Math.abs(v.fuerza - antes)).toBeLessThan(0.05); antes = v.fuerza; if (i === 600) { expect(antes).toBeGreaterThan(0.8); expect(antes).toBeLessThan(1.25); } }
    expect(v.fuerza).toBeGreaterThan(1.9); v.ajuste = 0; v.paso(1 / 60); expect(v.fuerza).toBe(0);
  });
  it('la ráfaga viaja con el viento: lo que hay acá, un rato después está más allá', () => {
    const v = new Viento(), b = VIENTO_U.vienB.value; for (let i = 0; i < 300; i++) v.paso(1 / 60);
    const x0 = b.x, z0 = b.y, r = rafaga(40, -70); for (let i = 0; i < 300; i++) v.paso(1 / 60);
    expect(b.x - x0).toBeGreaterThan(10); expect(rafaga(40 + b.x - x0, -70 + b.y - z0)).toBeCloseTo(r, 6);
    for (let i = 0; i < 200; i++) { const q = rafaga(i * 7, i * -3); expect(q).toBeGreaterThanOrEqual(0); expect(q).toBeLessThanOrEqual(1); }
  });
  it('el álamo tiembla y la araucaria casi no', () => {
    expect(ESPECIES.alamo[2]).toBeGreaterThan(ESPECIES.lenga[2] * 2); expect(Math.max(...ESPECIES.araucaria)).toBeLessThan(0.3);
  });
  it('si el sistema pide menos movimiento, arranca con el mínimo; igual se puede subir', () => {
    const a = new Ajustes(undefined, false, true); expect(a.valores.viento).toBeLessThan(0.3); a.poner('viento', 1); expect(a.valores.viento).toBe(1);
    expect(calidadDe('papa', false, true).viento).toBe(0);
  });
});
