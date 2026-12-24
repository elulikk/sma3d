import { describe, expect, it } from 'vitest';
import { variante } from '../app/src/variantes';
import { estiloCartel } from '../app/src/edificios';

describe('variantes del pueblo', () => {
  it('los armados a mano quedan como están y el resto se reparte, siempre igual para el mismo edificio', () => {
    expect(variante('w123', true)).toEqual({ marco: 0, pilar: 0 });
    const v = Array.from({ length: 200 }, (_, i) => variante(`w${i}`, false));
    for (const k of ['marco', 'pilar'] as const) expect(new Set(v.map((x) => x[k])).size).toBe(3);
    expect(variante('w7', false)).toEqual(v[7]);
  });
  it('cada comercio tiene su cartel, con varios estilos entre nombres distintos', () => {
    expect(estiloCartel('La Plaza')).toBe(estiloCartel('La Plaza'));
    expect(new Set(Array.from({ length: 60 }, (_, i) => estiloCartel(`Comercio ${i}`))).size).toBeGreaterThan(4);
  });
});
