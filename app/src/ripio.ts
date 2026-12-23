import * as T from 'three';

/** Suelo de las calles de tierra, compartido por la calzada (terreno.ts) y los bordes de manzana (centro.ts), para que no se note dónde termina uno y empieza el otro. */
export function cargarRipio(version: string) {
  const t = new T.TextureLoader().load(`./texturas/suelos/ripio.jpg?v=${version}`);
  t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

/** GLSL: color del ripio en un punto del mundo. `manchas`: ruido de 0 a 1 de varios metros. `huella`: 1 donde pisan las ruedas. */
export const RIPIO = `
  uniform sampler2D tRip;
  vec3 ripio(vec2 p, float dist, float manchas, float huella) {
    vec3 medio = vec3(.27, .227, .168);
    vec3 cerca = texture2D(tRip, p / 3.).rgb, otra = texture2D(tRip, vec2(p.y, -p.x) / 7.7).rgb; // dos escalas: no se ve la repetición
    vec3 c = mix(mix(cerca, otra, .35), medio, smoothstep(50., 220., dist));
    c = mix(c, medio * 1.12, huella * .55);                  // apisonado: más parejo y más claro
    return c * (.78 + manchas * .44) * mix(.93, 1., huella);
  }`;
