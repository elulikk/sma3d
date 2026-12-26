import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dibujado } from '../app/src/reemplazos';
import { aMundo } from '../app/src/singulares';
import { MAG, OCHAVA, PLANTA, TIENDA, tienda } from '../app/src/tienda';

const fichas = JSON.parse(readFileSync(new URL('../app/public/texturas/edificios.json', import.meta.url), 'utf-8')).edificios;
describe('Roca y Elordi', () => {
  it('la vidriera de Tienda Elordi mira en diagonal al cruce', () => {
    const [, a, b] = OCHAVA, l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = aMundo(TIENDA, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2), f = aMundo(TIENDA, (a[0] + b[0]) / 2 - (b[1] - a[1]) / l, (a[1] + b[1]) / 2 + (b[0] - a[0]) / l);
    const cruce = [392.6, 273.5], d = Math.hypot(cruce[0] - m[0], cruce[1] - m[1]); expect(((f[0] - m[0]) * (cruce[0] - m[0]) + (f[1] - m[1]) * (cruce[1] - m[1])) / d).toBeGreaterThan(0.93);
  });
  it('se arma sana, frena donde se ve y no se dibuja dos veces', () => {
    const o = tienda(() => 0); let n = 0;
    for (const p of [o.gruesa, o.fina, o.fotos, o.piso]) for (const [, g] of p.juntas()) { const a = g.getAttribute('position'); n += a.count; for (const v of a.array) if (!Number.isFinite(v)) throw new Error('posición rota'); }
    expect(n).toBeGreaterThan(5000); expect(n).toBeLessThan(90000);
    const [x0, x1, z0, z1] = MAG, mag: [number, number][] = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]];
    for (const [id, l, planta] of [['836638795', fichas['836638795'].contorno, PLANTA], ['mag-elordi-670', fichas['mag-elordi-670'].anillo, mag]] as const) { expect(dibujado(id)).toBe(false); expect(l.length).toBe(planta.length); planta.forEach(([x, z], i) => { const [e, q] = aMundo(TIENDA, x, z); expect(Math.hypot(e - l[i][0], q - l[i][1])).toBeLessThan(0.02); }); }
  });
});
