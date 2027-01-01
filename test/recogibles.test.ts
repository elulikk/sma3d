import { expect, it } from 'vitest';
import { conRecogibles } from '../app/editor/historia';
import { CENTRO, Desbloqueos, OBJETOS } from '../app/src/desbloqueos';
import { VACIAS, estaVacia, validar } from '../app/src/ediciones';
import { RECOGIBLES, recogiblesDe } from '../app/src/recogibles';
import { escribir } from '../editor/servidor';
import { resumir } from '../editor/resumir';

const radio = (id: string) => OBJETOS.find((o) => o.id === id)!.radio;

it('los de siempre: uno de cada uno, cerca de donde se aterriza, sin encimarse ni juntarse solos', () => {
  expect(RECOGIBLES.map((r) => r.da).sort()).toEqual(OBJETOS.map((o) => o.id).sort());
  for (const [i, r] of RECOGIBLES.entries()) {
    const d = Math.hypot(r.en[0] - CENTRO.x, r.en[1] + CENTRO.z); expect(d).toBeGreaterThan(radio(r.da) + 3); expect(d).toBeLessThan(20);
    for (const q of RECOGIBLES.slice(i + 1)) expect(Math.hypot(r.en[0] - q.en[0], r.en[1] - q.en[1])).toBeGreaterThan(radio(r.da) + radio(q.da));
  }
});
it('se guardan, se leen y se cuentan al publicar', () => {
  expect(recogiblesDe(VACIAS)).toBe(RECOGIBLES);
  const ed = conRecogibles(VACIAS, [{ id: 'a', en: [10, 20], da: 'auto' }, { id: 'b', en: [11, 20], da: 'auto' }]), t = escribir(ed);
  expect(t).toContain('"formato": 17'); expect(validar(JSON.parse(t)).recogibles).toEqual(ed.recogibles); expect(estaVacia(ed)).toBe(true); expect(resumir(VACIAS, ed)).toHaveLength(1);
  expect(validar(JSON.parse(escribir(conRecogibles(ed, [])))).recogibles).toEqual([]); // borrarlos todos no es volver a los de siempre
  expect(escribir(conRecogibles(ed, null))).toContain('"formato": 1,');
});
it('rechaza lo roto', () => {
  const con = (l: unknown) => () => validar({ ...VACIAS, formato: 17, recogibles: l });
  for (const l of [{}, [{ id: 'a', en: [1], da: 'auto' }], [{ id: 'a', en: [1, 2], da: 'tren' }], [{ id: 'a', en: [1, 2], da: 'auto' }, { id: 'a', en: [3, 4], da: 'bici' }]]) expect(con(l)).toThrow();
});
it('cambiar los pickups no borra lo encontrado', () => {
  const m = new Map([['sma3d.objetos', '["bici","auto"]']]), d = new Desbloqueos({ getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) });
  expect([d.tiene('bici'), d.tiene('auto'), d.cuantos]).toEqual([true, true, 2]);
});
