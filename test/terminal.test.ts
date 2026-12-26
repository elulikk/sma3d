import { describe, expect, it } from 'vitest';
import { dibujado } from '../app/src/reemplazos';
import { aMundo } from '../app/src/singulares';
import { TERMINAL, aca, terminal } from '../app/src/terminal';

describe('Terminal de ómnibus', () => {
  it('las coordenadas del mapa van y vuelven', () => {
    const [e, n] = aMundo(TERMINAL, ...aca(-300, -400)); expect(e).toBeCloseTo(-300, 6); expect(n).toBeCloseTo(-400, 6);
  });
  it('se arma sana y no se dibuja dos veces', () => {
    const o = terminal(() => 0); let n = 0;
    for (const p of [o.gruesa, o.fina, o.piso]) for (const [, g] of p.juntas()) { const a = g.getAttribute('position'); n += a.count; for (const v of a.array) if (!Number.isFinite(v)) throw new Error('posición rota'); }
    expect(n).toBeGreaterThan(3000); expect(n).toBeLessThan(200000); expect(dibujado('816348664')).toBe(false);
  });
});
