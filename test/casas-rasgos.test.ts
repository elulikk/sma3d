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

it('la leñera cae entre dos ventanas, y en una pared corta no va', () => {
  const lena = (kl: number) => {
    const puntos: number[] = [];
    for (const l of armarCaras({ origen: [0, 0], edificios: [casa([2, 3, RASGO.lenera, kl])] }).values()) for (let i = l.basico! * 3; i < l.pos.length; i += 3) if (-l.pos[i + 2] < -0.01) puntos.push(l.pos[i]);
    return puntos;
  };
  // la pared 0 mide 9 m: tres módulos de 3, con ventanas de 0,72 a 2,28 de cada uno
  const x = lena(0);
  expect(x.length).toBeGreaterThan(0);
  expect(Math.min(...x)).toBeGreaterThan(2.28);
  expect(Math.max(...x)).toBeLessThan(3.72);
  const todos = [...armarCaras({ origen: [0, 0], edificios: [casa([2, 3, RASGO.lenera, 1])] }).values()].flatMap((l) => l.pos.filter((v, i) => i % 3 === 0 && v > 9.01));
  expect(todos.length).toBeGreaterThan(0); // la pared 1, de 7 m: dos módulos
});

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

it('el cerco y el testero van con los agregados: con la calidad baja no se dibujan', () => {
  const cerrada = { ...casa(), cierre: [9, 0, 0, 9, 7, 0, 9, 3.5, 2.5] };
  const [sola] = vertices(cerrada);
  for (const tipo of [1, 2, 3, 4]) {
    const [todo, basico] = vertices({ ...cerrada, cerco: [tipo, [0, -3, 0, 3, -3, 0, 6, -3, 0]] });
    expect(basico).toBe(sola);
    expect(todo).toBeGreaterThan(sola + 10);
  }
  const [con, basico] = vertices({ ...cerrada, casa: [0, 3, RASGO.testero, -1] });
  expect(basico).toBe(sola);
  expect(con).toBeGreaterThan(sola);
});
