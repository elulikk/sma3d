import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ALA, GENDARMERIA, OCHAVA, PLANTA, gendarmeria } from '../app/src/gendarmeria';
import { dibujado } from '../app/src/reemplazos';
import { aMundo } from '../app/src/singulares';

const fichas = JSON.parse(readFileSync(new URL('../app/public/texturas/edificios.json', import.meta.url), 'utf-8')).edificios;
describe('Gendarmería', () => {
  it('la puerta mira en diagonal al cruce de Roca y Belgrano', () => {
    const [a, b] = OCHAVA, x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2, l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = aMundo(GENDARMERIA, x, z), f = aMundo(GENDARMERIA, x - (b[1] - a[1]) / l, z + (b[0] - a[0]) / l);
    const cruce = [277.9, 222.7], d = Math.hypot(cruce[0] - m[0], cruce[1] - m[1]); expect(((f[0] - m[0]) * (cruce[0] - m[0]) + (f[1] - m[1]) * (cruce[1] - m[1])) / d).toBeGreaterThan(0.93);
  });
  it('se arma sana, frena donde se ve y no se dibuja dos veces', () => {
    const o = gendarmeria(() => 0); let n = 0;
    for (const p of [o.gruesa, o.fina, o.fotos, o.piso]) for (const [, g] of p.juntas()) { const a = g.getAttribute('position'); n += a.count; for (const v of a.array) if (!Number.isFinite(v)) throw new Error('posición rota'); }
    expect(n).toBeGreaterThan(3000); expect(n).toBeLessThan(150000);
    const [x0, x1, z0, z1] = ALA;
    for (const [id, planta] of [['836815424', PLANTA], ['836815425', [[x0, z0], [x0, z1], [x1, z1], [x1, z0]]]] as const) {
      expect(dibujado(id)).toBe(false); expect(fichas[id].contorno.length).toBe(planta.length);
      planta.forEach(([x, z], i) => { const [e, q] = aMundo(GENDARMERIA, x, z); expect(Math.hypot(e - fichas[id].contorno[i][0], q - fichas[id].contorno[i][1])).toBeLessThan(0.02); });
    }
  });
});
