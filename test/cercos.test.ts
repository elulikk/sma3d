import { describe, expect, it } from 'vitest';
import { CLASES, Cercos, armar, lado, tramos, vano, type TipoCerco } from '../app/src/cercos';
import { VACIAS, estaVacia, validar, type Cerco } from '../app/src/ediciones';
import { cercar, conHuecos, correrLado, correrPunto, correrTodo, imantar, lotear, repasar, repasarVecinos, variar, type Pisa } from '../app/editor/lote';
import { Suelos } from '../app/editor/pisar';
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

describe('poner cercos parejos', () => {
  const nada: Pisa = () => '', e = { tipo: 'tablas' as const, alto: 1.8, color: '#8a6a4a' }, giro = (a: number[], g: number) => a.flatMap((_, i) => (i % 2 ? [] : [a[i] * Math.cos(g) - a[i + 1] * Math.sin(g), a[i] * Math.sin(g) + a[i + 1] * Math.cos(g)]));
  const angulo = (c: Pick<Cerco, 'puntos'>, k: number) => Math.atan2(lado(c, k).u[1], lado(c, k).u[0]), tuerce = (a: number, b: number) => Math.abs(Math.sin(2 * (a - b)));
  it('una casa apenas torcida se cerca derecho con la calle; una muy girada, con su propio rumbo', () => {
    const l = lotear(giro(casa, 0.1), nada, 0); for (const k of [0, 1, 2, 3]) expect(tuerce(angulo(l, k), 0)).toBeLessThan(0.01); expect(tuerce(angulo(lotear(giro(casa, 0.1), nada), 0), 0.1)).toBeLessThan(0.01); expect(tuerce(angulo(lotear(giro(casa, 0.6), nada, 0), 0), 0.6)).toBeLessThan(0.01);
  });
  it('siempre queda una entrada', () => { expect(cercar('x', { id: '1', en: [8, 10], anillo: casa }, e, nada, [], false)!.porton).toBeDefined(); });
  it('entre dos huecos no quedan retazos', () => { expect(tramos({ ...cuadrado, huecos: [[0, 2, 4], [0, 4.4, 6]] }).filter((t) => t.lado === 0).map((t) => [t.desde, t.hasta])).toEqual([[0, 2], [6, 10]]); });
  it('a mano se acomoda a escuadra, a otro cerco y al borde de la vereda', () => {
    expect(imantar([10, 0.6], [[0, 0]], [], nada, 0)).toEqual([10, 0]); expect(imantar([10, 5], [[0, 0]], [], nada, 0)).toEqual([10, 5]); const [x, y] = imantar([4.8, 9.8], [[0, 0], [8, 6]], [], nada, null); expect((x - 8) * 8 + (y - 6) * 6).toBeCloseTo(0, 0);
    expect(imantar([10.4, 0.5], [], [cuadrado], nada, 0)).toEqual([10, 0]); expect(imantar([10.3, 4], [[20, 4.2]], [cuadrado], nada, 0)).toEqual([10, 4.2]); expect(imantar([5, 1.5], [], [], (_x, b) => (b < 2 ? 'vereda' : ''), 0)[1]).toBeGreaterThanOrEqual(2);
  });
  it('las esquinas de un muro cierran: ninguna cara termina suelta', () => {
    const v: string[] = []; armar({ ...cuadrado, tipo: 'revoque', color: '#e6ddcc' }, () => 0, (_, __, p) => { for (const [a, b] of p) v.push(`${a.toFixed(2)},${b.toFixed(2)}`); }); for (const q of ['10.09,-0.09', '9.91,0.09', '-0.09,-0.09', '10.09,8.09']) expect(v).toContain(q);
  });
});
it('un sendero sin dibujar adentro de una manzana no corta el cerco; afuera, sí', () => {
  const mundo = { vias: [[0, 1.8, '', [0, 5, 20, 5], 'footway'], [0, 3, '', [0, 9, 20, 9], 'stream']], lagos: [] } as never, para = (manzana: boolean) => new Suelos(mundo, () => manzana, () => false, () => null).para(undefined, []);
  expect(para(true)(10, 5)).toBe(''); expect(para(false)(10, 5)).toBe('calle'); expect(para(true)(10, 9)).toBe('agua');
});

describe('cercos que no se rompen al editarlos', () => {
  const nada: Pisa = () => '', suelos = new Suelos({ vias: [], lagos: [] } as never, () => true, () => false, () => null), revisa = (c: Cerco, otros: readonly Cerco[]) => repasar(c, suelos.para(c.casa, otros), []);
  const deLado = (k: number, c: Cerco) => tramos(c).filter((t) => t.lado === k && !t.hoja).map((t) => [t.desde, t.hasta]);
  it('sin frente a la calle, la entrada es a pie: el portón de auto daba al vecino', () => {
    const e = { tipo: 'tablas' as const, alto: 1.8, color: '#8a6a4a' }, grande = [0, 0, 14, 0, 14, 12, 0, 12]; expect(cercar('x', { id: '1', en: [7, 6], anillo: grande }, e, nada, [], true)!.porton!.ancho).toBe(1.1);
    expect(cercar('x', { id: '1', en: [7, 6], anillo: grande }, e, (_x, y) => (y < -4 ? 'vereda' : ''), [], true)!.porton).toMatchObject({ lado: 0, ancho: 3 });
  });
  it('al correr un lado o un punto, el portón del lado vecino no se mueve de lugar', () => {
    const c: Cerco = { ...cuadrado, porton: { lado: 1, en: 4, ancho: 1.1 } }, donde = (q: Cerco) => lado(q, q.porton!.lado).en(q.porton!.en); expect(donde(correrLado(c, 0, 3))).toEqual([10, 4]); expect(donde(correrPunto(c, 1, [10, -2]))).toEqual([10, 4]);
  });
  it('correr un lado de más frena antes de dar vuelta el cerco', () => {
    const n = correrLado(cuadrado, 0, -20); expect(n.puntos[0][1]).toBeGreaterThan(7); expect(n.puntos[0][1]).toBeLessThanOrEqual(7.5); expect(lado(n, 1).u[1]).toBeGreaterThan(0.99); expect(correrLado(cuadrado, 0, 20).puntos[0]).toEqual([0, -20]);
  });
  it('se mueve un punto o el cerco entero; un punto encima de otro, no', () => {
    const abierto: Cerco = { ...cuadrado, cerrado: undefined }; expect(correrPunto(abierto, 3, [-5, 8]).puntos[3]).toEqual([-5, 8]); expect(correrPunto(abierto, 1, [0.1, 0])).toBe(abierto); expect(correrTodo(cuadrado, 5, -1).puntos).toEqual([[5, -1], [15, -1], [15, 7], [5, 7]]);
  });
  it('al sacar o correr un cerco, el del vecino completa la medianera; al apagarle un lado, no', () => {
    const b: Cerco = revisa({ ...cuadrado, id: 'c2', puntos: [[10, 0], [20, 0], [20, 8], [10, 8]] }, [cuadrado]); expect(deLado(3, b)).toEqual([]);
    const [solo] = repasarVecinos([cuadrado, b], [b], revisa); expect(deLado(3, solo)).toEqual([[0, 8]]); const [, corrido] = repasarVecinos([cuadrado, b], [correrTodo(cuadrado, -3, 0), b], revisa); expect(deLado(3, corrido)).toEqual([[0, 8]]);
    const l = [{ ...cuadrado, sin: [1] }, b]; expect(repasarVecinos([cuadrado, b], l, revisa)).toBe(l);
  });
  it('el vecino no tapa la entrada de la medianera, y la entrada no queda en un hueco', () => {
    const a: Cerco = { ...cuadrado, porton: { lado: 1, en: 4, ancho: 3 } }; expect(deLado(3, revisa({ ...cuadrado, id: 'c2', puntos: [[10, 0], [20, 0], [20, 8], [10, 8]] }, [a]))).toEqual([]);
    const n = repasar(a, (x) => (x > 9.5 ? 'vereda' : ''), []); expect(vano(n)).not.toBeNull(); expect(n.porton!.lado).not.toBe(1); expect(vano({ ...a, huecos: [[1, 3, 5]] })).toBeNull();
  });
  it('un edificio mudado no agujerea su cerco con el lugar donde estaba', () => {
    const p: Pisa = (x, y) => (x > -4 && x < 4 && y > 2 && y < 6 ? 'casa' : ''); expect(repasar(cuadrado, p, []).huecos).toBeDefined(); expect(repasar(cuadrado, p, [], [6, 2, 9, 2, 9, 6, 6, 6]).huecos).toBeUndefined();
  });
  it('a mano, la vuelta cierra a escuadra y en el primer punto', () => {
    expect(imantar([0.4, 8.1], [[0, 0], [10, 0], [10, 8]], [], nada, 0)).toEqual([0, 8]); expect(imantar([0.5, 0.6], [[0, 0], [10, 0], [10, 8], [0, 8]], [], nada, 0)).toEqual([0, 0]);
  });
  it('el lote no corta en cruz un cerco ajeno', () => {
    const otro: Cerco = { ...cuadrado, id: 'c2', cerrado: undefined, puntos: [[8, -3], [8, 3]] }, l = lotear([4, 6, 12, 6, 12, 14, 4, 14], suelos.para('1', [otro])); expect(lado(l, 0).a[1]).toBeGreaterThan(2.5);
  });
});
