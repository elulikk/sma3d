import * as T from 'three';
import { CERCO } from './casas-rasgos';
import { EXTRAS } from './edificios';
import { cola } from './cola';
import { VIENTO_GLSL } from './viento';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GLSL_RECORTE, GLSL_RUIDO, bordeDeHojas, luzDeFollaje } from './arboles';
import { ROCA_N, suave as suavizar } from './arroyo';
import type { DatosChunk } from './chunks';
import { shaderConRelieve } from './normales';
import { esPiedra } from './pedregal';
import { CLASE, ORILLA, azarDe, manchon, resto, suave, type Suelos } from './suelos';

/**
 * Arbustos, yuyos altos y piedras sueltas alrededor del que mira. No salen de un relevamiento: se reparten por regla, siempre iguales en cada lugar.
 * Se siembran por baldosas y se dibujan juntos: un dibujo instanciado por modelo y nivel de detalle, solo con lo que entra en el cuadro.
 * Hay dos juegos de formas para lo mismo: el realista, con ramas y hojas (herramientas/arbustos_realistas.py) y piedras lisas, y el simple, facetado.
 */
const tactil = typeof matchMedia !== 'undefined' && matchMedia('(pointer:coarse)').matches;
export const LADO = 25; // metros de la baldosa
/** Hasta dónde se ve lo más grande, desde dónde va el modelo simple, hasta dónde da sombra, y altura de vuelo desde la que no se dibuja. */
const NIVEL = tactil ? { alcance: 80, cerca: 12, sombra: 0, techo: 60 } : { alcance: 160, cerca: 28, sombra: 60, techo: 120 };
const POR_METRO = tactil ? 60 : 125, MINIMO = tactil ? 14 : 24; // cada cosa se ve hasta tantos metros por metro de alto
const BANDA = 3; // metros a cada lado de `cerca` donde el modelo completo se deshace en el simple (solo el juego realista)
const INTENTOS = 240; // puntos que se prueban por baldosa

type Clase = 'arbusto' | 'yuyo' | 'piedra';
/** `ancho`: radio del modelo a 1 m de alto. `alto`: de cuánto a cuánto, y qué tan raros son los grandes. */
interface Modelo { clase: Clase; ancho: number; alto: [number, number, number]; color?: [string, string] }
export const MODELOS: Record<string, Modelo> = {
  mata: { clase: 'arbusto', ancho: 0.61, alto: [0.5, 1.9, 1.6], color: ['#4c5c2c', '#66703a'] },
  redondo: { clase: 'arbusto', ancho: 0.76, alto: [0.4, 1.4, 1.5], color: ['#3f5230', '#5d6a3c'] },
  mosqueta: { clase: 'arbusto', ancho: 0.59, alto: [0.7, 1.7, 1.2], color: ['#50602c', '#6c7436'] },
  coiron: { clase: 'yuyo', ancho: 0.45, alto: [0.35, 0.95, 1.4], color: ['#666c3a', '#918a52'] },
  hojas: { clase: 'yuyo', ancho: 1.1, alto: [0.18, 0.45, 1.3], color: ['#4f6630', '#75803e'] },
  piedra1: { clase: 'piedra', ancho: 0.59, alto: [0.12, 0.9, 3.2] }, piedra2: { clase: 'piedra', ancho: 0.7, alto: [0.12, 1, 3.2] }, piedra3: { clase: 'piedra', ancho: 0.65, alto: [0.15, 1.1, 3.4] },
  canto: { clase: 'piedra', ancho: 0.92, alto: [0.06, 0.28, 1.8] },
  seto: { clase: 'arbusto', ancho: 0.95, alto: [0.6, 1.4, 1] }, // no se siembra: son las hojas de los arbustos recortados de muebles.ts
};
export const NOMBRES = Object.keys(MODELOS);
const DE: Record<Clase, number[]> = { arbusto: [0, 0, 1, 2], yuyo: [3, 3, 3, 4], piedra: [5, 6, 7, 8, 8, 8] };

export interface Planta { modelo: number; x: number; y: number; z: number; alto: number; ancho: number; giro: number; azar: number; cerco?: boolean }
/** Hasta dónde se ven las hojas sobre los ligustros de las casas: más lejos queda el volumen solo. */
const HOJAS_CERCO = 24;

/** Siembra una baldosa. El que llama la va empujando, para repartir el trabajo entre cuadros. */
export function* sembrar(suelos: Suelos, i: number, j: number, datos: DatosChunk[]): Generator<void, Planta[]> {
  const { r } = suelos, x0 = i * LADO, z0 = j * LADO, l: Planta[] = [], M = 3;
  if (!r.adentro(x0, z0, LADO) || !r.adentro(x0 + LADO, z0 + LADO, LADO)) return l;
  const sitio = yield* suelos.mirar({ x0: x0 - M, y0: -z0 - LADO - M, x1: x0 + LADO + M, y1: -z0 + M }, datos), h1 = azarDe(i + 0.3, j), h2 = azarDe(j + 31.7, i);
  for (let k = 0; k < INTENTOS; k++) {
    if (k % 12 === 11) yield;
    const a1 = azarDe(k + 0.21, h1 * 83), a2 = azarDe(k + 0.77, h2 * 61), a3 = resto(a1 * 91.7 + a2 * 17.3), a4 = resto(a1 * 37.1 + a2 * 53.9);
    const x = x0 + resto(h1 + k * 0.7548776662466927 + a1 * 0.03) * LADO, z = z0 + resto(h2 + k * 0.5698402909980532 + a2 * 0.03) * LADO;
    if (!sitio.en(x, z) || sitio.clase === CLASE.pasto || sitio.clase === CLASE.umbria) continue; // la plaza y los canteros están cuidados
    const { clase, vigor, casa } = sitio, m = manchon(x / 2.6, z / 2.6), orilla = 1 - suave(1, ORILLA, sitio.orilla(x, z)), verde = suelos.frondoso ? sitio.ribera(x, z) : 0, abierto = clase === CLASE.terreno ? 1 : 0.2 + 0.8 * suave(4, 14, casa);
    const [px, pz] = r.pendiente(x, z, 2), cuesta = Math.hypot(px, pz); if (cuesta > 0.85) continue;
    const alta = 1 - suave(1450, 1700, sitio.piso), banquina = clase === CLASE.borde || vigor < 1 ? 1 : 0;
    const pArbusto = (0.02 + 0.2 * m * m + 0.1 * orilla + 0.34 * verde) * abierto * alta * (banquina ? 0.35 : 1), pYuyo = (0.08 + 0.26 * m + 0.2 * orilla + 0.26 * verde + 0.12 * banquina) * abierto * alta, pPiedra = (0.09 + 0.2 * (1 - m) * suave(0.1, 0.5, cuesta) + 0.24 * orilla + 0.08 * banquina + 0.1 * (1 - alta)) * abierto;
    const pelada = clase === CLASE.terreno && esPiedra(x, z); // sobre la piedra no crece nada: solo cascotes
    const que: Clase | null = pelada ? (a3 < 0.3 ? 'piedra' : null) : a3 < pArbusto ? 'arbusto' : a3 < pArbusto + pYuyo ? 'yuyo' : a3 < pArbusto + pYuyo + pPiedra ? 'piedra' : null; if (!que) continue;
    const modelo = DE[que][Math.floor(a4 * DE[que].length)], { ancho, alto: [de, a, raro] } = MODELOS[NOMBRES[modelo]];
    const alto = (de + (a - de) * a1 ** (que === 'piedra' ? raro : raro * (1 - 0.6 * verde))) * (que === 'piedra' ? 1 : 0.7 + 0.3 * m) * (banquina && que === 'piedra' ? 0.5 : 1), gordo = 0.85 + 0.4 * a2, radio = alto * ancho * gordo;
    // Tiene que entrar entero: ni una rama sobre la vereda, la calle, el agua o adentro de una casa
    const vueltas = radio < 0.2 ? 4 : 10; let entra = casa > radio + 0.3, bajo = sitio.piso + suelos.escalon(x, z); const y = bajo;
    for (let q = 0; q < vueltas && entra; q++) {
      const g = (q / vueltas) * 2 * Math.PI, X = x + Math.cos(g) * radio * 1.1, Z = z + Math.sin(g) * radio * 1.1;
      entra = sitio.en(X, Z); if (entra) bajo = Math.min(bajo, sitio.piso + suelos.escalon(X, Z));
    }
    if (entra) l.push({ modelo, x, y: y + (bajo - y) * 0.6, z, alto, ancho: gordo, giro: a4 * 97 % (2 * Math.PI), azar: resto(a1 * 7.3 + a4 * 3.1) }); // en la cuesta se hunde un poco: del lado de abajo no queda en el aire
  }
  return l;
}

/** Hasta cuántos metros se ve algo de este alto. Igual que en el sombreador. */
export const alcanceDe = (alto: number) => Math.min(NIVEL.alcance, Math.max(MINIMO, alto * POR_METRO));

/** Formas ya listas para dibujar, por modelo: la de cerca y la de lejos (herramientas/convertir_maleza.py). */
export type DatosMaleza = Record<string, Record<'cerca' | 'lejos', { p: number[]; t: number[]; b: number }>>;

/** Los arbustos recortados de una baldosa. Existen en los datos: no dependen de la densidad (`azar` 0). El cuerpo lo dibuja muebles.ts. */
export function setos(suelos: Suelos, i: number, j: number, datos: DatosChunk[]): Planta[] {
  return datos.flatMap((d) => [...hojasDeCercos(suelos, i, j, d), ...(d.puestos?.arbusto ?? []).flatMap(([a, b, giro, e]) => {
    const x = a + d.origen[0], z = -b - d.origen[1]; if (Math.floor(x / LADO) !== i || Math.floor(z / LADO) !== j) return [];
    return [{ modelo: NOMBRES.indexOf('seto'), x, y: suelos.r.altura(x, z) + suelos.escalon(x, z), z, alto: e, ancho: 1, giro, azar: 0 }];
  })]);
}

/** Las mismas hojas recortadas, sembradas sobre los ligustros de las casas (casas-rasgos.ts), que hacen de interior. */
export function hojasDeCercos(suelos: Suelos, i: number, j: number, d: DatosChunk): Planta[] {
  const l: Planta[] = [], modelo = NOMBRES.indexOf('seto');
  for (const e of (d as { edificios?: { cerco?: [number, ...number[][]] }[] }).edificios ?? []) {
    if (e.cerco?.[0] !== CERCO.ligustro) continue;
    for (const t of e.cerco.slice(1) as number[][]) for (let k = 0; k + 5 < t.length; k += 3) {
      const dx = t[k + 3] - t[k], dy = t[k + 4] - t[k + 1], largo = Math.hypot(dx, dy), n = Math.max(1, Math.round(largo / 0.65));
      for (let q = 0; q < n; q++) { // el volumen va de la línea del cerco 36 cm hacia un lado: las matas, por su medio
        const s = (q + 0.5) / n, x = t[k] + dx * s - dy / largo * 0.18 + d.origen[0], z = -(t[k + 1] + dy * s + dx / largo * 0.18) - d.origen[1];
        if (Math.floor(x / LADO) !== i || Math.floor(z / LADO) !== j) continue;
        const h = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
        l.push({ modelo, x, y: suelos.r.altura(x, z) + suelos.escalon(x, z), z, alto: 0.95 + 0.3 * h, ancho: 0.42, giro: h * 6.28, azar: 0, cerco: true });
      }
    }
  }
  return l;
}

const PASO = 19; // números por planta: matriz y color
interface Baldosa { i: number; j: number; l: Planta[]; d: Float32Array; caja: T.Sphere }
/** Un modelo en un nivel de detalle: lo que se ve en este cuadro, seguido. */
class Tanda {
  n = 0; readonly malla: T.InstancedMesh; private cap = 0; get triangulos() { return (this.n * (this.g.index ?? this.g.attributes.position).count) / 3; }
  constructor(readonly g: T.BufferGeometry, m: T.Material) { this.malla = new T.InstancedMesh(g, m, 0); this.malla.frustumCulled = this.malla.matrixAutoUpdate = false; this.crecer(64); }
  private crecer(cap: number) {
    const m = new Float32Array(cap * 16), c = new Float32Array(cap * 3); if (this.cap) { m.set(this.malla.instanceMatrix.array); c.set(this.malla.instanceColor!.array); this.malla.dispose(); }
    this.malla.instanceMatrix = new T.InstancedBufferAttribute(m, 16).setUsage(T.DynamicDrawUsage); this.malla.instanceColor = new T.InstancedBufferAttribute(c, 3).setUsage(T.DynamicDrawUsage); this.cap = cap;
  }
  poner(d: Float32Array, o: number) {
    if (this.n === this.cap) this.crecer(this.cap * 2);
    const m = this.malla.instanceMatrix.array, c = this.malla.instanceColor!.array, a = this.n * 16, b = this.n * 3; this.n++;
    for (let q = 0; q < 16; q++) m[a + q] = d[o + q];
    c[b] = d[o + 16]; c[b + 1] = d[o + 17]; c[b + 2] = d[o + 18];
  }
  subir() {
    const { malla, n } = this; malla.visible = n > 0; malla.count = n; if (!n) return;
    for (const [a, k] of [[malla.instanceMatrix, 16], [malla.instanceColor!, 3]] as const) { a.clearUpdateRanges(); a.addUpdateRange(0, n * k); a.needsUpdate = true; }
  }
}

/** Todo lo que hace falta para dibujar de una manera. `banda`: metros en que cerca y lejos se dibujan los dos. */
interface Juego { cerca: Tanda[]; lejos: Tanda[]; sombra: Tanda[]; banda: number; real: boolean }

export class Maleza {
  readonly grupo = new T.Group();
  /** Lo que tardó el armado en el último cuadro, en ms (para medir). */
  armado = 0;
  private hechas = new Map<string, Baldosa>(); private faltan: { i: number; j: number }[] = [];
  private obra: { i: number; j: number; d: DatosChunk[]; pasos: Generator<void, Planta[]> } | null = null;
  private juego!: Juego; private juegos = new Map<boolean, Promise<Juego>>(); private quiere = false;
  private ci = NaN; private cj = NaN; private mirado = 0; private cambio = true; private pos = new T.Vector3(1e9, 0, 0); private dir = new T.Vector3(); private cual = new T.Vector2(NaN, 0); // último cuadro armado
  private sx = NaN; private sz = NaN; private sombraVieja = false;
  private cono = new T.Frustum(); private m4 = new T.Matrix4(); private bola = new T.Sphere(); private v = new T.Vector3();
  private dens = 1;

  private constructor(private suelos: Suelos, private datos: (x0: number, z0: number, x1: number, z1: number) => DatosChunk[] | null, private version: string) {}
  static async cargar(suelos: Suelos, datos: (x0: number, z0: number, x1: number, z1: number) => DatosChunk[] | null, version: string, real: boolean) { const m = new Maleza(suelos, datos, version); await m.realistas(real); return m; }

  /** Pasa al juego realista o al simple, en vivo. Cada uno se baja la primera vez que se pide; mientras tanto sigue el otro. */
  async realistas(si: boolean) {
    this.quiere = si;
    if (!this.juegos.has(si)) this.juegos.set(si, si ? this.armarReal() : this.armarSimple());
    try {
      const j = await this.juegos.get(si)!; if (this.quiere !== si || j === this.juego) return;
      if (this.juego) for (const t of [...this.juego.cerca, ...this.juego.lejos, ...this.juego.sombra]) { t.n = 0; t.malla.visible = false; }
      this.juego = j; for (const b of [...this.hechas.values()]) this.plantar(b.i, b.j, b.l); // mismas plantas, otro color
      this.cambio = this.sombraVieja = true;
    } catch (e) { this.juegos.delete(si); throw e; }
  }

  private async armarSimple(): Promise<Juego> {
    const r = await fetch(`./texturas/maleza.json?v=${this.version}`); if (!r.ok) throw new Error(`maleza.json: ${r.status}`);
    const formas: DatosMaleza = await r.json(), planta = materialPlanta(), mata = materialPlanta(), piedra = materialPiedra(this.version), negro = new T.MeshBasicMaterial(); mata.defines = { ...mata.defines, FINO: '' }; // ver render.ts
    return this.juntas(NOMBRES.map((n) => {
      if (n === 'seto') { const vacio = new T.Float32BufferAttribute([], 3), nada = new T.BufferGeometry().setAttribute('position', vacio).setAttribute('normal', vacio); return { cerca: nada, lejos: nada, m: [planta, planta], negro }; } // el simple es la bola sola. Sin normales, three la toma por facetada y el sombreador de las plantas no compila
      const { clase } = MODELOS[n], m = clase === 'piedra' ? piedra : n === 'coiron' ? mata : planta;
      return n === 'coiron' ? { cerca: coiron(18, true), lejos: coiron(9, false), m: [m, m], negro } : { cerca: figura(formas[n].cerca, clase, clase === 'arbusto' ? 420 : 0), lejos: figura(formas[n].lejos, clase, clase === 'arbusto' ? 90 : 0), m: [m, m], negro };
    }), 0, false);
  }

  private async armarReal(): Promise<Juego> {
    const { scene } = await new GLTFLoader().loadAsync(`./texturas/maleza-real.glb?v=${this.version}`), nodos = new Map(scene.children.map((o) => [o.name, o as T.Mesh]));
    const { map } = nodos.get('mata-cerca')!.material as T.MeshStandardMaterial; map!.anisotropy = 4;
    const hojas = [0, 1].map((n) => materialHojas(map!, n)), piedra = materialPiedra(this.version, true), negro = new T.MeshBasicMaterial(), calado = new T.MeshBasicMaterial({ map, alphaTest: 0.5, side: T.DoubleSide });
    return this.juntas(NOMBRES.map((n, k) => {
      const { clase, ancho } = MODELOS[n]; if (clase === 'piedra') return { cerca: roca(k, ancho, 5), lejos: roca(k, ancho, 2), m: [piedra, piedra], negro };
      return { cerca: aMetros(nodos.get(`${n}-cerca`)!), lejos: aMetros(nodos.get(`${n}-lejos`)!), m: hojas, negro: calado };
    }), BANDA, true);
  }

  private juntas(l: { cerca: T.BufferGeometry; lejos: T.BufferGeometry; m: T.Material[]; negro: T.Material }[], banda: number, real: boolean): Juego {
    const tanda = (g: T.BufferGeometry, m: T.Material) => { const t = new Tanda(g, m); t.malla.receiveShadow = true; t.malla.visible = false; this.grupo.add(t.malla); return t; };
    return {
      banda, real, cerca: l.map((q) => tanda(q.cerca, q.m[0])), lejos: l.map((q) => tanda(q.lejos, q.m[1])),
      // La sombra se recalcula solo al desplazarse, y tiene que traer también lo que está fuera del cuadro: va en dibujos propios, que en la imagen no salen
      sombra: NIVEL.sombra ? l.map((q) => {
        const t = new Tanda(q.lejos, q.negro), { malla } = t; malla.castShadow = true; malla.count = 0;
        malla.onBeforeShadow = () => { malla.count = t.n; }; malla.onAfterShadow = () => { malla.count = 0; };
        this.grupo.add(malla); return t;
      }) : [],
    };
  }

  /** Tira lo sembrado y empieza de nuevo: cambió el suelo. */
  resembrar() { this.hechas.clear(); this.obra = null; this.ci = NaN; this.cambio = this.sombraVieja = true; }
  /** De 0 (apagado, no gasta nada) a 1. Se puede cambiar en cualquier momento. */
  get densidad() { return this.dens; }
  set densidad(v: number) { this.dens = Math.min(1, Math.max(0, v || 0)); this.cambio = this.sombraVieja = true; }

  /** Una vez por cuadro, con la cámara ya ubicada. `alto`: metros sobre el piso; `t`: segundos. Devuelve true si cambió algo que da sombra. */
  actualizar(camara: T.PerspectiveCamera, alto: number, t: number): boolean {
    const { x, z } = camara.position, R = NIVEL.alcance, L = LADO, antes = this.grupo.visible; this.armado = 0;
    this.grupo.visible = this.dens > 0 && alto < NIVEL.techo;
    if (!this.grupo.visible) return antes;
    const ci = Math.floor(x / L), cj = Math.floor(z / L), lejania = (i: number, j: number) => Math.hypot(Math.max(i * L - x, 0, x - i * L - L), Math.max(j * L - z, 0, z - j * L - L));
    if (ci !== this.ci || cj !== this.cj || t - this.mirado > 0.5) {
      this.ci = ci; this.cj = cj; this.mirado = t; this.faltan = []; const q = Math.ceil(R / L), o = this.obra;
      for (const [k, b] of this.hechas) if (lejania(b.i, b.j) > R + L) { this.hechas.delete(k); this.cambio = true; }
      if (o && lejania(o.i, o.j) > R + L) this.obra = null;
      for (let j = cj - q; j <= cj + q; j++) for (let i = ci - q; i <= ci + q; i++) if (lejania(i, j) < R && !this.hechas.has(`${i}_${j}`) && !(this.obra?.i === i && this.obra.j === j)) this.faltan.push({ i, j });
      this.faltan.sort((a, b) => lejania(b.i, b.j) - lejania(a.i, a.j)); // la más cercana, al final
    }
    if (this.juego.real) ROCA_N.pedir(this.version);
    this.armar();
    // Se rearma recién cuando la mirada cambió: quieto no cuesta nada. Por eso el recorte deja un margen
    camara.getWorldDirection(this.v);
    if (this.cambio || this.pos.distanceToSquared(camara.position) > 1 || this.dir.dot(this.v) < 0.9994 || this.cual.x !== camara.fov || this.cual.y !== camara.aspect) {
      this.cambio = false; this.pos.copy(camara.position); this.dir.copy(this.v); this.cual.set(camara.fov, camara.aspect); this.juntar(camara);
    }
    const X = Math.round(x / 20), Z = Math.round(z / 20); // igual que `sombrear` en main.ts
    if (!antes || X !== this.sx || Z !== this.sz || (this.sombraVieja && !this.obra)) { this.sx = X; this.sz = Z; this.sombraVieja = false; return this.sombrear(x, z); }
    return false;
  }

  private armar() {
    const t0 = performance.now(), tope = cola.resto(this.faltan.length > 25 ? 1 : 0.4);
    do {
      if (!this.obra) {
        const f = this.faltan.pop(); if (!f) break;
        const M = 53, d = this.datos(f.i * LADO - M, f.j * LADO - M, f.i * LADO + LADO + M, f.j * LADO + LADO + M); if (!d) continue;
        this.obra = { ...f, d, pasos: sembrar(this.suelos, f.i, f.j, d) };
      }
      const p = this.obra.pasos.next();
      if (p.done) { this.plantar(this.obra.i, this.obra.j, [...p.value, ...setos(this.suelos, this.obra.i, this.obra.j, this.obra.d)]); this.obra = null; }
    } while (performance.now() - t0 < tope);
    this.armado = performance.now() - t0;
  }

  private plantar(i: number, j: number, l: Planta[]) {
    const d = new Float32Array(l.length * PASO), m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), s = new T.Vector3(), p = new T.Vector3(), c = new T.Color(), c2 = new T.Color(), caja = new T.Box3();
    l.forEach((a, k) => {
      const { color, clase } = MODELOS[NOMBRES[a.modelo]], w = a.alto * a.ancho;
      e.set(clase === 'piedra' ? (a.azar - 0.5) * 0.5 : 0, a.giro, clase === 'piedra' ? (0.5 - a.azar) * 0.4 : 0);
      m.compose(p.set(a.x, a.y, a.z), q.setFromEuler(e), s.set(w, a.alto, w)).toArray(d, k * PASO); caja.expandByPoint(p);
      if (color && this.juego.real) { const v = 0.84 + a.azar * 0.34, w = resto(a.azar * 7.13) * 0.18 - 0.09; c.setRGB(v + w, v, v - w * 0.5); } // el color ya está en las hojas: cada planta, apenas distinta
      else if (color) c.set(color[0]).lerp(c2.set(color[1]), a.azar); else c.setScalar(0.75 + a.azar * 0.5);
      c.toArray(d, k * PASO + 16);
    });
    const bola = l.length ? caja.getBoundingSphere(new T.Sphere()) : new T.Sphere(); bola.radius += 2.5;
    this.hechas.set(`${i}_${j}`, { i, j, l, d, caja: bola }); this.cambio = true;
    if (Math.hypot(bola.center.x - this.pos.x, bola.center.z - this.pos.z) < NIVEL.sombra + LADO) this.sombraVieja = true;
  }

  /** Pone en cada tanda lo que se ve desde acá. */
  private juntar(camara: T.PerspectiveCamera) {
    this.cono.setFromProjectionMatrix(this.m4.multiplyMatrices(camara.projectionMatrix, camara.matrixWorldInverse), camara.coordinateSystem);
    const { x, y, z } = camara.position; const { cerca, lejos: simples, banda } = this.juego; for (const t of [...cerca, ...simples]) t.n = 0;
    for (const { l, d, caja } of this.hechas.values()) {
      const lejos = caja.center.distanceTo(camara.position); this.bola.copy(caja).radius += 1.5 + lejos * 0.05;
      if (!l.length || lejos - caja.radius > NIVEL.alcance || !this.cono.intersectsSphere(this.bola)) continue;
      for (let k = 0; k < l.length; k++) {
        const a = l[k]; if (a.azar >= this.dens && this.dens < 1) continue;
        const D = Math.hypot(a.x - x, a.y - y, a.z - z) - 1.5; if (D >= alcanceDe(a.alto) || a.cerco && (D >= HOJAS_CERCO || !EXTRAS.ver)) continue; // el 1,5: lo que se puede caminar sin rearmar
        if (D < NIVEL.cerca + banda) cerca[a.modelo].poner(d, k * PASO);
        if (banda ? D + 3 > NIVEL.cerca - banda : D >= NIVEL.cerca) simples[a.modelo].poner(d, k * PASO);
      }
    }
    for (const t of [...cerca, ...simples]) t.subir();
  }

  private sombrear(x: number, z: number): boolean {
    const { sombra } = this.juego; if (!sombra.length) return false;
    for (const t of sombra) t.n = 0;
    for (const { l, d } of this.hechas.values()) for (let k = 0; k < l.length; k++) {
      const a = l[k]; if (!a.cerco && a.alto > 0.25 && (a.azar < this.dens || this.dens === 1) && Math.hypot(a.x - x, a.z - z) < NIVEL.sombra) sombra[a.modelo].poner(d, k * PASO);
    }
    for (const t of sombra) { t.subir(); t.malla.count = 0; }
    return true;
  }

  /** ¿Un paso choca contra una piedra grande? Solo frena al acercarse: si se aparece encima de una, se puede salir. */
  choca(x: number, z: number, deX: number, deZ: number): boolean {
    if (!this.grupo.visible) return false;
    for (let j = Math.floor((z - 1) / LADO); j <= Math.floor((z + 1) / LADO); j++) for (let i = Math.floor((x - 1) / LADO); i <= Math.floor((x + 1) / LADO); i++)
      for (const a of this.hechas.get(`${i}_${j}`)?.l ?? []) {
        if (a.alto < 0.5 || a.azar >= this.dens && this.dens < 1 || MODELOS[NOMBRES[a.modelo]].clase !== 'piedra') continue;
        const d = Math.hypot(a.x - x, a.z - z); if (d < a.alto * a.ancho * 0.55 + 0.2 && d < Math.hypot(a.x - deX, a.z - deZ)) return true;
      }
    return false;
  }

  /** Para mostrar o depurar. */
  cuenta() {
    const s = (l: Tanda[]) => l.reduce((n, t) => n + t.n, 0), { cerca, lejos, sombra, real } = this.juego, todas = [...cerca, ...lejos];
    return { real, baldosas: this.hechas.size, faltan: this.faltan.length, cerca: s(cerca), lejos: s(lejos), sombra: s(sombra), dibujos: todas.filter((t) => t.n).length, triangulos: todas.reduce((n, t) => n + t.triangulos, 0) };
  }
}

/** Caras planas, como los árboles, y más oscuro abajo. A los arbustos se les suman `hojas` triángulos sueltos sobre la superficie, que les rompen el contorno. */
function figura({ p, t, b }: DatosMaleza[string]['cerca'], clase: Clase, hojas = 0) {
  const pos: number[] = [], col: number[] = [], luz = (y: number) => (clase === 'piedra' ? 1 : 0.42 + 0.6 * Math.max(0, y));
  t.forEach((v, k) => { const y = p[v * 3 + 1] / 1000, l = luz(y) * (hojas ? 0.72 : 1); pos.push(p[v * 3] / 1000, y, p[v * 3 + 2] / 1000); col.push(...(k / 3 >= b ? [2.6, 0.22, 0.25] : [l, l, l])); }); // frutos rojos
  const cuerpo = new T.BufferGeometry(); cuerpo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); cuerpo.computeVertexNormals();
  const nor = [...cuerpo.attributes.normal.array];
  if (hojas) {
    const V = (l: number[], k: number) => new T.Vector3().fromArray(l, k * 3), area: number[] = []; let suma = 0;
    for (let k = 0; k < b; k++) { const a = V(pos, k * 3); suma += V(pos, k * 3 + 1).sub(a).cross(V(pos, k * 3 + 2).sub(a)).length(); area.push(suma); }
    const largo = 1.2 / Math.sqrt(hojas) + 0.07;
    for (let h = 0; h < hojas; h++) {
      const q = (h + azarDe(h, 1)) / hojas * suma, k = Math.max(0, area.findIndex((a) => a >= q)); let u = azarDe(h, 2), w = azarDe(h, 3); if (u + w > 1) { u = 1 - u; w = 1 - w; }
      const a = V(pos, k * 3), c = a.clone().addScaledVector(V(pos, k * 3 + 1).sub(a), u).addScaledVector(V(pos, k * 3 + 2).sub(a), w), n = V(nor, k * 3); if (c.y < 0.05) continue;
      const al = new T.Vector3(azarDe(h, 4) - 0.5, azarDe(h, 5) - 0.5, azarDe(h, 6) - 0.5), sale = n.clone().multiplyScalar(0.3).add(new T.Vector3(0, 0.2, 0)).addScaledVector(al, 2).normalize(), lado = sale.clone().cross(al.set(al.z, al.x + 0.3, al.y)).normalize().multiplyScalar(largo * 0.48);
      c.addScaledVector(n, -0.02); const punta = c.clone().addScaledVector(sale, largo * (0.7 + 0.6 * azarDe(h, 7))), l = luz(c.y) * (0.75 + 0.6 * azarDe(h, 8));
      for (const v of [c.clone().add(lado), c.clone().sub(lado), punta]) pos.push(v.x, v.y, v.z);
      n.lerp(sale, 0.35).normalize(); for (const z of [0.8, 0.8, 1.2]) { nor.push(n.x, n.y, n.z); col.push(l * z, l * z, l * z); }
    }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  return g;
}

/** Mata de coirón: hojas finas que se abren y caen en arco. */
function coiron(hojas: number, curva: boolean) {
  const pos: number[] = [], nor: number[] = [], col: number[] = [];
  for (let k = 0; k < hojas; k++) {
    const a = k * 2.39996, abre = 0.12 + 0.42 * resto(k * 0.618 + 0.1), alto = 0.65 + 0.35 * resto(k * 0.7548 + 0.4), w = curva ? 0.022 : 0.045, dx = Math.cos(a), dz = Math.sin(a);
    const en = (h: number, s: number) => { const f = abre * h ** 1.7, y = alto * (h - 0.22 * abre * h ** 3) - 0.03; return [dx * (0.05 + f) - dz * w * s, y, dz * (0.05 + f) + dx * w * s]; };
    const poner = (h: number, s: number) => { pos.push(...en(h, s)); nor.push(dx * 0.35, 0.94, dz * 0.35); const l = 0.45 + 0.75 * h; col.push(l, l, l); };
    const cortes = curva ? [0, 0.4, 0.75] : [0];
    cortes.forEach((h, q) => { const s = 1 - h * 0.5, h2 = cortes[q + 1]; poner(h, -s); poner(h, s); if (h2 === undefined) poner(1, 0); else { const s2 = 1 - h2 * 0.5; poner(h2, s2); poner(h, -s); poner(h2, s2); poner(h2, -s2); } });
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  return g;
}

const num = (v: number) => v.toFixed(4);
/** Lo que está por salir de su alcance se achica hasta desaparecer: `alcance` es la misma cuenta que `alcanceDe`. */
const ACHICAR = `
  vec3 pie = instanceMatrix[3].xyz; float altura = length(instanceMatrix[1].xyz), alcance = clamp(altura * ${num(POR_METRO)}, ${num(MINIMO)}, ${num(NIVEL.alcance)});
  transformed *= 1. - smoothstep(alcance * .72, alcance * .97, distance(pie, cameraPosition));`;

/** Se inclina entera con la ráfaga y las ramitas tiemblan. La planta está girada: el viento viene en ejes del mundo y hay que llevarlo a los suyos. */
const MECER = `
  if (vienA.z > 0.) {
    float mece = position.y * position.y; vec2 va = vienVa(pie.xz, pie.x * .8 + pie.z * .6) * .11 + vienA.z * .03 * (.4 + vienRafaga(pie.xz)) * vec2(sin(vienA.w * 3.1 + position.z * 5. + pie.x), cos(vienA.w * 2.7 + position.x * 5. + pie.z));
    vec3 ex = normalize(instanceMatrix[0].xyz), ez = normalize(instanceMatrix[2].xyz); transformed.xz += mece * vec2(dot(ex.xz, va), dot(ez.xz, va));
  }`;

function materialPlanta() {
  const m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VIENTO_GLSL}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>${ACHICAR}
        ${MECER}`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  return m;
}

/** Arbustos y yuyos con hojas recortadas, los dos niveles de una misma imagen. `nivel` 0 = cerca, 1 = lejos: en la banda del medio, lo que uno deja de pintar lo pinta el otro. */
function materialHojas(map: T.Texture, nivel: number) {
  const m = new T.MeshLambertMaterial({ map, vertexColors: true, side: T.DoubleSide, alphaTest: 0.5 }); bordeDeHojas(m); m.defines = { ...m.defines, NIVEL: nivel };
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VIENTO_GLSL} varying float vCerca;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>${ACHICAR}
        vCerca = 1. - smoothstep(${num(NIVEL.cerca - BANDA)}, ${num(NIVEL.cerca + BANDA)}, distance(pie, cameraPosition));
        ${MECER}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vCerca;\n${GLSL_RUIDO}`)
      .replace('#include <map_fragment>', `
        if (vCerca > 0. && vCerca < 1. && (ruidoPantalla() < vCerca) != (NIVEL == 0)) discard;
        #include <map_fragment>
        ${GLSL_RECORTE}`);
    luzDeFollaje(s);
  };
  return m;
}

/** La geometría de un nodo del .glb, que viene en enteros, en las medidas de verdad. */
function aMetros(o: T.Mesh) {
  o.updateMatrixWorld(true); const g = o.geometry, p = g.attributes.position, v = new T.Vector3(), l = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).toArray(l, i * 3);
  g.setAttribute('position', new T.BufferAttribute(l, 3)); return g;
}

/** Piedra de `ancho` de radio, con caras gastadas y normales suaves. Más ancha que alta y bien enterrada: en la ladera no queda parada como un huevo. */
export function roca(semilla: number, ancho: number, detalle: number) {
  const g = new T.IcosahedronGeometry(1, detalle), p = g.attributes.position as T.BufferAttribute, v = new T.Vector3(), az = (k: number) => azarDe(semilla * 13 + 5, k), caja = new T.Box3();
  const cortes = Array.from({ length: 12 }, (_, k) => ({ n: new T.Vector3(az(k) - 0.5, az(k + 20) - 0.35, az(k + 40) - 0.5).normalize(), d: 0.58 + az(k + 60) * 0.3 }));
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize(); const { x, y, z } = v;
    let r = 1 + 0.08 * Math.sin(x * 3 + az(1) * 6) + 0.08 * Math.sin(z * 4 + az(2) * 6) + 0.03 * Math.sin(y * 8 + x * 6 + az(3) * 6) + 0.015 * Math.sin(x * 17 + z * 13);
    for (const { n, d } of cortes) { const c = v.dot(n) * r; if (c > d) r *= 1 - (1 - d / c) * 0.86; }
    p.setXYZ(i, x * r, y * r, z * r); caja.expandByPoint(v.multiplyScalar(r));
  }
  let radio = 0; for (let i = 0; i < p.count; i++) radio = Math.max(radio, Math.hypot(p.getX(i), p.getZ(i)));
  const k = ancho / radio, alto = 1.3 / (caja.max.y - caja.min.y); for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * k, (p.getY(i) - caja.min.y) * alto - 0.55, p.getZ(i) * k);
  const s = suavizar(g), y = s.attributes.position; s.setAttribute('color', new T.Float32BufferAttribute(Array.from({ length: y.count }, (_, i) => 0.6 + 0.44 * suave(-0.1, 0.45, y.getY(i))).flatMap((l) => [l, l, l]), 3)); return s; // al pie, más oscura
}

/** Piedra con la misma textura que las del arroyo, proyectada desde tres lados, y musgo arriba en algunas. */
function materialPiedra(version: string, real = false) {
  const m = new T.MeshLambertMaterial({ vertexColors: true }), t = new T.TextureLoader().load(`./texturas/suelos/roca.jpg?v=${version}`);
  t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  if (real) { shaderConRelieve(m); m.defines = { ...m.defines, REAL: '' }; }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tRoca: { value: t }, tRocaN: ROCA_N.textura, cuantoN: ROCA_N.cuanto });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo, vNor;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>${ACHICAR}\nvMundo = (instanceMatrix * vec4(position, 1.)).xyz; vNor = mat3(instanceMatrix) * objectNormal;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo, vNor; uniform sampler2D tRoca, tRocaN; uniform float cuantoN;')
      .replace('#include <map_fragment>', `
        vec3 n = normalize(vNor), w = pow(abs(n), vec3(4.)); w /= w.x + w.y + w.z;
        #ifdef REAL
        vec3 q = vMundo / .8; // piedras chicas: el grano, más cerrado
        #else
        vec3 q = vMundo / 1.6;
        #endif
        diffuseColor.rgb *= (texture2D(tRoca, q.zy).rgb * w.x + texture2D(tRoca, q.xz).rgb * w.y + texture2D(tRoca, q.xy).rgb * w.z) * 1.35;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.075, .1, .035), smoothstep(.35, .85, n.y) * smoothstep(.2, .34, texture2D(tRoca, vMundo.xz / 4.3).r) * .5);`)
      .replace('#include <normal_fragment_maps>', `
        #if defined(REAL) && defined(CON_RELIEVE)
        float deCerca = cuantoN * (1. - smoothstep(12., 40., distance(vMundo, cameraPosition)));
        if (deCerca > .01) {
          vec3 nx = texture2D(tRocaN, q.zy).xyz * 2. - 1., ny = texture2D(tRocaN, q.xz).xyz * 2. - 1., nz = texture2D(tRocaN, q.xy).xyz * 2. - 1.;
          normal = normalize(normal + (viewMatrix * vec4(vec3(0., nx.y, nx.x) * w.x + vec3(ny.x, 0., ny.y) * w.y + vec3(nz.x, nz.y, 0.) * w.z, 0.)).xyz * .8 * deCerca);
        }
        #endif`);
  };
  return m;
}
