import { describe, expect, it } from 'vitest';
import { AVION, CADERA, Salto, SOLO, type MandoSalto, type Terreno } from '../app/src/salto';

const llano: Terreno = { suelo: () => 640, adentro: (x, z) => Math.abs(x) < 8000 && Math.abs(z) < 8000, seguro: (x, z) => ({ x, z }) };
const nada: MandoSalto = { adelante: 0, costado: 0, apurar: false, accion: false };
const correr = (s: Salto, segundos: number, m: Partial<MandoSalto> = {}) => { let giro = s.rumbo; for (let i = 0; i < segundos * 30; i++) giro += s.paso({ ...nada, ...m }, giro, 1 / 30); };
const nuevo = (t = llano) => { const s = new Salto(t); s.empezar(0, 0, () => 0.5); return s; };

describe('saltar en paracaídas', () => {
  it('el avión cruza sobre el pueblo, a buena altura', () => {
    const s = nuevo();
    expect(s.fase).toBe('avion'); expect(s.y).toBeGreaterThanOrEqual(640 + AVION.alto); expect(s.x).toBeLessThan(-1500);
    correr(s, AVION.antes / AVION.vel); expect(Math.hypot(s.x, s.z)).toBeLessThan(60);
  });
  it('si hay un cerro en el camino, pasa por arriba', () => {
    const s = nuevo({ ...llano, suelo: (x) => (x < -800 ? 1800 : 640) });
    expect(s.y).toBeGreaterThanOrEqual(1800 + AVION.sobre);
  });
  it('si nadie salta, sale solo antes de irse', () => {
    const s = nuevo(); correr(s, (AVION.antes + AVION.despues) / AVION.vel + 1);
    expect(s.fase).not.toBe('avion');
  });
  it('cae rápido, se abre solo cerca del piso y aterriza despacio', () => {
    const s = nuevo(); correr(s, 20); s.paso({ ...nada, accion: true }, s.rumbo, 1 / 30); expect(s.fase).toBe('libre');
    correr(s, 5); expect(s.vy).toBeLessThan(-35);
    let antes = s.alto; while (s.fase === 'libre') { antes = s.alto; correr(s, 0.1); }
    expect(antes).toBeLessThan(SOLO + 10); correr(s, 3); expect(s.fase).toBe('planeo'); expect(s.vy).toBeGreaterThan(-8);
    correr(s, 40); expect(s.fase).toBe('piso'); expect(s.y).toBeCloseTo(640 + CADERA);
  });
  it('apurando baja más rápido, y el paracaídas se puede abrir a mano', () => {
    const a = nuevo(), b = nuevo(); for (const s of [a, b]) { correr(s, 20); s.paso({ ...nada, accion: true }, s.rumbo, 1 / 30); }
    correr(a, 4); correr(b, 4, { apurar: true }); expect(b.y).toBeLessThan(a.y - 50);
    a.paso({ ...nada, accion: true }, a.rumbo, 1 / 30); expect(a.fase).toBe('planeo'); expect(a.alto).toBeGreaterThan(SOLO);
  });
  it('si abajo hay un techo, se corre a un lugar libre', () => {
    // Un techo de 20 m de lado donde iría a caer: el lugar libre está al costado
    let hay: { x: number; z: number } | undefined;
    const s = nuevo({ ...llano, seguro: (x, z) => (hay && Math.hypot(x - hay.x, z - hay.z) < 10 ? { x: hay.x, z: hay.z + 10 } : { x, z }) });
    correr(s, 20); s.paso({ ...nada, accion: true }, s.rumbo, 1 / 30); while (s.alto > 40) correr(s, 0.1);
    hay = { x: s.x + s.vx * 5, z: s.z + s.vz * 5 }; correr(s, 30);
    expect(s.fase).toBe('piso'); expect(Math.hypot(s.x - hay.x, s.z - hay.z)).toBeGreaterThanOrEqual(9.9);
  });
});
