import { expect, it } from 'vitest';
import * as T from 'three';
import { COLORES_GLSL, curvaNatural } from '../app/src/colores';

it('el retoque de color entra una sola vez, dentro de la curva de película', () => {
  const antes = T.ShaderChunk.tonemapping_pars_fragment, s = curvaNatural(antes);
  expect(s.split('colorNatural( saturate').length).toBe(2);
  const aces = s.slice(s.indexOf('vec3 ACESFilmicToneMapping')), cierre = aces.indexOf('\n}');
  expect(aces.slice(0, cierre)).toContain('colorNatural( saturate( color ) )');
  expect(s.length).toBe(antes.length + COLORES_GLSL.length + 1 + 'colorNatural(  )'.length);
});
