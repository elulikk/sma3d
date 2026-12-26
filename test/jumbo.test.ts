import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FONDO, JUMBO, OCHAVA, PLANTA, VANOS, jumbo } from '../app/src/jumbo';
import { dibujado } from '../app/src/reemplazos';
import { aMundo } from '../app/src/singulares';

const ficha = JSON.parse(readFileSync(new URL('../app/public/texturas/edificios.json', import.meta.url), 'utf-8')).edificios['836638796'];
describe('Jumbo Express', () => {
  it('la puerta está en la ochava y mira en diagonal al cruce de Roca y Elordi', () => {
    const [a, b] = OCHAVA, l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = aMundo(JUMBO, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2), f = aMundo(JUMBO, (a[0] + b[0]) / 2 - (b[1] - a[1]) / l, (a[1] + b[1]) / 2 + (b[0] - a[0]) / l);
    const cruce = [392.6, 273.5], d = Math.hypot(cruce[0] - m[0], cruce[1] - m[1]); expect(((f[0] - m[0]) * (cruce[0] - m[0]) + (f[1] - m[1]) * (cruce[1] - m[1])) / d).toBeGreaterThan(0.93);
    expect(VANOS.filter((v) => v.que === 'entrada').length).toBe(1); for (const v of VANOS) { expect(v.u - v.w / 2).toBeGreaterThan(0.3); expect(v.u + v.w / 2).toBeLessThan(v.p.largo - 0.3); }
  });
  it('se arma sana, frena donde se ve y no se dibuja dos veces', () => {
    const o = jumbo(() => 0); let n = 0;
    for (const p of [o.gruesa, o.fina, o.fotos, o.piso]) for (const [, g] of p.juntas()) { const a = g.getAttribute('position'); n += a.count; for (const v of a.array) if (!Number.isFinite(v)) throw new Error('posición rota'); }
    expect(n).toBeGreaterThan(5000); expect(n).toBeLessThan(90000); expect(FONDO).toBeGreaterThan(20); expect(dibujado('836638796')).toBe(false); expect(ficha.contorno.length).toBe(PLANTA.length);
    PLANTA.forEach(([x, z], i) => { const [e, q] = aMundo(JUMBO, x, z); expect(Math.hypot(e - ficha.contorno[i][0], q - ficha.contorno[i][1])).toBeLessThan(0.02); });
  });
});
