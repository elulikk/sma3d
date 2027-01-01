import { describe, expect, it } from 'vitest';
import { GRADA, MASTILES, enPlaza } from '../app/src/plazaCentro';
import { RECOGIBLES } from '../app/src/recogibles';

describe('el redondel de la plaza San Martín', () => {
  it('la grada y los mástiles no tapan lo que hay para juntar', () => {
    for (const { rumbo, r } of [GRADA, MASTILES]) {
      const [x, z] = enPlaza(rumbo, r);
      for (const o of RECOGIBLES) expect(Math.hypot(o.en[0] - x, -o.en[1] - z)).toBeGreaterThan(8);
    }
  });
});
