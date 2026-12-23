import * as T from 'three';
import type { DatosChunk } from './chunks';
import { CLASE, ORILLA, azarDe, manchon, resto, suave, type Suelos } from './suelos';

/**
 * Arbustos, yuyos altos y piedras sueltas alrededor del que mira. No salen de un relevamiento: se reparten por regla, siempre iguales en cada lugar.
 * Se siembran por baldosas y se dibujan juntos: un dibujo instanciado por modelo y nivel de detalle, solo con lo que entra en el cuadro.
 */
const tactil = typeof matchMedia !== 'undefined' && matchMedia('(pointer:coarse)').matches;
export const LADO = 25; // metros de la baldosa
/** Hasta dónde se ve lo más grande, desde dónde va el modelo simple, hasta dónde da sombra, y altura de vuelo desde la que no se dibuja. */
const NIVEL = tactil ? { alcance: 80, cerca: 12, sombra: 0, techo: 60 } : { alcance: 160, cerca: 28, sombra: 60, techo: 120 };
const POR_METRO = tactil ? 60 : 125, MINIMO = tactil ? 14 : 24; // cada cosa se ve hasta tantos metros por metro de alto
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
};
export const NOMBRES = Object.keys(MODELOS);
const DE: Record<Clase, number[]> = { arbusto: [0, 0, 1, 2], yuyo: [3, 3, 3, 4], piedra: [5, 6, 7, 8, 8, 8] };

export interface Planta { modelo: number; x: number; y: number; z: number; alto: number; ancho: number; giro: number; azar: number }

/** Siembra una baldosa. El que llama la va empujando, para repartir el trabajo entre cuadros. */
export function* sembrar(suelos: Suelos, i: number, j: number, datos: DatosChunk[]): Generator<void, Planta[]> {
  const { r } = suelos, x0 = i * LADO, z0 = j * LADO, l: Planta[] = [], M = 3;
  if (!r.adentro(x0, z0, LADO) || !r.adentro(x0 + LADO, z0 + LADO, LADO)) return l;
  const sitio = yield* suelos.mirar({ x0: x0 - M, y0: -z0 - LADO - M, x1: x0 + LADO + M, y1: -z0 + M }, datos), h1 = azarDe(i + 0.3, j), h2 = azarDe(j + 31.7, i);
  for (let k = 0; k < INTENTOS; k++) {
    if (k % 12 === 11) yield;
    const a1 = azarDe(k + 0.21, h1 * 83), a2 = azarDe(k + 0.77, h2 * 61), a3 = resto(a1 * 91.7 + a2 * 17.3), a4 = resto(a1 * 37.1 + a2 * 53.9);
    const x = x0 + resto(h1 + k * 0.7548776662466927 + a1 * 0.03) * LADO, z = z0 + resto(h2 + k * 0.5698402909980532 + a2 * 0.03) * LADO;
    if (!sitio.en(x, z) || sitio.clase === CLASE.pasto) continue; // la plaza y los canteros están cuidados
    const { clase, vigor, casa } = sitio, m = manchon(x / 2.6, z / 2.6), orilla = 1 - suave(1, ORILLA, sitio.orilla(x, z)), abierto = clase === CLASE.terreno ? 1 : 0.2 + 0.8 * suave(4, 14, casa);
    const [px, pz] = r.pendiente(x, z, 2), cuesta = Math.hypot(px, pz); if (cuesta > 0.85) continue;
    const alta = 1 - suave(1450, 1700, sitio.piso), banquina = clase === CLASE.borde || vigor < 1 ? 1 : 0;
    const pArbusto = (0.02 + 0.2 * m * m + 0.1 * orilla) * abierto * alta * (banquina ? 0.35 : 1), pYuyo = (0.08 + 0.26 * m + 0.2 * orilla + 0.12 * banquina) * abierto * alta, pPiedra = (0.09 + 0.2 * (1 - m) * suave(0.1, 0.5, cuesta) + 0.24 * orilla + 0.08 * banquina + 0.1 * (1 - alta)) * abierto;
    const que: Clase | null = a3 < pArbusto ? 'arbusto' : a3 < pArbusto + pYuyo ? 'yuyo' : a3 < pArbusto + pYuyo + pPiedra ? 'piedra' : null; if (!que) continue;
    const modelo = DE[que][Math.floor(a4 * DE[que].length)], { ancho, alto: [de, a, raro] } = MODELOS[NOMBRES[modelo]];
    const alto = (de + (a - de) * a1 ** raro) * (que === 'piedra' ? 1 : 0.7 + 0.3 * m) * (banquina && que === 'piedra' ? 0.5 : 1), gordo = 0.85 + 0.4 * a2, radio = alto * ancho * gordo;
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

const PASO = 19; // números por planta: matriz y color
interface Baldosa { i: number; j: number; l: Planta[]; d: Float32Array; caja: T.Sphere }
/** Un modelo en un nivel de detalle: lo que se ve en este cuadro, seguido. */
class Tanda {
  n = 0; readonly malla: T.InstancedMesh; private cap = 0;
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

export class Maleza {
  readonly grupo = new T.Group();
  /** Lo que tardó el armado en el último cuadro, en ms (para medir). */
  armado = 0;
  private hechas = new Map<string, Baldosa>(); private faltan: { i: number; j: number }[] = [];
  private obra: { i: number; j: number; pasos: Generator<void, Planta[]> } | null = null;
  private cerca: Tanda[]; private lejos: Tanda[]; private sombra: Tanda[];
  private ci = NaN; private cj = NaN; private mirado = 0; private cambio = true; private pos = new T.Vector3(1e9, 0, 0); private dir = new T.Vector3(); private cual = new T.Vector2(NaN, 0); // último cuadro armado
  private sx = NaN; private sz = NaN; private sombraVieja = false;
  private cono = new T.Frustum(); private m4 = new T.Matrix4(); private bola = new T.Sphere(); private v = new T.Vector3();
  private u = { tiempo: { value: 0 } }; private dens = 1;

  constructor(formas: DatosMaleza, private suelos: Suelos, private datos: (x0: number, z0: number, x1: number, z1: number) => DatosChunk[] | null, version: string) {
    const planta = materialPlanta(this.u), mata = materialPlanta(this.u), piedra = materialPiedra(version), negro = new T.MeshBasicMaterial(); mata.defines = { ...mata.defines, FINO: '' }; // ver render.ts
    const geos = NOMBRES.map((n) => { const { clase } = MODELOS[n]; return n === 'coiron' ? { cerca: coiron(18, true), lejos: coiron(9, false) } : { cerca: figura(formas[n].cerca, clase, clase === 'arbusto' ? 420 : 0), lejos: figura(formas[n].lejos, clase, clase === 'arbusto' ? 90 : 0) }; });
    const tanda = (g: T.BufferGeometry, k: number) => { const t = new Tanda(g, MODELOS[NOMBRES[k]].clase === 'piedra' ? piedra : NOMBRES[k] === 'coiron' ? mata : planta); t.malla.receiveShadow = true; this.grupo.add(t.malla); return t; };
    this.cerca = geos.map((g, k) => tanda(g.cerca, k)); this.lejos = geos.map((g, k) => tanda(g.lejos, k));
    // La sombra se recalcula solo al desplazarse, y tiene que traer también lo que está fuera del cuadro: va en dibujos propios, que en la imagen no salen
    this.sombra = NIVEL.sombra ? geos.map((g) => {
      const t = new Tanda(g.lejos, negro), { malla } = t; malla.castShadow = true; malla.count = 0;
      malla.onBeforeShadow = () => { malla.count = t.n; }; malla.onAfterShadow = () => { malla.count = 0; };
      this.grupo.add(malla); return t;
    }) : [];
  }
  static async cargar(suelos: Suelos, datos: (x0: number, z0: number, x1: number, z1: number) => DatosChunk[] | null, version: string) {
    const r = await fetch(`./texturas/maleza.json?v=${version}`); if (!r.ok) throw new Error(`maleza.json: ${r.status}`);
    return new Maleza(await r.json(), suelos, datos, version);
  }

  /** De 0 (apagado, no gasta nada) a 1. Se puede cambiar en cualquier momento. */
  get densidad() { return this.dens; }
  set densidad(v: number) { this.dens = Math.min(1, Math.max(0, v || 0)); this.cambio = this.sombraVieja = true; }

  /** Una vez por cuadro, con la cámara ya ubicada. `alto`: metros sobre el piso; `t`: segundos. Devuelve true si cambió algo que da sombra. */
  actualizar(camara: T.PerspectiveCamera, alto: number, t: number): boolean {
    const { x, z } = camara.position, R = NIVEL.alcance, L = LADO, antes = this.grupo.visible; this.armado = 0;
    this.grupo.visible = this.dens > 0 && alto < NIVEL.techo;
    if (!this.grupo.visible) return antes;
    this.u.tiempo.value = t % 3600;
    const ci = Math.floor(x / L), cj = Math.floor(z / L), lejania = (i: number, j: number) => Math.hypot(Math.max(i * L - x, 0, x - i * L - L), Math.max(j * L - z, 0, z - j * L - L));
    if (ci !== this.ci || cj !== this.cj || t - this.mirado > 0.5) {
      this.ci = ci; this.cj = cj; this.mirado = t; this.faltan = []; const q = Math.ceil(R / L), o = this.obra;
      for (const [k, b] of this.hechas) if (lejania(b.i, b.j) > R + L) { this.hechas.delete(k); this.cambio = true; }
      if (o && lejania(o.i, o.j) > R + L) this.obra = null;
      for (let j = cj - q; j <= cj + q; j++) for (let i = ci - q; i <= ci + q; i++) if (lejania(i, j) < R && !this.hechas.has(`${i}_${j}`) && !(this.obra?.i === i && this.obra.j === j)) this.faltan.push({ i, j });
      this.faltan.sort((a, b) => lejania(b.i, b.j) - lejania(a.i, a.j)); // la más cercana, al final
    }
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
    const t0 = performance.now(), tope = this.faltan.length > 25 ? 1 : 0.4;
    do {
      if (!this.obra) {
        const f = this.faltan.pop(); if (!f) break;
        const M = 53, d = this.datos(f.i * LADO - M, f.j * LADO - M, f.i * LADO + LADO + M, f.j * LADO + LADO + M); if (!d) continue;
        this.obra = { ...f, pasos: sembrar(this.suelos, f.i, f.j, d) };
      }
      const p = this.obra.pasos.next();
      if (p.done) { this.plantar(this.obra.i, this.obra.j, p.value); this.obra = null; }
    } while (performance.now() - t0 < tope);
    this.armado = performance.now() - t0;
  }

  private plantar(i: number, j: number, l: Planta[]) {
    const d = new Float32Array(l.length * PASO), m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), s = new T.Vector3(), p = new T.Vector3(), c = new T.Color(), c2 = new T.Color(), caja = new T.Box3();
    l.forEach((a, k) => {
      const { color, clase } = MODELOS[NOMBRES[a.modelo]], w = a.alto * a.ancho;
      e.set(clase === 'piedra' ? (a.azar - 0.5) * 0.5 : 0, a.giro, clase === 'piedra' ? (0.5 - a.azar) * 0.4 : 0);
      m.compose(p.set(a.x, a.y, a.z), q.setFromEuler(e), s.set(w, a.alto, w)).toArray(d, k * PASO); caja.expandByPoint(p);
      if (color) c.set(color[0]).lerp(c2.set(color[1]), a.azar); else c.setScalar(0.75 + a.azar * 0.5);
      c.toArray(d, k * PASO + 16);
    });
    const bola = l.length ? caja.getBoundingSphere(new T.Sphere()) : new T.Sphere(); bola.radius += 2.5;
    this.hechas.set(`${i}_${j}`, { i, j, l, d, caja: bola }); this.cambio = true;
    if (Math.hypot(bola.center.x - this.pos.x, bola.center.z - this.pos.z) < NIVEL.sombra + LADO) this.sombraVieja = true;
  }

  /** Pone en cada tanda lo que se ve desde acá. */
  private juntar(camara: T.PerspectiveCamera) {
    this.cono.setFromProjectionMatrix(this.m4.multiplyMatrices(camara.projectionMatrix, camara.matrixWorldInverse), camara.coordinateSystem);
    const { x, y, z } = camara.position; for (const t of this.cerca) t.n = 0; for (const t of this.lejos) t.n = 0;
    for (const { l, d, caja } of this.hechas.values()) {
      const lejos = caja.center.distanceTo(camara.position); this.bola.copy(caja).radius += 1.5 + lejos * 0.05;
      if (!l.length || lejos - caja.radius > NIVEL.alcance || !this.cono.intersectsSphere(this.bola)) continue;
      for (let k = 0; k < l.length; k++) {
        const a = l[k]; if (a.azar >= this.dens && this.dens < 1) continue;
        const D = Math.hypot(a.x - x, a.y - y, a.z - z) - 1.5;
        if (D < alcanceDe(a.alto)) (D < NIVEL.cerca ? this.cerca : this.lejos)[a.modelo].poner(d, k * PASO);
      }
    }
    for (const t of this.cerca) t.subir(); for (const t of this.lejos) t.subir();
  }

  private sombrear(x: number, z: number): boolean {
    if (!this.sombra.length) return false;
    for (const t of this.sombra) t.n = 0;
    for (const { l, d } of this.hechas.values()) for (let k = 0; k < l.length; k++) {
      const a = l[k]; if (a.alto > 0.25 && (a.azar < this.dens || this.dens === 1) && Math.hypot(a.x - x, a.z - z) < NIVEL.sombra) this.sombra[a.modelo].poner(d, k * PASO);
    }
    for (const t of this.sombra) { t.subir(); t.malla.count = 0; }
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
    const s = (l: Tanda[]) => l.reduce((n, t) => n + t.n, 0), todas = [...this.cerca, ...this.lejos];
    return { baldosas: this.hechas.size, faltan: this.faltan.length, cerca: s(this.cerca), lejos: s(this.lejos), sombra: s(this.sombra), dibujos: todas.filter((t) => t.n).length, triangulos: todas.reduce((n, t) => n + (t.n * t.g.attributes.position.count) / 3, 0) };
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

function materialPlanta(u: Record<string, T.IUniform>) {
  const m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float tiempo;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>${ACHICAR}
        float mece = position.y * position.y * .035; transformed.xz += mece * vec2(sin(tiempo * 1.7 + pie.x * .8 + position.z * 3.), cos(tiempo * 1.4 + pie.z * .9 + position.x * 3.));`);
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  return m;
}

/** Piedra con la misma textura que las del arroyo, proyectada desde tres lados, y musgo arriba en algunas. */
function materialPiedra(version: string) {
  const m = new T.MeshLambertMaterial({ vertexColors: true }), t = new T.TextureLoader().load(`./texturas/suelos/roca.jpg?v=${version}`);
  t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
  m.onBeforeCompile = (s) => {
    s.uniforms.tRoca = { value: t };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo, vNor;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>${ACHICAR}\nvMundo = (instanceMatrix * vec4(position, 1.)).xyz; vNor = mat3(instanceMatrix) * objectNormal;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMundo, vNor; uniform sampler2D tRoca;')
      .replace('#include <map_fragment>', `
        vec3 n = normalize(vNor), w = pow(abs(n), vec3(4.)); w /= w.x + w.y + w.z; vec3 q = vMundo / 1.6;
        diffuseColor.rgb *= (texture2D(tRoca, q.zy).rgb * w.x + texture2D(tRoca, q.xz).rgb * w.y + texture2D(tRoca, q.xy).rgb * w.z) * 1.35;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.075, .1, .035), smoothstep(.35, .85, n.y) * smoothstep(.2, .34, texture2D(tRoca, vMundo.xz / 4.3).r) * .5);`);
  };
  return m;
}
