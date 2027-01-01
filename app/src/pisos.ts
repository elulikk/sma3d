import * as T from 'three';
import { hayRelieve, soltarSinRelieve } from './normales';
import { pedidos as bajadas } from './cola';

/**
 * Césped, hormigón y asfalto de cerca, con relieve (Poly Haven, CC0; herramientas/pisos_detalle.py). Van con el ajuste de relieve, de Media para arriba:
 * apagado no se baja ni se calcula nada. Son capas de una sola textura porque el terreno ya usa las 16 que permite la placa: la capa 0 es la normal
 * del ripio y la última, las marcas del asfalto (asfalto.ts), que así dejan su lugar. Cada color se aplica como variación sobre el que ya tiene el piso, que es el que se ve de lejos.
 */
const LADO = 1024, NOMBRES = ['ripio-n.jpg', 'piso-cesped.webp', 'piso-cesped-n.webp', 'piso-hormigon.webp', 'piso-hormigon-n.webp', 'piso-asfalto.webp', 'piso-asfalto-n.webp', 'asfalto-m.jpg'];
const MARCAS = NOMBRES.indexOf('asfalto-m.jpg');
const vacia = new T.DataArrayTexture(new Uint8Array(4 * NOMBRES.length).fill(128), 1, 1, NOMBRES.length); vacia.needsUpdate = true;
export const PISOS_U = { tPisos: { value: vacia as T.DataArrayTexture }, cuantoP: { value: 0 }, pisoK: { value: [0, 1, 2].map(() => new T.Vector3(1, 1, 1)) } };
let pedidos = false;
/** Se llama en cada cuadro cerca del piso: la primera vez, si el relieve está prendido, los baja. */
export function pedirPisos(version: string) { if (!pedidos && hayRelieve()) { pedidos = true; bajadas.seguir(cargar(version)).catch((e) => console.info('sin detalle de pisos:', e)); } }

async function cargar(version: string) {
  const imagenes = await Promise.all(NOMBRES.map(async (n) => { const r = await fetch(`./texturas/suelos/${n}?v=${version}`); if (!r.ok) throw new Error(`${n}: ${r.status}`); return createImageBitmap(await r.blob()); }));
  const l = document.createElement('canvas'); l.width = l.height = LADO; const x = l.getContext('2d', { willReadFrequently: true })!, d = new Uint8Array(LADO * LADO * 4 * NOMBRES.length);
  for (const [i, im] of imagenes.entries()) {
    const vuelta = !i || i === MARCAS; x.setTransform(1, 0, 0, vuelta ? -1 : 1, 0, vuelta ? LADO : 0); x.drawImage(im, 0, 0, LADO, LADO); im.close(); // la del ripio y las marcas están hechas para leerse de abajo hacia arriba
    const px = x.getImageData(0, 0, LADO, LADO).data; d.set(px, i * LADO * LADO * 4);
    if (i % 2 && i < MARCAS) { const s = [0, 0, 0]; let n = 0; for (let k = 0; k < px.length; k += 4 * 61, n++) for (let c = 0; c < 3; c++) s[c] += (px[k + c] / 255) ** 2; PISOS_U.pisoK.value[(i - 1) / 2].fromArray(s.map((v) => n / v)); }
    await new Promise((r) => setTimeout(r)); // de a una por vez, sin trabar
  }
  const t = new T.DataArrayTexture(d, LADO, LADO, NOMBRES.length); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  soltarSinRelieve(t); PISOS_U.tPisos.value = t; PISOS_U.cuantoP.value = 1;
}

/** GLSL: le da al color `c` y a la normal del mundo `n` el detalle de un piso (0 césped, 1 hormigón, 2 asfalto). `cuanto`: qué parte del punto es ese piso. */
export const PISOS_GLSL = `
  #ifdef CON_RELIEVE
  #define CAPA_MARCAS ${MARCAS}.
  uniform highp sampler2DArray tPisos; uniform float cuantoP; uniform vec3 pisoK[3];
  void piso(int cual, inout vec3 c, inout vec3 n, vec2 p, float dist, float metros, float fuerza, float cuanto) {
    vec2 u = p / metros, ux = dFdx(u), uy = dFdy(u), w = vec2(u.y, -u.x) * .283 + .37; float k = cuanto * cuantoP * (1. - smoothstep(45., 150., dist)); if (k < .01) return;
    float capa = float(cual * 2 + 1); vec3 a = textureGrad(tPisos, vec3(u, capa), ux, uy).rgb, b = textureGrad(tPisos, vec3(w, capa), vec2(ux.y, -ux.x) * .283, vec2(uy.y, -uy.x) * .283).rgb;
    vec3 v = min(mix(a * a, b * b, .35) * pisoK[cual], 2.5); v = mix(vec3(dot(v, vec3(.3, .55, .15))), v, .15); // casi sin tinte: el color lo pone el piso
    c *= mix(vec3(1.), v, k); // dos escalas: no se ve la repetición
    vec2 t = textureGrad(tPisos, vec3(u, capa + 1.), ux, uy).xy * 2. - 1.; n = normalize(n + vec3(t.x, 0., t.y) * fuerza * k * (1. - smoothstep(20., 70., dist)));
  }
  #else
  #define piso(cual, c, n, p, dist, metros, fuerza, cuanto)
  #endif`;
