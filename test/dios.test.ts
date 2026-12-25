import { expect, it } from 'vitest';
import { Celdas, apuntar, nivelOla, perfil, trazarLava, type Alza } from '../app/src/dios/formas';
// @ts-expect-error: es una herramienta sin tipos
import { huellas } from '../herramientas/huellas.mjs';

it('un cráter es pozo en el medio, anillo alto al borde, y afuera no toca nada', () => {
  const a: Alza = { que: 'crater', x: 0, z: 0, r: 80, h: 24, g: 1 }; expect(perfil(a, 0)).toBeCloseTo(-24); expect(perfil(a, 63)).toBeGreaterThan(3); expect(perfil(a, 79.9)).toBeCloseTo(0, 1); expect(perfil(a, 81)).toBe(0);
});
it('el volcán crece sin saltos, con la boca hundida, y llega a cero en el borde', () => {
  const a: Alza = { que: 'volcan', x: 0, z: 0, r: 300, h: 160, g: 1 }; expect(perfil(a, 0)).toBeLessThan(perfil(a, 39)); expect(Math.abs(perfil(a, 38.9) - perfil(a, 39.1))).toBeLessThan(1); expect(perfil(a, 299.9, 1)).toBeCloseTo(0, 1);
  let antes = 0; for (let g = 0.05; g <= 1; g += 0.05) { const h = perfil({ ...a, g }, 0); expect(h).toBeGreaterThan(antes); antes = h; }
});
it('la lava baja la cuesta, y en lo llano se detiene', () => {
  const cono = (x: number, z: number) => Math.max(0, 200 - Math.hypot(x, z) * 0.4), l = trazarLava(cono, 30, 0, 0, 5000), n = l.length;
  expect(cono(l[n - 2], l[n - 1])).toBe(0); expect(n / 2 * 6).toBeLessThan(1200); for (let i = 2; i < n; i += 2) expect(cono(l[i], l[i + 1])).toBeLessThanOrEqual(cono(l[i - 2], l[i - 1]) + 0.5);
});
it('la ola llega con el frente, pasa su cresta y se retira', () => {
  const o = { alto: 30, vel: 50, dura: 70 }; expect(nivelOla(o, 1000, 19)).toBe(0); expect(nivelOla(o, 1000, 21.3)).toBeGreaterThan(20); expect(nivelOla(o, 1000, 60)).toBeLessThan(20); expect(nivelOla(o, 1000, 103)).toBe(0);
});
it('apunta a donde el rayo toca el suelo', () => { const p = apuntar(() => 640, { x: 0, y: 740, z: 0 }, { x: Math.SQRT1_2, y: -Math.SQRT1_2, z: 0 })!; expect(p.x).toBeCloseTo(100, 0); expect(apuntar(() => 640, { x: 0, y: 740, z: 0 }, { x: 1, y: 0, z: 0 })).toBeNull(); });
it('recuerda dónde no queda nada', () => { const c = new Celdas(); c.circulo(-100, 50, 20); expect(c.tiene(-100, 50)).toBe(true); expect(c.tiene(-60, 50)).toBe(false); c.borrar(); expect(c.tiene(-100, 50)).toBe(false); });
it('hay un contorno por cada edificio con detalle', () => { const l = JSON.parse(huellas(new URL('../app/public/datos/chunks/', import.meta.url))) as number[][]; expect(l.length).toBeGreaterThan(5000); for (const a of l) expect(a.length).toBeGreaterThanOrEqual(6); });
