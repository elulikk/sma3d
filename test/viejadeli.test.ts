import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dibujado } from '../app/src/reemplazos';
import { aMundo } from '../app/src/singulares';
import { PLANTA, PUERTA, VIEJA_DELI, viejaDeli } from '../app/src/viejadeli';

const ficha = JSON.parse(readFileSync(new URL('../app/public/texturas/edificios.json', import.meta.url), 'utf-8')).edificios['664749589'];
describe('Vieja Deli', () => {
  it('la puerta mira al norte, a Villegas', () => {
    const a = aMundo(VIEJA_DELI, PUERTA[0], PUERTA[1]), b = aMundo(VIEJA_DELI, PUERTA[0], PUERTA[1] + 1);
    expect(b[1] - a[1]).toBeGreaterThan(0.95);
  });
  it('se arma sana, frena donde se ve y no se dibuja dos veces', () => {
    const o = viejaDeli(() => 0); let n = 0;
    for (const p of [o.gruesa, o.fina, o.piso, o.fotos]) for (const [, g] of p.juntas()) { const a = g.getAttribute('position'); n += a.count; for (const v of a.array) if (!Number.isFinite(v)) throw new Error('posición rota'); }
    expect(n).toBeGreaterThan(3000); expect(n).toBeLessThan(200000);
    expect(dibujado('664749589')).toBe(false); expect(ficha.contorno.length).toBe(PLANTA.length);
    PLANTA.forEach(([x, z], i) => { const [e, q] = aMundo(VIEJA_DELI, x, z); expect(Math.hypot(e - ficha.contorno[i][0], q - ficha.contorno[i][1])).toBeLessThan(0.02); });
  });
});
