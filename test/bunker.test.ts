import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BUNKER, PLANTAS, PUERTA, SM, bunker } from '../app/src/bunker';
import { dibujado } from '../app/src/reemplazos';
import { aMundo } from '../app/src/singulares';

const fichas = JSON.parse(readFileSync(new URL('../app/public/texturas/edificios.json', import.meta.url), 'utf-8')).edificios;
describe('Bunker y sus vecinos', () => {
  it('la puerta da a San Martín, no a la ochava', () => {
    const [x, , z] = SM.punto((PUERTA.u0 + PUERTA.u1) / 2, 0, 0), [, , zf] = SM.punto((PUERTA.u0 + PUERTA.u1) / 2, 0, 1);
    const a = aMundo(BUNKER, x, z), b = aMundo(BUNKER, x, zf); expect(b[1] - a[1]).toBeGreaterThan(0.9); // mira al norte, a la avenida
    expect(fichas['815761706'].nombre).toBe('Bunker Resto Bar');
  });
  it('se arma sano, frena donde se ve y no se dibuja dos veces', () => {
    const o = bunker(() => 0); let n = 0;
    for (const p of [o.gruesa, o.fina, o.fotos, o.piso]) for (const [, g] of p.juntas()) { const a = g.getAttribute('position'); n += a.count; for (const v of a.array) if (!Number.isFinite(v)) throw new Error('posición rota'); }
    expect(n).toBeGreaterThan(5000); expect(n).toBeLessThan(200000);
    for (const [id, planta] of Object.entries(PLANTAS)) {
      expect(dibujado(id)).toBe(false); expect(fichas[id].contorno.length).toBe(planta.length);
      planta.forEach(([x, z], i) => { const [e, q] = aMundo(BUNKER, x, z); expect(Math.hypot(e - fichas[id].contorno[i][0], q - fichas[id].contorno[i][1])).toBeLessThan(0.05); });
    }
  });
});
