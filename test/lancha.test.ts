import { describe, expect, it } from 'vitest';
import { CASCO, Lancha, LANCHA } from '../app/src/lancha';
import { amarre, estorbaEnElAgua } from '../app/src/muelle';

// Un lago redondo de 200 m de radio
const lago = (x: number, z: number) => Math.hypot(x, z) < 200;
const nueva = () => { const l = new Lancha(lago, 641); l.poner(0, 0, 0); return l; };
const andar = (l: Lancha, seg: number, m: Partial<Parameters<Lancha['paso']>[0]>) => { for (let i = 0; i < seg * 60; i++) l.paso({ gas: 0, freno: 0, volante: 0, mano: false, rapido: false, ...m }, 1 / 60); };

describe('lancha', () => {
  it('acelera hacia la proa y frena sola de a poco', () => {
    const l = nueva(); andar(l, 5, { gas: 1 });
    expect(l.z).toBeLessThan(-40); expect(l.avance).toBeCloseTo(LANCHA.punta, 0);
    andar(l, 2, {}); expect(l.avance).toBeGreaterThan(3); expect(l.avance).toBeLessThan(LANCHA.punta);
  });
  it('dobla a la derecha con el volante positivo, hasta quieta', () => {
    const l = nueva(); andar(l, 1, { volante: 1 });
    expect(l.giro).toBeLessThan(-0.4); expect(l.vel).toBeLessThan(0.01);
  });
  it('va para atrás al frenar parada', () => { const l = nueva(); andar(l, 3, { freno: 1 }); expect(l.z).toBeGreaterThan(5); expect(l.marcha).toBe(-1); });
  it('no atraviesa la costa, ni a fondo ni doblando', () => {
    const l = nueva();
    for (let i = 0; i < 60 * 40; i++) {
      l.paso({ gas: 1, freno: 0, volante: Math.sin(i / 97) * (i > 900 ? 1 : 0), mano: false, rapido: true }, 0.05);
      for (const [a, b] of CASCO) expect(lago(...l.punto(a, b))).toBe(true);
    }
  });
  it('busca agua cerca y sale con la proa hacia lo abierto', () => {
    const l = nueva(), p = l.buscar(230, 0, 60)!;
    expect(p).not.toBeNull(); expect(l.entra(p.x, p.z, p.giro)).toBe(true);
    expect(-Math.sin(p.giro)).toBeLessThan(0); // hacia el medio del lago
    expect(l.buscar(900, 0, 60)).toBeNull();
  });
  it('el amarre está libre, al lado del muelle', () => {
    const l = new Lancha((x, z) => !estorbaEnElAgua(x, z), 641);
    const a = amarre(); expect(l.entra(a.x, a.z, a.giro)).toBe(true);
  });
});
