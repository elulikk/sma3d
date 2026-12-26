import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ENTRADA, ESCUELA, FRENTE, PLANTA_DRURY, PLANTA_OBEID, escuela } from '../app/src/escuela';
import { dibujado } from '../app/src/reemplazos';
import { aMundo } from '../app/src/singulares';

const fichas = JSON.parse(readFileSync(new URL('../app/public/texturas/edificios.json', import.meta.url), 'utf-8')).edificios;
describe('la Escuela 274', () => {
  it('la puerta da a Obeid, no a la esquina', () => {
    const x = (ENTRADA[0] + ENTRADA[1]) / 2, [e, n] = aMundo(ESCUELA, x, FRENTE), [e2, n2] = aMundo(ESCUELA, x, FRENTE + 3);
    expect(((e2 - e) * Math.sin((157.7 * Math.PI) / 180) + (n2 - n) * Math.cos((157.7 * Math.PI) / 180)) / 3).toBeCloseTo(1, 2);
  });
  it('se arma sana, frena donde se ve y no se dibuja dos veces', () => {
    const o = escuela(() => 0); let n = 0;
    for (const p of [o.gruesa, o.fina, o.piso, o.fotos]) for (const [, g] of p.juntas()) { const a = g.getAttribute('position'); n += a.count; for (const v of a.array) if (!Number.isFinite(v)) throw new Error('posición rota'); }
    expect(n).toBeGreaterThan(5000); expect(n).toBeLessThan(300000);
    for (const [id, planta] of [['947824186', PLANTA_OBEID], ['947824185', PLANTA_DRURY]] as const) {
      expect(dibujado(id)).toBe(false); expect(fichas[id].contorno.length).toBe(planta.length);
      planta.forEach(([x, z], i) => { const [e, q] = aMundo(ESCUELA, x, z); expect(Math.hypot(e - fichas[id].contorno[i][0], q - fichas[id].contorno[i][1])).toBeLessThan(0.02); });
    }
  });
});
