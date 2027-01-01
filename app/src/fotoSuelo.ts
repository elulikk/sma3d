import * as T from 'three';
import { pedidos, traer } from './cola';

/** El suelo del pueblo y sus alrededores como se ve en Unreal: la misma foto satelital, mucho más fina que el
 *  satélite general (herramientas/foto_unreal.py). La usan el terreno y el color del pasto. */
const FOTO_CAJA = [-2135.8, -2251.7, 5304.5, 4670.1]; // x, z, ancho y alto, en metros

const vacia = new T.DataTexture(new Uint8Array(4), 1, 1); vacia.needsUpdate = true;
export const FOTO_U = { tFoto: { value: vacia as T.Texture }, fotoHay: { value: 0 } };

const [x, z, ancho, alto] = FOTO_CAJA.map((v) => v.toFixed(1));
/** GLSL: el color de la foto en un punto y, en a, cuánto manda sobre el satélite general (se apaga en el borde). */
export const FOTO_GLSL = `
  uniform sampler2D tFoto; uniform float fotoHay;
  vec4 fotoSuelo(vec2 xz) {
    vec2 u = (xz - vec2(${x}, ${z})) / vec2(${ancho}, ${alto});
    vec2 d = min(u, 1. - u) * vec2(${ancho}, ${alto});
    return vec4(texture2D(tFoto, u).rgb * 1.6, smoothstep(0., 250., min(d.x, d.y)) * fotoHay); // 1,6: lo que en Unreal aclara la exposición
  }`;

/** Se carga aparte: mientras no llega, o si falla, el suelo queda con el color del satélite general. */
export function cargarFotoSuelo(chica: boolean, version: string) {
  return pedidos.seguir(traer(`./datos/foto-suelo${chica ? '-chica' : ''}.webp?v=${version}`)
    .then((b) => createImageBitmap(b))
    .then((imagen) => {
      const t = new T.Texture(imagen); t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true;
      FOTO_U.tFoto.value = t; FOTO_U.fotoHay.value = 1;
    })).catch((e) => console.warn('foto del suelo', e));
}
