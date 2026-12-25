import { ABIERTOS, dibujado } from './reemplazos';
import * as T from 'three';
import { cajaDe } from './centro';
import { darVidrio } from './vidrios';
import { dentroDe } from './relieve';
import { darRelieve } from './normales';
import { darFoto, type Foto } from './fotos';
import { PASO, darVariantes, variante } from './variantes';
import { armarCasa, armarCerco } from './casas-rasgos';
import { armarObra } from './obra';
import { armarOchava, armarVolumen, escribirGotica, hayGotica, medidas, type FrenteOchava, type Volumen } from './ochava';

/** Lo que arma herramientas/6_edificios.py y reparte 11_chunks.py: contorno real más altura, techo y materiales. (este, norte) relativos a `origen`. */
export interface Edificio {
  id: string; nombre: string; piso: number; fondo: number; pisos: number; alto: number;
  muro: string; bajo: string; color: string; techo: string; tinte: string;
  anillos: number[][]; caras: number[]; // por lado: 0 medianera, 1 ventanas, 2 vidriera
  color_bajo?: string; ultimo?: string; color_ultimo?: string; // material del último piso, si es distinto
  detalle?: Detalle;
  tejado: number[]; cierre: number[]; filo: number[]; forma?: string; // dos-aguas, faldones o plano
  cerco?: [number, ...number[][]]; // casas sin ficha: tipo y tiras de x, y, altura del terreno (ver casas-rasgos.ts)
  obra?: number; // edificio sin terminar (ver obra.ts)
  finales?: string[]; // colores de su ficha: son el color que se quiere ver, no un tinte
  casa?: number[]; // casas sin ficha: lado de la puerta, metros desde su comienzo, rasgos (bits, ver casas-rasgos.ts) y lado de la leñera
}
/** Rasgos del frente. Los lados se nombran por su número en `caras`; las posiciones son metros desde el comienzo del lado. */
export interface Detalle {
  madera?: string; // color de postes, porches y marcos, si no es el marrón de siempre
  pasaje?: [number, number, number]; // lado, centro y ancho: paso abierto en la planta baja
  reloj?: [number, number, number, number?]; // lado, posición, altura sobre el piso y radio: va en el frente de una torre
  mastil?: number[][]; // [x, y, altura del terreno]: mástil con bandera
  portico?: number[][]; // los dos pies [x, y, terreno]
  cerco?: number[][][]; // muro bajo de piedra con reja: tramos de [x, y, altura del terreno]
  galeria?: [number, number][]; color_galeria?: string; // lado y cuánto sale sobre la vereda
  hastiales?: number[][]; // lado, centro, ancho, piso desde el que arranca, 1 si es vidriado
  porches?: number[][]; // lado, centro, ancho, cuánto sale
  balcon_curvo?: [number, number, number][]; // en un rincón: lado que arranca ahí, piso y radio
  balcon?: [number, number][]; entramado?: number[]; // lado y piso
  torres?: (number | string)[][]; // lado, posición, ancho, pisos, alto de la punta, material propio, lados y color
  cartel?: [number, string];
  carteles?: [number, number, string, string][]; // lado, centro, texto, color de fondo
  cruz?: [number, number]; // cruz verde de farmacia: lado y metros desde su comienzo
  frontis?: [number, number, number, number, number, string]; // tablero sobre el alero: lado, centro, ancho, alto, cuánto sale y su cartel
  senda?: number[][]; // senda peatonal suelta: cuatro esquinas [x, y, altura] por barra
  adoquin?: number[][]; // piso de adoquín en abanico: las mismas cuatro esquinas por paño
  losas?: number[][]; // piso de losas de un patio o pasaje: cuatro esquinas [x, y, altura] por paño de 2 x 2 losas
  playa?: number[][]; // playa de estacionamiento: cuatro esquinas [x, y, altura] por paño
  marco?: number; // marcos de ventanas y vidrieras: 1 miel, 2 blanco
  pilar?: number; // pilares de las vidrieras: 1 tablas, 2 revoque; si no, piedra
  frente_ochava?: FrenteOchava; // el frente principal en la esquina cortada (ver ochava.ts)
  frentes?: FrenteOchava[]; // las mismas piezas, sumadas a otras paredes
  lisas?: number[]; // lados sin las ventanas ni la vidriera de la textura: las ponen `frentes`
  volumenes?: Volumen[]; // cuerpos que se suman, con techo de una caída
  faja?: [string, number[]]; // color y lados: remate de madera
  voladizo?: [number, number, number, number][]; // lado, cuánto sale arriba, y lo que se alarga en cada punta
  cruces?: number[]; celosia?: [number, number, number][]; // listones en X; paño calado: lado, centro, ancho
  pilares?: [string, number[]];
  lados?: [number, string, string][]; // lado, material y color propios, sin aberturas
  ochava?: [number, string, string];
  base?: number[][]; // en ladera: lado y hasta qué altura llega el zócalo de piedra; arriba sigue la pared
  vanos?: number[][]; // ventanas a medida: lado, piso, separación entre ejes, ancho, alto, antepecho (metros); reemplazan a las de la textura
  zocalo?: [number, number[], string?]; // altura de piedra sobre el piso, lados y color
  chimeneas?: number[][]; // x, y, altura sobre el alero
}
export interface DatosEdificios { origen: [number, number]; edificios: Edificio[] }
/** `relieves`: el mapa de normales de cada textura; la que no figura va lisa. `fotos` y `aberturas`: con qué se pintan muros y techos si el relieve está prendido (fotos.ts). */
export interface CatalogoEdificios {
  texturas: Record<string, string>; relieves?: Record<string, string>; fotos?: Record<string, Foto>; aberturas?: Record<'ventana' | 'vidriera', { archivo: string; relieve: string }>;
  edificios: Record<string, Record<string, unknown>>;
}

const MODULO = 3, PISO = 2.9; // metros que abarca cada textura
const VIDRIO = 2.65; // hasta dónde llega la vidriera de un comercio (a ojo, contra puertas y gente de las fotos)
interface Lote { pos: number[]; uv: number[]; col: number[]; basico?: number } // `basico`: cuántos vértices hay sin los rasgos de las casas
/** Con la calidad baja, los rasgos de las casas sin ficha no se dibujan: van al final de cada malla (graficos.ts). */
export const EXTRAS = { ver: true };

/** Un banco, una farmacia, un casino o un edificio público no muestran ropa ni estantes. */
const SIN_MERCADERIA = /^(banco|bbva|farmacia|casino|polic[ií]a|registro civil|centro de diagn|hospital|escuela|cpem|municipal|secretar[ií]a|oficina de|correo|gendarmer|administraci[oó]n de|museo|parroquia)/i;
/** Junta todas las caras que llevan la misma textura, para dibujar el barrio en pocas pasadas. */
export function armarCaras(d: DatosEdificios): Map<string, Lote> {
  const lotes = new Map<string, Lote>(), [ox, oy] = d.origen, c = new T.Color();
  let v = { marco: 0, pilar: 0 }, tienda = false, suelo = 0, sumando = false, finales: string[] | undefined; // del edificio que se está armando
  const cara = (textura: string, color: string, pts: number[][], uvs: number[][]) => {
    const vidriera = textura === 'vidriera', corre = vidriera || textura.endsWith('-ventana') // ver variantes.ts
      ? PASO * (v.marco + 3 * v.pilar + (vidriera && tienda && pts.every((p) => p[2] < suelo + VIDRIO + 0.1) ? 9 : 0)) : 0;
    let l = lotes.get(textura);
    if (!l) lotes.set(textura, (l = { pos: [], uv: [], col: [], basico: sumando ? 0 : undefined }));
    c.set(color);
    if (finales?.includes(color)) aTinte(c, textura);
    pts.forEach((p, i) => { l.pos.push(p[0] + ox, p[2], -p[1] - oy); l.uv.push(uvs[i][0] + corre, uvs[i][1]); l.col.push(c.r, c.g, c.b); });
  };
  const rasgos: Parameters<Cara>[] = []; // se suman al final
  const despues: Cara = (...q) => { rasgos.push(q); };
  const muro = (t: string, color: string, a: number[], b: number[], z0: number, z1: number, u1: number, v1: number) =>
    cara(t, color, [[...a, z0], [...b, z0], [...b, z1], [...a, z0], [...b, z1], [...a, z1]], [[0, 0], [u1, 0], [u1, v1], [0, 0], [u1, v1], [0, v1]]);

  for (const e of d.edificios) {
    // Los armados a mano (con su color de madera, sus ventanas o su modelo) quedan como están
    v = variante(e.id ?? '', !!(e.detalle?.madera || e.detalle?.vanos)); tienda = (e.bajo === 'vidriera' || e.caras.includes(2)) && ![e.nombre, e.detalle?.cartel?.[1], ...[e.detalle?.frente_ochava, ...(e.detalle?.frentes ?? [])].map((q) => q?.letrero?.texto)].some((n) => SIN_MERCADERIA.test(n ?? ''));
    suelo = e.piso; finales = e.finales;
    if (e.obra) { armarObra(e, cara); continue; }
    if (e.detalle?.marco) v = { ...v, marco: e.detalle.marco };
    if (e.detalle?.pilar) v = { ...v, pilar: e.detalle.pilar };
    if (e.detalle) armarFrente(e, e.detalle, cara);
    if (e.detalle?.frente_ochava) armarOchava(e, e.detalle.frente_ochava, cara, v.pilar);
    for (const f of e.detalle?.frentes ?? []) armarOchava(e, f, cara, v.pilar);
    for (const q of e.detalle?.volumenes ?? []) armarVolumen(e, q, cara);
    if (e.casa) armarCasa(e, e.casa, despues);
    if (e.cerco) armarCerco(e.cerco, despues);
    const alero = e.piso + e.pisos * e.alto, bajo = e.bajo === 'vidriera' ? 'piedra' : e.bajo;
    const colorBajo = e.color_bajo ?? (bajo === e.muro ? e.color : '#ffffff');
    let k = 0;
    for (const r of e.anillos) for (let i = 0; i < r.length; i += 2, k++) {
      const a = [r[i], r[i + 1]], j = (i + 2) % r.length, b = [r[j], r[j + 1]], largo = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (e.detalle?.frente_ochava?.lado === k) continue; // ya está puesto
      const liso = !e.caras[k] || largo < 1.8 || e.alto < PISO, u = liso ? largo / MODULO : Math.max(1, Math.round(largo / MODULO));
      const d = e.detalle, vd = d?.voladizo?.find((q) => q[0] === k), otro = d?.ochava?.[0] === k ? d.ochava : d?.lados?.find((q) => q[0] === k);
      let A = a, B = b; // arriba, corrido hacia la calle si vuela
      if (vd) { const l = ladoDe(e, k); A = l.p(-vd[2], vd[1], 0).slice(0, 2); B = l.p(l.largo + vd[3], vd[1], 0).slice(0, 2); }
      if (otro) { muro(otro[1], otro[2], A, B, e.fondo, alero, largo / MODULO, (alero - e.fondo) / PISO); continue; }
      const zocalo = d?.base?.find((q) => q[0] === k)?.[1];
      if (zocalo === undefined) muro(bajo, colorBajo, a, b, e.fondo, e.piso, largo / MODULO, (e.piso - e.fondo) / PISO);
      else {
        muro('piedra', '#ffffff', a, b, e.fondo, zocalo, largo / MODULO, (zocalo - e.fondo) / PISO);
        if (zocalo < e.piso) muro(e.muro, e.color, a, b, zocalo, e.piso, largo / MODULO, (e.piso - zocalo) / PISO);
      }
      const medida = (p: number) => !liso && (d?.lisas?.includes(k) || d?.vanos?.some((q) => q[0] === k && q[1] === p)); // ahí la pared va sola
      for (let p = 0; p < e.pisos; p++) {
        const arriba = p > 0 && p === e.pisos - 1 && e.ultimo, t = arriba || (p ? e.muro : bajo), z = e.piso + p * e.alto;
        const hueco = medida(p);
        if (!p && d?.pasaje?.[0] === k) { pasaje(e, a, b, z, colorBajo, bajo, muro, cara); continue; }
        if (!p && !liso && !hueco && e.caras[k] === 2) { vidriera(e, a, b, z, colorBajo, bajo, u, muro, cara, k); continue; }
        muro(liso || hueco || t === 'chapa' ? t : `${t}-ventana`, arriba ? e.color_ultimo! : p ? e.color : colorBajo, p ? A : a, p ? B : b, z, z + e.alto, u, e.alto / PISO);
      }
    }
    // Techo: la textura corre a favor de la pendiente, medida en metros
    for (let i = 0; i < e.tejado.length; i += 9) {
      const p = [0, 3, 6].map((o) => [e.tejado[i + o], e.tejado[i + o + 1], e.tejado[i + o + 2] + alero + 0.06]);
      const [A, B, C] = p.map((q) => new T.Vector3(q[0], q[1], q[2])), n = B.clone().sub(A).cross(C.clone().sub(A)).normalize();
      const baja = Math.hypot(n.x, n.y) < 0.05 ? new T.Vector3(0, 1, 0) : new T.Vector3(n.x, n.y, 0).normalize().projectOnPlane(n).normalize();
      const cruz = new T.Vector3().crossVectors(n, baja);
      cara(e.techo, e.tinte, p, [A, B, C].map((q) => [q.dot(cruz) / MODULO, -q.dot(baja) / MODULO]));
    }
    for (let i = 0; i < e.cierre.length; i += 9) {
      const p = [0, 3, 6].map((o) => [e.cierre[i + o], e.cierre[i + o + 1], e.cierre[i + o + 2] + alero]);
      const l = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]);
      const uv = p.map((q) => [((q[0] - p[0][0]) * (p[1][0] - p[0][0]) + (q[1] - p[0][1]) * (p[1][1] - p[0][1])) / (l || 1) / MODULO, (q[2] - alero) / PISO]);
      cara('madera', e.muro === 'madera' ? e.color : '#e6cfb4', p, uv);
    }
    for (let i = 0; i < e.filo.length; i += 6) { // cenefa del alero
      const f = e.filo, a = [f[i], f[i + 1], f[i + 2] + alero + 0.06], b = [f[i + 3], f[i + 4], f[i + 5] + alero + 0.06], l = Math.hypot(b[0] - a[0], b[1] - a[1]) / MODULO;
      const A = [a[0], a[1], a[2] - 0.22], B = [b[0], b[1], b[2] - 0.22];
      cara('madera', '#7a5a44', [A, B, b, A, b, a], [[0, 0], [l, 0], [l, 0.08], [0, 0], [l, 0.08], [0, 0.08]]);
    }
  }
  for (const l of lotes.values()) l.basico = l.pos.length / 3;
  sumando = true;
  v = { marco: 0, pilar: 0 }; tienda = false; // ningún rasgo usa las variantes
  for (const q of rasgos) cara(...q);
  return lotes;
}

/** El color medio de las fotos (`medio` en edificios.json), de los materiales donde el color de una ficha es el que se ve. */
export const MEDIOS: Record<string, string> = { madera: '#a68260', tablas: '#a68260', piedra: '#797975', bola: '#797975', revoque: '#dcdcdc', ladrillo: '#8f5f4d', chapa: '#cccccc' };
const medios = new Map(Object.entries(MEDIOS).map(([t, c]) => [t, new T.Color(c)])), TOPE = 3; // más que esto, el grano de la foto se quema
const PALIDO = 2.5, luz = (c: T.Color) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
/**
 * El tinte que, puesto sobre la foto de `textura`, da el color `c`. En lineal; puede pasar de 1. El blanco es la foto tal cual, y un color
 * PALIDO veces más claro que la foto (piedra o ladrillo "casi blancos") se anotó como tinte: queda como está, o la pared sale lavada.
 */
export function aTinte(c: T.Color, textura: string) {
  const m = medios.get(textura.replace('-ventana', ''));
  return m && luz(c) <= PALIDO * luz(m) ? c.setRGB(Math.min(TOPE, c.r / m.r), Math.min(TOPE, c.g / m.g), Math.min(TOPE, c.b / m.b)) : c;
}

export type Cara = (textura: string, color: string, pts: number[][], uvs: number[][]) => void;
interface Lado { a: number[]; largo: number; p: (s: number, o: number, z: number) => number[] }

/** Un lado del contorno como regla: metros a lo largo, metros hacia la calle y altura. */
export function ladoDe(e: Edificio, k: number): Lado {
  let n = k;
  for (const r of e.anillos) {
    if (n * 2 >= r.length) { n -= r.length / 2; continue; }
    const i = n * 2, j = (i + 2) % r.length, a = [r[i], r[i + 1]], largo = Math.hypot(r[j] - a[0], r[j + 1] - a[1]) || 1, x = (r[j] - a[0]) / largo, y = (r[j + 1] - a[1]) / largo;
    return { a, largo, p: (s, o, z) => [a[0] + x * s + y * o, a[1] + y * s - x * o, z] };
  }
  throw new Error(`${e.id}: no tiene el lado ${k}`);
}

const MARRON = '#7a5a44', OSCURO = '#5a4334', MIEL = '#c4935c';
const CARPINTERIA = [MIEL, MIEL, '#a87850', '#8a6446', '#ddd6c6', '#6f7f70'];

/** La chapa acanalada no tiene textura con ventanas: a sus paredes de atrás y de costado se les ponen vanos sueltos. */
function deChapa(e: Edificio): number[][] {
  if (e.muro !== 'chapa') return [];
  return e.caras.flatMap((c, k) => (c && !e.detalle?.vanos?.some((q) => q[0] === k) ? Array.from({ length: e.pisos }, (_, p) => [k, p, 2.6, 1.2, 1.2, 0.8]) : []));
}

/** Planta baja con un paso hacia adentro: vidrieras a los costados, y el hueco con sus paredes, fondo y techo de madera. */
function pasaje(e: Edificio, a: number[], b: number[], z: number, color: string, bajo: string, muro: (t: string, color: string, a: number[], b: number[], z0: number, z1: number, u1: number, v1: number) => void, cara: Cara) {
  const [, s, ancho] = e.detalle!.pasaje!, largo = Math.hypot(b[0] - a[0], b[1] - a[1]), x = (b[0] - a[0]) / largo, y = (b[1] - a[1]) / largo, hondo = -4;
  const q = (u: number, o: number) => [a[0] + x * u + y * o, a[1] + y * u - x * o], s0 = Math.max(0.2, s - ancho / 2), s1 = Math.min(largo - 0.2, s + ancho / 2), alto = z + e.alto - 0.45;
  for (const [u0, u1] of [[0, s0], [s1, largo]]) if (u1 - u0 > 0.3) vidriera(e, q(u0, 0), q(u1, 0), z, color, bajo, Math.max(1, Math.round((u1 - u0) / MODULO)), muro, cara);
  muro('madera', e.detalle!.madera ?? MIEL, q(s0, 0), q(s1, 0), alto, z + e.alto, (s1 - s0) / MODULO, 0.16);
  for (const [A, B] of [[q(s0, 0), q(s0, hondo)], [q(s1, hondo), q(s1, 0)]]) muro('madera', '#b98a5c', A, B, z, alto, -hondo / MODULO, (alto - z) / PISO);
  muro('vidriera', '#c9d2d8', q(s0, hondo), q(s1, hondo), z, alto, 1, 1);
  cara('madera', '#8a6a4a', [[...q(s0, 0), alto], [...q(s0, hondo), alto], [...q(s1, hondo), alto], [...q(s0, 0), alto], [...q(s1, hondo), alto], [...q(s1, 0), alto]], [[0, 0], [1.3, 0], [1.3, 1], [0, 0], [1.3, 1], [0, 1]]);
}

/** Planta baja de comercio a escala de persona: antepecho, vidriera, faja para el cartel y una puerta de 2,25 m por local, con su paño fijo arriba.
 * El antepecho, el color de la carpintería y dónde cae la puerta cambian de un edificio a otro, siempre igual para el mismo. */
function vidriera(e: Edificio, a: number[], b: number[], z: number, color: string, bajo: string, u: number, muro: (t: string, color: string, a: number[], b: number[], z0: number, z1: number, u1: number, v1: number) => void, cara: Cara, k = -1) {
  let azar = 7; for (const l of `${e.id}${k}`) azar = (azar * 31 + l.charCodeAt(0)) >>> 0;
  const largo = Math.hypot(b[0] - a[0], b[1] - a[1]), miel = e.detalle?.madera ?? CARPINTERIA[azar % CARPINTERIA.length], pie = [0.3, 0.45, 0.6][(azar >>> 4) % 3];
  muro(bajo, color, a, b, z, z + pie, largo / MODULO, pie / PISO);
  muro('vidriera', '#ffffff', a, b, z + pie, z + VIDRIO, u, 1);
  muro('madera', miel, a, b, z + VIDRIO, z + e.alto, largo / MODULO, (e.alto - VIDRIO) / PISO);
  if (largo < 3) return;
  const x = (b[0] - a[0]) / largo, y = (b[1] - a[1]) / largo, p = (s: number, o: number, h: number) => [a[0] + x * s + y * o, a[1] + y * s - x * o, z + h];
  const paño = (t: string, c: string, s0: number, s1: number, o: number, z0: number, z1: number) =>
    cara(t, c, [p(s0, o, z0), p(s1, o, z0), p(s1, o, z1), p(s0, o, z0), p(s1, o, z1), p(s0, o, z1)], [[0, 0], [0.35, 0], [0.35, 0.8], [0, 0], [0.35, 0.8], [0, 0.8]]);
  const techitos = (e.detalle?.porches ?? []).filter((q) => q[0] === k).map((q) => q[1]), n = Math.max(1, Math.round(largo / 9)), local = largo / n;
  const corre = e.detalle?.frentes ? 0 : [0, -0.28, 0.28][(azar >>> 8) % 3] * local; // con piezas propias en el frente, al medio como estaba
  for (const c of techitos.length ? techitos : Array.from({ length: n }, (_, i) => (i + 0.5) * local + (i % 2 ? -corre : corre))) {
    if (c < 0.75 || c > largo - 0.75) continue;
    paño('madera', miel, c - 0.65, c + 0.65, 0.04, 0, VIDRIO);
    paño('vidriera', '#ffffff', c - 0.5, c + 0.5, 0.06, 0.1, 2.2);
    paño('vidriera', '#ffffff', c - 0.5, c + 0.5, 0.06, 2.28, VIDRIO - 0.08);
  }
}

/** Galería, hastiales, porches, balcones, entramado y torres. Usa las mismas texturas que los muros: no suma pasadas de dibujo. */
function armarFrente(e: Edificio, f: Detalle, cara: Cara) {
  const alero = e.piso + e.pisos * e.alto, cielo = e.piso + PISO - 0.05, marron = f.madera ?? MARRON, marco = f.madera ?? MIEL;
  const paño = (t: string, color: string, A: number[], B: number[], C: number[], D: number[], u: number, v: number) => cara(t, color, [A, B, C, A, C, D], [[0, 0], [u, 0], [u, v], [0, 0], [u, v], [0, v]]);
  /** Ventana de una o más hojas: de la imagen de la vidriera usa solo el paño de vidrio con su marco, sin el pilar ni la puerta. El 0,05 evita que dos ventanas iguales de 1,20 m redondeen distinto. */
  const hojas = (l: Lado, s0: number, s1: number, o: number, z0: number, z1: number) => {
    const n = Math.max(1, Math.round((s1 - s0) / 0.8 - 0.05)), paso = (s1 - s0) / n, [u0, u1, v0, v1] = [0.105, 0.6, 0.115, 0.815];
    for (let i = 0; i < n; i++) {
      const a = s0 + i * paso, A = l.p(a, o, z0), B = l.p(a + paso, o, z0), C = l.p(a + paso, o, z1), D = l.p(a, o, z1);
      cara('vidriera', '#ffffff', [A, B, C, A, C, D], [[u0, v0], [u1, v0], [u1, v1], [u0, v0], [u1, v1], [u0, v1]]);
    }
  };
  /** Caja de madera entre s0..s1, o0..o1 y z0..z1. */
  const caja = (l: Lado, s0: number, s1: number, o0: number, o1: number, z0: number, z1: number, color = marron, t = 'madera') => {
    const { p } = l, a = (s1 - s0) / MODULO, h = (z1 - z0) / PISO, g = (o1 - o0) / MODULO;
    paño(t, color, p(s0, o1, z0), p(s1, o1, z0), p(s1, o1, z1), p(s0, o1, z1), a, h);
    paño(t, color, p(s1, o1, z0), p(s1, o0, z0), p(s1, o0, z1), p(s1, o1, z1), g, h);
    paño(t, color, p(s0, o0, z0), p(s0, o1, z0), p(s0, o1, z1), p(s0, o0, z1), g, h);
    paño(t, color, p(s0, o1, z1), p(s1, o1, z1), p(s1, o0, z1), p(s0, o0, z1), a, g);
    paño(t, color, p(s0, o0, z0), p(s1, o0, z0), p(s1, o1, z0), p(s0, o1, z0), a, g);
  };
  /** Techito a dos aguas perpendicular al frente, con cenefa. */
  const aguas = (l: Lado, c: number, ancho: number, z: number, alto: number, o0: number, o1: number, techo: string, tinte: string) => {
    const m = ancho / 2 + 0.35, baja = z - 0.35 * (alto / (ancho / 2)), cima = z + alto + 0.08, falda = Math.hypot(m, cima - baja) / MODULO, hondo = (o1 - o0) / MODULO;
    for (const s of [-1, 1]) {
      paño(techo, tinte, l.p(c + s * m, o0, baja), l.p(c + s * m, o1, baja), l.p(c, o1, cima), l.p(c, o0, cima), hondo, falda);
      paño('madera', MARRON, l.p(c + s * m, o1, baja - 0.24), l.p(c, o1, cima - 0.24), l.p(c, o1, cima), l.p(c + s * m, o1, baja), falda, 0.08);
    }
  };

  const g = f.galeria ?? [], tinte = f.color_galeria ?? '#484e56';
  g.forEach(([k, sale], i) => {
    const l = ladoDe(e, k), { p, largo } = l, z0 = cielo + 0.15, z1 = cielo - 0.4;
    paño('chapa', tinte, p(0, sale, z1), p(largo, sale, z1), p(largo, 0.02, z0), p(0, 0.02, z0), largo / MODULO, sale / MODULO);
    paño('madera', marron, p(0, sale, z1 - 0.2), p(largo, sale, z1 - 0.2), p(largo, sale, z1), p(0, sale, z1), largo / MODULO, 0.07);
    if (sale > 1.3) { const m = Math.max(1, Math.round(largo / 3.6)), n = f.pasaje?.[0] === k && m % 2 === 0 ? m - 1 : m; /* sin poste en medio del pasaje */ for (let q = 0; q <= n; q++) { const s = 0.12 + (largo - 0.24) * q / n; caja(l, s - 0.09, s + 0.09, sale - 0.3, sale - 0.12, e.fondo, z1 + 0.05); } }
    const sig = g[i + 1] ?? g[0], b = ladoDe(e, sig[0]); // esquina: une las dos galerías
    if (g.length > 1 && Math.hypot(b.a[0] - p(largo, 0, 0)[0], b.a[1] - p(largo, 0, 0)[1]) < 0.05) {
      const A = p(largo, sale, z1), B = b.p(0, sig[1], z1), C = p(largo, 0.02, z0), v = Math.hypot(A[0] - B[0], A[1] - B[1]);
      if (v > 0.1 && v < 5) { cara('chapa', tinte, [A, B, C], [[0, 0], [v / MODULO, 0], [v / 2 / MODULO, sale / MODULO]]); paño('madera', marron, [A[0], A[1], z1 - 0.2], [B[0], B[1], z1 - 0.2], B, A, v / MODULO, 0.07); }
    }
  });

  for (const [k, c, ancho, desde, cristal, propio] of (f.hastiales ?? []) as [number, number, number, number, number, string?][]) { // cuerpo que sobresale apenas y termina en punta
    const l = ladoDe(e, k), { p } = l, m = ancho / 2, o = 0.4, alto = m * 0.95, hondo = -(ancho * 0.7 + 0.6), t = propio || (e.ultimo ?? (e.muro === 'revoque' ? 'madera' : e.muro));
    const color = propio ? '#ffffff' : e.color_ultimo ?? (t === e.muro ? e.color : '#e0b48c'), z0 = e.piso + Math.min(desde, e.pisos) * e.alto, n = Math.max(1, Math.round(ancho / MODULO));
    for (let z = z0; z < alero - 0.1; z += e.alto) {
      paño(cristal ? 'vidriera' : `${t}-ventana`, cristal ? '#ffffff' : color, p(c - m, o, z), p(c + m, o, z), p(c + m, o, z + e.alto), p(c - m, o, z + e.alto), n, 1);
      for (const s of [-m, m]) paño(t, color, p(c + s, 0, z), p(c + s, o, z), p(c + s, o, z + e.alto), p(c + s, 0, z + e.alto), 0.13, 1);
    }
    if (z0 < alero - 0.1) paño(t, color, p(c - m, 0, z0), p(c + m, 0, z0), p(c + m, o, z0), p(c - m, o, z0), n, 0.13);
    for (const q of [o, hondo]) cara(t, color, [p(c - m, q, alero), p(c + m, q, alero), p(c, q, alero + alto)], [[0, 0], [ancho / MODULO, 0], [m / MODULO, alto / PISO]]);
    aguas(l, c, ancho, alero, alto, hondo, o + 0.55, e.techo, e.tinte);
    caja(l, c - m * 0.46, c + m * 0.46, o, o + 0.45, alero + alto * 0.42, alero + alto * 0.42 + 0.14); // tirante a la vista
  }
  for (const [k, c, ancho, sale] of f.porches ?? []) {
    const l = ladoDe(e, k), m = ancho / 2, alto = m * 0.75, z = cielo - 0.25;
    aguas(l, c, ancho, z, alto, 0.02, sale + 0.15, g.length ? 'chapa' : e.techo, g.length ? tinte : e.tinte);
    for (const s of [-1, 1]) { caja(l, c + s * m - 0.1, c + s * m + 0.1, sale - 0.25, sale - 0.05, e.fondo, z); caja(l, c + s * m - 0.07, c + s * m + 0.07, 0.02, sale, z - 0.18, z); }
    caja(l, c - m, c + m, sale - 0.22, sale - 0.08, z - 0.18, z); caja(l, c - 0.06, c + 0.06, sale - 0.2, sale - 0.1, z, z + alto - 0.15);
  }
  for (let i = 0; i + 3 < (f.losas?.length ?? 0); i += 4) {
    const [A, B, C, D] = f.losas!.slice(i, i + 4), en = (u: number, v: number) => [0, 1, 2].map((k) => (A[k] * (1 - u) + B[k] * u) * (1 - v) + (D[k] * (1 - u) + C[k] * u) * v), J = 0.012; // junta
    paño('revoque', '#5f574f', A, B, C, D, 1, 1);
    const sube = (q: number[]) => [q[0], q[1], q[2] + 0.015];
    for (let k = 0; k < 4; k++) { const u = (k & 1) / 2, v = (k >> 1) / 2; paño('revoque', ['#93877b', '#8a7e73', '#867b71', '#968b80'][(k + (i >> 2)) & 3], sube(en(u + J, v + J)), sube(en(u + 0.5 - J, v + J)), sube(en(u + 0.5 - J, v + 0.5 - J)), sube(en(u + J, v + 0.5 - J)), 0.6, 0.6); }
  }
  for (let i = 0; i + 3 < (f.adoquin?.length ?? 0); i += 4) {
    const [A, B, C, D] = f.adoquin!.slice(i, i + 4), en = (u: number, v: number) => [0, 1, 2].map((k) => (A[k] * (1 - u) + B[k] * u) * (1 - v) + (D[k] * (1 - u) + C[k] * u) * v + (k === 2 ? 0.015 : 0));
    paño('revoque', '#5c5852', A, B, C, D, 1, 1);
    for (const [cu, cv] of [0, 0.25, 0.5, 0.75].flatMap((v) => [[0.25, v], [0.75, v]])) for (let r = 0; r < 3; r++) { // abanicos de medio paño de ancho: tres arcos de piedras
      const r0 = 0.03 + r * 0.075, r1 = r0 + 0.063, n = 3 + r * 2;
      for (let j = 0; j < n; j++) {
        const a0 = ((j + 0.05) * Math.PI) / n, a1 = ((j + 0.95) * Math.PI) / n, q = (R: number, a: number) => en(cu + R * Math.cos(a), cv + R * Math.sin(a));
        paño('revoque', ['#8d8880', '#7f7a73', '#99938a'][(j + r + (i >> 2)) % 3], q(r0, a0), q(r1, a0), q(r1, a1), q(r0, a1), 0.1, 0.1);
      }
    }
  }
  for (let i = 0; i + 3 < (f.playa?.length ?? 0); i += 4) { const [A, B, C, D] = f.playa!.slice(i, i + 4); paño('revoque', '#55575c', A, B, C, D, 1, 1); }
  for (let i = 0; i + 3 < (f.senda?.length ?? 0); i += 4) { const [A, B, C, D] = f.senda!.slice(i, i + 4); paño('revoque', '#cfcdc4', A, B, C, D, 0.2, 1); }
  if (f.cruz) { // saliente, para que se vea caminando por la vereda
    const l = ladoDe(e, f.cruz[0]), s = f.cruz[1], z = e.piso + 3.5, verde = '#17a34a';
    caja(l, s - 0.06, s + 0.06, 0.2, 1.1, z - 0.15, z + 0.15, verde, 'revoque'); caja(l, s - 0.07, s + 0.07, 0.5, 0.8, z - 0.45, z + 0.45, verde, 'revoque');
    caja(l, s - 0.03, s + 0.03, 0, 0.22, z - 0.04, z + 0.04, OSCURO);
  }
  if (f.frontis) {
    const [k, s, ancho, alto, sale] = f.frontis, l = ladoDe(e, k);
    caja(l, s - ancho / 2, s + ancho / 2, sale - 0.2, sale, alero - 0.1, alero + alto, MIEL);
    caja(l, s - ancho / 2 - 0.15, s + ancho / 2 + 0.15, sale - 0.25, sale + 0.08, alero + alto, alero + alto + 0.14);
  }
  for (const [k, piso] of f.balcon ?? []) {
    const l = ladoDe(e, k), z = e.piso + piso * e.alto, sale = 1.1, L = l.largo;
    caja(l, 0.1, L - 0.1, 0.02, sale, z - 0.18, z, OSCURO);
    for (const y of [0.25, 0.55, 0.9]) caja(l, 0.1, L - 0.1, sale - 0.1, sale - 0.03, z + y, z + y + 0.1, OSCURO);
    const n = Math.max(1, Math.round(L / 1.8)); for (let q = 0; q <= n; q++) { const s = 0.14 + (L - 0.28) * q / n; caja(l, s - 0.05, s + 0.05, sale - 0.12, sale - 0.02, z, z + 1, OSCURO); }
  }
  for (const [k, piso, r] of f.balcon_curvo ?? []) { // cuarto de círculo en un rincón entrante, con baranda fina de caños
    const l = ladoDe(e, k), z = e.piso + piso * e.alto, n = 8, en = (i: number, radio: number, h: number) => l.p(radio * Math.cos((i * Math.PI) / 2 / n), radio * Math.sin((i * Math.PI) / 2 / n), z + h), NEGRO = '#2a2c2e';
    for (let i = 0; i < n; i++) {
      const paso = (r * Math.PI) / 2 / n / MODULO;
      cara('revoque', '#8d887e', [l.p(0, 0, z), en(i, r, 0), en(i + 1, r, 0)], [[0, 0], [1, 0], [1, 1]]); cara('revoque', '#8d887e', [l.p(0, 0, z - 0.2), en(i + 1, r, -0.2), en(i, r, -0.2)], [[0, 0], [1, 0], [1, 1]]);
      paño('madera', NEGRO, en(i + 1, r, -0.2), en(i, r, -0.2), en(i, r, 0), en(i + 1, r, 0), paso, 0.07);
      for (const h of [0.2, 0.42, 0.64, 0.95]) for (const [a, b] of [[i + 1, i], [i, i + 1]]) paño('madera', NEGRO, en(a, r - 0.06, h), en(b, r - 0.06, h), en(b, r - 0.06, h + 0.05), en(a, r - 0.06, h + 0.05), paso, 0.02);
      if (i % 2 === 0) for (const s of [-1, 1]) { const d = s * 0.03 * 8 / r / 1.6; paño('madera', NEGRO, en(i + 0.5 + d, r - 0.05, 0), en(i + 0.5 - d, r - 0.05, 0), en(i + 0.5 - d, r - 0.05, 1), en(i + 0.5 + d, r - 0.05, 1), 0.02, 0.34); }
    }
  }
  const vuela = (k: number) => f.voladizo?.find((q) => q[0] === k);
  /** Listón oscuro entre dos puntos del plano del muro, a `o` metros hacia la calle. */
  const listonDe = (l: Lado, o: number) => (s0: number, z0: number, s1: number, z1: number) => {
    const v = Math.hypot(s1 - s0, z1 - z0), x = (-(z1 - z0) / v) * 0.09, y = ((s1 - s0) / v) * 0.09;
    paño('madera', OSCURO, l.p(s0 - x, o, z0 - y), l.p(s1 - x, o, z1 - y), l.p(s1 + x, o, z1 + y), l.p(s0 + x, o, z0 + y), v / MODULO, 0.06);
  };
  const equis = (liston: ReturnType<typeof listonDe>, c: number, m: number, z0: number, z1: number) => {
    liston(c - m, z0, c + m, z1); liston(c - m, z1, c + m, z0); liston(c - m, z0, c - m, z1); liston(c + m, z0, c + m, z1); liston(c - m, z0, c + m, z0);
  };

  if (f.faja) for (const k of f.faja[1]) { // remate de madera y, si vuela, la de abajo del piso alto
    const l = ladoDe(e, k), vd = vuela(k), o = (vd?.[1] ?? 0) + 0.14, s0 = -(vd?.[2] ?? 0) - 0.02, s1 = l.largo + (vd?.[3] ?? 0) + 0.02;
    const dz = (k % 3) * 0.015; // en las esquinas dos fajas se cruzan: así no quedan en el mismo plano
    caja(l, s0, s1, -0.05, o, alero - 0.4 - dz, alero + 0.18 + dz, f.faja[0]);
    if (vd && f.ochava?.[0] !== k) caja(l, s0, s1, -0.05, o, e.piso + e.alto - 0.32 - dz, e.piso + e.alto + 0.06 + dz, f.faja[0]);
  }
  for (const [k, piso, cada, ancho, alto, antepecho] of [...(f.vanos ?? []), ...deChapa(e)]) { // marco de madera y vidrio, apenas salidos de la pared
    const l = ladoDe(e, k), n = Math.max(1, Math.round(l.largo / cada)), v = vuela(k), o = v && piso ? v[1] : 0, a = Math.min(ancho, l.largo / n - 0.2), z = e.piso + piso * e.alto + antepecho;
    if (a < 0.3 || piso >= e.pisos) continue;
    for (let i = 0; i < n; i++) {
      const c = (i + 0.5) * (l.largo / n), m = a / 2 + 0.09;
      paño('madera', marco, l.p(c - m, o + 0.03, z - 0.09), l.p(c + m, o + 0.03, z - 0.09), l.p(c + m, o + 0.03, z + alto + 0.09), l.p(c - m, o + 0.03, z + alto + 0.09), (2 * m) / MODULO, (alto + 0.18) / PISO);
      hojas(l, c - a / 2, c + a / 2, o + 0.06, z, z + alto);
    }
  }
  if (f.zocalo) for (const k of f.zocalo[1]) { const l = ladoDe(e, k); caja(l, 0, l.largo, -0.04, 0.09, e.fondo, e.piso + f.zocalo[0], f.zocalo[2] ?? '#ffffff', 'piedra'); }
  for (const [x, y, sube] of f.chimeneas ?? []) { // de piedra, con su tapa
    const z = alero + sube, r = 0.32, q = [[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]];
    q.forEach((a, i) => { const b = q[(i + 1) % 4]; paño('piedra', '#ffffff', [...a, alero], [...b, alero], [...b, z], [...a, z], (2 * r) / MODULO, sube / PISO); });
    paño('madera', OSCURO, [x - r, y - r, z], [x + r, y - r, z], [x + r, y + r, z], [x - r, y + r, z], (2 * r) / MODULO, 0.2);
  }
  for (const [k, v, e0, e1] of f.voladizo ?? []) { // donde el piso alto no sigue en otro lado que vuela, se tapa el costado
    if (f.ochava?.[0] === k) continue;
    const l = ladoDe(e, k);
    for (const [s, punta] of [[0, e0], [l.largo, e1]]) if (!punta) paño(e.muro, e.color, l.p(s, 0, e.piso + e.alto), l.p(s, v, e.piso + e.alto), l.p(s, v, alero), l.p(s, 0, alero), v / MODULO, (e.pisos - 1) * e.alto / PISO);
  }
  for (const k of f.cruces ?? []) { // listones en X entre ventana y ventana, en los pisos altos
    const l = ladoDe(e, k), n = Math.max(1, Math.round(l.largo / MODULO)), liston = listonDe(l, (vuela(k)?.[1] ?? 0) + 0.05);
    for (let q = 1; q < e.pisos; q++) for (let i = 0; i <= n; i++) equis(liston, Math.min(Math.max(l.largo * i / n, 0.45), l.largo - 0.45), 0.4, e.piso + q * e.alto + 0.1, e.piso + (q + 1) * e.alto - 0.45);
  }
  for (const [k, c, ancho] of f.celosia ?? []) { // paño calado que tapa una galería
    const l = ladoDe(e, k), o = (vuela(k)?.[1] ?? 0) + 0.08, z0 = e.piso + e.alto + 0.1, z1 = alero - 0.45;
    caja(l, c - ancho / 2, c + ancho / 2, o - 0.1, o, z0, z1, '#e8e4da', 'revoque');
    for (let s = c - ancho / 2 + 0.25; s < c + ancho / 2 - 0.1; s += 0.35) for (let z = z0 + 0.2; z < z1 - 0.15; z += 0.35) caja(l, s - 0.09, s + 0.09, o - 0.015, o + 0.025, z, z + 0.18, OSCURO);
  }
  if (f.pilares) for (const k of f.pilares[1]) {
    const l = ladoDe(e, k), n = Math.max(1, Math.round(l.largo / MODULO));
    for (let i = 0; i <= n; i++) { const s = 0.16 + (l.largo - 0.32) * i / n; caja(l, s - 0.14, s + 0.14, -0.05, 0.14, e.fondo, e.piso + e.alto - 0.2, f.pilares[0], 'revoque'); }
  }
  if (f.ochava) { // ventana arriba entre dos paños en X y vidriera abajo
    const [k, muro, color] = f.ochava, l = ladoDe(e, k), o = vuela(k)?.[1] ?? 0, c = l.largo / 2, liston = listonDe(l, o + 0.05);
    const z = e.piso + e.alto + 0.7, m = Math.min(1, l.largo / 2 - 1.5);
    caja(l, c - m - 0.12, c + m + 0.12, o - 0.05, o + 0.08, z - 0.12, z + 1.42, OSCURO);
    hojas(l, c - m, c + m, o + 0.1, z, z + 1.3);
    for (const s of [-1, 1]) equis(liston, c + s * (m + 0.75), 0.5, z - 0.1, z + 1.4);
    const v = Math.min(2.2, c - 0.6);
    caja(l, c - v - 0.1, c + v + 0.1, o - 0.05, o + 0.06, e.piso, e.piso + 2.3, OSCURO);
    paño('vidriera', '#ffffff', l.p(c - v, o + 0.08, e.piso + 0.1), l.p(c + v, o + 0.08, e.piso + 0.1), l.p(c + v, o + 0.08, e.piso + 2.2), l.p(c - v, o + 0.08, e.piso + 2.2), Math.round(2 * v / MODULO) || 1, 0.75);
    const vd = vuela(k)!; // cierra los costados de abajo, donde sale de la línea de los frentes
    if (vd) for (const [s, t] of [[0, -vd[2]], [l.largo, l.largo + vd[3]]]) paño(muro, color, l.p(s, 0, e.fondo), l.p(t, o, e.fondo), l.p(t, o, e.piso + e.alto), l.p(s, 0, e.piso + e.alto), 0.2, 1);
  }

  for (const k of f.entramado ?? []) { // listones oscuros sobre el revoque, en el plano del muro
    const l = ladoDe(e, k), { largo } = l, n = Math.max(1, Math.round(largo / MODULO)), liston = listonDe(l, (vuela(k)?.[1] ?? 0) + 0.05);
    for (let q = 1; q <= e.pisos; q++) {
      const z = e.piso + q * e.alto; liston(0, z - 0.1, largo, z - 0.1);
      if (q < e.pisos) for (let i = 0; i <= n; i++) { const s = 0.1 + (largo - 0.2) * i / n; liston(s, z, s, z + e.alto - 0.1); if (i < n) { liston(s, z + 0.05, s + 0.65, z + e.alto * 0.27); liston(s + (largo - 0.2) / n, z + 0.05, s + (largo - 0.2) / n - 0.65, z + e.alto * 0.27); } }
    }
  }
  for (const [k, c, ancho, pisos, punta, propio, lados, tono] of (f.torres ?? []) as [number, number, number, number, number, string?, number?, string?][]) {
    const l = ladoDe(e, k), { p } = l, m = ancho / 2, n = lados ?? 4, s = Math.min(Math.max(c, m - 0.3), l.largo - m + 0.3), o1 = 0.35, oc = o1 - m, tope = e.piso + pisos * PISO;
    const t = propio || (e.ultimo ?? e.muro), color = tono ? tono : propio ? '#ffffff' : e.color_ultimo ?? e.color;
    const vert = (radio: number, i: number) => { const g = Math.PI / 2 + Math.PI / n - (i * 2 * Math.PI) / n; return [s + radio * Math.cos(g), oc + radio * Math.sin(g)]; };
    const radio = m / Math.cos(Math.PI / n), largo = 2 * radio * Math.sin(Math.PI / n), alero = (m + 0.45) / Math.cos(Math.PI / n), u = Math.max(1, Math.round(largo / MODULO));
    for (let i = 0; i < n; i++) {
      const [a, b] = vert(radio, i), [x, y] = vert(radio, i + 1);
      for (let z = propio ? 0 : 1; z < pisos; z++) paño(t === 'vidriera' ? t : `${t}-ventana`, color, p(a, b, e.piso + z * PISO), p(x, y, e.piso + z * PISO), p(x, y, e.piso + (z + 1) * PISO), p(a, b, e.piso + (z + 1) * PISO), u, 1);
      const [a1, b1] = vert(alero, i), [x1, y1] = vert(alero, i + 1), A = p(a1, b1, tope - 0.15), B = p(x1, y1, tope - 0.15), falda = Math.hypot(m + 0.45, punta) / MODULO;
      cara(e.techo, e.tinte, [A, B, p(s, oc, tope + punta)], [[0, 0], [largo / MODULO, 0], [largo / 2 / MODULO, falda]]);
      paño('madera', marron, [A[0], A[1], A[2] - 0.22], [B[0], B[1], B[2] - 0.22], B, A, largo / MODULO, 0.08);
    }
    paño('madera', marron, p(s - m, o1, e.piso + PISO), p(s + m, o1, e.piso + PISO), p(s + m, 0, e.piso + PISO), p(s - m, 0, e.piso + PISO), ancho / MODULO, 0.12);
  }
  if (f.reloj) { // esfera blanca de doce lados con dos agujas, apenas salida de la torre
    const [k, s, h, r = 0.85] = f.reloj, l = ladoDe(e, k), z = e.piso + h;
    const q = (rad: number, ang: number, o: number) => l.p(s + Math.cos(ang) * rad, o, z + Math.sin(ang) * rad);
    for (let i = 0; i < 12; i++) for (const [rad, o, color] of [[r + 0.12, 0.39, '#3a302a'], [r, 0.4, '#ffffff']] as const)
      cara('revoque', color, [l.p(s, o, z), q(rad, (i * Math.PI) / 6, o), q(rad, ((i + 1) * Math.PI) / 6, o)], [[0, 0], [0.3, 0], [0.3, 0.3]]);
    paño('madera', '#1c1a18', l.p(s - 0.05, 0.42, z), l.p(s + 0.05, 0.42, z), l.p(s + 0.05, 0.42, z + r * 0.85), l.p(s - 0.05, 0.42, z + r * 0.85), 0.1, 0.3);
    paño('madera', '#1c1a18', l.p(s, 0.43, z - 0.05), l.p(s + r * 0.59, 0.43, z - 0.05), l.p(s + r * 0.59, 0.43, z + 0.06), l.p(s, 0.43, z + 0.06), 0.2, 0.05);
  }
  for (const [x, y, z] of f.mastil ?? []) { // mástil y bandera argentina
    const palo = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: string, t: string) => {
      for (const [a, b] of [[[x0, y0], [x1, y0]], [[x1, y0], [x1, y1]], [[x1, y1], [x0, y1]], [[x0, y1], [x0, y0]]]) paño(t, c, [a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1], 0.1, (z1 - z0) / 3);
    };
    palo(x - 0.06, x + 0.06, y - 0.06, y + 0.06, z, z + 7, '#d8dadc', 'chapa');
    for (const [q, c] of [[0, '#75aadb'], [1, '#f4f4f4'], [2, '#75aadb']] as [number, string][]) palo(x + 0.06, x + 1.66, y - 0.015, y + 0.015, z + 6.65 - q * 0.33, z + 6.98 - q * 0.33, c, 'revoque');
  }
  if (f.portico) { // pórtico de vigas a la vista
    const [[x0, y0, z0], [x1, y1, z1]] = f.portico, alto = 5.2, z = Math.max(z0, z1), mx = (x0 + x1) / 2, my = (y0 + y1) / 2, L = Math.hypot(x1 - x0, y1 - y0), nx = (y1 - y0) / L * 0.14, ny = -(x1 - x0) / L * 0.14;
    const viga = (a: number[], b: number[], g: number) => {
      for (const s of [-1, 1]) paño('madera', '#9a6038', [a[0] + nx * s, a[1] + ny * s, a[2] - g], [b[0] + nx * s, b[1] + ny * s, b[2] - g], [b[0] + nx * s, b[1] + ny * s, b[2]], [a[0] + nx * s, a[1] + ny * s, a[2]], L / MODULO, 0.1);
      paño('madera', '#9a6038', [a[0] - nx, a[1] - ny, a[2]], [b[0] - nx, b[1] - ny, b[2]], [b[0] + nx, b[1] + ny, b[2]], [a[0] + nx, a[1] + ny, a[2]], L / MODULO, 0.1);
    };
    const A = [x0, y0, z + alto], B = [x1, y1, z + alto], C = [mx, my, z + alto + L * 0.45];
    for (const [p, zz] of [[A, z0], [B, z1]] as [number[], number][]) { viga([p[0] - 0.01, p[1], p[2]], [p[0] + 0.01, p[1], p[2]], p[2] - zz); paño('madera', '#9a6038', [p[0] - nx, p[1] - ny, zz], [p[0] + nx, p[1] + ny, zz], [p[0] + nx, p[1] + ny, p[2]], [p[0] - nx, p[1] - ny, p[2]], 0.1, 2); paño('madera', '#9a6038', [p[0] - ny, p[1] + nx, zz], [p[0] + ny, p[1] - nx, zz], [p[0] + ny, p[1] - nx, p[2]], [p[0] - ny, p[1] + nx, p[2]], 0.1, 2); }
    viga(A, B, 0.3); viga(A, C, 0.3); viga(C, B, 0.3); viga([mx - 0.1 * (x1 - x0) / L, my - 0.1 * (y1 - y0) / L, C[2]], [mx + 0.1 * (x1 - x0) / L, my + 0.1 * (y1 - y0) / L, C[2]], C[2] - A[2]);
  }
  for (const tramo of f.cerco ?? []) for (let i = 0; i + 1 < tramo.length; i++) { // muro bajo de piedra y reja negra
    const [x0, y0, z0] = tramo[i], [x1, y1, z1] = tramo[i + 1], largo = Math.hypot(x1 - x0, y1 - y0), x = (x1 - x0) / largo, y = (y1 - y0) / largo, z = (z0 + z1) / 2;
    const l: Lado = { a: [x0, y0], largo, p: (s, o, h) => [x0 + x * s + y * o, y0 + y * s - x * o, h] };
    caja(l, 0, largo, -0.17, 0.17, Math.min(z0, z1) - 0.3, z + 0.6, '#ffffff', 'piedra');
    for (const h of [0.72, 1.45]) caja(l, 0, largo, -0.025, 0.025, z + h, z + h + 0.06, '#26282b');
    for (let s = 0.2; s < largo; s += 0.4) caja(l, s - 0.02, s + 0.02, -0.02, 0.02, z + 0.6, z + 1.6, '#26282b');
  }
}

/** Fondo, letras, filete, tipografía y alto de los carteles: cada comercio toma siempre el mismo, según su nombre. */
const ESTILOS: [string, string, string, string, number][] = [
  ['#5b3b22', '#f4dfb4', '#d9b77c', 'bold 38px Georgia, serif', 0.5], ['#1f4a37', '#f2ead2', '#cbb676', 'bold 36px "Trebuchet MS", sans-serif', 0.58],
  ['#efe6cf', '#4a2c18', '#8a5a34', 'italic bold 40px Georgia, serif', 0.62], ['#223b5e', '#ffffff', '#c9d6e8', 'bold 36px Arial, sans-serif', 0.46],
  ['#6e2a24', '#f7e7c4', '#e0b870', 'bold 38px "Times New Roman", serif', 0.56], ['#26282a', '#e9c46a', '#8d7a3f', 'bold 34px Verdana, sans-serif', 0.5],
  ['#c08a4a', '#2c1c0e', '#6b4526', 'bold 40px "Trebuchet MS", sans-serif', 0.66],
];
export function estiloCartel(nombre: string) {
  let h = 0; for (let i = 0; i < nombre.length; i++) h = (h * 31 + nombre.charCodeAt(i)) >>> 0;
  return ESTILOS[h % ESTILOS.length];
}

/** El borde del alero delante de un punto de un lado: cuánto sale y hasta qué altura baja su cenefa. Nada si ahí no hay. */
function delAlero(e: Edificio, k: number, s: number): [number, number] | null {
  const l = ladoDe(e, k), [x, y] = l.p(1, 0, 0), dx = x - l.a[0], dy = y - l.a[1], f = e.filo, arriba = e.piso + e.pisos * e.alto - 0.16;
  for (let i = 0; i < f.length; i += 6) {
    const en = (j: number) => { const u = f[i + j] - l.a[0], v = f[i + j + 1] - l.a[1]; return [u * dx + v * dy, u * dy - v * dx]; }, A = en(0), B = en(3);
    if (Math.abs(A[1] - B[1]) < 0.05 && A[1] > 0.1 && A[1] < 1.5 && Math.min(A[0], B[0]) < s && Math.max(A[0], B[0]) > s) return [A[1], arriba + Math.min(f[i + 2], f[i + 5])];
  }
  return null;
}

/** Lo que sobresale de un lado a la altura de los carteles: centro, ancho y cuánto sale cada hastial o torre. */
function cuerposDeArriba(e: Edificio, k: number): [number, number, number][] {
  const d = e.detalle!, { largo } = ladoDe(e, k);
  return [...(d.hastiales ?? []).filter((q) => q[0] === k && q[3] <= 1).map((q): [number, number, number] => [q[1], q[2], 0.4]),
    ...(d.torres ?? []).filter((q) => q[0] === k).map((q): [number, number, number] => [q[1] as number, q[2] as number, 0.45]),
    ...(d.frentes ?? []).filter((q) => q.lado === k && q.hastial && q.hastial.desde <= 1).map((q): [number, number, number] => [q.en ?? largo / 2, q.hastial!.ancho, (q.hastial!.vuelo ?? 0.5) + 0.05])];
}

/**
 * Dónde va el cartel de un comercio: ancho, alto, base, centro a lo largo del lado y cuánto sale. Casi todo el paño, con la base cerca de 2,6 m
 * sobre el piso (medidas a ojo de las fotos), siempre por delante de la galería o el balcón y sin pasar el alero ni una abertura del piso alto.
 */
export function lugarCartel(e: Edificio, k: number, centro: number | undefined, tablero: Detalle['frontis'] | null, altura: number, texto: number): [number, number, number, number, number] {
  const d = e.detalle!, { largo, a, p } = ladoDe(e, k), medio = (c: number, w: number) => Math.min(Math.max(c, w / 2), largo - w / 2);
  if (tablero) {
    const w = Math.min(tablero[2] - 0.4, Math.min(512, texto) / 64 * (tablero[3] - 0.2)), h = (w * 64) / Math.min(512, texto);
    return [w, h, e.piso + e.pisos * e.alto + (tablero[3] - h) / 2 - 0.05, medio(tablero[1], w), tablero[4] + 0.04];
  }
  const porche = d.porches?.find((q) => q[0] === k), galeria = d.galeria?.find((q) => q[0] === k)?.[1], vuela = d.voladizo?.find((q) => q[0] === k)?.[1] ?? 0;
  const ochava = d.ochava?.[0] === k, bajo = !!d.faja && vuela > 0 && !ochava, balcon = d.balcon?.some((q) => q[0] === k && q[1] === 1);
  const h = bajo ? 0.4 : Math.max(0.5, altura + 0.05), solo = e.pisos === 1 ? d.hastiales?.filter((q) => q[0] === k) : undefined, c = centro ?? porche?.[1] ?? (solo?.length === 1 ? solo[0][1] : largo / 2); // en una planta baja con un hastial, centrado en él
  const otros = (d.carteles ?? []).filter((q) => q[0] === k && q[1] !== centro).map((q) => q[1]); if (centro !== undefined && d.cartel?.[0] === k) otros.push(largo / 2);
  const libre = Math.min(Infinity, ...otros.map((q) => Math.abs(q - c))) - 0.3, justo = (Math.min(512, texto) / 64) * h; // hasta el cartel de al lado
  const w = Math.max(0.6, Math.min(largo - 0.3, porche ? porche[2] + 0.3 : Infinity, 8 * h, Math.max(1.2, libre), Math.max(justo, 2 * Math.min(c, largo - c) - 0.3)));
  const o = porche ? porche[3] + 0.18 : galeria !== undefined ? galeria + 0.14 : balcon ? 1.16 : bajo ? 0.22 : (ochava ? vuela : 0) + 0.14;
  if (bajo) return [w, h, e.piso + 2.14, medio(c, w), o];
  if (porche) return [w, h, e.piso + 2.42, medio(c, w), o];
  if (galeria !== undefined) return [w, h, e.piso + 2.5, medio(c, w), o]; // apoyado en el borde de la galería
  if (balcon || ochava) return [w, h, e.piso + 2.6, medio(c, w), o]; // el del balcón, sobre su canto
  // En un solo piso el alero baja delante de la pared, salvo donde termina en punta; en los demás, hasta el antepecho de arriba
  const [x, y] = p(largo, 0, 0), punta = e.cierre.some((_, i) => i % 9 === 0 && [0, 3, 6].every((j) => Math.abs((e.cierre[i + j] - a[0]) * (y - a[1]) - (e.cierre[i + j + 1] - a[1]) * (x - a[0])) < 0.1 * largo));
  const puertas = d.vanos?.some((q) => q[0] === k && q[1] === 1 && q[5] < 0.5), tope = vuela ? e.alto - 0.05 : e.pisos > 1 ? e.alto + (puertas ? 0 : 0.55) : punta ? Infinity : e.alto - 0.2;
  const hAca = Math.min(h, Math.max(0.5, tope - 2.6)); // en una pared baja, más angosto antes que más abajo
  const z = e.piso + Math.min(2.65, tope - hAca), alero = [0, -0.4, 0.4].map((u) => delAlero(e, k, medio(c, w) + u * w)).filter((q) => q !== null).sort((q, r) => r[0] - q[0])[0];
  const cuerpo = Math.max(0, ...cuerposDeArriba(e, k).filter(([s, ancho]) => Math.abs(s - medio(c, w)) < (w + ancho) / 2).map((q) => q[2])); // delante del cuerpo que sobresale
  return [w, hAca, z, medio(c, w), Math.max(alero && alero[1] < z + hAca ? alero[0] + 0.08 : o, cuerpo ? cuerpo + 0.1 : 0)]; // si el alero lo taparía, cuelga de su borde

}

/** Carteles de madera con el nombre del comercio: una sola imagen y una sola pasada por cuadrado. */
function armarCarteles(d: DatosEdificios): T.Mesh | null {
  const con = d.edificios.flatMap((e) => [
    ...(e.detalle?.cartel ? [{ e, k: e.detalle.cartel[0], nombre: e.detalle.cartel[1], centro: undefined as number | undefined, fondo: '' }] : []),
    ...(e.detalle?.frontis ? [{ e, k: e.detalle.frontis[0], nombre: e.detalle.frontis[5], centro: e.detalle.frontis[1], fondo: '', tablero: e.detalle.frontis }] : []),
    ...(e.detalle?.carteles ?? []).map(([k, centro, nombre, fondo]) => ({ e, k, nombre, centro: centro as number | undefined, fondo })),
  ]);
  const goticos = d.edificios.flatMap((e) => (e.detalle?.frente_ochava?.cartel && e.detalle.frente_ochava.balcon ? [{ e, f: e.detalle.frente_ochava, nombre: e.detalle.frente_ochava.cartel }] : []));
  const letreros = d.edificios.flatMap((e) => [e.detalle?.frente_ochava, ...(e.detalle?.frentes ?? [])].flatMap((f) => (f?.letrero?.texto ? [{ e, lado: f.lado, en: f.en, q: f.letrero }] : [])));
  if (!(con.length + goticos.length + letreros.length) || typeof document === 'undefined') return null;
  const ancho = 512, alto = 64, lienzo = document.createElement('canvas'), x = lienzo.getContext('2d')!, pos: number[] = [], uv: number[] = [], [ox, oy] = d.origen;
  lienzo.width = ancho; lienzo.height = alto * (con.length + 2 * (goticos.length + letreros.length)); // los de una ochava, de doble alto
  x.textAlign = 'center'; x.textBaseline = 'middle';
  con.forEach((q, i) => {
    const { e, k, nombre, centro, fondo } = q, tablero = 'tablero' in q ? q.tablero : null;
    const l = ladoDe(e, k), y = i * alto;
    const [base, letra, filete, fuente, altura] = estiloCartel(nombre);
    x.fillStyle = fondo || base; x.fillRect(0, y, ancho, alto); x.font = fuente;
    const [w, h, z, m, o] = lugarCartel(e, k, centro, tablero, altura, x.measureText(nombre).width + 40), usa = Math.min(ancho, (alto * w) / h), a = (ancho - usa) / 2;
    x.strokeStyle = fondo ? '#ffffff' : filete; x.lineWidth = 3; x.strokeRect(a + 4, y + 5, usa - 8, alto - 10); x.fillStyle = fondo ? '#ffffff' : letra; x.fillText(nombre, ancho / 2, y + alto / 2 + 2, usa - 28);
    const A = l.p(m - w / 2, o, z), B = l.p(m + w / 2, o, z), u0 = a / ancho, u1 = (a + usa) / ancho, v0 = 1 - (y + alto) / lienzo.height, v1 = 1 - y / lienzo.height;
    for (const [q, u, v] of [[A, u0, v0], [B, u1, v0], [B, u1, v1], [A, u0, v0], [B, u1, v1], [A, u0, v1]] as [number[], number, number][]) { pos.push(q[0] + ox, z + (v === v1 ? h : 0), -q[1] - oy); uv.push(u, v); }
  });
  goticos.forEach(({ e, f, nombre }, i) => { // el del balcón de una ochava: letras claras de aire gótico sobre madera negra
    const { l, medio, cartel: c } = medidas(e, f), y = alto * (con.length + 2 * i), H = 2 * alto, w = c.ancho - 0.08, h = c.alto - 0.08, usa = Math.min(ancho, (H * w) / h), a = (ancho - usa) / 2, z = c.z + 0.04;
    x.fillStyle = '#17181a'; x.fillRect(0, y, ancho, H); x.strokeStyle = x.fillStyle = '#f2efe6'; x.lineWidth = 2; x.strokeRect(a + 6, y + 6, usa - 12, H - 12); x.lineWidth = 1;
    if (hayGotica(nombre)) escribirGotica(x, nombre, ancho / 2, y + H / 2, H * 0.66); else { x.font = 'bold 76px Georgia, serif'; x.fillText(nombre, ancho / 2, y + H / 2 + 4, usa - 40); }
    const A = l.p(medio - w / 2, c.o, z), B = l.p(medio + w / 2, c.o, z), u0 = a / ancho, u1 = (a + usa) / ancho, v0 = 1 - (y + H) / lienzo.height, v1 = 1 - y / lienzo.height;
    for (const [q, u, v] of [[A, u0, v0], [B, u1, v0], [B, u1, v1], [A, u0, v0], [B, u1, v1], [A, u0, v1]] as [number[], number, number][]) { pos.push(q[0] + ox, z + (v === v1 ? h : 0), -q[1] - oy); uv.push(u, v); }
  });
  letreros.forEach(({ e, lado, en, q }, i) => { // el de un local en la ochava, sobre su tablero (ochava.ts)
    const l = ladoDe(e, lado), c = en ?? l.largo / 2, y = alto * (con.length + 2 * (goticos.length + i)), H = 2 * alto, w = q.ancho - 0.12, h = q.alto - 0.12, usa = Math.min(ancho, (H * w) / h), hace = (usa * h) / w, a = (ancho - usa) / 2, z = e.piso + q.z + 0.06;
    x.fillStyle = q.fondo; x.fillRect(0, y, ancho, H); x.save(); x.translate(ancho / 2, y + H / 2); x.scale(1, H / hace); // si es muy apaisado, se dibuja estirado y al ponerlo vuelve a su forma
    x.fillStyle = q.letra; let t = hace * 0.62; x.font = `bold ${t}px Georgia, serif`; const mide = x.measureText(q.texto!).width; if (mide > usa * 0.9) { t *= (usa * 0.9) / mide; x.font = `bold ${t}px Georgia, serif`; }
    x.fillText(q.texto!, 0, t * 0.05); x.restore();
    const A = l.p(c - w / 2, q.o + 0.015, z), B = l.p(c + w / 2, q.o + 0.015, z), u0 = a / ancho, u1 = (a + usa) / ancho, v0 = 1 - (y + H) / lienzo.height, v1 = 1 - y / lienzo.height;
    for (const [r, u, v] of [[A, u0, v0], [B, u1, v0], [B, u1, v1], [A, u0, v0], [B, u1, v1], [A, u0, v1]] as [number[], number, number][]) { pos.push(r[0] + ox, z + (v === v1 ? h : 0), -r[1] - oy); uv.push(u, v); }
  });
  const map = new T.CanvasTexture(lienzo); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  const m = new T.Mesh(g, new T.MeshLambertMaterial({ map, side: T.DoubleSide })); m.name = 'carteles'; m.receiveShadow = true;
  return m;
}

/** Un material por textura, compartido por todos los cuadrados. */
export class MaterialesEdificios {
  private hechos = new Map<string, T.Material>();
  private cargador = new T.TextureLoader();
  constructor(private catalogo: CatalogoEdificios, private version: string) {}
  de(nombre: string) {
    let m = this.hechos.get(nombre);
    if (!m) {
      const c = this.catalogo, url = (archivo: string) => `./texturas/edificios/${archivo}?v=${this.version}`, simple = c.texturas[nombre], nuevo = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
      this.hechos.set(nombre, (m = nuevo));
      const abre = nombre === 'vidriera' ? c.aberturas?.vidriera : nombre.endsWith('-ventana') ? c.aberturas?.ventana : undefined, foto = c.fotos?.[nombre === 'vidriera' ? 'piedra' : nombre.replace('-ventana', '')];
      if (foto) darFoto(nuevo, url, simple, foto, abre?.archivo);
      else {
        const map = nuevo.map = this.cargador.load(url(simple));
        map.wrapS = map.wrapT = T.RepeatWrapping; map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
      }
      if (/vidriera|ventana/.test(nombre)) darVidrio(m);
      darVariantes(m, nombre);
      const n = foto ? foto.relieve && (abre?.relieve ?? foto.relieve) : c.relieves?.[nombre]; if (n) darRelieve(nuevo, url(n));
    }
    return m;
  }
}

/** Edificios de un cuadrado (ver chunks.ts). */
export class Edificios {
  readonly grupo = new T.Group();
  private cajas: { e: Edificio; x0: number; y0: number; x1: number; y1: number }[];
  private carteles: T.Mesh | null;
  private limite: { x0: number; y0: number; x1: number; y1: number };
  constructor(private d: DatosEdificios, materiales: MaterialesEdificios) {
    const visibles = d.edificios.every((e) => dibujado(e.id)) ? d : { ...d, edificios: d.edificios.filter((e) => dibujado(e.id)) };
    for (const [nombre, l] of armarCaras(visibles)) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(l.pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(l.uv, 2));
      g.setAttribute('color', new T.Float32BufferAttribute(l.col, 3)); g.computeVertexNormals();
      const m = new T.Mesh(g, materiales.de(nombre));
      m.castShadow = m.receiveShadow = true; m.name = nombre; this.grupo.add(m);
      const basico = l.basico!;
      if (basico < l.pos.length / 3) m.onBeforeRender = () => g.setDrawRange(0, EXTRAS.ver ? Infinity : basico);
    }
    this.carteles = armarCarteles(visibles); if (this.carteles) this.grupo.add(this.carteles);
    this.cajas = d.edificios.filter((e) => !ABIERTOS.has(e.id)).map((e) => ({ e, ...cajaDe(e.anillos[0]) }));
    this.limite = cajaDe(this.cajas.flatMap((c) => [c.x0, c.y0, c.x1, c.y1]));
  }
  /** Edificio que ocupa un punto, con `margen` metros de aire alrededor. */
  en(x: number, z: number, margen = 0): Edificio | null {
    const px = x - this.d.origen[0], py = -z - this.d.origen[1], { x0, y0, x1, y1 } = this.limite;
    if (px < x0 - margen || px > x1 + margen || py < y0 - margen || py > y1 + margen) return null;
    const adentro = (c: { x0: number; y0: number; x1: number; y1: number }) => px > c.x0 - margen && px < c.x1 + margen && py > c.y0 - margen && py < c.y1 + margen;
    const puntos = margen ? [[margen, 0], [-margen, 0], [0, margen], [0, -margen]] : [[0, 0]];
    for (const c of this.cajas) if (adentro(c) && puntos.some(([a, b]) => dentroDe(c.e.anillos, px + a, py + b))) return c.e;
    return null;
  }
  soltar() {
    for (const m of this.grupo.children) (m as T.Mesh).geometry.dispose();
    const m = this.carteles?.material as T.MeshLambertMaterial | undefined; m?.map?.dispose(); m?.dispose();
  }
}
