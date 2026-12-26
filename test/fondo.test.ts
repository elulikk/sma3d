import { describe, expect, it } from 'vitest';
import { ALCANCE, PASO, datosFondo } from '../app/src/fondo';

describe('el fondo del Lácar', () => {
  // un lago cuadrado de 600 m en el medio del pueblo, con el terreno asomando en los primeros 100 m del oeste
  const lago = { nombre: 'prueba', cota: 641, area: [[[-1200, -1200, -600, -1200, -600, -600, -1200, -600]]] };
  const { datos, nx, x0, z0 } = datosFondo(lago, (x) => (x < -1100 ? 645 : 638));
  const en = (x: number, z: number) => { const k = (Math.round((z - z0) / PASO) * nx + Math.round((x - x0) / PASO)) * 4; return { metros: (datos[k] / 255) ** 2 * ALCANCE, pique: datos[k + 1], algas: datos[k + 2] }; };

  it('mide desde la orilla que se ve, no desde el contorno del mapa', () => {
    expect(en(-1150, 900).metros).toBe(0);
    expect(en(-1080, 900).metros).toBeGreaterThan(12);
    expect(en(-1080, 900).metros).toBeLessThan(35);
  });
  it('lejos de la costa llega al tope, y en el pueblo hay algas pero no pared', () => {
    const medio = en(-850, 900);
    expect(medio.metros).toBeGreaterThan(200);
    expect(medio.algas).toBe(255);
    expect(medio.pique).toBe(0);
  });
});
