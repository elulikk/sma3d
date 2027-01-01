import { esPatio } from './patios';
import { HUELLAS } from './reemplazos';
import * as T from 'three';
import { marcar } from './dios/dano';
import type { Bulto } from './casas';
import { cola, traer } from './cola';
import { lote } from './lote';
import { ENCIMA, Manzanas, MaterialesSuelo, Suelo, type DatosSuelo, type Rampas } from './centro';
import { Edificios, MaterialesEdificios, type DatosEdificios, type Edificio } from './edificios';
import type { Estacion } from './singulares';
import { CERCA, acercar } from './normales';
import type { Rampas as Alzadas } from './rampas';
import { marco } from './mudanza';
import { dentroDe } from './relieve';
import { Muebles, type DatosMuebles, type Pieza } from './muebles';
import { conObra } from './deObra';

/** datos/chunks/indice.json (herramientas/11_chunks.py). `casas` y `suelo`: vértices e índices de cada cuadrado en lejos.bin. */
export interface IndiceChunks {
  lado: number; esquina: [number, number]; fino: number; alto: number;
  /** Metros en que el piso sube donde la manzana da a una calle de tierra, y esas líneas del contorno, por número de manzana. */
  borde: number; tierra: Record<string, number[][]>;
  manzanas: number[][]; asfalto: number[][][]; hormigon: number[][]; rampas: Rampas;
  hitos: { origen: [number, number]; edificios: Pick<Edificio, 'id' | 'piso' | 'anillos'>[] };
  /** Techos de surtidores (singulares.ts). */
  estaciones: Estacion[];
  chunks: Record<string, { huella: string; base: number; casas: [number, number]; suelo: [number, number] }>;
}
/** datos/chunks/<columna>_<fila>.json: todo lo de un cuadrado, relativo a su esquina noroeste. */
export type DatosChunk = DatosSuelo & DatosEdificios & DatosMuebles;

/** Metros: a menos de `pide` el cuadrado se arma completo; a más de `suelta` se libera. La diferencia evita que vaya y venga en el borde. */
export const RADIO = { pide: 360, suelta: 480 };
/** Lo cambia el ajuste "Edificios con detalle", en vivo. */
export const ponerRadio = (metros: number) => { RADIO.pide = metros; RADIO.suelta = metros * 7 / 6 + 60; };
/** Metros de un punto al borde de un contorno. */
const alBorde = (a: number[], x: number, y: number) => { let d = Infinity; for (let i = 0, j = a.length - 2; i < a.length; j = i, i += 2) { const u = a[i] - a[j], v = a[i + 1] - a[j + 1], t = Math.min(1, Math.max(0, ((x - a[j]) * u + (y - a[j + 1]) * v) / (u * u + v * v || 1))); d = Math.min(d, Math.hypot(a[j] + u * t - x, a[j + 1] + v * t - y)); } return d; };
const SUELO_LEJOS = 1400; // más allá el relieve se dibuja con menos triángulos y el piso quedaría flotando: alcanza con lo pintado
const A_LA_VEZ = 3;

/** Volúmenes de un cuadrado: (x, y, z) en metros del mundo y color lineal. */
export interface Volumen { pos: Float32Array; color: Float32Array; indice: Uint16Array }
const LINEAL = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });

/** Parte lejos.bin, ya descomprimido, en los volúmenes de cada cuadrado. */
export function leerLejos(b: Uint8Array, d: IndiceChunks): Map<string, { casas: Volumen; suelo: Volumen }> {
  const todo = new Map<string, { casas: Volumen; suelo: Volumen }>(); let o = 0;
  const parte = ([nv, ni]: [number, number], k: string, base: number): Volumen => {
    const [ex, ey] = esquina(d, k), v = new Int16Array(b.slice(o, o + nv * 6).buffer), indice = new Uint16Array(b.slice(o + nv * 6, o + nv * 6 + ni * 2).buffer), c = o + nv * 6 + ni * 2;
    const pos = new Float32Array(nv * 3), color = new Float32Array(nv * 3); o = c + nv * 3;
    for (let i = 0; i < nv * 3; i += 3) {
      pos[i] = v[i] * d.fino + ex; pos[i + 1] = v[i + 2] * d.fino + base; pos[i + 2] = -v[i + 1] * d.fino - ey;
      for (let q = 0; q < 3; q++) color[i + q] = LINEAL[b[c + i + q]];
    }
    return { pos, color, indice };
  };
  for (const [k, { base, casas, suelo }] of Object.entries(d.chunks)) todo.set(k, { casas: parte(casas, k, base), suelo: parte(suelo, k, base) });
  if (o !== b.length) throw new Error(`lejos.bin: sobran ${b.length - o} bytes`);
  return todo;
}
/** Esquina noroeste (este, norte) de un cuadrado. */
export const esquina = (d: Pick<IndiceChunks, 'lado' | 'esquina'>, k: string): [number, number] => {
  const [i, j] = k.split('_').map(Number); return [d.esquina[0] + i * d.lado, d.esquina[1] - j * d.lado];
};

interface Completo { suelo: Suelo; edificios: Edificios; muebles: Muebles }
interface Cuadrado {
  k: string; x: number; z: number; base: number; n: number; d: number;
  estado: 'lejos' | 'bajando' | 'armando' | 'completo'; armado: boolean; partes: Partial<Completo>; espera: number; datos?: DatosChunk;
}

/** El mundo por cuadrados de 250 m: completos los cercanos, volúmenes los demás. */
export class Chunks {
  readonly grupo = new T.Group();
  private cuadrados: Cuadrado[];
  private manzanas: Manzanas;
  private lejos?: { casas: T.BatchedMesh; suelo: T.BatchedMesh }; // el volumen de cada cuadrado, todos juntos: el número `n` es su lugar
  /** Los volúmenes de los cuadrados que no están completos (ajuste "Edificios lejanos"). Lo que se está armando se ve siempre. */
  verLejanos = true;
  /** Avisa que hay un cuadrado nuevo completo (para sacar al jugador si quedó adentro de una casa). */
  alCompletar: () => void = () => {};
  /** Deja lista en la placa una parte ya armada. Mientras no lo esté, se sigue viendo el volumen (portero.ts). */
  alistar: (g: T.Object3D[]) => boolean = () => true;
  /** Los edificios sin detalle (casas.ts), que llegan después del arranque. */
  lejanas?: { en(x: number, z: number, margen?: number): Bulto | null };

  /** Los puentes de calle, para levantar el piso de lejos (el de cerca ya viene levantado de `pedir`). */
  rampas?: Alzadas;

  /** `lejos` (lejos.bin) puede llegar después, con `ponerLejos`. */
  constructor(private d: IndiceChunks, lejos: Uint8Array | null, private ms: MaterialesSuelo, private me: MaterialesEdificios, private granito: T.Texture,
    private altura: (x: number, z: number) => number, private pedir: (k: string, huella: string) => Promise<DatosChunk> = bajarChunk) {
    this.manzanas = new Manzanas(d.manzanas, d.alto, d.tierra, d.borde, d.rampas); vereda = { lado: d.lado, escalon: (x, z) => this.manzanas.escalon(x, z) };
    this.cuadrados = Object.keys(d.chunks).map((k, n) => {
      const [x, y] = esquina(d, k);
      return { k, n, x, z: -y, base: d.chunks[k].base, d: Infinity, estado: 'lejos', armado: false, partes: {}, espera: 0 };
    });
    if (lejos) this.ponerLejos(lejos);
  }

  ponerLejos(b: Uint8Array) {
    const v = leerLejos(b, this.d);
    const casas = lote(this.cuadrados.map((c) => geometria(v.get(c.k)!.casas)), new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide }));
    for (const { suelo } of v.values()) patiosDeLejos(suelo);
    const suelo = lote(this.cuadrados.map((c) => geometria(this.rampas ? this.rampas.volumen(v.get(c.k)!.suelo) : v.get(c.k)!.suelo)), new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, ...ENCIMA }));
    marcar(suelo.material, 'DANO_SUELO'); suelo.receiveShadow = casas.receiveShadow = casas.castShadow = true; this.lejos = { casas, suelo }; this.grupo.add(suelo, casas); this.vaciar(this.vacios);
  }
  private vacios: number[][] = []; private enteros = new Map<number, Uint32Array>(); // los índices de los cuadrados con algo sacado, como vinieron
  /** Saca de los volúmenes lejanos lo que había sobre estos contornos (metros del mundo): son edificios que el editor movió o borró. */
  vaciar(l: number[][]) {
    this.vacios = l; l = [...l, ...HUELLAS]; const m = this.lejos?.casas; if (!m || (!l.length && !this.enteros.size)) return; const idx = m.geometry.index!, pos = m.geometry.getAttribute('position'), { lado } = this.d;
    for (const [n, a] of this.enteros) idx.array.set(a, m.getGeometryRangeAt(n)!.start); const tocados = new Set(this.enteros.keys()); this.enteros.clear();
    for (const a of l) {
      const marca = marco(a), dentro = (v: number) => { const [s, t] = marca.aca(pos.getX(v), -pos.getZ(v)); return Math.abs(s) < marca.S + 0.7 && Math.abs(t) < marca.T + 0.7 && (dentroDe([a], pos.getX(v), -pos.getZ(v)) || alBorde(a, pos.getX(v), -pos.getZ(v)) < 0.7); };
      for (const c of this.cuadrados) {
        if (marca.centro[0] < c.x - 60 || marca.centro[0] > c.x + lado + 60 || -marca.centro[1] < c.z - 60 || -marca.centro[1] > c.z + lado + 60) continue;
        const { start, count } = m.getGeometryRangeAt(c.n)!; if (!this.enteros.has(c.n)) this.enteros.set(c.n, Uint32Array.from(idx.array.slice(start, start + count))); tocados.add(c.n);
        for (let i = start; i < start + count; i += 3) if (dentro(idx.getX(i)) && dentro(idx.getX(i + 1)) && dentro(idx.getX(i + 2))) { idx.setX(i + 1, idx.getX(i)); idx.setX(i + 2, idx.getX(i)); }
      }
    }
    if (tocados.size) idx.needsUpdate = true;
  }

  /** Metros desde un punto hasta el cuadrado, 0 si está encima. */
  private lejania(c: Cuadrado, p: { x: number; y: number; z: number }) {
    const { lado } = this.d;
    return Math.hypot(Math.max(c.x - p.x, 0, p.x - c.x - lado), Math.max(c.z - p.z, 0, p.z - c.z - lado), Math.max(0, p.y - c.base - 20));
  }

  /**
   * Una vez por cuadro. `centro`: alrededor de qué punto se cargan; `rumbo`: hacia dónde se va, para pedir primero lo de adelante.
   * Las partes se arman en la cola común (cola.ts). Devuelve true si cambió algo que da sombra.
   */
  actualizar(centro: { x: number; y: number; z: number }, camara: T.Vector3, rumbo = { x: 0, z: 0 }, adelante?: { x: number; y: number; z: number }): boolean {
    let cambio = false; const { lado } = this.d, ahora = performance.now();
    for (const c of this.cuadrados) {
      c.d = this.lejania(c, centro); if (adelante) c.d = Math.min(c.d, this.lejania(c, adelante)); // `adelante`: hacia dónde se va, para que llegue armado
      if (c.d > RADIO.suelta && c.estado !== 'lejos' && c.estado !== 'bajando') { cambio ||= c.estado === 'completo'; this.soltar(c); }
      const simple = c.estado !== 'completo' && (this.verLejanos || c.estado !== 'lejos');
      this.lejos?.casas.setVisibleAt(c.n, simple); this.lejos?.suelo.setVisibleAt(c.n, simple && this.lejania(c, camara) < SUELO_LEJOS);
      if (c.estado === 'completo') { const cerca = this.lejania(c, camara) < CERCA; for (const p of Object.values(c.partes)) acercar(p.grupo, cerca); if (c.partes.muebles?.mirar(camara, this.alistar)) cambio = true; }
    }
    let bajando = this.cuadrados.filter((c) => c.estado === 'bajando').length;
    const costo = (c: Cuadrado) => c.d - 0.3 * ((c.x + lado / 2 - centro.x) * rumbo.x + (c.z + lado / 2 - centro.z) * rumbo.z);
    for (const c of this.cuadrados.filter((c) => c.estado === 'lejos' && c.d < RADIO.pide && c.espera < ahora).sort((a, b) => costo(a) - costo(b))) {
      if (bajando >= A_LA_VEZ) break;
      bajando++; void this.bajar(c);
    }
    for (const c of this.cuadrados.filter((c) => c.estado === 'armando' && c.armado).sort((a, b) => a.d - b.d)) if (this.alistar(Object.values(c.partes).map((p) => p.grupo))) {
      this.completar(c); cambio = true; if (!cola.cargando) break; // aparecen de a uno
    }
    return cambio;
  }

  private async bajar(c: Cuadrado) {
    c.estado = 'bajando';
    try {
      const d = await this.pedir(c.k, this.d.chunks[c.k].huella);
      if (c.d > RADIO.suelta) { c.estado = 'lejos'; return; } // se fue mientras bajaba
      c.estado = 'armando'; c.datos = d; c.armado = false;
      const paso = (fn: () => void) => cola.hacer(() => c.d, () => { if (c.datos === d) fn(); }); // si se fue mientras esperaba, nada
      await Promise.all([
        paso(() => { c.partes.suelo = new Suelo(d, this.ms); }),
        paso(() => { c.partes.edificios = new Edificios(d, this.me); }),
        paso(() => { c.partes.muebles = new Muebles(d, (x, z) => this.altura(x, z) + this.escalon(x, z), this.granito); c.armado = true; }),
      ]);
    } catch (e) { console.warn('cuadrado', c.k, e); if (c.estado === 'armando') this.soltar(c); c.estado = 'lejos'; c.espera = performance.now() + 15000; }
  }
  /** Cambia los datos de un cuadrado completo y rearma lo que haga falta (editor). `apoyar`: se movió el suelo, y los muebles se vuelven a apoyar. Uno a medio armar vuelve a empezar. */
  /** Otras manzanas: el cordón quedó en otro lado (editor). */
  ponerManzanas(d: IndiceChunks) { this.manzanas = new Manzanas(d.manzanas, d.alto, d.tierra, d.borde, d.rampas); }
  renovar(k: string, d: DatosChunk, apoyar = false) {
    const c = this.cuadrados.find((q) => q.k === k); if (c?.estado === 'armando') this.soltar(c); if (c?.estado !== 'completo') return;
    const antes = c.datos!, cambiar = (parte: keyof Completo, nueva: Completo[keyof Completo]) => {
      const vieja = c.partes[parte]!; this.grupo.remove(vieja.grupo); vieja.soltar(); Object.assign(c.partes, { [parte]: nueva }); this.grupo.add(nueva.grupo);
    };
    c.datos = d;
    if (antes.veredas !== d.veredas || antes.pasto !== d.pasto || antes.umbria !== d.umbria || antes.cordon !== d.cordon || antes.lote !== d.lote || antes.cebra !== d.cebra) cambiar('suelo', new Suelo(d, this.ms));
    if (antes.edificios !== d.edificios) cambiar('edificios', new Edificios(d, this.me));
    if (apoyar || antes.puestos !== d.puestos || antes.calle !== d.calle || antes.arbolado !== d.arbolado) cambiar('muebles', new Muebles(d, (x, z) => this.altura(x, z) + this.escalon(x, z), this.granito));
  }
  /** Los cuadrados completos, con sus datos. */
  get armados(): [string, DatosChunk][] { return this.cuadrados.filter((c) => c.estado === 'completo').map((c) => [c.k, c.datos!]); }
  private completar(c: Cuadrado) {
    c.estado = 'completo'; this.lejos?.casas.setVisibleAt(c.n, false); this.lejos?.suelo.setVisibleAt(c.n, false);
    for (const p of Object.values(c.partes)) this.grupo.add(p.grupo);
    this.alCompletar();
  }
  private soltar(c: Cuadrado) {
    for (const p of Object.values(c.partes)) { this.grupo.remove(p.grupo); p.soltar(); }
    c.partes = {}; c.armado = false; c.datos = undefined; c.estado = 'lejos'; this.lejos?.casas.setVisibleAt(c.n, true);
  }

  private *completos() { for (const c of this.cuadrados) if (c.estado === 'completo') yield c.partes as Completo; }
  /** Cuántos cuadrados hay en cada estado. */
  cuenta() { const n = { lejos: 0, bajando: 0, armando: 0, completo: 0 }; for (const c of this.cuadrados) n[c.estado]++; return n; }
  /** Si ya está completo todo lo que tiene que estarlo. */
  get listo() { return this.cuadrados.every((c) => c.estado === 'completo' || (c.estado === 'lejos' && c.d >= RADIO.pide)); }

  /** Cuántos faltan para estarlo. */
  get faltan() { return this.faltanEn(RADIO.pide); }
  faltanEn(m: number) { return this.cuadrados.filter((c) => c.d < m && c.estado !== 'completo' && c.espera < performance.now()).length; }

  /** Datos de los cuadrados que tocan un rectángulo, o null si alguno todavía no está completo. */
  datosEn(x0: number, z0: number, x1: number, z1: number): DatosChunk[] | null {
    const { lado } = this.d, l = this.cuadrados.filter((c) => c.x < x1 && c.x + lado > x0 && c.z < z1 && c.z + lado > z0);
    return l.every((c) => c.estado === 'completo') ? l.map((c) => c.datos!) : null;
  }
  escalon(x: number, z: number) { return this.manzanas.escalon(x, z); }
  veredaEn(x: number, z: number): string | null {
    if (this.escalon(x, z)) for (const c of this.completos()) { const v = c.suelo.veredaEn(x, z); if (v) return v; }
    return null;
  }
  /** Edificio que ocupa un punto, con `margen` metros de aire alrededor. */
  edificioEn(x: number, z: number, margen = 0): Bulto | null {
    for (const c of this.completos()) { const e = c.edificios.en(x, z, margen); if (e) return e; }
    return this.lejanas?.en(x, z, margen) ?? null;
  }
  /** Primer edificio en la dirección de la mirada, hasta `alcance` metros. */
  mirado(o: T.Vector3, dir: T.Vector3, alcance = 90, paso = 0.5): Bulto | null {
    for (let s = paso; s < alcance; s += paso) {
      const e = this.edificioEn(o.x + dir.x * s, o.z + dir.z * s), y = o.y + dir.y * s;
      if (e && y > e.fondo && y < e.piso + e.pisos * e.alto + 3) return e;
    }
    return null;
  }
  /** Muebles en pie cerca de un punto, y cómo sacar uno de su lugar cuando lo llevan por delante. */
  mueblesCerca(x: number, z: number, d: number): Pieza[] { const l: Pieza[] = [], { lado } = this.d; for (const c of this.cuadrados) if (c.estado === 'completo' && x > c.x - 12 && x < c.x + lado + 12 && z > c.z - 12 && z < c.z + lado + 12) l.push(...c.partes.muebles!.cerca(x, z, d)); return l; }
  romperMueble(p: Pieza) { p.rota = true; for (const f of p.sacar) f(); }
  /** Corta los cables que llegan a un poste, también los del cuadrado de al lado. */
  cortarCables(x: number, z: number) { let algo = false; for (const c of this.completos()) if (c.muebles.cortar(x, z)) algo = true; return algo; }
  /** Si un punto choca contra una pared o un mueble. */
  choca(x: number, z: number) {
    if (this.edificioEn(x, z, 0.35)) return true;
    for (const c of this.completos()) if (c.muebles.choca(x, z)) return true;
    return false;
  }
}

/** De lejos, los lotes del casco también son patio: se cambia el verde de `lote` (SUELOS en 11_chunks.py) por un gris parecido al de cerca. */
function patiosDeLejos({ pos, color }: Volumen) {
  for (let i = 0; i < pos.length; i += 3) {
    const [r, g, b] = [color[i], color[i + 1], color[i + 2]];
    if (r > g * 0.9 && r < g && b < g * 0.6 && esPatio(pos[i], -pos[i + 2])) { color[i] = 0.205; color[i + 1] = 0.195; color[i + 2] = 0.178; }
  }
}

function geometria(v: Volumen) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(v.pos, 3)); g.setAttribute('color', new T.BufferAttribute(v.color, 3)); g.setIndex(new T.BufferAttribute(v.indice, 1));
  return g;
}

/** La huella cambia solo si cambió el contenido: lo que sigue igual sale de la memoria del navegador, aun con versión nueva. */
/** El lado de un cuadrado y la vereda del mapa, para lo que suma deObra.ts. Los pone Chunks al armarse. */
let vereda = { lado: 250, escalon: (_x: number, _z: number): number => 0 };
export async function bajarChunk(k: string, huella: string): Promise<DatosChunk> {
  return conObra(JSON.parse(await (await traer(`./datos/chunks/${k}.json?h=${huella}`, { veces: 2 })).text()), vereda.lado, vereda.escalon);
}

export async function cargarLejos(version: string): Promise<Uint8Array> {
  const b = await traer(`./datos/chunks/lejos.bin?v=${version}`);
  return new Uint8Array(await new Response(b.stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
}
