import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CUADRA, OCHAVA, PLANTAS, cuadra779 } from '../app/src/cuadra779';
import { PLANTAS as ENFRENTE, cuadra779enfrente } from '../app/src/cuadra779enfrente';
import { PLANTAS as PEREZ, cuadra779b } from '../app/src/cuadra779b';
import { PLANTAS as PANTERA, cuadra779c } from '../app/src/cuadra779c';
import { OCHAVA as OCHAVA_KIOSCO, PLANTAS as KIOSCO, cuadra779d } from '../app/src/cuadra779d';
import { dibujado } from '../app/src/reemplazos';
import { aMundo } from '../app/src/singulares';

const fichas = JSON.parse(readFileSync(new URL('../app/public/texturas/edificios.json', import.meta.url), 'utf-8')).edificios;
describe('la cuadra de San Martín al 779', () => {
  it('la puerta de Tío Paco mira en diagonal al cruce de Drury', () => {
    const [a, b] = OCHAVA, medio = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], [e, n] = aMundo(CUADRA, medio[0], medio[1]), [fe, fn] = aMundo(CUADRA, medio[0] - 1, medio[1] + 1);
    // el cruce (209.6 / 217.5, 60) queda al noreste de la ochava
    expect(fe - e).toBeGreaterThan(0); expect(fn - n).toBeGreaterThan(0);
  });
  it('la puerta del kiosco mira en diagonal al cruce de Pérez', () => {
    const [a, b] = OCHAVA_KIOSCO, medio = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], [e, n] = aMundo(CUADRA, medio[0], medio[1]), [fe, fn] = aMundo(CUADRA, medio[0] + 1, medio[1] + 1);
    // el cruce (99.7, 4.9) queda al oeste-sudoeste de la punta, y la ochava mira hacia afuera y hacia la avenida
    expect(fe - e).toBeLessThan(0); expect(Math.hypot(fe - 99.7, fn - 4.9)).toBeLessThan(Math.hypot(e - 99.7, n - 4.9));
  });
  it('se arma sana, frena donde se ve y no se dibuja dos veces', () => {
    for (const o of [cuadra779(() => 0), cuadra779enfrente(() => 0), cuadra779b(() => 0), cuadra779c(() => 0), cuadra779d(() => 0)]) {
      let n = 0;
      for (const p of [o.gruesa, o.fina, o.piso, o.fotos]) for (const [, g] of p.juntas()) { const a = g.getAttribute('position'); n += a.count; for (const v of a.array) if (!Number.isFinite(v)) throw new Error('posición rota'); }
      expect(n).toBeGreaterThan(3000); console.log('vértices', n);
    }
    for (const [id, planta] of Object.entries({ ...PLANTAS, ...ENFRENTE, ...PEREZ, ...PANTERA, ...KIOSCO })) {
      expect(dibujado(id)).toBe(false); expect(fichas[id].contorno.length).toBe(planta.length);
      planta.forEach(([x, z], i) => { const [e, q] = aMundo(CUADRA, x, z); expect(Math.hypot(e - fichas[id].contorno[i][0], q - fichas[id].contorno[i][1])).toBeLessThan(0.02); });
    }
  });
});
