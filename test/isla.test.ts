import { describe, expect, it } from 'vitest';
import { AGUA, ISLA, PLAYAS, ZONA, adentro, enTierra, forma, pelada } from '../app/src/isla';
import { ARBOLEDAS } from '../app/src/plantados';
import { cotaAgua, Relieve } from '../app/src/relieve';
import { Jugador } from '../app/src/jugador';
import { mundo, r } from './suelo';

const alto = (x: number, y: number) => r.altura(x, -y);
describe('La Islita', () => {
  it('asoma del agua con una loma, y alrededor hay lago', () => {
    let tope = 0; for (let x = -3910; x < -3822; x += 2) for (let y = 324; y < 380; y += 2) { const d = adentro(ISLA, x, y), h = alto(x, y); if (d > 2.5) { expect(h).toBeGreaterThan(AGUA + 0.2); tope = Math.max(tope, h); } }
    expect(tope).toBeGreaterThan(AGUA + 4); expect(tope).toBeLessThan(AGUA + 9);
    for (const [x, y] of [[-3925, 355], [-3870, 310], [-3870, 392], [-3806, 330]]) { expect(alto(x, y)).toBeLessThan(AGUA - 0.5); expect(cotaAgua(mundo.lagos, x, -y)).toBe(AGUA); }
  });
  it('desde la playa se cruza caminando, y por los otros lados no', () => {
    const j = new Jugador(r, mundo.lagos), hondo = (x: number, y: number) => cotaAgua(mundo.lagos, x, -y) - alto(x, y); expect(j).toBeTruthy();
    for (let t = 0; t <= 1; t += 0.02) expect(hondo(-3770 - 75 * t, 370 - 18 * t)).toBeLessThan(1.1);
    expect(hondo(-3868, 300)).toBeGreaterThan(1.1); expect(hondo(-3925, 355)).toBeGreaterThan(1.1);
  });
  it('las playas quedan secas y tendidas', () => {
    for (const p of PLAYAS) { let n = 0, tendida = 0; for (let x = -3795; x < -3580; x += 3) for (let y = 200; y < 418; y += 3) if (adentro(p, x, y) > 1.5 && enTierra(x, y) > 2 && enTierra(x, y) < 9) { const h = alto(x, y); expect(h).toBeGreaterThan(AGUA); n++; if (h < AGUA + 1.5) tendida++; } expect(n).toBeGreaterThan(30); expect(tendida / n).toBeGreaterThan(0.75); }
  });
  it('en el borde de la zona se funde con el mapa, sin escalones', () => {
    const { x0, x1, y0, y1 } = ZONA; for (let x = x0; x <= x1; x += 7) for (const y of [y0, y1]) expect(forma(x, y, 650)).toBe(650); for (let y = y0; y <= y1; y += 7) for (const x of [x0, x1]) expect(forma(x, y, 650)).toBe(650);
    const plano = new Relieve(new Float32Array(9).fill(10), 3, 20, 0, 0); expect(plano.altura(5, 5)).toBe(10);
  });
  it('los árboles van en la loma, no en el agua ni en la playa', () => {
    expect(ARBOLEDAS.some((a) => a.borde === ISLA)).toBe(true); expect(pelada(-3870, 352)).toBe(false); expect(pelada(-3806, 340)).toBe(true); expect(pelada(-3778, 390)).toBe(true); expect(pelada(0, 0)).toBe(false);
  });
});
