import * as T from 'three';
import { ADORNOS } from './adornos';
import { tendido, type Pano } from './hospital';
import { Pared, banar, laminas } from './jumbo';
import { maqueta } from './maqueta';
import type { Fotos } from './maqueta';
import { Piezas } from './piezas';
import type { Lugar, Obra, Suelo } from './singulares';
import { azarDe } from './suelos';

// Banco Provincia del Neuquén (BPN), Manuel Belgrano y Gabriel Obeid: dos plantas de tablas rojizas con zócalo de piedra y techo de chapa azul, la torre con
// su techito, las dos casillas de entrada, la casa blanca del ventanal y, atrás de la playa, el cuerpo gris. En la punta queda el jardín: la puerta NO va en
// la ochava, da a Obeid. Sale de capturas de Google Maps (2020 a 2026), solo miradas; la planta es la de OpenStreetMap (836905449), las medidas son
// estimadas y los fondos, supuestos. La torre blanca con remate de vidrio de las fotos viejas ya no está.
// Desde la punta: x corre por Obeid (+x), z es negativa hacia adentro, por Belgrano.
export const BPN: Lugar = { en: [423.71, -102.02], frente: 157 };
type P = [x: number, z: number];
export const FONDO = 26.5, ENTRADA = 13.6;
export const PLANTA: P[] = [[0, -FONDO], [0, -6.8], [6.75, -6.8], [6.75, -3.8], [11.5, -3.8], [11.5, 0], [16, 0], [16, -3.2], [19, -3.2], [19, -5.8], [25.7, -5.8], [25.7, -FONDO]];
/** El cordón, medido del mapa: Obeid en z = 3,7, Belgrano en x = -4,9 y la curva de la punta. */
export const CORDON: P[] = [[25.7, 3.7], [0.1, 3.7], [-1.1, 3.5], [-2.3, 3], [-3.3, 2.2], [-4.2, 1.1], [-4.7, -0.1], [-4.9, -1.4], [-4.9, -FONDO]];

const TABLA = '#83432e', AZUL = '#1f64c0', MARCO = 0xd9d9d2, OSCURA = 0x4a2418, VIGA = 0x6b3522, BLANCA = '#e9e7e0', GRIS = '#8e9298', NEGRO = 0x1c1e20;
const ALTO = 6.8, TORRE = 10.6;

export function bpn(suelo: Suelo): Obra & { fotos: Fotos; piso: Piezas; y: number } {
  const { g, f, m, piso: nivel, pega, barra, vano, tri, muro, dosAguas, cornisa, cuatroAguas } = maqueta(suelo, { alero: VIGA, canto: 0x1a3f7a, marco: MARCO, vidrio: 0x41606e, techo: AZUL }), y = nivel([0, 11.5, -12, -2]) - 0.08, bajo = y - 1.8;
  /** Juntas de las tablas acostadas: una raya oscura cada 24 cm, sobre las caras que se ven. */
  const juntas = (l: 's' | 'o' | 'e', at: number, a: number, b: number, h0: number, h1: number) => { for (let h = h0; h < h1; h += 0.24) pega(f, 0x552719, l, at, (a + b) / 2, y + h, b - a, 0.022, 0.012); };
  const zocalo = (l: 's' | 'o' | 'e', at: number, a: number, b: number) => {
    pega(g, 0xb8a888, l, at, (a + b) / 2, bajo, b - a, y + 0.85 - bajo, 0.07); pega(f, 0x8f8268, l, at, (a + b) / 2, y + 0.85, b - a + 0.04, 0.09, 0.14);
    for (let j = 0; j < 3; j++) for (let u = a + 0.06, i = 0; u < b - 0.12; i++) { const w = Math.min(0.3 + 0.4 * azarDe(i + j * 31, 4), b - 0.04 - u); pega(f, [0xc4b595, 0xa99a7c, 0xd0c2a2, 0x9d9077][Math.floor(azarDe(i, j + 2) * 4)], l, at, u + w / 2, y + 0.06 + j * 0.26, w - 0.035, 0.22, 0.02, 0.07); u += w; }
  };
  /** Ventana del banco: marco blanco, paño de arriba partido y la faja azul pegada al vidrio. */
  const ventana = (l: 's' | 'o' | 'e', at: number, u: number, h: number, w: number, alto: number) => {
    vano(l, at, u, y + h, w, alto, 2); pega(g, MARCO, l, at, u, y + h + alto * 0.68, w, 0.07, 0.06, 0.05);
    pega(g, 0x2a6fc0, l, at, u, y + h + alto * 0.2, w - 0.08, alto * 0.2, 0.012, 0.075); pega(f, 0xf0f2f4, l, at, u, y + h + alto * 0.27, w * 0.24, alto * 0.07, 0.008, 0.088);
  };

  // ---------- el cuerpo de la punta: tablas, gran techo a dos aguas con el hastial a Belgrano
  muro('tablas', TABLA, [0, 11.5, -18.3, -6.8], bajo, y + ALTO);
  dosAguas([0, 11.5, -18.3, -6.8], 'x', y + ALTO, 0.5, 0.55, 'tablas', TABLA);
  juntas('s', -6.8, 0, 6.75, 0.95, ALTO); juntas('o', 0, -18.3, -6.8, 0.95, ALTO);
  zocalo('s', -6.8, -0.07, 6.75); zocalo('o', 0, -18.3, -6.8);
  pega(g, VIGA, 's', -6.8, 3.375, y + ALTO - 0.5, 6.75, 0.45, 0.14); pega(g, VIGA, 'o', 0, -12.55, y + ALTO - 0.3, 11.5, 0.25, 0.1);
  for (const [a, h] of [[0.04, ALTO], [6.68, ALTO]] as const) pega(g, VIGA, 's', -6.8, a, y + 0.9, 0.12, h - 0.9, 0.08);
  for (const u of [-18.24, -6.86]) pega(g, VIGA, 'o', 0, u, y + 0.9, 0.12, ALTO - 0.9, 0.08);
  // las ventanas, dos arriba y dos abajo en cada frente
  for (const u of [1.85, 4.95]) { ventana('s', -6.8, u, 1.02, 1.7, 1.75); ventana('s', -6.8, u, 4.2, 1.7, 1.75); }
  for (const u of [-9.4, -13]) { ventana('o', 0, u, 1.02, 1.8, 1.75); ventana('o', 0, u, 4.2, 1.5, 1.75); }
  ventana('o', 0, -16.4, 1.02, 1.3, 1.75);
  // la faja de madera que sale entre los pisos, con el cartel
  pega(g, 0x7a3c26, 's', -6.8, 2.2, y + 3.05, 4.1, 0.95, 0.2); pega(g, 0x7a3c26, 'o', 0, -8.3, y + 3.05, 2.9, 0.95, 0.2);
  // caja de luz bajo el alero
  pega(f, NEGRO, 's', -6.8, 4.3, y + ALTO - 0.75, 0.3, 0.14, 0.16);

  // ---------- la torre
  muro('tablas', TABLA, [6.75, 11.5, -8.8, -3.8], bajo, y + TORRE);
  juntas('s', -3.8, 6.75, 11.5, 0.95, TORRE); juntas('o', 6.75, -8.8, -3.8, 0.95, TORRE); juntas('e', 11.5, -8.8, -3.8, 3.4, TORRE);
  zocalo('s', -3.8, 6.68, 11.5); zocalo('o', 6.75, -6.8, -3.8);
  cuatroAguas([6.75, 11.5, -8.8, -3.8], y + TORRE, 0.34, 0.25);
  // las pilastras: una adelante, que pasa el techo, y las esquinas
  muro('tablas', TABLA, [7.15, 7.75, -3.85, -3.55], y + 0.9, y + TORRE + 0.75); g.caja('pintado', 0.68, 0.08, 0.38, 7.45, y + TORRE + 0.75, -3.7, 0x3c1c12);
  for (const x of [6.8, 11.44]) pega(g, VIGA, 's', -3.8, x, y + 0.9, 0.12, TORRE - 0.9, 0.08);
  pega(g, VIGA, 'o', 6.75, -6.74, y + 0.9, 0.12, TORRE - 0.9, 0.08);
  vano('o', 6.75, -5.3, y + 3.7, 0.75, 3.2); vano('s', -3.8, 9.65, y + 4.15, 1.9, 2.8, 2);
  pega(g, 0x2a6fc0, 's', -3.8, 9.65, y + 5, 1.82, 0.42, 0.012, 0.075); vano('e', 11.5, -6.3, y + 4.2, 1.1, 2.6);

  // ---------- la casa blanca del ventanal de madera, sobre Belgrano, con el hastial a la vereda
  muro('revoque', BLANCA, [0, 11.5, -FONDO, -18.3], bajo, y + 3.6);
  dosAguas([0, 11.5, -FONDO, -18.3], 'x', y + 3.6, 0.72, 0.45, 'revoque', BLANCA);
  zocalo('o', 0, -FONDO, -18.3);
  // el ventanal: paño de madera que termina en punta, con sus parantes y vidrios
  { const zc = -23.2, x = -0.09, en = (z: number, h: number): T.Vector3Tuple => [x, y + h, z];
    for (const [a, b, c] of [[en(zc - 1.75, 0.9), en(zc + 1.75, 0.9), en(zc + 1.75, 3.9)], [en(zc - 1.75, 0.9), en(zc + 1.75, 3.9), en(zc - 1.75, 3.9)], [en(zc - 1.75, 3.9), en(zc + 1.75, 3.9), en(zc, 5.45)]] as [T.Vector3Tuple, T.Vector3Tuple, T.Vector3Tuple][]) tri('madera', '#7c4a2c', [a, b, c]);
    for (const dz of [-1.7, -0.62, 0.62, 1.7]) barra(g, 0x8a4f2a, [-0.14, y + 0.9, zc + dz], [-0.14, y + 3.9 + (1.75 - Math.abs(dz)) * 0.886, zc + dz], 0.14);
    for (const h of [0.95, 3.05, 3.9]) barra(g, 0x8a4f2a, [-0.14, y + h, zc - 1.75], [-0.14, y + h, zc + 1.75], 0.14);
    for (const s of [-1, 1]) barra(g, 0x8a4f2a, [-0.14, y + 3.9, zc + s * 1.75], [-0.14, y + 5.45, zc], 0.14);
    for (const [dz, w] of [[-1.16, 0.9], [0, 1.08], [1.16, 0.9]]) pega(g, 0x34505c, 'o', 0, zc + dz, y + 1.05, w, 1.9, 0.02, 0.09);
    pega(g, 0x2a6fc0, 'o', 0, zc, y + 1.3, 1, 1.25, 0.012, 0.11); pega(f, 0xf0f2f4, 'o', 0, zc, y + 1.95, 0.7, 0.3, 0.008, 0.124);
  }
  // la puerta blanca, a la derecha del ventanal
  pega(g, 0xc9cbc8, 'o', 0, -19.55, y, 1.4, 2.45, 0.05); for (const dz of [-0.33, 0.33]) pega(g, 0x52646c, 'o', 0, -19.55 + dz, y + 0.08, 0.55, 2.2, 0.02, 0.05); pega(f, 0x9a9c9a, 'o', 0, -19.55, y + 1.05, 0.04, 0.4, 0.04, 0.07);
  barra(f, 0xd8d8d4, [-0.1, y + 3.4, -18.45], [-0.1, y + 0.1, -18.45], 0.09);

  // ---------- el medio de atrás: dos plantas de madera detrás de las casillas, y el cuerpo gris de la playa
  muro('tablas', TABLA, [11.5, 19, -20, -5.8], bajo, y + 6.2); dosAguas([11.5, 19, -20, -5.8], 'z', y + 6.2, 0.45, 0.4, 'tablas', TABLA);
  juntas('s', -5.8, 11.5, 19, 3.4, 6.2);
  for (const u of [13.2, 15.4, 17.6]) ventana('s', -5.8, u, 3.85, 1.2, 1.35);
  muro('revoque', GRIS, [11.5, 19, -FONDO, -20], bajo, y + 4.6); cornisa([11.4, 19, -FONDO, -20], y + 4.6);
  muro('revoque', GRIS, [19, 25.7, -FONDO, -5.8], bajo, y + 4.7); dosAguas([19, 25.7, -FONDO, -5.8], 'z', y + 4.7, 0.5, 0.35, 'revoque', GRIS);
  for (const u of [20.7, 22.75]) { vano('s', -5.8, u, y + 0.95, 1.45, 1.25, 2); pega(g, 0x8a3f2c, 's', -5.8, u, y + 0.86, 1.65, 0.07, 0.1); }
  for (const u of [21.3, 23.45]) vano('s', -5.8, u, y + 5, 1.7, 0.7, 2); // las dos ventanas bajo el hastial
  pega(g, AZUL, 's', -5.8, 24.95, y + 2.35, 1.3, 0.12, 0.75); pega(g, 0x71757b, 's', -5.8, 24.95, y, 0.95, 2.2, 0.05);
  barra(f, 0x6c7076, [24.1, y + 5.6, -5.72], [24.1, y + 0.1, -5.72], 0.09);
  // los equipos de aire sobre la casilla
  for (const u of [12.6, 14.2]) { pega(g, 0xd9d8d2, 's', -5.8, u, y + 3.05, 0.85, 0.55, 0.32); for (let i = 0; i < 6; i++) pega(f, 0x8b8d8a, 's', -5.8, u - 0.12, y + 3.12 + i * 0.075, 0.5, 0.025, 0.012, 0.32); }

  // ---------- las dos casillas de entrada: parantes de madera, vidrio y techito azul a dos aguas
  const casilla = (x0: number, x1: number, z1: number, abierta: boolean) => {
    const xm = (x0 + x1) / 2, w = x1 - x0;
    for (const x of [x0 + 0.08, x1 - 0.08]) g.caja('pintado', 0.17, y + 2.75 - bajo, 0.17, x, bajo, z1 - 0.09, VIGA);
    pega(g, VIGA, 's', z1 - 0.18, xm, y + 2.55, w, 0.22, 0.18);
    muro('tablas', TABLA, [x0, x1, -5.8, z1 - 0.95], bajo, y + 2.75);
    for (const x of [x0 + 0.05, x1 - 0.05]) g.caja('pintado', 0.1, y + 2.75 - bajo, 0.95, x, bajo, z1 - 0.57, OSCURA);
    pega(g, abierta ? 0x2a2320 : 0x3d5862, 's', z1 - 0.95, xm, y + 0.02, w - 0.25, 2.5, 0.02);
    for (let i = 1; i < 3; i++) pega(g, abierta ? VIGA : 0xb9bdbb, 's', z1 - 0.95, x0 + (w * i) / 3, y + 0.02, 0.07, 2.5, 0.04, 0.02);
    pega(f, 0xb9bdbb, 's', z1 - 0.95, xm, y + 2.1, w - 0.25, 0.06, 0.04, 0.02);
    dosAguas([x0, x1, -5.8, z1], 'z', y + 2.75, 0.42, 0.25, 'tablas', TABLA);
    g.caja('pintado', w + 0.1, y + 0.02 - bajo, 0.95, xm, bajo, z1 - 0.47, 0x7b7a76);
  };
  casilla(11.5, 16, 0, false); casilla(16, 19, -3.2, true);
  // los afiches de la casilla grande
  pega(g, 0x2f8f5a, 's', -0.95, 12.6, y + 1.05, 1.05, 1.2, 0.015, 0.06); pega(g, 0x1d5fae, 's', -0.95, 13.8, y + 1.05, 1.05, 1.2, 0.015, 0.06);

  // ---------- la playa: el blindado, una camioneta y el muro de piedra con las cajas de los medidores
  const parado = (que: 'camioneta' | 'camion-blindado', x: number, z: number) => g.incluir(ADORNOS[que].modelo({ texto: 'BPN' }), new T.Matrix4().makeRotationY(Math.PI / 2).setPosition(x, suelo(x, z) + SUBE, z));
  parado('camion-blindado', 20.6, -2.6); parado('camioneta', 23.55, -2.9);
  muro('piedra', '#b59f7e', [25.1, 26.7, -0.45, 0], bajo, y + 1.95); g.caja('pintado', 1.7, 0.08, 0.55, 25.9, y + 1.95, -0.22, 0x8f8268);
  for (const [x, h, w] of [[25.5, 1.1, 0.4], [26.0, 1.1, 0.4], [25.5, 0.35, 0.55], [26.2, 0.35, 0.3]]) pega(f, 0xa9adaf, 's', 0, x, y + h, w, 0.5, 0.05);

  // ---------- la vereda, el jardín y lo que hay en ellos
  const p = new Piezas(); vereda(p, suelo); jardin(g, f, suelo);
  return { gruesa: g, fina: f, piso: p, fotos: m, y };
}

const SUBE = 0.17;
/** El jardín de la punta, entre el frente, la torre y la vereda. */
export const JARDIN: P[] = [[0.25, -6.8], [6.75, -6.8], [6.75, -3.8], [11.4, -3.8], [11.4, -1.5], [3.6, -1.1], [0.25, -3.9]];
const dentro = (forma: P[], x: number, z: number) => forma.reduce((si, [ax, az], i) => { const [bx, bz] = forma[(i + 1) % forma.length]; return (az > z) !== (bz > z) && x < ax + ((bx - ax) * (z - az)) / (bz - az) ? !si : si; }, false);

function vereda(p: Piezas, suelo: Suelo) {
  const forma: P[] = [...CORDON, ...PLANTA.slice(0, 6), [ENTRADA + 2.4, 0], PLANTA[7], PLANTA[8], PLANTA[9], [25.7, -5.8]];
  const L = 0.6, pano = (a: number, b: number, c: number, d: number): Pano => [[a, c], [b, c], [b, d], [a, d]];
  // el fondo (las juntas), en paños chicos, y arriba las losas
  for (let i = -20; i < 103; i++) for (let k = -106; k < 16; k++) {
    const a = i * 0.25, c = k * 0.25, x = a + 0.125, z = c + 0.125;
    if (dentro(forma, x, z) && !dentro(JARDIN, x, z)) tendido(p, 0x857d77, suelo, pano(a, a + 0.25, c, c + 0.25), SUBE - 0.012, 1);
  }
  for (let i = -9; i < 43; i++) for (let k = -45; k < 7; k++) {
    const a = i * L + 0.012, b = a + L - 0.024, c = k * L + 0.012, d = c + L - 0.024;
    if ([[a, c], [b, c], [b, d], [a, d]].every(([x, z]) => dentro(forma, x, z) && !dentro(JARDIN, x, z))) tendido(p, new T.Color([0x9d938d, 0x968d87, 0xa59a93, 0x908884][Math.floor(azarDe(i + 40, k + 60) * 4)]).getHex(), suelo, pano(a, b, c, d), SUBE, 1.4);
  }
  // el césped, en tiras que siguen la forma
  for (let z = -6.8; z < -1.15; z += 0.25) for (let x = 0.25; x < 11.35; x += 0.25) if (dentro(JARDIN, x + 0.125, z + 0.125)) tendido(p, new T.Color([0x5f7a38, 0x688440, 0x577034][Math.floor(azarDe(Math.round(x * 4), Math.round(z * 4) + 90) * 3)]).getHex(), suelo, pano(x, x + 0.25, z, z + 0.25), SUBE + 0.01, 1);
}

/** Matas, rosas, piedras, el cartel de madera, el bicicletero y los cercos del cordón. */
function jardin(g: Piezas, f: Piezas, suelo: Suelo) {
  const alto = (x: number, z: number) => suelo(x, z) + SUBE;
  const mata = (x: number, z: number, r: number, h: number, color: number, semilla: number) => {
    for (let i = 0; i < 7; i++) { const a = (i * 2.4 + semilla), d = i ? r * 0.55 : 0; g.suma('pintado', new T.IcosahedronGeometry(1, 1).scale(r * 0.62, h * (0.45 + 0.2 * azarDe(i, semilla)), r * 0.62).rotateY(a).translate(x + Math.cos(a) * d, alto(x, z) + h * 0.4, z + Math.sin(a) * d), new T.Color(color).multiplyScalar(0.86 + 0.28 * azarDe(i + 7, semilla))); }
    for (let i = 0; i < 40; i++) { const a = azarDe(i, semilla + 2) * 6.3, d = r * Math.sqrt(azarDe(i, semilla + 3)); f.suma('pintado', new T.ConeGeometry(0.035, 0.3, 4).translate(x + Math.cos(a) * d, alto(x, z) + h * (0.95 - 0.3 * (d / r) ** 2), z + Math.sin(a) * d), new T.Color(color).multiplyScalar(1.05 + 0.3 * azarDe(i, semilla))); }
  };
  // lavandas y matas verdes contra el frente; rosas blancas al pie de la torre
  mata(1.3, -5.8, 0.75, 0.8, 0x47602f, 1); mata(2.6, -5.6, 1, 0.75, 0x7f8f78, 3); mata(4.3, -5.9, 0.85, 0.95, 0x40592c, 5); mata(5.8, -5.2, 1, 0.85, 0x899783, 7); mata(1.2, -4.5, 0.6, 0.55, 0x8a9884, 9);
  for (const [x, z] of [[8.2, -2.9], [9.1, -2.6], [10.1, -2.9]] as P[]) {
    mata(x, z, 0.5, 0.75, 0x3f5a30, x * 7);
    for (let i = 0; i < 9; i++) f.suma('pintado', new T.IcosahedronGeometry(0.06, 0).translate(x + (azarDe(i, x) - 0.5) * 0.7, alto(x, z) + 0.6 + azarDe(i, z + 9) * 0.45, z + (azarDe(i + 4, x) - 0.5) * 0.6), 0xf2efe4);
  }
  const piedra = (x: number, z: number, r: number, color: number) => g.suma('pintado', new T.IcosahedronGeometry(r, 1).scale(1.35, 0.72, 1).rotateY(x).translate(x, alto(x, z) + r * 0.45, z), color);
  piedra(5.4, -2.2, 0.34, 0xaaa59a); piedra(7.1, -1.9, 0.18, 0x9b968c);

  // el cartel de madera: dos troncos y la tabla (las letras van aparte)
  for (const x of [3.05, 4.55]) { g.suma('pintado', new T.CylinderGeometry(0.085, 0.11, 2.25, 8).translate(x, alto(x, -2.4) + 1.07, -2.4), 0x8a5326); g.suma('pintado', new T.IcosahedronGeometry(0.11, 0).translate(x, alto(x, -2.4) + 2.22, -2.4), 0x6d401d); }
  g.caja('pintado', 1.34, 0.62, 0.09, 3.8, alto(3.8, -2.4) + 0.95, -2.4, 0x9a6030);
  g.suma('pintado', new T.CylinderGeometry(0.36, 0.36, 0.09, 20).rotateX(Math.PI / 2).translate(3.8, alto(3.8, -2.4) + 1.83, -2.4), 0x9a6030);

  // el bicicletero junto al cordón, con su piedra blanca
  for (let i = 0; i < 6; i++) { const x = 6.4 + i * 0.36; for (const dz of [-0.07, 0.07]) f.suma('pintado', new T.TorusGeometry(0.24, 0.018, 5, 14, Math.PI).translate(x, alto(x, 2.6), 2.6 + dz), 0x1e2022); }
  for (const dz of [-0.22, 0.22]) g.caja('pintado', 2.2, 0.05, 0.06, 7.3, alto(7.3, 2.6), 2.6 + dz, 0x1e2022);
  piedra(8.9, 2.75, 0.34, 0xd6d3ca);

  // los cercos recortados contra el cordón, en las dos calles
  const seto = (x: number, z: number, largo: number, giro: number) => g.incluir(ADORNOS.ligustro.modelo({ largo, ancho: 0.75, alto: 0.6, color: '#3f4e24' }), new T.Matrix4().makeRotationY(giro).setPosition(x, alto(x, z), z));
  seto(12, 2.95, 4.2, 0); seto(-4.2, -9.4, 4, Math.PI / 2); seto(-4.2, -16.4, 3.4, Math.PI / 2); seto(-4.2, -23.4, 3, Math.PI / 2);
  // el cesto negro
  g.suma('pintado', new T.CylinderGeometry(0.24, 0.2, 0.8, 12).translate(-4, alto(-4, -12.2) + 0.4, -12.2), 0x222426);
}

/** Los carteles del BPN, los afiches y la luz de noche. Letras comunes y un arbolito dibujado acá: no es el logo. */
export function cartelesBpn(y: number): T.Group {
  const g = new T.Group(), hoja = laminas(g, y);
  type C = CanvasRenderingContext2D;
  const texto = (c: C, t: string, x: number, h: number, px: number, ancho: number) => { c.font = `900 ${Math.round(px)}px Arial, sans-serif`; c.fillText(t, x, h, ancho); };
  const arbol = (c: C, x: number, h: number, r: number) => {
    c.fillStyle = '#1b62ad'; c.beginPath(); c.arc(x, h, r, 0, 7); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = r * 0.12; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x, h + r * 0.68); c.lineTo(x, h - r * 0.66); for (const [a, b] of [[-0.45, 0.62], [-0.1, 0.58], [0.25, 0.46]]) { c.moveTo(x - r * b, h + r * (a - 0.18)); c.quadraticCurveTo(x, h + r * (a + 0.2), x + r * b, h + r * (a - 0.18)); } c.stroke();
  };
  const chapa = (c: C, w: number, h: number) => { c.fillStyle = '#5a2b18'; c.fillRect(0, 0, w, h); c.fillStyle = '#f7f7f3'; c.fillRect(h * 0.08, h * 0.08, w - h * 0.16, h * 0.84); arbol(c, h * 0.56, h / 2, h * 0.31); c.fillStyle = '#1d2430'; texto(c, 'BPN', (w + h * 0.85) / 2, h * 0.54, h * 0.56, w - h * 1.3); };
  const EN = (a: P, b: P) => new Pared(a, b);
  const frente = EN([0, -6.8], [6.75, -6.8]), torre = EN([6.75, -3.8], [11.5, -3.8]), costado = EN([6.75, -8.8], [6.75, -3.8]), belgrano = EN([0, -18.3], [0, -6.8]);
  hoja(frente, 1.85, 3.17, 2.7, 0.88, 0.22, 0.45, 512, chapa);
  hoja(torre, 2.9, 8.35, 2.6, 0.98, 0.1, 0.45, 512, chapa);
  hoja(costado, 3.45, 8.35, 2.2, 0.98, 0.1, 0.45, 512, chapa);
  hoja(belgrano, 10, 3.17, 2.7, 0.88, 0.22, 0.45, 512, chapa);
  // el cartel de madera del jardín, por las dos caras
  for (const [a, b] of [[[3.15, -2.34], [4.45, -2.34]], [[4.45, -2.46], [3.15, -2.46]]] as [P, P][]) {
    hoja(EN(a, b), 0.65, 1.16, 1.2, 0.5, 0.012, 0, 256, (c, w, h) => { c.fillStyle = '#f7f1e2'; texto(c, 'BPN', w / 2, h * 0.4, h * 0.62, w * 0.9); c.fillStyle = '#1b62ad'; c.fillRect(w * 0.06, h * 0.74, w * 0.88, h * 0.22); c.fillStyle = '#fff'; texto(c, 'BANCO PROVINCIA', w / 2, h * 0.855, h * 0.15, w * 0.84); });
    hoja(EN(a, b), 0.65, 1.68, 0.6, 0.6, 0.012, 0, 128, (c, w) => arbol(c, w / 2, w / 2, w * 0.46));
  }
  // los afiches de la casilla y los de las vidrieras (frases genéricas)
  const casilla = EN([11.5, -0.95], [16, -0.95]);
  for (const [u, color, a, b] of [[1.1, '#2f8f5a', 'ACÁ HAY', 'COMPROMISO'], [2.3, '#1d5fae', 'ACÁ HAY', 'MOVIMIENTO']] as const) hoja(casilla, u, 1.1, 1, 1.1, 0.085, 0.5, 256, (c, w, h) => { c.fillStyle = color; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; texto(c, a, w / 2, h * 0.36, h * 0.13, w * 0.86); texto(c, b, w / 2, h * 0.52, h * 0.14, w * 0.9); texto(c, 'BPN', w / 2, h * 0.86, h * 0.1, w * 0.5); });
  hoja(frente, 4.95, 1.5, 0.6, 0.8, 0.095, 0.3, 128, (c, w, h) => { c.fillStyle = '#23262c'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; texto(c, 'ACÁ HAY', w / 2, h * 0.3, h * 0.13, w * 0.86); texto(c, 'FUTURO', w / 2, h * 0.47, h * 0.15, w * 0.86); c.fillStyle = '#c9a23a'; c.fillRect(w * 0.2, h * 0.62, w * 0.6, h * 0.24); });
  banar(g, y, [[frente, 0.45], [frente, 3.4], [frente, 6.3], [torre, 1.6], [torre, 4.35]] as [Pared, number][], 2.3, 0.9, 2.6);
  return g;
}
