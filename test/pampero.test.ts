import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PAMPERO, PLANTA, pampero } from '../app/src/pampero';
import { dibujado } from '../app/src/reemplazos';
import { aMundo } from '../app/src/singulares';

const ficha = JSON.parse(readFileSync(new URL('../app/public/texturas/edificios.json', import.meta.url), 'utf-8')).edificios['836815444'];
describe('Pampero', () => {
  it('la puerta mira a Eduardo Elordi', () => {
    const a = aMundo(PAMPERO, 0, 0), b = aMundo(PAMPERO, 0, 1), elordi = [423.1, 200.5], d = Math.hypot(elordi[0] - a[0], elordi[1] - a[1]);
    expect(((b[0] - a[0]) * (elordi[0] - a[0]) + (b[1] - a[1]) * (elordi[1] - a[1])) / d).toBeGreaterThan(0.95);
  });
  it('se arma sana, frena donde se ve y no se dibuja dos veces', () => {
    const o = pampero(() => 0); let n = 0;
    for (const p of [o.gruesa, o.fina, o.piso, o.fotos]) for (const [, g] of p.juntas()) { const a = g.getAttribute('position'); n += a.count; for (const v of a.array) if (!Number.isFinite(v)) throw new Error('posición rota'); }
    expect(n).toBeGreaterThan(3000); expect(n).toBeLessThan(90000); expect(dibujado('836815444')).toBe(false); expect(ficha.contorno.length).toBe(PLANTA.length);
    PLANTA.forEach(([x, z], i) => { const [e, q] = aMundo(PAMPERO, x, z); expect(Math.hypot(e - ficha.contorno[i][0], q - ficha.contorno[i][1])).toBeLessThan(0.02); });
  });
});
