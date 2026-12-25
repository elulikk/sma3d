import * as T from 'three';

/**
 * Valores que leen todos los materiales con luz o bruma sin que haya que tocarlos de a uno. three copia los de fábrica para cada material: acá se le
 * suman, a esa copia, estos mismos objetos. Cambiar `.value` los cambia para todos. En GLSL hay que declararlos.
 */
const comunes: Record<string, T.IUniform> = {};
let puesto = false;
export function compartir(u: Record<string, T.IUniform>) {
  Object.assign(comunes, u);
  if (puesto) return;
  puesto = true; const copiar = T.UniformsUtils.clone;
  T.UniformsUtils.clone = ((s: Record<string, T.IUniform>) => { const c = copiar(s); return 'directionalLightShadows' in s || 'fogColor' in s || 'danoHondo' in s ? Object.assign(c, comunes) : c; }) as typeof copiar;
}
