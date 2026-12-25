import { describe, expect, it } from 'vitest';
import { armarObra } from '../app/src/obra';
import { hojasDeCercos } from '../app/src/maleza';
import { CERCO } from '../app/src/casas-rasgos';

const casa = {
  anillos: [[0, 0, 10, 0, 10, 8, 0, 8]], caras: [1, 1, 1, 1], piso: 100, fondo: 99, pisos: 3, alto: 2.9, color: '#aaaaaa',
  tejado: [0, 0, 109, 10, 0, 109, 10, 8, 109],
};

describe('obra en construcción', () => {
  it('no tiene ventanas y los hierros asoman por arriba', () => {
    const texturas = new Set<string>(); let tope = 0;
    armarObra(casa as never, (t, _c, pts) => { texturas.add(t); for (const p of pts) tope = Math.max(tope, p[2]); });
    expect([...texturas].some((t) => t.endsWith('-ventana'))).toBe(false);
    expect(texturas.has('ladrillo')).toBe(true);
    expect(tope).toBeGreaterThan(100 + 3 * 2.9 + 0.5);
  });
});

describe('hojas sobre los ligustros', () => {
  const suelos = { r: { altura: () => 0 }, escalon: () => 0 } as never;
  const datos = (tipo: number) => ({ origen: [0, 0], edificios: [{ cerco: [tipo, [1, -1, 0, 6, -1, 0]] }] }) as never;
  it('solo se siembran en los cercos de ligustro', () => {
    expect(hojasDeCercos(suelos, 0, 0, datos(CERCO.ligustro)).length).toBeGreaterThan(4);
    expect(hojasDeCercos(suelos, 0, 0, datos(CERCO.bajas))).toHaveLength(0);
  });
});
