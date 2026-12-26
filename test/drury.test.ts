import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { vecinosDrury } from '../app/src/drury';
import { PARROQUIA } from '../app/src/parroquia';
import { dibujado } from '../app/src/reemplazos';
import { aMundo } from '../app/src/singulares';

const fichas = JSON.parse(readFileSync(new URL('../app/public/texturas/edificios.json', import.meta.url), 'utf-8')).edificios;
describe('Vecinos de la parroquia sobre Drury', () => {
  it('se arman sanos y no se dibujan dos veces', () => {
    const o = vecinosDrury(() => 0); let n = 0;
    for (const p of [o.gruesa, o.fina, o.fotos, o.piso]) for (const [, g] of p.juntas()) { const a = g.getAttribute('position'); n += a.count; for (const v of a.array) if (!Number.isFinite(v)) throw new Error('posición rota'); }
    expect(n).toBeGreaterThan(3000); expect(n).toBeLessThan(120000); expect(dibujado('836815438')).toBe(false); expect(dibujado('1377030909')).toBe(false);
  });
  it('la casa rosada frena donde se ve y no se mete en la vereda', () => {
    const [e, n] = aMundo(PARROQUIA, 2.4, -73.6); expect(Math.hypot(e - fichas['1377030909'].contorno[0][0], n - fichas['1377030909'].contorno[0][1])).toBeLessThan(0.02);
  });
});
