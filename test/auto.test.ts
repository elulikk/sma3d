import { describe, expect, it } from 'vitest';
import { Auto, cubierta, type Lugar, type Mando, type Rompible } from '../app/src/auto';
import { Calzada } from '../app/src/calzada';

const plano = (mas: Partial<Lugar> = {}): Lugar => ({ suelo: () => 0, superficie: () => 'asfalto', agua: () => -99, adentro: () => true, pared: () => false, troncos: () => [], rompibles: () => [], mojado: () => 0, ...mas });
const nada: Mando = { gas: 0, freno: 0, volante: 0, mano: false };
const correr = (a: Auto, m: Partial<Mando>, s: number, ver?: (a: Auto) => void) => { for (let i = 0; i < s * 60; i++) { a.paso({ ...nada, ...m }, 1 / 60); ver?.(a); } };
const nuevo = (mas?: Partial<Lugar>) => { const a = new Auto(plano(mas)); a.poner(0, 0, 0); return a; };

describe('auto', () => {
  it('acelera como un auto rápido, va derecho y pasa los cambios', () => {
    const a = nuevo(); let cien = 0, t = 0; correr(a, { gas: 1 }, 12, () => { t += 1 / 60; if (!cien && a.vel > 27.8) cien = t; });
    expect(cien).toBeGreaterThan(2.5); expect(cien).toBeLessThan(6); expect(Math.abs(a.x)).toBeLessThan(0.1); expect(a.z).toBeLessThan(-200); expect(a.cambio).toBeGreaterThan(2); expect(a.vel).toBeLessThan(75);
  });
  it('clava los frenos: de 100 a 0 en menos de 16 m, y después va marcha atrás', () => {
    const a = nuevo(); a.vz = -27.8; let z = 0; correr(a, { freno: 1 }, 5, () => { if (!z && a.avance <= 0.3) z = a.z; }); expect(-z).toBeLessThan(16); expect(-z).toBeGreaterThan(8); expect(a.avance).toBeLessThan(-3);
  });
  it('a la derecha dobla a la derecha, a cualquier velocidad, sin darse vuelta', () => {
    for (const v of [5, 14, 28, 45]) { const a = nuevo(); a.vz = -v; let peor = 0; correr(a, { volante: 1, gas: 0.4 }, 1.5, () => { peor = Math.max(peor, Math.abs(Math.atan2(a.deriva, a.avance))); }); expect(a.giro, `${v}`).toBeLessThan(-0.15); expect(a.x).toBeGreaterThan(0.5); expect(peor, `${v}`).toBeLessThan(0.45); }
  });
  it('marcha atrás con el volante a la derecha, la cola va a la derecha', () => { const a = nuevo(); correr(a, { freno: 1, volante: 1 }, 2); expect(a.z).toBeGreaterThan(2); expect(a.giro).toBeGreaterThan(0.2); });
  it('doblando a fondo no derrapa', () => { for (const v of [14, 28, 45]) { const a = nuevo(); a.vz = -v; let peor = 0; correr(a, { volante: 1, gas: 0.6 }, 2, () => { peor = Math.max(peor, Math.abs(Math.atan2(a.deriva, a.avance))); }); expect(peor, `${v}`).toBeLessThan(0.1); expect(a.vel, `${v}`).toBeGreaterThan(v * 0.85); } });
  it('con el freno de mano derrapa, y soltándolo se recupera', () => {
    const a = nuevo(); a.vz = -20; let ang = 0; correr(a, { mano: true, volante: 1 }, 0.7, () => { ang = Math.max(ang, Math.abs(Math.atan2(a.deriva, a.avance))); }); expect(ang).toBeGreaterThan(0.3);
    correr(a, { gas: 0.5 }, 2.5); expect(Math.abs(Math.atan2(a.deriva, a.avance))).toBeLessThan(0.12); expect(a.vel).toBeGreaterThan(5);
  });
  it('frenando no se pone marcha atrás de golpe: hay que volver a pisar, o dejarlo apretado un rato', () => {
    const a = nuevo(); a.vz = -10; let parado = 0; correr(a, { freno: 1 }, 0.9, () => { parado = a.marcha; }); expect(parado).toBe(1); expect(Math.abs(a.avance)).toBeLessThan(0.5);
    correr(a, {}, 0.2); correr(a, { freno: 1 }, 1); expect(a.avance).toBeLessThan(-1);
  });
  it('en la tierra agarra menos', () => { const d = (s: 'asfalto' | 'pasto') => { const a = nuevo({ superficie: () => s }); a.vz = -20; correr(a, { freno: 1 }, 0.5); return a.vel; }; expect(d('pasto')).toBeGreaterThan(d('asfalto') + 2); });
  it('el cordón lo hace saltar y casi no lo frena', () => {
    const a = nuevo({ suelo: (_, z) => (z < -10 ? 0.15 : 0) }); a.vz = -14; let alto = 0, cabecea = 0, avisos = 0; correr(a, { gas: 0.2 }, 1.6, () => { alto = Math.max(alto, a.y - (a.z < -10 ? 0.15 : 0)); cabecea = Math.max(cabecea, Math.abs(a.cabeceo)); avisos += a.sucesos.filter((s) => s.que === 'cordon').length; });
    expect(cabecea).toBeGreaterThan(0.03); expect(cabecea).toBeLessThan(0.3); expect(alto).toBeGreaterThan(0.02); expect(alto).toBeLessThan(0.6); expect(avisos).toBeGreaterThanOrEqual(2); expect(a.vel).toBeGreaterThan(11);
    correr(a, { freno: 0 }, 6); expect(Math.abs(a.y - 0.15)).toBeLessThan(0.03); expect(Math.abs(a.cabeceo)).toBeLessThan(0.02);
  });
  it('en una loma vuela y cae bien', () => {
    const a = nuevo({ suelo: (_, z) => (z > -20 ? 0 : z > -32 ? (-20 - z) * 0.22 : 0) }); a.vz = -24; let aire = 0, cae = 0; correr(a, { gas: 0.3 }, 3, () => { aire = Math.max(aire, a.volando); cae += a.sucesos.filter((s) => s.que === 'caida').length; });
    expect(aire).toBeGreaterThan(0.4); expect(cae).toBeGreaterThan(0); expect(Math.abs(a.y)).toBeLessThan(0.1);
  });
  it('contra una pared se detiene afuera; de refilón, raspa y sigue', () => {
    const a = nuevo({ pared: (_, z) => z < -30 }); a.vz = -25; let golpe = 0; correr(a, {}, 3, () => { for (const s of a.sucesos) if (s.que === 'choque') golpe = Math.max(golpe, s.fuerza); }); expect(a.z - 2.16).toBeGreaterThan(-30.3); expect(a.vel).toBeLessThan(6); expect(golpe).toBeGreaterThan(0.8);
    const b = nuevo({ pared: (x) => x > 6 }); b.giro = -0.15; b.vx = Math.sin(0.15) * 20; b.vz = -Math.cos(0.15) * 20; correr(b, {}, 2.5); expect(b.x).toBeLessThan(5.6); expect(b.vel).toBeGreaterThan(9); expect(Math.abs(b.giro)).toBeLessThan(0.5);
  });
  it('a fondo contra la pared no la atraviesa ni tiembla lejos', () => { const a = nuevo({ pared: (_, z) => z < -12 && z > -13 }); correr(a, { gas: 1 }, 8); expect(a.z).toBeGreaterThan(-12.2); });
  it('un tronco lo para', () => { const a = nuevo({ troncos: () => [{ x: 0.2, z: -25, r: 0.2 }] }); a.vz = -20; correr(a, {}, 1.4); expect(a.z).toBeGreaterThan(-24); });
  it('a un poste lo tira una sola vez y frena apenas; muy despacio, se apoya', () => {
    const poste: Rompible = { bultos: [{ x: 0.3, z: -20, r: 0.14 }], frena: 0.1 }; let quedan = [poste], rotos = 0; const a = nuevo({ rompibles: () => quedan }); a.vz = -20;
    correr(a, {}, 1.5, () => { for (const s of a.sucesos) if (s.que === 'rompe') { rotos++; quedan = []; } }); expect(a.z).toBeLessThan(-22); expect(a.vel).toBeGreaterThan(14); expect(rotos).toBeGreaterThan(0);
    quedan = [poste]; const b = nuevo({ rompibles: () => quedan }); b.poner(0, -17.2, 0); b.vz = -1.5; correr(b, {}, 2); expect(b.z).toBeGreaterThan(-18);
  });
  it('estacionado en una cuesta no se va', () => { const a = nuevo({ suelo: (_, z) => -z * 0.12 }); correr(a, {}, 4); expect(Math.abs(a.z)).toBeLessThan(0.4); });
  it('a 20 cuadros por segundo da casi lo mismo que a 60', () => { const f = (n: number) => { const a = nuevo(); for (let i = 0; i < n * 3; i++) a.paso({ ...nada, gas: 1, volante: 0.3 }, 1 / n); return a; }; expect(Math.hypot(f(20).x - f(60).x, f(20).z - f(60).z)).toBeLessThan(1.5); });
  it('la cubierta pasa el límite sin soltarse', () => { expect(cubierta(0.15, 9)).toBeGreaterThan(0.95); expect(cubierta(0.8, 9)).toBeGreaterThan(0.75); expect(cubierta(-0.15, 9)).toBeLessThan(-0.95); });
});

describe('calzada', () => {
  const c = new Calzada([[0, 10, 'A', [0, 0, 100, 0], 'residential'], [1, 6, 'B', [50, 50, 50, 200], 'track']], (x) => (x < -5 ? 0.15 : 0));
  it('dice qué hay bajo la rueda', () => { expect(c.en(20, 3)).toBe('asfalto'); expect(c.en(50, -100)).toBe('tierra'); expect(c.en(20, 30)).toBe('pasto'); expect(c.en(-6, 0)).toBe('vereda'); });
  it('estaciona por la derecha, para el lado que se mira', () => {
    const este = c.carril(40, 20, -Math.PI / 2)!, oeste = c.carril(40, 20, Math.PI / 2)!; expect(este.z).toBeCloseTo(2.5); expect(este.giro).toBeCloseTo(-Math.PI / 2); expect(oeste.z).toBeCloseTo(-2.5); expect(c.carril(40, 900, 0)).toBeNull();
  });
});
