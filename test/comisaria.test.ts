import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COMISARIA, PLANTA, PUERTA, comisaria } from '../app/src/comisaria';
import { dibujado } from '../app/src/reemplazos';
import { aMundo } from '../app/src/singulares';

const ficha = JSON.parse(readFileSync(new URL('../app/public/texturas/edificios.json', import.meta.url), 'utf-8')).edificios['1271290609'];
describe('Comisaría 23', () => {
  it('la puerta da a Belgrano y el jardín de la punta a Perito Moreno', () => {
    const [e, n] = aMundo(COMISARIA, PUERTA.x, 0), [fe, fn] = aMundo(COMISARIA, PUERTA.x, 1);
    // Belgrano corre de (326, 109) a (254, 280): la puerta mira hacia ella
    const d = [-171, -72], l = Math.hypot(d[0], d[1]); expect(((fe - e) * -d[0] + (fn - n) * -d[1]) / l).toBeGreaterThan(0.98);
    expect(aMundo(COMISARIA, 5, 0)[1]).toBeGreaterThan(aMundo(COMISARIA, -5, 0)[1]);
  });
  it('se arma sana, frena donde se ve y no se dibuja dos veces', () => {
    const o = comisaria(() => 0); let n = 0;
    for (const p of [o.gruesa, o.fina, o.piso, o.fotos]) for (const [, g] of p.juntas()) { const a = g.getAttribute('position'); n += a.count; for (const v of a.array) if (!Number.isFinite(v)) throw new Error('posición rota'); }
    expect(n).toBeGreaterThan(3000); expect(dibujado('1271290609')).toBe(false); expect(ficha.contorno.length).toBe(PLANTA.length);
    PLANTA.forEach(([x, z], i) => { const [e, q] = aMundo(COMISARIA, x, z); expect(Math.hypot(e - ficha.contorno[i][0], q - ficha.contorno[i][1])).toBeLessThan(0.02); });
    console.log('vértices', n);
  });
});
