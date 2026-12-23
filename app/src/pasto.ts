import * as T from 'three';
import { LOTE, PASTO, cajaDe, type Terna } from './centro';
import type { DatosChunk, IndiceChunks } from './chunks';
import type { Mundo, Relieve } from './relieve';

/**
 * Pasto en 3D alrededor del que mira. Se siembra por baldosas que se reciclan: cada una es un solo dibujo instanciado de matas de pocas hojas.
 * Dónde nace cada mata se decide acá, con los mismos datos que dibujan el piso; el color sale en el sombreador, con la misma cuenta que el piso de abajo.
 */
const tactil = typeof matchMedia !== 'undefined' && matchMedia('(pointer:coarse)').matches;
export const BALDOSA = 10; // metros de lado
/** Matas por baldosa, hasta dónde se ve y hasta dónde está tupido (m), y altura sobre el piso desde la que ya no se dibuja. */
const NIVEL = tactil ? { matas: 1800, alcance: 30, lleno: 5, techo: 20 } : { matas: 4200, alcance: 56, lleno: 8, techo: 35 };
const DETALLE = tactil ? 6 : 13; // más cerca que esto las hojas se curvan; más lejos son un triángulo
const SOBRA = 0.87; // la última mata termina de achicarse antes de salir de la cuenta

/** Qué pisa una mata: de eso dependen el alto y el color. */
export const CLASE = { pasto: 0, lote: 1, borde: 2, terreno: 3 } as const;
/** Matas de una baldosa: `pos` = (x, y, z, alto); `dat` = (azar, clase, orden, tono) y `nor` = (x, z) de la normal del piso, en un byte. */
export interface Siembra { pos: Float32Array; dat: Uint8Array; nor: Int8Array }
export const nuevaSiembra = (n = NIVEL.matas): Siembra => ({ pos: new Float32Array(n * 4), dat: new Uint8Array(n * 4), nor: new Int8Array(n * 4) });

interface Caja { x0: number; y0: number; x1: number; y1: number }
const toca = (a: Caja, b: Caja, m = 0) => a.x0 < b.x1 + m && a.x1 > b.x0 - m && a.y0 < b.y1 + m && a.y1 > b.y0 - m;
const suave = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const resto = (v: number) => v - Math.floor(v);
const azarDe = (a: number, b: number) => resto(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);
/** Manchones de varios metros, de 0 a 1: dónde el pasto crece más y dónde menos. */
const manchon = (x: number, z: number) => 0.5 + 0.25 * (Math.sin(x * 0.31 + 2.1 * Math.sin(z * 0.17)) + Math.sin(z * 0.43 - 1.7 * Math.sin(x * 0.23)));

/** Lados de un polígono que importan para saber si un punto de la caja está adentro (se mira hacia el este): en una baldosa quedan muy pocos. */
function lados(anillos: number[][], c: Caja, ox = 0, oy = 0): number[] {
  const l: number[] = [];
  for (const a of anillos) for (let i = 0, j = a.length - 2; i < a.length; j = i, i += 2) {
    const ax = a[i] + ox, ay = a[i + 1] + oy, bx = a[j] + ox, by = a[j + 1] + oy;
    if (Math.max(ay, by) >= c.y0 && Math.min(ay, by) <= c.y1 && Math.max(ax, bx) >= c.x0) l.push(ax, ay, bx, by);
  }
  return l;
}
function dentro(l: number[], x: number, y: number) {
  let s = false;
  for (let i = 0; i < l.length; i += 4) if (l[i + 1] > y !== l[i + 3] > y && x < ((l[i + 2] - l[i]) * (y - l[i + 1])) / (l[i + 3] - l[i + 1]) + l[i]) s = !s;
  return s;
}

/** Sabe qué hay en cada punto y siembra baldosas. No usa la placa de video: se prueba solo. */
export class Sembrador {
  private vias: (Caja & { tipo: number; medio: number; p: number[] })[];
  private agua: (Caja & { a: number[][]; cota: number })[];
  private asfalto: (Caja & { a: number[][] })[];
  private manzanas: (Caja & { a: number[][] })[];
  /** `escalon`: cuánto se levanta el piso sobre el relieve. `libre`: filtro opcional, false donde no tiene que salir pasto (un cauce, por ejemplo). */
  constructor(private r: Relieve, m: Mundo, d: Pick<IndiceChunks, 'manzanas' | 'asfalto'>, private escalon: (x: number, z: number) => number, private libre?: (x: number, z: number) => boolean) {
    this.vias = m.vias.map(([tipo, ancho, , p]) => ({ tipo, medio: ancho / 2, p, ...cajaDe(p) }));
    this.agua = [...m.rios.map((a) => ({ a, cota: Infinity, ...cajaDe(a[0]) })), ...m.lagos.flatMap((l) => l.area.map((a) => ({ a, cota: l.cota, ...cajaDe(a[0]) })))];
    this.asfalto = d.asfalto.map((a) => ({ a, ...cajaDe(a[0]) }));
    this.manzanas = d.manzanas.map((a) => ({ a: [a], ...cajaDe(a) }));
  }

  /** Siembra una baldosa en `s` y devuelve cuántas matas entraron. Se corta cada tanto para repartir el trabajo entre cuadros. */
  *sembrar(i: number, j: number, datos: DatosChunk[], s: Siembra): Generator<void, number> {
    const { r } = this, L = BALDOSA, x0 = i * L, z0 = j * L, c: Caja = { x0, y0: -z0 - L, x1: x0 + L, y1: -z0 }, total = s.pos.length / 4;
    if (!r.adentro(x0, z0, L) || !r.adentro(x0 + L, z0 + L, L)) return 0;
    const cerca = <E extends Caja>(l: E[], m = 0) => l.filter((q) => toca(q, c, m));
    const manzanas = cerca(this.manzanas).map((q) => lados(q.a, c)), asfalto = cerca(this.asfalto).map((q) => lados(q.a, c));
    const agua = cerca(this.agua).map((q) => ({ l: lados(q.a, c), cota: q.cota }));
    // Tramos de calle y arroyo que pasan cerca: extremos, medio ancho y tipo
    const tramos: number[] = [];
    for (const v of cerca(this.vias, 10)) for (let k = 0; k + 3 < v.p.length; k += 2) {
      const [ax, ay, bx, by] = [v.p[k], v.p[k + 1], v.p[k + 2], v.p[k + 3]];
      if (toca({ x0: Math.min(ax, bx), y0: Math.min(ay, by), x1: Math.max(ax, bx), y1: Math.max(ay, by) }, c, v.medio + 2)) tramos.push(ax, ay, bx - ax, by - ay, v.medio, v.tipo);
    }
    yield;
    // Triángulos del piso: clase (-1 si no lleva pasto), tres vértices, 1/área y la parte de la subida en cada vértice
    const tris: number[][] = [], casas: (Caja & { l: number[] })[] = [];
    for (const d of datos) {
      const [ox, oy] = d.origen;
      const juntar = (v: number[], n: number, clase: number) => {
        for (let k = 0; k < v.length; k += n * 3) {
          const ax = v[k] + ox, ay = v[k + 1] + oy, bx = v[k + n] + ox, by = v[k + n + 1] + oy, ex = v[k + 2 * n] + ox, ey = v[k + 2 * n + 1] + oy;
          if (Math.max(ax, bx, ex) < c.x0 || Math.min(ax, bx, ex) > c.x1 || Math.max(ay, by, ey) < c.y0 || Math.min(ay, by, ey) > c.y1) continue;
          const area = (bx - ax) * (ey - ay) - (ex - ax) * (by - ay); if (Math.abs(area) < 1e-6) continue;
          tris.push([clase, ax, ay, bx, by, ex, ey, 1 / area, ...(n === 4 ? [v[k + 3], v[k + 7], v[k + 11]] : [1, 1, 1])]);
        }
      };
      for (const v of d.veredas) juntar(v.v, 3, -1); // primero: donde se tocan, manda la baldosa
      juntar(d.pasto, 3, CLASE.pasto); juntar(d.lote, 3, CLASE.lote);
      for (const v of d.veredas) if (v.borde) juntar(v.borde, 4, CLASE.borde);
      yield;
      for (const e of d.edificios) {
        const b = cajaDe(e.anillos[0]), q = { x0: b.x0 + ox, x1: b.x1 + ox, y0: b.y0 + oy, y1: b.y1 + oy };
        if (toca(q, c, 16)) casas.push({ ...q, l: toca(q, c, 1) ? lados(e.anillos, { x0: c.x0 - 1, y0: c.y0 - 1, x1: c.x1 + 1, y1: c.y1 + 1 }, ox, oy) : [] });
      }
      yield;
    }

    let n = 0; const h1 = azarDe(i, j), h2 = azarDe(j + 57, i);
    for (let k = 0; k < total; k++) {
      if (k % 128 === 127) yield;
      // Sucesión que cubre parejo desde el principio: dibujar las primeras matas es ralear sin dejar claros
      const a1 = azarDe(k, h1 * 91), a2 = azarDe(k + 0.5, h2 * 57), a3 = resto(a1 * 77.7 + a2 * 13.3);
      const x = x0 + resto(h1 + k * 0.7548776662466927 + a1 * 0.012) * L, z = z0 + resto(h2 + k * 0.5698402909980532 + a2 * 0.012) * L, y = -z, piso = r.altura(x, z);
      let clase: number = CLASE.terreno, parte = 1;
      if (manzanas.some((l) => dentro(l, x, y))) {
        clase = -1;
        for (const t of tris) {
          const u = ((t[3] - t[1]) * (y - t[2]) - (x - t[1]) * (t[4] - t[2])) * t[7], v = ((x - t[1]) * (t[6] - t[2]) - (t[5] - t[1]) * (y - t[2])) * t[7]; // pesos del tercer vértice y del segundo
          if (u >= 0 && v >= 0 && u + v <= 1) { clase = t[0]; parte = t[8] * (1 - u - v) + t[9] * v + t[10] * u; break; }
        }
        if (clase < 0) continue; // vereda, sendero o cordón
      }
      // Ralo y bajo contra lo que lo corta, hasta desaparecer
      let vigor = clase === CLASE.borde ? suave(0.22, 0.8, parte) : 1;
      if (clase === CLASE.terreno) {
        if (asfalto.some((l) => dentro(l, x, y))) continue;
        for (let q = 0; q < tramos.length && vigor > 0; q += 6) {
          const dx = tramos[q + 2], dy = tramos[q + 3], px = x - tramos[q], py = y - tramos[q + 1], f = Math.min(1, Math.max(0, (px * dx + py * dy) / (dx * dx + dy * dy || 1)));
          const d = Math.hypot(px - dx * f, py - dy * f) - tramos[q + 4], orilla = Math.min(1, tramos[q + 4] / 2); // el borde de la tierra se pinta en degradé (ver vias.ts)
          vigor = Math.min(vigor, tramos[q + 5] === 1 ? suave(0.45 * orilla, 1.6 * orilla, d) : suave(0.3, 1, d));
        }
        vigor *= 1 - suave(1500, 1750, piso); // arriba de los últimos árboles es piedra y nieve
      }
      if (vigor < 0.02 + a3 * 0.6 || agua.some((w) => piso < w.cota + 0.15 && dentro(w.l, x, y))) continue;
      let casa = 16; // metros a la casa más cercana: lejos de todas es baldío
      for (const q of casas) casa = Math.min(casa, Math.hypot(Math.max(q.x0 - x, 0, x - q.x1), Math.max(q.y0 - y, 0, y - q.y1)));
      if (casa < 0.3 && casas.some((q) => q.l.length && (dentro(q.l, x, y) || dentro(q.l, x + 0.25, y) || dentro(q.l, x - 0.25, y) || dentro(q.l, x, y + 0.25) || dentro(q.l, x, y - 0.25)))) continue;
      if (this.libre && !this.libre(x, z)) continue;
      const [px, pz] = r.pendiente(x, z, 0.5), cuesta = Math.hypot(px, pz);
      if (cuesta > 0.55 + a2 * 0.25) continue; // de ahí para arriba asoma la roca

      const m = manchon(x, z), lejos = suave(3, 14, casa);
      const alto = clase === CLASE.pasto ? 0.075 + 0.035 * a1
        : clase === CLASE.terreno ? (0.1 + 0.3 * m * m) * (0.6 + 0.8 * a1)
        : (0.08 + 0.06 * m + 0.22 * m * lejos) * (0.65 + 0.7 * a1);
      const o = n * 4, norma = 127 / Math.hypot(px, 1, pz);
      s.pos[o] = x; s.pos[o + 1] = piso + this.escalon(x, z); s.pos[o + 2] = z; s.pos[o + 3] = alto * (0.45 + 0.55 * vigor);
      s.dat[o] = a2 * 255; s.dat[o + 1] = clase; s.dat[o + 3] = resto(a3 * 5.3 + 0.35 * m) * 255;
      s.nor[o] = -px * norma; s.nor[o + 1] = -pz * norma;
      n++;
    }
    for (let k = 0; k < n; k++) s.dat[k * 4 + 2] = (k / n) * 255;
    return n;
  }
}

/** Parte de las matas que se dibuja a `d` metros. Igual que en el sombreador. */
export const cuantas = (d: number) => (d < NIVEL.lleno ? 1 : (NIVEL.lleno / d) ** 1.25) * (d < NIVEL.alcance ? 1 : 0);

interface Baldosa { i: number; j: number; n: number; nace: number; caja: T.Box3; s: Siembra; malla: T.Mesh<T.InstancedBufferGeometry> }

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
  private uniformes = { tiempo: { value: 0 }, densidad: { value: 1 } };
  private material: T.Material;

  /** `datos`: lo que hay en un rectángulo (x0, z0, x1, z1), o null si todavía se está cargando. */
  constructor(private sembrador: Sembrador, private datos: (x0: number, z0: number, x1: number, z1: number) => DatosChunk[] | null, r: Relieve, satelite: T.Texture, ruido: T.Texture) {
    this.material = crearMaterial(this.uniformes, r, satelite, ruido);
  }

  /** De 0 (apagado, no gasta nada) a 1. Se puede cambiar en cualquier momento. */
  get densidad() { return this.uniformes.densidad.value; }
  set densidad(v: number) { this.uniformes.densidad.value = Math.min(1, Math.max(0, v || 0)); }

  /** Una vez por cuadro, con la cámara ya ubicada. `alto`: metros sobre el piso; `t`: segundos, para el viento. */
  actualizar(camara: T.PerspectiveCamera, alto: number, t: number) {
    const { x, y, z } = camara.position, dens = this.densidad, R = NIVEL.alcance, L = BALDOSA; this.armado = 0;
    this.grupo.visible = dens > 0 && alto < NIVEL.techo;
    if (!this.grupo.visible) return;
    const dt = Math.min(0.1, Math.max(0, t - this.antes)); this.antes = t; this.uniformes.tiempo.value = t % 3600;

    const ci = Math.floor(x / L), cj = Math.floor(z / L), lejania = (i: number, j: number) => Math.hypot(Math.max(i * L - x, 0, x - i * L - L), Math.max(j * L - z, 0, z - j * L - L));
    if (ci !== this.ci || cj !== this.cj || t - this.mirado > 0.5) { // cada medio segundo se insiste con lo que todavía no estaba cargado
      this.ci = ci; this.cj = cj; this.mirado = t;
      for (const [k, b] of this.hechas) if (lejania(b.i, b.j) > R + L * 0.5) { b.malla.visible = false; this.libres.push(b); this.hechas.delete(k); }
      if (this.obra && lejania(this.obra.b.i, this.obra.b.j) > R + L) { this.libres.push(this.obra.b); this.obra = null; }
      this.faltan = []; const q = Math.ceil(R / L), o = this.obra?.b;
      for (let j = cj - q; j <= cj + q; j++) for (let i = ci - q; i <= ci + q; i++)
        if (lejania(i, j) < R && !this.hechas.has(`${i}_${j}`) && !(o && o.i === i && o.j === j)) this.faltan.push({ i, j });
      this.faltan.sort((a, b) => lejania(b.i, b.j) - lejania(a.i, a.j)); // la más cercana, al final
    }
    this.armar();

    this.cono.setFromProjectionMatrix(this.m4.multiplyMatrices(camara.projectionMatrix, camara.matrixWorldInverse), camara.coordinateSystem);
    for (const b of this.hechas.values()) {
      b.nace = Math.min(1, b.nace + dt * 2.5);
      const d = Math.hypot(lejania(b.i, b.j), Math.max(b.caja.min.y - y, 0, y - b.caja.max.y)), g = b.malla.geometry;
      const n = Math.min(b.n, Math.ceil((b.n * cuantas(d) * dens) / SOBRA));
      if (!(b.malla.visible = n > 0 && this.cono.intersectsBox(b.caja))) continue;
      g.instanceCount = n; g.setDrawRange(...(d < DETALLE ? this.mata.curva : this.mata.simple));
      b.malla.matrixWorld.elements[13] = b.nace; // el sombreador lo lee de ahí: es lo único propio de cada baldosa
    }
  }

  /** Siembra de a pedacitos, sin pasarse del tiempo que le toca en este cuadro. */
  private armar() {
    const t0 = performance.now(), tope = this.faltan.length > 25 ? 1.5 : 0.6; // recién llegado a un lugar, un poco más rápido
    do {
      if (!this.obra) {
        const f = this.faltan.pop(); if (!f) break;
        // Las casas van en el cuadrado de su centro: se mira también alrededor
        const L = BALDOSA, M = 50, d = this.datos(f.i * L - M, f.j * L - M, f.i * L + L + M, f.j * L + L + M); if (!d) continue;
        const b = this.libres.pop() ?? this.nueva(); b.i = f.i; b.j = f.j;
        this.obra = { b, pasos: this.sembrador.sembrar(f.i, f.j, d, b.s) };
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
    p.push(-1, 0, 0, 1, 0, 0, -0.75, 0.5, 0, 0.75, 0.5, 0, 0, 1, 0); for (let q = 0; q < 5; q++) h.push(...hoja);
    curva.push(b, b + 1, b + 3, b, b + 3, b + 2, b + 2, b + 3, b + 4); simple.push(b, b + 1, b + 4);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('hoja', new T.Float32BufferAttribute(h, 4)); g.setIndex([...curva, ...simple]);
  g.setAttribute('normal', new T.BufferAttribute(new Int8Array(p.length).fill(127), 3, true)); // no se usa (vale la del piso), pero sin ella three la inventa en cada píxel
  return { g, curva: [0, curva.length] as const, simple: [curva.length, simple.length] as const };
}

const num = (v: number) => v.toFixed(4), vec = (c: number[]) => `vec3(${c.map(num).join(',')})`;
/** Mismo color que `granulado` en centro.ts, en el pie de la mata. */
const granulado = ([a, b, metros]: Terna) => `mix(${vec(b)}, ${vec(a)}, smoothstep(.25, .75, texture2D(tRui, pie / ${num(metros)}).r * .5 + texture2D(tRui, pie.yx / ${num(metros * 11)}).g * .5))`;

function crearMaterial(uniformes: Record<string, T.IUniform>, r: Relieve, satelite: T.Texture, ruido: T.Texture) {
  const m = new T.MeshLambertMaterial({ side: T.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniformes, { tSat: { value: satelite }, tRui: { value: ruido }, zona: { value: new T.Vector3(r.x0, r.z0, r.lado) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute vec4 hoja, aPos, aDat, aNor; uniform float tiempo, densidad; uniform vec3 zona; uniform sampler2D tSat, tRui;
        varying vec3 vPasto;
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
          return vec4(mix(suelo, vec3(.095, .105, .05) * (.7 + g1.b * .6), negro * .85), 1. - claro);
        }`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(aNor.x, sqrt(max(0., 1. - dot(aNor.xy, aNor.xy))), aNor.y);') // la del piso: se ilumina igual que él
      .replace('#include <begin_vertex>', `
        vec2 pie = aPos.xz; float dist = distance(aPos.xyz, cameraPosition), azar = aDat.x / 255., tono = aDat.w / 255.;
        float parte = (dist < ${num(NIVEL.lleno)} ? 1. : pow(${num(NIVEL.lleno)} / dist, 1.25)) * densidad;
        float tam = smoothstep(0., .1, parte - aDat.z / 255. * ${num(SOBRA)}) * (1. - smoothstep(${num(NIVEL.alcance * 0.5)}, ${num(NIVEL.alcance * 0.97)}, dist)) * modelMatrix[3].y;
        vec4 suelo = aDat.y < .5 ? vec4(${granulado(PASTO)}, 1.) : aDat.y < 2.5 ? vec4(${granulado(LOTE)}, 1.) : relieve(pie);
        tam *= smoothstep(.1, .7, suelo.a);
        float corto = step(aDat.y, .5), alto = aPos.w * hoja.w * tam, h = position.y;
        float giro = azar * 6.2832; mat2 g = mat2(cos(giro), sin(giro), -sin(giro), cos(giro)); vec2 sale = g * hoja.xy;
        // Con la distancia hay menos matas: cada hoja se ensancha, y nunca es más fina que un píxel
        float ancho = max(mix(.0065 + aPos.w * .014, .0085, corto) * min(3., inversesqrt(max(parte, .08))), dist * .0007) * min(1., tam * 3.);
        vec2 viento = vec2(.8, .6) * (texture2D(tRui, pie / 38. - tiempo * vec2(.05, .038)).r - .35) * .9 + .07 * vec2(sin(tiempo * 2.7 + pie.x * 1.9 + giro), cos(tiempo * 2.3 + pie.y * 2.1 + giro));
        vec2 corre = sale * (mix(.05, .09, corto) + hoja.z * h * h * aPos.w * .55) + vec2(-sale.y, sale.x) * position.x * ancho + viento * h * h * aPos.w * .6;
        vec3 transformed = aPos.xyz + vec3(corre.x, h * alto - (1. - h) * .03 - dot(corre, aNor.xy) / max(.3, objectNormal.y), corre.y);
        if (tam < .02) transformed = vec3(0., -1e5, 0.);
        // Al pie, el color del piso un poco más oscuro; en la punta, más claro, unas más verdes y otras más secas. De lejos queda el del piso
        vec3 punta = suelo.rgb * mix(vec3(1.35, 1.5, 1.05), vec3(1.75, 1.6, 1.3), smoothstep(.55, 1., tono));
        vPasto = mix(mix(suelo.rgb * .62, punta, h), suelo.rgb, smoothstep(${num(NIVEL.alcance * 0.35)}, ${num(NIVEL.alcance * 0.85)}, dist)) * (.88 + .24 * azar);`)
      .replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix * vec4(transformed, 1.); gl_Position = projectionMatrix * mvPosition;')
      .replace('#include <worldpos_vertex>', 'vec4 worldPosition = vec4(aPos.xyz, 1.);'); // sombra: una por mata, la de su pie
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPasto;')
      .replace('#include <map_fragment>', 'diffuseColor.rgb = vPasto;')
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); // las dos caras, con la luz del piso
  };
  return m;
}
