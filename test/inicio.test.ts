import { describe, expect, it } from 'vitest';
import { conInicio } from '../app/editor/historia';
import { INICIO, VACIAS, estaVacia, validar } from '../app/src/ediciones';
import { RASTRO, SALPICA_U, Salpicadura, fuerzaDe } from '../app/src/salpicadura';
import { resumir } from '../editor/resumir';
import { escribir } from '../editor/servidor';

describe('punto de inicio', () => {
  const aca = { en: [316, 114] as [number, number], giro: 1.2, cabeceo: -0.1, alto: 12, modo: 'volar' as const };
  it('se guarda con formato 12, se lee, y vuelve al de siempre', () => {
    const ed = conInicio(VACIAS, aca), t = escribir(ed); expect(t).toContain('"formato": 12'); expect(validar(JSON.parse(t)).inicio).toEqual(aca); expect(resumir(VACIAS, ed)).toEqual(['otro punto de inicio']);
    expect(estaVacia(ed)).toBe(true); expect(conInicio(ed, null)).toEqual(VACIAS); expect(escribir(VACIAS)).toContain('"formato": 1,');
  });
  it('rechaza los imposibles', () => { for (const m of [{ en: [1] }, { giro: NaN }, { cabeceo: 3 }, { alto: -5 }, { modo: 'nadar' }]) expect(() => validar({ ...VACIAS, inicio: { ...INICIO, ...m } })).toThrow('inicio'); expect(() => validar({ ...VACIAS, inicio: INICIO })).not.toThrow(); });
});
describe('salpicadura en el lago', () => {
  const pasar = (s: Salpicadura, alto: number, n = 60, vel = 40) => { const j = { x: 0, y: 640 + alto, z: 0, vel }; let t = 10; for (let i = 0; i < n; i++) { t += 1 / 60; j.x += vel / 60; s.paso(1 / 60, t, j, 640, 0.001, true); } return { j, t }; };
  it('moja más cuanto más bajo y más rápido, y arriba nada', () => { expect(fuerzaDe(20, 90)).toBe(0); expect(fuerzaDe(2, 60)).toBe(1); expect(fuerzaDe(5, 60)).toBeLessThan(fuerzaDe(3, 60)); expect(fuerzaDe(2, 0)).toBeGreaterThan(0.2); expect(fuerzaDe(2, 0)).toBeLessThan(0.5); });
  it('deja el rastro por donde pasó y se borra solo', () => {
    const s = new Salpicadura(), { j, t } = pasar(s, 2), r = SALPICA_U.rastro.value; expect(s.malla.visible).toBe(true); expect(r).toHaveLength(RASTRO); expect(r[0].x).toBeCloseTo(j.x); expect(r[1].x).toBeLessThan(r[0].x); expect(r[3].x).toBeLessThan(r[2].x); expect(SALPICA_U.moja.value.x).toBeGreaterThan(0);
    for (let k = 1; k < 260; k++) s.paso(1 / 60, t + k / 60, j, -Infinity, 0.001, true); expect(s.malla.visible).toBe(false); expect(SALPICA_U.moja.value.x).toBe(0);
  });
  it('de alto, o apagada, no hace nada', () => { const s = new Salpicadura(); pasar(s, 25); expect(s.malla.visible).toBe(false); s.activa = false; pasar(s, 2); expect(s.malla.visible).toBe(false); expect(SALPICA_U.moja.value.x).toBe(0); });
});
