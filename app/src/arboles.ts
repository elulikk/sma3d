import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { Relieve } from './relieve';
import { COLOR_MONTE, alcanceManto, conManto } from './manto';

/** datos/arboles/indice.json (herramientas/10_arboles.py): qué teselas hay y cuántos árboles trae cada una. */
export interface IndiceArboles { lado: number; celda: number; tipos: string[]; teselas: Record<string, number> }
/** texturas/arboles.json: con qué se dibuja cada tipo. Se edita a mano (ver texturas/LEEME.md). */
export interface TipoArbol {
  nombre: string; cerca: string; media: string;
  alto: number; tronco: number; // metros reales del modelo, y radio del tronco a esa altura
  color: string; lejos: { color: string; base: number; abajo: number; arriba: number };
}
export interface CatalogoArboles { tipos: Record<string, TipoArbol> }

/** Árboles de una tesela, en metros desde su esquina noroeste. `relleno`: estimado, no detectado (ver 10_arboles.py). */
export interface Arbolado { n: number; este: Float32Array; sur: Float32Array; alto: Float32Array; copa: Float32Array; tipo: Uint8Array; relleno: Uint8Array }

/**
 * Tesela ya descomprimida: un byte por celda de 25 m con cuántos árboles tiene, y después cuatro listas de n bytes:
 * este y sur dentro de la celda (m), altura (medios metros; el bit alto marca relleno) y copa (cuartos de metro × 8 + tipo).
 */
export function leerTesela(b: Uint8Array, lado: number, celda: number): Arbolado {
  const c = lado / celda, n = (b.length - c * c) / 4, E = c * c, S = E + n, A = S + n, C = A + n;
  const f = () => new Float32Array(n), r: Arbolado = { n, este: f(), sur: f(), alto: f(), copa: f(), tipo: new Uint8Array(n), relleno: new Uint8Array(n) };
  for (let k = 0, i = 0; k < E; k++) for (let q = b[k]; q > 0; q--, i++) {
    r.este[i] = (k % c) * celda + b[E + i] + 0.5; r.sur[i] = Math.floor(k / c) * celda + b[S + i] + 0.5;
    r.alto[i] = (b[A + i] & 127) / 2; r.relleno[i] = b[A + i] >> 7;
    r.copa[i] = (b[C + i] >> 3) / 4; r.tipo[i] = b[C + i] & 7;
  }
  return r;
}

const CUADRO = 250; // metros: lo que se descarta junto cuando queda fuera de la vista
/** Metros hasta donde llega cada versión: modelo completo, modelo simple, y volumen sin textura. Después queda el color del suelo. */
export const ALCANCE = { cerca: 80, media: 260, lejos: 2200 };
const uAlcance = { value: new T.Vector2(ALCANCE.media, ALCANCE.lejos) }; // los mismos números, para el sombreador
const LLENO = 0.27; // hasta esta parte del alcance lejano se dibujan todos; después cada vez menos y más anchos

/** Árboles de un cuadro de 250 m, en orden sorteado: dibujar los primeros es dibujar una muestra pareja. */
interface Cuadro { x: number; z: number; y: number; n: number; pos: Float32Array; dat: Float32Array; malla: T.Mesh<T.InstancedBufferGeometry> }
interface Pieza { malla: T.InstancedMesh; local: T.Matrix4 }
interface Modelo { piezas: Pieza[]; alto: number; radio: number; n: number }
type Tesela = { cuadros: Cuadro[] } | 'bajando' | 'falló';

export class Arboles {
  readonly grupo = new T.Group();
  private teselas = new Map<string, Tesela>();
  private bajando = 0;
  private modelos: Record<'cerca' | 'media', Modelo>[] = [];
  private tipos: TipoArbol[];
  private uCentro = { value: new T.Vector3(1e9, 0, 0) };
  private cambio = false; private lejanos = true;
  private material: T.Material;
  private base = volumen();

  private constructor(private indice: IndiceArboles, catalogo: CatalogoArboles, private r: Relieve, private escalon: (x: number, z: number) => number, satelite: T.Texture, private version: string, private agua: (x: number, z: number) => boolean) {
    this.tipos = indice.tipos.map((t) => catalogo.tipos[t]);
    alcanceManto(ALCANCE.lejos);
    this.material = materialLejano(this.tipos, this.uCentro, satelite, r);
  }

  /** Se carga aparte: la app arranca sin esperarlos, y si algo falla queda sin árboles. */
  static async cargar(r: Relieve, escalon: (x: number, z: number) => number, satelite: T.Texture, version: string, agua: (x: number, z: number) => boolean = () => false) {
    const json = async (u: string) => { const a = await fetch(`${u}?v=${version}`); if (!a.ok) throw new Error(`${u}: ${a.status}`); return a.json(); };
    const [indice, catalogo] = await Promise.all([json('./datos/arboles/indice.json'), json('./texturas/arboles.json')]) as [IndiceArboles, CatalogoArboles];
    const a = new Arboles(indice, catalogo, r, escalon, satelite, version, agua), cargador = new GLTFLoader();
    a.modelos = await Promise.all(a.tipos.map(async (t) => {
      const [cerca, media] = await Promise.all([t.cerca, t.media].map(async (f) => a.preparar((await cargador.loadAsync(`./texturas/arboles/${f}?v=${version}`)).scene, t)));
      return { cerca, media };
    }));
    return a;
  }

  /** Cualquier glTF sirve: se mide solo y se lleva a la altura del catálogo, con el pie en el suelo. */
  private preparar(escena: T.Object3D, t: TipoArbol): Modelo {
    escena.updateMatrixWorld(true);
    const caja = new T.Box3().setFromObject(escena), piezas: Pieza[] = [], k = t.alto / caja.max.y; // y = 0 es el nivel del suelo
    escena.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      const m = mate(o.material as T.MeshStandardMaterial);
      if (m.map) m.map.anisotropy = 4;
      const malla = new T.InstancedMesh(o.geometry, m, 0); malla.frustumCulled = false; malla.castShadow = malla.receiveShadow = true;
      if (!/corteza|tronco|bark|trunk|wood/i.test(m.name)) m.color.multiply(new T.Color(t.color)); // el tinte es para el follaje
      piezas.push({ malla, local: new T.Matrix4().makeScale(k, k, k).multiply(o.matrixWorld) }); this.grupo.add(malla);
    });
    return { piezas, alto: t.alto, radio: (Math.max(caja.max.x, -caja.min.x, caja.max.z, -caja.min.z)) * k, n: 0 };
  }

  /** Estira o acorta todos los alcances (ajuste "Árboles", 1 = lo normal). */
  alcanzar(k: number) {
    Object.assign(ALCANCE, { cerca: 80 * k, media: 260 * k, lejos: 2200 * k }); uAlcance.value.set(ALCANCE.media, ALCANCE.lejos); alcanceManto(ALCANCE.lejos); this.cambio = true;
  }

  /** Las copas lejanas (ajuste "Bosque lejano"). Sin ellas, tampoco se bajan los árboles de más lejos. */
  verLejanos(si: boolean) { this.lejanos = si; }

  /** Pide y suelta teselas, y rearma lo cercano cada 20 m (60 volando). Devuelve true si cambió algo que da sombra. */
  actualizar(cam: T.Vector3): boolean {
    const { lado } = this.indice, { r } = this, M = ALCANCE.media, L = this.lejanos ? ALCANCE.lejos : M, suelta = M ? L + (this.lejanos ? 700 : 150) : -1, alto = cam.y - r.altura(cam.x, cam.z);
    const faltan: [number, string, number, number][] = [];
    if (alto < L) for (let j = Math.floor((cam.z - L - r.z0) / lado); j <= (cam.z + L - r.z0) / lado; j++) for (let i = Math.floor((cam.x - L - r.x0) / lado); i <= (cam.x + L - r.x0) / lado; i++) {
      const k = `${i}_${j}`;
      if (!this.indice.teselas[k] || this.teselas.has(k)) continue;
      const d = this.lejania(i, j, cam); if (d < L) faltan.push([d, k, i, j]);
    }
    faltan.sort((a, b) => a[0] - b[0]);
    for (const [, k, i, j] of faltan) { if (this.bajando >= 4) break; void this.bajar(k, i, j); }
    for (const [k, t] of this.teselas) {
      if (typeof t === 'string') continue;
      const [i, j] = k.split('_').map(Number);
      if (this.lejania(i, j, cam) > suelta) { for (const c of t.cuadros) this.arrancar(c); this.teselas.delete(k); continue; }
      for (const c of t.cuadros) {
        const d = Math.max(0, Math.hypot(cam.x - c.x, cam.y - c.y, cam.z - c.z) - CUADRO * 0.75), m = this.lejanos ? muestra(d / L) : 0;
        c.malla.visible = m > 0; c.malla.geometry.instanceCount = Math.ceil(c.n * m);
      }
    }
    const p = this.uCentro.value, salto = alto > 40 ? 60 : 20, q = (v: number) => Math.round(v / salto) * salto; // volando no hace falta tan seguido
    if (!this.cambio && p.x === q(cam.x) && p.y === q(cam.y) && p.z === q(cam.z)) return false;
    this.cambio = false; p.set(q(cam.x), q(cam.y), q(cam.z));
    return this.acomodar();
  }

  /** Libera un cuadro. La figura base la comparten todos: hay que sacarla antes, o se borraría de la placa de video para los demás. */
  private arrancar({ malla }: Cuadro) {
    const g = malla.geometry; this.grupo.remove(malla);
    g.setIndex(null); for (const a of Object.keys(this.base.attributes)) g.deleteAttribute(a);
    g.dispose();
  }

  private lejania(i: number, j: number, cam: T.Vector3) {
    const { lado } = this.indice, x = this.r.x0 + i * lado, z = this.r.z0 + j * lado;
    return Math.hypot(Math.max(x - cam.x, 0, cam.x - x - lado), Math.max(z - cam.z, 0, cam.z - z - lado));
  }

  private async bajar(k: string, i: number, j: number) {
    this.teselas.set(k, 'bajando'); this.bajando++;
    try {
      const a = await fetch(`./datos/arboles/${k}.bin?v=${this.version}`);
      if (!a.ok || !a.body) throw new Error(`${k}: ${a.status}`);
      const b = new Uint8Array(await new Response(a.body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
      this.teselas.set(k, { cuadros: this.plantar(leerTesela(b, this.indice.lado, this.indice.celda), i, j) }); this.cambio = true;
    } catch (e) {
      console.warn('árboles', e); this.teselas.set(k, 'falló'); setTimeout(() => this.teselas.delete(k), 15000);
    } finally { this.bajando--; }
  }

  private plantar(a: Arbolado, i: number, j: number): Cuadro[] {
    const { r } = this, { lado } = this.indice, c = lado / CUADRO, x0 = r.x0 + i * lado, z0 = r.z0 + j * lado;
    const listas: number[][] = Array.from({ length: c * c }, () => []);
    for (let k = 0; k < a.n; k++) if (!this.agua(x0 + a.este[k], z0 + a.sur[k])) listas[Math.floor(a.sur[k] / CUADRO) * c + Math.floor(a.este[k] / CUADRO)].push(k);
    return listas.flatMap((l, q) => {
      if (!l.length) return [];
      const azar = sorteo(i * 7919 + j * 104729 + q);
      for (let k = l.length - 1; k > 0; k--) { const o = Math.floor(azar() * (k + 1)); [l[k], l[o]] = [l[o], l[k]]; }
      const pos = new Float32Array(l.length * 4), dat = new Float32Array(l.length * 4), caja = new T.Box3(), v = new T.Vector3();
      l.forEach((k, o) => {
        const x = x0 + a.este[k], z = z0 + a.sur[k], y = r.altura(x, z) + this.escalon(x, z) - 0.05;
        pos.set([x, y, z, a.alto[k]], o * 4); const m = this.modelos[a.tipo[k]].media, R = (m.radio * a.alto[k]) / m.alto; // el mismo ancho que va a tener de cerca
        dat.set([anchoDe(a.copa[k], R) * R, a.tipo[k], azar(), o / l.length], o * 4);
        caja.expandByPoint(v.set(x, y, z)); caja.expandByPoint(v.set(x, y + a.alto[k], z));
      });
      const g = new T.InstancedBufferGeometry(); g.index = this.base.index; Object.assign(g.attributes, this.base.attributes);
      g.setAttribute('aPos', new T.InstancedBufferAttribute(pos, 4)); g.setAttribute('aDat', new T.InstancedBufferAttribute(dat, 4));
      g.boundingSphere = caja.getBoundingSphere(new T.Sphere()); g.boundingSphere.radius += 10; g.instanceCount = l.length;
      const malla = new T.Mesh(g, this.material), m = caja.getCenter(new T.Vector3()); malla.matrixAutoUpdate = false; this.grupo.add(malla);
      return [{ x: m.x, y: m.y, z: m.z, n: l.length, pos, dat, malla }];
    });
  }

  private *cuadrosCerca(x: number, z: number, d: number) {
    for (const t of this.teselas.values()) if (typeof t !== 'string') for (const c of t.cuadros)
      if (Math.abs(c.x - x) < d + CUADRO && Math.abs(c.z - z) < d + CUADRO) yield c;
  }

  /** Reparte los árboles cercanos entre el modelo completo y el simple. El lejano se esconde solo, con la misma cuenta (uCentro). */
  private acomodar(): boolean {
    const p = this.uCentro.value, listas = this.tipos.map(() => ({ cerca: [] as number[], media: [] as number[] }));
    const M = ALCANCE.media ** 2, C = ALCANCE.cerca ** 2; let hay = 0;
    for (const { pos, dat, n } of this.cuadrosCerca(p.x, p.z, ALCANCE.media)) for (let i = 0; i < n * 4; i += 4) {
      const d = (pos[i] - p.x) ** 2 + (pos[i + 1] - p.y) ** 2 + (pos[i + 2] - p.z) ** 2;
      if (d >= M) continue;
      hay++; listas[dat[i + 1]][d < C ? 'cerca' : 'media'].push(pos[i], pos[i + 1], pos[i + 2], pos[i + 3], dat[i], dat[i + 2]);
    }
    const antes = this.modelos.some((m) => m.cerca.n + m.media.n > 0), m4 = new T.Matrix4(), q = new T.Quaternion(), arriba = new T.Vector3(0, 1, 0), e = new T.Vector3(), o = new T.Vector3(), color = new T.Color();
    this.modelos.forEach((par, t) => (['cerca', 'media'] as const).forEach((nivel) => {
      const m = par[nivel], l = listas[t][nivel]; m.n = l.length / 6;
      for (const { malla, local } of m.piezas) {
        if (malla.instanceMatrix.count < m.n) { // crece de a saltos, para no pedir memoria a cada paso
          malla.dispose(); const cap = Math.ceil(m.n * 1.4) + 32;
          malla.instanceMatrix = new T.InstancedBufferAttribute(new Float32Array(cap * 16), 16); malla.instanceColor = new T.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
        }
        malla.count = m.n; malla.visible = m.n > 0;
        for (let i = 0; i < m.n; i++) {
          const k = i * 6, copa = l[k + 4], azar = l[k + 5], s = l[k + 3] / m.alto;
          e.set(anchoDe(copa, m.radio * s) * s, s, 0); e.z = e.x;
          malla.setMatrixAt(i, m4.compose(o.set(l[k], l[k + 1], l[k + 2]), q.setFromAxisAngle(arriba, azar * Math.PI * 2), e).multiply(local));
          malla.setColorAt(i, color.setRGB(...tono(azar)));
        }
        malla.instanceMatrix.needsUpdate = true; if (malla.instanceColor) malla.instanceColor.needsUpdate = true;
      }
    }));
    return hay > 0 || antes;
  }

  choca(x: number, z: number, deX: number, deZ: number): boolean {
    for (const c of this.cuadrosCerca(x, z, 1)) if (chocaTronco(c, this.tipos, x, z, deX, deZ)) return true;
    return false;
  }

  /** Para mostrar o depurar: cuántos árboles hay en cada versión. */
  cuenta() {
    let lejos = 0; for (const t of this.teselas.values()) if (typeof t !== 'string') for (const c of t.cuadros) if (c.malla.visible) lejos += c.malla.geometry.instanceCount;
    return { cerca: this.modelos.reduce((s, m) => s + m.cerca.n, 0), media: this.modelos.reduce((s, m) => s + m.media.n, 0), lejos, teselas: this.teselas.size };
  }
}

/** ¿Un paso choca contra un tronco? Solo frena al acercarse: si se aparece adentro de uno, se puede salir. */
export function chocaTronco({ n, pos, dat }: Pick<Cuadro, 'n' | 'pos' | 'dat'>, tipos: TipoArbol[], x: number, z: number, deX: number, deZ: number): boolean {
  for (let i = 0; i < n * 4; i += 4) {
    const dx = pos[i] - x, dz = pos[i + 2] - z;
    if (dx > 2 || dx < -2 || dz > 2 || dz < -2) continue;
    const t = tipos[dat[i + 1]], d = Math.hypot(dx, dz);
    if (d < (t.tronco * pos[i + 3]) / t.alto + 0.25 && d < Math.hypot(pos[i] - deX, pos[i + 2] - deZ)) return true;
  }
  return false;
}

/** Parte de los árboles que se dibuja a una distancia (0 a 1 del alcance). Igual que en el sombreador de `materialLejano`. */
export const muestra = (d: number) => Math.min(1, Math.max(0, (1 - d) / (1 - LLENO)));
/** Cuánto se ensancha el modelo para dar la copa medida, sin deformarlo de más. */
export const anchoDe = (copa: number, radioModelo: number) => Math.min(1.5, Math.max(0.7, copa / radioModelo));
/** Variación de color de cada árbol, chica y siempre igual. */
const tono = (azar: number): [number, number, number] => { const a = 0.82 + azar * 0.36, b = ((azar * 7.13) % 1) * 0.16 - 0.08; return [a + b, a, a - b * 0.5]; };
const sorteo = (s: number) => () => ((s = (s * 48271 + 11) % 2147483647) / 2147483647);

/** Los modelos sin mapas de relieve o brillo van con el material mate del resto de la app: más barato y sin velo blanco a contraluz. */
function mate(m: T.MeshStandardMaterial): T.MeshStandardMaterial | T.MeshLambertMaterial {
  if (m.normalMap || m.roughnessMap || m.metalnessMap) return m;
  return new T.MeshLambertMaterial({ map: m.map, color: m.color, vertexColors: m.vertexColors, flatShading: m.flatShading, alphaTest: m.alphaTest, side: m.side, name: m.name });
}

/** Copa de lejos: dos anillos de cinco lados y la punta, 15 triángulos. `position` = (dirección x, anillo 0/1/2, dirección z). */
function volumen() {
  const p: number[] = [], idx: number[] = [];
  for (const y of [0, 1]) for (let k = 0; k < 5; k++) { const a = ((k + y * 0.5) * 2 * Math.PI) / 5; p.push(Math.cos(a), y, Math.sin(a)); }
  p.push(0, 2, 0);
  for (let k = 0; k < 5; k++) { const a = k, b = (k + 1) % 5, c = 5 + k, d = 5 + ((k + 1) % 5); idx.push(a, c, b, b, c, d, c, 10, d); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(p, 3)); g.setIndex(idx);
  return g;
}

function materialLejano(tipos: TipoArbol[], centro: { value: T.Vector3 }, satelite: T.Texture, r: Relieve) {
  const m = new T.MeshLambertMaterial({ flatShading: true }); // facetado, como los modelos
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      centro, alcance: uAlcance, tSat: { value: satelite }, zona: { value: new T.Vector3(r.x0, r.z0, r.lado) },
      colorTipo: { value: tipos.map((t) => new T.Color(t.lejos.color)) }, formaTipo: { value: tipos.map((t) => new T.Vector3(t.lejos.base, t.lejos.abajo, t.lejos.arriba)) },
    });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute vec4 aPos, aDat; uniform vec3 centro, zona; uniform vec2 alcance; uniform sampler2D tSat;
        uniform vec3 colorTipo[${tipos.length}]; uniform vec3 formaTipo[${tipos.length}];
        varying vec3 vCopa;
        ${COLOR_MONTE}`)
      .replace('#include <beginnormal_vertex>', `
        int tipo = int(aDat.y + .5); vec3 forma = formaTipo[tipo];
        float lejos = distance(aPos.xyz, cameraPosition) / alcance.y; // alcance = media, lejos
        float parte = clamp((1. - lejos) / ${(1 - LLENO).toFixed(3)}, 0., 1.);
        float tam = smoothstep(0., .12, parte - aDat.w * .88) * min(1.6, inversesqrt(max(parte, .1))); // los que sobran se achican hasta desaparecer
        if (distance(aPos.xyz, centro) < alcance.x) tam = 0.; // ahí ya está el modelo
        float giro = aDat.z * 6.2832; mat2 g = mat2(cos(giro), sin(giro), -sin(giro), cos(giro));
        float anillo = position.y, radio = anillo < .5 ? forma.y : anillo < 1.5 ? forma.z : 0.;
        vec2 lado = g * position.xz;
        vec3 objectNormal = normalize(vec3(lado.x, anillo < .5 ? .25 : anillo < 1.5 ? .8 : 2., lado.y));`)
      .replace('#include <begin_vertex>', `
        float subida = anillo < .5 ? forma.x : anillo < 1.5 ? mix(forma.x, 1., .62) : 1.;
        vec3 transformed = aPos.xyz + vec3(lado.x * radio * aDat.x * tam, subida * aPos.w * min(tam, 1.), lado.y * radio * aDat.x * tam);
        if (tam < .01) transformed = vec3(0., -1e5, 0.);
        // Con la distancia toma el color del satélite, y al final no se nota dónde terminan
        vec3 suelo = texture2D(tSat, (aPos.xz - zona.xy) / zona.z).rgb;
        suelo = suelo * 1.5 / (1. + suelo * 1.5) + .01; suelo = mix(vec3(dot(suelo, vec3(.3, .5, .2))), suelo, .68);
        #ifdef MANTO
        suelo = colorMonte(suelo, aPos.y); // el mismo del manto
        #endif
        vCopa = mix(colorTipo[tipo] * (.8 + .4 * aDat.z), suelo * 1.05, .25 + .6 * smoothstep(.15, .9, lejos)) * (anillo < .5 ? .62 : anillo < 1.5 ? 1. : 1.12);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCopa;')
      .replace('#include <map_fragment>', 'diffuseColor.rgb = vCopa;');
  };
  return conManto(m);
}
