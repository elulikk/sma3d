import { describe, expect, it } from 'vitest';
import { armar } from '../app/src/cercos';
import { CERCOS_SUBIDA, punto, subida } from '../app/src/subida';
import { CASAS, casasSubida } from '../app/src/casasSubida';
import { Fotos } from '../app/src/maqueta';
import { Piezas } from '../app/src/piezas';
import { MODELADOS } from '../app/src/reemplazos';

describe('Subida al cementerio', () => {
  it('los cercos se arman sanos, de cerca y de lejos', () => {
    let n = 0;
    for (const c of CERCOS_SUBIDA) for (const simple of [false, true]) armar(c, () => 0, (_t, _k, p) => { for (const q of p) { expect(q.every(Number.isFinite)).toBe(true); n++; } }, simple);
    expect(n).toBeGreaterThan(5000);
  });
  it('la calle queda libre y el suelo se arma sano', () => {
    expect(punto(0, 0)).toEqual([789, 578]);
    const o = subida(() => 0);
    for (const p of [o.gruesa, o.piso]) for (const [, g] of p.juntas()) for (const v of g.getAttribute('position').array) expect(Number.isFinite(v)).toBe(true);
  });
});

describe('Casas de la subida', () => {
  it('cada una reemplaza a la del mapa', () => {
    for (const c of CASAS) { expect(MODELADOS.has(c.id), c.id).toBe(true); expect(c.planta.length % 2, c.id).toBe(0); }
  });
  it('se arman sanas', () => {
    const g = new Piezas(), f = new Piezas(), m = new Fotos();
    casasSubida(() => 0, g, [f, f, f], m);
    for (const p of [g, f, m]) for (const [, q] of p.juntas()) expect(Array.from(q.getAttribute('position').array as Float32Array).every(Number.isFinite)).toBe(true);
  });
});
