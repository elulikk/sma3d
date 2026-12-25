import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PATIOS_GLSL, esPatio } from '../app/src/patios';
import { ENFRENTE, PATIOS_ENFRENTE, enfrente } from '../app/src/enfrente';
import { aMundo } from '../app/src/singulares';

describe('patios del casco', () => {
  it('los fondos del centro no son pasto', () => { for (const [e, n] of [[439, 340], [560, 400], [-149, -130], [229, -131], [857, 272], [582, 330]]) expect(esPatio(e, n)).toBe(true); });
  it('las plazas, el campo de deportes y los barrios siguen verdes', () => { for (const [e, n] of [[-338, -111], [10, 37], [170, 135], [-365, 79], [-300, 794], [1086, 1037], [2080, 1040]]) expect(esPatio(e, n)).toBe(false); });
  it('la cuadra de enfrente de la YPF queda entera de su lado de Koessler', () => { expect(enfrente(() => 0).gruesa.juntas().length).toBe(1); for (const p of PATIOS_ENFRENTE) for (const [x, z] of p) { const [e, n] = aMundo(ENFRENTE, x, z); expect(e).toBeGreaterThan(850); expect(n).toBeGreaterThan(366); } });
  it('las construcciones inventadas caen todas en patios del casco y llegaron al mapa', () => {
    const l: [number, number[]][] = JSON.parse(readFileSync(new URL('../herramientas/rellenos.json', import.meta.url), 'utf-8')), base = new URL('../app/public/datos/chunks/', import.meta.url), ids = new Set<string>();
    for (const k of Object.keys(JSON.parse(readFileSync(new URL('indice.json', base), 'utf-8')).chunks)) for (const e of JSON.parse(readFileSync(new URL(`${k}.json`, base), 'utf-8')).edificios) ids.add(e.id);
    expect(l.length).toBeGreaterThan(100);
    for (const [id, v] of l) { expect(ids, `${id}`).toContain(`${id}`); for (let i = 0; i < v.length; i += 2) expect(esPatio(v[i], v[i + 1]), `${id}`).toBe(true); }
  });
  it('el sombreador lleva las mismas cajas', () => { expect(PATIOS_GLSL).toContain('vec4(-381.5, 950.0, -273.5, 339.5)'); expect(PATIOS_GLSL).not.toMatch(/undefined|NaN/); });
});
