import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dibujado } from '../app/src/reemplazos';
import { aMundo } from '../app/src/singulares';
import { KIOSCO, PLANTAS, VIABON, viabon } from '../app/src/viabon';

const fichas = JSON.parse(readFileSync(new URL('../app/public/texturas/edificios.json', import.meta.url), 'utf-8')).edificios;
describe('Vía Bon y sus vecinos', () => {
  it('el kiosco está en el 1032 de Roca y mira a la plaza', () => {
    const m = aMundo(VIABON, (KIOSCO[0] + KIOSCO[1]) / 2, 0); expect(Math.hypot(m[0] - 421, m[1] - 299)).toBeLessThan(12);
    const f = aMundo(VIABON, 0, 1), o = aMundo(VIABON, 0, 0); expect(f[1] - o[1]).toBeLessThan(-0.9);
    expect(fichas['836638793'].nombre).toBe('Vía Bon');
  });
  it('se arma sano, frena donde se ve y no se dibuja dos veces', () => {
    const o = viabon(() => 0); let n = 0;
    for (const p of [o.gruesa, o.fina, o.fotos, o.piso]) for (const [, g] of p.juntas()) { const a = g.getAttribute('position'); n += a.count; for (const v of a.array) if (!Number.isFinite(v)) throw new Error('posición rota'); }
    expect(n).toBeGreaterThan(5000); expect(n).toBeLessThan(120000);
    for (const [id, planta] of Object.entries(PLANTAS)) {
      expect(dibujado(id)).toBe(false); expect(fichas[id].contorno.length).toBe(planta.length);
      planta.forEach(([x, z], i) => { const [e, q] = aMundo(VIABON, x, z); expect(Math.hypot(e - fichas[id].contorno[i][0], q - fichas[id].contorno[i][1])).toBeLessThan(0.02); });
    }
  });
});
