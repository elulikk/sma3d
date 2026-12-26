import * as T from 'three';
import { tendido, type Pano } from './hospital';
import { Pared, banar, laminas } from './jumbo';
import { maqueta } from './maqueta';
import type { Fotos } from './maqueta';
import { Piezas } from './piezas';
import type { Lugar, Obra, Suelo } from './singulares';
import { azarDe } from './suelos';

// Escuela Provincial N.º 274 «Padre Enrique Olivares», Gabriel Obeid y Capitán Drury: ladrillo a la vista, el ala de la entrada sobre Obeid, el ala larga
// sobre Drury con el piso alto en voladizo y, en la esquina, el cuerpo alto del techo a un agua con su chimenea. Sale de fotos de calle y de capturas de
// Google Maps (solo miradas); la planta es la de OpenStreetMap corregida, las medidas son estimadas y los fondos, supuestos. LA PUERTA NO VA EN LA ESQUINA:
// la principal da a Obeid; en la esquina hay jardín y la rampa a una puerta de costado.
// Desde la punta del cruce: x corre por Obeid (negativa hacia adentro de la manzana), z es negativa hacia adentro, por Drury.
export const ESCUELA: Lugar = { en: [305.5, -163.4], frente: 157.7 };
type P = [x: number, z: number];
/** El frente de Obeid, el fondo del cuerpo alto y la cara de Drury. */
export const FRENTE = -13.5, ALTA = -17.5, DRURY = -11.5;
export const ENTRADA: [number, number] = [-38.6, -31];
/** Las dos plantas (ids 947824186 y 947824185 del mapa): frenan al caminar y van a la ficha. */
export const PLANTA_OBEID: P[] = [[-57.8, -31], [-57.8, -16.6], [-50.6, -16.6], [-50.6, FRENTE], [-29.4, FRENTE], [-29.4, -31]];
export const PLANTA_DRURY: P[] = [[-26, -63.3], [-26, -31], [-29.4, -31], [-29.4, ALTA], [DRURY, ALTA], [DRURY, -63.3]];

const LAD = '#97624e', HONDO_LAD = '#573a30', MADERA = 0x8a4a24, VIDRIO = 0x3d5866, CHAPA = '#8f9497', FAJA = 0x6f6a60, NERVIO = 0x57534b, HIERRO = 0x1f2123, CEMENTO = 0x8d8a84, SUBE = 0.17;

export function escuela(suelo: Suelo): Obra & { fotos: Fotos; piso: Piezas; y: number } {
  const { g, f, m, pega, barra, vano, tri, muro } = maqueta(suelo, { marco: MADERA, vidrio: VIDRIO });
  const y = suelo(-35, -11) + SUBE, y0 = y + 0.85, bajo = y - 1.8;
  const [e0, e1] = ENTRADA;
  /** Cuadrilátero de techo o de faja, visto de los dos lados. */
  const paño = (que: string, color: string, a: T.Vector3Tuple, b: T.Vector3Tuple, c: T.Vector3Tuple, d: T.Vector3Tuple) => tri(que, color, [a, b, c, a, c, d, a, c, b, a, d, c]);
  /** La faja de chapa acanalada bajo el alero: tira oscura con un nervio cada 28 cm. */
  const faja = (l: 's' | 'o' | 'e', at: number, a: number, b: number, h: number, alto: number) => {
    pega(g, FAJA, l, at, (a + b) / 2, y + h, b - a, alto, 0.12); for (let u = a + 0.14; u < b; u += 0.28) pega(f, NERVIO, l, at, u, y + h + 0.03, 0.07, alto - 0.06, 0.03, 0.12);
    pega(g, 0x454039, l, at, (a + b) / 2, y + h + alto, b - a + 0.1, 0.09, 0.2);
  };
  /** La reja de planchuelas acostadas de la planta baja. */
  const reja = (l: 's' | 'e', at: number, a: number, b: number, h0: number, h1: number) => {
    for (let h = h0; h <= h1; h += 0.26) pega(f, 0x96492c, l, at, (a + b) / 2, h, b - a, 0.07, 0.03, 0.14);
    for (let u = a; u <= b + 0.01; u += (b - a) / Math.max(1, Math.round((b - a) / 1.1))) pega(g, 0x6e3522, l, at, u, h0 - 0.05, 0.07, h1 - h0 + 0.15, 0.04, 0.14);
  };
  /** Ventanal de madera con la banderola arriba. */
  const ventanal = (l: 's' | 'e', at: number, u: number, h: number, w: number, alto: number, hojas: number) => {
    vano(l, at, u, h, w, alto, hojas); pega(f, MADERA, l, at, u, h + alto * 0.7, w, 0.08, 0.06, 0.05);
  };

  // ---------- el ala de la entrada, sobre Obeid: planta baja levantada 85 cm y piso alto
  for (const [a, b] of [[-50.6, e0], [e1, -29.4]]) muro('ladrillo', LAD, [a, b, -31, FRENTE], bajo, y0 + 2.75);
  muro('ladrillo', HONDO_LAD, [e0, e1, -31, -15.8], bajo, y0 + 2.75);
  muro('ladrillo', LAD, [-50.6, -29.4, -31, FRENTE], y0 + 2.75, y + 6.75);
  muro('ladrillo', LAD, [-57.8, -50.6, -31, -16.6], bajo, y + 6.75);
  // el porche: piso, cielorraso blanco, el pilar del medio y las puertas de madera al fondo
  g.caja('pintado', e1 - e0, y0 - bajo, 2.3, (e0 + e1) / 2, bajo, -14.65, CEMENTO);
  g.caja('pintado', e1 - e0, 0.06, 2.3, (e0 + e1) / 2, y0 + 2.69, -14.65, 0x8d8a82);
  muro('ladrillo', LAD, [-35.2, -34.45, -14.25, FRENTE + 0.02], y0, y0 + 2.75);
  for (const [a, b] of [[e0 + 0.35, -35.4], [-34.25, e1 - 0.25]]) {
    const w = b - a, u = (a + b) / 2;
    pega(g, MADERA, 's', -15.8, u, y0, w, 2.55, 0.05);
    for (let i = 0; i < 4; i++) { const x = a + (w * (i + 0.5)) / 4; pega(g, VIDRIO, 's', -15.8, x, y0 + 0.95, w / 4 - 0.14, 1.0, 0.012, 0.05); pega(g, 0xc9d3c8, 's', -15.8, x, y0 + 0.12, w / 4 - 0.16, 0.65, 0.012, 0.05); pega(g, VIDRIO, 's', -15.8, x, y0 + 2.08, w / 4 - 0.14, 0.38, 0.012, 0.05); }
    pega(f, 0xc8a24a, 's', -15.8, u + 0.12, y0 + 1.05, 0.05, 0.35, 0.05, 0.07);
  }
  for (const x of [-36.9, -32.7]) f.caja('pintado', 1.2, 0.07, 0.16, x, y0 + 2.6, -14.2, 0xf4f1e4);
  // la escalinata y sus cinco escalones
  for (let i = 0; i < 5; i++) g.caja('pintado', e1 - e0 + 1.8, y + 0.17 * (i + 1) - bajo, 0.34, (e0 + e1) / 2, bajo, FRENTE + 1.53 - i * 0.34, i % 2 ? 0x86837c : 0x918e87);
  // ventanas con reja a la izquierda de la puerta
  for (const u of [-48.3, -44.6, -40.9]) { ventanal('s', FRENTE, u, y0 + 0.65, 3.1, 1.85, 4); reja('s', FRENTE, u - 1.6, u + 1.6, y0 + 0.65, y0 + 2.5); }
  ventanal('s', -16.6, -54.2, y0 + 0.65, 3.4, 1.85, 4); reja('s', -16.6, -56, -52.4, y0 + 0.65, y0 + 2.5);
  // piso alto
  for (const u of [-48.3, -44.6, -40.9]) ventanal('s', FRENTE, u, y + 4.75, 3.1, 1.75, 4);
  ventanal('s', -16.6, -54.2, y + 4.6, 3.4, 1.75, 4);
  ventanal('s', FRENTE, -37, y + 5.3, 3.6, 1.3, 5); ventanal('s', FRENTE, -32.2, y + 5.0, 3.8, 1.6, 5);
  // la pilastra que separa, el farol, la mirilla y la bajada blanca
  muro('ladrillo', LAD, [-34.9, -34.35, FRENTE - 0.1, FRENTE + 0.14], y0 + 2.75, y + 6.75);
  g.suma('pintado', new T.SphereGeometry(0.2, 12, 8).translate(-34.62, y + 5.95, FRENTE + 0.34), 0xf6f3e6);
  barra(f, 0xd6d6d0, [-29.65, y + 6.7, FRENTE + 0.1], [-29.65, y + 0.1, FRENTE + 0.1], 0.09);
  f.suma('pintado', new T.SphereGeometry(0.11, 10, 6).translate(-33.2, y + 5.1, FRENTE + 0.08), 0x26282a);
  // alero, faja acanalada y el techo de chapa que sube hacia atrás
  faja('s', FRENTE + 0.55, -50.9, -29.4, 6.62, 0.62);
  g.caja('pintado', 21.5, 0.08, 0.66, -40.15, y + 6.62, FRENTE + 0.3, 0x6a3a22);
  for (const [a, b, z] of [[-50.9, -29.4, FRENTE + 0.85], [-58.1, -50.9, -15.9]] as const) {
    paño('chapa', CHAPA, [a, y + 7.3, z], [b, y + 7.3, z], [b, y + 9.9, -31.3], [a, y + 9.9, -31.3]);
    for (let x = a + 0.3; x < b; x += 0.6) barra(f, 0x767b7e, [x, y + 7.33, z], [x, y + 9.93, -31.3], 0.05);
    for (const x of [a + 0.31, b - 0.02]) tri('ladrillo', LAD, [[x, y + 6.7, z - 0.5], [x, y + 9.8, -31], [x, y + 6.7, -31], [x, y + 6.7, z - 0.5], [x, y + 6.7, -31], [x, y + 9.8, -31]]);
    tri('ladrillo', LAD, [[a + 0.3, y + 6.7, -31], [b, y + 9.85, -31], [b, y + 6.7, -31], [a + 0.3, y + 6.7, -31], [a + 0.3, y + 9.85, -31], [b, y + 9.85, -31]]);
  }
  faja('s', -16.05, -58.1, -50.9, 6.62, 0.62);

  // ---------- el cuerpo alto de la esquina: un agua quebrada, con lo más alto pasando el medio
  const TOPE: P[] = [[-29.4, 12.2], [-21, 13.7], [DRURY, 7.3]];
  { const s = new T.Shape([[-29.4, -1.8], [DRURY, -1.8], ...[...TOPE].reverse()].map(([x, h]) => new T.Vector2(x, h)));
    m.suma('ladrillo', new T.ExtrudeGeometry(s, { depth: ALTA + 24.4, bevelEnabled: false }).translate(0, y, -24.4), LAD); }
  for (let i = 0; i < 2; i++) { const [ax, ah] = TOPE[i], [bx, bh] = TOPE[i + 1];
    paño('chapa', '#5d6164', [ax, y + ah + 0.16, ALTA + 0.18], [bx, y + bh + 0.16, ALTA + 0.18], [bx, y + bh + 0.16, -24.6], [ax, y + ah + 0.16, -24.6]);
    for (const z of [ALTA + 0.14, -24.5]) barra(g, 0x4a463f, [ax, y + ah + 0.06, z], [bx, y + bh + 0.06, z], 0.2); }
  muro('ladrillo', LAD, [-29.4, -26, -31, -24.4], bajo, y + 7);
  // la chimenea de chapa negra, por fuera
  g.suma('pintado', new T.CylinderGeometry(0.2, 0.2, 10.4, 12).translate(-21.8, y + 4.6 + 5.2, ALTA + 0.28), 0x33302c);
  g.suma('pintado', new T.CylinderGeometry(0.3, 0.3, 0.25, 12).translate(-21.8, y + 15.1, ALTA + 0.28), 0x8b8d8a);
  for (const h of [6.5, 9, 11.5, 13.2]) f.caja('pintado', 0.52, 0.09, 0.3, -21.8, y + h, ALTA + 0.14, 0x4c4a46);
  for (const [x, h] of [[-23.2, 6.2], [-23.55, 5.6]]) barra(f, 0x7b7e7c, [x, y + h, ALTA + 0.14], [x, y + 0.4, ALTA + 0.14], 0.14);
  // la ventana saliente del piso alto, con su techito de chapa
  muro('madera', '#8a5a32', [-19.6, -15.6, ALTA, ALTA + 0.55], y + 3.2, y + 5.7);
  for (const u of [-19, -18, -17, -16.15]) { vano('s', ALTA + 0.55, u, y + 3.5, 0.78, 1.95, 2); pega(f, MADERA, 's', ALTA + 0.55, u, y + 4.5, 0.82, 0.07, 0.06, 0.05); }
  paño('chapa', '#4a4e52', [-20.1, y + 5.75, ALTA + 1.05], [-15.1, y + 5.75, ALTA + 1.05], [-15.6, y + 6.55, ALTA], [-19.6, y + 6.55, ALTA]);
  for (const [x, s] of [[-20.1, -19.6], [-15.1, -15.6]]) tri('madera', '#6d3f24', [[x, y + 5.73, ALTA + 1.05], [s, y + 6.53, ALTA], [s, y + 5.73, ALTA], [x, y + 5.73, ALTA + 1.05], [s, y + 5.73, ALTA], [s, y + 6.53, ALTA]]);
  g.caja('pintado', 4.6, 0.3, 0.7, -17.6, y + 2.9, ALTA + 0.35, CEMENTO);
  // la puerta de costado, hundida bajo la ventana, y las ventanitas
  pega(g, 0x2b2320, 's', ALTA, -17.6, y + 0.1, 2.6, 2.5, 0.03); pega(g, MADERA, 's', ALTA, -17.6, y + 0.1, 1.5, 2.2, 0.05, 0.03);
  for (const x of [-17.95, -17.25]) pega(g, VIDRIO, 's', ALTA, x, y + 1.1, 0.5, 0.95, 0.012, 0.08);
  for (const [u, h, w] of [[-13.4, 2.2, 2.4], [-24.6, 6.9, 1.1]]) { vano('s', ALTA, u, y + h, w, 0.65, 3); }
  vano('e', DRURY, -20.4, y + 2.0, 2.6, 0.7, 4); vano('e', DRURY, -23, y + 5.1, 0.9, 0.55, 1);

  // ---------- el ala de Drury: planta baja rehundida, piso alto en voladizo y siete paños de ventanas
  const VUELA = DRURY + 0.4;
  muro('ladrillo', LAD, [-26, DRURY, -63.3, -24.4], bajo, y + 3.25);
  muro('ladrillo', LAD, [-26, VUELA, -63.3, -24.4], y + 3.25, y + 6.6);
  g.caja('pintado', 0.5, 0.16, 38.9, DRURY + 0.2, y + 3.12, -43.85, 0x6a3a28);
  for (let i = 0; i < 8; i++) {
    const zc = -27 - i * 4.7;
    ventanal('e', VUELA, zc, y + 4.3, 3.9, 1.85, 4);
    ventanal('e', DRURY, zc, y + 0.95, 4.2, 1.95, 4); reja('e', DRURY, zc - 2.15, zc + 2.15, y + 0.95, y + 2.9);
    if (i < 7) muro('ladrillo', LAD, [DRURY, DRURY + 0.3, zc - 2.55, zc - 2.15], bajo, y + 3.25);
    muro('ladrillo', LAD, [VUELA, VUELA + 0.14, zc - 2.55, zc - 2.15], y + 4.3, y + 6.6);
  }
  pega(f, 0xd9d6cc, 'e', VUELA, -52.6, y + 3.55, 1.5, 0.6, 0.04);
  faja('e', VUELA + 0.4, -63.6, -24.4, 6.5, 0.6);
  g.caja('pintado', 0.5, 0.08, 39.2, VUELA + 0.2, y + 6.5, -44, 0x6a3a22);
  paño('chapa', CHAPA, [VUELA + 0.65, y + 7.18, -63.7], [VUELA + 0.65, y + 7.18, -24.4], [-26.3, y + 9.5, -24.4], [-26.3, y + 9.5, -63.7]);
  for (let z = -63.4; z < -24.5; z += 0.6) barra(f, 0x767b7e, [VUELA + 0.65, y + 7.21, z], [-26.3, y + 9.53, z], 0.05);
  tri('ladrillo', LAD, [[VUELA, y + 6.55, -63.3], [-26, y + 9.4, -63.3], [-26, y + 6.55, -63.3], [VUELA, y + 6.55, -63.3], [-26, y + 6.55, -63.3], [-26, y + 9.4, -63.3]]);
  paño('ladrillo', LAD, [-26, y + 6.55, -63.3], [-26, y + 9.4, -63.3], [-26, y + 9.4, -24.4], [-26, y + 6.55, -24.4]);

  // ---------- la escalera de emergencia, blanca, en la otra punta de Drury
  { const x = -9.9, za = -51.5, zb = -57, n = 17, alto = 3.3, BLANCO = 0xe4e4de;
    for (let i = 0; i < n; i++) g.caja('pintado', 1.25, 0.05, 0.3, x, y + ((i + 1) * alto) / n - 0.05, za + ((zb - za) * (i + 0.5)) / n, 0xa9aaa4);
    g.caja('pintado', 1.6, 0.1, 1.5, x - 0.2, y + alto - 0.1, zb - 0.7, 0xa9aaa4);
    for (const dx of [-0.65, 0.65]) {
      barra(g, BLANCO, [x + dx, y + 0.05, za], [x + dx, y + alto, zb], 0.1);
      for (const h of [0.55, 1.05]) barra(g, BLANCO, [x + dx, y + h, za], [x + dx, y + alto + h, zb], 0.06);
      for (let i = 0; i <= 8; i++) barra(f, BLANCO, [x + dx, y + (alto * i) / 8, za + ((zb - za) * i) / 8], [x + dx, y + (alto * i) / 8 + 1.05, za + ((zb - za) * i) / 8], 0.05);
    }
    for (const z of [zb - 0.1, zb - 1.35]) barra(g, BLANCO, [x + 0.45, bajo, z], [x + 0.45, y + alto, z], 0.12);
    pega(g, MADERA, 'e', VUELA + 0.14, zb - 0.7, y + 3.35, 1.1, 2.2, 0.05);
  }

  const p = new Piezas(); vereda(p, suelo); jardin(g, f, suelo);
  return { gruesa: g, fina: f, piso: p, fotos: m, y };
}

/** El cordón: Obeid en z = -6, Drury en x = -6 y la curva de la punta, medidos del mapa. */
export const CORDON: P[] = [[-58, -6], [-10.7, -5.8], [-9.5, -6], [-8.3, -6.5], [-7.3, -7.3], [-6.5, -8.3], [-6, -9.5], [-6, -63.3]];
/** Hasta dónde llega la baldosa; de ahí para adentro es pasto. */
const BORDE: P[] = [[-58, -8.7], [-11, -8.7], [-9.6, -9.6], [-8.7, -11], [-8.7, -63.3]];

function vereda(p: Piezas, suelo: Suelo) {
  const pano = (a: number, b: number, c: number, d: number): Pano => [[a, c], [b, c], [b, d], [a, d]];
  const entre = (a: P, b: P, c: P, d: P, color: number) => tendido(p, color, suelo, [a, b, c, d], SUBE - 0.03, 1);
  // el fondo de juntas: las dos fajas y la punta
  entre([-58, -8.7], [-58, -6], [-11, -6], [-11, -8.7], 0x6f6c68);
  entre([-8.7, -11], [-6, -11], [-6, -63.3], [-8.7, -63.3], 0x6f6c68);
  const punta: P[] = [BORDE[1], ...CORDON.slice(1, 7), BORDE[3], BORDE[2]];
  for (let i = 1; i < punta.length - 1; i++) tendido(p, 0x827e79, suelo, [punta[0], punta[i], punta[i + 1], punta[i + 1]], SUBE - 0.02, 1);
  // las baldosas
  const losa = (a: number, c: number, i: number, k: number) => tendido(p, new T.Color([0x99958f, 0x928e89, 0xa19d96, 0x8d8a85][Math.floor(azarDe(i, k) * 4)]).getHex(), suelo, pano(a + 0.015, a + 0.645, c + 0.015, c + 0.645), SUBE, 1.4);
  for (let i = 0; i < 71; i++) for (let k = 0; k < 4; k++) losa(-57.9 + i * 0.66, -8.65 + k * 0.66, i + 3, k + 9);
  for (let i = 0; i < 4; i++) for (let k = 0; k < 79; k++) losa(-8.65 + i * 0.66, -63.2 + k * 0.66, i + 50, k + 2);
  // el pasto, y la explanada de la entrada
  const pasto = (a: number, b: number, c: number, d: number) => {
    for (let x = a; x < b - 0.01; x += 1) for (let z = c; z < d - 0.01; z += 1) tendido(p, new T.Color([0x5d6f37, 0x66753c, 0x566934, 0x6b6c3d][Math.floor(azarDe(Math.round(x * 3), Math.round(z * 3) + 70) * 4)]).getHex(), suelo, pano(x, Math.min(x + 1, b), z, Math.min(z + 1, d)), SUBE - 0.004, 1);
  };
  pasto(-58, -39.5, -16.6, -8.7); pasto(-30.1, -11, -13.5, -8.7); pasto(-29.4, -8.7, -17.5, -13.5); pasto(-11, -8.7, -13.5, -11); pasto(DRURY, -8.7, -63.3, -17.5);
  tendido(p, 0x8f8b84, suelo, pano(-39.5, -30.1, FRENTE, -8.7), SUBE, 1);
}

/** La rampa de la punta, los cordones de ladrillo, los cercos, las matas, el poste de los nombres y el gabinete. */
function jardin(g: Piezas, f: Piezas, suelo: Suelo) {
  const alto = (x: number, z: number) => suelo(x, z) + SUBE;
  const { barra } = maqueta(suelo);
  const linea = (a: P, b: P, h: number, grueso: number, color: number, p = g) => barra(p, color, [a[0], alto(...a) + h, a[1]], [b[0], alto(...b) + h, b[1]], grueso);
  // el cordoncito de ladrillo entre la vereda y el pasto
  const borde: P[] = [[-58, -8.75], [-39.6, -8.75]]; linea(borde[0], borde[1], 0.06, 0.2, 0x84594a);
  for (let i = 0; i < BORDE.length - 1; i++) { const a: P = i ? BORDE[i] : [-30, -8.75], b = BORDE[i + 1]; if (i === 1) continue; linea(a, b, 0.06, 0.2, 0x84594a); }
  // la rampa a la puerta de costado, con sus dos barandas negras
  const a: P = [-9.9, -9.9], b: P = [-17.4, -16.9], lado: P = [0.62, -0.66];
  tendido(g, 0x8b8882, suelo, [[a[0] - lado[0], a[1] - lado[1]], [a[0] + lado[0], a[1] + lado[1]], [b[0] + lado[0], b[1] + lado[1]], [b[0] - lado[0], b[1] - lado[1]]], SUBE + 0.03, 1);
  const baranda = (p: P, q: P) => {
    linea(p, q, 1, 0.07, HIERRO); linea(p, q, 0.55, 0.045, HIERRO, f);
    const n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 1.3));
    for (let i = 0; i <= n; i++) { const x = p[0] + ((q[0] - p[0]) * i) / n, z = p[1] + ((q[1] - p[1]) * i) / n; barra(g, HIERRO, [x, alto(x, z), z], [x, alto(x, z) + 1.02, z], 0.06); }
  };
  for (const s of [-1, 1]) baranda([a[0] + s * lado[0], a[1] + s * lado[1]], [b[0] + s * lado[0], b[1] + s * lado[1]]);
  baranda([-18.2, -16.2], [-28.6, -16.2]);
  // el cerco de estacas grises sobre Obeid y la baranda de atrás
  for (const [x0, x1] of [[-57.6, -40], [-29.8, -23.5]]) {
    for (let x = x0; x <= x1; x += 0.24) { const p = x > x0 + 0.1 ? f : g; p.caja('pintado', 0.09, 0.78 + 0.05 * azarDe(Math.round(x * 9), 3), 0.05, x, alto(x, -9.05), -9.05, 0x9b958a); }
    for (const h of [0.28, 0.6]) linea([x0, -9.09], [x1, -9.09], h, 0.06, 0x8a847a);
    baranda([x0, -10.4], [x1, -10.4]);
  }
  const mata = (x: number, z: number, r: number, h: number, color: number, s: number) => {
    for (let i = 0; i < 6; i++) { const an = i * 2.4 + s, d = i ? r * 0.55 : 0; g.suma('pintado', new T.IcosahedronGeometry(1, 1).scale(r * 0.62, h * (0.42 + 0.22 * azarDe(i, s)), r * 0.62).rotateY(an).translate(x + Math.cos(an) * d, alto(x, z) + h * 0.42, z + Math.sin(an) * d), new T.Color(color).multiplyScalar(0.85 + 0.3 * azarDe(i + 5, s))); }
  };
  mata(-28.6, -12, 1, 1.9, 0x3f5531, 3); // el arbusto a la derecha de la escalinata
  for (let i = 0; i < 8; i++) mata(-10, -26.5 - i * 3 - azarDe(i, 4), 0.42, 0.6 + 0.3 * azarDe(i, 9), i % 3 ? 0x4c6032 : 0x7d5030, i + 11);
  for (const [x, z, r] of [[-12.5, -13, 0.42], [-14, -12.2, 0.28], [-24, -11, 0.35]]) g.suma('pintado', new T.IcosahedronGeometry(r, 1).scale(1.3, 0.65, 1).translate(x, alto(x, z) + r * 0.4, z), 0x8f8a80);
  // el poste de los nombres de calle, en la punta, y el gabinete gris de Drury
  g.caja('pintado', 0.14, 3.1, 0.14, -8, alto(-8, -8), -8, 0x6d5b48);
  g.caja('pintado', 0.6, 0.45, 0.6, -7.2, alto(-7.2, -41), -41, 0x8f8c86); g.caja('pintado', 0.5, 0.95, 0.75, -7.2, alto(-7.2, -41) + 0.45, -41, 0xb9bbb6);
  // un cesto negro frente a la entrada
  g.suma('pintado', new T.CylinderGeometry(0.24, 0.2, 0.8, 12).translate(-29, alto(-29, -7) + 0.4, -7), 0x222426);
}

/** Las letras de la fachada, el escudo, el cartel de madera, los de las calles, las pintadas y la luz de noche. */
export function cartelesEscuela(y: number): T.Group {
  const g = new T.Group(), hoja = laminas(g, y);
  type C = CanvasRenderingContext2D;
  const obeid = new Pared([-50.6, FRENTE], [-29.4, FRENTE]), u = (x: number) => x + 50.6;
  // letras corpóreas blancas, finas, con su sombra
  const letras = (t: string) => (c: C, w: number, h: number) => { c.font = `300 ${Math.round(h * 0.98)}px "Century Gothic", "Trebuchet MS", Arial, sans-serif`; c.lineWidth = h * 0.045; const txt = t.split('').join(' '); c.fillStyle = c.strokeStyle = 'rgba(20,10,8,.55)'; c.fillText(txt, w / 2 + 6, h * 0.55 + 6, w * 0.96); c.strokeText(txt, w / 2 + 6, h * 0.55 + 6, w * 0.96); c.fillStyle = c.strokeStyle = '#f2f0e8'; c.fillText(txt, w / 2, h * 0.54, w * 0.96); c.strokeText(txt, w / 2, h * 0.54, w * 0.96); };
  hoja(obeid, u(-36.9), 4.35, 4.3, 0.75, 0.1, 0, 1024, letras('ESCUELA'));
  hoja(obeid, u(-36.9), 3.52, 2.1, 0.7, 0.1, 0, 512, letras('274'));
  hoja(obeid, u(-33.75), 3.75, 0.8, 0.95, 0.19, 0, 256, (c, w, h) => { c.fillStyle = '#efeee8'; c.beginPath(); c.ellipse(w / 2, h / 2, w * 0.48, h * 0.48, 0, 0, 7); c.fill(); c.strokeStyle = '#3d6b4a'; c.lineWidth = w * 0.05; c.beginPath(); c.ellipse(w / 2, h / 2, w * 0.34, h * 0.36, 0, 0.4, 2.75); c.stroke(); c.fillStyle = '#6fa3cf'; c.beginPath(); c.ellipse(w / 2, h / 2, w * 0.19, h * 0.25, 0, Math.PI, 0); c.fill(); c.fillStyle = '#c9a23a'; c.beginPath(); c.arc(w / 2, h * 0.24, w * 0.09, 0, 7); c.fill(); });
  hoja(obeid, u(-31.55), 3.62, 3.3, 1.15, 0.1, 0.35, 1024, (c, w, h) => {
    c.fillStyle = '#b47c3e'; c.beginPath(); c.roundRect(4, 4, w - 8, h - 8, h * 0.22); c.fill(); c.strokeStyle = '#8a5a28'; c.lineWidth = 6; c.stroke();
    c.fillStyle = '#2b1a0c'; c.font = `700 ${Math.round(h * 0.2)}px Georgia, serif`; c.fillText('ESCUELA PROVINCIAL N.º 274', w / 2, h * 0.32, w * 0.88);
    c.font = `italic 700 ${Math.round(h * 0.3)}px "Segoe Script", "Brush Script MT", cursive`; c.fillText('Padre Enrique Olivares', w / 2, h * 0.68, w * 0.9);
  });
  // los nombres de las calles en el poste de la punta
  const chapa = (t: string, abajo: string) => (c: C, w: number, h: number) => { c.fillStyle = '#5a3a24'; c.fillRect(0, 0, w, h); c.fillStyle = '#f4ead6'; c.font = `700 ${Math.round(h * 0.36)}px Arial, sans-serif`; c.fillText(t, w / 2, h * 0.36, w * 0.9); c.font = `700 ${Math.round(h * 0.28)}px Arial, sans-serif`; c.fillText(abajo, w / 2, h * 0.74, w * 0.9); };
  for (const [p, q] of [[[-8.5, -7.9], [-7.5, -7.9]], [[-7.5, -8.1], [-8.5, -8.1]]] as [P, P][]) hoja(new Pared(p, q), 0.5, 2.55, 0.95, 0.45, 0.012, 0, 256, chapa('G. Obeid', '700 - 800'));
  for (const [p, q] of [[[-7.9, -7.5], [-7.9, -8.5]], [[-8.1, -8.5], [-8.1, -7.5]]] as [P, P][]) hoja(new Pared(p, q), 0.5, 2.05, 0.95, 0.45, 0.012, 0, 256, chapa('Cap. Drury', '1000 - 900'));
  // pintadas: garabatos sin texto, como se ven en las paredes de la esquina
  const pintada = (semilla: number, color: string) => (c: C, w: number, h: number) => {
    c.lineCap = c.lineJoin = 'round';
    for (let n = 0; n < 5; n++) {
      const x0 = w * (0.06 + n * 0.17);
      const trazo = () => { c.beginPath(); c.moveTo(x0, h * (0.3 + 0.5 * azarDe(n, semilla))); for (let i = 1; i < 6; i++) c.quadraticCurveTo(x0 + w * 0.2 * azarDe(i, n + semilla), h * azarDe(i + 9, n + semilla), x0 + w * 0.16 * azarDe(i + 3, n), h * (0.12 + 0.76 * azarDe(i + n, semilla + 5))); c.stroke(); };
      c.strokeStyle = '#1d1c20'; c.lineWidth = h * 0.1; trazo(); c.strokeStyle = color; c.lineWidth = h * 0.05; trazo();
    }
  };
  const alta = new Pared([-29.4, ALTA], [DRURY, ALTA]), drury = new Pared([DRURY, -17.5], [DRURY, -24.4]);
  hoja(alta, 15.6, 0.3, 3.4, 1.5, 0.03, 0, 512, pintada(3, '#e8e8ee'));
  hoja(alta, 5, 0.4, 2.6, 1.1, 0.03, 0, 256, pintada(8, '#4a86c8'));
  hoja(drury, 3.3, 0.3, 4.6, 1.7, 0.03, 0, 512, pintada(14, '#d9dbe2'));
  hoja(obeid, u(-42.8), 0.2, 2.2, 0.55, 0.03, 0, 256, pintada(21, '#3b6fd0'));
  banar(g, y, [[obeid, u(-37)], [obeid, u(-32.6)]], 2.4, 3.4, 2.4);
  return g;
}
