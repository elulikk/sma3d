import * as T from 'three';
import { Piezas } from './piezas';
import { azarDe } from './suelos';
import type { MaterialesEdificios } from './edificios';
import { GENDARMERIA, cartelesGendarmeria, gendarmeria } from './gendarmeria';
import { CARDON, cardon, cartelesCardon } from './cardon';
import { plazaCentro } from './plazaCentro';
import { ENTRADA } from './plazaSanMartin';
import { ELORDI, cartelesElordi, elordi } from './elordi';
import { CAUPOLICAN, cartelesCaupolican, caupolican } from './caupolican';
import { MAMUSCHKA, cartelesMamuschka, mamuschka } from './mamuschka';
import { CUADRA, cartelesCuadra779, cuadra779 } from './cuadra779';
import { cuadra779enfrente, pintadaArteMapuche } from './cuadra779enfrente';
import { cartelesCuadra779b, cuadra779b } from './cuadra779b';
import { cartelesCuadra779c, cuadra779c } from './cuadra779c';
import { cartelesCuadra779d, cuadra779d } from './cuadra779d';
import { SPIRIT, cartelesSpirit, spirit } from './spirit';
import { JUMBO, cartelesJumbo, jumbo } from './jumbo';
import { CASO, caso, cartelesCaso } from './caso';
import { GALERIA, cartelesGaleria, galeria } from './galeria';
import { DECO, cartelesDeco, deco } from './deco';
import { COMISARIA, cartelesComisaria, comisaria } from './comisaria';
import { PISOS_TEATRO, TEATRO, cartelesTeatro, teatro } from './teatro';
import { conFotos } from './maqueta';
import { ANONIMA, MANZANA, PLAYA as PLAYA_ANONIMA, anonima, cartelesAnonima } from './anonima';
import { CANCHAS, LACAR, cartelesLacar, lacar } from './lacar';
import { REGIONAL, cartelesRegional, regional } from './regional';
import { TRAVESIA, cartelesTravesia, travesia } from './travesia';
import { BPN, bpn, cartelesBpn } from './bpn';
import { ESCUELA, cartelesEscuela, escuela } from './escuela';
import { PARQUES, VEREDA, parques } from './parques';
import { SUELO_PROPIO, VIEJA_DELI, cartelesViejaDeli, viejaDeli } from './viejadeli';
import { SUBIDA, subida } from './subida';
import { casasSubida, frenteDe, CASAS, ZONAS } from './casasSubida';
import { SUELO_TERMINAL, TERMINAL, terminal } from './terminal';
import { BUNKER, bunker, cartelesBunker } from './bunker';
import { VIABON, cartelesViabon, viabon } from './viabon';
import { PAMPERO, cartelesPampero, pampero } from './pampero';
import { ENFRENTE, PATIOS_ENFRENTE, enfrente } from './enfrente';
import { HOSPITAL, PISOS, cartelesHospital, hospital, tendido } from './hospital';
import { CONTORNOS_PASEO, COSTANERA_PASEO, PLAZA_LETRAS, costanera, miradorLetras, pisoCostanera, pisoLetras } from './costanera';
import { AGUA, EXPLANADA, MUELLE, cartelesMuelle, explanada, muelle } from './muelle';
import { CALBUCO, calbuco, pisosCalbuco } from './calbuco';
import { PLAYAS } from './isla';
import { PARROQUIA, cartelesParroquia, parroquia } from './parroquia';
import { vecinosDrury } from './drury';
import { PLAYON, TRASTIENDA, cartelGomeria, gomeria } from './gomeria';
import { ROJO, cartelesRojo, rojo } from './rojo';
import { TIENDA, cartelesTienda, tienda } from './tienda';
import { PLAYA, YPF, cartelesYpf, ypf } from './ypf';

// Cosas sueltas que el catálogo de edificios no puede representar: las letras del muelle, las torres de escalada y los techos de surtidores.
// Cada una tiene su punto (este, norte) y hacia qué rumbo mira; adentro x corre a la derecha del que la mira de frente y +z va hacia él.
// Todo sale en `pintado` (el color va en cada vértice): un dibujo lo grueso y otro lo fino, que en Papa y de lejos no se muestra.

export type Punto = [number, number];
export interface Lugar { en: Punto; frente: number }
/** Un techo de surtidores del mapa (herramientas/estaciones.py): planta y claraboya van en metros del lugar, (x, z) seguidos. */
export interface Estacion extends Lugar { id: string; planta: number[]; claraboya: number[]; marca: string; muro: 'piedra' | 'blanco' }
/** Altura del terreno en un punto del lugar, medida desde su origen. */
export type Suelo = (x: number, z: number) => number;

// Fotos de calle de Mapillary (febrero de 2025) y una de Wikimedia Commons (2022), solo miradas. Las posiciones salen de cruzar dos fotos: ±5 m.
/** Letras "San Martín de los Andes" en la costanera, de madera clara, de espaldas al lago. */
export const LETRAS: Lugar = { en: [-480, -388], frente: 40 };
/** Torres de escalada de Eco Aventura, con su quiosco y el cerco con carteles sobre Miguel A. Camino. */
export const TORRES: Lugar = { en: [-483, -342], frente: 235 };
export const QUIOSCO = { x: 3, z: 11.3, ancho: 3.4, fondo: 2.4 };

const giroDe = (frente: number) => Math.PI - (frente * Math.PI) / 180;
/** Punto (x, z) de un lugar → (este, norte). */
export function aMundo({ en, frente }: Lugar, x: number, z: number): Punto {
  const g = giroDe(frente), c = Math.cos(g), s = Math.sin(g);
  return [en[0] + x * c + z * s, en[1] + x * s - z * c];
}

export interface Obra { gruesa: Piezas; fina: Piezas }
const obra = (): Obra => ({ gruesa: new Piezas(), fina: new Piezas() });
const caja = (p: Piezas, color: number, ancho: number, alto: number, fondo: number, x: number, y: number, z: number, giro = 0) =>
  p.suma('pintado', new T.BoxGeometry(ancho, alto, fondo).rotateY(giro).translate(x, y + alto / 2, z), color);
/** Barra de sección cuadrada entre dos puntos. */
function barra(p: Piezas, color: number, a: T.Vector3Tuple, b: T.Vector3Tuple, grosor: number) {
  const va = new T.Vector3(...a), d = new T.Vector3(...b).sub(va), largo = d.length();
  p.suma('pintado', new T.BoxGeometry(grosor, largo, grosor).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())).translate(...va.addScaledVector(d, largo / 2).toArray()), color);
}

// ---------- letras ----------
const ALTA = 1.45, BAJA = 1.08, TRAZO = 0.25, HONDO = 0.14, ENTRE = 0.08;
type Trazo = [number, number][] | { cx: number; cy: number; rx: number; ry: number; s: number; de: number; a: number };
const rect = (x: number, y: number, w: number, h: number): Trazo => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
/** Un trazo en diagonal: el pie en x0 y la punta en x1, con el ancho medido en horizontal. */
const sesgo = (x0: number, y0: number, x1: number, y1: number, s: number): Trazo => [[x0, y0], [x0 + s, y0], [x1 + s, y1], [x1, y1]];
const arco = (cx: number, cy: number, rx: number, ry: number, s: number, de = 0, a = 360): Trazo => ({ cx, cy, rx, ry, s, de, a });

/** Cada letra con su ancho y sus trazos. `x` es la altura de las minúsculas, `c` la de las mayúsculas y `s` el grosor. */
function letra(l: string, c: number, x: number, s: number): [number, Trazo[]] {
  const ese = (w: number, h: number): Trazo[] => { // dos arcos que comparten el trazo del medio
    const r = (h / 2 + s / 2) / 2; return [arco(w / 2, h - r, w / 2, r, s, 20, 270), arco(w / 2, r, w / 2, r, s, -160, 90)];
  };
  const palo = (x0: number, h: number) => rect(x0, 0, s, h);
  const panza = (w: number) => arco(w / 2, x / 2, w / 2, x / 2, s);
  switch (l) {
    case 'S': return [0.82, ese(0.82, c)];
    case 's': return [0.64 * x / BAJA, ese(0.64 * x / BAJA, x)];
    case 'a': return [0.74, [palo(0.74 - s, x - 0.37), arco(0.37, x - 0.37, 0.37, 0.37, s, 0, 165), arco(0.37, 0.34, 0.37, 0.34, s * 0.85)]];
    case 'n': return [0.74, [palo(0, x), palo(0.74 - s, x - 0.37), arco(0.37, x - 0.37, 0.37, 0.37, s, 0, 180)]];
    case 'M': { const w = 1.16, y = c * 0.3; return [w, [palo(0, c), palo(w - s, c), sesgo(w / 2 - s * 0.55, y, 0, c, s * 1.1), sesgo(w / 2 - s * 0.55, y, w - s * 1.1, c, s * 1.1)]]; }
    case 'A': { const w = 1.08, m = w / 2 - s * 0.6; return [w, [sesgo(0, 0, m, c, s * 1.2), sesgo(w - s * 1.2, 0, m, c, s * 1.2), rect(0.27, c * 0.24, w - 0.54, s * 0.75)]]; }
    case 'r': return [0.52, [palo(0, x), arco(0.34, x - 0.34, 0.34, 0.34, s, 50, 180)]];
    case 't': return [0.5, [rect(0.04, 0.2, s, c * 0.9 - 0.2), rect(0, x - s * 0.75, 0.5, s * 0.75), arco(0.34, 0.3, 0.3, 0.3, s, 180, 290)]];
    case 'í': return [s, [palo(0, x), sesgo(0, x + 0.1, 0.13, c, s * 0.8)]];
    case 'o': { const w = 0.74 * x / BAJA; return [w, [panza(w)]]; }
    case 'd': { const w = 0.76 * x / BAJA; return [w, [panza(w), palo(w - s, c)]]; }
    case 'e': { const w = 0.74 * x / BAJA; return [w, [arco(w / 2, x / 2, w / 2, x / 2, s, 0, 320), rect(s * 0.6, x / 2 - s * 0.35, w - s * 0.75, s * 0.7)]]; }
    default: return [s, [palo(0, c)]]; // 'l'
  }
}

function forma(t: Trazo, curvas: number) {
  if (Array.isArray(t)) return new T.ExtrudeGeometry(new T.Shape(t.map(([x, y]) => new T.Vector2(x, y))), { depth: HONDO, bevelEnabled: false });
  const { cx, cy, rx, ry, s, de, a } = t, n = Math.max(3, Math.ceil((curvas * (a - de)) / 180));
  const vuelta = (rx_: number, ry_: number) => Array.from({ length: n + 1 }, (_, i) => { const g = T.MathUtils.degToRad(de + ((a - de) * i) / n); return new T.Vector2(cx + Math.cos(g) * rx_, cy + Math.sin(g) * ry_); });
  const s_ = new T.Shape(), fuera = vuelta(rx, ry), dentro = vuelta(rx - s, ry - s);
  if (a - de >= 360) { s_.setFromPoints(fuera.slice(0, -1)); s_.holes.push(new T.Path(dentro.slice(0, -1))); }
  else s_.setFromPoints([...fuera, ...dentro.reverse()]);
  return new T.ExtrudeGeometry(s_, { depth: HONDO, bevelEnabled: false });
}

/** El renglón, de izquierda a derecha, con "de" sobre "los". `y` es el pie de cada renglón dentro de la letra. */
export function renglon(): { letras: { l: string; x: number; y: number; c: number; baja: number; s: number }[]; largo: number } {
  const letras: { l: string; x: number; y: number; c: number; baja: number; s: number }[] = [];
  const palabra = (texto: string, desde: number, y: number, k: number, s: number) => {
    let u = desde;
    for (const l of texto) { letras.push({ l, x: u, y, c: ALTA * k, baja: BAJA * k, s }); u += letra(l, ALTA * k, BAJA * k, s)[0] + ENTRE * k; }
    return u - ENTRE * k;
  };
  let x = palabra('San', 0, 0, 1, TRAZO) + ENTRE;
  x = palabra('Martín', x, 0, 1, TRAZO) + ENTRE * 2;
  const k = 0.52, fino = TRAZO * 0.56, medir = (t: string) => [...t].reduce((n, l) => n + letra(l, ALTA * k, BAJA * k, fino)[0] + ENTRE * k, -ENTRE * k);
  const bloque = Math.max(medir('de'), medir('los'));
  palabra('de', x + (bloque - medir('de')) / 2, 0.73, k, fino); palabra('los', x + (bloque - medir('los')) / 2, 0, k, fino);
  x = palabra('Andes', x + bloque + ENTRE * 2, 0, 1, TRAZO);
  return { letras, largo: x };
}

/** Las letras, centradas en el origen, cada una apoyada en su pedazo de piso. `curvas`: tramos por media vuelta. */
export function letras(suelo: Suelo, curvas: number): Piezas {
  const p = new Piezas(), { letras: l, largo } = renglon();
  for (const q of l) {
    const [w, trazos] = letra(q.l, q.c, q.baja, q.s), x = q.x - largo / 2, y = suelo(x + w / 2, 0);
    for (const t of trazos) p.suma('pintado', forma(t, curvas).translate(x, y + q.y + 0.04, -HONDO / 2), 0xcfae7e);
    if (!q.y) caja(p, 0x222222, w + ENTRE, 0.09, 0.34, x + w / 2, y - 0.04, 0);
  }
  return p;
}
/** Los cantos un poco más oscuros que las caras, para que se lean de costado. */
function cantos(g: T.Group) {
  g.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const n = o.geometry.getAttribute('normal'), c = o.geometry.getAttribute('color');
    for (let i = 0; i < n.count; i++) if (Math.abs(n.getZ(i)) < 0.5) c.setXYZ(i, c.getX(i) * 0.6, c.getY(i) * 0.6, c.getZ(i) * 0.6);
  });
  return g;
}

// ---------- torres de escalada ----------
const PRESAS = [0xc9372c, 0xe0b52a, 0x2f66b0, 0xd9d6cc, 0x3c8f4e];

export function torres(suelo: Suelo): Obra {
  const { gruesa: g, fina: f } = obra(), pie = suelo(0, 0);
  // dos paños: el alto, verdoso, y el más bajo, marrón; los dos con el pie oscuro y pintado
  for (const [x, z, ancho, fondo, alto, color, panel] of [[-1.35, 0, 2.4, 1.2, 12.2, 0x45523a, 0x394530], [1.35, 0.25, 2.3, 1.1, 10.2, 0x54432f, 0x463727]]) {
    const frente = z + fondo / 2;
    caja(g, 0x2c2a25, ancho, 3, fondo, x, pie - 0.2, z); caja(g, color, ancho, alto - 2.8, fondo, x, pie + 2.8, z); caja(g, 0x23231f, ancho + 0.12, 0.14, fondo + 0.12, x, pie + alto, z);
    for (let i = 0; i < 5; i++) caja(f, panel, ancho * (0.35 + 0.4 * azarDe(x, i)), 1.1, 0.16, x + (azarDe(i, x) - 0.5) * ancho * 0.3, pie + 3 + i * ((alto - 4.4) / 4), frente);
    for (let i = 0; i < 56; i++) // presas
      caja(f, PRESAS[i % PRESAS.length], 0.11, 0.09, 0.08, x + (azarDe(i, ancho) - 0.5) * (ancho - 0.3), pie + 0.5 + azarDe(ancho, i + 7) * (alto - 1), frente + (i % 3 ? 0.03 : 0.18));
    for (let i = 0; i < 9; i++) { // pintadas del pie
      const u = x + (azarDe(i + 3, x) - 0.5) * (ancho - 0.8), v = pie + 0.5 + azarDe(x, i + 3) * 1.9, giro = azarDe(i, i + 1) * 3;
      barra(f, 0xb9bbb4, [u - Math.cos(giro) * 0.35, v - Math.sin(giro) * 0.35, frente + 0.02], [u + Math.cos(giro) * 0.35, v + Math.sin(giro) * 0.35, frente + 0.02], 0.05);
    }
  }
  // reticulado de caño detrás y al costado del paño alto, y el travesaño de donde cuelgan las sogas
  const rx = -3, rz = -0.5, m = 0.42, tope = 13.3;
  const esquinas: [number, number][] = [[rx - m, rz - m], [rx + m, rz - m], [rx + m, rz + m], [rx - m, rz + m]];
  for (const [x, z] of esquinas) barra(g, 0x8e9499, [x, pie - 0.2, z], [x, pie + tope, z], 0.08);
  for (let h = 1.1, i = 0; h <= tope; h += 1.1, i++) esquinas.forEach(([x, z], k) => {
    const [x1, z1] = esquinas[(k + 1) % 4];
    barra(g, 0x8e9499, [x, pie + h, z], [x1, pie + h, z1], 0.05);
    barra(f, 0x8e9499, [x, pie + h - 1.1, z], i % 2 ? [x1, pie + h, z1] : [x1, pie + h - 0.1, z1], 0.04);
  });
  barra(g, 0x8e9499, [rx, pie + 12.95, rz], [1.6, pie + 12.95, 0.2], 0.1);
  barra(f, 0x3b3b38, [0.4, pie + 12.95, 0.1], [0.4, pie + 0.9, 1], 0.025); barra(f, 0xc9372c, [1.6, pie + 12.95, 0.2], [1.6, pie + 0.9, 1.2], 0.025); // sogas
  quiosco(g, f, suelo); cerco(g, suelo);
  return { gruesa: g, fina: f };
}

/** Casilla de madera clara con techo de chapa a dos aguas. */
function quiosco(g: Piezas, f: Piezas, suelo: Suelo) {
  const { x, z, ancho, fondo } = QUIOSCO, y = suelo(x, z), alto = 2.3, sube = 0.6, medio = fondo / 2 + 0.25, pend = Math.atan(sube / medio);
  caja(g, 0xa9865e, ancho, alto + 0.2, fondo, x, y - 0.2, z);
  for (const s of [-1, 1]) g.suma('pintado', new T.BoxGeometry(ancho + 0.4, 0.07, Math.hypot(medio, sube)).rotateX(s * pend).translate(x, y + alto + sube / 2, z + (s * medio) / 2), 0x8f979c);
  const hastial = new T.Shape([[-fondo / 2, 0], [fondo / 2, 0], [0, sube - 0.08]].map(([u, v]) => new T.Vector2(u, v)));
  for (const s of [-1, 1]) g.suma('pintado', new T.ExtrudeGeometry(hastial, { depth: 0.08, bevelEnabled: false }).translate(0, 0, -0.04).rotateY(Math.PI / 2).translate(x + s * (ancho / 2 - 0.04), y + alto, z), 0xa9865e);
  caja(f, 0x6d5136, 1.3, 1, 0.06, x + 0.55, y + 0.9, z + fondo / 2 + 0.03); caja(f, 0x6d5136, 0.75, 1.9, 0.06, x - 0.95, y, z + fondo / 2 + 0.03);
  for (let u = -ancho / 2 + 0.28; u < ancho / 2; u += 0.28) caja(f, 0x8c6c49, 0.025, alto, 0.02, x + u, y, z + fondo / 2 + 0.005);
}

/** Cerco de tablas: el frente, sobre Miguel A. Camino, y la vuelta hacia General Villegas. Queda del lado de adentro de la vereda. */
export const CERCO: [number, number][] = [[-3, 14.2], [15.4, 14.2], [18, 3]];
function cerco(g: Piezas, suelo: Suelo) {
  for (let i = 1; i < CERCO.length; i++) {
    const [x0, z0] = CERCO[i - 1], [x1, z1] = CERCO[i], n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 1.9);
    for (let k = 0; k <= n; k++) {
      const x = x0 + ((x1 - x0) * k) / n, z = z0 + ((z1 - z0) * k) / n, y = suelo(x, z);
      caja(g, 0x6f5236, 0.12, 1.3, 0.12, x, y - 0.15, z);
      if (k < n) for (const h of [0.3, 0.62, 0.94]) { const xb = x0 + ((x1 - x0) * (k + 1)) / n, zb = z0 + ((z1 - z0) * (k + 1)) / n; barra(g, 0x8a6a47, [x, y + h, z], [xb, suelo(xb, zb) + h, zb], 0.11); }
    }
  }
}

// ---------- techos de surtidores ----------
/** Altura de abajo del techo y de la cenefa. */
export const TECHO = 4.5, CENEFA = 0.8;
const AZUL = 0x1c3272;
const pares = (l: number[]) => Array.from({ length: l.length / 2 }, (_, i) => [l[2 * i], l[2 * i + 1]] as [number, number]);
const rango = (l: [number, number][]) => ({ x0: Math.min(...l.map((q) => q[0])), x1: Math.max(...l.map((q) => q[0])), z0: Math.min(...l.map((q) => q[1])), z1: Math.max(...l.map((q) => q[1])) });

/** Dónde van las columnas: dos filas a lo largo, una cada ocho metros o menos, por donde hay techo de lado a lado. */
export function columnas(planta: number[]): [number, number][] {
  const l = pares(planta), r = rango(l), ancho = r.x1 - r.x0, n = Math.max(2, Math.round((ancho - 6) / 8) + 1), margen = Math.min(3, ancho / 4);
  const xs = Array.from({ length: n }, (_, i) => r.x0 + margen + (i * (ancho - 2 * margen)) / (n - 1));
  let z0 = -Infinity, z1 = Infinity;
  for (const x of xs) { // el tramo más hondo bajo techo en esa línea
    const cruces = l.flatMap(([ax, az], i) => { const [bx, bz] = l[(i + 1) % l.length]; return ax > x !== bx > x ? [az + ((x - ax) * (bz - az)) / (bx - ax)] : []; }).sort((p, q) => p - q);
    let de = 0, a = 0;
    for (let i = 0; i + 1 < cruces.length; i += 2) if (cruces[i + 1] - cruces[i] > a - de) [de, a] = [cruces[i], cruces[i + 1]];
    z0 = Math.max(z0, de); z1 = Math.min(z1, a);
  }
  const m = Math.min(3.2, (z1 - z0) / 4);
  return xs.flatMap((x) => [[x, z0 + m], [x, z1 - m]] as [number, number][]);
}

/** Los pasos de (x0, z0) a (x1, z1) como caja acostada: largo, centro y giro. */
const lado = ([x0, z0]: [number, number], [x1, z1]: [number, number]) => ({ largo: Math.hypot(x1 - x0, z1 - z0), x: (x0 + x1) / 2, z: (z0 + z1) / 2, giro: Math.atan2(z0 - z1, x1 - x0) });
function losa(l: [number, number][], hueco: [number, number][], espesor: number, y: number) {
  const s = new T.Shape(l.map(([x, z]) => new T.Vector2(x, z)));
  if (hueco.length) s.holes.push(new T.Path(hueco.map(([x, z]) => new T.Vector2(x, z))));
  return new T.ExtrudeGeometry(s, { depth: espesor, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, y + espesor, 0);
}

export function estacion({ planta, claraboya, muro }: Estacion, suelo: Suelo): Obra {
  const { gruesa: g, fina: f } = obra(), l = pares(planta), hueco = pares(claraboya), r = rango(l), piedra = muro === 'piedra';
  // playa de hormigón, siguiendo el terreno
  const ancho = r.x1 - r.x0 + 1, fondo = r.z1 - r.z0 + 1, playa = new T.PlaneGeometry(ancho, fondo, Math.ceil(ancho), Math.ceil(fondo)).rotateX(-Math.PI / 2).translate((r.x0 + r.x1) / 2, 0, (r.z0 + r.z1) / 2);
  const pos = playa.getAttribute('position');
  for (let i = 0; i < pos.count; i++) pos.setY(i, suelo(pos.getX(i), pos.getZ(i)) + 0.05);
  playa.computeVertexNormals(); g.suma('pintado', playa, 0xa7a49b);
  // losa: cielorraso claro y tapa oscura
  g.suma('pintado', losa(l, hueco, 0.34, TECHO), 0xdcd9cf); g.suma('pintado', losa(l, hueco, 0.05, TECHO + 0.34), 0x2f3238);
  // cenefa: crema con filete azul arriba y abajo. `signo`: hacia qué lado queda afuera
  const signo = l.reduce((n, [x, z], i) => { const [x1, z1] = l[(i + 1) % l.length]; return n + x * z1 - x1 * z; }, 0) > 0 ? 1 : -1;
  for (let i = 0; i < l.length; i++) {
    const q = lado(l[i], l[(i + 1) % l.length]), [x0, z0] = l[i], [x1, z1] = l[(i + 1) % l.length], nx = (signo * (z1 - z0)) / q.largo, nz = (signo * (x0 - x1)) / q.largo;
    for (const [color, y, alto, afuera] of [[0xece8dc, 0, CENEFA, 0.04], [AZUL, CENEFA - 0.14, 0.16, 0.06], [AZUL, 0.06, 0.07, 0.06]])
      caja(g, color, q.largo + 2 * afuera, alto, 0.12, q.x + nx * afuera, TECHO - 0.05 + y, q.z + nz * afuera, q.giro);
  }
  if (hueco.length) claraboyas(g, f, hueco);
  // columnas, islas y surtidores
  const cols = columnas(planta);
  for (const [x, z] of cols) {
    const y = suelo(x, z);
    caja(g, piedra ? 0xab9470 : 0xe6e4dd, 0.72, TECHO - y + 0.3, 0.72, x, y - 0.3, z);
    if (piedra) for (let h = y, i = 0; h < TECHO - 0.05; h += 0.34, i++) caja(f, [0xb9a27c, 0x9e8763, 0xc6b18d][(i * 2 + (x > 0 ? 1 : 0)) % 3], 0.8 - (i % 2) * 0.03, Math.min(0.31, TECHO - h), 0.8 - (i % 2) * 0.03, x, h, z);
  }
  for (const z of [...new Set(cols.map((c) => c[1]))]) {
    const xs = cols.filter((c) => c[1] === z).map((c) => c[0]), a = xs[0], b = xs[xs.length - 1], m = (a + b) / 2, y = suelo(m, z);
    const surtidores = xs.length === 2 ? [m - 1.35, m + 1.35] : xs.slice(1).map((x, i) => (x + xs[i]) / 2);
    caja(g, 0x9d9a93, b - a + 1.6, 0.3, 1.1, m, y - 0.12, z);
    for (const s of [-1, 1]) caja(g, 0xd9b22a, 0.3, 0.32, 1.12, m + s * ((b - a) / 2 + 0.95), y - 0.12, z);
    for (const x of surtidores) {
      caja(g, 0xd3d6d8, 0.62, 1.55, 0.48, x, y + 0.18, z); caja(g, AZUL, 0.64, 0.24, 0.5, x, y + 1.73, z);
      for (const s of [-1, 1]) { caja(f, 0x1d2a33, 0.4, 0.32, 0.02, x, y + 1.22, z + s * 0.245); caja(f, 0x222222, 0.06, 0.75, 0.06, x + s * 0.34, y + 0.55, z + 0.15); }
    }
  }
  return { gruesa: g, fina: f };
}

/** Lucernario a dos aguas sobre el hueco de la losa, con la cumbrera a lo largo. */
function claraboyas(g: Piezas, f: Piezas, hueco: [number, number][]) {
  const r = rango(hueco), a = r.x1 - r.x0, b = r.z1 - r.z0, enZ = b >= a, medio = (enZ ? a : b) / 2, largo = enZ ? b : a, sube = 0.85, base = TECHO + 0.4;
  const poner = (q: T.BufferGeometry, p: Piezas, color: number) => p.suma('pintado', q.rotateY(enZ ? 0 : Math.PI / 2).translate((r.x0 + r.x1) / 2, base, (r.z0 + r.z1) / 2), color);
  for (const s of [-1, 1]) {
    const faldon = () => new T.BoxGeometry(Math.hypot(medio, sube), 0.05, largo).rotateZ(-s * Math.atan(sube / medio)).translate((s * medio) / 2, sube / 2, 0);
    poner(faldon(), g, 0xc9dbe3);
    const n = Math.round(largo / 1.4);
    for (let i = 0; i <= n; i++) poner(new T.BoxGeometry(Math.hypot(medio, sube), 0.1, 0.07).rotateZ(-s * Math.atan(sube / medio)).translate((s * medio) / 2, sube / 2, -largo / 2 + (i * largo) / n), f, 0x8b8f92);
    const triangulo = new T.Shape([[-medio, 0], [medio, 0], [0, sube]].map(([u, v]) => new T.Vector2(u, v)));
    poner(new T.ExtrudeGeometry(triangulo, { depth: 0.05, bevelEnabled: false }).translate(0, 0, (s * largo) / 2 - 0.025), g, 0xc9dbe3);
  }
  poner(new T.BoxGeometry(0.14, 0.1, largo + 0.1).translate(0, sube, 0), g, 0x6d7276);
  for (let i = 0; i < hueco.length; i++) { // vigas alrededor del hueco, a la vista desde abajo
    const q = lado(hueco[i], hueco[(i + 1) % hueco.length]);
    caja(g, 0xcdbf9f, q.largo + 0.3, 0.16, 0.3, q.x, TECHO - 0.16, q.z, q.giro);
  }
}

// ---------- puesta en escena ----------
type Plano = [x: number, y: number, z: number, giro: number, u0: number, u1: number];
/** Varios carteles de un mismo dibujo, en una sola malla: cada plano muestra su tramo [u0, u1] del lienzo. */
function carteles(anchoPx: number, altoPx: number, dibuja: (c: CanvasRenderingContext2D) => void, ancho: number, alto: number, planos: Plano[]): T.Mesh {
  const lienzo = document.createElement('canvas'); lienzo.width = anchoPx; lienzo.height = altoPx; dibuja(lienzo.getContext('2d')!);
  const map = new T.CanvasTexture(lienzo); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
  const juntas = planos.map(([x, y, z, giro, u0, u1]) => {
    const g = new T.PlaneGeometry(ancho, alto), uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setX(i, u0 + uv.getX(i) * (u1 - u0));
    return g.rotateY(giro).translate(x, y, z);
  });
  const g = new T.BufferGeometry(), sueltas = juntas.map((q) => q.toNonIndexed());
  for (const [nombre, n] of [['position', 3], ['normal', 3], ['uv', 2]] as const) g.setAttribute(nombre, new T.Float32BufferAttribute(sueltas.flatMap((q) => Array.from(q.getAttribute(nombre).array)), n));
  return new T.Mesh(g, new T.MeshLambertMaterial({ map }));
}

/** Los carteles de la carnicería de la esquina de Los Robles: el de la vaca, a la derecha, y el de hielo sobre la heladera. */
function cartelCarniceria(suelo: Suelo): T.Group {
  const planta = CASAS.find((c) => c.id === '1432741605')!.planta, pts: [number, number][] = [];
  for (let i = 0; i < planta.length; i += 2) pts.push([planta[i] - SUBIDA.en[0], SUBIDA.en[1] - planta[i + 1]]);
  const { a, u, n, l } = frenteDe(pts).frente, giro = Math.atan2(n[0], n[1]), piso = suelo(a[0] + (u[0] * l) / 2, a[1] + (u[1] * l) / 2) + 0.15;
  const en = (t: number, d: number, y: number): [number, number, number, number, number, number] => [a[0] + u[0] * t + n[0] * d, piso + y, a[1] + u[1] * t + n[1] * d, giro, 0, 1];
  const grupo = new T.Group();
  grupo.add(carteles(1024, 128, (c) => {
    c.fillStyle = '#3a2a20'; c.fillRect(0, 0, 1024, 128); c.fillStyle = '#d9b77a'; c.fillRect(10, 12, 170, 104);
    c.fillStyle = '#f2efe6'; c.fillRect(215, 48, 92, 42); c.fillRect(293, 36, 38, 36); for (const x of [222, 248, 276, 296]) c.fillRect(x, 88, 10, 26); // la vaca
    c.fillStyle = '#3a2a20'; c.fillRect(232, 52, 26, 18); c.fillRect(276, 66, 18, 14);
    c.fillStyle = '#f2efe6'; c.font = 'bold 44px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('CARNICERÍA Y AUTOSERVICIO', 678, 66);
  }, 6.4, 0.8, [en(14.5, 0.14, 2.9)]));
  grupo.add(carteles(256, 64, (c) => {
    c.fillStyle = '#f1efe8'; c.fillRect(0, 0, 256, 64); c.fillStyle = '#d2541f'; c.font = 'bold 52px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('HIELO', 128, 34);
  }, 1.3, 0.34, [en(2.7, 0.57, 1.78)]));
  return grupo;
}

function cartelesEstacion(e: Estacion): T.Mesh {
  const r = rango(pares(e.planta)), y = TECHO - 0.05 + CENEFA / 2, z = r.z1 - 1.8;
  return carteles(256, 96, (c) => {
    c.fillStyle = '#1650a8'; c.fillRect(0, 0, 256, 96); c.fillStyle = '#ffffff'; c.font = 'bold italic 68px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(e.marca, 128, 50);
  }, 1.7, 0.62, [[r.x1 - 1.8, y, r.z1 + 0.14, 0, 0, 1], [r.x1 + 0.14, y, z, Math.PI / 2, 0, 1], [r.x0 - 0.14, y, z, -Math.PI / 2, 0, 1]]);
}

function cartelesTorres(suelo: Suelo): T.Mesh {
  const z = CERCO[0][1] + 0.08, ancho = 1.9;
  return carteles(960, 176, (c) => {
    const paño = (i: number, fondo: string, color: string, texto: string, abajo = '') => {
      c.fillStyle = fondo; c.fillRect(i * 320, 0, 320, 176); c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = `bold ${abajo ? 60 : 68}px sans-serif`; c.fillText(texto, i * 320 + 160, abajo ? 62 : 90);
      if (abajo) { c.font = 'bold italic 48px sans-serif'; c.fillText(abajo, i * 320 + 160, 122); }
    };
    paño(0, '#f1efea', '#b3245f', 'RAFTING'); paño(1, '#c2256a', '#ffffff', 'ECO', 'Aventura'); paño(2, '#f1efea', '#2a2a2a', 'KAYAK');
  }, ancho, 0.62, [-0.8, 2.6, 6].map((x, i) => [x, suelo(x, z) + 0.66, z, 0, i / 3, (i + 1) / 3] as Plano));
}

/** Patios embaldosados de galerías (`losas` en su ficha): entre las losas no asoma pasto. */
const PATIOS_DE_LOSAS = [[-42.8, -57.8, -47.7, -59.8, -44.3, -67.8, -46.9, -68.9, -37.5, -91.3, -27.8, -87.3, -37.2, -65, -39.4, -65.9]];

/** Contornos (este, norte, seguidos) donde no crece pasto ni hay matas: playas, pie de las letras, torres y quiosco. */
export function contornos(estaciones: Estacion[]): number[][] {
  const caja_ = (q: Lugar, x0: number, z0: number, x1: number, z1: number) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].flatMap(([x, z]) => aMundo(q, x, z));
  return [
    ...estaciones.map((e) => { const r = rango(pares(e.planta)); return caja_(e, r.x0 - 1, r.z0 - 1, r.x1 + 1, r.z1 + 1); }),
    ...PLAYA_ANONIMA.map((q) => q.flatMap(([x, z]) => aMundo(ANONIMA, x, z))), ...CANCHAS.map(([a, b, c, d]) => caja_(LACAR, a, c, b, d)),
    ...PATIOS_DE_LOSAS, ...pisosCalbuco(), ...PLAYAS.map((p) => p.flat()),
    ...PATIOS_ENFRENTE.map((q) => q.flatMap(([x, z]) => aMundo(ENFRENTE, x, z))),
    ...EXPLANADA.map((q) => q.flatMap(([x, z]) => aMundo(MUELLE, x, z))),
    ...PISOS_TEATRO.map((q) => q.flatMap(([x, z]) => aMundo(TEATRO, x, z))),
    ...VEREDA.map((q) => q.flatMap(([x, z]) => aMundo(PARQUES, x, z))),
    ...SUELO_TERMINAL.map((q) => q.flatMap(([x, z]) => aMundo(TERMINAL, x, z))),
    ...SUELO_PROPIO.map((q) => q.flatMap(([x, z]) => aMundo(VIEJA_DELI, x, z))),
    ...Object.values(PISOS).map((q) => q.flatMap(([x, z]) => aMundo(HOSPITAL, x, z))),
    caja_(YPF, PLAYA.x0 - 0.5, PLAYA.z0 - 1, PLAYA.x1 + 0.5, PLAYA.z1 + 0.5),
    caja_(YPF, PLAYON.x0, PLAYON.z0, PLAYON.x1, PLAYON.z1), caja_(YPF, TRASTIENDA.x0, TRASTIENDA.z0, TRASTIENDA.x1, TRASTIENDA.z1),
    caja_(LETRAS, PLAZA_LETRAS.x0, PLAZA_LETRAS.z0, PLAZA_LETRAS.x1, PLAZA_LETRAS.z1), ...CONTORNOS_PASEO,
    caja_(TORRES, -4, -1.6, 3.2, 1.8),
    caja_(TORRES, QUIOSCO.x - QUIOSCO.ancho / 2 - 0.3, QUIOSCO.z - QUIOSCO.fondo / 2 - 0.3, QUIOSCO.x + QUIOSCO.ancho / 2 + 0.3, QUIOSCO.z + QUIOSCO.fondo / 2 + 0.3),
  ];
}

/** Más allá de esto no se dibuja nada; y lo fino, solo de cerca. Metros. */
const LEJOS = 900, CERCA_FINO = 110;

/** `altura(x, z)`: la del terreno, en las coordenadas de la escena. */
export function crearSingulares(estaciones: Estacion[], altura: (x: number, z: number) => number, granito: T.Texture, materiales: MaterialesEdificios) {
  const grupo = new T.Group(), piezas: { g: T.Group; fino: T.Object3D; grueso?: T.Object3D; lejos?: number; centro?: T.Vector3 }[] = [];
  const lugar = (q: Lugar, base: number) => {
    const g = new T.Group(); g.position.set(q.en[0], base, -q.en[1]); g.rotation.y = giroDe(q.frente); grupo.add(g);
    const suelo: Suelo = (x, z) => { const [e, n] = aMundo(q, x, z); return altura(e, -n) - base; };
    return { g, suelo };
  };
  const armar = (p: Piezas) => p.grupo(granito);
  const sumar = (g: T.Group, o: Obra, lejos = LEJOS) => {
    const fino = armar(o.fina); fino.traverse((q) => { q.castShadow = false; }); g.add(armar(o.gruesa), fino); piezas.push({ g, fino, lejos }); return fino;
  };
  { // la entrada de la plaza San Martín (plazaSanMartin.ts), por encima de la vereda
    const p = new Piezas(), g = new T.Group(); tendido(p, 0x77726a, (x, z) => altura(x, z), ENTRADA, 0.2, 1.5); g.add(armar(p)); grupo.add(g); piezas.push({ g, fino: new T.Group(), lejos: 3000 });
  }
  { // el redondel de la plaza: pisos, cantero, grada y mástiles (plazaCentro.ts)
    const c = plazaCentro(altura), g = new T.Group(); sumar(g, c, 3000); g.add(c.pisos); grupo.add(g);
  }
  for (const e of estaciones) {
    const r = rango(pares(e.planta)), esquinas = [[r.x0, r.z0], [r.x1, r.z0], [r.x1, r.z1], [r.x0, r.z1]].map(([x, z]) => aMundo(e, x, z));
    const { g, suelo } = lugar(e, esquinas.reduce((n, [x, y]) => n + altura(x, -y), 0) / 4);
    sumar(g, estacion(e, suelo)); g.add(cartelesEstacion(e));
  }
  {
    const { g, suelo } = lugar(YPF, altura(YPF.en[0], -YPF.en[1]));
    sumar(g, ypf(suelo)); g.add(cartelesYpf(suelo));
    sumar(g, gomeria(suelo)); g.add(cartelGomeria(suelo));
  }
  {
    const { g, suelo } = lugar(MUELLE, AGUA);
    sumar(g, muelle(suelo), 5000); g.add(cartelesMuelle(suelo), explanada(suelo));
  }
  {
    const { g, suelo } = lugar(ENFRENTE, altura(ENFRENTE.en[0], -ENFRENTE.en[1]));
    sumar(g, enfrente(suelo), 3000);
  }
  {
    const { g, suelo } = lugar(MAMUSCHKA, altura(MAMUSCHKA.en[0], -MAMUSCHKA.en[1])), o = mamuschka(suelo);
    sumar(g, o, 4000); g.add(conFotos(o, materiales, granito), cartelesMamuschka(o.y));
  }
  { // la cuadra de San Martín al 779: Tío Paco, Open Sports, la farmacia, PST y, enfrente, la casa de piedra y el turquesa
    const { g, suelo } = lugar(CUADRA, altura(CUADRA.en[0], -CUADRA.en[1])), o = cuadra779(suelo), e = cuadra779enfrente(suelo);
    sumar(g, o, 4000); g.add(conFotos(o, materiales, granito), cartelesCuadra779(o.y));
    sumar(g, e, 4000); g.add(conFotos(e, materiales, granito), pintadaArteMapuche(suelo));
    const m = cuadra779b(suelo); sumar(g, m, 4000); g.add(conFotos(m, materiales, granito), cartelesCuadra779b(m.y, suelo));
    const n = cuadra779c(suelo); sumar(g, n, 4000); g.add(conFotos(n, materiales, granito), cartelesCuadra779c(n.y, suelo));
    const k = cuadra779d(suelo); sumar(g, k, 4000); g.add(conFotos(k, materiales, granito), cartelesCuadra779d(k.y, suelo));
  }
  {
    const { g, suelo } = lugar(REGIONAL, altura(REGIONAL.en[0], -REGIONAL.en[1])), o = regional(suelo);
    sumar(g, o, 4000); g.add(conFotos(o, materiales, granito), cartelesRegional(o.y));
  }
  {
    const { g, suelo } = lugar(TRAVESIA, altura(TRAVESIA.en[0], -TRAVESIA.en[1])), o = travesia(suelo);
    sumar(g, o, 4000); g.add(conFotos(o, materiales, granito), cartelesTravesia(o.y));
  }
  {
    const { g, suelo } = lugar(BPN, altura(BPN.en[0], -BPN.en[1])), o = bpn(suelo);
    sumar(g, o, 4000); g.add(conFotos(o, materiales, granito), cartelesBpn(o.y));
  }
  {
    const { g, suelo } = lugar(ESCUELA, altura(ESCUELA.en[0], -ESCUELA.en[1])), o = escuela(suelo);
    sumar(g, o, 4000); g.add(conFotos(o, materiales, granito), cartelesEscuela(o.y));
  }
  {
    const { g, suelo } = lugar(CAUPOLICAN, altura(CAUPOLICAN.en[0], -CAUPOLICAN.en[1])), o = caupolican(suelo);
    sumar(g, o, 4000); g.add(conFotos(o, materiales, granito), cartelesCaupolican(o.y));
  }
  {
    const { g, suelo } = lugar(SPIRIT, altura(SPIRIT.en[0], -SPIRIT.en[1])), o = spirit(suelo);
    sumar(g, o, 4000); g.add(conFotos(o, materiales, granito), cartelesSpirit(o.y));
  }
  {
    const { g, suelo } = lugar(GENDARMERIA, altura(GENDARMERIA.en[0], -GENDARMERIA.en[1])), o = gendarmeria(suelo);
    sumar(g, o, 4000); g.add(conFotos(o, materiales, granito), cartelesGendarmeria(o.y));
  }
  {
    const { g, suelo } = lugar(PAMPERO, altura(PAMPERO.en[0], -PAMPERO.en[1])), o = pampero(suelo);
    sumar(g, o, 4000); g.add(conFotos(o, materiales, granito), cartelesPampero(o.y));
  }
  {
    const { g, suelo } = lugar(PARROQUIA, altura(PARROQUIA.en[0], -PARROQUIA.en[1])), o = parroquia(suelo);
    sumar(g, o, 6000); g.add(conFotos(o, materiales, granito), cartelesParroquia(o.y));
    const v = vecinosDrury(suelo); sumar(g, v, 4000); g.add(conFotos(v, materiales, granito));
  }
  {
    const { g, suelo } = lugar(TIENDA, altura(TIENDA.en[0], -TIENDA.en[1])), o = tienda(suelo);
    sumar(g, o, 4000); g.add(conFotos(o, materiales, granito), cartelesTienda(o.y, o.ym));
  }
  {
    const { g, suelo } = lugar(GALERIA, altura(GALERIA.en[0], -GALERIA.en[1])), o = galeria(suelo);
    sumar(g, o, 4000); g.add(conFotos(o, materiales, granito), cartelesGaleria(o.y));
  }
  {
    const { g, suelo } = lugar(TEATRO, altura(TEATRO.en[0], -TEATRO.en[1])), o = teatro(suelo);
    sumar(g, o, 4000); g.add(conFotos(o, materiales, granito), cartelesTeatro(o.y));
  }
  {
    const { g, suelo } = lugar(COMISARIA, altura(COMISARIA.en[0], -COMISARIA.en[1])), o = comisaria(suelo);
    sumar(g, o, 4000); g.add(conFotos(o, materiales, granito), cartelesComisaria(o.y));
  }
  {
    const { g, suelo } = lugar(BUNKER, altura(BUNKER.en[0], -BUNKER.en[1])), o = bunker(suelo);
    sumar(g, o, 4000); g.add(conFotos(o, materiales, granito), cartelesBunker(o.y));
  }
  {
    const { g, suelo } = lugar(VIABON, altura(VIABON.en[0], -VIABON.en[1])), o = viabon(suelo);
    sumar(g, o, 4000); g.add(conFotos(o, materiales, granito), cartelesViabon(o.y));
  }
  {
    const { g, suelo } = lugar(JUMBO, altura(JUMBO.en[0], -JUMBO.en[1])), o = jumbo(suelo);
    sumar(g, o, 4000); g.add(conFotos(o, materiales, granito), cartelesJumbo(o.y));
  }
  {
    const { g, suelo } = lugar(CASO, altura(CASO.en[0], -CASO.en[1])), o = caso(suelo);
    sumar(g, o, 3000); g.add(conFotos(o, materiales, granito), cartelesCaso(o.y, Math.max(suelo(0, 0), suelo(9, 0), suelo(0, -6), suelo(9, -6)) + 0.06));
  }
  {
    const { g, suelo } = lugar(DECO, altura(DECO.en[0], -DECO.en[1])), o = deco(suelo);
    sumar(g, o, 4000); g.add(conFotos(o, materiales, granito), cartelesDeco(o.y));
  }
  {
    const { g, suelo } = lugar(ROJO, altura(ROJO.en[0], -ROJO.en[1])), o = rojo(suelo);
    sumar(g, o, 3000); g.add(conFotos(o, materiales, granito), cartelesRojo(o.y));
  }
  {
    const { g, suelo } = lugar(ELORDI, altura(ELORDI.en[0], -ELORDI.en[1])), o = elordi(suelo);
    sumar(g, o, 4000); g.add(conFotos(o, materiales, granito), cartelesElordi(o.y));
  }
  {
    const { g, suelo } = lugar(CARDON, altura(CARDON.en[0], -CARDON.en[1])), o = cardon(suelo);
    sumar(g, o, 4000); g.add(conFotos(o, materiales, granito), cartelesCardon(o.y));
  }
  {
    const { g, suelo } = lugar(VIEJA_DELI, altura(VIEJA_DELI.en[0], -VIEJA_DELI.en[1])), o = viejaDeli(suelo);
    sumar(g, o, 4000); g.add(conFotos(o, materiales, granito), cartelesViejaDeli(suelo, o.y));
  }
  {
    const { g, suelo } = lugar(TERMINAL, altura(TERMINAL.en[0], -TERMINAL.en[1])), o = terminal(suelo);
    sumar(g, o, 4000); g.add(conFotos(o, materiales, granito));
  }
  {
    const { g, suelo } = lugar(SUBIDA, altura(SUBIDA.en[0], -SUBIDA.en[1])), o = subida(suelo);
    const finos = ZONAS.map(() => new Piezas());
    casasSubida(suelo, o.gruesa, finos, o.fotos);
    sumar(g, o, 4000); g.add(conFotos(o, materiales, granito), cartelCarniceria(suelo));
    finos.forEach((p, i) => {
      const h = new T.Group(), fino = armar(p); h.position.copy(g.position); h.rotation.copy(g.rotation); fino.traverse((q) => { q.castShadow = false; }); h.add(fino); grupo.add(h);
      piezas.push({ g: h, fino, lejos: 4000, centro: new T.Vector3(ZONAS[i][0], g.position.y, -ZONAS[i][1]) });
    });
  }
  {
    const { g, suelo } = lugar(PARQUES, altura(PARQUES.en[0], -PARQUES.en[1])), o = parques(suelo);
    sumar(g, o, 4000); g.add(conFotos(o, materiales, granito));
  }
  {
    const { g, suelo } = lugar(ANONIMA, altura(ANONIMA.en[0], -ANONIMA.en[1])), o = anonima(suelo), c = lacar(suelo);
    sumar(g, o, 4000); g.add(conFotos(o, materiales, granito), cartelesAnonima(o.y, (x, z) => suelo(x, z) + MANZANA));
    sumar(g, c, 4000); g.add(conFotos(c, materiales, granito), cartelesLacar(c.y, (x, z) => suelo(x, z) + MANZANA));
  }
  {
    const { g, suelo } = lugar(CALBUCO, altura(CALBUCO.en[0], -CALBUCO.en[1]));
    sumar(g, calbuco(suelo), 700);
  }
  {
    const { g, suelo } = lugar(HOSPITAL, altura(HOSPITAL.en[0], -HOSPITAL.en[1]));
    sumar(g, hospital(suelo), 6000); g.add(cartelesHospital(suelo));
  }
  {
    const { g, suelo } = lugar(TORRES, altura(TORRES.en[0], -TORRES.en[1]));
    sumar(g, torres(suelo)); g.add(cartelesTorres(suelo));
  }
  {
    const { g, suelo } = lugar(LETRAS, altura(LETRAS.en[0], -LETRAS.en[1]));
    const fino = cantos(armar(letras(suelo, 8))), grueso = cantos(armar(letras(suelo, 3))); g.add(fino, grueso); piezas.push({ g, fino, grueso });
  }
  {
    const { g, suelo } = lugar(COSTANERA_PASEO, altura(COSTANERA_PASEO.en[0], -COSTANERA_PASEO.en[1]));
    sumar(g, costanera(suelo), 2500); g.add(pisoCostanera(suelo));
    const m = lugar(LETRAS, altura(LETRAS.en[0], -LETRAS.en[1]));
    sumar(m.g, miradorLetras(m.suelo), 2500); m.g.add(pisoLetras(m.suelo));
  }
  return {
    grupo,
    /** `detalle`: el ajuste de calidad que apaga lo fino (en Papa y Baja). */
    actualizar(camara: T.Vector3, detalle: boolean) {
      for (const { g, fino, grueso, lejos = LEJOS, centro } of piezas) {
        const d = (centro ?? g.position).distanceTo(camara), cerca = detalle && d < CERCA_FINO;
        g.visible = d < lejos; fino.visible = cerca; if (grueso) grueso.visible = !cerca;
      }
    },
  };
}
