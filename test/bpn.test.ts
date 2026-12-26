import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BPN, ENTRADA, PLANTA, bpn } from '../app/src/bpn';
import { dibujado } from '../app/src/reemplazos';
import { aMundo } from '../app/src/singulares';

const ficha = JSON.parse(readFileSync(new URL('../app/public/texturas/edificios.json', import.meta.url), 'utf-8')).edificios['836905449'];
describe('el BPN', () => {
  it('la puerta da a Obeid y el jardín queda en la punta del cruce', () => {
    const [e, n] = aMundo(BPN, ENTRADA, 0), [e2, n2] = aMundo(BPN, ENTRADA, 3), cruce = [418.2, -114.9];
    expect(Math.hypot(e2 - cruce[0], n2 - cruce[1])).toBeGreaterThan(0); expect(((e2 - e) * Math.sin((157 * Math.PI) / 180) + (n2 - n) * Math.cos((157 * Math.PI) / 180)) / 3).toBeCloseTo(1, 2);
    const punta = aMundo(BPN, 2, -3); expect(Math.hypot(punta[0] - cruce[0], punta[1] - cruce[1])).toBeLessThan(Math.hypot(e - cruce[0], n - cruce[1]));
  });
  it('se arma sano, frena donde se ve y no se dibuja dos veces', () => {
    const o = bpn(() => 0); let n = 0;
    for (const p of [o.gruesa, o.fina, o.piso, o.fotos]) for (const [, g] of p.juntas()) { const a = g.getAttribute('position'); n += a.count; for (const v of a.array) if (!Number.isFinite(v)) throw new Error('posición rota'); }
    expect(n).toBeGreaterThan(5000); expect(n).toBeLessThan(250000); expect(dibujado('836905449')).toBe(false); expect(ficha.contorno.length).toBe(PLANTA.length);
    PLANTA.forEach(([x, z], i) => { const [e, q] = aMundo(BPN, x, z); expect(Math.hypot(e - ficha.contorno[i][0], q - ficha.contorno[i][1])).toBeLessThan(0.02); });
  });
});
