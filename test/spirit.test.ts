import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dibujado } from '../app/src/reemplazos';
import { aMundo } from '../app/src/singulares';
import { OCHAVA, PLANTA, SPIRIT, spirit } from '../app/src/spirit';

const ficha = JSON.parse(readFileSync(new URL('../app/public/texturas/edificios.json', import.meta.url), 'utf-8')).edificios['836634351'];
describe('Spirit Patagonia', () => {
  it('la puerta mira en diagonal al cruce de San Martín y Elordi', () => {
    const [a, b] = OCHAVA, x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = aMundo(SPIRIT, x, z), f = aMundo(SPIRIT, x - (b[1] - a[1]) / l, z + (b[0] - a[0]) / l);
    const d = Math.hypot(SPIRIT.en[0] - m[0], SPIRIT.en[1] - m[1]); expect(((f[0] - m[0]) * (SPIRIT.en[0] - m[0]) + (f[1] - m[1]) * (SPIRIT.en[1] - m[1])) / d).toBeGreaterThan(0.95);
  });
  it('se arma sana, frena donde se ve y no se dibuja dos veces', () => {
    const o = spirit(() => 0); let n = 0;
    for (const p of [o.gruesa, o.fina, o.fotos, o.piso]) for (const [, g] of p.juntas()) { const a = g.getAttribute('position'); n += a.count; for (const v of a.array) if (!Number.isFinite(v)) throw new Error('posición rota'); }
    expect(n).toBeGreaterThan(3000); expect(n).toBeLessThan(120000); expect(dibujado('836634351')).toBe(false); expect(ficha.contorno.length).toBe(PLANTA.length);
    PLANTA.forEach(([x, z], i) => { const [e, q] = aMundo(SPIRIT, x, z); expect(Math.hypot(e - ficha.contorno[i][0], q - ficha.contorno[i][1])).toBeLessThan(0.02); });
  });
});
