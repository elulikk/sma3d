import { Ray, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { aEscuadra, cuarto, dePasos, sobreEje } from '../app/editor/gizmo';

it('el rayo da los metros sobre el eje', () => {
  const en = new Vector3(10, 0, 5), va = new Vector3(1, 0, 0); expect(sobreEje(new Ray(new Vector3(13, 20, 5), new Vector3(0, -1, 0)), en, va)).toBeCloseTo(3); expect(sobreEje(new Ray(new Vector3(0, 10, 5), new Vector3(1, -1, 0).normalize()), en, va)).toBeCloseTo(0); expect(sobreEje(new Ray(new Vector3(0, 0, 5), va), en, va)).toBeNull();
});
it('las flechas de una calle son las mismas cada cuarto de vuelta', () => { expect(cuarto(Math.PI / 2 + 0.2)).toBeCloseTo(0.2); expect(cuarto(-Math.PI + 0.1)).toBeCloseTo(0.1); expect(Math.abs(cuarto(2))).toBeLessThanOrEqual(Math.PI / 4); });
it('al girar se acomoda a la calle, no al norte', () => { const c = 0.401; expect(aEscuadra(c + Math.PI / 2 + 0.05, c)).toBeCloseTo(c + Math.PI / 2); expect(aEscuadra(c + 0.3, c)).toBeCloseTo(c + 0.3); expect((dePasos(1, c) - c) / (Math.PI / 36)).toBeCloseTo(7); });
