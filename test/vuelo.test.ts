import { describe, expect, it } from 'vitest';
import { Relieve } from '../app/src/relieve';
import { Jugador } from '../app/src/jugador';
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
    traje.actualizar(12, 150, -8, 0.4, 0.2, -0.1, 60);
    expect(traje.grupo.position.x).toBe(12);
    expect(traje.grupo.position.y).toBeCloseTo(148.95);
    expect(traje.grupo.position.z).toBe(-8);
    expect(traje.grupo.children.length).toBeGreaterThan(10);
  });
});
