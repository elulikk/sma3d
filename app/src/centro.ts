import { PATIOS_GLSL } from './patios';
import { PISOS_GLSL, PISOS_U } from './pisos';
import * as T from 'three';
import { marcar } from './dios/dano';
import { seguirArbolado } from './calle';
import { dentroDe } from './relieve';
import { RIPIO } from './ripio';
import { ajustes } from './ajustes';
import { bordesDe, geometriaCanto, geometriaHojas, porCuadros } from './cordones';
import { ASFALTO_U, CORDON, GRANO_GLSL, cantos } from './asfalto';
import { Mapa, RELIEVE_RIPIO, RIPIO_N, darRelieve, shaderConRelieve } from './normales';

/**
 * Piso de un cuadrado (ver chunks.ts). Las ternas son (este, norte, altura) relativas a `origen`.
 * `borde`: la parte de la vereda que da a una calle de tierra, sin cordón ni baldosas; cada cuarto número es qué parte de la subida lleva (0 en la calle, 1 en el lote).
 */
export interface DatosSuelo {
  origen: [number, number];
  veredas: { id: string; eje: [number, number]; desde: [number, number]; v: number[]; borde?: number[]; /** La baldosa que falta en los cuadrados de tierra: se dibuja cuando no hay árboles. */ tapa?: number[]; /** La textura puesta con el editor, en vez de la del catálogo. */ baldosa?: string }[];
  cordon: number[]; pasto: number[]; lote: number[]; cebra: number[]; /** Piso de una plaza tupida: césped de sombra, algo más ralo. */ umbria?: number[];
}
/** texturas/veredas.json: qué piso lleva cada vereda. Se edita a mano (ver texturas/LEEME.md). */
export interface CatalogoVeredas {
  texturas: Record<string, { archivo: string; metros: number; relieve?: string }>;
  veredas: Record<string, string>;
  /** Corrige a mano si una vereda da a la tierra o no; lo aplica herramientas/5_centro.py. */
  bordes?: Record<string, 'tierra' | 'vereda'>;
}

/** Textura que le toca a una vereda; si el catálogo no la nombra o apunta a algo que no existe, la común. */
export const texturaDe = (c: CatalogoVeredas, id: string) => (c.texturas[c.veredas[id]] ? c.veredas[id] : 'comun');

export const ENCIMA = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 };

/** La baldosa común va de un solo tono en todo el pueblo, más oscura que la imagen. El mismo valor usa 11_chunks.py para verla de lejos. */
const TONO_COMUN = [0.69, 0.55, 0.49] as const;

/** Materiales del piso, compartidos por todos los cuadrados: cada textura se baja una sola vez. */
export class MaterialesSuelo {
  readonly capas: Record<'cordon' | 'pasto' | 'lote' | 'cebra' | 'umbria', T.Material>;
  readonly borde: T.Material;
  private pisos = new Map<string, T.Material>();
  /** El canto del cordón y las hojas caídas (cordones.ts). */
  readonly canto = new T.MeshLambertMaterial({ vertexColors: true });
  readonly hojas = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  /** Por dónde va la calle (x, z del mundo): ahí se apoyan las hojas. */
  suelo: (x: number, z: number) => number = () => -Infinity;
  /** Un triángulo de cada uno: para dejar listos sus sombreadores antes de que haga falta el primero. */
  readonly muestra = new T.Group();
  private cargador = new T.TextureLoader();
  constructor(readonly catalogo: CatalogoVeredas, ruido: T.Texture, ripio: T.Texture, private version: string) {
    this.borde = bordeDeTierra(ruido, ripio);
    this.capas = {
      cordon: granulado(ruido, [0.37, 0.37, 0.355], [0.26, 0.26, 0.25], 1.3, 'cordon'),       // hormigón gris gastado
      pasto: granulado(ruido, ...PASTO, 'cesped'),
      lote: granulado(ruido, ...LOTE, 'cesped', true),
      cebra: pintura(ruido), umbria: granulado(ruido, ...UMBRIA, 'cesped'),
    };
    marcar([this.borde, ...Object.values(this.capas), this.canto, this.hojas], 'DANO_SUELO');
    for (const m of [this.canto, this.hojas]) {
      const g = new T.BufferGeometry(); for (const a of ['position', 'normal', 'color']) g.setAttribute(a, new T.BufferAttribute(new Float32Array(9), 3));
      const o = new T.Mesh(g, m); o.receiveShadow = true; this.muestra.add(o);
    }
  }
  vereda(nombre: string) {
    let m = this.pisos.get(nombre);
    if (!m) {
      const map = this.cargador.load(`./texturas/veredas/${this.catalogo.texturas[nombre].archivo}?v=${this.version}`);
      map.wrapS = map.wrapT = T.RepeatWrapping; map.colorSpace = T.SRGBColorSpace; map.anisotropy = 16;
      this.pisos.set(nombre, (m = new T.MeshLambertMaterial({ map, ...ENCIMA }))); marcar(m, 'DANO_SUELO');
      if (nombre === 'comun') (m as T.MeshLambertMaterial).color.setRGB(...TONO_COMUN);
      const { relieve } = this.catalogo.texturas[nombre]; if (relieve) darRelieve(m as T.MeshLambertMaterial, `./texturas/veredas/${relieve}?v=${this.version}`);
    }
    return m;
  }
}

/** Cordón, veredas, pasto y lotes de un cuadrado. */
export class Suelo {
  readonly grupo = new T.Group();
  private olvidar = () => {};
  constructor(private d: DatosSuelo, m: MaterialesSuelo) {
    const porTextura = new Map<string, { pos: number[]; uv: number[] }>(), tapas: typeof porTextura = new Map();
    const tierra: number[] = [], subida: number[] = [];
    for (const v of d.veredas) {
      for (let i = 0; i < (v.borde?.length ?? 0); i += 4) { tierra.push(v.borde![i], v.borde![i + 1], v.borde![i + 2]); subida.push(v.borde![i + 3]); }
      const nombre = v.baldosa && Object.hasOwn(m.catalogo.texturas, v.baldosa) ? v.baldosa : texturaDe(m.catalogo, v.id), { metros } = m.catalogo.texturas[nombre];
      for (const [en, puntos] of [[porTextura, v.v], [tapas, v.tapa ?? []]] as const) {
        if (!puntos.length) continue;
        let l = en.get(nombre); if (!l) en.set(nombre, (l = { pos: [], uv: [] }));
        for (let i = 0; i < puntos.length; i += 3) {
          // La baldosa corre a lo largo de la vereda, medida en metros reales
          const dx = puntos[i] + d.origen[0] - v.desde[0], dy = puntos[i + 1] + d.origen[1] - v.desde[1];
          l.pos.push(puntos[i], puntos[i + 1], puntos[i + 2]);
          l.uv.push((dx * v.eje[0] + dy * v.eje[1]) / metros, (dy * v.eje[0] - dx * v.eje[1]) / metros);
        }
      }
    }
    const baldosas = (de: typeof porTextura, en: T.Group) => {
      for (const [nombre, l] of de) {
        const g = this.geometria(l.pos); g.setAttribute('uv', new T.Float32BufferAttribute(l.uv, 2));
        en.add(new T.Mesh(g, m.vereda(nombre)));
      }
    };
    baldosas(porTextura, this.grupo);
    if (tapas.size) { const g = new T.Group(); g.name = 'tapas'; baldosas(tapas, g); this.grupo.add(g); this.olvidar = seguirArbolado(g, false); }
    if (tierra.length) {
      const g = this.geometria(tierra); g.setAttribute('subida', new T.Float32BufferAttribute(subida, 1));
      this.grupo.add(new T.Mesh(g, m.borde));
    }
    for (const capa of ['cordon', 'pasto', 'lote', 'cebra', 'umbria'] as const) if (d[capa]?.length) {
      const g = this.geometria(d[capa]!); if (capa === 'cordon') g.setAttribute('canto', new T.BufferAttribute(cantos(d.cordon), 4));
      this.grupo.add(new T.Mesh(g, m.capas[capa]));
    }
    this.grupo.traverse((o) => (o.receiveShadow = true));
    if (d.cordon.length) this.grupo.add(cantoYHojas(d, m));
  }

  private geometria(v: number[]) {
    const { origen: [ox, oy] } = this.d, p = new Float32Array(v.length);
    for (let i = 0; i < v.length; i += 3) { p[i] = v[i] + ox; p[i + 1] = v[i + 2]; p[i + 2] = -v[i + 1] - oy; }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.computeVertexNormals();
    return g;
  }

  /** Nombre de la vereda que se está pisando, o null. */
  veredaEn(x: number, z: number): string | null {
    const px = x - this.d.origen[0], py = -z - this.d.origen[1];
    for (const { id, v, borde = [] } of this.d.veredas) for (const [l, n] of [[v, 3], [borde, 4]] as const)
      for (let i = 0; i < l.length; i += n * 3)
        if (dentroDe([[l[i], l[i + 1], l[i + n], l[i + n + 1], l[i + 2 * n], l[i + 2 * n + 1]]], px, py)) return id;
    return null;
  }
  soltar() { this.olvidar(); this.grupo.traverse((o) => { if (o instanceof T.Mesh) o.geometry.dispose(); }); }
}

/** Se arma recién cuando el cuadrado queda cerca (ver `acercar` en normales.ts): lejos no se ve, y así no pesa. */
function cantoYHojas(d: DatosSuelo, m: MaterialesSuelo) {
  const g = new T.Group(); g.visible = false; g.userData.soloCerca = true;
  g.userData.armar = () => {
    const mas = ajustes.preajuste === 'superultra', dedo = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches, densidad = mas ? 8 : dedo ? 3 : 5;
    for (const q of porCuadros(bordesDe(d.cordon, d.origen))) {
      for (const [geo, material, hasta, sombra] of [[geometriaCanto(q.bordes), m.canto, dedo ? 40 : 60, mas], [geometriaHojas(q.bordes, densidad, m.suelo), m.hojas, mas ? 60 : dedo ? 25 : 38, false]] as const) {
        const o = new T.Mesh(geo.translate(-q.x, -q.y, -q.z), material), lod = new T.LOD(); o.receiveShadow = true; o.castShadow = sombra;
        lod.position.set(q.x, q.y, q.z); lod.addLevel(o, 0); lod.addLevel(new T.Object3D(), hasta + 17); g.add(lod); // 17: del medio del cuadro a su esquina
      }
    }
  };
  return g;
}

/** Donde llega una senda peatonal el cordón baja en rampa: metros hacia adentro, parte del alto que queda en el filo, y por número de manzana esos tramos del contorno. */
export interface Rampas { fondo: number; filo: number; lineas: Record<string, number[][]> }

/** Contorno de todas las manzanas. Va siempre cargado: de acá sale la altura del piso de árboles, carteles y jugador. */
export class Manzanas {
  private cajas: { m: number[]; tierra?: number[][]; rampas?: number[][]; x0: number; y0: number; x1: number; y1: number }[];
  /** `tierra`: por número de manzana, las líneas de su contorno que dan a una calle de tierra; ahí no hay cordón y el piso sube de a poco en `borde` metros. */
  constructor(manzanas: number[][], private alto: number, tierra: Record<string, number[][]> = {}, private borde = 1, private rampas?: Rampas) {
    this.cajas = manzanas.map((m, i) => ({ m, tierra: tierra[i], rampas: rampas?.lineas[i], ...cajaDe(m) }));
  }
  /** Cuánto se levanta el piso en un punto: el alto del cordón arriba de una manzana, menos cerca de una calle de tierra y en las rampas. */
  escalon(x: number, z: number): number {
    const y = -z;
    for (const c of this.cajas) if (x > c.x0 && x < c.x1 && y > c.y0 && y < c.y1 && dentroDe([c.m], x, y)) {
      let parte = c.tierra ? Math.min(1, lejania(c.tierra, x, y) / this.borde) : 1;
      if (c.rampas) { const { fondo, filo } = this.rampas!; parte = Math.min(parte, filo + (1 - filo) * Math.min(1, lejania(c.rampas, x, y) / fondo)); }
      return this.alto * parte;
    }
    return 0;
  }
}

/** Metros de un punto a la más cercana de varias líneas de pares (este, norte). */
export function lejania(lineas: number[][], x: number, y: number) {
  let d = Infinity;
  for (const l of lineas) for (let i = 0; i + 3 < l.length; i += 2) {
    const dx = l[i + 2] - l[i], dy = l[i + 3] - l[i + 1], t = Math.max(0, Math.min(1, ((x - l[i]) * dx + (y - l[i + 1]) * dy) / (dx * dx + dy * dy || 1)));
    d = Math.min(d, Math.hypot(l[i] + dx * t - x, l[i + 1] + dy * t - y));
  }
  return d;
}

/** Límites de un anillo de pares (este, norte). */
export function cajaDe(a: number[]) {
  const c = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (let i = 0; i < a.length; i += 2) { c.x0 = Math.min(c.x0, a[i]); c.x1 = Math.max(c.x1, a[i]); c.y0 = Math.min(c.y0, a[i + 1]); c.y1 = Math.max(c.y1, a[i + 1]); }
  return c;
}

/** Los dos tonos y los metros del ruido. Los usa también pasto.ts, para que las matas salgan del color del piso. */
export type Terna = [number[], number[], number];
export const PASTO: Terna = [[0.135, 0.175, 0.06], [0.07, 0.1, 0.03], 2.1];
export const LOTE: Terna = [[0.2, 0.19, 0.1], [0.1, 0.125, 0.045], 3.3];
export const UMBRIA: Terna = [[0.12, 0.155, 0.052], [0.062, 0.087, 0.028], 2.7]; // césped de sombra: poco más oscuro que PASTO, o el paño se ve recortado
/** Briznas vistas de arriba, en grises (herramientas/textura_cesped.py): el piso se ve de pasto aunque las matas no estén. Va con el ajuste de relieve. */
export const CESPED = new Mapa('cesped.webp');
/** GLSL: manchones más claros, más oscuros y medio secos. La misma cuenta en el piso y en las matas. */
export const MANCHONES = `
  vec3 manchones(vec3 c, vec2 p, float cuanto) {
    vec3 a = texture2D(tRui, p / 3.1).rgb, b = texture2D(tRui, p.yx / 23.).rgb;
    c *= 1. + ((a.r - .5) * .9 + (b.g - .5) * .7) * cuanto;
    return mix(c, dot(c, vec3(.35, .5, .15)) * vec3(1.5, 1.2, .55), smoothstep(.52, .8, a.b * .45 + b.r * .55) * .55 * cuanto);
  }`;
const vec = (c: number[]) => `vec3(${c.map((v) => v.toFixed(3)).join(',')})`;

/** Del ripio de la calle al pasto del lote, sin una línea que los separe. */
function bordeDeTierra(ruido: T.Texture, ripio: T.Texture) {
  const m = shaderConRelieve(new T.MeshLambertMaterial(ENCIMA)), [a, b, metros] = LOTE;
  m.onBeforeCompile = (s) => {
    s.uniforms.tRui = { value: ruido }; s.uniforms.tRip = { value: ripio }; s.uniforms.tRipN = RIPIO_N.textura; s.uniforms.cuantoN = RIPIO_N.cuanto;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float subida; varying float vSubida; varying vec3 vMundo;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMundo = position; vSubida = subida;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vMundo; varying float vSubida; uniform sampler2D tRui;\n${RIPIO}${RELIEVE_RIPIO}`)
      .replace('#include <map_fragment>', `
        float dist = distance(vMundo, cameraPosition), fino = 1. - smoothstep(30., 160., dist);
        vec3 g1 = texture2D(tRui, vMundo.xz / 7.3).rgb, g2 = texture2D(tRui, vMundo.zx / 61.).rgb, g3 = texture2D(tRui, vMundo.xz / 1.7).rgb;
        float g = mix(.5, texture2D(tRui, vMundo.xz / ${metros.toFixed(2)}).r, fino) * .5 + texture2D(tRui, vMundo.zx / ${(metros * 11).toFixed(2)}).g * .5;
        vec3 pasto = mix(${vec(b)}, ${vec(a)}, smoothstep(.25, .75, g));
        float corte = vSubida + ((g1.r - .5) * 1.3 + (g3.g - .5) * .9 + (g2.r - .5) * .8) * min(1., vSubida * 5.) * mix(.4, 1., fino); // arranca igual que la calle
        diffuseColor.rgb = mix(ripio(vMundo.xz, dist, g1.g * .5 + g2.b * .5, 0.), pasto, smoothstep(.22, .5, corte));`)
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(torcer(vec3(0., 1., 0.), vMundo.xz, dist, 3., 1. - smoothstep(.22, .5, corte)) - vec3(0., 1., 0.), 0.)).xyz);');
  };
  return m;
}

/** Color entre dos tonos, mezclados con el ruido en metros del mundo. El promedio de los dos se usa de lejos (11_chunks.py). */
function granulado(ruido: T.Texture, a: number[], b: number[], metros: number, que: 'cordon' | 'cesped', patio = false) {
  const cordon = que === 'cordon';
  const m = shaderConRelieve(new T.MeshLambertMaterial(ENCIMA));
  m.onBeforeCompile = (s) => {
    s.uniforms.tRui = { value: ruido };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMundo = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo; uniform sampler2D tRui;')
      .replace('#include <map_fragment>', `
        float fino = 1. - smoothstep(30., 160., distance(vMundo, cameraPosition)); // de lejos se notaría la repetición
        float g = mix(.5, texture2D(tRui, vMundo.xz / ${metros.toFixed(2)}).r, fino) * .5 + texture2D(tRui, vMundo.zx / ${(metros * 11).toFixed(2)}).g * .5;
        diffuseColor.rgb = mix(${vec(b)}, ${vec(a)}, smoothstep(.25, .75, g));`);
    if (!cordon) {
      Object.assign(s.uniforms, { tCesped: CESPED.textura, cuantoC: CESPED.cuanto }, PISOS_U);
      s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform sampler2D tCesped; uniform float cuantoC; ${PISOS_GLSL} ${MANCHONES}${patio ? PATIOS_GLSL : ''}\nvoid main() {`)
        .replace('#include <color_fragment>', `
          diffuseColor.rgb = manchones(diffuseColor.rgb, vMundo.xz, fino); vec3 pisoN = vec3(0., 1., 0.);
          #ifdef CON_RELIEVE
          if (cuantoC > 0.) diffuseColor.rgb *= mix(1., texture2D(tCesped, vMundo.xz / 1.5).r * 2., .85 - .45 * cuantoP);
          piso(0, diffuseColor.rgb, pisoN, vMundo.xz, distance(vMundo, cameraPosition), 2.3, .55, 1.);
          #endif
          ${patio ? 'diffuseColor.rgb = patios(diffuseColor.rgb, vec2(vMundo.x, -vMundo.z), fino, texture2D(tRui, vMundo.xz / 1.3).r, texture2D(tRui, vMundo.zx / 27.).g);' : ''}
          #include <color_fragment>`)
        .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(pisoN - vec3(0., 1., 0.), 0.)).xyz);');
      return;
    }
    Object.assign(s.uniforms, ASFALTO_U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n#ifdef CON_RELIEVE\nattribute vec4 canto; varying vec4 vCanto;\n#endif').replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef CON_RELIEVE\nvCanto = canto;\n#endif');
    s.fragmentShader = s.fragmentShader.replace('void main() {', `${CORDON}\nvoid main() {`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n#ifdef CON_RELIEVE\ncordon(diffuseColor.rgb, vMundo, distance(vMundo, cameraPosition), texture2D(tRui, vMundo.xz / 1.7 + vMundo.y).rgb);\n#endif')
      .replace('#include <normal_fragment_maps>', '#ifdef CON_RELIEVE\nnormal = normalize(normal + (viewMatrix * vec4(desvioN, 0.)).xyz);\n#endif');
  };
  m.customProgramCacheKey = () => `granulado${a}${b}${metros}${patio}`;
  return m;
}

/** Pintura de las sendas peatonales. Con relieve, gastada: el asfalto asoma entre las piedritas y donde más se pisa. */
function pintura(ruido: T.Texture) {
  const m = shaderConRelieve(new T.MeshLambertMaterial({ color: 0xcfcfc8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, ASFALTO_U, { tRui: { value: ruido } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMundo = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vMundo; uniform sampler2D tRui; ${GRANO_GLSL}`)
      .replace('#include <map_fragment>', `
        #ifdef CON_RELIEVE
        vec2 u = vMundo.xz / 2.; vec3 t = granoDe(u, dFdx(u), dFdy(u)), g1 = texture2D(tRui, vMundo.xz / 7.3).rgb, g3 = texture2D(tRui, vMundo.xz / 1.7).rgb;
        float queda = smoothstep(.2, .5, t.z * .55 + (g1.b - .5) * 1.1 + (g3.r - .5) * .9), k = cuantoA * (1. - smoothstep(25., 70., distance(vMundo, cameraPosition)));
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.135, .135, .14) * t.z, diffuseColor.rgb * (.62 + .3 * t.z), .2 + .8 * queda), k);
        #endif`)
      .replace('#include <normal_fragment_maps>', '#ifdef CON_RELIEVE\nnormal = normalize(normal + (viewMatrix * vec4(t.x, 0., t.y, 0.)).xyz * k * .45);\n#endif');
  };
  return m;
}
