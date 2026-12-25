import * as T from 'three';

/** Cuánto más oscura que antes sale la imagen. */
export const OSCURO = 0.86;

/** Último retoque de color, después de la curva de película: el verde esmeralda pasa a oliva, como el de acá, y lo muy cargado se calma más que lo apagado. */
export const COLORES_GLSL = `
  vec3 colorNatural(vec3 c){
    float alto = max(c.r, max(c.g, c.b)), bajo = min(c.r, min(c.g, c.b)), carga = (alto - bajo) / max(alto, 1e-4);
    float verde = smoothstep(0., .35, (c.g - max(c.r, c.b)) / max(alto, 1e-4));
    c = mix(c, vec3(c.g * .8, c.g * .88, c.b * .95 + c.g * .05), verde * .75);
    return max(mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, mix(.94, .74, smoothstep(.35, .95, carga))), 0.);
  }`;

/** Para lo que se dibuja derecho a la pantalla (Baja, Potato): el mismo retoque, al final de la curva de three. */
export function curvaNatural(chunk: string): string {
  const desde = chunk.indexOf('vec3 ACESFilmicToneMapping'), fin = 'return saturate( color );', donde = chunk.indexOf(fin, desde);
  if (desde < 0 || donde < 0) throw new Error('three cambió tonemapping_pars_fragment: revisar colores.ts');
  return `${chunk.slice(0, desde)}${COLORES_GLSL}\n${chunk.slice(desde, donde)}return colorNatural( saturate( color ) );${chunk.slice(donde + fin.length)}`;
}

export const usarColores = () => { T.ShaderChunk.tonemapping_pars_fragment = curvaNatural(T.ShaderChunk.tonemapping_pars_fragment); };
