import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MAMUSCHKA, OCHAVA, PLANTA, mamuschka } from '../app/src/mamuschka';
import { dibujado } from '../app/src/reemplazos';
import { aMundo } from '../app/src/singulares';

const ficha = JSON.parse(readFileSync(new URL('../app/public/texturas/edificios.json', import.meta.url), 'utf-8')).edificios['836631019'];
describe('Mamuschka', () => {
  it('la puerta mira en diagonal al cruce de San Martín y Belgrano', () => {
    const [, a, b] = OCHAVA, m = aMundo(MAMUSCHKA, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2), l = Math.hypot(b[0] - a[0], b[1] - a[1]), f = aMundo(MAMUSCHKA, (a[0] + b[0]) / 2 - (b[1] - a[1]) / l, (a[1] + b[1]) / 2 + (b[0] - a[0]) / l);
    const cruce = [326.5, 108.6], d = Math.hypot(cruce[0] - m[0], cruce[1] - m[1]); expect(((f[0] - m[0]) * (cruce[0] - m[0]) + (f[1] - m[1]) * (cruce[1] - m[1])) / d).toBeGreaterThan(0.95);
  });
  it('se arma sana, frena donde se ve y no se dibuja dos veces', () => {
    const o = mamuschka(() => 0); let n = 0;
    for (const p of [o.gruesa, o.fina, o.fotos]) for (const [, g] of p.juntas()) { const a = g.getAttribute('position'); n += a.count; for (const v of a.array) if (!Number.isFinite(v)) throw new Error('posición rota'); }
    expect(n).toBeGreaterThan(3000); expect(n).toBeLessThan(60000); expect(dibujado('836631019')).toBe(false); expect(ficha.contorno.length).toBe(PLANTA.length);
    PLANTA.forEach(([x, z], i) => { const [e, q] = aMundo(MAMUSCHKA, x, z); expect(Math.hypot(e - ficha.contorno[i][0], q - ficha.contorno[i][1])).toBeLessThan(0.02); });
  });
});
