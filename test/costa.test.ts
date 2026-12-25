import { describe, expect, it } from 'vitest';
import { bajoElLago, cotaAgua } from '../app/src/relieve';
import { mundo, r } from './suelo';

// La playa del pueblo en OpenStreetMap, desde pasada la boca del Pocahullo hacia el este (este, norte): por ahí tiene que pasar el borde del agua (herramientas/costa.py)
const COSTA = [[-727.1, -317.5], [-702.9, -313], [-678.4, -317.7], [-654, -323.4], [-630, -330.2], [-606, -337.4], [-582.6, -346.1], [-559.6, -355.8]];

describe('la costa del Lácar', () => {
  it('en la playa del pueblo el agua llega hasta la costa real, sin dientes', () => {
    for (let i = 1; i < COSTA.length; i++) for (let f = 0; f < 1; f += 0.1) {
      const [a, b] = [COSTA[i - 1], COSTA[i]], x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f;
      expect(r.altura(x, -(y + 7)), `${x} ${y}`).toBeGreaterThan(641); expect(r.altura(x, -(y - 7)), `${x} ${y}`).toBeLessThan(641);
    }
  });
  it('sabe qué queda bajo el lago', () => {
    expect(bajoElLago(mundo.lagos, r, -650, 400)).toBe(true); expect(bajoElLago(mundo.lagos, r, -650, 290)).toBe(false); expect(cotaAgua(mundo.lagos, -650, 400)).toBe(641);
  });
});
