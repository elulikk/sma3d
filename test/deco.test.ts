import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CARTEL, DECO, OCHAVA, PLANTA, PUERTA, deco } from '../app/src/deco';
import { dibujado } from '../app/src/reemplazos';
import { aMundo } from '../app/src/singulares';

const ficha = JSON.parse(readFileSync(new URL('../app/public/texturas/edificios.json', import.meta.url), 'utf-8')).edificios['4000013311'];
describe('Deco Store', () => {
  it('la ochava mira al cruce y la puerta da a Perito Moreno, pegada a ella', () => {
    const [a, b] = OCHAVA, l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = aMundo(DECO, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2), f = aMundo(DECO, (a[0] + b[0]) / 2 - (b[1] - a[1]) / l, (a[1] + b[1]) / 2 + (b[0] - a[0]) / l);
    const cruce = [346.5, 383.8], d = Math.hypot(cruce[0] - m[0], cruce[1] - m[1]); expect(((f[0] - m[0]) * (cruce[0] - m[0]) + (f[1] - m[1]) * (cruce[1] - m[1])) / d).toBeGreaterThan(0.93);
    expect(PUERTA[1]).toBeLessThan(a[0]); expect(a[0] - PUERTA[1]).toBeLessThan(1);
    expect(CARTEL[0]).toBeGreaterThan(2); expect(CARTEL[0]).toBeLessThan(5); // en la vereda, sin bajar a Elordi
  });
  it('se arma sana, frena donde se ve y no se dibuja dos veces', () => {
    const o = deco(() => 0); let n = 0;
    for (const p of [o.gruesa, o.fina, o.fotos, o.piso]) for (const [, g] of p.juntas()) { const a = g.getAttribute('position'); n += a.count; for (const v of a.array) if (!Number.isFinite(v)) throw new Error('posición rota'); }
    expect(n).toBeGreaterThan(5000); expect(n).toBeLessThan(150000); expect(dibujado('4000013311')).toBe(false); expect(ficha.contorno.length).toBe(PLANTA.length);
    PLANTA.forEach(([x, z], i) => { const [e, q] = aMundo(DECO, x, z); expect(Math.hypot(e - ficha.contorno[i][0], q - ficha.contorno[i][1])).toBeLessThan(0.02); });
  });
});
