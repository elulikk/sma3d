import { describe, expect, it } from 'vitest';
import { Pajaros, TOPE, type Lugar } from '../app/src/pajaros';
import { calidadDe } from '../app/src/ajustes';

const azar = (s: number) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const campo: Lugar = { suelo: () => 640, cesped: () => true, copas: (x, z, _d, ver) => { for (let i = 0; i < 6; i++) ver([x + 15 + i * 7, 640, z + (i % 2) * 18, 14, 4, 0.5]); } };
const andar = (p: Pajaros, seg: number, lluvia = 0, ver?: () => void, x = 0) => { for (let i = 0; i < seg * 20; i++) { p.actualizar(0.05, x, 641.6, 0, [0, 1], 1.6, lluvia); ver?.(); } };

describe('pájaros', () => {
  it('pocos, y buena parte del tiempo ninguno en el aire', () => {
    const p = new Pajaros({ ...campo, cesped: () => false }, azar(11)); let con = 0, total = 0, grupos = 0, antes = 0;
    andar(p, 3600, 0, () => { const n = p.volando.length; total++; if (n) con++; if (n && !antes) { grupos++; expect(n).toBeGreaterThan(1); } antes = n; expect(n).toBeLessThanOrEqual(TOPE); for (const b of p.volando) expect(Number.isFinite(b.p.x + b.p.y + b.giro)).toBe(true); });
    expect(grupos).toBeGreaterThan(15); expect(con / total).toBeLessThan(0.5);
  });
  it('con lluvia, casi ninguno', () => {
    const cuenta = (l: number) => { const p = new Pajaros({ ...campo, cesped: () => false }, azar(5)); let g = 0, a = 0; andar(p, 7200, l, () => { if (p.volando.length && !a) g++; a = p.volando.length; }); return g; };
    expect(cuenta(1)).toBeLessThan(cuenta(0) * 0.2);
  });
  it('las bandurrias caminan apoyadas, y si alguien se acerca se van volando', () => {
    const p = new Pajaros({ ...campo, copas: () => {} }, azar(3)); expect(p.posar(0, 0, [0, 0])).toBe(true); const l = p.enPasto, n = l.length; expect(n).toBeGreaterThan(1);
    andar(p, 20); expect(l.length).toBe(n); for (const b of l) { expect(b.estado).toBe('camina'); expect(b.p.y).toBe(640); }
    const q = l[0].p.clone(), cerca = (seg: number) => { for (let i = 0; i < seg * 20; i++) p.actualizar(0.05, q.x + 4, 641.6, q.z, [0, 1], 1.6, 0); };
    cerca(3); expect(l.every((b) => b.estado === 'sube' && b.p.y > 640.5)).toBe(true); cerca(60); expect(l.filter((b) => b.estado === 'sube').length).toBe(0);
  });
  it('apagados no queda ninguno; papa y menos movimiento arrancan sin', () => {
    const p = new Pajaros(campo, azar(3)); p.cruzar(0, 0); andar(p, 1); expect(p.grupo.visible).toBe(true); p.activos = false; andar(p, 1); expect(p.volando.length).toBe(0); expect(p.grupo.visible).toBe(false);
    expect(calidadDe('papa', false).pajaros).toBe(false); expect(calidadDe('automatica', false, true).pajaros).toBe(false); expect(calidadDe('baja', false).pajaros).toBe(true);
  });
});
