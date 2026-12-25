import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CANTEROS, ELORDI, PASO, PLANTAS, PUENTE, elordi } from '../app/src/elordi';
import { dibujado } from '../app/src/reemplazos';
import { aMundo } from '../app/src/singulares';

const catalogo = JSON.parse(readFileSync(new URL('../app/public/texturas/edificios.json', import.meta.url), 'utf-8')).edificios;
describe('esquina de Elordi y Villegas', () => {
  it('se arma, con números sanos y sin pasarse de peso', () => {
    const o = elordi(() => 0); let n = 0;
    for (const p of [o.gruesa, o.fina, o.piso, o.fotos]) for (const [, g] of p.juntas()) { const a = g.getAttribute('position'); n += a.count; for (const v of a.array) if (!Number.isFinite(v)) throw new Error('posición rota'); }
    expect(n).toBeGreaterThan(5000); expect(n).toBeLessThan(140000);
  });
  it('lo que frena es lo mismo que se ve, y no se dibuja dos veces', () => {
    for (const [id, l] of Object.entries(PLANTAS)) { expect(dibujado(id)).toBe(false); const a: number[][] = catalogo[id].anillo; expect(a.length).toBe(l.length); l.forEach(([x, z], i) => { const [e, n] = aMundo(ELORDI, x, z); expect(Math.hypot(e - a[i][0], n - a[i][1]), id).toBeLessThan(0.02); }); }
  });
  it('por abajo del puente pasa un auto, y ningún cantero tapa la entrada', () => {
    expect(PASO).toBeGreaterThan(3.5); const [x0, x1] = PUENTE;
    for (const l of Object.values(PLANTAS)) for (const [x, z] of l) if (z > -34) expect(x > x0 + 0.01 && x < x1 - 0.01).toBe(false);
    expect(CANTEROS.some(([a, b]) => a < 26 && b > 21.5)).toBe(false);
  });
});
