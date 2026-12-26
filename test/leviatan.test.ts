import { describe, expect, it } from 'vitest';
import { cotaAgua } from '../app/src/relieve';
import { CADA_CUANTO, COSTA, DURA, HONDO, Honduras, LARGO, LEVIATAN_U, Leviatan, altura, grosor } from '../app/src/leviatan';
import { mundo, r } from './suelo';

const azar = (s: number) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const lacar = mundo.lagos.find((l) => l.nombre === 'Lago Lácar')!, o = lacar.area[0][0], xs = o.filter((_, i) => !(i % 2)), zs = o.filter((_, i) => i % 2).map((y) => -y);
const lago = new Honduras(Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs), (x, z) => r.altura(x, z) < lacar.cota - HONDO && cotaAgua([lacar], x, z) > 0);

describe('la serpiente del Lácar', () => {
  it('en tres horas, nunca toca la costa ni la playa, y asoma muy de vez en cuando', () => {
    const l = new Leviatan(lago, lacar.cota, azar(7), false), yo = { x: -2000, z: 700, alto: 200 }, donde = azar(9); let cerca = Infinity, fuera = 0, veces = 0, antes = -1;
    for (let i = 0; i < 3 * 3600 * 10; i++) {
      l.paso(0.1, i * 0.1, yo); cerca = Math.min(cerca, lago.en(l.cabeza.x, l.cabeza.z)); if (l.asoma >= 0 && antes < 0) veces++; antes = l.asoma;
      if (i % 100 === 0) for (let s = 0; s <= LARGO; s += 20) { const p = l.punto(s); if (!(cotaAgua([lacar], p.x, p.z) > 0)) fuera++; }
      if (i % 3000 === 0) yo.x = -6000 + donde() * 5000;
    }
    expect(fuera).toBe(0); expect(cerca).toBeGreaterThan(COSTA - 20);
    expect(veces).toBeGreaterThan(2); expect(veces).toBeLessThanOrEqual((3 * 3600) / CADA_CUANTO[0]);
  });
  it('si nadie está cerca no asoma; forzada, sí', () => {
    const l = new Leviatan(lago, lacar.cota, azar(3), false); l.falta = 0; l.paso(0.1, 0, { x: 9000, z: 9000, alto: 100 }); expect(l.asoma).toBe(-1);
    l.paso(0.1, 0.1, { x: l.cabeza.x, z: l.cabeza.z, alto: 100 }); expect(l.asoma).toBeGreaterThanOrEqual(0); expect(l.falta).toBeGreaterThanOrEqual(CADA_CUANTO[0]);
    for (let i = 0; i < DURA * 10 + 2; i++) l.paso(0.1, 1 + i / 10, { x: l.cabeza.x, z: l.cabeza.z, alto: 100 });
    expect(l.asoma).toBe(-1); expect(l.grupo.visible).toBe(false); expect(LEVIATAN_U.levZ.value.w).toBe(1);
  });
  it('abajo no se asoma nada, y en la asomada sale la cabeza y después el lomo', () => {
    for (let s = 0; s <= LARGO; s += 2) for (const t of [0, DURA]) expect(altura(s, t) + grosor(s)).toBeLessThan(0);
    expect(altura(0, 2.5)).toBeGreaterThan(15); expect(altura(86, 3.9)).toBeGreaterThan(5);
  });
});
