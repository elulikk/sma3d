import { expect, it } from 'vitest';
import { Celdas, apuntar, nivelOla, perfil, type Alza } from '../app/src/dios/formas';
import { Fluido } from '../app/src/dios/fluido';
// @ts-expect-error: es una herramienta sin tipos
import { huellas } from '../herramientas/huellas.mjs';

it('un cráter es pozo en el medio, anillo alto al borde, y afuera no toca nada', () => {
  const a: Alza = { que: 'crater', x: 0, z: 0, r: 80, h: 24, g: 1 }; expect(perfil(a, 0)).toBeCloseTo(-24); expect(perfil(a, 63)).toBeGreaterThan(3); expect(perfil(a, 79.9)).toBeCloseTo(0, 1); expect(perfil(a, 81)).toBe(0);
});
it('el volcán crece sin saltos, con la boca hundida, y llega a cero en el borde', () => {
  const a: Alza = { que: 'volcan', x: 0, z: 0, r: 300, h: 160, g: 1 }; expect(perfil(a, 0)).toBeLessThan(perfil(a, 39)); expect(Math.abs(perfil(a, 38.9) - perfil(a, 39.1))).toBeLessThan(1); expect(perfil(a, 299.9, 1)).toBeCloseTo(0, 1);
  let antes = 0; for (let g = 0.05; g <= 1; g += 0.05) { const h = perfil({ ...a, g }, 0); expect(h).toBeGreaterThan(antes); antes = h; }
});
const terreno = (alto: (x: number, z: number) => number, n = 121, lado = 8) => { const f = new Fluido(-((n - 1) / 2) * lado, -((n - 1) / 2) * lado, n, lado); for (let k = 0; k < n * n; k++) f.apoyar(k, alto(f.x(k), f.z(k))); return f; };
const rato = (f: Fluido, s: number, echa = 0, x = 0, z = 0) => { for (let i = 0; i < s * 30; i++) { if (echa) f.echar(x, z, echa / 30); f.paso(1 / 30); } };
it('la lava no aparece ni se pierde: lo que hay es lo que salió', () => { const f = terreno((x, z) => x * -0.1 + Math.sin(z / 30) * 4); rato(f, 60, 600, -200); expect((f.volumen + f.fuera) / 36000).toBeCloseTo(1, 2); for (const h of f.h) expect(h).toBeGreaterThanOrEqual(0); });
it('la lava corre cuesta abajo, no cuesta arriba', () => { const f = terreno((x) => x * -0.3); rato(f, 40, 400); expect(f.espesor(110, 0)).toBeGreaterThan(0.3); expect(f.espesor(-60, 0)).toBe(0); });
it('en un pozo se junta hasta nivelarse, y recién llena rebalsa', () => {
  const f = terreno((x, z) => 6 * Math.exp(-(((Math.hypot(x, z) - 64) / 16) ** 2))), afuera = () => f.mojada.some((m, k) => !!m && Math.hypot(f.x(k), f.z(k)) > 90); rato(f, 15, 900); expect(f.espesor(0, 0)).toBeGreaterThan(0.5); expect(afuera()).toBe(false); rato(f, 150, 900); expect(f.espesor(30, 0)).toBeGreaterThan(5); expect(afuera()).toBe(true);
});
it('mientras sale sigue avanzando; al cortarse se enfría y queda roca, y la nueva se apila encima', () => {
  const f = terreno((x, z) => Math.hypot(x, z) * -0.03), cuantas = () => f.mojada.reduce((a, b) => a + b, 0); rato(f, 40, 700); const a = cuantas(); rato(f, 40, 700); expect(cuantas()).toBeGreaterThan(a * 1.2);
  rato(f, 900); expect(f.activas).toBe(0); expect(f.h.every((h) => h < 0.05)).toBe(true); const roca = f.espesor(0, 0); expect(roca).toBeGreaterThan(1); rato(f, 20, 700); expect(f.espesor(0, 0)).toBeGreaterThan(roca + 0.5);
});
it('la ola llega con el frente, pasa su cresta y se retira', () => {
  const o = { alto: 30, vel: 50, dura: 70 }; expect(nivelOla(o, 1000, 19)).toBe(0); expect(nivelOla(o, 1000, 21.3)).toBeGreaterThan(20); expect(nivelOla(o, 1000, 60)).toBeLessThan(20); expect(nivelOla(o, 1000, 103)).toBe(0);
});
it('apunta a donde el rayo toca el suelo', () => { const p = apuntar(() => 640, { x: 0, y: 740, z: 0 }, { x: Math.SQRT1_2, y: -Math.SQRT1_2, z: 0 })!; expect(p.x).toBeCloseTo(100, 0); expect(apuntar(() => 640, { x: 0, y: 740, z: 0 }, { x: 1, y: 0, z: 0 })).toBeNull(); });
it('recuerda dónde no queda nada', () => { const c = new Celdas(); c.circulo(-100, 50, 20); expect(c.tiene(-100, 50)).toBe(true); expect(c.tiene(-60, 50)).toBe(false); c.borrar(); expect(c.tiene(-100, 50)).toBe(false); });
it('hay un contorno por cada edificio con detalle', () => { const l = JSON.parse(huellas(new URL('../app/public/datos/chunks/', import.meta.url))) as number[][]; expect(l.length).toBeGreaterThan(5000); for (const a of l) expect(a.length).toBeGreaterThanOrEqual(6); });
