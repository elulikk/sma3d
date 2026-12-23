import * as T from 'three';
import { BRUMA, SOL } from './ambiente';

/**
 * Relieve de cerca: mapas de normales y reflejo en los vidrios. Cada material común puede tener un gemelo con relieve,
 * que solo llevan los cuadrados cercanos; el resto sigue con el común y no paga nada. Los mapas se bajan recién cuando hacen falta.
 */
const ALCANCE = 60; // metros: a esta distancia el relieve ya se apagó del todo, y no se nota el cambio de material
/** Hasta qué distancia de la cámara conviene pedir el material con relieve. */
export const CERCA = ALCANCE + 5;

let prendido = true, sello = 0;
/**
 * Prende o apaga todos los mapas de normales y los reflejos en los vidrios, en cualquier momento. Apagado, los shaders se arman
 * sin esa parte y los mapas se sueltan de la placa; si arranca apagado, no se baja ninguno.
 */
export function usarRelieve(si: boolean) {
  if (si === prendido) return;
  prendido = si; sello++; propios.forEach(definir);
  if (!si) for (const t of bajados) t.dispose(); // si se vuelve a prender, suben solos otra vez
}
export const hayRelieve = () => prendido;

const cargador = new T.TextureLoader(), bajados: T.Texture[] = [];
function cargarNormal(url: string, listo: () => void) {
  const t = cargador.load(url, listo, undefined, () => console.info('sin relieve:', url)); // si falta el archivo, queda sin relieve
  t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; bajados.push(t);
  return t;
}

interface Gemelo { url: string; material?: T.MeshLambertMaterial; listo?: boolean }
const gemelos = new Map<T.Material, Gemelo>(), comunes = new Map<T.Material, T.Material>();
/** Le anota a un material su mapa de normales. No baja nada todavía. */
export function darRelieve(comun: T.MeshLambertMaterial, url: string) { gemelos.set(comun, { url }); }

/** Pone a todo lo que hay en un grupo el material con relieve o el común. Se puede llamar en cada cuadro: si nada cambió, no hace nada. */
export function acercar(grupo: T.Object3D, cerca: boolean) {
  const estado = cerca && prendido ? sello + 1 : 0;
  if ((grupo.userData.relieve ?? 0) === estado) return;
  grupo.userData.relieve = estado;
  grupo.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const comun = comunes.get(o.material) ?? o.material, g = gemelos.get(comun);
    if (!g) return;
    if (estado && !g.material) {
      const m = g.material = conRelieve(comun); comunes.set(m, comun);
      m.normalMap = cargarNormal(g.url, () => { g.listo = true; sello++; });
    }
    o.material = estado && g.listo ? g.material! : comun;
  });
}

/** Copia de un material con normales que se apagan con la distancia. Donde el azul del mapa baja de la mitad hay vidrio, y refleja. */
function conRelieve(comun: T.MeshLambertMaterial) {
  const m = comun.clone();
  m.onBeforeCompile = (s) => {
    s.uniforms.solR = { value: SOL }; s.uniforms.brumaR = { value: BRUMA };
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 solR, brumaR;')
      .replace('#include <normal_fragment_maps>', `
        vec3 mapN = texture2D(normalMap, vNormalMapUv).xyz;
        float vidrio = smoothstep(.36, .1, mapN.z);
        mapN.xy = (mapN.xy * 2. - 1.) * normalScale * (1. - smoothstep(${(ALCANCE * 0.5).toFixed(1)}, ${ALCANCE.toFixed(1)}, length(vViewPosition)));
        normal = normalize(tbn * vec3(mapN.xy, sqrt(max(.05, 1. - dot(mapN.xy, mapN.xy)))));`)
      .replace('#include <envmap_fragment>', `
        if (vidrio > 0.) {
          vec3 haciaV = normalize(vViewPosition); // cada paño, apenas torcido: no reflejan todos lo mismo
          vec2 q = fract(sin(floor(vNormalMapUv * vec2(2., 1.)) * mat2(12.99, 78.23, 39.35, 11.14)) * 4375.85) - .5;
          vec3 e = (vec4(reflect(-haciaV, normalize(nonPerturbedNormal + (tbn[0] * q.x + tbn[1] * q.y) * .05)), 0.) * viewMatrix).xyz;
          float f = .1 + .9 * pow(1. - max(dot(nonPerturbedNormal, haciaV), 0.), 5.);
          vec3 cielo = mix(brumaR, vec3(.10, .27, .56), 1. - exp(-max(e.y, 0.) * 4.2));
          cielo = mix(vec3(.05, .06, .045), cielo, smoothstep(.04, .2, e.y + q.x * .03)); // abajo, lo de enfrente: casas y cerro
          cielo += vec3(1., .9, .7) * pow(max(dot(e, solR), 0.), 900.) * 12. * min(1., reflectedLight.directDiffuse.g / (diffuseColor.g + .001));
          float cerca = 1. - smoothstep(${(ALCANCE * 0.6).toFixed(1)}, ${ALCANCE.toFixed(1)}, length(vViewPosition));
          outgoingLight = mix(outgoingLight, cielo, vidrio * f * cerca);
        }`);
  };
  m.customProgramCacheKey = () => 'relieve';
  return m;
}

/** Un mapa para materiales que arman su propio shader. `cuanto` queda en 0 hasta que baja. */
export class Mapa {
  readonly textura = { value: null as T.Texture | null }; readonly cuanto = { value: 0 };
  constructor(private archivo: string) {}
  /** Se llama en cada cuadro cerca de donde se usa: la primera vez, si el relieve está prendido, lo baja. */
  pedir(version: string) {
    if (prendido) this.textura.value ??= cargarNormal(`./texturas/suelos/${this.archivo}?v=${version}`, () => { this.cuanto.value = 1; });
  }
}
const propios: T.Material[] = [];
const definir = (m: T.Material) => { // sin tocar los defines de otros módulos (manto.ts)
  const { CON_RELIEVE: _, ...resto } = m.defines ?? {}; m.defines = prendido ? { ...resto, CON_RELIEVE: 1 } : resto; m.needsUpdate = true;
};
/** Para esos materiales: lo que esté entre `#ifdef CON_RELIEVE` y `#endif` solo existe con el relieve prendido. */
export function shaderConRelieve<M extends T.Material>(m: M): M { propios.push(m); definir(m); return m; }

/** El ripio lo comparten los suelos que se pintan en metros del mundo (terreno.ts y centro.ts). */
export const RIPIO_N = new Mapa('ripio-n.jpg');
/** GLSL: tuerce una normal del mundo según el ripio. `metros`: lo que abarca la imagen; `fuerza` en 0 no lee nada. */
export const RELIEVE_RIPIO = `
  #ifdef CON_RELIEVE
  uniform sampler2D tRipN; uniform float cuantoN;
  vec3 torcer(vec3 n, vec2 p, float dist, float metros, float fuerza) {
    vec2 u = p / metros, dx = dFdx(u), dy = dFdy(u); fuerza *= cuantoN * (1. - smoothstep(15., 45., dist));
    if (fuerza < .01) return n;
    vec2 t = textureGrad(tRipN, u, dx, dy).xy * 2. - 1.;
    return normalize(n + vec3(t.x, 0., t.y) * fuerza);
  }
  #else
  #define torcer(n, p, dist, metros, fuerza) (n)
  #endif`;
