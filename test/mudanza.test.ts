import { describe, expect, it } from 'vitest';
import { limitar, llevar, marco, mudar, type Mudanza } from '../app/src/mudanza';
import { armarTecho } from '../app/src/techos';
import type { Edificio } from '../app/src/edificios';

const giro = 0.4, g = (x: number, y: number): [number, number] => [50 + x * Math.cos(giro) - y * Math.sin(giro), 30 + x * Math.sin(giro) + y * Math.cos(giro)];
/** Con una esquina cortada, como tantos del centro. */
const planta = [[-10, -5], [8, -5], [10, -3], [10, 5], [-10, 5]].flatMap(([x, y]) => g(x, y));
const e = { id: '1', nombre: 'x', piso: 640, fondo: 639, pisos: 2, alto: 2.9, muro: 'madera', bajo: 'madera', color: '#ffffff', techo: 'chapa', tinte: '#ffffff', anillos: [planta], caras: [1, 1, 1, 1, 1], forma: 'dos-aguas', ...armarTecho([planta], 'dos-aguas', false),
  casa: [0, 2, 1, 0], detalle: { carteles: [[0, 17, 'Fin', ''], [0, 9, 'Medio', '']], base: [[2, 641]], chimeneas: [[...g(0, 0), 2]], senda: [[1, 2, 3]], mastil: [[...g(-12, 0), 640]] } } as unknown as Edificio;
const lados = (q: Edificio) => { const a = q.anillos[0]; return Array.from({ length: a.length / 2 }, (_, i) => { const j = (i + 1) % (a.length / 2); return Math.hypot(a[j * 2] - a[i * 2], a[j * 2 + 1] - a[i * 2 + 1]); }); };

describe('mudar edificios', () => {
  it('moverlo y girarlo no le cambia las medidas ni el techo', () => {
    const q = mudar(e, { corre: [30, -8], giro: 1.1, piso: 644 }); lados(q).forEach((l, i) => expect(l).toBeCloseTo(lados(e)[i], 2)); expect(q.piso).toBe(644); expect(q.fondo).toBe(643); expect(q.detalle!.base).toEqual([[2, 645]]); expect(q.detalle!.carteles).toEqual(e.detalle!.carteles);
    const a = marco(e.anillos[0]).centro, b = marco(q.anillos[0]).centro; expect(b[0] - a[0]).toBeCloseTo(30, 1); expect(b[1] - a[1]).toBeCloseTo(-8, 1); expect(q.tejado.filter((_, i) => i % 3 === 2)).toEqual(e.tejado.filter((_, i) => i % 3 === 2).map((v) => Math.round(v * 1000) / 1000));
    expect(q.detalle!.senda).toBe(e.detalle!.senda); expect(q.detalle!.mastil![0][2]).toBe(644); expect(mudar(e, {}, () => 700).detalle!.mastil![0][2]).toBe(700); expect(e.piso).toBe(640);
  });
  it.each([0, 1, 2, 3])('agrandar el lado %i mueve esa pared, y las otras y la ochava quedan como estaban', (k) => {
    const m = marco(e.anillos[0]), crece = [0, 0, 0, 0] as [number, number, number, number]; crece[k] = 3; const q = mudar(e, { crece }), caja = (a: number[]) => { const l = Array.from({ length: a.length / 2 }, (_, i) => m.aca(a[i * 2], a[i * 2 + 1])); return [0, 1].flatMap((i) => [Math.min(...l.map((p) => p[i])), Math.max(...l.map((p) => p[i]))]); };
    const A = caja(e.anillos[0]), B = caja(q.anillos[0]); B.forEach((v, i) => expect(v - A[i]).toBeCloseTo(i === k ? (i % 2 ? 3 : -3) : 0, 2)); expect(lados(q)[1]).toBeCloseTo(lados(e)[1], 2); // el corte de la esquina
    const l = lados(q)[0], L = lados(e)[0], c = q.detalle!.carteles!; expect(c[0][1]).toBeGreaterThan(0); expect(c.every((p) => p[1] <= l)).toBe(true); expect(c[1][1] / l).toBeCloseTo(9 / L, 2);
  });
  it('no se achica más de lo que aguanta', () => {
    const m = marco(e.anillos[0]), n = limitar(m, [-50, 0, 0, -50]); const q = mudar(e, { crece: n }); expect(Math.min(...lados(q).filter((_, i) => i !== 1))).toBeGreaterThan(2.9); expect(limitar(m, [0, 90, 0, 0])[1]).toBe(25); expect(limitar(m, [1, 2, 0, -1])).toEqual([1, 2, 0, -1]);
  });
  it('sin cambios, cada punto queda en su lugar', () => { const m = marco(e.anillos[0]); for (const q of [{}, { crece: [0, 0, 0, 0] }] as Mudanza[]) { const [x, y] = llevar(m, q)(51, 33); expect(x).toBeCloseTo(51, 6); expect(y).toBeCloseTo(33, 6); } });
});
