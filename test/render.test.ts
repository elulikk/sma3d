import { describe, expect, it } from 'vitest';
import { Color, Vector3 } from 'three';
import { SOL } from '../app/src/atmosfera';
import { CIELO, LUZ_GLSL, cieloBase, luzDelCielo } from '../app/src/atmosfera';
import { HORA_U } from '../app/src/hora';
import { NIVELES, calidadRender, efectosRender } from '../app/src/render';

const sol = new Color(0xfff0d8).multiplyScalar(3.1), sh = luzDelCielo(sol), hacia = (x: number, y: number, z: number) => sh.getIrradianceAt(new Vector3(x, y, z).normalize(), new Vector3());

describe('luz del cielo', () => {
  it('es azul desde arriba, tibia desde el piso y más fuerte del lado del sol', () => {
    const arriba = hacia(0, 1, 0), abajo = hacia(0, -1, 0), alSol = hacia(SOL.x, 0, SOL.z), alReves = hacia(-SOL.x, 0, -SOL.z);
    expect(arriba.z).toBeGreaterThan(arriba.x); expect(abajo.x).toBeGreaterThan(abajo.z);
    expect(arriba.length()).toBeGreaterThan(abajo.length()); expect(alSol.x).toBeGreaterThan(alReves.x);
    expect(arriba.y / (sol.g * SOL.y)).toBeLessThan(0.85); // la sombra se tiene que notar
  });
  it('el sombreador hace la misma cuenta', () => {
    const cuerpo = LUZ_GLSL.match(/max\(vec3\(0\.\), ([\s\S]*?)\);\n/)![1], n = new Vector3(0.3, 0.7, -0.5).normalize();
    for (const [i, eje] of (['x', 'y', 'z'] as const).entries()) {
      const js = cuerpo.replace(/horaSh\[(\d)\]/g, (_, k: string) => `(${sh.coefficients[+k].getComponent(i)})`);
      expect(new Function('n', `return ${js}`)(n)).toBeCloseTo(hacia(n.x, n.y, n.z)[eje], 3);
    }
  });
  it('el cielo aclara hacia el horizonte y hacia el sol, y el sombreador arranca con los mismos colores', () => {
    expect(cieloBase(0.8, 0.02, 0.6)[0]).toBeGreaterThan(cieloBase(0, 1, 0)[0]);
    expect(cieloBase(SOL.x, SOL.y, SOL.z)[0]).toBeGreaterThan(cieloBase(-SOL.x, SOL.y, -SOL.z)[0] * 2);
    expect(HORA_U.horaCenit.value.toArray()).toEqual(CIELO.cenit); expect(HORA_U.horaHoriz.value.toArray()).toEqual(CIELO.horizonte); expect(HORA_U.horaHalo.value.toArray()).toEqual(CIELO.halo);
  });
});

describe('niveles', () => {
  it('se eligen antes de que arranque el motor', () => {
    expect(NIVELES).toContain(calidadRender()); expect(calidadRender('alta')).toBe('alta'); expect(calidadRender()).toBe('alta'); calidadRender('media');
  });
  it('cada efecto se apaga solo, y elegir un nivel los vuelve a su lugar', () => {
    calidadRender('media'); expect(efectosRender({ oclusion: false })).toEqual({ sombras: true, reflejos: true, oclusion: false, brillo: true, bruma: true, nubes: true });
    calidadRender('baja'); expect(efectosRender()).toEqual({ sombras: true, reflejos: false, oclusion: false, brillo: false, bruma: true, nubes: true });
    expect(Object.values(efectosRender({ sombras: false, bruma: false, nubes: false })).some(Boolean)).toBe(false); calidadRender('media');
  });
});
