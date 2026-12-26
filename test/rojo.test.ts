import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dibujado } from '../app/src/reemplazos';
import { LARGO, PLANTA, ROJO, VANOS, rojo } from '../app/src/rojo';
import { aMundo } from '../app/src/singulares';

const ficha = JSON.parse(readFileSync(new URL('../app/public/texturas/edificios.json', import.meta.url), 'utf-8')).edificios['836638797'];
describe('El local rojo de Roca', () => {
  it('se arma sano, frena donde se ve y no se dibuja dos veces', () => {
    const o = rojo(() => 0); let n = 0;
    for (const p of [o.gruesa, o.fina, o.fotos, o.piso]) for (const [, g] of p.juntas()) { const a = g.getAttribute('position'); n += a.count; for (const v of a.array) if (!Number.isFinite(v)) throw new Error('posición rota'); }
    expect(n).toBeGreaterThan(3000); expect(n).toBeLessThan(60000); expect(dibujado('836638797')).toBe(false); expect(ficha.contorno.length).toBe(PLANTA.length);
    PLANTA.forEach(([x, z], i) => { const [e, q] = aMundo(ROJO, x, z); expect(Math.hypot(e - ficha.contorno[i][0], q - ficha.contorno[i][1])).toBeLessThan(0.02); });
  });
  it('los vanos entran en el frente y no se pisan', () => { let u = 0.1; for (const v of VANOS) { expect(v.a).toBeGreaterThan(u); expect(v.b).toBeGreaterThan(v.a); u = v.b; } expect(u).toBeLessThan(LARGO - 0.1); });
});
