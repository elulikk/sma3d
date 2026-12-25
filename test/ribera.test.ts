import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { Ocupado, Ribera, sumar, type DeOrilla } from '../app/src/ribera';
import { armarArroyo } from '../app/src/arroyosCambiados';
import { arroyos, mundo, pisando, r, ruta, suelos, cerca } from './suelo';

const ocupado = new Ocupado(new Uint8Array(inflateSync(readFileSync(ruta('ocupado.bin'))))), cauces = arroyos.d.cauces;
const con = (c = cauces) => { const q = new Ribera(mundo, c, r); q.ocupado = ocupado; return q; };
const plantar = (q: Ribera, x0: number, y0: number, lado = 1000, hay: [number, number][] = []) => q.de(x0, y0, lado, hay, (x, y) => arroyos.enHueco(x, -y));

describe('orillas de los arroyos', () => {
  const l = plantar(con(), 1000, 0);
  it('van a los dos lados, tupidas, y las copas llegan al agua', () => {
    const e = cauces.find((c) => c.nombre.includes("Calbuco"))!.e; let cubiertas = 0, n = 0; // se mide en cada borde: es ancho y al medio le da el sol
    for (let k = 0; k < e.length; k += 7) for (const o of [0, 2]) { const x = e[k + o], y = e[k + 1 + o]; if (x < 1010 || x > 1990 || y < 10 || y > 990) continue; n++; if (l.some((a) => Math.hypot(a.en[0] - x, a.en[1] - y) < a.copa + 1)) cubiertas++; }
    expect(n).toBeGreaterThan(100); expect(cubiertas / n).toBeGreaterThan(0.6);
  });
  it('ningún tronco cae en una casa, una calle, una vereda ni en el agua', () => {
    const mal: Record<string, number> = {}; for (const a of l) { const [x, y] = a.en; pisando({ x, y: r.altura(x, -y), z: -y }, mal); } expect(mal).toEqual({}); expect(l.length).toBeGreaterThan(300);
  });
  it('son siempre los mismos, no se enciman entre sí ni con los que ya estaban, y sin el mapa de casas no hay', () => {
    expect(plantar(con(), 1000, 0)).toEqual(l); const c = l.slice(0, 40).map((a) => a.en), m = plantar(con(), 1000, 0, 1000, c);
    for (const a of m) for (const q of c) expect(Math.hypot(a.en[0] - q[0], a.en[1] - q[1])).toBeGreaterThan(2.3); expect(plantar(new Ribera(mundo, cauces, r), 1000, 0)).toEqual([]);
  });
  it('un arroyo dibujado trae sus árboles', () => {
    const h = armarArroyo({ id: 'x', puntos: [[3300, -900], [3400, -960], [3480, -1050]], ancho: 4 } as never, [], { vias: [], lagos: [] } as never, (x, y) => r.base(x, -y))!;
    const antes = plantar(con(), 3200, -1200, 500).length; expect(plantar(con([...cauces, { nombre: 'propio x', e: h.e.flat() }]), 3200, -1200, 500).length).toBeGreaterThan(antes + 30);
  });
  it('se suman al final de la tesela, sin tocar los que había', () => {
    const f = (...v: number[]) => Float32Array.from(v), u = (...v: number[]) => Uint8Array.from(v), a = { n: 1, este: f(5), sur: f(6), alto: f(7), copa: f(2), tipo: u(3), relleno: u(0), podado: u(1) }, q: DeOrilla = { en: [1010, -20], alto: 9, copa: 3, tipo: 'maiten', podado: false };
    const s = sumar(a, [q], ['lenga', 'maiten'], 1000, 0); expect(s.n).toBe(2); expect([...s.este]).toEqual([5, 10]); expect([...s.sur]).toEqual([6, 20]); expect([...s.tipo]).toEqual([3, 1]); expect([...s.podado]).toEqual([1, 0]);
  });
  it('cerca del agua cuenta como orilla, y lejos no', () => {
    const c = { x0: 1540, y0: 560, x1: 1600, y1: 640 }, g = suelos.mirar(c, cerca(1565, 600)); let p = g.next(); while (!p.done) p = g.next(); expect(p.value.ribera(1565, -597)).toBeGreaterThan(0.8); expect(p.value.ribera(1565, -570)).toBe(0);
  });
});
