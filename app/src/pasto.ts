import * as T from 'three';
import { FOTO_GLSL, FOTO_U } from './fotoSuelo';
import { cola } from './cola';
import { VIENTO_GLSL } from './viento';
import { LOTE, MANCHONES, PASTO, UMBRIA, type Terna } from './centro';
import type { DatosChunk } from './chunks';
import { esPiedra } from './pedregal';
import { CLASE, azarDe, manchon, resto, suave, type Suelos } from './suelos';

/**
 * Pasto en 3D alrededor del que mira. Se siembra por baldosas que se reciclan: cada una es un solo dibujo instanciado de matas de pocas hojas.
 * Dónde nace cada mata lo dice suelos.ts, con los mismos datos que dibujan el piso; el color sale en el sombreador, con la misma cuenta que el piso de abajo.
 */
const tactil = typeof matchMedia !== 'undefined' && matchMedia('(pointer:coarse)').matches;
export const BALDOSA = 10; // metros de lado
/** Matas por baldosa, hasta dónde se ve y hasta dónde está tupido (m), y altura sobre el piso desde la que ya no se dibuja. */
const NIVEL = tactil ? { matas: 1800, alcance: 30, lleno: 5, techo: 20 } : { matas: 4200, alcance: 56, lleno: 8, techo: 35 };
const DETALLE = tactil ? 6 : 13; // más cerca que esto las hojas se curvan; más lejos son un triángulo
const SOBRA = 0.87; // la última mata termina de achicarse antes de salir de la cuenta

/** Matas de una baldosa: `pos` = (x, y, z, alto); `dat` = (azar, clase, orden, tono) y `nor` = (x, z) de la normal del piso, en un byte. */
export interface Siembra { pos: Float32Array; dat: Uint8Array; nor: Int8Array }
export const nuevaSiembra = (n = NIVEL.matas): Siembra => ({ pos: new Float32Array(n * 4), dat: new Uint8Array(n * 4), nor: new Int8Array(n * 4) });

/** Siembra una baldosa en `s` y devuelve cuántas matas entraron. Se corta cada tanto para repartir el trabajo entre cuadros. */
export function* sembrar(suelos: Suelos, i: number, j: number, datos: DatosChunk[], s: Siembra): Generator<void, number> {
  const { r } = suelos, L = BALDOSA, x0 = i * L, z0 = j * L, total = s.pos.length / 4;
  if (!r.adentro(x0, z0, L) || !r.adentro(x0 + L, z0 + L, L)) return 0;
  const sitio = yield* suelos.mirar({ x0, y0: -z0 - L, x1: x0 + L, y1: -z0 }, datos);
  let n = 0; const h1 = azarDe(i, j), h2 = azarDe(j + 57, i);
  for (let k = 0; k < total; k++) {
    if (k % 128 === 127) yield;
    // Sucesión que cubre parejo desde el principio: dibujar las primeras matas es ralear sin dejar claros
    const a1 = azarDe(k, h1 * 91), a2 = azarDe(k + 0.5, h2 * 57), a3 = resto(a1 * 77.7 + a2 * 13.3);
    const x = Math.fround(x0 + resto(h1 + k * 0.7548776662466927 + a1 * 0.012) * L), z = Math.fround(z0 + resto(h2 + k * 0.5698402909980532 + a2 * 0.012) * L); // como queda guardada: en un filo, la cuenta es la de lo que se dibuja
    if (!sitio.en(x, z)) continue;
    const { clase, piso } = sitio, vigor = clase === CLASE.terreno ? sitio.vigor * (1 - suave(1500, 1750, piso)) : sitio.vigor; // arriba de los últimos árboles es piedra y nieve
    if (vigor < 0.02 + a3 * 0.6 || (clase === CLASE.terreno && esPiedra(x, z))) continue;
    const [px, pz] = r.pendiente(x, z, 0.5), cuesta = Math.hypot(px, pz);
    if (cuesta > 0.55 + a2 * 0.25) continue; // de ahí para arriba asoma la roca

    const m = manchon(x, z), lejos = suave(3, 14, sitio.casa), verde = suelos.frondoso ? sitio.ribera(x, z) : 0; // contra los arroyos crece alto
    const alto = clase === CLASE.pasto || clase === CLASE.umbria ? 0.055 + 0.035 * m + 0.029 * a1 // cortado, pero no con regla
      : clase === CLASE.terreno ? (0.1 + 0.3 * m * m + 0.3 * verde * (0.4 + m)) * (0.6 + 0.8 * a1)
      : (0.08 + 0.06 * m + 0.22 * m * lejos + 0.26 * verde * lejos) * (0.65 + 0.7 * a1);
    const o = n * 4, norma = 127 / Math.hypot(px, 1, pz);
    s.pos[o] = x; s.pos[o + 1] = piso + suelos.escalon(x, z); s.pos[o + 2] = z; s.pos[o + 3] = alto * (0.45 + 0.55 * vigor);
    s.dat[o] = a2 * 255; s.dat[o + 1] = clase; s.dat[o + 3] = resto(a3 * 5.3 + 0.35 * m) * 255;
    s.nor[o] = -px * norma; s.nor[o + 1] = -pz * norma;
    n++;
  }
  for (let k = 0; k < n; k++) s.dat[k * 4 + 2] = (k / n) * 255;
  return n;
}

/** Parte de las matas que se dibuja a `d` metros. Igual que en el sombreador. */
export const cuantas = (d: number) => (d < NIVEL.lleno ? 1 : (NIVEL.lleno / d) ** 1.25) * (d < NIVEL.alcance ? 1 : 0);

interface Baldosa { i: number; j: number; n: number; nace: number; caja: T.Box3; s: Siembra; malla: T.Mesh<T.InstancedBufferGeometry> }

/** Metros de un punto a una baldosa. */
const lejania = (x: number, z: number, i: number, j: number) => Math.hypot(Math.max(i * BALDOSA - x, 0, x - i * BALDOSA - BALDOSA), Math.max(j * BALDOSA - z, 0, z - j * BALDOSA - BALDOSA));

export class Pasto {
  readonly grupo = new T.Group();
  /** Lo que tardó el armado en el último cuadro, en ms (para medir). */
  armado = 0;
  private hechas = new Map<string, Baldosa>(); private libres: Baldosa[] = [];
  private faltan: { i: number; j: number }[] = [];
  private obra: { b: Baldosa; pasos: Generator<void, number> } | null = null;
  private ci = NaN; private cj = NaN; private antes = 0; private mirado = 0;
  private cono = new T.Frustum(); private m4 = new T.Matrix4();
  private mata = mata();
  private uniformes = { densidad: { value: 1 } };
  private material: T.Material;

  /** `datos`: lo que hay en un rectángulo (x0, z0, x1, z1), o null si todavía se está cargando. */
  constructor(private suelos: Suelos, private datos: (x0: number, z0: number, x1: number, z1: number) => DatosChunk[] | null, satelite: T.Texture, ruido: T.Texture) {
    this.material = crearMaterial(this.uniformes, suelos.r, satelite, ruido);
  }

  /** Tira lo sembrado y empieza de nuevo: cambió el suelo. */
  resembrar() { for (const b of [...this.hechas.values(), ...(this.obra ? [this.obra.b] : [])]) { b.malla.visible = false; this.libres.push(b); } this.hechas.clear(); this.obra = null; this.ci = NaN; }
  /** De 0 (apagado, no gasta nada) a 1. Se puede cambiar en cualquier momento. */
  get densidad() { return this.uniformes.densidad.value; }
  set densidad(v: number) { this.uniformes.densidad.value = Math.min(1, Math.max(0, v || 0)); }

  /** Va sembrando alrededor de un lugar donde todavía no hay nadie: en la pantalla de inicio, para que al entrar ya esté. */
  preparar(x: number, z: number, t: number) { if (this.densidad > 0) { this.buscar(x, z, t); this.armar(); } this.grupo.visible = false; }

  /** Una vez por cuadro, con la cámara ya ubicada. `alto`: metros sobre el piso; `t`: segundos. */
  actualizar(camara: T.PerspectiveCamera, alto: number, t: number) {
    const { x, y, z } = camara.position, dens = this.densidad; this.armado = 0;
    this.grupo.visible = dens > 0 && alto < NIVEL.techo;
    if (!this.grupo.visible) return;
    const dt = Math.min(0.1, Math.max(0, t - this.antes)); this.antes = t;

    this.buscar(x, z, t); this.armar();

    this.cono.setFromProjectionMatrix(this.m4.multiplyMatrices(camara.projectionMatrix, camara.matrixWorldInverse), camara.coordinateSystem);
    for (const b of this.hechas.values()) {
      b.nace = Math.min(1, b.nace + dt * 2.5);
      const d = Math.hypot(lejania(x, z, b.i, b.j), Math.max(b.caja.min.y - y, 0, y - b.caja.max.y)), g = b.malla.geometry;
      const n = Math.min(b.n, Math.ceil((b.n * cuantas(d) * dens) / SOBRA));
      if (!(b.malla.visible = n > 0 && this.cono.intersectsBox(b.caja))) continue;
      g.instanceCount = n; g.setDrawRange(...(d < DETALLE ? this.mata.curva : this.mata.simple));
      b.malla.matrixWorld.elements[13] = b.nace; // el sombreador lo lee de ahí: es lo único propio de cada baldosa
    }
  }

  /** Anota qué baldosas faltan alrededor de un punto y recicla las que quedaron lejos. */
  private buscar(x: number, z: number, t: number) {
    const R = NIVEL.alcance, L = BALDOSA, ci = Math.floor(x / L), cj = Math.floor(z / L);
    if (ci !== this.ci || cj !== this.cj || t - this.mirado > 0.5) { // cada medio segundo se insiste con lo que todavía no estaba cargado
      this.ci = ci; this.cj = cj; this.mirado = t;
      for (const [k, b] of this.hechas) if (lejania(x, z, b.i, b.j) > R + L * 0.5) { b.malla.visible = false; this.libres.push(b); this.hechas.delete(k); }
      if (this.obra && lejania(x, z, this.obra.b.i, this.obra.b.j) > R + L) { this.libres.push(this.obra.b); this.obra = null; }
      this.faltan = []; const q = Math.ceil(R / L), o = this.obra?.b;
      for (let j = cj - q; j <= cj + q; j++) for (let i = ci - q; i <= ci + q; i++)
        if (lejania(x, z, i, j) < R && !this.hechas.has(`${i}_${j}`) && !(o && o.i === i && o.j === j)) this.faltan.push({ i, j });
      this.faltan.sort((a, b) => lejania(x, z, b.i, b.j) - lejania(x, z, a.i, a.j)); // la más cercana, al final
    }
  }

  /** Siembra de a pedacitos, sin pasarse del tiempo que le toca en este cuadro. */
  private armar() {
    const t0 = performance.now(), tope = cola.resto(this.faltan.length > 25 ? 1.5 : 0.6); // recién llegado a un lugar, un poco más rápido
    do {
      if (!this.obra) {
        const f = this.faltan.pop(); if (!f) break;
        // Las casas van en el cuadrado de su centro: se mira también alrededor
        const L = BALDOSA, M = 50, d = this.datos(f.i * L - M, f.j * L - M, f.i * L + L + M, f.j * L + L + M); if (!d) continue;
        const b = this.libres.pop() ?? this.nueva(); b.i = f.i; b.j = f.j;
        this.obra = { b, pasos: sembrar(this.suelos, f.i, f.j, d, b.s) };
      }
      const p = this.obra.pasos.next();
      if (p.done) { this.plantar(this.obra.b, p.value); this.obra = null; }
    } while (performance.now() - t0 < tope);
    this.armado = performance.now() - t0;
  }

  private plantar(b: Baldosa, n: number) {
    let y0 = Infinity, y1 = -Infinity; const L = BALDOSA;
    for (let k = 0; k < n; k++) { const y = b.s.pos[k * 4 + 1]; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    b.n = n; b.nace = 0; b.caja.min.set(b.i * L - 0.4, y0, b.j * L - 0.4); b.caja.max.set(b.i * L + L + 0.4, y1 + 0.7, b.j * L + L + 0.4);
    if (n) for (const a of ['aPos', 'aDat', 'aNor']) { const q = b.malla.geometry.attributes[a] as T.InstancedBufferAttribute; q.clearUpdateRanges(); q.addUpdateRange(0, n * 4); q.needsUpdate = true; }
    this.hechas.set(`${b.i}_${b.j}`, b);
  }

  private nueva(): Baldosa {
    const s = nuevaSiembra(), g = new T.InstancedBufferGeometry(), fijo = (a: T.InstancedBufferAttribute) => a.setUsage(T.DynamicDrawUsage);
    g.index = this.mata.g.index; Object.assign(g.attributes, this.mata.g.attributes); // la figura la comparten todas
    g.setAttribute('aPos', fijo(new T.InstancedBufferAttribute(s.pos, 4))); g.setAttribute('aDat', fijo(new T.InstancedBufferAttribute(s.dat, 4))); g.setAttribute('aNor', fijo(new T.InstancedBufferAttribute(s.nor, 4, true)));
    const malla = new T.Mesh(g, this.material); malla.frustumCulled = malla.matrixAutoUpdate = malla.matrixWorldAutoUpdate = malla.visible = false; malla.receiveShadow = true; this.grupo.add(malla);
    return { i: 0, j: 0, n: 0, nace: 0, caja: new T.Box3(), s, malla };
  }

  /** Para mostrar o depurar. */
  cuenta() {
    let matas = 0, dibujos = 0, triangulos = 0;
    for (const { malla: { visible, geometry: g } } of this.hechas.values()) if (visible) { dibujos++; matas += g.instanceCount; triangulos += (g.instanceCount * g.drawRange.count) / 3; }
    return { baldosas: this.hechas.size, faltan: this.faltan.length, dibujos, matas, triangulos };
  }
}

/** Mata de siete hojas. `position` = (lado -1/0/1, altura 0 a 1, 0); `hoja` = (hacia dónde sale x, z, cuánto se separa, alto). El índice trae la hoja curva y después la simple. */
function mata() {
  const p: number[] = [], h: number[] = [], curva: number[] = [], simple: number[] = [], hojas = 7;
  for (let k = 0; k < hojas; k++) {
    const a = (k * 2.4) % (2 * Math.PI), b = k * 5, hoja = [Math.cos(a), Math.sin(a), 0.25 + 0.75 * resto(k * 0.618 + 0.2), 0.62 + 0.38 * resto(k * 0.7548 + 0.5)];
    p.push(-1, 0, 0, 1, 0, 0, -0.85, 0.5, 0, 0.85, 0.5, 0, 0, 1, 0); for (let q = 0; q < 5; q++) h.push(...hoja);
    curva.push(b, b + 1, b + 3, b, b + 3, b + 2, b + 2, b + 3, b + 4); simple.push(b, b + 1, b + 4);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('hoja', new T.Float32BufferAttribute(h, 4)); g.setIndex([...curva, ...simple]);
  g.setAttribute('normal', new T.BufferAttribute(new Int8Array(p.length).fill(127), 3, true)); // no se usa (vale la del piso), pero sin ella three la inventa en cada píxel
  return { g, curva: [0, curva.length] as const, simple: [curva.length, simple.length] as const };
}

const num = (v: number) => v.toFixed(4), vec = (c: number[]) => `vec3(${c.map(num).join(',')})`;
/** Mismo color que `granulado` en centro.ts, en el pie de la mata. */
const granulado = ([a, b, metros]: Terna) => `mix(${vec(b)}, ${vec(a)}, smoothstep(.25, .75, texture2D(tRui, pie / ${num(metros)}).r * .5 + texture2D(tRui, pie.yx / ${num(metros * 11)}).g * .5))`;

function crearMaterial(uniformes: Record<string, T.IUniform>, r: Suelos['r'], satelite: T.Texture, ruido: T.Texture) {
  const m = new T.MeshLambertMaterial({ side: T.DoubleSide }); m.defines = { ...m.defines, FINO: '' }; // ver render.ts
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniformes, FOTO_U, { tSat: { value: satelite }, tRui: { value: ruido }, zona: { value: new T.Vector3(r.x0, r.z0, r.lado) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute vec4 hoja, aPos, aDat, aNor; uniform float densidad; ${VIENTO_GLSL} uniform vec3 zona; uniform sampler2D tSat, tRui;
        varying vec3 vPasto; ${MANCHONES}${FOTO_GLSL}
        // El color del relieve de cerca (terreno.ts), sin roca ni calles. En a, cuánto pasto aguanta: nada sobre techos y suelo pelado
        vec4 relieve(vec2 pie) {
          vec3 suelo = texture2D(tSat, (pie - zona.xy) / zona.z).rgb;
          suelo = suelo * 1.5 / (1. + suelo * 1.5) + .01;
          suelo = mix(vec3(dot(suelo, vec3(.3, .5, .2))), suelo, .68) * vec3(1., .96, .97);
          vec3 g1 = texture2D(tRui, pie / 7.3).rgb, g2 = texture2D(tRui, pie.yx / 61.).rgb;
          suelo *= 1. + (g1.r - .5) * 1.1 + (g2.g - .5) * .8;
          float claro = smoothstep(.2, .42, dot(suelo, vec3(.3, .5, .2)));
          suelo = mix(suelo, vec3(.23, .2, .135) * (.75 + g1.g * .5), claro * .85 * (1. - smoothstep(1000., 1200., aPos.y)));
          float negro = 1. - smoothstep(.02, .1, dot(suelo, vec3(.3, .5, .2)));
          suelo = mix(suelo, vec3(.095, .105, .05) * (.7 + g1.b * .6), negro * .85);
          vec4 foto = fotoSuelo(pie);
          return vec4(mix(suelo, foto.rgb, foto.a), 1. - claro);
        }`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(aNor.x, sqrt(max(0., 1. - dot(aNor.xy, aNor.xy))), aNor.y);') // la del piso: se ilumina igual que él
      .replace('#include <begin_vertex>', `
        vec2 pie = aPos.xz; float dist = distance(aPos.xyz, cameraPosition), azar = aDat.x / 255., tono = aDat.w / 255.;
        float parte = (dist < ${num(NIVEL.lleno)} ? 1. : pow(${num(NIVEL.lleno)} / dist, 1.25)) * densidad;
        float tam = smoothstep(0., .1, parte - aDat.z / 255. * ${num(SOBRA)}) * (1. - smoothstep(${num(NIVEL.alcance * 0.5)}, ${num(NIVEL.alcance * 0.97)}, dist)) * modelMatrix[3].y;
        vec4 suelo = aDat.y < .5 ? vec4(${granulado(PASTO)}, 1.) : aDat.y < 2.5 ? vec4(${granulado(LOTE)}, 1.) : aDat.y > 3.5 ? vec4(${granulado(UMBRIA)}, 1.) : relieve(pie);
        if (aDat.y < 2.5 || aDat.y > 3.5) suelo.rgb = manchones(suelo.rgb, pie, 1.);
        tam *= smoothstep(.1, .7, suelo.a);
        float corto = step(aDat.y, .5), alto = aPos.w * hoja.w * tam, h = position.y;
        float giro = azar * 6.2832; mat2 g = mat2(cos(giro), sin(giro), -sin(giro), cos(giro)); vec2 sale = g * hoja.xy;
        // Con la distancia hay menos matas: cada hoja se ensancha, y nunca es más fina que un píxel
        float ancho = max(mix(.012 + aPos.w * .018, .0145, corto) * min(2.2, inversesqrt(max(parte, .08))), dist * .0007) * min(1., tam * 3.);
        vec2 viento = vienA.z * (vienA.xy * (vienRafaga(pie) * .5 - .06) + (.045 + .06 * vienRafaga(pie)) * vec2(sin(vienA.w * 2.7 + pie.x * 1.9 + giro), cos(vienA.w * 2.3 + pie.y * 2.1 + giro)));
        viento /= max(1., length(viento) * 1.3); // por más que sople, no se acuesta del todo
        vec2 corre = sale * (mix(.05, .09, corto) + hoja.z * h * h * aPos.w * .55) + vec2(-sale.y, sale.x) * position.x * ancho + viento * h * h * aPos.w * .6;
        vec3 transformed = aPos.xyz + vec3(corre.x, h * alto - (1. - h) * .03 - dot(corre, aNor.xy) / max(.3, objectNormal.y), corre.y);
        if (tam < .02) transformed = vec3(0., -1e5, 0.);
        // Al pie, el color del piso un poco más oscuro; en la punta, más claro, unas más verdes y otras más secas. De lejos queda el del piso
        vec3 punta = suelo.rgb * mix(vec3(1.22, 1.34, 1.0), vec3(1.5, 1.42, 1.18), smoothstep(.55, 1., tono));
        punta = mix(punta, dot(suelo.rgb, vec3(.35, .5, .15)) * vec3(2.5, 2.1, 1.15), step(.93, fract(azar * 7.7 + tono * 3.1)) * .8); // alguna brizna seca
        vPasto = mix(mix(suelo.rgb * .3, punta * 1.06, smoothstep(0., .8, h)), suelo.rgb, smoothstep(${num(NIVEL.alcance * 0.55)}, ${num(NIVEL.alcance * 0.95)}, dist)) * (.76 + .48 * azar);`)
      .replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix * vec4(transformed, 1.); gl_Position = projectionMatrix * mvPosition;')
      .replace('#include <worldpos_vertex>', 'vec4 worldPosition = vec4(aPos.xyz, 1.);'); // sombra: una por mata, la de su pie
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPasto;')
      .replace('#include <map_fragment>', 'diffuseColor.rgb = vPasto;')
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); // las dos caras, con la luz del piso
  };
  return m;
}
