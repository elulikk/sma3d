import { describe, expect, it } from 'vitest';
import { validar } from '../app/src/ediciones';
import { COSAS_PLAZA, FUERA_PLAZA, enFrenteDeLaPlaza } from '../app/src/plazaSanMartin';
import { MUEBLES } from '../app/src/muebles';

describe('plaza San Martín', () => {
  it('lo que suma es válido y cada objeto tiene modelo', () => {
    expect(() => validar({ formato: 13, edificios: FUERA_PLAZA, cosas: COSAS_PLAZA })).not.toThrow();
    for (const c of COSAS_PLAZA) if (c.clase === 'objeto') expect(MUEBLES[c.tipo], c.tipo).toBeTruthy();
  });
  it('tiene la parada y el bus, y los arces van donde se sacaron los árboles del mapa', () => {
    expect(COSAS_PLAZA.map((c) => c.tipo)).toEqual(expect.arrayContaining(['parada-taxi', 'bus-turistico']));
    for (const c of COSAS_PLAZA) if (c.clase === 'arbol') expect(enFrenteDeLaPlaza(...c.a!.en), c.id).toBe(true);
  });
});
