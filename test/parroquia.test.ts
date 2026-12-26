import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PARROQUIA, PLANTA, atrio, parroquia } from '../app/src/parroquia';
import { dibujado } from '../app/src/reemplazos';
import { aMundo } from '../app/src/singulares';

const ficha = JSON.parse(readFileSync(new URL('../app/public/texturas/edificios.json', import.meta.url), 'utf-8')).edificios['836815437'];
describe('Parroquia San José', () => {
  it('se arma sana, frena donde se ve y no se dibuja dos veces', () => {
    const o = parroquia(() => 0); let n = 0;
    for (const p of [o.gruesa, o.fina, o.fotos]) for (const [, g] of p.juntas()) { const a = g.getAttribute('position'); n += a.count; for (const v of a.array) if (!Number.isFinite(v)) throw new Error('posición rota'); }
    expect(n).toBeGreaterThan(3000); expect(n).toBeLessThan(60000); expect(dibujado('836815437')).toBe(false); expect(ficha.hito).toBeUndefined(); expect(ficha.contorno.length).toBe(PLANTA.length);
    PLANTA.forEach(([x, z], i) => { const [e, q] = aMundo(PARROQUIA, x, z); expect(Math.hypot(e - ficha.contorno[i][0], q - ficha.contorno[i][1])).toBeLessThan(0.02); });
  });
  it('se sube al atrio de a un escalón y afuera no hay nada', () => {
    const en = (x: number, z: number) => { const [e, n] = aMundo(PARROQUIA, x, z); return atrio(e, -n, () => 650); };
    expect(en(-9, -2)! - en(-9, 3.6)!).toBeCloseTo(0.32, 5); expect(en(-9, 3.6)! - 650).toBeLessThan(0.3); expect(en(-9, 4.5)).toBeNull(); expect(en(6, 0)).toBeNull();
  });
});
