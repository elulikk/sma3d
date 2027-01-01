import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { OCHAVA, PLANTA, PLANTA_AL_LADO, TRAVESIA, travesia } from '../app/src/travesia';
import { dibujado } from '../app/src/reemplazos';
import { aMundo } from '../app/src/singulares';

const fichas = JSON.parse(readFileSync(new URL('../app/public/texturas/edificios.json', import.meta.url), 'utf-8')).edificios;
describe('Travesía y el de al lado', () => {
  it('la puerta mira en diagonal al cruce de San Martín y Elordi', () => {
    const [a, b] = OCHAVA, l = Math.hypot(b[0] - a[0], b[1] - a[1]), x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2;
    const m = aMundo(TRAVESIA, x, z), f = aMundo(TRAVESIA, x - (b[1] - a[1]) / l, z + (b[0] - a[0]) / l), esquina = aMundo(TRAVESIA, -23, 6);
    const d = Math.hypot(esquina[0] - m[0], esquina[1] - m[1]); expect(((f[0] - m[0]) * (esquina[0] - m[0]) + (f[1] - m[1]) * (esquina[1] - m[1])) / d).toBeGreaterThan(0.95);
  });
  it('se arma sana, frena donde se ve y no se dibuja dos veces', () => {
    const o = travesia(() => 0); let n = 0;
    for (const p of [o.gruesa, o.fina, o.fotos]) for (const [, g] of p.juntas()) { const a = g.getAttribute('position'); n += a.count; for (const v of a.array) if (!Number.isFinite(v)) throw new Error('posición rota'); }
    expect(n).toBeGreaterThan(3000); expect(n).toBeLessThan(120000);
    for (const [id, planta] of [['815953931', PLANTA], ['815953932', PLANTA_AL_LADO]] as const) {
      expect(dibujado(id)).toBe(false); expect(fichas[id].contorno.length).toBe(planta.length);
      planta.forEach(([x, z], i) => { const [e, q] = aMundo(TRAVESIA, x, z); expect(Math.hypot(e - fichas[id].contorno[i][0], q - fichas[id].contorno[i][1])).toBeLessThan(0.02); });
    }
  });
});
