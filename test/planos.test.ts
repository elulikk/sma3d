import { describe, expect, it } from 'vitest';
import { Relieve } from '../app/src/relieve';
import { alturaPareja, celdasDe, distancia, type Plano } from '../app/src/planos';

/** Una ladera pareja de 400 m de lado, que sube hacia el este. */
const ladera = (cuesta: number) => { const n = 21, h = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] = 700 + i * 20 * cuesta; return new Relieve(h, n, 20, 0, 0); };
const casa = (r: Relieve, giro = 0.4): Plano => { const p = { giro, rect: [[200, 200, 8, 6]] as Plano['rect'] }; return { ...p, y: alturaPareja(p, (x, z) => r.base(x, z)) }; };

describe('el suelo a nivel', () => {
  it.each([0, 0.1, 0.35, 0.6])('con cuesta %s queda plano debajo y empalma con la ladera', (cuesta) => {
    const r = ladera(cuesta), p = casa(r); r.aplanar([p]); let corte = 0, relleno = 0;
    for (let x = 150; x <= 250; x += 0.5) for (let z = 150; z <= 250; z += 0.5) {
      const d = distancia(p, x, z), a = r.altura(x, z), b = r.base(x, z); if (d < -1.8) { expect(a).toBeCloseTo(p.y, 3); if (b > a) corte += b - a; else relleno += a - b; } if (d > 28) expect(a).toBeCloseTo(b, 3);
    }
    if (cuesta) expect(corte / relleno).toBeGreaterThan(0.8), expect(corte / relleno).toBeLessThan(1.25);
    for (let x = 165; x < 235; x += 0.5) if (distancia(p, x, 200) > 3) expect(Math.abs(r.altura(x + 0.5, 200) - r.altura(x, 200)) / 0.5).toBeLessThan(cuesta + 1.3); // sin escalones fuera del muro
  });
  it('lejos no cambia nada, y al sacarlo vuelve como estaba', () => { const r = ladera(0.3), antes = r.altura(200, 200), p = casa(r); r.aplanar([p]); expect(r.altura(200, 200)).toBeCloseTo(p.y, 3); expect(r.cortada(20, 20)).toBe(0); expect(celdasDe(r, p).length).toBeLessThan(26); r.aplanar([]); expect(r.altura(200, 200)).toBe(antes); expect(r.cortes).toBeUndefined(); });
  it('convive con el corte de un camino', () => {
    const r = ladera(0.4), camino = { tramos: [[25, [1000, -500, 72000, 60, 40, 0, -3000, 0, 60, 40]]] as [number, number[]][] }; r.cortar(camino); const solo = r.altura(100, 200), p = casa(r); r.aplanar([p]); expect(r.altura(200, 200)).toBeCloseTo(p.y, 3); expect(r.altura(100, 200)).toBeCloseTo(solo, 5); r.cortar(undefined); expect(r.altura(200, 200)).toBeCloseTo(p.y, 3);
  });
});
