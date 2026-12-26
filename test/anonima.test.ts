import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ANONIMA, PLANTA, PORTICO, anonima } from '../app/src/anonima';
import { CANCHAS, TENIS, lacar } from '../app/src/lacar';
import { dibujado } from '../app/src/reemplazos';
import { aMundo } from '../app/src/singulares';

const fichas = JSON.parse(readFileSync(new URL('../app/public/texturas/edificios.json', import.meta.url), 'utf-8')).edificios;
describe('La Anónima y el Club Lácar', () => {
  it('se arman sanos y el volumen del mapa no se dibuja dos veces', () => {
    for (const armar of [anonima, lacar]) {
      const o = armar(() => 0); let n = 0;
      for (const p of [o.gruesa, o.fina, o.fotos, o.piso]) for (const [, g] of p.juntas()) { const a = g.getAttribute('position'); n += a.count; for (const v of a.array) if (!Number.isFinite(v)) throw new Error('posición rota'); }
      expect(n).toBeGreaterThan(3000); expect(n).toBeLessThan(250000);
    }
    for (const id of ['55728769', '945580182', '952143590', 'club-lacar-gimnasio']) expect(dibujado(id), id).toBe(false);
  });
  it('frena donde se ve y la entrada queda fuera del contorno, hacia Roca', () => {
    const c = fichas['55728769'].contorno; expect(c.length).toBe(PLANTA.length);
    PLANTA.forEach(([x, z], i) => { const [e, n] = aMundo(ANONIMA, x, z); expect(Math.hypot(e - c[i][0], n - c[i][1])).toBeLessThan(0.02); });
    expect(PORTICO[3]).toBeGreaterThan(Math.max(...PLANTA.map((q) => q[1])) + 4);
  });
  it('las canchas de tenis caen dentro de su piso', () => {
    for (const [x, z] of TENIS) expect(CANCHAS.some(([a, b, c, d]) => x - 5.5 >= a && x + 5.5 <= b && z - 11.9 >= c - 0.1 && z + 11.9 <= d + 0.1), `${x},${z}`).toBe(true);
  });
});
