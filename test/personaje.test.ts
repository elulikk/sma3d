import { PerspectiveCamera } from 'three';
import { describe, expect, it } from 'vitest';
import { CamaraPie } from '../app/src/camaraPie';
import { pesosDeAndar } from '../app/src/personaje';

const ojo = { x: 0, y: 1.55, z: 0, giro: 0, cabeceo: 0 }; // mira al norte: la cámara queda al sur (z > 0)
const asentar = (c: CamaraPie, cam: PerspectiveCamera, libre: (x: number, y: number, z: number) => boolean) => { for (let i = 0; i < 100; i++) c.seguir(cam, ojo, 0.05, libre); };

describe('caminar en tercera persona', () => {
  it('pasa de quieto a caminar y a correr, siempre sumando uno', () => {
    expect(pesosDeAndar(0).quieto).toBe(1);
    expect(pesosDeAndar(2).caminar).toBeCloseTo(1);
    expect(pesosDeAndar(6).correr).toBe(1);
    for (const v of [0.4, 1, 3, 4.5]) { const p = pesosDeAndar(v); expect(p.quieto + p.caminar + p.correr).toBeCloseTo(1); }
  });

  it('sigue desde atrás a la distancia elegida', () => {
    const c = new CamaraPie(), cam = new PerspectiveCamera(60, 16 / 9);
    asentar(c, cam, () => true);
    expect(cam.position.z).toBeCloseTo(c.lejos);
    expect(c.encima).toBe(false);
  });

  it('se acerca para no atravesar una pared, y vuelve a alejarse', () => {
    const c = new CamaraPie(), cam = new PerspectiveCamera(60, 16 / 9);
    asentar(c, cam, () => true);
    c.seguir(cam, ojo, 0.016, (_x, _y, z) => z < 1.5);
    expect(cam.position.z).toBeLessThan(1.5);
    asentar(c, cam, () => true);
    expect(cam.position.z).toBeCloseTo(c.lejos);
    c.seguir(cam, ojo, 0.016, (_x, _y, z) => z < 0.3);
    expect(c.encima).toBe(true); // de espaldas contra la pared, la persona no tapa la vista
  });
});
