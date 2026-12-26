import { describe, expect, it } from 'vitest';
import { alternar, borrarVarios, cajaDe, correrVarios, vive, type Con, type Miembro } from '../app/editor/juntos';
import { VACIAS, validar, type Cerco, type Ediciones } from '../app/src/ediciones';
import { contornoMudado } from '../app/src/mudanza';
import { escribir } from '../editor/servidor';

let n = 0; const con: Con = { terreno: { natural: () => 100, escalon: () => 0 }, pisa: () => '', pie: () => null, vereda: () => null, repasa: (c) => c, traia: () => false, nuevoId: () => `n${n++}` };
const banco: Miembro = { que: 'cosa', base: { id: 'b', clase: 'objeto', tipo: 'banco', capa: 'calle', de: [0, 0] }, vino: { en: [0, 0], giro: 0, escala: 1 } }, arbol: Miembro = { que: 'cosa', base: { id: 'a', clase: 'arbol', tipo: 'coihue', de: [5, 0] }, vino: { en: [5, 0], giro: 0, alto: 8, copa: 2, azar: 0.5 } };
const esquina: Miembro = { que: 'esquina', id: 'e', vino: { id: 'e', de: [10, 0], a: { en: [10, 0], tablas: [{ nombre: 'Roca', giro: 0, sentido: 0, altura: 700 }, { nombre: '', giro: 1, sentido: 0, altura: -1 }] } } };
const edificio = (id: string, x: number): Miembro => ({ que: 'edificio', id, en: [x + 5, 24], trae: { nombre: '', era: [x, 20, x + 10, 20, x + 10, 28, x, 28], piso: 100.2, fondo: 99 } }), uno = edificio('7', 0), dos = edificio('8', 12);
const cerco = { id: 'c', casa: '7', en: [5, 24], cerrado: true, puntos: [[-2, 18], [12, 18], [12, 30], [-2, 30]], tipo: 'tablas', alto: 1, color: '#ffffff' } as unknown as Cerco, base: Ediciones = { ...VACIAS, formato: 2, cercos: [cerco] };

describe('varias cosas elegidas a la vez', () => {
  it('sumar uno que ya está lo saca, aunque estrene id', () => {
    const l = alternar([banco], arbol); expect(l).toHaveLength(2); const otro = { ...banco, base: { ...banco.base, id: 'zz' } } as Miembro; expect(alternar(l, otro)).toEqual([arbol]);
  });
  it('se corren todos por igual, el cerco una sola vez, y se puede guardar', () => {
    const l: Miembro[] = [banco, arbol, esquina, uno, { que: 'cerco', id: 'c' }], r = correrVarios(base, l, [30, 4], con); expect(r.mal).toBe(''); expect(r.l).toHaveLength(5);
    expect(r.ed.cosas.find((c) => c.id === 'b')!.a!.en).toEqual([30, 4]); expect(r.ed.cosas.find((c) => c.id === 'a')!.a!.en).toEqual([35, 4]); expect(r.ed.carteles![0].a!.en).toEqual([40, 4]); expect(contornoMudado(r.ed.edificios['7'].cambios.lugar!).slice(0, 2)).toEqual([30, 24]);
    r.ed.cercos![0].puntos[0].forEach((v, i) => expect(v).toBeCloseTo([28, 22][i], 1)); validar(JSON.parse(escribir(r.ed))); expect(cajaDe(r.ed, r.l)!.medio[0]).toBeCloseTo(cajaDe(base, l)!.medio[0] + 30, 1);
  });
  it('entre ellos no se estorban, pero contra otro edificio avisa', () => {
    const vecinos = (x: number, y: number) => (y > 20 && y < 28 && ((x > 0 && x < 10) || (x > 12 && x < 22) || (x > 40 && x < 50)) ? 'vecino' as const : '' as const), c = { ...con, pisa: vecinos };
    expect(correrVarios(VACIAS, [uno, dos], [12, 0], c).mal).toBe(''); expect(correrVarios(VACIAS, [uno], [12, 0], c).mal).toContain('otro edificio'); expect(correrVarios(VACIAS, [uno, dos], [30, 0], c).mal).toContain('otro edificio'); expect(correrVarios(VACIAS, [uno, dos], [12, 0], c, true).mal).toContain('otro edificio');
  });
  it('duplicar deja los originales y elige los nuevos, con su cerco', () => {
    const l: Miembro[] = [banco, uno, { que: 'cerco', id: 'c' }], r = correrVarios(base, l, [0, 50], con, true), nuevo = r.l.find((m) => m.que === 'edificio')!; expect(r.l).toHaveLength(3); expect(r.ed.edificios['7']).toBeUndefined(); expect(r.ed.edificios[(nuevo as { id: string }).id].copia).toBe('7');
    expect(r.ed.cercos).toHaveLength(2); expect(r.ed.cercos![1].casa).toBe((nuevo as { id: string }).id); validar(JSON.parse(escribir(r.ed))); expect(vive(base, nuevo)).toBe(false); expect(vive(r.ed, nuevo)).toBe(true);
  });
  it('se borran todos juntos, y lo que vino del mapa queda anotado', () => {
    const l: Miembro[] = [banco, arbol, esquina, uno, { que: 'cerco', id: 'c' }], q = borrarVarios(base, l, con); expect(q.cosas.map((c) => c.a)).toEqual([null, null]); expect(q.carteles![0].a).toBeNull(); expect(q.edificios['7'].cambios.fuera).toBe(true); expect(q.cercos ?? []).toHaveLength(0); expect(l.some((m) => vive(q, m))).toBe(false); validar(JSON.parse(escribir(q)));
  });
});
