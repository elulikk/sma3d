import * as T from 'three';
import { marcar } from './dios/dano';
import { llenar } from './portero';
import { ENCIMA, cajaDe } from './centro';
import { dentroDe } from './relieve';
import { definir } from './ambiente';
import { Mapa, shaderConRelieve } from './normales';
import type { Tablero } from './calles';
import type { Rampa } from './rampas';
import { AGUA_A, ruido as manchas } from './orillas';

/**
 * datos/arroyos.json (herramientas/12_arroyo.py), en (este, norte). `e`: una estación cada 2 m, aguas abajo, de a siete números:
 * orilla izquierda, orilla derecha, altura de cada una y nivel del agua. `huecos`: dónde se saca el terreno, porque el cauce va hundido.
 */
export interface DatosArroyos {
  /** `pie` (orillas.ts): por estación y orilla, dónde queda la línea del agua; cuanto más al medio, más tendida la barranca. */
  cauces: { nombre: string; e: number[]; pie?: number[] }[]; huecos: number[][][];
  /** Los que cruza una calle traen `rampa` (herramientas/15_puentes.py), y líneas de hormigón: bajo las puntas del tablero, contra el cauce y de cordón. */
  puentes: { piso: number[]; lados: number[][]; vereda: boolean; rampa?: Rampa; estribos?: number[][]; aletas?: number[][]; cordon?: number[][]; /** Baranda de caño marrón en vez de tablones claros. */ hierro?: boolean }[];
  pasarelas: number[][]; // dos puntas, ancho, y altura de cada punta
}

/** Los puentes que suben por una rampa. */
export const conRampa = (d: DatosArroyos) => d.puentes.filter((p): p is typeof p & Tablero => !!p.rampa);

const POR = 7, CADA = 2, TRAMO = 64; // estaciones por tramo: 128 m, lo que se descarta junto
/** Corte del cauce, de orilla a orilla: posición (-1 a 1) y altura (1 = arriba, 0 = nivel del agua, negativo = metros abajo del agua). */
const CORTE: [number, number][] = [[-1, 1], [-0.9, 0.9], [-0.74, 0.2], [-0.62, -0.08], [-0.4, -0.26], [-0.1, -0.36], [0.2, -0.33], [0.46, -0.22], [0.64, -0.08], [0.76, 0.22], [0.9, 0.88], [1, 1]];
const OJOS_PUENTE = 0.02;

/** Una piedra: dónde, a qué distancia sobre el cauce, radio y cuánto asoma. */
export interface Piedra { x: number; z: number; agua: number; s: number; t: number; r: number; alto: number; giro: number; forma: number; tono: number }

const sorteo = (s: number) => () => ((s = (s * 48271 + 11) % 2147483647) / 2147483647);
/** Profundidad del cauce en una posición del corte. */
const fondo = (t: number) => { let i = 1; while (i < CORTE.length - 1 && CORTE[i][0] < t) i++; const [a, b] = [CORTE[i - 1], CORTE[i]]; return a[1] + (b[1] - a[1]) * Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))); };

/** Un cauce como regla: metros aguas abajo y posición entre orillas. */
class Cauce {
  readonly n: number; readonly largo: number;
  constructor(readonly nombre: string, readonly e: number[], private pie?: number[]) { this.n = e.length / POR; this.largo = (this.n - 1) * CADA; }
  /** Por estación, cuánto se le puede dar forma a la barranca: 0 junto a un puente, 1 lejos. */
  forma?: Float32Array;
  /** Dónde queda la línea del agua de una orilla (0 izquierda, 1 derecha). */
  private aguaEn(i: number, lado: number) {
    if (!this.pie) return AGUA_A[lado]; const k = Math.min(this.n - 2, Math.max(0, Math.floor(i))), f = Math.min(1, Math.max(0, i - k)), a = this.pie[k * 2 + lado]; return a + (this.pie[k * 2 + 2 + lado] - a) * f;
  }
  /** Cuánto tiene de tendida la barranca ahí: de 0, a pique, a 1. */
  tendida(i: number, t: number) { const lado = t < 0 ? 0 : 1; return Math.min(1, Math.max(0, (AGUA_A[lado] - this.aguaEn(i, lado)) / 0.3)); }
  /** Las posiciones del corte se estiran según dónde está el agua: esta es la que se ve entre las orillas. */
  private fisica(i: number, t: number) {
    const lado = t < 0 ? 0 : 1, a = Math.abs(t), c = AGUA_A[lado]; if (a >= 1 || !this.pie) return t; const p = this.aguaEn(i, lado); return Math.sign(t) * (a <= c ? (a * p) / c : p + ((a - c) * (1 - p)) / (1 - c));
  }
  /** Y al revés: qué posición del corte cae en un lugar entre las orillas. */
  corte(i: number, q: number) {
    const lado = q < 0 ? 0 : 1, a = Math.abs(q), c = AGUA_A[lado]; if (a >= 1 || !this.pie) return q; const p = this.aguaEn(i, lado); return Math.sign(q) * (a <= p ? (a * c) / p : c + ((a - p) * (1 - c)) / (1 - p));
  }
  /** x, z, altura del borde y agua en una estación (admite fracciones) y una posición del corte. */
  punto(i: number, t: number) {
    const k = Math.min(this.n - 2, Math.max(0, Math.floor(i))), f = i - k, a = k * POR, b = a + POR, { e } = this, v = (o: number) => e[a + o] + (e[b + o] - e[a + o]) * f, u = (this.fisica(i, t) + 1) / 2;
    return { x: v(0) + (v(2) - v(0)) * u, z: -(v(1) + (v(3) - v(1)) * u), borde: v(4) + (v(5) - v(4)) * u, agua: v(6), ancho: Math.hypot(v(2) - v(0), v(3) - v(1)) };
  }
  altura(i: number, t: number) {
    const p = this.punto(i, t), h = fondo(t); if (h <= 0) return p.agua + h * Math.min(1, p.ancho / 9 + 0.25);
    // La barranca no es un molde: según el lugar baja a pique o se tiende en playa, con el borde y la línea del agua donde estaban
    const k = Math.min(this.n - 1, Math.max(0, Math.round(i))), tiende = this.tendida(i, t), lado = t < 0 ? 0 : 1, u = Math.max(0, (Math.abs(t) - AGUA_A[lado]) / (1 - AGUA_A[lado]));
    const pique = h < 1 ? h ** Math.exp(manchas(p.x / 4.3, p.z / 4.3, 41) * 1.1 * (this.forma?.[k] ?? 1) * (1 - tiende)) : h;
    return p.agua + (p.borde - p.agua) * (pique + (Math.min(1, u) ** 1.15 - pique) * tiende);
  }
  private caja?: number[];
  /** Qué altura tiene este cauce en un lugar de adentro, o null si cae afuera. */
  en(x: number, z: number): number | null {
    const { e } = this; if (!this.caja) { this.caja = [Infinity, Infinity, -Infinity, -Infinity]; for (let o = 0; o < e.length; o += POR) for (const q of [0, 2]) { this.caja[0] = Math.min(this.caja[0], e[o + q]); this.caja[1] = Math.min(this.caja[1], e[o + q + 1]); this.caja[2] = Math.max(this.caja[2], e[o + q]); this.caja[3] = Math.max(this.caja[3], e[o + q + 1]); } }
    const [a, b, c, d] = this.caja, y = -z; if (x < a - 1 || x > c + 1 || y < b - 1 || y > d + 1) return null; let mejor = 1.1, sale: number | null = null;
    for (let i = 0; i < this.n; i++) { const o = i * POR, ax = e[o], ay = e[o + 1], dx = e[o + 2] - ax, dy = e[o + 3] - ay, q = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy); if (q < 0 || q > 1) continue; const l = Math.hypot(ax + dx * q - x, ay + dy * q - y); if (l < mejor) { mejor = l; sale = this.altura(i, this.corte(i, q * 2 - 1)); } } return sale;
  }
  /** Los que se dibujaron con el editor. */
  get propio() { return this.nombre.startsWith('propio '); }
  /** Cuánto cae el agua por metro, promediado en 12 m: donde cae más, hay rápidos y más piedras. */
  caida(i: number) { const a = Math.max(0, Math.round(i) - 3), b = Math.min(this.n - 1, Math.round(i) + 3); return Math.max(0, (this.e[a * POR + 6] - this.e[b * POR + 6]) / ((b - a) * CADA || 1)); }
}

/** Reparte las piedras: siempre las mismas para cada cauce. Vienen en manchones, más donde el agua cae. */
export function sembrar(c: { n: number; punto: Cauce['punto']; altura: Cauce['altura']; caida: Cauce['caida'] }, semilla: number): Piedra[] {
  let azar = sorteo(semilla * 7919 + 13); const l: Piedra[] = [], fase = azar() * 9;
  for (let i = 1; i < c.n - 1; i++) {
    azar = sorteo(((semilla * 7919 + i * 7368787) % 2147483646) + 1); azar(); azar(); // cada estación, su sorteo: cambiar un tramo no mueve las piedras de los demás
    const s = i * CADA, manchon = Math.max(0, Math.sin(s / 17 + fase) * 0.6 + Math.sin(s / 41 + fase * 3) * 0.6 + 0.25), ancho = c.punto(i, 0).ancho;
    const cuantas = (0.9 + manchon * 4.6 + Math.min(2.5, c.caida(i) * 60)) * Math.min(1.4, ancho / 9);
    for (let q = Math.floor(cuantas + azar()); q > 0; q--) {
      const orilla = azar() < 0.36, t = orilla ? (azar() < 0.5 ? -1 : 1) * (0.5 + azar() * 0.32) : azar() * 1.1 - 0.55, k = i + azar() - 0.5;
      const r = Math.min(ancho * 0.11, 0.13 + azar() ** 2.6 * (0.6 + manchon * 0.5)), p = c.punto(k, t), y = c.altura(k, t);
      const asoma = y > p.agua ? y - p.agua + r * 0.35 : r * (0.15 + azar() * 0.55); // las del medio salen un poco del agua
      l.push({ x: p.x, z: p.z, agua: p.agua, s: k * CADA, t, r, alto: asoma, giro: azar() * 6.283, forma: Math.floor(azar() * 4), tono: azar() });
    }
    // Canto suelto en la línea del agua, a los dos lados: chico, no frena el paso
    for (const lado of [-1, 1]) for (let q = Math.floor(manchon * 2.4 + azar()); q > 0; q--) {
      const t = lado * (0.6 + azar() * 0.18), k = i + azar() - 0.5, r = Math.min(ancho * 0.06, 0.12 + azar() ** 2 * 0.3), p = c.punto(k, t), y = c.altura(k, t);
      l.push({ x: p.x, z: p.z, agua: p.agua, s: k * CADA, t, r, alto: Math.max(y - p.agua, 0) + r * 0.4, giro: azar() * 6.283, forma: Math.floor(azar() * 4), tono: azar() });
    }
  }
  return l;
}

/** Piedra redondeada, de unos 160 triángulos, con radio 1. */
export function roca(semilla: number) {
  const g = new T.IcosahedronGeometry(1, 3), p = g.attributes.position as T.BufferAttribute, azar = sorteo(semilla * 131 + 7), v = new T.Vector3();
  const cortes = Array.from({ length: 7 }, () => ({ n: new T.Vector3(azar() - 0.5, azar() - 0.4, azar() - 0.5).normalize(), d: 0.68 + azar() * 0.22 })), f = [azar() * 6, azar() * 6, azar() * 6];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    let r = 1 + 0.07 * Math.sin(v.x * 3 + f[0]) + 0.07 * Math.sin(v.z * 4 + f[1]) + 0.04 * Math.sin(v.y * 7 + v.x * 5 + f[2]);
    for (const { n, d } of cortes) { const c = v.dot(n) * r; if (c > d) r *= 1 - (1 - d / c) * 0.8; } // caras gastadas
    p.setXYZ(i, v.x * r, v.y * r * 0.72, v.z * r * 0.85);
  }
  const s = suave(g); s.computeBoundingSphere(); return s;
}
/** Las normales promedian entre caras que comparten punto: la piedra se ve redonda y no facetada. */
export function suave(g: T.BufferGeometry) {
  const p = g.attributes.position, m = new Map<string, number>(), pos: number[] = [], idx: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const v = [p.getX(i), p.getY(i), p.getZ(i)], k = v.map((q) => q.toFixed(3)).join(); let j = m.get(k);
    if (j === undefined) { m.set(k, (j = pos.length / 3)); pos.push(...v); } idx.push(j);
  }
  const s = new T.BufferGeometry(); s.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); s.setIndex(idx); s.computeVertexNormals(); return s;
}

const LECHO_N = new Mapa('lecho-n.jpg');
export const ROCA_N = new Mapa('roca-n.jpg');
const PX = 8, FILAS = 48; // el mapa de espuma: 8 puntos por metro a lo largo, 48 a lo ancho

export class Arroyos {
  readonly grupo = new T.Group();
  piedras!: Piedra[][];
  private cauces!: Cauce[]; private cajas!: { x0: number; y0: number; x1: number; y1: number }[]; private barandas!: { ax: number; az: number; bx: number; bz: number }[]; private losas!: { t: number[][]; x0: number; y0: number; x1: number; y1: number }[]; private sobre!: { a: number[][]; x0: number; y0: number; x1: number; y1: number }[];
  private mAgua?: T.Material; private uT = { value: 0 }; private tramos: { x: number; z: number; piedras: T.Object3D[]; todo: T.Object3D }[] = [];

  constructor(public d: DatosArroyos) { this.poner(d); }
  private poner(d: DatosArroyos) {
    this.d = d;
    this.cauces = d.cauces.map((c) => new Cauce(c.nombre, c.e, c.pie));
    this.cajas = d.huecos.map((h) => cajaDe(h[0]));
    this.sobre = d.pasarelas.map((p) => { const a = [tabla(p)]; return { a, ...cajaDe(a[0]) }; });
    this.losas = d.puentes.filter((p) => p.piso.length).map(({ piso: v }) => ({ t: Array.from({ length: v.length / 6 }, (_, i) => v.slice(i * 6, i * 6 + 6)), ...cajaDe(v) }));
    this.barandas = d.puentes.flatMap((p) => p.lados.flatMap((l) => Array.from({ length: l.length / 2 - 1 }, (_, i) => ({ ax: l[i * 2], az: -l[i * 2 + 1], bx: l[i * 2 + 2], bz: -l[i * 2 + 3] }))));
    for (const c of this.cauces) c.forma = Float32Array.from({ length: c.n }, (_, i) => {
      const p = c.punto(i, 0), m = p.ancho / 2; let d = Infinity; for (const l of this.losas) d = Math.min(d, Math.hypot(Math.max(0, l.x0 - p.x, p.x - l.x1), Math.max(0, l.y0 + p.z, -p.z - l.y1)) - m);
      return Math.min(1, Math.max(0, (d - 4) / 8));
    });
    const estorba = (p: Piedra) => p.r > 0.45 && [0, 1.8, 4, 6.5].some((d) => [0, 1, 2, 3, 4, 5, 6, 7].some((k) => this.enTablero(p.x + d * Math.cos(k * 0.785), p.z + d * Math.sin(k * 0.785)))); // bajo un puente, ninguna que tape el paso
    this.piedras = this.cauces.map((c, k) => { const l = sembrar(c, k + 1).filter((p) => !estorba(p)), otros = this.otros(c); return otros.length ? l.filter((p) => !otros.some((o) => o.en(p.x, p.z) !== null && (o.propio || c.propio))) : l; });
  }

  /** Con quiénes se une un cauce dibujado: ahí las orillas se abren. Entre los del mapa no cambia nada. */
  private otros(c: Cauce) { return this.cauces.filter((o) => o !== c && (o.propio || c.propio)); }
  /** Si en ese punto el terreno está sacado. */
  enHueco(x: number, z: number) { return this.d.huecos.some((h, i) => { const c = this.cajas[i]; return x > c.x0 && x < c.x1 && -z > c.y0 && -z < c.y1 && dentroDe(h, x, -z); }); }
  /** Si en ese punto hay un tablero de puente. */
  enTablero(x: number, z: number) { return this.losas.some((l) => x > l.x0 && x < l.x1 && -z > l.y0 && -z < l.y1 && l.t.some((t) => dentroDe([t], x, -z))); }
  /** Si ahí se camina por el cauce, y no por arriba de un puente o una pasarela. `abajo`: se viene por el cauce, y un tablero pasa por encima. */
  private enCauce(x: number, z: number, abajo = false) { return (this.enHueco(x, z) || (abajo && this.enTablero(x, z))) && !this.sobre.some((s) => x > s.x0 && x < s.x1 && -z > s.y0 && -z < s.y1 && dentroDe(s.a, x, -z)); }
  /** Cuánto baja el piso respecto del terreno: en el cauce, hasta el lecho; sobre una pasarela o un puente, nada. */
  hondura(x: number, z: number, terreno: number, abajo = false) {
    if (!this.enCauce(x, z, abajo)) return 0;
    let mejor = Infinity, y = terreno;
    for (const c of this.cauces) for (let i = 0; i < c.n; i++) {
      const o = i * POR, { e } = c, ax = e[o], ay = e[o + 1]; if (Math.abs(ax - x) > 30 || Math.abs(ay + z) > 30) continue; // ningún cauce es tan ancho
      const dx = e[o + 2] - ax, dy = e[o + 3] - ay, q = Math.min(1, Math.max(0, ((x - ax) * dx + (-z - ay) * dy) / (dx * dx + dy * dy))), l = Math.hypot(ax + dx * q - x, ay + dy * q + z);
      if (l < mejor) { mejor = l; y = c.altura(i, c.corte(i, q * 2 - 1)); }
    }
    for (const c of this.cauces) if (c.propio) { const a = c.en(x, z); if (a !== null) for (const o of this.cauces) y = Math.min(y, a, o === c ? y : o.en(x, z) ?? y); }
    return Math.max(this.enHueco(x, z) ? 0 : 0.01, terreno - y); // abajo de un tablero nunca da cero: así se sabe que hay techo
  }
  /** Si un paso choca contra la baranda de un puente. Solo frena al acercarse o al cruzarla: si se aparece encima, se puede salir. */
  private enBaranda(x: number, z: number, deX: number, deZ: number) {
    const lado = (ax: number, az: number, bx: number, bz: number, px: number, pz: number) => (bx - ax) * (pz - az) - (bz - az) * (px - ax) > 0, corto = Math.hypot(x - deX, z - deZ) < 3;
    return this.barandas.some(({ ax, az, bx, bz }) => {
      if (x < Math.min(ax, bx) - 3 || x > Math.max(ax, bx) + 3 || z < Math.min(az, bz) - 3 || z > Math.max(az, bz) + 3) return false;
      const u = bx - ax, v = bz - az, d = (a: number, b: number) => { const f = Math.min(1, Math.max(0, ((a - ax) * u + (b - az) * v) / (u * u + v * v || 1))); return Math.hypot(ax + u * f - a, az + v * f - b); }, n = d(x, z);
      return (n < 0.35 && n < d(deX, deZ)) || (corto && lado(ax, az, bx, bz, x, z) !== lado(ax, az, bx, bz, deX, deZ) && lado(deX, deZ, x, z, ax, az) !== lado(deX, deZ, x, z, bx, bz));
    });
  }
  /** Si un paso desde (deX, deZ) choca contra una baranda o contra una piedra grande del cauce. Por arriba de un puente no frenan las piedras; por abajo, no frena la baranda. */
  choca(x: number, z: number, deX = x, deZ = z, abajo = false) { return (!abajo && this.enBaranda(x, z, deX, deZ)) || this.enPiedra(x, z, abajo); }
  private enPiedra(x: number, z: number, abajo: boolean) { return this.enCauce(x, z, abajo) && this.piedras.some((l) => l.some((p) => p.r > 0.45 && Math.abs(p.x - x) < 1 && Math.hypot(p.x - x, p.z - z) < p.r * 0.8)); } // primero el cauce, que es barato: el auto pregunta por 20 puntos en cada paso

  /** Texturas que todavía no se pidieron: se bajan al acercarse por primera vez a un arroyo. */
  private faltan: [T.Texture, string][] = [];

  /** Otros cauces, con las mismas texturas (editor). */
  cambiar(d: DatosArroyos) {
    this.poner(d); const simple = !!this.mAgua?.defines && 'SIMPLE' in this.mAgua.defines; this.grupo.traverse((o) => { const m = o as T.InstancedMesh; m.geometry?.dispose(); if (m.isInstancedMesh) m.dispose(); }); this.grupo.clear(); this.tramos = []; this.tEspuma?.dispose(); this.mAgua?.dispose(); this.rehacer?.(); if (simple) this.simple(true);
  }
  private rehacer?: () => void; private tEspuma?: T.Texture;

  armar(altura: (x: number, z: number) => number, escalon: (x: number, z: number) => number, ruido: T.Texture, bruma: T.Color, sol: T.Vector3, version: string) {
    const cargar = (f: string, color: boolean) => { const t = new T.Texture(); this.faltan.push([t, `./texturas/suelos/${f}?v=${version}`]); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (color) t.colorSpace = T.SRGBColorSpace; return t; };
    const tex = { lecho: cargar('lecho.jpg', true), roca: cargar('roca.jpg', true), agua: cargar('agua.png', false) }, mLecho = materialLecho(tex, ruido), mRoca = materialRoca(tex);
    this.rehacer = () => {
    const total = this.cauces.reduce((s, c) => s + Math.ceil((c.n - 1) / TRAMO), 0), W = (TRAMO * CADA) * PX, espuma = new Uint8Array(W * FILAS * total * 4), tE = new T.DataTexture(espuma, W, FILAS * total);
    tE.minFilter = tE.magFilter = T.LinearFilter; tE.needsUpdate = true;
    const mAgua = materialAgua(tex, tE, this.uT, bruma, sol), formas = [0, 1, 2, 3].map(roca);
    this.mAgua = mAgua; this.tEspuma = tE; let fila = 0;
    this.cauces.forEach((c, k) => {
      for (let i0 = 0; i0 < c.n - 1; i0 += TRAMO, fila++) {
        const i1 = Math.min(c.n - 1, i0 + TRAMO), grupo = new T.Group();
        const propias = this.piedras[k].filter((p) => p.s >= i0 * CADA - 6 && p.s < i1 * CADA + 6);
        pintarEspuma(espuma, W, fila, c, i0, propias);
        const lecho = new T.Mesh(this.geoLecho(c, i0, i1, altura), mLecho), agua = new T.Mesh(this.geoAgua(c, i0, i1, fila, total), mAgua);
        lecho.receiveShadow = agua.receiveShadow = true; agua.renderOrder = 1; grupo.add(lecho, agua);
        const suyas = propias.filter((p) => p.s >= i0 * CADA && p.s < i1 * CADA), piedras: T.Object3D[] = [];
        formas.forEach((g, f) => {
          const l = suyas.filter((p) => p.forma === f); if (!l.length) return;
          const m = new T.InstancedMesh(g, mRoca, l.length), m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), col = new T.Color();
          l.forEach((p, i) => {
            const tope = p.r * 0.72 * (0.8 + p.tono * 0.4); e.set((p.tono - 0.5) * 0.5, p.giro, (0.5 - p.tono) * 0.4);
            m.setMatrixAt(i, m4.compose(new T.Vector3(p.x, p.agua + p.alto - tope, p.z), q.setFromEuler(e), new T.Vector3(p.r, p.r * (0.8 + p.tono * 0.4), p.r)));
            const v = 0.72 + p.tono * 0.5; m.setColorAt(i, col.setRGB(v, v * (0.97 + (p.giro % 1) * 0.03), v * (0.9 + (p.giro % 1) * 0.12)));
          });
          m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); piedras.push(m); grupo.add(m);
        });
        // El nivel del agua, por piedra, para que se vean mojadas hasta ahí
        for (const m of piedras as T.InstancedMesh[]) { const l = suyas.filter((p) => formas[p.forma] === m.geometry), g = m.geometry.clone(); g.setAttribute('agua', new T.InstancedBufferAttribute(Float32Array.from(l, (p) => p.agua), 1)); m.geometry = g; }
        const p = c.punto((i0 + i1) / 2, 0); this.tramos.push({ x: p.x, z: p.z, piedras, todo: grupo }); this.grupo.add(grupo);
      }
    });
    tE.needsUpdate = true;
    this.grupo.add(this.puentes(altura, escalon));
    };
    this.rehacer();
    return this;
  }

  /** Agua de un solo color según la profundidad: sin ondas, reflejos ni espuma (ajuste "Agua"). */
  simple(si: boolean) { if (this.mAgua) definir(this.mAgua, 'SIMPLE', si); }

  actualizar(cam: T.Vector3, t: number, version: string) {
    this.uT.value = t; let cerca = false, pronto = false;
    for (const r of this.tramos) { const d = Math.hypot(r.x - cam.x, r.z - cam.z, 0); r.todo.visible = d < 420; pronto ||= d < 700; cerca ||= d < 200; for (const p of r.piedras) p.visible = d < 260; } // de más lejos el terreno tapa el cauce: ahí va pintado
    if (pronto) for (const [x, url] of this.faltan.splice(0)) llenar(x, url).catch(() => console.warn('arroyo', url));
    if (cerca) { LECHO_N.pedir(version); ROCA_N.pedir(version); }
  }

  private geoLecho(c: Cauce, i0: number, i1: number, altura: (x: number, z: number) => number) {
    const pos: number[] = [], alto: number[] = [], idx: number[] = [], m = CORTE.length + 2, otros = this.otros(c);
    for (let i = i0; i <= i1; i++) {
      const fila = CORTE.map(([t]) => { const p = c.punto(i, t), y = c.altura(i, t); const h = fondo(t); return [p.x, y, p.z, h > 0.1 ? Math.min(1, h + 0.35 * c.tendida(i, t)) : h]; }); // tendida, el pasto baja más
      // Solapa: el borde sigue 40 cm por debajo del terreno, para que no quede luz
      const afuera = (t: number) => { const a = c.punto(i, Math.sign(t)), w = 0.8 / a.ancho, p = c.punto(i, t * (1 + w)); return [p.x, altura(p.x, p.z) - 0.05, p.z, 1]; };
      for (const v of [afuera(-1), ...fila, afuera(1)]) { let y = v[1], h = v[3]; for (const o of otros) { const q = o.en(v[0], v[2]); if (q !== null && q - 0.04 < y) { y = q - 0.04; h = Math.min(h, -0.1); } } pos.push(v[0], y, v[2]); alto.push(h); }
    }
    for (let j = 0; j < i1 - i0; j++) for (let k = 0; k < m - 1; k++) { const a = j * m + k, b = a + m; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('alto', new T.Float32BufferAttribute(alto, 1)); g.setIndex(idx); g.computeVertexNormals();
    return g;
  }

  private geoAgua(c: Cauce, i0: number, i1: number, fila: number, total: number) {
    const pos: number[] = [], flujo: number[] = [], uvE: number[] = [], rumbo: number[] = [], idx: number[] = [], ts = [-0.72, -0.5, -0.25, 0, 0.25, 0.5, 0.72];
    for (let i = i0; i <= i1; i++) {
      const a = c.punto(Math.max(0, i - 1), 0), b = c.punto(Math.min(c.n - 1, i + 1), 0), l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      for (const t of ts) {
        const p = c.punto(i, t); pos.push(p.x, p.agua, p.z);
        flujo.push(i * CADA, (t * p.ancho) / 2, Math.min(1, c.caida(i) * 45), p.agua - c.altura(i, t)); rumbo.push((b.x - a.x) / l, (b.z - a.z) / l);
        uvE.push(((i - i0) * CADA * PX + 0.5) / (TRAMO * CADA * PX), (fila * FILAS + 1 + ((t + 1) / 2) * (FILAS - 2)) / (total * FILAS));
      }
    }
    const m = ts.length; for (let j = 0; j < i1 - i0; j++) for (let k = 0; k < m - 1; k++) { const a = j * m + k, b = a + m; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(pos.map((_, i) => +(i % 3 === 1)), 3));
    g.setAttribute('flujo', new T.Float32BufferAttribute(flujo, 4)); g.setAttribute('uvE', new T.Float32BufferAttribute(uvE, 2)); g.setAttribute('rumbo', new T.Float32BufferAttribute(rumbo, 2)); g.setIndex(idx);
    return g;
  }

  /** Tableros de hormigón con baranda donde pasa una calle, y pasarelas de madera. */
  private puentes(altura: (x: number, z: number) => number, escalon: (x: number, z: number) => number) {
    const lotes = { hormigon: [] as number[], madera: [] as number[], metal: [] as number[], tablon: [] as number[], hierro: [] as number[], viga: [] as number[] }, G = 0.42;
    const cuad = (l: number[], a: number[], b: number[], c: number[], d: number[]) => l.push(...a, ...b, ...c, ...a, ...c, ...d);
    /** Viga de sección w × h entre dos puntos, apoyada en y. */
    const viga = (l: number[], a: number[], b: number[], w: number, h: number) => {
      const L = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, nx = (-(b[2] - a[2]) / L) * w / 2, nz = ((b[0] - a[0]) / L) * w / 2, p = (q: number[], s: number, y: number) => [q[0] + nx * s, q[1] + y, q[2] + nz * s];
      cuad(l, p(a, 1, 0), p(b, 1, 0), p(b, 1, h), p(a, 1, h)); cuad(l, p(b, -1, 0), p(a, -1, 0), p(a, -1, h), p(b, -1, h)); cuad(l, p(a, 1, h), p(b, 1, h), p(b, -1, h), p(a, -1, h));
      cuad(l, p(a, -1, 0), p(b, -1, 0), p(b, 1, 0), p(a, 1, 0)); cuad(l, p(a, -1, 0), p(a, 1, 0), p(a, 1, h), p(a, -1, h)); cuad(l, p(b, 1, 0), p(b, -1, 0), p(b, -1, h), p(b, 1, h));
    };
    const poste = (l: number[], x: number, y: number, z: number, w: number, h: number) => viga(l, [x - w / 2, y, z], [x + w / 2, y, z], w, h);
    for (const p of this.d.puentes) {
      for (let i = 0; i < p.piso.length; i += 2) { const x = p.piso[i], z = -p.piso[i + 1]; lotes.hormigon.push(x, altura(x, z) - G, z); }
      for (const l of p.lados) {
        const pts: number[][] = [];
        for (let i = 0; i + 3 < l.length; i += 2) { const L = Math.hypot(l[i + 2] - l[i], l[i + 3] - l[i + 1]), n = Math.max(1, Math.round(L / 1.6)); for (let q = 0; q < n; q++) pts.push([l[i] + (l[i + 2] - l[i]) * q / n, -(l[i + 1] + (l[i + 3] - l[i + 1]) * q / n)]); }
        pts.push([l[l.length - 2], -l[l.length - 1]]);
        const y = pts.map(([x, z]) => altura(x, z) + Math.max(0.15, escalon(x, z)) + 0.05);
        for (let i = 0; i < pts.length; i++) {
          const a = [pts[i][0], y[i], pts[i][1]]; if (p.hierro) poste(lotes.hierro, a[0], a[1], a[2], 0.06, 1); else if (p.rampa) poste(lotes.tablon, a[0], a[1], a[2], 0.11, 0.88); else poste(lotes.metal, a[0], a[1], a[2], 0.08, 1);
          if (!i) continue; const b = [pts[i - 1][0], y[i - 1], pts[i - 1][1]];
          viga(lotes.hormigon, [b[0], b[1] - G - 0.25, b[2]], [a[0], a[1] - G - 0.25, a[2]], 0.3, G + 0.3);
          if (p.hierro) { // pasamanos y tres varillas; debajo, una viga oscura
            viga(lotes.hierro, [b[0], b[1] + 0.98, b[2]], [a[0], a[1] + 0.98, a[2]], 0.07, 0.05); for (const h of [0.28, 0.5, 0.72]) viga(lotes.metal, [b[0], b[1] + h, b[2]], [a[0], a[1] + h, a[2]], 0.02, 0.02);
            viga(lotes.viga, [b[0], b[1] - G - 0.32, b[2]], [a[0], a[1] - G - 0.32, a[2]], 0.34, G + 0.12);
          } else if (p.rampa) for (const h of [0.2, 0.46, 0.72]) viga(lotes.tablon, [b[0], b[1] + h, b[2]], [a[0], a[1] + h, a[2]], 0.06, 0.13); // baranda baja de tablones claros
          else for (const h of [0.32, 0.62, 0.95]) viga(lotes.metal, [b[0], b[1] + h, b[2]], [a[0], a[1] + h, a[2]], 0.06, 0.06);
        }
      }
      /** Los puntos de una línea, cada 70 cm, apoyados en el suelo ya levantado. */
      const seguir = (l: number[]) => { const s: number[][] = []; for (let i = 0; i + 3 < l.length; i += 2) { const n = Math.max(1, Math.ceil(Math.hypot(l[i + 2] - l[i], l[i + 3] - l[i + 1]) / 0.7)); for (let q = i ? 1 : 0; q <= n; q++) { const x = l[i] + (l[i + 2] - l[i]) * q / n, z = -l[i + 1] - (l[i + 3] - l[i + 1]) * q / n; s.push([x, altura(x, z) + escalon(x, z), z]); } } return s; };
      const con = (a: number[], h: number) => [a[0], a[1] + h, a[2]];
      for (const l of p.estribos ?? []) seguir(l).forEach((b, i, s) => { if (i) cuad(lotes.hormigon, con(s[i - 1], -2.2), con(b, -2.2), con(b, -0.03), con(s[i - 1], -0.03)); });
      for (const l of p.aletas ?? []) seguir(l).forEach((b, i, s) => { if (i) viga(lotes.hormigon, con(s[i - 1], -1.6), con(b, -1.6), 0.22, 1.74); });
      for (const l of p.cordon ?? []) seguir(l).forEach((b, i, s) => { if (i) viga(lotes.hormigon, con(s[i - 1], -0.2), con(b, -0.2), 0.16, 0.34); });
    }
    for (const [ax, ay, bx, by, ancho, ha, hb] of this.d.pasarelas) {
      const L = Math.hypot(bx - ax, by - ay), dx = (bx - ax) / L, dz = -(by - ay) / L, en = (s: number, o: number, h = 0) => { const x = ax + dx * s - dz * o, z = -ay + dz * s + dx * o; return [x, Math.max(ha + (hb - ha) * s / L, altura(ax + dx * s, -ay + dz * s)) + OJOS_PUENTE + h, z]; };
      const w = ancho / 2, n = Math.round(L / 0.2);
      for (let i = 0; i < n; i++) { const s = (i + 0.5) * L / n; viga(lotes.madera, en(s, -w, -0.06), en(s, w, -0.06), L / n - 0.02, 0.06); }
      for (const o of [-w, w]) {
        for (let s = 0; s < L - 0.5; s += 2) viga(lotes.madera, en(s, o * 0.85, -0.36), en(Math.min(L, s + 2), o * 0.85, -0.36), 0.18, 0.3);
        const m = Math.round(L / 1.8); for (let i = 0; i <= m; i++) { const p = en(i * L / m, o, -0.3); poste(lotes.madera, p[0], p[1], p[2], 0.11, 1.4); if (i) for (const h of [0.5, 1]) viga(lotes.madera, en((i - 1) * L / m, o, h), en(i * L / m, o, h), 0.07, 0.11); }
      }
    }
    const r = new T.Group(), colores = { hormigon: 0x9b9890, madera: 0x7d5636, metal: 0x59666a, tablon: 0xc9c5b8, hierro: 0x7a4a3a, viga: 0x3b332c };
    for (const [k, v] of Object.entries(lotes) as [keyof typeof lotes, number[]][]) {
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
      const m = new T.Mesh(g, new T.MeshLambertMaterial({ color: colores[k], side: T.DoubleSide })); m.castShadow = m.receiveShadow = true; m.name = `puentes-${k}`; r.add(m);
    }
    return r;
  }
}

/** Contorno de una pasarela, un poco más largo que ella para pisar bien las puntas. */
function tabla([ax, ay, bx, by, ancho]: number[]) {
  const L = Math.hypot(bx - ax, by - ay), dx = (bx - ax) / L, dy = (by - ay) / L, w = ancho / 2 + 0.05;
  return [ax - dx - dy * w, ay - dy + dx * w, bx + dx - dy * w, by + dy + dx * w, bx + dx + dy * w, by + dy - dx * w, ax - dx + dy * w, ay - dy - dx * w];
}

/** Rojo: espuma alrededor de cada piedra y en su estela. Verde: qué tan cerca hay una piedra, para que el agua sea más baja ahí. */
function pintarEspuma(b: Uint8Array, W: number, fila: number, c: Cauce, i0: number, piedras: Piedra[]) {
  for (const p of piedras) {
    if (p.alto < 0.02 || Math.abs(p.t) > 0.78) continue;
    const ancho = c.punto(p.s / CADA, 0).ancho, R = p.r * 0.9, fuerza = 0.45 + Math.min(1, c.caida(p.s / CADA) * 45) * 0.55, cola = R * 5;
    const porT = ancho / 2, t0 = Math.floor((((p.t * porT - R * 2) / porT + 1) / 2) * (FILAS - 2)), t1 = Math.ceil((((p.t * porT + R * 2) / porT + 1) / 2) * (FILAS - 2));
    for (let y = Math.max(0, t0); y <= Math.min(FILAS - 1, t1); y++) for (let x = Math.floor((p.s - i0 * CADA - R * 2) * PX); x <= (p.s - i0 * CADA + cola) * PX; x++) {
      if (x < 0 || x >= W) continue;
      const ds = x / PX + i0 * CADA - p.s, dt = ((y / (FILAS - 2)) * 2 - 1 - p.t) * porT, d = Math.hypot(ds, dt), aro = Math.exp(-(((d - R) / (0.12 + R * 0.25)) ** 2)) * (ds < 0 ? 1 : 0.7);
      const lado = Math.abs(Math.abs(dt) - R * (0.75 + Math.max(0, ds) * 0.1)), estela = ds > 0 ? Math.exp(-((lado / (0.1 + ds * 0.09)) ** 2)) * (1 - ds / cola) * 0.8 : 0, o = ((fila * FILAS + y) * W + x) * 4;
      b[o] = Math.max(b[o], Math.min(1, Math.max(aro, estela)) * fuerza * 255); b[o + 1] = Math.max(b[o + 1], Math.max(0, 1 - Math.max(0, d - R * 0.7) / (R * 0.7 + 0.1)) * 255);
    }
  }
}

type Texturas = Record<'lecho' | 'roca' | 'agua', T.Texture>;
const VARYING = 'varying vec3 vMundo;';

/** Barranca y lecho: pasto arriba, tierra en el talud y canto rodado abajo, mojado cerca del agua. */
function materialLecho(x: Texturas, ruido: T.Texture) {
  const m = shaderConRelieve(new T.MeshLambertMaterial({ ...ENCIMA, side: T.DoubleSide })); marcar(m, 'DANO_SUELO');
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tLecho: { value: x.lecho }, tLechoN: LECHO_N.textura, cuantoN: LECHO_N.cuanto, tRui: { value: ruido } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float alto; varying float vAlto; ${VARYING}`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvMundo = position; vAlto = alto;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${VARYING} varying float vAlto; uniform sampler2D tLecho, tLechoN, tRui; uniform float cuantoN; float piedra;`)
      .replace('#include <map_fragment>', `
        vec3 g1 = texture2D(tRui, vMundo.xz / 3.1).rgb, g2 = texture2D(tRui, vMundo.zx / 23.).rgb;
        float corte = vAlto + (g1.r - .5) * .55 + (g2.g - .5) * .3;
        piedra = 1. - smoothstep(.3, .55, corte);
        vec3 canto = mix(texture2D(tLecho, vMundo.xz / 2.5).rgb, texture2D(tLecho, vMundo.zx / 6.1 + .37).rgb, .3) * 1.15;
        vec3 tierra = vec3(.15, .115, .075) * (.7 + g1.g * .6), pasto = mix(vec3(.1, .125, .045), vec3(.2, .19, .1), smoothstep(.3, .7, g1.b));
        vec3 suelo = mix(mix(tierra, pasto, smoothstep(.62, .85, corte)), canto, piedra);
        diffuseColor.rgb = suelo * mix(.5, 1., smoothstep(-.02, .16, vAlto + (g1.b - .5) * .12)); // mojado`)
      .replace('#include <normal_fragment_maps>', `
        #ifdef CON_RELIEVE
        vec3 nl = texture2D(tLechoN, vMundo.xz / 2.5).xyz * 2. - 1.;
        normal = normalize(normal + (viewMatrix * vec4(nl.x, 0., -nl.y, 0.)).xyz * piedra * .9 * cuantoN);
        #endif`);
  };
  return m;
}

/** Piedra: textura proyectada desde tres lados, mojada y oscura contra el agua, con musgo arriba en algunas. */
function materialRoca(x: Texturas) {
  const m = shaderConRelieve(new T.MeshLambertMaterial()); marcar(m, 'DANO_SUELO');
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tRoca: { value: x.roca }, tRocaN: ROCA_N.textura, cuantoN: ROCA_N.cuanto });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float agua; varying float vAgua; varying vec3 vNor; ${VARYING}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMundo = (instanceMatrix * vec4(position, 1.)).xyz; vAgua = vMundo.y - agua; vNor = normalize(mat3(instanceMatrix) * objectNormal);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${VARYING} varying float vAgua; varying vec3 vNor; uniform sampler2D tRoca, tRocaN; uniform float cuantoN;`)
      .replace('#include <map_fragment>', `
        vec3 w = pow(abs(normalize(vNor)), vec3(4.)); w /= w.x + w.y + w.z; vec3 q = vMundo / 1.6;
        vec3 roca = texture2D(tRoca, q.zy).rgb * w.x + texture2D(tRoca, q.xz).rgb * w.y + texture2D(tRoca, q.xy).rgb * w.z;
        diffuseColor.rgb *= roca * 1.35;
        float musgo = smoothstep(.35, .85, vNor.y) * smoothstep(.2, .34, texture2D(tRoca, vMundo.xz / 4.3).r) * smoothstep(.12, .4, vAgua);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.075, .1, .035), musgo * .55);
        diffuseColor.rgb *= mix(.38, 1., smoothstep(.02, .13, vAgua));`)
      .replace('#include <normal_fragment_maps>', `
        #ifdef CON_RELIEVE
        vec3 nx = texture2D(tRocaN, q.zy).xyz * 2. - 1., ny = texture2D(tRocaN, q.xz).xyz * 2. - 1., nz = texture2D(tRocaN, q.xy).xyz * 2. - 1.;
        vec3 desvio = vec3(0., nx.y, nx.x) * w.x + vec3(ny.x, 0., ny.y) * w.y + vec3(nz.x, nz.y, 0.) * w.z;
        normal = normalize(normal + (viewMatrix * vec4(desvio, 0.)).xyz * .8 * cuantoN);
        #endif`);
  };
  return m;
}

/**
 * Agua que corre: dos tramas de ondas que se deslizan aguas abajo a distinta velocidad, el lecho visto a través (corrido por las ondas y
 * teñido según la profundidad), cielo reflejado según el ángulo, brillo del sol, y espuma en las piedras y los rápidos.
 */
function materialAgua(x: Texturas, espuma: T.Texture, t: { value: number }, bruma: T.Color, sol: T.Vector3) {
  const m = new T.MeshLambertMaterial({ transparent: true, depthWrite: false }); marcar(m, 'DANO_SUELO');
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tLecho: { value: x.lecho }, tAgua: { value: x.agua }, tEsp: { value: espuma }, t, bruma: { value: bruma }, sol: { value: sol } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 flujo; attribute vec2 uvE, rumbo; varying vec4 vFlujo; varying vec2 vUvE, vRumbo; ${VARYING}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMundo = position; vFlujo = flujo; vUvE = uvE; vRumbo = rumbo;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${VARYING}
        varying vec4 vFlujo; varying vec2 vUvE, vRumbo; uniform sampler2D tLecho, tAgua, tEsp; uniform float t; uniform vec3 bruma, sol;
        vec3 nAgua; float esp, hondo;`)
      .replace('#include <map_fragment>', `
        #ifdef SIMPLE
        diffuseColor = vec4(mix(vec3(.13, .15, .11), vec3(.035, .085, .075), smoothstep(0., .5, vFlujo.w)), .8 * smoothstep(-.01, .1, vFlujo.w));
        #else
        vec2 r = normalize(vRumbo), p = vFlujo.xy; float rapido = vFlujo.z, dist = distance(vMundo, cameraPosition), v = .75 + rapido * .9; // metros por segundo
        vec4 marca = texture2D(tEsp, vUvE);
        vec3 a = texture2D(tAgua, vec2(p.x - t * v, p.y * 1.5) / 2.6).rgb, b = texture2D(tAgua, vec2(p.x - t * v * .62, p.y * 1.25 + 3.) / 1.15).rgb, c = texture2D(tAgua, vec2(p.x * .5 - t * v * .4, p.y) / 7.5).rgb;
        vec2 o = ((a.rg - .5) * 1. + (b.rg - .5) * .6 * (1. - smoothstep(15., 60., dist)) + (c.rg - .5) * .9) * (.55 + rapido * .7 + marca.r * .6);
        vec2 w = vec2(o.x * r.x + o.y * r.y, o.x * r.y - o.y * r.x); // de lo largo del arroyo a este y sur
        nAgua = normalize(vec3(w.x, 2.1, w.y));
        hondo = max(0., vFlujo.w) * (1. - marca.g * .8);
        vec3 mira = normalize(cameraPosition - vMundo);
        vec2 bajo = vMundo.xz - mira.xz / max(mira.y, .35) * hondo * .7 - w * hondo * .45; // refracción
        vec3 piso = mix(texture2D(tLecho, bajo / 2.5).rgb, texture2D(tLecho, bajo.yx / 6.1 + .37).rgb, .3) * .62;
        float luces = pow(clamp(a.b * b.b * 1.9, 0., 1.), 3.) * (1. - smoothstep(8., 40., dist)); // el sol concentrado en el fondo
        piso *= 1. + luces * 1.3;
        diffuseColor.rgb = mix(piso * exp(-hondo * vec3(1.9, .75, 1.)), vec3(.035, .075, .058), 1. - exp(-hondo * 1.1));
        float trama = a.b * .55 + b.b * .45;
        esp = clamp(smoothstep(.62 - marca.r * .5 - rapido * .2, .9 - marca.r * .3, trama) * (marca.r * 1.5 + rapido * .55), 0., 1.);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.78, .83, .84), esp * .9);
        diffuseColor.a = max(smoothstep(-.01, .1, vFlujo.w * (1. - marca.g * .55) + (trama - .5) * .05), esp * smoothstep(-.02, .04, vFlujo.w));
        #endif`)
      .replace('#include <opaque_fragment>', `
        #ifndef SIMPLE
        vec3 e = reflect(-mira, nAgua); float f = .02 + .98 * pow(1. - max(dot(nAgua, mira), 0.), 5.);
        vec3 cielo = mix(mix(vec3(.045, .06, .035), bruma, smoothstep(.02, .32, e.y)), vec3(.10, .27, .56), 1. - exp(-max(e.y - .1, 0.) * 3.)) * horaAmb; // cerca del horizonte refleja la orilla
        float luz = clamp(dot(outgoingLight, vec3(.33)) / max(dot(diffuseColor.rgb, vec3(.33)) * .9, .001), .35, 1.);
        outgoingLight = mix(outgoingLight, cielo * luz, clamp(f, 0., 1.) * .8 * (1. - esp)) + vec3(1., .9, .7) * pow(max(dot(e, sol), 0.), 160.) * 1.6 * (1. - esp) * horaDir * smoothstep(.5, .9, luz);
        #endif
        #include <opaque_fragment>`);
  };
  return m;
}
