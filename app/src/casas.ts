import * as T from 'three';
import type { Edificio } from './edificios';
import { dentroDe } from './relieve';

/** Lo que hace falta saber de un edificio para chocar contra él y nombrarlo. */
export type Bulto = Pick<Edificio, 'id' | 'nombre' | 'piso' | 'fondo' | 'pisos' | 'alto'>;
/** Una casa de casas.bin (herramientas/13_edificios_lejos.py). `anillo`: contorno en metros, (este, norte). */
export interface Casa extends Bulto { anillo: number[]; dosAguas: boolean; pendiente: number; muro: number; techo: number }
interface Cuadrado { casas: Casa[]; x: number; z: number }

const CELDA = 16; // metros de la grilla para chocar: así se miran unas pocas casas y no diez mil
const PENDIENTES = [33, 38, 42, 48].map((g) => Math.tan((g * Math.PI) / 180));
const VUELO = 0.3;

/** Parte casas.bin, ya descomprimido. El formato está contado en 13_edificios_lejos.py. */
export function leerCasas(b: Uint8Array) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), largo = v.getUint32(0, true);
  const h: { lado: number; esquina: [number, number]; paleta: string[]; cuadrados: [number, number, number, number][] } = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + largo)));
  let o = 4 + largo;
  const bytes = (n: number) => b.subarray(o, (o += n)), i16 = () => { const q = v.getInt16(o, true); o += 2; return q; };
  const cuadrados: Cuadrado[] = h.cuadrados.map(([i, j, n]) => {
    const x = h.esquina[0] + i * h.lado, y = h.esquina[1] + j * h.lado;
    const ids = Array.from({ length: n }, () => { const q = v.getUint32(o, true); o += 4; return q; });
    const [parte, lados, forma, muro, techo, alto, hondo] = Array.from({ length: 7 }, () => bytes(n));
    const pisos = Array.from({ length: n }, () => i16() / 10);
    let e = 0, s = 0; // los vértices vienen como diferencia con el anterior
    const casas = ids.map((id, k): Casa => {
      const anillo: number[] = [];
      for (let q = 0; q < lados[k]; q++) { e += i16(); s += i16(); anillo.push(x + e / 10, y + s / 10); }
      return { id: parte[k] ? `${id}-${parte[k]}` : `${id}`, nombre: '', piso: pisos[k], fondo: pisos[k] - hondo[k] / 10, pisos: 1, alto: alto[k] / 10, anillo,
        dosAguas: !!(forma[k] & 1), pendiente: PENDIENTES[forma[k] >> 1], muro: muro[k], techo: techo[k] };
    });
    return { casas, x: x + h.lado / 2, z: -y - h.lado / 2 };
  });
  if (o !== b.length) throw new Error(`casas.bin: sobran ${b.length - o} bytes`);
  return { paleta: h.paleta, cuadrados };
}

/** El rectángulo más chico que encierra el contorno: eje largo (e, n) y hasta dónde llega a lo largo y a lo ancho. */
function rectangulo(a: number[]) {
  let mejor = { area: Infinity, e: 1, n: 0, s0: 0, s1: 0, t0: 0, t1: 0 };
  for (let i = 0, j = a.length - 2; i < a.length; j = i, i += 2) {
    const l = Math.hypot(a[i] - a[j], a[i + 1] - a[j + 1]); if (!l) continue;
    const e = (a[i] - a[j]) / l, n = (a[i + 1] - a[j + 1]) / l;
    let s0 = Infinity, s1 = -Infinity, t0 = Infinity, t1 = -Infinity;
    for (let k = 0; k < a.length; k += 2) {
      const s = (a[k] - a[0]) * e + (a[k + 1] - a[1]) * n, t = (a[k + 1] - a[1]) * e - (a[k] - a[0]) * n;
      s0 = Math.min(s0, s); s1 = Math.max(s1, s); t0 = Math.min(t0, t); t1 = Math.max(t1, t);
    }
    const area = (s1 - s0) * (t1 - t0);
    if (area < mejor.area) mejor = { area, e, n, s0, s1, t0, t1 };
  }
  const { e, n, s0, s1, t0, t1 } = mejor;
  return s1 - s0 >= t1 - t0 ? mejor : { ...mejor, e: -n, n: e, s0: t0, s1: t1, t0: -s1, t1: -s0 };
}

/** Muros y techo de todas las casas de un cuadrado, en una sola malla. */
function geometria(casas: Casa[], colores: T.Color[]): T.BufferGeometry {
  const pos: number[] = [], color: number[] = [], idx: number[] = [];
  /** Suma un vértice (este, norte, altura) y devuelve su número. */
  const v = (e: number, n: number, y: number, c: T.Color) => { pos.push(e, y, -n); color.push(c.r, c.g, c.b); return pos.length / 3 - 1; };
  for (const c of casas) {
    const a = c.anillo, alero = c.piso + c.alto, muro = colores[c.muro], techo = colores[c.techo], lados = a.length / 2, base = pos.length / 3;
    for (let i = 0; i < a.length; i += 2) { v(a[i], a[i + 1], c.fondo, muro); v(a[i], a[i + 1], alero, muro); }
    for (let i = 0; i < lados; i++) { const p = base + i * 2, q = base + ((i + 1) % lados) * 2; idx.push(p, q, q + 1, p, q + 1, p + 1); }
    if (c.dosAguas) {
      const r = rectangulo(a), medio = (r.t0 + r.t1) / 2, ancho = r.t1 - r.t0, sube = Math.min(c.pendiente, 5.5 / (ancho / 2));
      const punto = (s: number, t: number, y: number, col = techo) => v(a[0] + r.e * s - r.n * t, a[1] + r.n * s + r.e * t, y, col);
      const cumbre = alero + (ancho / 2) * sube, filo = alero - VUELO * sube + 0.06;
      for (const t of [r.t0 - VUELO, r.t1 + VUELO]) {
        const A = punto(r.s0 - VUELO, t, filo), B = punto(r.s1 + VUELO, t, filo), C = punto(r.s1 + VUELO, medio, cumbre + 0.06), D = punto(r.s0 - VUELO, medio, cumbre + 0.06);
        idx.push(A, B, C, A, C, D);
      }
      for (const s of [r.s0, r.s1]) idx.push(punto(s, r.t0, alero, muro), punto(s, r.t1, alero, muro), punto(s, medio, cumbre, muro)); // hastiales
    } else {
      const planta = Array.from({ length: lados }, (_, i) => new T.Vector2(a[i * 2], a[i * 2 + 1])), t = pos.length / 3;
      for (const p of planta) v(p.x, p.y, alero + 0.02, techo);
      for (const q of T.ShapeUtils.triangulateShape(planta, [])) idx.push(t + q[0], t + q[1], t + q[2]);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(color, 3)); g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

/** Los edificios de todo el mapa que no tienen detalle: un volumen con su techo, una malla por cuadrado de 1 km (se descarta sola si no se mira). */
export class Casas {
  readonly grupo = new T.Group();
  readonly todas: Casa[];
  private cuadrados: Cuadrado[];
  private colores: T.Color[];
  private grilla = new Map<number, Casa[]>();

  constructor(datos: Uint8Array) {
    const d = leerCasas(datos);
    this.cuadrados = d.cuadrados; this.colores = d.paleta.map((c) => new T.Color(c));
    this.todas = d.cuadrados.flatMap((c) => c.casas);
    for (const c of this.todas) {
      const e = c.anillo.filter((_, i) => !(i % 2)), n = c.anillo.filter((_, i) => i % 2);
      for (let i = Math.floor((Math.min(...e) - 1) / CELDA); i <= (Math.max(...e) + 1) / CELDA; i++)
        for (let j = Math.floor((Math.min(...n) - 1) / CELDA); j <= (Math.max(...n) + 1) / CELDA; j++) {
          const k = i * 1e5 + j, l = this.grilla.get(k); l ? l.push(c) : this.grilla.set(k, [c]);
        }
    }
  }

  /** Arma las mallas de a un cuadrado, con pausas para no trabar la imagen. */
  async armar(pausa: () => Promise<unknown> = () => new Promise((r) => setTimeout(r))) {
    const m = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide });
    let desde = performance.now();
    for (const c of this.cuadrados) {
      const o = new T.Mesh(geometria(c.casas, this.colores), m); o.matrixAutoUpdate = false; o.castShadow = o.receiveShadow = true; this.grupo.add(o);
      if (performance.now() - desde > 6) { await pausa(); desde = performance.now(); }
    }
    return this;
  }

  /** Casa que ocupa un punto (x, z del mundo), con `margen` metros de aire alrededor. `margen` hasta 1 m. */
  en(x: number, z: number, margen = 0): Casa | null {
    const l = this.grilla.get(Math.floor(x / CELDA) * 1e5 + Math.floor(-z / CELDA)); if (!l) return null;
    const puntos = margen ? [[margen, 0], [-margen, 0], [0, margen], [0, -margen]] : [[0, 0]];
    for (const c of l) if (puntos.some(([a, b]) => dentroDe([c.anillo], x + a, -z + b))) return c;
    return null;
  }

  static async cargar(url: string): Promise<Casas> {
    const r = await fetch(url); if (!r.ok || !r.body) throw new Error(`casas.bin: ${r.status}`);
    return new Casas(new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer())).armar();
  }
}
