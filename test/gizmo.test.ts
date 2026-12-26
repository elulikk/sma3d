import { Object3D, PerspectiveCamera, Ray, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { Gizmo, aEscuadra, cuarto, dePasos, sobreEje } from '../app/editor/gizmo';

it('el rayo da los metros sobre el eje', () => {
  const en = new Vector3(10, 0, 5), va = new Vector3(1, 0, 0); expect(sobreEje(new Ray(new Vector3(13, 20, 5), new Vector3(0, -1, 0)), en, va)).toBeCloseTo(3); expect(sobreEje(new Ray(new Vector3(0, 10, 5), new Vector3(1, -1, 0).normalize()), en, va)).toBeCloseTo(0); expect(sobreEje(new Ray(new Vector3(0, 0, 5), va), en, va)).toBeNull();
});
it('las flechas de una calle son las mismas cada cuarto de vuelta', () => { expect(cuarto(Math.PI / 2 + 0.2)).toBeCloseTo(0.2); expect(cuarto(-Math.PI + 0.1)).toBeCloseTo(0.1); expect(Math.abs(cuarto(2))).toBeLessThanOrEqual(Math.PI / 4); });
it('al girar se acomoda a la calle, no al norte', () => { const c = 0.401; expect(aEscuadra(c + Math.PI / 2 + 0.05, c)).toBeCloseTo(c + Math.PI / 2); expect(aEscuadra(c + 0.3, c)).toBeCloseTo(c + 0.3); expect((dePasos(1, c) - c) / (Math.PI / 36)).toBeCloseTo(7); });
it('no queda pegado al cursor si el izquierdo se suelta con otro botón apretado', () => {
  const oye: Record<string, ((e: unknown) => void)[]> = {}, lienzo = { addEventListener: (q: string, f: (e: unknown) => void) => (oye[q] ??= []).push(f), setPointerCapture() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }) };
  const camara = new PerspectiveCamera(50, 800 / 600, 0.1, 500); camara.position.set(0, 20, 0.01); camara.lookAt(0, 0, 0); const g = new Gizmo(camara, lienzo as unknown as HTMLElement, () => 0), o = new Object3D(); let bajas = 0, sueltas = 0; g.addEventListener('mouseDown', () => bajas++); g.addEventListener('mouseUp', () => sueltas++); g.attach(o);
  const manda = (q: string, x: number, buttons: number, button = -1) => oye[q].forEach((f) => f({ clientX: x, clientY: 300, buttons, button, pointerId: 1 })); let x = 400; for (; x < 700 && !bajas; x += 5) manda('pointerdown', x, 1, 0);
  expect(bajas).toBe(1); manda('pointermove', x + 40, 1); const antes = o.position.clone(), giro = o.quaternion.clone(); expect(antes.length() + Math.abs(giro.y)).toBeGreaterThan(0.01);
  manda('pointermove', x + 45, 3, 2); const aca = o.position.clone(); manda('pointermove', x + 45, 2, 0); expect(sueltas).toBe(1); manda('pointermove', x + 200, 2); manda('pointerup', x + 200, 0, 2); expect(o.position.equals(aca)).toBe(true); expect(sueltas).toBe(1);
});
