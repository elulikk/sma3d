import { expect, it } from 'vitest';
import { armarCaras, type Edificio } from '../app/src/edificios';
import { RASGO } from '../app/src/casas-rasgos';

const casa = (rasgos?: number[]): Edificio => ({
  id: '1', nombre: '', piso: 1, fondo: 0, pisos: 1, alto: 2.9, muro: 'madera', bajo: 'madera', color: '#ffd6a6', techo: 'chapa', tinte: '#484e56',
  anillos: [[0, 0, 9, 0, 9, 7, 0, 7]], caras: [1, 1, 1, 1], cierre: [], filo: [],
  tejado: [0, 0, 0, 9, 0, 0, 9, 3.5, 2.5, 0, 0, 0, 9, 3.5, 2.5, 0, 3.5, 2.5, 9, 7, 0, 0, 7, 0, 0, 3.5, 2.5, 9, 7, 0, 0, 3.5, 2.5, 9, 3.5, 2.5],
  ...(rasgos ? { casa: rasgos } : {}),
});
const vertices = (e: Edificio) => [...armarCaras({ origen: [0, 0], edificios: [e] }).values()].reduce((a, l) => [a[0] + l.pos.length / 3, a[1] + l.basico!], [0, 0]);

it('los rasgos van al final de cada malla y sin ellos queda la casa de siempre', () => {
  const [sola, basicoSola] = vertices(casa());
  const todo = casa([0, 3, Object.values(RASGO).reduce((a, b) => a | b, 0), 2]);
  const [conRasgos, basico] = vertices(todo);
  expect(basicoSola).toBe(sola);
  expect(basico).toBe(sola);
  expect(conRasgos).toBeGreaterThan(sola + 100);
  expect(vertices(todo)).toEqual([conRasgos, basico]); // siempre igual para la misma casa
  for (const l of armarCaras({ origen: [0, 0], edificios: [todo] }).values()) expect(l.pos.every(Number.isFinite)).toBe(true);
});
