import * as T from 'three';

/**
 * Muros y techos con foto. El muro se pinta en metros del mundo, con la foto a su tamaño real y sin que se note dónde se repite, y la abertura
 * (ventana o vidriera) va encima, en su módulo de siempre. Van junto con el relieve: apagado, el material vuelve a su textura simple y no se baja nada.
 */
export interface Foto {
  archivo: string; relieve?: string;
  metros: [number, number]; // ancho y alto reales de lo que abarca la foto
  hiladas?: number; // tablas o hiladas parejas que tiene de alto: cada una se corre por su cuenta. Sin esto, se mezclan dos partes de la foto
  medio: string; // color medio con el que tiene que quedar, sea cual sea el de la foto: contra este están elegidos los tintes del catálogo
}
interface Puesta { url: (archivo: string) => string; simple: string; foto: Foto; abertura?: string; u: { tFoto: { value: T.Texture | null }; tFotoN: { value: T.Texture | null }; fotoE: { value: T.Vector3 }; fotoK: { value: T.Color } } }

const cargador = new T.TextureLoader(), puestas = new Map<T.MeshLambertMaterial, Puesta>();
let prendidas = true; // como el relieve (normales.ts): si arranca apagado, no se baja ninguna
const bajadas = new Map<string, { t: T.Texture; k: { value: T.Color } }>();

/** Baja una textura una sola vez, la compartan los materiales que la compartan. */
function bajar(url: string, medio?: string) {
  let b = bajadas.get(url);
  if (!b) {
    const k = { value: new T.Color(1, 1, 1) }, t = cargador.load(url, () => { if (medio) k.value.copy(parejo(t.image as HTMLImageElement, medio)); }, undefined, () => console.warn('falta la textura', url));
    t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; bajadas.set(url, (b = { t, k }));
  }
  return b;
}
/** Cuánto hay que multiplicar una imagen para que su color medio sea `medio`. */
function parejo(im: CanvasImageSource, medio: string) {
  const n = 64, l = document.createElement('canvas'); l.width = l.height = n;
  const x = l.getContext('2d', { willReadFrequently: true })!; x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, n, n);
  return factor(x.getImageData(0, 0, n, n).data, medio);
}
export function factor(px: ArrayLike<number>, medio: string) {
  const s = new T.Color(0, 0, 0), c = new T.Color(), m = new T.Color(medio), n = px.length / 4;
  for (let i = 0; i < px.length; i += 4) s.add(c.setRGB(px[i] / 255, px[i + 1] / 255, px[i + 2] / 255, T.SRGBColorSpace));
  return m.setRGB(...(['r', 'g', 'b'] as const).map((q) => m[q] / Math.max(s[q] / n, 1e-3)) as [number, number, number]);
}

const VERTICE = `
#ifdef FOTO
  { // metros sobre la cara: a lo largo y hacia arriba. En lo horizontal, este y norte
    vec3 t = vec3(normal.z, 0., -normal.x); float l = length(t); t = l < .05 ? vec3(1., 0., 0.) : t / l;
    vFoto = vec2(dot(position, t), l < .05 ? -position.z : dot(position, cross(normal, t)));
  }
#endif`;
const COLOR = `
#ifdef FOTO
  varying vec2 vFoto; uniform sampler2D tFoto, tFotoN; uniform vec3 fotoE, fotoK;
  vec2 fotoA, fotoB, fotoX, fotoY; float fotoM = 0., fotoAbre = 0.;
  void fotoLugar() {
    vec2 u = vFoto * fotoE.xy; fotoX = dFdx(u); fotoY = dFdy(u);
    #ifdef HILADAS
      fotoA = u + vec2(fract(sin(mod(floor(u.y * fotoE.z), 997.) * 12.9898) * 437.585), 0.); // ninguna hilada repite a la de una foto más arriba
    #else
      float k = 4. + 1.7 * sin(vFoto.x * .43 + 1.3 * sin(vFoto.y * .61)) + 1.7 * sin(vFoto.y * .57 + 1.1 * sin(vFoto.x * .29)), i = floor(k); // de a manchas de unos metros, otra parte de la foto
      fotoA = u + sin(vec2(3., 7.) * i) * .5; fotoB = u + sin(vec2(3., 7.) * (i + 1.)) * .5; fotoM = smoothstep(.35, .65, k - i);
    #endif
  }
  vec3 fotoDe(sampler2D t) {
    vec3 c = textureGrad(t, fotoA, fotoX, fotoY).rgb;
    #ifndef HILADAS
    if (fotoM > 0.) c = mix(c, textureGrad(t, fotoB, fotoX, fotoY).rgb, fotoM);
    #endif
    return c;
  }
#endif`;
const PINTAR = `
#ifdef FOTO
  fotoLugar(); vec4 sampledDiffuseColor = vec4(fotoDe(tFoto) * fotoK * (1. + .05 * sin(vFoto.x * .31 + 2. * sin(vFoto.y * .23))), 1.);
  #ifdef ABERTURA
    vec4 abre = texture2D(map, vMapUv); fotoAbre = abre.a;
    sampledDiffuseColor.b = min(sampledDiffuseColor.b, sampledDiffuseColor.r * 1.06); // el celeste es la seña de los vidrios (render.ts): el muro no puede llegar
    sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, abre.rgb, abre.a);
  #endif
  diffuseColor *= sampledDiffuseColor;
#else
  #include <map_fragment>
#endif`;
/** GLSL: la normal del muro, o la de la abertura donde hay una. La usa normales.ts. */
export const NORMAL_FOTO = `
  #ifdef FOTO
    vec3 mapN = fotoDe(tFotoN);
    #ifdef ABERTURA
      vec3 abreN = texture2D(normalMap, vNormalMapUv).xyz;
      if (dFdx(vMapUv.x) * fotoX.x + dFdy(vMapUv.x) * fotoY.x < 0.) abreN.x = 1. - abreN.x; // el módulo y la foto pueden correr en sentidos opuestos
      if (fotoAbre > .5) mapN = abreN;
    #endif
  #else
    vec3 mapN = texture2D(normalMap, vNormalMapUv).xyz;
  #endif`;

/** Le da a un material su foto. No baja nada hasta que se prendan. */
export function darFoto(m: T.MeshLambertMaterial, url: Puesta['url'], simple: string, foto: Foto, abertura?: string) {
  const p: Puesta = { url, simple, foto, abertura, u: { tFoto: { value: null }, tFotoN: { value: null }, fotoE: { value: new T.Vector3(1 / foto.metros[0], 1 / foto.metros[1], foto.hiladas ?? 0) }, fotoK: { value: new T.Color() } } };
  puestas.set(m, p); sombrear(m, p); vestir(m, p);
}
function sombrear(m: T.Material, p: Puesta) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, p.u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n#ifdef FOTO\nvarying vec2 vFoto;\n#endif').replace('#include <begin_vertex>', `#include <begin_vertex>${VERTICE}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>${COLOR}`).replace('#include <map_fragment>', PINTAR)
      .replace('#include <normal_fragment_begin>', `#ifdef FOTO\n${T.ShaderChunk.normal_fragment_begin.replace('vNormalMapUv', 'vFoto')}\n#else\n#include <normal_fragment_begin>\n#endif`);
  };
  m.customProgramCacheKey = () => 'foto';
}
function vestir(m: T.MeshLambertMaterial, p: Puesta) {
  const { FOTO: _, HILADAS: _h, ABERTURA: _a, ...resto } = m.defines ?? {};
  if (prendidas) {
    const f = bajar(p.url(p.foto.archivo), p.foto.medio); p.u.tFoto.value = f.t; p.u.fotoK = f.k;
    m.map = p.abertura ? bajar(p.url(p.abertura)).t : f.t; m.defines = { ...resto, FOTO: '', ...(p.foto.hiladas ? { HILADAS: '' } : {}), ...(p.abertura ? { ABERTURA: '' } : {}) };
  } else { m.map = bajar(p.url(p.simple)).t; m.defines = resto; }
  m.needsUpdate = true;
}
/** Para la copia con relieve de un material (normales.ts): el mismo dibujo, con la normal de la foto. Devuelve de dónde sale y cómo ponérsela. */
export function copiarFoto(de: T.MeshLambertMaterial, a: T.MeshLambertMaterial): { url: string; poner: (t: T.Texture) => void } | null {
  const p = puestas.get(de); if (!p?.foto.relieve) return null;
  a.defines = { ...de.defines }; sombrear(a, p);
  return { url: p.url(p.foto.relieve), poner: (t) => { p.u.tFotoN.value = t; } };
}
/** Prende o apaga las fotos, en cualquier momento. Las texturas que dejan de usarse se sueltan de la placa. */
export function usarFotos(si: boolean) {
  if (si === prendidas) return;
  const antes = new Set([...puestas.keys()].map((m) => m.map)); for (const p of puestas.values()) antes.add(p.u.tFoto.value);
  prendidas = si; puestas.forEach((p, m) => vestir(m, p)); for (const t of antes) t?.dispose();
}
