import { dibujado } from './reemplazos';
import * as T from 'three';
import { cola, traer } from './cola';
import { lote } from './lote';
import type { Edificio } from './edificios';
import { dentroDe } from './relieve';
import { aplicarCasa, type Ediciones } from './ediciones';

/** Lo que hace falta saber de un edificio para chocar contra él y nombrarlo. */
export type Bulto = Pick<Edificio, 'id' | 'nombre' | 'piso' | 'fondo' | 'pisos' | 'alto'>;
/** Una casa de casas.bin (herramientas/13_edificios_lejos.py). `anillo`: contorno en metros, (este, norte). */
export interface Casa extends Bulto { anillo: number[]; dosAguas: boolean; pendiente: number; muro: number; techo: number; /** Colores puestos con el editor, en vez de los de la paleta. */ colorMuro?: string; colorTecho?: string }
interface Cuadrado { casas: Casa[]; x: number; z: number }

const CELDA = 16; // metros de la grilla para chocar: así se miran unas pocas casas y no diez mil
const PENDIENTES = [33, 38, 42, 48].map((g) => Math.tan((g * Math.PI) / 180));
const VUELO = 0.3;
const PUERTA = 0.6; // metros mínimos del centro de la puerta a la esquina

/*
 * Ventanas, puerta y textura se dibujan en el sombreador, sin mallas ni imágenes. Cada vértice lleva:
 *  cara = (metros a lo largo del muro, largo del muro, altura sobre el piso, alto del muro); largo 0 = hastial,
 *         -1 = techo a dos aguas (a lo largo de la cumbrera, _, desde la cumbrera) y -2 = techo plano (este, _, norte).
 *  rasgo = (semilla de la casa, de 0 a 255; dónde está el centro de la puerta en ese muro, o -1).
 * El detalle fino se apaga según cuántos metros entran en un píxel, así no titila de lejos.
 */
const GLSL = `
varying vec4 vCara; varying vec2 vRasgo; vec3 horaPrende = vec3(0.); // luz de adentro, de noche
float azar(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float ruido(vec2 p){ vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f);
  return mix(mix(azar(i), azar(i + vec2(1, 0)), f.x), mix(azar(i + vec2(0, 1)), azar(i + vec2(1, 1)), f.x), f.y); }
// cuánto de este píxel cae adentro de un rectángulo (centro y medio lado)
float caja(vec2 p, vec2 c, vec2 m, vec2 px){ vec2 d = clamp((m - abs(p - c)) / px + .5, 0., 1.); return d.x * d.y; }
// raya de ancho a (fracción del período) que se repite
float raya(float x, float a, float px){ float d = abs(fract(x) - .5); return clamp((d - .5 + a) / px + .5, 0., 1.); }
vec3 detallar(vec3 base){
  float u = vCara.x, largo = vCara.y, h = vCara.z, alto = vCara.w, s = floor(vRasgo.x + .5), puerta = vRasgo.y;
  vec2 q = vec2(u, h), px = max(fwidth(q), vec2(1e-4));
  float m = max(px.x, px.y), ver = 1. - smoothstep(.15, .55, m), fino = 1. - smoothstep(.02, .08, m);
  bool muro = largo > -.5, abierto = largo >= 2.;
  vec3 lejos = abierto ? base * .92 : base; // el promedio de paredes y ventanas
  if (ver <= 0.) { if (abierto && horaCielo.z > 0. && azar(vec2(s, floor(largo * 3.))) < horaCielo.w * 1.6) horaPrende = vec3(.13, .075, .032) * horaCielo.z; return lejos; }
  vec3 c = base * (1. + (ruido(q * 1.7 + s) - .5) * .16 * fino);
  if (!muro) {
    if (largo < -1.5) c *= 1. + (ruido(q * .6 + s) - .5) * .22;
    else if (mod(s, 2.) < 1.) c *= 1. + sin(u * 16.) * .13 * fino; // chapa acanalada
    else c *= 1. - fino * (.28 * raya(h / .32, .09, px.y / .32) + .16 * raya(u / .28 + .5 * floor(h / .32), .05, px.x / .28)); // tejuela
    return mix(base, c, ver);
  }
  float estilo = mod(s, 3.);
  if (estilo < 1.) c *= 1. - .2 * fino * raya(h / .22, .08, px.y / .22);           // tablas acostadas
  else if (estilo < 2.) c *= 1. - .16 * fino * raya(u / .3, .07, px.x / .3);       // tablas paradas
  else c *= 1. + (ruido(q * 7. + s) - .5) * .14 * fino;                            // revoque
  c *= 1. - .25 * clamp((.3 - h) / px.y, 0., 1.);                                  // zócalo
  if (abierto) {
    vec3 marco = mod(s, 4.) < 2. ? vec3(.72, .7, .64) : vec3(.07, .045, .03);
    float pisos = max(1., floor(alto / 2.9 + .5)), paso = alto / pisos, piso = clamp(floor(h / paso), 0., pisos - 1.);
    float n = max(1., floor(largo / (2.3 + mod(s, 5.) * .3))), vano = largo / n, k = clamp(floor(u / vano), 0., n - 1.), cu = (k + .5) * vano;
    float w = min(.8 + mod(floor(s / 5.), 4.) * .2, vano - .7), a = min(.85 + mod(floor(s / 20.), 3.) * .2, paso - 1.15);
    bool hay = azar(vec2(s * .13 + k * 7.1, piso + floor(largo * 10.) * .1)) > .12 && !(puerta >= 0. && piso < .5 && abs(cu - puerta) < w * .5 + .65);
    if (hay) {
      vec2 o = vec2(cu, piso * paso + .95 + a * .5), mm = vec2(w, a) * .5;
      c = mix(c, marco, caja(q, o, mm + .08, px));
      vec3 vidrio = mix(vec3(.025, .04, .06), vec3(.13, .2, .28), clamp((h - o.y) / a + .5, 0., 1.));
      c = mix(c, vidrio, caja(q, o, mm, px));
      if (horaCielo.z > 0.) { float az = azar(vec2(s * .37 + k * 3.3, piso * 1.7 + floor(largo * 10.) * .1)); // redondeado: el largo llega apenas distinto a cada píxel, y la ventana salía con ruido
        if (az < horaCielo.w) horaPrende = mix(vec3(1., .5, .18), vec3(1., .72, .42), fract(az * 57.)) * horaCielo.z * caja(q, o, mm, px) * .32; }
      c = mix(c, marco, fino * max(caja(q, o, vec2(.03, mm.y), px), caja(q, o, vec2(mm.x, .025), px) * step(1., mod(s, 7.))));
    }
    if (puerta >= 0.) {
      float t = mod(floor(s / 3.), 4.);
      vec3 hoja = t < 1. ? vec3(.12, .055, .025) : t < 2. ? vec3(.03, .085, .055) : t < 3. ? vec3(.2, .045, .03) : vec3(.22, .13, .07);
      c = mix(c, marco, caja(q, vec2(puerta, 1.04), vec2(.55, 1.09), px));
      c = mix(c, hoja, caja(q, vec2(puerta, .99), vec2(.46, 1.04), px));
      c = mix(c, vec3(.6, .5, .25), fino * caja(q, vec2(puerta + .3, 1.), vec2(.04), px)); // picaporte
    }
  }
  return mix(lejos, c, ver);
}`;

function materiales() {
  const nuevo = () => new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide });
  const liso = nuevo(), detallado = nuevo();
  detallado.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 cara; attribute vec2 rasgo; varying vec4 vCara; varying vec2 vRasgo;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCara = cara; vRasgo = rasgo;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', `${GLSL}\nvoid main() {`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = detallar(diffuseColor.rgb); totalEmissiveRadiance += horaPrende;');
  };
  return { liso, detallado };
}

// Interruptores para los ajustes: valen aunque las casas todavía no hayan llegado
let conDetalle = true, aLaVista = true, viva: Casas | undefined;
/** Ventanas, puertas y textura de las casas simples. Apagado, se dibujan con el material liso. */
export function usarDetalleCasas(si: boolean) { if (si !== conDetalle) { conDetalle = si; viva?.aplicar(); } }
/** Muestra u oculta todas las casas simples; ocultas no se dibujan ni se choca contra ellas. */
export function mostrarCasas(si: boolean) { if (si !== aLaVista) { aLaVista = si; viva?.aplicar(); } }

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
export function rectangulo(a: number[]) {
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

type Altura = (x: number, z: number) => number;

/** En qué muro va la puerta y a cuánto de su comienzo: el más largo donde el terreno no la tape. */
function puerta(c: Casa, s: number, altura?: Altura): { lado: number; u: number } | null {
  const a = c.anillo, lados = a.length / 2;
  const muros = Array.from({ length: lados }, (_, i) => { const j = ((i + 1) % lados) * 2; return { lado: i, l: Math.hypot(a[j] - a[i * 2], a[j + 1] - a[i * 2 + 1]), j }; })
    .filter((m) => m.l >= 2).sort((p, q) => q.l - p.l);
  for (const { lado, l, j } of muros) {
    const u = Math.min(l - PUERTA, Math.max(PUERTA, l * (0.3 + (s % 9) * 0.05))), f = u / l;
    const x = a[lado * 2] + (a[j] - a[lado * 2]) * f, n = a[lado * 2 + 1] + (a[j + 1] - a[lado * 2 + 1]) * f;
    if (!altura || Math.abs(altura(x, -n) - c.piso) < 0.6) return { lado, u }; // en ladera, ni enterrada ni colgada
  }
  return null;
}

/** Muros y techo de todas las casas de un cuadrado, en una sola malla. */
function geometria(casas: Casa[], colores: T.Color[], altura?: Altura): T.BufferGeometry {
  const pos: number[] = [], color: number[] = [], cara: number[] = [], rasgo: number[] = [], idx: number[] = [];
  let s = 0, alto = 0, piso = 0, entrada = -1;
  /** Suma un vértice (este, norte, altura) y devuelve su número. `u`, `largo` y `h`: ver `cara` más arriba. */
  const v = (e: number, n: number, y: number, c: T.Color, u: number, largo: number, h = y - piso) => {
    pos.push(e, y, -n); color.push(c.r, c.g, c.b); cara.push(u, largo, h, alto); rasgo.push(s, entrada); return pos.length / 3 - 1;
  };
  for (const c of casas) {
    const a = c.anillo, alero = c.piso + c.alto, muro = c.colorMuro ? new T.Color(c.colorMuro) : colores[c.muro], techo = c.colorTecho ? new T.Color(c.colorTecho) : colores[c.techo], lados = a.length / 2;
    s = Math.imul(parseInt(c.id), 0x9e3779b1) >>> 24; alto = c.alto; piso = c.piso;
    const donde = puerta(c, s, altura);
    for (let i = 0; i < lados; i++) {
      const p = i * 2, q = ((i + 1) % lados) * 2, l = Math.hypot(a[q] - a[p], a[q + 1] - a[p + 1]);
      entrada = donde?.lado === i ? donde.u : -1;
      const base = v(a[p], a[p + 1], c.fondo, muro, 0, l);
      v(a[q], a[q + 1], c.fondo, muro, l, l); v(a[q], a[q + 1], alero, muro, l, l); v(a[p], a[p + 1], alero, muro, 0, l);
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    entrada = -1;
    if (c.dosAguas) {
      const r = rectangulo(a), medio = (r.t0 + r.t1) / 2, ancho = r.t1 - r.t0, sube = Math.min(c.pendiente, 5.5 / (ancho / 2));
      const x = (l: number, t: number) => a[0] + r.e * l - r.n * t, y = (l: number, t: number) => a[1] + r.n * l + r.e * t;
      const falda = (l: number, t: number, z: number) => v(x(l, t), y(l, t), z, techo, l - r.s0, -1, Math.abs(t - medio) * Math.hypot(1, sube));
      const hastial = (l: number, t: number, z: number) => v(x(l, t), y(l, t), z, muro, t - r.t0, 0);
      const cumbre = alero + (ancho / 2) * sube, filo = alero - VUELO * sube + 0.06;
      for (const t of [r.t0 - VUELO, r.t1 + VUELO]) {
        const A = falda(r.s0 - VUELO, t, filo), B = falda(r.s1 + VUELO, t, filo), C = falda(r.s1 + VUELO, medio, cumbre + 0.06), D = falda(r.s0 - VUELO, medio, cumbre + 0.06);
        idx.push(A, B, C, A, C, D);
      }
      for (const l of [r.s0, r.s1]) idx.push(hastial(l, r.t0, alero), hastial(l, r.t1, alero), hastial(l, medio, cumbre));
    } else {
      const planta = Array.from({ length: lados }, (_, i) => new T.Vector2(a[i * 2], a[i * 2 + 1])), t = pos.length / 3;
      for (const p of planta) v(p.x, p.y, alero + 0.02, techo, p.x - a[0], -2, p.y - a[1]);
      for (const q of T.ShapeUtils.triangulateShape(planta, [])) idx.push(t + q[0], t + q[1], t + q[2]);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(color, 3));
  g.setAttribute('cara', new T.Float32BufferAttribute(cara, 4)); g.setAttribute('rasgo', new T.Float32BufferAttribute(rasgo, 2)); g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

/** Las casas de un cuadrado con los cambios del editor. Sin ninguno, la misma lista. */
const conCambios = (l: Casa[], ed: Ediciones) => {
  const copias = Object.entries(ed.edificios).filter(([, q]) => q.copia); if (!copias.length && !l.some((c) => ed.edificios[c.id])) return l;
  return l.flatMap((c) => [ed.edificios[c.id] ? aplicarCasa(c, ed.edificios[c.id].cambios) : c, ...copias.filter(([, q]) => q.copia === c.id).map(([id, q]) => ({ ...aplicarCasa(c, q.cambios), id }))]);
}, fuera = (c: Casa, ed?: Ediciones) => !!ed?.edificios[c.id]?.cambios.fuera;

/** Los edificios de todo el mapa que no tienen detalle: un volumen con su techo, una malla por cuadrado de 1 km (se descarta sola si no se mira). */
export class Casas {
  readonly grupo = new T.Group();
  todas: Casa[];
  private cuadrados: Cuadrado[];
  private colores: T.Color[];
  private grilla = new Map<number, number[]>(); // números en `todas`
  private crudos: Casa[][];
  private aparte = new Map<number, T.Mesh>(); // cuadrados rehechos por el editor
  private m = materiales();
  /** Avisa que cambió un interruptor (para rehacer las sombras y sacar al jugador si quedó adentro). */
  alCambiar: () => void = () => {};

  /** `altura`: la del terreno, para no poner puertas bajo tierra. */
  constructor(datos: Uint8Array, private altura?: Altura, private ed?: Ediciones) {
    viva = this; this.grupo.visible = aLaVista;
    const d = leerCasas(datos);
    this.cuadrados = d.cuadrados; this.colores = d.paleta.map((c) => new T.Color(c));
    this.crudos = d.cuadrados.map((c) => c.casas); if (ed) for (const c of d.cuadrados) c.casas = conCambios(c.casas, ed);
    this.todas = d.cuadrados.flatMap((c) => c.casas);
    this.engrillar();
  }
  /** En qué celdas está cada casa. */
  private engrillar() {
    this.grilla.clear();
    for (const [cual, c] of this.todas.entries()) {
      if (fuera(c, this.ed)) continue;
      const e = c.anillo.filter((_, i) => !(i % 2)), n = c.anillo.filter((_, i) => i % 2);
      for (let i = Math.floor((Math.min(...e) - 1) / CELDA); i <= (Math.max(...e) + 1) / CELDA; i++)
        for (let j = Math.floor((Math.min(...n) - 1) / CELDA); j <= (Math.max(...n) + 1) / CELDA; j++) {
          const k = i * 1e5 + j, l = this.grilla.get(k); l ? l.push(cual) : this.grilla.set(k, [cual]);
        }
    }
  }

  /** Arma las figuras de a un cuadrado, cuando les toque en la cola común. */
  async armar() {
    const figuras = await Promise.all(this.cuadrados.map((c, i) => cola.hacer(1000 + i, () => geometria(c.casas.filter((q) => dibujado(q.id) && !fuera(q, this.ed)), this.colores, this.altura))));
    if (figuras.length) { const o = lote(figuras, conDetalle ? this.m.detallado : this.m.liso); o.castShadow = o.receiveShadow = true; this.grupo.add(o); } // todas en una llamada
    return this;
  }

  // ---------- para el editor
  /** Una casa como vino del mapa. */
  cruda(id: string): Casa | undefined { for (const l of this.crudos) { const c = l.find((q) => q.id === id); if (c) return c; } return undefined; }
  /** Pone otros cambios y rehace solo los cuadrados que tocan: el del lote se apaga y el nuevo va aparte. */
  editar(ed: Ediciones) {
    const antes = this.ed; this.ed = ed; const A = antes?.edificios ?? {}, B = ed.edificios, tocadas = new Set([...Object.keys(A), ...Object.keys(B)].filter((k) => A[k]?.cambios !== B[k]?.cambios).map((k) => (B[k] ?? A[k]).copia ?? k)); if (!tocadas.size) return;
    this.cuadrados.forEach((q, i) => {
      const suyas = this.crudos[i];
      if (!suyas.some((c) => tocadas.has(c.id))) return;
      q.casas = conCambios(suyas, ed);
      const vieja = this.aparte.get(i); if (vieja) { this.grupo.remove(vieja); vieja.geometry.dispose(); } else (this.grupo.children[0] as T.BatchedMesh).setVisibleAt(i, false);
      const m = new T.Mesh(geometria(q.casas.filter((c) => dibujado(c.id) && !fuera(c, ed)), this.colores, this.altura), conDetalle ? this.m.detallado : this.m.liso); m.castShadow = m.receiveShadow = true; this.aparte.set(i, m); this.grupo.add(m);
    });
    this.todas = this.cuadrados.flatMap((q) => q.casas); this.engrillar();
  }
  /** La malla de una casa sola, para marcarla. */
  mallaDe(c: Casa) { return geometria([c], this.colores, this.altura); }
  /** Los colores que se ven de una casa. */
  coloresDe(c: Casa) { const hex = (q: string | undefined, n: number) => q ?? `#${this.colores[n].getHexString()}`; return { muro: hex(c.colorMuro, c.muro), techo: hex(c.colorTecho, c.techo) }; }

  /** Pone en las mallas lo que dicen los interruptores. */
  aplicar() {
    this.grupo.visible = aLaVista;
    for (const o of this.grupo.children) (o as T.Mesh).material = conDetalle ? this.m.detallado : this.m.liso;
    this.alCambiar();
  }

  /** Casa que ocupa un punto (x, z del mundo), con `margen` metros de aire alrededor. `margen` hasta 1 m. */
  en(x: number, z: number, margen = 0): Casa | null {
    if (!aLaVista) return null;
    const l = this.grilla.get(Math.floor(x / CELDA) * 1e5 + Math.floor(-z / CELDA)); if (!l) return null;
    const puntos = margen ? [[margen, 0], [-margen, 0], [0, margen], [0, -margen]] : [[0, 0]];
    for (const n of l) { const c = this.todas[n]; if (puntos.some(([a, b]) => dentroDe([c.anillo], x + a, -z + b))) return c; }
    return null;
  }

  static async cargar(url: string, altura?: Altura, ed?: Ediciones): Promise<Casas> {
    const b = await traer(url);
    return new Casas(new Uint8Array(await new Response(b.stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()), altura, ed).armar();
  }
}
