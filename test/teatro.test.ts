import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dibujado } from '../app/src/reemplazos';
import { aMundo } from '../app/src/singulares';
import { PLANTA, PUERTA, TEATRO, teatro } from '../app/src/teatro';

const ficha = JSON.parse(readFileSync(new URL('../app/public/texturas/edificios.json', import.meta.url), 'utf-8')).edificios['815953971'];
describe('Teatro San José', () => {
  it('la puerta mira a Drury (al este)', () => {
    const [e] = aMundo(TEATRO, PUERTA.x, 0), [fe] = aMundo(TEATRO, PUERTA.x, 1);
    expect(fe - e).toBeGreaterThan(0.9);
  });
  it('se arma sano, frena donde se ve y no se dibuja dos veces', () => {
    const o = teatro(() => 0); let n = 0;
    for (const p of [o.gruesa, o.fina, o.piso, o.fotos]) for (const [, g] of p.juntas()) { const a = g.getAttribute('position'); n += a.count; for (const v of a.array) if (!Number.isFinite(v)) throw new Error('posición rota'); }
    expect(n).toBeGreaterThan(3000); expect(dibujado('815953971')).toBe(false); expect(ficha.contorno.length).toBe(PLANTA.length);
    PLANTA.forEach(([x, z], i) => { const [e, q] = aMundo(TEATRO, x, z); expect(Math.hypot(e - ficha.contorno[i][0], q - ficha.contorno[i][1])).toBeLessThan(0.02); });
  });
});
