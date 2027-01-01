import * as T from 'three';
import { FOTO_GLSL, FOTO_U } from './fotoSuelo';
import { marcar } from './dios/dano';
import type { Relieve } from './relieve';
import { CaminosMalla } from './caminosMalla';
import { RampasMalla } from './rampasMalla';
import { HORMIGON } from './calles';
import { TIERRA, type Vias } from './vias';
import { RIPIO } from './ripio';
import { ASFALTO, ASFALTO_U } from './asfalto';
import { celda } from './pedregal';
import { MANTO, MANTO_GLSL, MANTO_SUELO, conManto } from './manto';
import { RELIEVE_RIPIO, shaderConRelieve } from './normales';
import { PISOS_GLSL, PISOS_U } from './pisos';

const CELDAS = 50; // 1 km por bloque
const PASOS = [1, 2, 5, 10];
const DISTANCIAS = [2200, 4500, 9000, Infinity];
const JUNTA = 4; // de lejos, los bloques van de a 4 × 4 en una sola malla: menos llamadas de dibujo
const ORDEN = 5; // el suelo se pinta después de lo que tiene encima: lo tapado no se calcula

/** Bloques de 1 km que se dibujan con más o menos triángulos según la distancia. */
export class Terreno {
  readonly grupo = new T.Group();
  readonly material: T.MeshLambertMaterial;
  /** Lo que rodea al mapa mientras no está la cordillera (cordillera.ts). */ readonly borde: T.Mesh;
  private bloques: { malla: T.Mesh; geos: (T.BufferGeometry | undefined)[]; i: number; j: number; x: number; z: number; y: number; nivel: number; roto?: boolean; calado?: T.BufferAttribute }[] = [];
  private juntas: { malla: T.Mesh; geos: (T.BufferGeometry | undefined)[]; i: number; j: number; bloques: Terreno['bloques']; nivel: number }[] = [];
  private indices = new Map<number, T.BufferAttribute>();
  /** Lo que cortan los caminos en la ladera, de cerca. */
  readonly caminos: CaminosMalla;
  /** Las rampas de los puentes de calle. */
  readonly rampas: RampasMalla;

  constructor(private r: Relieve, satelite: T.Texture, vias: Vias, ripio: T.Texture) {
    this.material = crearMaterial(r, satelite, vias, ripio); marcar(this.material, 'DANO_SUELO');
    this.caminos = new CaminosMalla(r, this.material, (i, j) => { const b = this.bloques.find((b) => i >= b.i && i < b.i + CELDAS && j >= b.j && j < b.j + CELDAS); if (b) b.roto = true; });
    this.rampas = new RampasMalla(r, this.material); this.grupo.add(this.caminos.grupo, this.rampas.grupo);
    const q = (r.n - 1) / CELDAS, km = CELDAS * r.paso;
    for (let j = 0; j < q; j++) for (let i = 0; i < q; i++) {
      const malla = new T.Mesh(undefined, this.material); malla.receiveShadow = true;
      const x = r.x0 + (i + 0.5) * km, z = r.z0 + (j + 0.5) * km;
      this.bloques.push({ malla, geos: [], i: i * CELDAS, j: j * CELDAS, x, z, y: r.base(x, z), nivel: -1 });
      malla.matrixAutoUpdate = false; malla.renderOrder = ORDEN; this.grupo.add(malla);
    }
    for (let j = 0; j + JUNTA <= q; j += JUNTA) for (let i = 0; i + JUNTA <= q; i += JUNTA) {
      const malla = new T.Mesh(undefined, this.material); malla.receiveShadow = true; malla.matrixAutoUpdate = malla.visible = false; malla.renderOrder = ORDEN; this.grupo.add(malla);
      const adentro = (b: { i: number; j: number }) => { const c = b.i / CELDAS - i, f = b.j / CELDAS - j; return c >= 0 && c < JUNTA && f >= 0 && f < JUNTA; };
      this.juntas.push({ malla, geos: [], i: i * CELDAS, j: j * CELDAS, bloques: this.bloques.filter(adentro), nivel: -1 });
    }
    this.grupo.add((this.borde = this.faldon()));
  }

  actualizar(cam: T.Vector3) {
    this.caminos.actualizar(cam); this.rampas.actualizar(cam);
    for (const g of this.juntas) {
      const d = Math.min(...g.bloques.map((b) => Math.hypot(cam.x - b.x, cam.y - b.y, cam.z - b.z))), pasa = (k: number) => d > DISTANCIAS[k] * (g.nivel > k ? 1 : 1.08);
      const k = pasa(2) ? 3 : pasa(1) ? 2 : -1; // el detalle que le toca al bloque más cercano de los que junta
      if (k === g.nivel) continue;
      g.nivel = k; g.malla.visible = k >= 0; for (const b of g.bloques) b.malla.visible = k < 0;
      if (k >= 0) g.malla.geometry = g.geos[k] ??= this.geometria(g.i, g.j, k, CELDAS * JUNTA);
    }
    for (const b of this.bloques) {
      if (b.nivel >= 0 && !b.malla.visible) continue;
      const d = Math.hypot(cam.x - b.x, cam.y - b.y, cam.z - b.z);
      let k = DISTANCIAS.findIndex((m) => d < m);
      if (b.nivel >= 0 && k > b.nivel && d < DISTANCIAS[b.nivel] * 1.08) k = b.nivel; // evita ir y venir en el límite
      if (k !== b.nivel) { b.nivel = k; b.malla.geometry = b.geos[k] ??= this.geometria(b.i, b.j, k); }
      if (b.roto && k === 0) { b.roto = false; this.calar(b); }
    }
  }

  /** Saca del bloque las celdas que dibuja `caminos`, con más detalle. */
  private calar(b: Terreno['bloques'][number]) {
    const entero = this.indices.get(CELDAS)!, g = b.geos[0]!, v = entero.array, s = (b.calado ??= new T.BufferAttribute(new Uint16Array(v.length), 1).setUsage(T.DynamicDrawUsage)), d = s.array;
    let o = 0, q = 0;
    for (let j = 0; j < CELDAS; j++) for (let i = 0; i < CELDAS; i++, q += 6) if (!this.caminos.tapa(b.i + i, b.j + j)) for (let k = 0; k < 6; k++) d[o++] = v[q + k];
    const hay = o < q; for (; q < v.length; q++) d[o++] = v[q]; // las polleras quedan
    if (hay) { s.needsUpdate = true; g.setIndex(s); g.setDrawRange(0, o); } else { g.setIndex(entero); g.setDrawRange(0, Infinity); }
  }

  private geometria(i0: number, j0: number, nivel: number, celdas = CELDAS) {
    const { r } = this, p = PASOS[nivel], c = celdas / p, n = c + 1;
    const pos = new Float32Array((n * n + 4 * n) * 3);
    let o = 0;
    const poner = (i: number, j: number, baja: number) => {
      const gi = i0 + i * p, gj = j0 + j * p;
      pos[o++] = r.x0 + gi * r.paso; pos[o++] = r.h[gj * r.n + gi] - baja; pos[o++] = r.z0 + gj * r.paso;
    };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) poner(i, j, 0);
    const pollera = 12 * p; // tapa las rendijas entre bloques de distinto detalle
    for (let k = 0; k < n; k++) poner(k, 0, pollera);
    for (let k = 0; k < n; k++) poner(k, c, pollera);
    for (let k = 0; k < n; k++) poner(0, k, pollera);
    for (let k = 0; k < n; k++) poner(c, k, pollera);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    let i = this.indices.get(c); if (!i) this.indices.set(c, (i = indice(c))); g.setIndex(i);
    g.computeBoundingSphere();
    return g;
  }

  /** Extiende el borde del mapa hacia afuera, para que volando no se vea un corte. */
  private faldon() {
    const { r } = this, m = r.n - 1, pos: number[] = [], idx: number[] = [], lejos = 30000;
    const cx = r.x0 + r.lado / 2, cz = r.z0 + r.lado / 2;
    const borde: [number, number][] = [];
    for (let k = 0; k < m; k += 10) borde.push([k, 0]);
    for (let k = 0; k < m; k += 10) borde.push([m, k]);
    for (let k = m; k > 0; k -= 10) borde.push([k, m]);
    for (let k = m; k > 0; k -= 10) borde.push([0, k]);
    for (const [i, j] of borde) {
      const x = r.x0 + i * r.paso, z = r.z0 + j * r.paso, y = r.h[j * r.n + i], f = 1 + lejos / r.lado * 2;
      pos.push(x, y, z, cx + (x - cx) * f, 900 + (y - 900) * 0.4, cz + (z - cz) * f);
    }
    const t = borde.length;
    for (let k = 0; k < t; k++) { const a = k * 2, b = ((k + 1) % t) * 2; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const malla = new T.Mesh(g, new T.MeshLambertMaterial({ color: 0x7f9088, side: T.DoubleSide }));
    malla.matrixAutoUpdate = false; malla.renderOrder = ORDEN; marcar(malla.material, 'DANO_SUELO');
    return malla;
  }
}

function indice(c: number): T.BufferAttribute {
  const n = c + 1, v: number[] = [];
  for (let j = 0; j < c; j++) for (let i = 0; i < c; i++) {
    const a = j * n + i;
    v.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
  }
  const lados: [(k: number) => number, boolean][] = [[(k) => k, true], [(k) => c * n + k, false], [(k) => k * n, false], [(k) => k * n + c, true]];
  lados.forEach(([borde, giro], l) => {
    const s = n * n + l * n;
    for (let k = 0; k < c; k++) {
      const a = borde(k), b = borde(k + 1), d = s + k, e = s + k + 1;
      giro ? v.push(a, b, d, b, e, d) : v.push(a, d, b, b, d, e);
    }
  });
  return new T.BufferAttribute(new Uint16Array(v), 1);
}

function texturaNormales(r: Relieve) {
  const { n, h, paso } = r, d = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i, x = Math.max(1, Math.min(n - 2, i)), y = Math.max(1, Math.min(n - 2, j)), q = y * n + x;
    const nx = -(h[q + 1] - h[q - 1]) / (2 * paso), nz = -(h[q + n] - h[q - n]) / (2 * paso), s = 1 / Math.hypot(nx, 1, nz);
    d[k * 4] = (nx * s * 0.5 + 0.5) * 255; d[k * 4 + 1] = s * 255; d[k * 4 + 2] = (nz * s * 0.5 + 0.5) * 255; d[k * 4 + 3] = celda(r.x0 + i * paso, r.z0 + j * paso);
  }
  const t = new T.DataTexture(d, n, n);
  t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

/** Grano que se repite sin costura: da textura al suelo de cerca, donde el satélite (10 m) no llega. */
export function texturaRuido(px = 256) {
  const d = new Uint8Array(px * px * 4);
  let semilla = 7;
  const azar = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647);
  for (let canal = 0; canal < 3; canal++) {
    const suma = new Float32Array(px * px);
    for (let f = 8, amp = 1; f <= px / 2; f *= 2, amp *= 0.62) {
      const g = Float32Array.from({ length: f * f }, azar), e = f / px;
      for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) {
        const u = x * e, v = y * e, i = u | 0, j = v | 0, i1 = (i + 1) % f, j1 = (j + 1) % f;
        const a = (u - i) ** 2 * (3 - 2 * (u - i)), b = (v - j) ** 2 * (3 - 2 * (v - j));
        suma[y * px + x] += amp * ((g[j * f + i] * (1 - a) + g[j * f + i1] * a) * (1 - b) + (g[j1 * f + i] * (1 - a) + g[j1 * f + i1] * a) * b - 0.5);
      }
    }
    for (let k = 0; k < px * px; k++) d[k * 4 + canal] = Math.max(0, Math.min(255, 128 + suma[k] * 130));
  }
  for (let k = 3; k < d.length; k += 4) d[k] = 255;
  const t = new T.DataTexture(d, px, px);
  t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}

/** La normal del ripio sale de las capas de pisos.ts: acá no entra una textura más. */
const RELIEVE_PISOS = RELIEVE_RIPIO.replace('uniform sampler2D tRipN; uniform float cuantoN;', '').replace('cuantoN', 'cuantoP').replace('textureGrad(tRipN, u, dx, dy)', 'textureGrad(tPisos, vec3(u, 0.), dx, dy)');

function crearMaterial(r: Relieve, satelite: T.Texture, vias: Vias, ripio: T.Texture) {
  const m = shaderConRelieve(new T.MeshLambertMaterial());
  const tNor = { value: texturaNormales(r) }, tRui = { value: texturaRuido() }; // afuera: el sombreador se vuelve a armar al cambiar ajustes
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, MANTO, {
      tSat: { value: satelite }, tNor, tRui, tRip: { value: ripio }, ...PISOS_U, ...ASFALTO_U, ...FOTO_U,
      tV0: { value: vias.lejos.textura }, tV1: { value: vias.medio.textura }, tV2: { value: vias.cerca.textura },
      v1: { value: vias.medio.caja }, v2: { value: vias.cerca.caja },
      zona: { value: new T.Vector4(r.x0, r.z0, r.lado, r.n) },
    });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMundo; attribute vec4 corte; varying vec4 vCorte;') // sin ese atributo vale (0, 0, 0, 1): sin corte
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.,1.,0.);')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMundo = position; vCorte = corte;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vMundo; varying vec4 vCorte;
        uniform sampler2D tSat, tNor, tRui, tV0, tV1, tV2;
        uniform vec3 v1, v2; uniform vec4 zona;
        ${RIPIO}${PISOS_GLSL}${RELIEVE_PISOS}${ASFALTO}
        ${MANTO_GLSL}${FOTO_GLSL}
        // Cuánto pesa una ventana: 1 adentro, se apaga llegando al borde
        float peso(vec2 u){ vec2 d = min(u, 1. - u); return smoothstep(0., .06, min(d.x, d.y)); }`)
      .replace('#include <map_fragment>', `
        vec2 uvZ = (vMundo.xz - zona.xy) / zona.z;
        float dist = distance(vMundo, cameraPosition);
        vec2 uvN = (uvZ * (zona.w - 1.) + .5) / zona.w;
        vec3 nMundo = texture2D(tNor, uvN).xyz * vec3(2., 1., 2.) - vec3(1., 0., 1.);
        vec3 nCorte = vec3(vCorte.x, 0., vCorte.z); nCorte.y = sqrt(max(.01, 1. - dot(nCorte, nCorte)));
        bool rampa = vCorte.w < -.05; // el suelo levantado de un puente (ver rampasMalla.ts)
        nMundo = normalize(mix(nCorte, nMundo, max(0., vCorte.w))); // en el talud y la calzada, la de los triángulos chicos (ver caminosMalla.ts)
        vec3 suelo = texture2D(tSat, uvZ).rgb;
        suelo = suelo * 1.5 / (1. + suelo * 1.5) + .01; // levanta el bosque sin quemar lo claro
        suelo = mix(vec3(dot(suelo, vec3(.3, .5, .2))), suelo, .68) * vec3(1., .96, .97); // bosque oliva apagado, no verde brillante
        vec3 lejano = suelo; // para el manto de copas
        float cerca = 1. - smoothstep(60., 900., dist);
        vec3 g1 = texture2D(tRui, vMundo.xz / 7.3).rgb, g2 = texture2D(tRui, vMundo.zx / 61.).rgb, g3 = texture2D(tRui, vMundo.xz / 1.7).rgb;
        float grano = (g1.r - .5) * 1.1 * (1. - smoothstep(30., 160., dist)) + (g2.g - .5) * .8 + (g3.b - .5) * 1.0 * (1. - smoothstep(8., 60., dist));
        suelo *= 1. + grano * cerca;
        // Techos y suelo pelado salen casi blancos en el satélite: de cerca, y abajo de donde hay nieve, van a tono de tierra
        float claro = smoothstep(.2, .42, dot(suelo, vec3(.3, .5, .2))) * cerca * (1. - smoothstep(1000., 1200., vMundo.y));
        suelo = mix(suelo, vec3(.23, .2, .135) * (.75 + g1.g * .5), claro * .85);
        // Y las sombras de los árboles, que en el satélite salen negras, a tono de pasto
        float negro = (1. - smoothstep(.02, .1, dot(suelo, vec3(.3, .5, .2)))) * (1. - smoothstep(30., 260., dist));
        suelo = mix(suelo, vec3(.095, .105, .05) * (.7 + g1.b * .6), negro * .85);
        // En el pueblo y alrededores, la foto que se ve en Unreal: sin los retoques de arriba, solo el grano de cerca
        vec4 foto = fotoSuelo(vMundo.xz);
        suelo = mix(suelo, foto.rgb * (1. + grano * cerca * .5), foto.a); lejano = mix(lejano, foto.rgb, foto.a);
        // Laderas empinadas: asoma la roca
        float roca = smoothstep(.72, .55, nMundo.y) * smoothstep(.35, .65, g2.b * .6 + g1.g * .4) * cerca;
        suelo = mix(suelo, vec3(.19, .18, .165) * (.7 + g1.b * .6), roca * .7);

        vec3 nPelada = nMundo;
        ${MANTO_SUELO}
        // En la montaña, donde no hay árboles es piedra (ver pedregal.ts): tapa el pasto, la tierra y el manto de copas. Los caminos se pintan después
        float pd = texture2D(tNor, uvN).a;
        float pedregal = smoothstep(.22, .44, pd + (g2.r - .5) * .2 + (g1.g - .5) * .14 * cerca); // el borde, irregular
        // Vetas y chorreaduras que bajan torcidas por la piedra, miradas de costado
        float u = (abs(nPelada.x) > abs(nPelada.z) ? vMundo.z : vMundo.x) + vMundo.y * .45;
        vec3 r1 = texture2D(tRui, vMundo.xz / 233.).rgb, r2 = texture2D(tRui, vec2(u / 190., vMundo.y / 1100.)).rgb, r3 = texture2D(tRui, vec2(u / 43. + .5, vMundo.y / 310.)).rgb, r4 = texture2D(tRui, vec2(u / 13., vMundo.y / 26.)).rgb, r5 = texture2D(tRui, vec2(u / 4.3, vMundo.y / 4.3)).rgb;
        float parado = smoothstep(.88, .6, nPelada.y);
        vec3 roqueda = mix(vec3(.15, .143, .132), vec3(.243, .208, .168), smoothstep(.3, .7, r1.g)) * (.55 + .9 * r1.r);
        roqueda *= 1. + parado * (.7 * smoothstep(.52, .8, r3.b) - .68 * smoothstep(.45, .7, r2.g) + (r4.r - .5) * .9 * (1. - smoothstep(600., 2500., dist)));
        roqueda *= 1. + grano * .7 * cerca;
        roqueda *= 1. + parado * ((r5.g - .5) * .8 * (1. - smoothstep(120., 500., dist)) + (r4.b - .5) * .7 * (1. - smoothstep(500., 1800., dist))); // grano sin estirar: de cerca no queda como pintada
        float nieve = smoothstep(.34, .55, dot(lejano, vec3(.3, .5, .2))) * smoothstep(1350., 1650., vMundo.y);
        pedregal *= 1. - nieve;
        suelo = mix(suelo, roqueda, pedregal * .95);
        // A ras pero con relieve: lomos, escalones y grietas que solo cambian la luz
        vec3 b1 = texture2D(tRui, vMundo.xz / 67. + .21).rgb, b2 = texture2D(tRui, vMundo.xz / 19. + .63).rgb;
        vec2 lomo = (b1.rg - .5) * .9 + (b2.rg - .5) * .8 * (1. - smoothstep(250., 1100., dist)) + (g1.rg - .5) * .7 * (1. - smoothstep(40., 220., dist));
        float grieta = (1. - smoothstep(.0, .05, abs(b1.b - .5))) * (1. - smoothstep(150., 900., dist));
        suelo *= 1. - .3 * grieta * pedregal;
        nMundo = normalize(mix(nMundo, nPelada + vec3(r3.r - .5, 0., r2.b - .5) * (.3 + .7 * parado) + vec3(lomo.x, 0., lomo.y), pedregal));
        // Talud de un camino: arriba tierra cavada, con piedra donde quedó más parado; abajo relleno suelto, que el pasto va tapando
        float pelado = abs(vCorte.y);
        if (pelado > .01) {
          // Se mira de costado, o en lo parado el grano saldría estirado. El nivel va a mano: adentro de un if no hay derivadas
          float nivel = log2(max(1., dist * .18)), parado = smoothstep(.93, .8, nMundo.y), giro = smoothstep(.35, .65, abs(nMundo.x) / (abs(nMundo.x) + abs(nMundo.z) + .001));
          #define COSTADO(k, n) mix(textureLod(tRui, vMundo.xy / k, n).rgb, textureLod(tRui, vMundo.zy / k, n).rgb, giro)
          vec3 c1 = mix(g3, COSTADO(1.3, nivel + .8), parado), c2 = mix(g1, COSTADO(6.7, max(0., nivel - 1.6)), parado);
          float vetas = textureLod(tRui, vec2((vMundo.x + vMundo.z) / 41., vMundo.y / 5.3), max(0., nivel - 1.)).g;
          vec3 tierraT = mix(vec3(.17, .118, .07), vec3(.235, .18, .12), vetas) * (.2 + c2.r * .6 + c1.g * 1.);
          vec3 piedraT = mix(vec3(.1, .095, .085), vec3(.22, .205, .18), smoothstep(.25, .75, vetas * .5 + c2.b * .5)) * (.1 + c2.g * .8 + c1.r * 1.05);
          tierraT = mix(tierraT, piedraT, smoothstep(.86, .72, nMundo.y + (c2.r - .5) * .2) * step(0., vCorte.y));
          float tapa = vCorte.y > 0. ? pelado : pelado * (.55 + .45 * smoothstep(.4, .6, g1.b * .5 + g2.g * .5));
          suelo = mix(suelo, tierraT, smoothstep(.12, .62, tapa + (g1.g - .5) * .5 * (1. - tapa)));
        }
        vec3 via = texture2D(tV0, uvZ).rgb;
        vec2 u1 = (vMundo.xz - v1.xy) / v1.z, u2 = (vMundo.xz - v2.xy) / v2.z;
        via = mix(via, texture2D(tV1, u1).rgb, peso(u1));
        via = mix(via, texture2D(tV2, u2).rgb, peso(u2));
        float cordon = smoothstep(.8, .84, via.r) * (1. - smoothstep(.93, .99, via.r)); via.r = mix(via.r, 1., cordon); // la marca del cordón (calles.ts)
        float hueco = min(via.g, via.b);
        if (hueco > .5) { // cauce hundido; en rojo, el tablero de un puente: el terreno común se saca igual, y el levantado va en paños de hormigón
          if (!rampa || via.r < .5) discard;
          float panos = clamp((-vCorte.w - .1) / .85, 0., .999) * 180., cruzados = step(90., panos);
          via = vec3(1., mix(${HORMIGON.verde[0].toFixed(2)}, ${HORMIGON.verde[1].toFixed(2)}, cruzados), .25 + clamp(panos - cruzados * 90. - 45., -40., 40.) / 180.); hueco = 0.;
        }
        float gris = smoothstep(.08, .17, hueco / max(1. - via.r, .15)); // banquina de ruta (calles.ts)
        // Donde se junta con el asfalto, la mezcla de los dos colores: abajo va ripio entero, o asomaría el pasto
        bool junta = via.r > .02 && via.r < .97 && abs(via.g - .9 * (1. - via.r)) < .12 && abs(via.b - .2 * (1. - via.r)) < .04;
        if (!(via.r > .5 && via.g > .55)) via.gb -= hueco; // en el hormigón, verde y azul dicen para qué lado van los paños
        vec3 calle = via; via.gb *= 1. - smoothstep(.3, .8, via.r); // sobre el asfalto, verde y azul dicen cómo está gastado
        float rugoso = 1. + grano * .35 * cerca;
        float visible = mix(1., .55, smoothstep(1500., 9000., dist));
        suelo = mix(suelo, vec3(.055, .11, .12) * rugoso, via.b * .85 * visible);
        // Tierra: de cerca el borde se recorta irregular, con pasto que se mete (ver vias.ts)
        float tierra = min(1., via.g / ${TIERRA.toFixed(2)}), fina = peso(u2) * (1. - smoothstep(60., 200., dist));
        float corte = tierra + ((g1.r - .5) * 1.1 + (g3.g - .5) * .9) * 4. * tierra * (1. - tierra);
        tierra = mix(tierra, smoothstep(.4, .6, corte), fina); if (junta) { tierra = 1.; gris = 1.; }
        float huella = smoothstep(${(TIERRA + 0.03).toFixed(2)}, .97, via.g) * smoothstep(.2, .5, g1.b * .6 + g2.r * .4) * fina;
        vec3 piedritas = ripio(vMundo.xz, dist, g1.g * .5 + g2.b * .5, huella);
        piedritas = mix(piedritas, vec3(.8, .8, .815) * dot(piedritas, vec3(.4, .5, .2)), gris * .85);
        suelo = mix(suelo, piedritas, tierra * mix(.85, 1., fina) * visible);
        // Calles de hormigón (calles.ts): paños de 4 x 3,5 m a lo largo de cada una, cada uno con su tono, y las juntas
        float hormigon = smoothstep(.55, .7, calle.g) * step(.5, calle.r);
        vec3 liso = vec3(.135, .135, .14);
        if (hormigon > 0.) {
          float giro = (calle.b - .25) * 180.; giro = calle.b < .01 || abs(giro) < 3. ? 0. : giro;
          float rumbo = radians(${HORMIGON.rumbo.toFixed(1)} + giro);
          vec2 traza = vec2(dot(vMundo.xz, vec2(cos(rumbo), -sin(rumbo))), dot(vMundo.xz, vec2(-sin(rumbo), -cos(rumbo))));
          traza = calle.g > ${((HORMIGON.verde[0] + HORMIGON.verde[1]) / 2).toFixed(2)} ? traza.yx : traza;
          vec2 pano = vec2(traza.x / 4., (traza.y + 27.7) / 3.5);
          vec2 pw = fwidth(pano), filo = abs(fract(pano + .5) - .5) * vec2(4., 3.5), px = pw * vec2(4., 3.5);
          vec2 junta = (1. - smoothstep(vec2(.012), vec2(.013) + px, filo)) * clamp(.024 / max(px, vec2(.001)), .0, 1.);
          float tono = fract(sin(dot(floor(pano), vec2(12.9898, 78.233))) * 43758.5453);
          liso = mix(liso, vec3(.215, .21, .196) * (.93 + tono * .14) * (1. - max(junta.x, junta.y) * .6), hormigon);
        }
        suelo = mix(suelo, liso * rugoso, via.r * .95 * visible);
        nMundo = torcer(nMundo, vMundo.xz, dist, 3., tierra * (1. - huella * .5) * (1. - via.r));
        asfalto(suelo, nMundo, vMundo.xz, dist, calle, g1, g2);
        float firme = smoothstep(.5, .85, via.r), campo = (1. - tierra) * (1. - smoothstep(.02, .3, via.r)) * (1. - min(1., via.b * 2.)) * (1. - pedregal) * (1. - smoothstep(.1, .5, pelado)) * smoothstep(.6, .8, nPelada.y);
        piso(0, suelo, nMundo, vMundo.xz, dist, 2.3, .55, campo);
        piso(1, suelo, nMundo, vMundo.xz, dist, 2.6, .45, firme * hormigon);
        piso(2, suelo, nMundo, vMundo.xz, dist, 2.1, .4, firme * (1. - hormigon) * .7);
        climHondo = mix(-1., .1 * step(.3, 1. - huella), tierra * step(.5, tierra)); // charcos: en la tierra pocos
        climHondo = mix(climHondo, mix(-.13 + .08 * smoothstep(.6, .66, calle.b) - .03 * smoothstep(.2, .42, calle.g), -.12, hormigon), step(.6, calle.r));
        // El agua escurre hacia los costados de la calle y se junta contra el cordón
        climHondo = mix(climHondo, .24, cordon);
        diffuseColor.rgb = suelo;`)
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(nMundo, 0.)).xyz);');
  };
  return conManto(m);
}
