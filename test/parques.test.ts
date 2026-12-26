import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { OCHAVA, PARQUES, PLANTA, parques } from '../app/src/parques';
import { dibujado } from '../app/src/reemplazos';
import { aMundo } from '../app/src/singulares';

const ficha = JSON.parse(readFileSync(new URL('../app/public/texturas/edificios.json', import.meta.url), 'utf-8')).edificios['385490929'];
describe('Parques Nacionales de Elordi', () => {
  it('se arma sano, frena donde se ve y no se dibuja dos veces', () => {
    const o = parques(() => 0); let n = 0;
    for (const p of [o.gruesa, o.fina, o.fotos, o.piso]) for (const [, g] of p.juntas()) { const a = g.getAttribute('position'); n += a.count; for (const v of a.array) if (!Number.isFinite(v)) throw new Error('posición rota'); }
    expect(n).toBeGreaterThan(5000); expect(n).toBeLessThan(150000); expect(dibujado('385490929')).toBe(false); expect(ficha.contorno.length).toBe(PLANTA.length);
    PLANTA.forEach(([x, z], i) => { const [e, q] = aMundo(PARQUES, x, z); expect(Math.hypot(e - ficha.contorno[i][0], q - ficha.contorno[i][1])).toBeLessThan(0.02); });
  });
  it('la puerta mira en diagonal al cruce', () => {
    const [[ax, az], [bx, bz]] = OCHAVA, medio = aMundo(PARQUES, (ax + bx) / 2, (az + bz) / 2), fuera = aMundo(PARQUES, (ax + bx) / 2 - (bz - az), (az + bz) / 2 + (bx - ax));
    const rumbo = (p: number[], q: number[]) => (Math.atan2(q[0] - p[0], q[1] - p[1]) * 180) / Math.PI;
    expect(Math.abs(rumbo(medio, fuera) - rumbo(medio, [346.5, 383.8]))).toBeLessThan(25);
  });
});
