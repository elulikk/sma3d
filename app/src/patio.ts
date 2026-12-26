import type { Pieza } from './muebles';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLSL_RECORTE, bordeDeHojas, luzDeFollaje } from './arboles';
import { giroSilla, LEJOS_SILLA, type Datos } from './sueltos';

/*
 * El patio de un bar visto de cerca: barriles, mesas, sillas, pizarras y canteros salen de texturas/patio/*.glb (herramientas/modelos_patio.py) y las
 * sombrillas se arman acá. De lejos se ve la versión simple de sueltos.ts, que además es la que manda en medidas y choques. Los .glb se bajan recién al
 * acercarse a un patio, y cada cosa se dibuja una sola vez por cuadrado, repetida en sus lugares.
 */

/** Los tipos de sueltos.ts que tienen versión de cerca. */
export const DE_PATIO = new Set(['mesa-bar', 'cantero-madera', 'barril', 'pizarra', 'sombrilla', 'silla-bar']);
/** Metros desde los que se ve lo detallado, y cuánto antes se lo va a buscar. En calidad baja, más cerca (main.ts). */
let alcance = 45;
export const alcancePatio = (m: number) => { alcance = m; };
const ANTES = 60, VUELVE = 4;

const NADA = new T.Matrix4().makeScale(0, 0, 0).setPosition(0, -1e5, 0);
export interface Lugar { tipo: string; m: T.Matrix4; datos?: Datos; pieza?: Pieza }
declare const __VERSION__: string;

const madera = (map: T.Texture | null) => { if (map) map.anisotropy = 4; return new T.MeshLambertMaterial({ map }); };
function hojas(map: T.Texture) {
  map.anisotropy = 4;
  const m = new T.MeshLambertMaterial({ map, vertexColors: true, side: T.DoubleSide, alphaTest: 0.5 }); bordeDeHojas(m);
  m.onBeforeCompile = (s) => {
    // La segunda casilla de la imagen es el cuerpo macizo del seto: ahí no se recorta nada
    s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n{ ${GLSL_RECORTE} }\nif (vMapUv.x > .252 && vMapUv.x < .498) diffuseColor.a = 1.;`);
    luzDeFollaje(s);
  };
  m.customProgramCacheKey = () => 'hojas-patio';
  return m;
}

type Modelos = Record<string, { g: T.BufferGeometry; m: T.Material }>;
let bajados: Promise<Modelos> | undefined;
function bajar(): Promise<Modelos> {
  return (bajados ??= (async () => {
    const l = new GLTFLoader(), sale: Modelos = { sombrilla: { g: sombrilla(), m: materialTela() } };
    await Promise.all(['barril', 'mesa', 'pizarra', 'cantero', 'plantas'].map(async (f) => {
      const { scene } = await l.loadAsync(`./texturas/patio/${f}.glb?v=${__VERSION__}`); let m: T.Material | undefined;
      for (const o of [...scene.children] as T.Mesh[]) {
        m ??= (f === 'plantas' ? hojas : madera)((o.material as T.MeshStandardMaterial).map!); m.name = `patio-${f}`;
        o.updateMatrixWorld(true); const p = o.geometry.attributes.position, v = new T.Vector3(), metros = new Float32Array(p.count * 3); // viene en enteros
        for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).toArray(metros, i * 3);
        o.geometry.setAttribute('position', new T.BufferAttribute(metros, 3)); if (f !== 'plantas') o.geometry.deleteAttribute('color');
        sale[o.name] = { g: o.geometry, m };
      }
    }));
    return sale;
  })().catch((e) => { bajados = undefined; throw e; }));
}

const OSCURA = new T.Color(0.34, 0.31, 0.3), COMUN = new T.Color(1, 1, 1);
/** El tinte que lleva la madera de un modelo, que vino de color `era`, para verse de `color`. */
function tinte(color: string | undefined, era: string) {
  if (!color || color === era) return COMUN; if (color === '#3a3430') return OSCURA;
  const a = new T.Color(color), b = new T.Color(era); return new T.Color(a.r / b.r, a.g / b.g, a.b / b.b);
}
const AZUL = '#234a80', deLona = (color = AZUL) => (color === AZUL ? 'sombrilla' : `sombrilla ${color}`);
/** `de`: a qué lugar pertenece. */
interface Puesta { m: T.Matrix4; color: T.Color; de: number }
/** Qué modelo va en cada lugar, y dónde. Los largos se arman repitiendo tramos. */
export function repartir(lugares: Lugar[]): Map<string, Puesta[]> {
  const sale = new Map<string, Puesta[]>(); let de = 0;
  const pon = (n: string, base: T.Matrix4, x = 0, y = 0, z = 0, giro = 0, escala = new T.Vector3(1, 1, 1), color = COMUN) => {
    const m = base.clone().multiply(new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), giro), escala));
    if (!sale.has(n)) sale.set(n, []); sale.get(n)!.push({ m, color, de });
  };
  lugares.forEach(({ tipo, m, datos = {} }, k) => {
    de = k;
    if (tipo === 'barril') { pon('barril', m, 0, 0, 0, k * 2.1, undefined, tinte(datos.color, '#5f3a27')); pon(datos.con === 'flores' ? 'flor' : 'mata', m, 0, 0.886, 0, k * 1.3); }
    else if (tipo === 'pizarra') pon(datos.fondo ? 'blanca' : 'negra', m);
    else if (tipo === 'mesa-bar') {
      const color = tinte(datos.color, '#a56a38'); pon('mesa', m, 0, 0, 0, 0, undefined, color); if (datos.con === 'sombrilla') pon(deLona(datos.banda), m);
      for (let i = 0; i < 4; i++) { const g = giroSilla(i); pon('silla', m, Math.sin(g) * LEJOS_SILLA, 0, Math.cos(g) * LEJOS_SILLA, g, undefined, color); }
    } else if (tipo === 'sombrilla') pon(deLona(datos.banda), m);
    else if (tipo === 'silla-bar') pon('silla', m, 0, 0, 0, 0, undefined, tinte(datos.color, '#a56a38'));
    else if (tipo === 'cantero-madera') {
      const { largo = 3.2 } = datos, n = Math.max(1, Math.round(largo / 1.6)), s = Math.max(1, Math.round(largo - 0.2)), kx = largo / n / 1.252;
      for (let i = 0; i < n; i++) pon('cantero', m, ((i + 0.5) / n - 0.5) * largo, 0, 0, i % 2 ? Math.PI : 0, new T.Vector3(kx, 1.15, 1.22), tinte(datos.color, '#a9743a'));
      for (let i = 0; i < s; i++) pon('seto', m, ((i + 0.5) / s - 0.5) * (largo - 0.2), 0.43, 0, i % 2 ? Math.PI : 0, new T.Vector3((largo - 0.2) / s, 1, 1.02));
    }
  });
  return sale;
}

/** Lo de un cuadrado. `simple`: la malla de lejos, ya armada; se ve hasta que lo detallado está listo para dibujarse. */
export class Patio {
  readonly grupo = new T.Group();
  private cerca?: T.Group; private pidiendo = false; private suelto = false; private espera = 0;
  private centro: T.Vector3;
  constructor(private lugares: Lugar[], private simple: T.Object3D) {
    this.grupo.name = 'patio'; this.grupo.add(simple); const v = new T.Vector3();
    this.centro = lugares.reduce((s, l) => s.add(v.setFromMatrixPosition(l.m)), new T.Vector3()).divideScalar(lugares.length);
  }
  /** Una vez por cuadro, solo con las cosas de la calle prendidas. Devuelve true si cambió lo que se ve, y con eso las sombras. */
  mirar(camara: T.Vector3, alistar: (g: T.Object3D[]) => boolean): boolean {
    const d = camara.distanceTo(this.centro), va = this.simple.visible;
    if (!this.cerca) { if (d < alcance + ANTES && !this.pidiendo && performance.now() > this.espera) this.pedir(); return false; }
    const si = d < alcance + (va ? 0 : VUELVE) && (!va || alistar([this.cerca]));
    if (si !== va) return false;
    this.simple.visible = !si; this.cerca.visible = si; return true;
  }
  private rotos = new Set<number>(); private filas: [T.InstancedMesh, Puesta[]][] = [];
  /** Llevaron por delante lo de ese lugar: tampoco va en la versión detallada. */
  sacar(k: number) { this.rotos.add(k); this.esconder(); }
  private esconder() { for (const [malla, l] of this.filas) l.forEach((q, i) => { if (this.rotos.has(q.de)) { malla.setMatrixAt(i, NADA); malla.instanceMatrix.needsUpdate = true; } }); }
  private pedir() {
    this.pidiendo = true;
    bajar().then((modelos) => {
      if (this.suelto) return;
      const g = new T.Group(); g.name = 'patio-cerca';
      for (const [n, l] of repartir(this.lugares)) {
        const { g: forma, m } = (modelos[n] ??= { g: sombrilla(n.split(' ')[1]), m: modelos.sombrilla.m }), malla = new T.InstancedMesh(forma, m, l.length), tenida = l.some((q) => q.color !== COMUN);
        l.forEach((q, i) => { malla.setMatrixAt(i, q.m); if (tenida) malla.setColorAt(i, q.color); }); malla.castShadow = malla.receiveShadow = true; malla.name = n; g.add(malla); this.filas.push([malla, l]);
      }
      this.esconder();
      this.cerca = g; this.grupo.add(g); g.visible = false;
    }, (e) => { console.warn('patio', e); this.pidiendo = false; this.espera = performance.now() + 15000; }); // queda la simple
  }
  soltar() { this.suelto = true; }
}

// ---------- sombrilla
/** Trama de lona: apenas se nota, pero de cerca la tela no queda lisa. El primer punto es blanco: lo usan los caños. */
function materialTela() {
  const n = 32, d = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) { const x = i % n, y = (i / n) | 0, v = i ? 226 + ((x + y) % 2) * 20 + (((x * 7 + y * 13) * 31) % 9) : 255; d.set([v, v, v, 255], i * 4); }
  const map = new T.DataTexture(d, n, n); map.wrapS = map.wrapT = T.RepeatWrapping; map.magFilter = T.LinearFilter; map.minFilter = T.LinearMipmapLinearFilter; map.generateMipmaps = true; map.colorSpace = T.SRGBColorSpace; map.needsUpdate = true;
  const m = new T.MeshLambertMaterial({ map, vertexColors: true, side: T.DoubleSide }); m.name = 'patio-tela'; return m;
}

const GAJOS = 8, RADIO = 1.42, PUNTA = 2.74, BORDE = 2.2, FALDON = 0.17;
/** Altura de la tela a `u` del camino entre la punta y el borde (0 a 1), sobre una varilla. */
const caida = (u: number) => PUNTA - (PUNTA - BORDE) * (0.82 * u + 0.18 * u * u);

/** Sombrilla de lona azul, con el pie en y = 0: ocho gajos algo hundidos entre varillas, tapita arriba, faldón ondeado, varillas, tirantes, manija y base. */
export function sombrilla(color = '#234a80'): T.BufferGeometry {
  const partes: T.BufferGeometry[] = [], azul = new T.Color(color);
  const tela = (filas: number, cols: number, punto: (u: number, v: number) => number[], tono: (u: number, v: number) => number) => {
    const p: number[] = [], c: number[] = [], uv: number[] = [], id: number[] = [];
    for (let i = 0; i <= filas; i++) for (let j = 0; j <= cols; j++) {
      const q = punto(i / filas, j / cols), t = tono(i / filas, j / cols); p.push(...q); c.push(azul.r * t, azul.g * t, azul.b * t); uv.push(j / cols * 5, i / filas * 7);
      if (i < filas && j < cols) { const a = i * (cols + 1) + j, b = a + cols + 1; id.push(a, b + 1, b, a, a + 1, b + 1); }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(id); g.computeVertexNormals(); partes.push(g.toNonIndexed());
  };
  const solido = (g: T.BufferGeometry, tinte: string) => {
    const q = g.index ? g.toNonIndexed() : g, n = q.attributes.position.count, t = new T.Color(tinte);
    q.setAttribute('color', new T.Float32BufferAttribute(Array.from({ length: n }, () => [t.r, t.g, t.b]).flat(), 3)); q.setAttribute('uv', new T.Float32BufferAttribute(new Array(n * 2).fill(0.5 / 32), 2)); partes.push(q);
  };
  const cano = (a: T.Vector3, b: T.Vector3, r: number, tinte: string, lados = 5) => {
    const d = b.clone().sub(a), g = new T.CylinderGeometry(r, r, d.length(), lados, 1, true); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); solido(g, tinte);
  };
  const en = (k: number, r: number, y: number) => { const a = (k / GAJOS) * 2 * Math.PI; return new T.Vector3(Math.cos(a) * r, y, Math.sin(a) * r); };
  const costura = (v: number) => 0.8 + 0.2 * Math.min(1, 6 * v * (1 - v)); // más oscura junto a cada varilla
  for (let k = 0; k < GAJOS; k++) {
    const gajo = (u: number, v: number, y: number, hunde: number, r = u * RADIO) => { const a = en(k, r, y), b = en(k + 1, r, y), h = 4 * v * (1 - v); a.lerp(b, v); return [a.x * (1 - 0.018 * h * u), a.y - hunde * h, a.z * (1 - 0.018 * h * u)]; };
    tela(5, 6, (u, v) => { const w = 0.07 + 0.93 * u; return gajo(w, v, caida(w), 0.05 * w); }, (u, v) => costura(v) * (0.94 + 0.06 * u));
    tela(3, 6, (u, v) => { const [x, y, z] = gajo(1, v, BORDE, 0.05), s = 1 + 0.012 * u * Math.cos(v * 6 * Math.PI); return [x * s, y - u * (FALDON - 0.045 * Math.abs(Math.cos(v * Math.PI * 2))), z * s]; }, (u, v) => costura(v) * (u > 0.9 ? 0.7 : 0.9));
    tela(1, 3, (u, v) => gajo(0, v, PUNTA + 0.075 - 0.085 * u, 0.01 * u, 0.03 + 0.24 * u), () => 0.92); // la tapita que deja salir el aire
    const acero = '#c9ccce', medio = 0.56; // varilla en dos tramos, pegada por debajo de la tela, y su tirante
    cano(en(k, 0.06, caida(0.04) - 0.012), en(k, RADIO * medio, caida(medio) - 0.012), 0.007, acero, 4); cano(en(k, RADIO * medio, caida(medio) - 0.012), en(k, RADIO * 1.003, BORDE - 0.012), 0.007, acero, 4);
    cano(en(k, 0.045, 2.03), en(k, RADIO * medio, caida(medio) - 0.018), 0.006, acero, 4);
  }
  const palo = '#b98a52', oscuro = '#2b2d30', junto = (y0: number, y1: number, r: number, t: string, lados = 12) => solido(new T.CylinderGeometry(r, r, y1 - y0, lados).translate(0, (y0 + y1) / 2, 0), t);
  junto(0.03, PUNTA + 0.06, 0.023, palo, 10); junto(1.985, 2.06, 0.05, oscuro); junto(PUNTA - 0.09, PUNTA - 0.02, 0.055, oscuro); junto(1.3, 1.36, 0.03, '#a9adb0');
  solido(new T.SphereGeometry(0.038, 10, 7).scale(1, 1.25, 1).translate(0, PUNTA + 0.11, 0), palo);
  solido(new T.BoxGeometry(0.075, 0.12, 0.07).translate(0.03, 1.12, 0), oscuro); cano(new T.Vector3(0.06, 1.13, 0), new T.Vector3(0.125, 1.13, 0), 0.008, '#c9ccce'); cano(new T.Vector3(0.12, 1.13, 0), new T.Vector3(0.12, 1.06, 0.03), 0.008, '#c9ccce'); junto(0.05, 0.36, 0.034, oscuro);
  solido(new T.LatheGeometry([[0.27, -0.03], [0.27, 0.045], [0.245, 0.065], [0.05, 0.085], [0, 0.085]].map(([x, y]) => new T.Vector2(x, y)), 20), '#3a3d40');
  return mergeGeometries(partes);
}
