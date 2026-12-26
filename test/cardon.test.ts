import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CARDON, PLANTA, cardon } from '../app/src/cardon';
import { dibujado } from '../app/src/reemplazos';
import { aMundo } from '../app/src/singulares';

const ficha = JSON.parse(readFileSync(new URL('../app/public/texturas/edificios.json', import.meta.url), 'utf-8')).edificios['815761710'];
describe('Cardón', () => {
  it('se arma sano, frena donde se ve y no se dibuja dos veces', () => {
    const o = cardon(() => 0); let n = 0;
    for (const p of [o.gruesa, o.fina, o.fotos, o.piso]) for (const [, g] of p.juntas()) { const a = g.getAttribute('position'); n += a.count; for (const v of a.array) if (!Number.isFinite(v)) throw new Error('posición rota'); }
    expect(n).toBeGreaterThan(5000); expect(n).toBeLessThan(120000); expect(dibujado('815761710')).toBe(false); expect(ficha.contorno.length).toBe(PLANTA.length);
    PLANTA.forEach(([x, z], i) => { const [e, q] = aMundo(CARDON, x, z); expect(Math.hypot(e - ficha.contorno[i][0], q - ficha.contorno[i][1])).toBeLessThan(0.02); });
  });
});
