import { describe, expect, it } from 'vitest';
import { Calles, buscar, llano, type Sitio } from '../app/editor/buscar';

const sitio = (titulo: string, clave: string, en: [number, number], peso = 0): Sitio => ({ grupo: '', titulo, detalle: '', clave: llano(clave), en, alto: 1, lejos: 1, peso });
describe('buscador', () => {
  const l = [sitio('Banco', 'Banco Avenida San Martín', [0, 0], 1), sitio('Banco Patagonia', 'Banco Patagonia Pérez edificio', [90, 0]), sitio('Farol', 'Farol farol General Villegas', [5, 0], 1), sitio('Avenida San Martín', 'Avenida San Martín calle', [50, 0]), sitio('Farol', 'Farol farol General Villegas', [1, 0], 1)];
  it('ignora tildes, plurales y palabras de relleno', () => {
    expect(buscar(l, 'BANCOS de la av. San Martin', [0, 0]).map((s) => s.titulo)).toEqual(['Banco']);
    expect(buscar(l, 'faroles villegas', [0, 0]).map((s) => s.en[0])).toEqual([1, 5]); expect(buscar(l, 'patagónia', [0, 0])).toHaveLength(1);
    expect(buscar(l, '  ', [0, 0])).toEqual([]); expect(buscar(l, 'xyz', [0, 0])).toEqual([]);
  });
  it('pone primero lo que se llama así', () => { expect(buscar(l, 'san martín', [0, 0])[0].titulo).toBe('Avenida San Martín'); });
});
it('dice la calle más cercana', () => {
  const c = new Calles([[0, 8, 'Roca', [0, 0, 300, 0], 'residential', false], [0, 8, 'Belgrano', [0, 100, 300, 100], 'residential', false], [0, 8, 'Pocahullo', [0, 20, 300, 20], 'river', false]]);
  expect(c.de([150, 18])).toBe('Roca'); expect(c.de([150, 80])).toBe('Belgrano'); expect(c.de([150, 400])).toBe(''); expect(c.punto('Roca', [-40, 30])).toEqual([0, 0]);
});
