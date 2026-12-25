import { PerspectiveCamera } from 'three';
import { describe, expect, it } from 'vitest';
import { Relieve } from '../app/src/relieve';
import { OJOS, Jugador } from '../app/src/jugador';
import { Aterrizaje } from '../app/src/aterrizaje';
import { crearTrajeVuelo } from '../app/src/vuelo';

describe('vuelo en tercera persona', () => {
  it('inclina suavemente el cuerpo al desplazarse de costado', () => {
    const j = new Jugador(new Relieve(new Float32Array(9).fill(100), 3, 20, 0, 40), []);
    j.cambiar('volar');
    for (let i = 0; i < 30; i++) j.paso({ adelante: 0, costado: 1, vertical: 0, rapido: false, saltar: false }, 0.05);
    expect(j.inclinacion).toBeLessThan(0);
    expect(j.vel).toBeGreaterThan(1);
  });

  it('arma el traje sin descargar modelos y acompaña la posición del jugador', () => {
    const traje = crearTrajeVuelo();
    expect(traje.grupo.visible).toBe(false);
    traje.grupo.visible = true;
    traje.actualizar(12, 150, -8, 0.4, 0.2, -0.1, 0.016);
    expect(traje.grupo.position.x).toBe(12);
    expect(traje.grupo.position.y).toBeCloseTo(148.95);
    expect(traje.grupo.position.z).toBe(-8);
    let piezas = 0; traje.grupo.traverse(() => piezas++); expect(piezas).toBeGreaterThan(20);
  });

  it('la cámara queda cerca a cualquier velocidad', () => {
    const traje = crearTrajeVuelo(), camara = new PerspectiveCamera();
    for (const v of [0, 60, 300]) for (let i = 0, z = 0; i < 90; i++) {
      z -= v / 60; const j = { x: 0, y: 500, z, giro: 0, cabeceo: 0, inclinacion: 0 };
      traje.actualizar(0, 500, z, 0, 0, 0, 1 / 60); traje.seguir(camara, j);
      const d = camara.position.distanceTo(traje.grupo.position); expect(d).toBeGreaterThan(3); expect(d).toBeLessThan(5.6);
    }
  });

  it('aterriza en el lugar libre más cercano y termina parado', () => {
    const pared = (x: number, z: number) => Math.abs(x - 100) < 5 && Math.abs(z + 100) < 5; // un edificio justo abajo
    const j = new Jugador(new Relieve(new Float32Array(121).fill(100), 11, 20, 0, 200), [], () => 0, pared); j.x = 100; j.z = -100; j.y = 300; j.modo = 'volar';
    const a = new Aterrizaje(j); let y = j.y, fin = false, t = 0;
    while (!fin && t < 10) { fin = a.paso(j, 1 / 60); t += 1 / 60; expect(j.y).toBeLessThanOrEqual(y + 1e-9); y = j.y; }
    expect(t).toBeLessThan(5); expect(j.y).toBeCloseTo(100 + OJOS.caminar); expect(pared(j.x, j.z)).toBe(false); expect(a.vale(j)).toBe(true);
    j.x += 50; expect(a.vale(j)).toBe(false);
  });

  it('se tira a la velocidad que traía, sin frenar, y pega más fuerte cuanto más rápido', () => {
    const caer = (crucero: number, alto: number) => {
      const j = new Jugador(new Relieve(new Float32Array(10201).fill(100), 101, 20, -1000, 1000), []); j.x = 0; j.z = 0; j.modo = 'volar'; j.y = 100 + alto; j.crucero = crucero;
      for (let i = 0; i < 120; i++) j.paso({ adelante: crucero ? 1 : 0, costado: 0, vertical: 0, rapido: false, saltar: false }, 1 / 60);
      const v = j.vel, a = new Aterrizaje(j), z = j.z; let t = 0, antes = v - 1e-6, pos = [j.x, j.y, j.z], primero = 0;
      while (a.golpe < 0 && t < 10) {
        a.paso(j, 1 / 60); t += 1 / 60; if (!primero) primero = Math.hypot(j.x - pos[0], j.y - pos[1], j.z - pos[2]) * 60;
        if (a.golpe < 0) { expect(j.vel).toBeGreaterThanOrEqual(antes); antes = j.vel; } pos = [j.x, j.y, j.z];
      }
      expect(j.y).toBeCloseTo(100 + OJOS.caminar); return { v, t, primero, avance: z - j.z, fuerza: a.fuerza };
    };
    const lento = caer(20, 60), rapido = caer(200, 60), quieto = caer(0, 60), alto = caer(60, 3000);
    expect(rapido.primero).toBeGreaterThan(rapido.v * 0.97); expect(rapido.t).toBeLessThan(1.2); expect(rapido.avance).toBeGreaterThan(20);
    expect(rapido.fuerza).toBeGreaterThan(lento.fuerza); expect(quieto.avance).toBeCloseTo(0); expect(quieto.t).toBeLessThan(1.6); expect(alto.t).toBeLessThan(2.6);
  });
});
