import { afterEach, describe, expect, it } from 'vitest';
import { CLIMA_U, Clima } from '../app/src/clima';

const a = CLIMA_U.climA.value, pasar = (c: Clima, seg: number, ver?: () => void) => { for (let i = 0; i < seg * 20; i++) { c.paso(0.05); ver?.(); } };
afterEach(() => { a.set(0, 0, 0, 0); });

describe('clima', () => {
  it('despejado es el de siempre: todo en cero y el sol entero', () => {
    const c = new Clima(); pasar(c, 5); expect(a.toArray()).toEqual([0, 0, 0, 0]); expect(c.sol).toBe(1);
  });
  it('primero se nubla y después llueve; al parar, se seca de a poco y sin saltos', () => {
    const c = new Clima(); let antes = a.clone(); const mira = () => { for (const k of ['x', 'y', 'z', 'w'] as const) expect(Math.abs(a[k] - antes[k])).toBeLessThan(0.011); if (a.y > 0.12) expect(a.x).toBeGreaterThan(0.7); antes = a.clone(); };
    c.elegir('lluvia'); pasar(c, 120, mira); expect(a.toArray()).toEqual([1, 1, 1, 1]); expect(c.sol).toBe(0);
    c.elegir('despejado'); pasar(c, 40, mira); expect(a.y).toBe(0); expect(a.x).toBe(0); expect(a.z).toBeGreaterThan(0.4); expect(a.w).toBeGreaterThan(a.z);
    pasar(c, 300, mira); expect(a.toArray()).toEqual([0, 0, 0, 0]);
  });
  it('cambiante pasa por los tres, y nunca de sol a lluvia de golpe', () => {
    let n = 0; const c = new Clima(() => (n = (n * 7 + 3) % 11) / 11), vistos: string[] = []; c.elegir('cambiante');
    pasar(c, 7200, () => { if (vistos.at(-1) !== c.tiempo) vistos.push(c.tiempo); });
    expect(new Set(vistos).size).toBe(3); expect(vistos.length).toBeLessThan(32); expect(vistos.join()).not.toMatch(/despejado,lluvia|lluvia,despejado/);
  });
  it('sin efectos no hay clima, aunque esté elegido', () => {
    const c = new Clima(); c.elegir('lluvia'); c.saltar(); c.efectos = 0; c.paso(0.1); expect(a.toArray()).toEqual([0, 0, 0, 0]); expect(c.sol).toBe(1);
  });
});
