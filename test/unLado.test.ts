import { describe, expect, it } from 'vitest';
import { conBorde as conBordeCalle, conAnchos, type Cuadra, type Medida } from '../app/editor/cuadras';
import { conBorde } from '../app/editor/lados';
import { conBordeTramo, conNodos } from '../app/editor/tramos';
import { Correr } from '../app/src/callesCambiadas';
import { campoDe } from '../app/src/campoCauce';
import { curva } from '../app/src/caminoPropio';
import { validar, type Lugar } from '../app/src/ediciones';
import { escribir } from '../editor/servidor';

const camino = { id: 'c1', tipo: 'ripio' as const, ancho: 5, puntos: [[0, 0], [50, 0], [100, 0]] };
const cuadra: Cuadra = { clave: '0_0_100_0', nombre: 'Prueba', puntos: [[0, 0], [100, 0]], bocas: [4, 4], ancho: 8, tierra: false, entre: ['', ''] };
const medida: Medida = { topes: [{ s: 50, tope: 19, roce: Infinity }], era: { ancho: 8, tipo: 'asfalto', cordon: true }, tope: 19, porque: '', puente: false, ruta: false, muro: 10 };

describe('mover un solo lado', () => {
  it('en un camino, el otro borde queda donde estaba', () => {
    const c = conBorde(camino, null, 0, 2, [3, 12]);
    for (const [, y, w] of curva(c)) { expect(y + w / 2).toBeCloseTo(4.5, 5); expect(y - w / 2).toBeCloseTo(-2.5, 5); }
    expect(curva(camino)[3]).toEqual([expect.any(Number), 0, 5]);
  });
  it('en un arroyo del mapa, la otra orilla no se toca', () => {
    const eje = Array.from({ length: 31 }, (_, i): [number, number, number, number] => [i * 2, 2, i * 2, -2]), t = { clave: 'r', nombre: 'A', eje, s: eje.map((_, i) => i * 2), largo: 60 };
    const c = conBordeTramo(conNodos(t), null, 1, 1.5), es = campoDe(c).es;
    es.forEach((q) => expect(q[1]).toBeCloseTo(2, 5)); expect(es[15][3]).toBeLessThan(-3);
  });
  it('en una calle, el cordón del otro lado queda quieto', () => {
    const r = conBordeCalle(medida, [{ s: 0, ancho: 8 }], null, 0, 2);
    expect(r.nodos[0]).toEqual({ s: 0, ancho: 10, corre: 1 });
    const ed = conAnchos({ formato: 1, edificios: {}, cosas: [] }, { c: cuadra, m: medida }, r.nodos), k = new Correr(ed.calles);
    const va = (y: number) => k.ir([50, y] as Lugar)[1];
    expect(va(4)).toBeCloseTo(6, 5); expect(va(-4)).toBeCloseTo(-4, 5); expect(va(0)).toBeCloseTo(1, 5); expect(va(-7)).toBeCloseTo(-7, 5);
    const guardado = JSON.parse(escribir(ed)); expect(guardado.formato).toBe(16); expect(() => validar(guardado)).not.toThrow();
  });
});
