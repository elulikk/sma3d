import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CASO, PLANTAS, caso } from '../app/src/caso';
import { dibujado } from '../app/src/reemplazos';
import { aMundo } from '../app/src/singulares';

const fichas = JSON.parse(readFileSync(new URL('../app/public/texturas/edificios.json', import.meta.url), 'utf-8')).edificios;
describe('Caso Comercial', () => {
  it('se arma sano, frena donde se ve y no se dibuja dos veces', () => {
    const o = caso(() => 0); let n = 0;
    for (const p of [o.gruesa, o.fina, o.fotos, o.piso]) for (const [, g] of p.juntas()) { const a = g.getAttribute('position'); n += a.count; for (const v of a.array) if (!Number.isFinite(v)) throw new Error('posición rota'); }
    expect(n).toBeGreaterThan(5000); expect(n).toBeLessThan(120000);
    for (const [id, planta] of Object.entries(PLANTAS)) { expect(dibujado(id)).toBe(false); expect(fichas[id].anillo.length).toBe(planta.length); planta.forEach(([x, z], i) => { const [e, q] = aMundo(CASO, x, z); expect(Math.hypot(e - fichas[id].anillo[i][0], q - fichas[id].anillo[i][1])).toBeLessThan(0.02); }); }
  });
  it('mira a Elordi, sigue donde termina Jumbo ', () => {
    const [e, n] = aMundo(CASO, 0, 1); expect(e - CASO.en[0]).toBeGreaterThan(0.9); expect(n).toBeGreaterThan(CASO.en[1]);
    expect(Math.hypot(CASO.en[0] - fichas['836638796'].contorno[0][0], CASO.en[1] - fichas['836638796'].contorno[0][1])).toBeLessThan(0.02);
  });
});
