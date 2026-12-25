import { describe, expect, it } from 'vitest';
import { CLASES, Cercos, armar, lado, tramos, vano, type TipoCerco } from '../app/src/cercos';
import { VACIAS, estaVacia, validar, type Cerco } from '../app/src/ediciones';
import { cercar, conHuecos, correrLado, lotear, variar, type Pisa } from '../app/editor/lote';
import { Historia, conCercos, conCosa, sinCerco } from '../app/editor/historia';

const cuadrado: Cerco = { id: 'c1', cerrado: true, puntos: [[0, 0], [10, 0], [10, 8], [0, 8]], tipo: 'tablas', alto: 1.8, color: '#8a6a4a' };
const casa = [4, 6, 12, 6, 12, 14, 4, 14]; // 8 x 8; la vereda llega hasta y = 2 y tiene una pendiente
const pisa: Pisa = (x, y) => (y < 2 + x * 0.05 ? 'vereda' : x > 4 && x < 12 && y > 6 && y < 14 ? 'casa' : x > 15 && x < 25 && y > 5 && y < 15 ? 'vecino' : '');

describe('cercos', () => {
  it('saca los lados apagados, los huecos y el portón', () => {
    const c = { ...cuadrado, sin: [2], huecos: [[1, 2, 3]] as [number, number, number][], porton: { lado: 0, en: 5, ancho: 3 } };
    expect(vano(c)).toEqual([3.5, 6.5]); expect(tramos(c).map((t) => [t.lado, t.desde, t.hasta])).toEqual([[0, 0, 3.5], [0, 6.5, 10], [1, 0, 2], [1, 3, 8], [3, 0, 8]]);
    expect(tramos({ ...c, porton: { ...c.porton, hoja: true } }).filter((t) => t.hoja).length).toBe(1);
    expect(tramos({ ...cuadrado, cerrado: false }).length).toBe(3); expect(tramos({ ...cuadrado, puntos: [] })).toEqual([]);
  });
  it('cada tipo se arma sobre el terreno, con el alto pedido, y de lejos con muchos menos triángulos', () => {
    for (const tipo of Object.keys(CLASES) as TipoCerco[]) {
      const cuenta = (simple: boolean) => { let n = 0, arriba = -Infinity; armar({ ...cuadrado, tipo, alto: 1.5, porton: { lado: 0, en: 5, ancho: 3, hoja: true } }, (e) => 100 + e * 0.1, (_, color, p) => { expect(color).toMatch(/^#[0-9a-f]{6}$/); n += p.length / 3; for (const [e, , z] of p) { expect(Number.isFinite(z)).toBe(true); arriba = Math.max(arriba, z - 100 - e * 0.1); } }, simple); return { n, arriba }; };
      const fino = cuenta(false), simple = cuenta(true); expect(fino.arriba).toBeGreaterThan(1.3); expect(fino.arriba).toBeLessThan(2.1); expect(simple.n).toBeLessThan(fino.n + 1); expect(simple.n).toBeLessThan(420); expect(fino.n).toBeLessThan(2500);
    }
  });
  it('el lote sigue la vereda, no pisa al vecino y no se mete en la casa', () => {
    const l = lotear(casa, pisa); expect(l.sin).toEqual([]); expect(l.frente).not.toBeNull();
    const f = lado(l, l.frente!); expect(Math.min(f.a[1], f.b[1])).toBeLessThan(3.1); for (const p of [f.a, f.b]) expect(p[1] - 2 - p[0] * 0.05).toBeGreaterThanOrEqual(0);
    expect(Math.max(...l.puntos.map((p) => p[0]))).toBeLessThanOrEqual(13.6); expect(Math.max(...l.puntos.map((p) => p[0]))).toBeGreaterThan(12.9);
    const c = cercar('x', { id: '1', en: [8, 10], anillo: casa }, { tipo: 'tablas', alto: 1.8, color: '#8a6a4a' }, pisa, [], true)!;
    expect(c.porton?.lado).toBe(l.frente); expect(c.huecos).toBeUndefined(); validar({ ...VACIAS, cercos: [c] });
    for (const t of tramos(c)) for (let i = 0; i <= 20; i++) expect(pisa(t.a[0] + (t.b[0] - t.a[0]) * i / 20, t.a[1] + (t.b[1] - t.a[1]) * i / 20)).toBe('');
  });
  it('pegado a la vereda y a los vecinos no hay dónde ponerlo', () => { expect(cercar('x', { id: '1', en: [0, 0], anillo: casa }, { tipo: 'tablas', alto: 1.8, color: '#8a6a4a' }, (x, y) => (x > 4 && x < 12 && y > 6 && y < 14 ? 'casa' : 'vereda'), [], true)).toBeNull(); });
  it('deja lugar a los troncos y a lo que se le cruza', () => {
    const c = conHuecos(cuadrado, (x, y) => (x > 4 && x < 6 && y < 1 ? 'calle' : ''), [[10, 4, 0.3]]); expect(c.huecos!.length).toBe(2); const [a, b] = c.huecos!; expect(a[0]).toBe(0); expect(a[1]).toBeCloseTo(4, 0); expect(a[2]).toBeCloseTo(6, 0); expect(b).toEqual([1, 3.62, 4.38]);
    expect(conHuecos(c, () => '', []).huecos).toBeUndefined(); expect(conHuecos(cuadrado, (x) => (Math.abs(x - 5) < 0.3 ? 'cerco' : ''), []).huecos).toBeUndefined();
  });
  it('corre un lado y estira los de al lado', () => { expect(correrLado(cuadrado, 0, 2).puntos).toEqual([[0, -2], [10, -2], [10, 8], [0, 8]]); expect(correrLado({ ...cuadrado, cerrado: false }, 0, 1).puntos[0]).toEqual([0, -1]); });
  it('varía sin salirse de lo que admite cada tipo, y siempre igual para el mismo edificio', () => {
    const e = { tipo: 'tablas' as const, alto: 1.8, color: '#8a6a4a' }, l = Array.from({ length: 60 }, (_, i) => variar(e, `${9e8 + i * 7}`)); expect(new Set(l.map((q) => q.tipo)).size).toBeGreaterThan(2); expect(new Set(l.map((q) => q.color)).size).toBeGreaterThan(3);
    for (const q of l) { expect(q.alto).toBeGreaterThanOrEqual(CLASES[q.tipo].min); expect(q.alto).toBeLessThanOrEqual(CLASES[q.tipo].max); } expect(variar(e, '123')).toEqual(variar(e, '123'));
  });
  it('se guarda en la capa, reemplaza al del mismo edificio y se deshace', () => {
    const h = new Historia(VACIAS), uno = { ...cuadrado, casa: '9', en: [5, 5] as [number, number] }; h.hacer(conCercos(h.actual, [uno])); h.hacer(conCercos(h.actual, [{ ...uno, id: 'c2', tipo: 'chapa' }]));
    expect(h.actual.cercos!.map((c) => c.id)).toEqual(['c2']); expect(estaVacia(h.actual)).toBe(false); validar(JSON.parse(JSON.stringify(h.actual)));
    expect(conCosa(h.actual, { id: 'z', clase: 'objeto', tipo: 'banco', capa: 'puestos' }, { en: [0, 0], giro: 0, escala: 1 }).cercos).toBe(h.actual.cercos); h.deshacer(); expect(h.actual.cercos![0].id).toBe('c1');
    expect(sinCerco(h.actual, 'c1')).toEqual(VACIAS); validar({ ...VACIAS, cercos: [{ ...uno, puntos: [] }] });
    for (const mal of [{ tipo: 'oro' }, { alto: 9 }, { color: 'rojo' }, { puntos: [[0, 0]] }, { casa: undefined, puntos: [] }, { porton: { lado: 0, en: 1, ancho: 99 } }]) expect(() => validar({ ...VACIAS, cercos: [{ ...uno, ...mal }] })).toThrow(/cerco/);
  });
  it('los altos frenan al acercarse y dejan salir; los bajos y el portón abierto dejan pasar', () => {
    const c = (q: Partial<Cerco>) => new Cercos([{ ...cuadrado, ...q }], null as never, () => 0);
    expect(c({}).choca(5, -0.2, 5, 1)).toBe(true); expect(c({}).choca(5, 0.3, 5, 0.1)).toBe(false); expect(c({ alto: 0.9 }).choca(5, -0.2, 5, 1)).toBe(false);
    const p = { lado: 0, en: 5, ancho: 3 }; expect(c({ porton: p }).choca(5, -0.2, 5, 1)).toBe(false); expect(c({ porton: { ...p, hoja: true } }).choca(5, -0.2, 5, 1)).toBe(true);
  });
});
