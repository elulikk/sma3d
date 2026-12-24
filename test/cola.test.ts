import { describe, expect, it, vi } from 'vitest';
import { Cola, traer } from '../app/src/cola';
import { dentroDe, enAlguno } from '../app/src/relieve';

describe('la cola de lo que se arma', () => {
  it('hace primero lo más cercano, aunque la distancia cambie mientras espera', async () => {
    const c = new Cola(() => 0), orden: string[] = []; let d = 50;
    const p = [c.hacer(30, () => orden.push('medio')), c.hacer(() => d, () => orden.push('se acerca')), c.hacer(90, () => orden.push('lejos'))];
    d = 5; c.empezar(4); c.correr(); await Promise.all(p);
    expect(orden).toEqual(['se acerca', 'medio', 'lejos']); expect(c.faltan).toBe(0);
  });
  it('no se pasa del tiempo del cuadro, pero siempre hace al menos una cosa', () => {
    let t = 0; const c = new Cola(() => t); for (let i = 0; i < 10; i++) void c.hacer(i, () => { t += 3; });
    c.empezar(4); c.correr(); expect(c.faltan).toBe(8); // a los 3 ms todavía quedaba; a los 6, no
    c.empezar(0); c.correr(); expect(c.faltan).toBe(7);
    c.empezar(0); expect(c.turno()).toBe(true); c.correr(); expect(c.faltan).toBe(7); // el turno de este cuadro ya lo usó otro
  });
  it('si un trabajo falla, avisa a quien lo pidió y siguen los demás', async () => {
    const c = new Cola(() => 0), mal = c.hacer(0, () => { throw new Error('roto'); }), bien = c.hacer(1, () => 7);
    c.correr(); await expect(mal).rejects.toThrow('roto'); await expect(bien).resolves.toBe(7);
  });
});

describe('traer', () => {
  it('reintenta lo que falla, y al final se rinde', async () => {
    let n = 0; const f = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => (++n < 3 ? new Response('', { status: 503 }) : new Response('hola')));
    expect(await (await traer('x')).text()).toBe('hola'); expect(n).toBe(3);
    n = -9; await expect(traer('x', { veces: 2 })).rejects.toThrow('503'); expect(n).toBe(-7); f.mockRestore();
  });
  it('corta lo que se queda colgado y prueba de nuevo', async () => {
    let n = 0; const f = vi.spyOn(globalThis, 'fetch').mockImplementation((_, o) => (n++ ? Promise.resolve(new Response('al fin')) : new Promise((_r, mal) => o!.signal!.addEventListener('abort', () => mal(new Error('cortado'))))));
    expect(await (await traer('x', { quieto: 20 })).text()).toBe('al fin'); expect(n).toBe(2); f.mockRestore();
  });
});

it('repartir los lados en franjas da lo mismo que mirarlos todos', () => {
  let s = 5; const azar = () => ((s = (s * 48271) % 2147483647) / 2147483647);
  const forma = (x: number, y: number, r: number) => Array.from({ length: 40 }, (_, i) => { const a = (i / 40) * 6.283, q = r * (0.5 + azar() * 0.5); return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }).flat();
  const pol = [[forma(0, 0, 60), forma(5, 5, 15)], [forma(90, -40, 30)]], en = enAlguno(pol);
  for (let k = 0; k < 4000; k++) { const x = azar() * 220 - 80, y = azar() * 160 - 80; expect(en(x, y)).toBe(pol.some((a) => dentroDe(a, x, y))); }
});
