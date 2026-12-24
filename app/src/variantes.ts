import * as T from 'three';
import { parchar } from './parches';

/**
 * Que no sean todas iguales, sin un material ni un dibujo de más: el número de variante viaja en el `u` de la textura, de a 64 módulos
 * (ver `variante` en edificios.ts), y el shader cambia el color de los marcos, el de los pilares y lo que se ve adentro de la vidriera.
 */
export const PASO = 64;

/** Variante de un edificio: marco (0 como venía, 1 miel, 2 blanco) y pilar de la vidriera (0 piedra, 1 madera, 2 revoque). Siempre la misma para el mismo. */
export function variante(id: string, propio: boolean) {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619) >>> 0;
  return { marco: propio ? 0 : [0, 0, 1, 1, 1, 2, 2][h % 7], pilar: propio ? 0 : (h >>> 8) % 3 };
}

/** Interiores pintados: estantes con cajas, percheros y mesas con lámpara, en tres paños de una misma imagen. Sin marcas ni letras. */
let pintados: T.Texture | null = null;
function interiores() {
  if (pintados) return pintados;
  if (typeof document === 'undefined') return (pintados = new T.Texture());
  const L = 256, l = document.createElement('canvas'); l.width = L * 3; l.height = L;
  const c = l.getContext('2d')!;
  let s = 7; const r = () => (s = (s * 48271) % 2147483647) / 2147483647;
  const COSAS = ['#b9553f', '#d8a24a', '#e9dcc0', '#5f7f6a', '#4f6f93', '#8a5a78', '#c9c2b4'], cosa = () => COSAS[Math.floor(r() * COSAS.length)];
  const caja = (color: string, x: number, y: number, w: number, h: number) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
  for (let v = 0; v < 3; v++) {
    const x0 = v * L, g = c.createLinearGradient(0, 0, 0, L); g.addColorStop(0, '#c99a62'); g.addColorStop(1, '#4a3626');
    caja('#000000', x0, 0, L, L); c.fillStyle = g; c.fillRect(x0, 0, L, L);
    for (let i = 0; i < 3; i++) { const x = x0 + 40 + i * 88; c.fillStyle = 'rgba(255,236,190,.85)'; c.beginPath(); c.arc(x, 62, 7, 0, 7); c.fill(); caja('#3a2a1c', x - 1, 0, 2, 56); }
    if (v === 0) for (let y = 105; y <= 205; y += 50) {
      for (let x = x0 + 26; x < x0 + 225; x += 22) { const h = 14 + r() * 24; caja(cosa(), x, y - h, 17, h); }
      caja('#8a5f3a', x0 + 18, y, 220, 7);
    } else if (v === 1) {
      caja('#d9d2c2', x0 + 20, 100, 216, 3);
      for (let x = x0 + 30; x < x0 + 225; x += 25) { const color = cosa(); caja(color, x, 106, 19, 62 + r() * 20); caja(color, x - 4, 108, 27, 14); }
      for (let i = 0; i < 4; i++) caja(cosa(), x0 + 26 + i * 54, 204, 42, 22);
    } else {
      for (let i = 0; i < 5; i++) { const x = x0 + 24 + i * 44, h = 22 + r() * 26; caja('#5a3f28', x, 92, 30, h); caja(cosa(), x + 5, 97, 20, h - 10); }
      for (const x of [x0 + 62, x0 + 188]) { caja('#a8784a', x - 36, 178, 72, 8); caja('#5a3f28', x - 3, 186, 6, 50); caja('#2e2118', x - 52, 160, 12, 76); caja('#2e2118', x + 40, 160, 12, 76); caja('#f4dca0', x - 7, 158, 14, 20); }
    }
  }
  pintados = new T.CanvasTexture(l); pintados.colorSpace = T.SRGBColorSpace; pintados.anisotropy = 4;
  return pintados;
}

const COMUN = `
  float varN = floor(vMapUv.x / ${PASO}. + .0001); vec2 varM = fract(vMapUv); float varMarco = mod(varN, 3.);
  float varLuz = dot(sampledDiffuseColor.rgb, vec3(.3, .6, .1)), varVidrio = step(sampledDiffuseColor.r * 1.04, sampledDiffuseColor.b);
  vec3 varColor = varMarco > 1.5 ? vec3(.66, .63, .55) : vec3(.34, .20, .085);`;
const VENTANA = `${COMUN}
  if (varMarco > .5 && varVidrio < .5 && varM.x > .262 && varM.x < .738 && varM.y > .265 && varM.y < .80) diffuseColor.rgb = varColor * clamp(varLuz / .045, .55, 1.3);`;
const VIDRIERA = `${COMUN}
  float varPilar = mod(floor(varN / 3.), 3.);
  if (varM.y < .83) {
    if (varM.x < .093 || varM.x > .907) { // el pilar va entero: su piedra azulada no es vidrio, ni acá ni para los reflejos (render.ts)
      varVidrio = 0.; sampledDiffuseColor.b = min(sampledDiffuseColor.b, sampledDiffuseColor.r);
      if (varPilar > 1.5) diffuseColor.rgb = vec3(.47, .41, .32) * clamp(varLuz / .2, .93, 1.07);
      else if (varPilar > .5) { float varT = varM.y * 14.; diffuseColor.rgb = vec3(.30, .14, .045) * (.85 + .3 * fract(sin(floor(varT) * 7.3) * 43.7)) * (fract(varT) < .08 ? .55 : 1.); } // tablas
    } else if (varMarco > .5 && varVidrio < .5) diffuseColor.rgb = varColor * clamp(varLuz / .04, .55, 1.3);
  }
  if (varN > 8.5 && varVidrio > .5) {
    vec3 varAdentro = texture2D(tInterior, vec2((mod(floor(vMapUv.x) + floor(varN / 3.), 3.) + clamp(varM.x, .02, .98)) / 3., varM.y)).rgb;
    diffuseColor.rgb = mix(diffuseColor.rgb, varAdentro, .6); totalEmissiveRadiance += varAdentro * .11;
  }`;

export function darVariantes(m: T.Material, nombre: string) {
  const vidriera = nombre === 'vidriera';
  if (!vidriera && !nombre.endsWith('-ventana')) return;
  parchar(m, vidriera ? 'vidriera' : 'ventana', (s) => {
    if (vidriera) { s.uniforms.tInterior = { value: interiores() }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tInterior;'); }
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n#ifdef USE_MAP\n{${vidriera ? VIDRIERA : VENTANA}\n}\n#endif`);
  });
}
