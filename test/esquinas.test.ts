import { Ray, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { tocaEsquina } from '../app/editor/elegir';
import { conCartel, sinCartel } from '../app/editor/historia';
import { VACIAS, estaVacia, validar } from '../app/src/ediciones';
import { conCarteles, girada, originales, postesDe, type CartelEsquina } from '../app/src/esquinas';
import { resumir } from '../editor/resumir';
import { escribir } from '../editor/servidor';
import { json } from './suelo';

const vienen = postesDe(json('carteles.json')), e = vienen.find((q) => q.tablas.some((t) => t.nombre === 'Teniente General Roca') && q.tablas.some((t) => t.nombre === 'Mariano Moreno'))!;
const c: CartelEsquina = { id: 'k1', de: e.en, a: { ...e, en: [e.en[0] + 5, e.en[1]], tablas: [{ ...e.tablas[0], nombre: 'Calle Nueva', altura: 300 }, e.tablas[1]] } }, ed = conCartel(VACIAS, c);

describe('carteles de esquina', () => {
  it('sin cambios quedan todos; se mueven, se borran y se agregan', () => {
    expect(vienen.length).toBeGreaterThan(100); expect(conCarteles(vienen).map((q) => q.e)).toEqual(vienen);
    const movido = conCarteles(vienen, [c]); expect(movido).toHaveLength(vienen.length); expect(movido.some((q) => q.e === e)).toBe(false); expect(movido.at(-1)).toEqual({ e: c.a, cambio: c });
    expect(conCarteles(vienen, [{ ...c, a: null }])).toHaveLength(vienen.length - 1); expect(conCarteles(vienen, [{ id: 'n', a: c.a }])).toHaveLength(vienen.length + 1);
    expect(originales(vienen, [{ ...c, de: [9999, 9999] }]).size).toBe(0);
  });
  it('se guarda con formato 14, se lee, se resume y vuelve', () => {
    const t = escribir(ed); expect(t).toContain('"formato": 14'); expect(validar(JSON.parse(t)).carteles).toEqual([c]); expect(estaVacia(ed)).toBe(false); expect(sinCartel(ed, 'k1')).toEqual(VACIAS); expect(resumir(VACIAS, ed)).toEqual(['1 cartel de esquina nuevo, cambiado o borrado']);
    for (const malo of [{ a: undefined }, { de: undefined, a: null }, { a: { ...c.a, tablas: [e.tablas[0]] } }, { a: { ...c.a, tablas: [{ ...e.tablas[0], sentido: 2 }, e.tablas[1]] } }, { a: { ...c.a, en: ['x', 0] } }]) expect(() => validar({ ...ed, carteles: [{ ...c, ...malo }] })).toThrow(/cartel k1/);
  });
  it('gira entero, sin cambiar el ángulo entre las calles', () => {
    const g = girada(e, e.tablas[0].giro + 1), entre = (q: typeof e) => Math.cos(q.tablas[1].giro - q.tablas[0].giro); expect(entre(g)).toBeCloseTo(entre(e), 2); expect(Math.cos(g.tablas[0].giro - e.tablas[0].giro)).toBeCloseTo(Math.cos(1), 2);
  });
  it('se elige por el poste y por la tabla, y no por una calle que se sacó', () => {
    const giro = e.tablas[0].giro, x = e.en[0] + Math.cos(giro) * 0.7, z = -e.en[1] - Math.sin(giro) * 0.7, arriba = (px: number, pz: number) => new Ray(new Vector3(px, 10, pz), new Vector3(0, -1, 0));
    expect(tocaEsquina(arriba(e.en[0], -e.en[1]), e, 0, 0)).toBeCloseTo(6.9, 1); expect(tocaEsquina(arriba(x, z), e, 0, 0)).toBeCloseTo(7.27, 1);
    expect(tocaEsquina(arriba(x, z), { ...e, tablas: [{ ...e.tablas[0], nombre: '' }, e.tablas[1]] }, 0, 0)).toBeNull();
  });
});
