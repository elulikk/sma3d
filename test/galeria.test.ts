import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GALERIA, PLANTA, galeria } from '../app/src/galeria';
import { dibujado } from '../app/src/reemplazos';
import { aMundo } from '../app/src/singulares';

const ficha = JSON.parse(readFileSync(new URL('../app/public/texturas/edificios.json', import.meta.url), 'utf-8')).edificios['836634347'];
describe('Galería del 970 de San Martín', () => {
  it('se arma sana, frena donde se ve y no se dibuja dos veces', () => {
    const o = galeria(() => 0); let n = 0;
    for (const p of [o.gruesa, o.fina, o.piso, o.fotos]) for (const [, g] of p.juntas()) { const a = g.getAttribute('position'); n += a.count; for (const v of a.array) if (!Number.isFinite(v)) throw new Error('posición rota'); }
    expect(n).toBeGreaterThan(5000); expect(n).toBeLessThan(150000); expect(dibujado('836634347')).toBe(false); expect(ficha.contorno.length).toBe(PLANTA.length);
    PLANTA.forEach(([x, z], i) => { const [e, q] = aMundo(GALERIA, x, z); expect(Math.hypot(e - ficha.contorno[i][0], q - ficha.contorno[i][1])).toBeLessThan(0.02); });
  });
  it('el patio queda libre para caminar hasta el fondo', () => {
    const adentro = (x: number, z: number) => PLANTA.reduce((d, [ax, az], i) => { const [bx, bz] = PLANTA[(i + 1) % PLANTA.length]; return (az > z) !== (bz > z) && x < ax + ((z - az) / (bz - az)) * (bx - ax) ? !d : d; }, false);
    for (let z = 3; z > -17.5; z -= 1) expect(adentro(3, z)).toBe(false);
  });
});
