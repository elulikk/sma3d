import * as T from 'three';
import { ADORNOS } from './adornos';
import { tendido, type Pano } from './hospital';
import { Pared, laminas } from './jumbo';
import { maqueta } from './maqueta';
import type { Fotos } from './maqueta';
import { Piezas } from './piezas';
import type { Lugar, Obra, Suelo } from './singulares';
import { azarDe } from './suelos';

// Vía Bon, el kiosco de Gral. Roca 1032 (frente a la plaza Sarmiento), con los dos edificios de al lado y la vereda. El kiosco está en la planta baja de una
// casa blanca de techos bordó, con un alero de tejuela; a la izquierda, la torre de ladrillo de una hostería con su porche de madera, y a la derecha un edificio
// blanco con entramado verdoso y galería de cerchas. Sale de fotos y capturas de calle de 2022 y 2026, solo miradas: anchos y alturas son estimados (±15 %), y
// los contrafrentes, supuestos. x corre por Roca (+x hacia Sarmiento), la línea de edificación es z = 0 y la calle está en +z.
export const VIABON: Lugar = { en: [425.13, 295.77], frente: 157 };
type P = [x: number, z: number];
const FONDO = -30.9;
export const TORRE_X: P = [-15.9, -2.8], CASA_X: P = [-2.8, 10.6], VERDE_X: P = [10.6, 22.5];
const planta = ([a, b]: P): P[] => [[a, FONDO], [a, 0], [b, 0], [b, FONDO]];
export const PLANTAS: Record<string, P[]> = { '836638794': planta(TORRE_X), '836638793': planta(CASA_X), '836638792': planta(VERDE_X) };
/** El kiosco: de dónde a dónde, a lo largo del frente. */
export const KIOSCO: P = [2.45, 7.5];
const PASO: P = [7.7, 10.25], VEREDA = 2.5, SUBE = 0.17;

const BLANCO = '#f0ede4', LADRILLO = '#8f6d5b', MADERA = 0x6b4428, MIEL = 0x9a6b3e, BORDO = 0x6e3830, OSCURO = 0x2a2624, AMARILLO = 0xffc400, ROJO = 0xc9271f, ENTRAMADO = 0x6f7a6c, PIEDRA = '#b7ab97';
const FRENTE = new Pared([0, 0], [1, 0]); // u = x

export function viabon(suelo: Suelo): Obra & { fotos: Fotos; piso: Piezas; y: number } {
  const { g, f, m, piso: nivel, pega, barra, vano, balcon, tri, dosAguas, muro } = maqueta(suelo, { alero: MADERA, canto: BORDO, marco: MADERA, vidrio: 0x2c3a42, techo: '#5a4038' });
  const y = nivel([TORRE_X[0], VERDE_X[1], FONDO, 0]) - 0.14;
  /** Caja entre dos x, dos alturas (sobre el piso) y dos z. */
  const c = (p: Piezas, color: T.ColorRepresentation, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => p.caja('pintado', x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, y + y0, (z0 + z1) / 2, color);
  const foto = (que: string, color: string, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => muro(que, color, [x0, x1, z0, z1], y + y0, y + y1);
  /** Faldón que baja hacia la calle, de (z0, y0) arriba a (z1, y1) abajo, con su cielo raso de tablas y el canto. */
  const faldon = (x0: number, x1: number, z0: number, y0: number, z1: number, y1: number, que: string, color: string, madera = MIEL) => {
    const A: T.Vector3Tuple = [x0, y + y1, z1], B: T.Vector3Tuple = [x1, y + y1, z1], C: T.Vector3Tuple = [x1, y + y0, z0], D: T.Vector3Tuple = [x0, y + y0, z0];
    tri(que, color, [A, B, C, A, C, D]);
    const l = Math.hypot(z1 - z0, y0 - y1); g.suma('pintado', new T.BoxGeometry(x1 - x0, 0.08, l).rotateX(Math.atan2(y0 - y1, z1 - z0)).translate((x0 + x1) / 2, y + (y0 + y1) / 2 - 0.07, (z0 + z1) / 2), madera);
    c(g, MADERA, x0, x1, y1 - 0.17, y1 - 0.01, z1 - 0.09, z1);
  };
  const ventana = (at: number, u: number, h: number, w: number, alto: number, marco: T.ColorRepresentation, cols: number, filas: number) => {
    pega(g, marco, 's', at, u, y + h - 0.09, w + 0.18, alto + 0.18, 0.06); pega(g, 0x3a4a52, 's', at, u, y + h, w, alto, 0.02, 0.06);
    for (let i = 1; i < cols; i++) pega(i * 2 === cols ? g : f, marco, 's', at, u - w / 2 + (i * w) / cols, y + h, i * 2 === cols ? 0.09 : 0.035, alto, 0.04, 0.07);
    for (let j = 1; j < filas; j++) pega(f, marco, 's', at, u, y + h + (j * alto) / filas, w, 0.035, 0.04, 0.07);
    pega(f, 0xbdb8ad, 's', at, u, y + h - 0.15, w + 0.3, 0.07, 0.15);
  };

  // ================= la casa del kiosco =================
  const [a, b] = CASA_X, PB = 3.15, ARRIBA = 6.25;
  // planta baja: fondo macizo, pilares al frente y el paso abierto a la derecha
  foto('revoque', BLANCO, a, PASO[0], -1, PB, FONDO, -0.4); foto('revoque', BLANCO, PASO[0], b, -1, PB, FONDO, -7);
  foto('revoque', BLANCO, a, a + 0.18, -1, PB, -0.4, 0); foto('revoque', BLANCO, 1.2, 1.62, -1, PB, -0.4, 0); foto('revoque', BLANCO, 2.3, KIOSCO[0], -1, PB, -0.4, 0);
  foto('revoque', BLANCO, KIOSCO[1], PASO[0], -1, PB, -0.4, 0); foto('revoque', BLANCO, PASO[1], b, -1, PB, -7, 0);
  // el local de vidrio oscuro y la puerta de madera
  c(g, OSCURO, a + 0.18, 1.2, 0, 2.75, -0.34, -0.2); c(g, BLANCO, a + 0.18, 1.2, 2.75, PB, -0.4, -0.05);
  for (const x of [a + 0.2, -0.9, 0.12, 1.14]) c(g, OSCURO, x, x + 0.07, 0, 2.75, -0.2, -0.12);
  c(g, OSCURO, a + 0.2, 1.2, 2.2, 2.28, -0.2, -0.13); c(f, 0xbfc3c4, 0.24, 0.29, 0.9, 1.5, -0.2, -0.13);
  c(g, 0xa06c3c, 1.62, 2.3, 0, 2.35, -0.3, -0.16); c(f, 0x7a4f2a, 1.72, 2.2, 0.2, 2.1, -0.16, -0.14); c(f, 0xc9ccc8, 2.12, 2.17, 1.05, 1.2, -0.16, -0.1); c(g, BLANCO, 1.62, 2.3, 2.35, PB, -0.4, -0.05);

  // ---------- el kiosco: carpintería amarilla, tres paños de vidriera y la puerta a la derecha; lo de adentro lo pinta cartelesViabon
  const [k0, k1] = KIOSCO;
  c(g, 0x4a3a24, k0, k1, 0, 2.55, -0.4, -0.28);
  c(g, AMARILLO, k0, k1, 0, 0.42, -0.28, -0.02); c(g, AMARILLO, k0, k1, 2.42, 2.55, -0.28, -0.02); c(g, ROJO, k0, k1, 0, 0.07, -0.02, 0);
  for (const x of [k0, 3.73, 5.01, 6.3, k1 - 0.12]) c(g, AMARILLO, x, x + 0.12, 0, 2.55, -0.28, -0.02);
  for (const [x0, x1] of [[k0 + 0.12, 3.73], [3.85, 5.01], [5.13, 6.3]]) c(f, AMARILLO, x0, x1, 0.42, 0.5, -0.26, -0.1);
  c(f, AMARILLO, 6.42, k1 - 0.12, 0.95, 1.05, -0.26, -0.08); c(f, 0xd8dad6, 6.52, 6.56, 0.95, 1.45, -0.08, -0.04);
  // el cartel corrido (la cara la pinta cartelesViabon), el disco de arriba a la izquierda y el matafuego
  c(g, ROJO, k0 - 0.05, k1 + 0.05, 2.55, 3.08, -0.28, 0.08);
  g.suma('pintado', new T.CylinderGeometry(0.24, 0.24, 0.14, 14).rotateX(Math.PI / 2).translate(k0 + 0.3, y + 2.86, 0.15), 0x8b9094); f.suma('pintado', new T.CylinderGeometry(0.11, 0.11, 0.05, 10).rotateX(Math.PI / 2).translate(k0 + 0.3, y + 2.86, 0.24), 0x3a3d40);
  c(f, 0xc22a22, 7.56, 7.66, 1.0, 1.42, 0, 0.1);
  // los escalones de la entrada
  c(g, 0x8f8a80, a, PASO[0], -0.3, 0.19, -0.3, 0.05);

  // ---------- el paso al patio: portón de reja negra con vidrio, piso y una pared clara al fondo
  c(g, 0x8a857a, PASO[0], PASO[1], -0.4, SUBE, -7, 0); foto('revoque', '#e6e2d6', PASO[0], PASO[1], -0.5, PB, -7, -6.8); ventana(-6.8, 8.9, 1.0, 1.1, 1.2, MADERA, 2, 2);
  for (let i = 0; i < 4; i++) f.suma('pintado', new T.IcosahedronGeometry(0.28, 1).scale(1, 1.3, 1).translate(PASO[1] - 0.35, y + 0.45, -1.8 - i * 1.3), i % 2 ? 0x4e6b34 : 0x60803c);
  for (let x = PASO[0] + 0.05; x < PASO[1]; x += 0.42) c(g, 0x1b1d1f, x, x + 0.045, SUBE, 2.45, -0.62, -0.57);
  for (const h of [0.35, 1.25, 2.45]) c(g, 0x1b1d1f, PASO[0], PASO[1], h, h + 0.07, -0.63, -0.56);
  c(g, BLANCO, PASO[0], PASO[1], 2.75, PB, -0.4, 0);

  // ---------- el alero de tejuela sobre la planta baja, y el tramo corto sobre el paso
  faldon(a, 7.65, 0, 4.15, 1.05, 3.2, 'tejuela', '#4a4744'); faldon(7.65, b, 0, 3.95, 0.7, 3.25, 'tejuela', '#4a4744');
  for (let x = a + 0.3; x < 7.6; x += 0.9) barra(f, MADERA, [x, y + 3.1, 0], [x, y + 3.0, 0.95], 0.08);

  // ---------- el piso de arriba: ala izquierda, cuerpo que sobresale y ala derecha retirada con balcón
  foto('revoque', BLANCO, a, 6.0, PB, ARRIBA, FONDO, 0); foto('revoque', BLANCO, 6.0, b, PB, ARRIBA, FONDO, -0.8);
  ventana(0, -1.25, 4.55, 2.5, 1.0, MADERA, 4, 1); faldon(a, 0.45, 0, 6.15, 0.55, 5.85, 'chapa', '#6e3830', BORDO);
  foto('revoque', BLANCO, 0.6, 6.0, 4.0, ARRIBA, 0, 0.4); ventana(0.4, 3.7, 4.55, 2.3, 1.3, 0xe9e7df, 6, 3);
  dosAguas([0.6, 6.0, -3, 0.4], 'z', y + ARRIBA, 0.22, 0.45, 'revoque', BLANCO);
  faldon(6.0, b, -0.8, 6.55, 0.35, 6.0, 'chapa', '#6e3830', BORDO);
  balcon('s', -0.8, 6.95, y + 4.25, 1.9, 0.85, false); c(g, MADERA, 6.45, 7.35, 4.25, 6.0, -0.8, -0.74); c(f, 0x2c3a42, 6.55, 7.25, 4.9, 5.85, -0.74, -0.72);
  ventana(-0.8, 9.2, 4.6, 1.75, 1.15, MADERA, 4, 2);
  for (let i = 0; i < 3; i++) { c(f, 0x7a4a2c, 6.3 + i * 0.5, 6.62 + i * 0.5, 4.26, 4.5, -0.3, -0.05); f.suma('pintado', new T.IcosahedronGeometry(0.17, 0).translate(6.46 + i * 0.5, y + 4.62, -0.18), 0x4e6b34); }
  // el techo grande, las dos lucarnas de madera y la chimenea
  dosAguas([a, b, -13, -1], 'x', y + ARRIBA, 0.3, 0.4, 'revoque', BLANCO);
  dosAguas([a, b, FONDO, -13], 'z', y + ARRIBA, 0.25, 0.2, 'revoque', BLANCO);
  for (const [x, w] of [[0.9, 1.5], [2.9, 1.8]] as const) { foto('tablas', '#8a5a36', x - w / 2, x + w / 2, 6.6, 7.9, -4.2, -2.6); dosAguas([x - w / 2, x + w / 2, -4.6, -2.6], 'z', y + 7.9, 0.75, 0.2, 'tablas', '#8a5a36'); ventana(-2.6, x, 7.0, w - 0.7, 0.7, 0xe9e7df, 2, 2); }
  c(g, 0xd9d5cb, 9.0, 9.55, 6.3, 8.4, -5, -4.4); c(g, 0x3a3d40, 8.94, 9.61, 8.4, 8.5, -5.06, -4.34);

  // ================= la torre de ladrillo de la hostería =================
  const [t0, t1] = TORRE_X, ALTO = 15.2;
  foto('ladrillo', LADRILLO, t0, t1, -1.2, ALTO, FONDO, -0.05);
  foto('revoque', BLANCO, t1 - 0.02, t1 + 0.03, ARRIBA - 0.2, ALTO, FONDO, -1.0); // la medianera blanca que se ve por encima de la casa
  for (const h of [4.9, 7.85, 10.8, 13.45]) for (const [u, w] of [[t0 + 1.6, 1.2], [t0 + 4.3, 1.2], [t0 + 7.9, 1.2], [t1 - 2.0, 1.35]] as const) { ventana(-0.05, u, h, w, h > 13 ? 1.0 : 1.35, MADERA, 2, 2); c(f, PIEDRA, u - w / 2 - 0.15, u + w / 2 + 0.15, h + (h > 13 ? 1.09 : 1.44), h + (h > 13 ? 1.23 : 1.58), -0.05, 0.04); }
  for (const x of [t0, t0 + 6, t1 - 0.3]) foto('ladrillo', '#7d5c4c', x, x + 0.3, 4.2, ALTO, -0.05, 0.12);
  dosAguas([t0, t1, FONDO, -3], 'z', y + ALTO, 0.5, 0.35, 'tablas', '#8a6446');
  for (const [x, w] of [[t0 + 3, 4.4], [t1 - 3, 3.8]] as const) { foto('ladrillo', LADRILLO, x - w / 2, x + w / 2, ALTO - 0.1, ALTO + 0.5, -3.2, -0.05); dosAguas([x - w / 2, x + w / 2, -3.2, -0.05], 'z', y + ALTO + 0.5, 0.95, 0.35, 'tablas', '#8a6446'); ventana(-0.05, x, ALTO + 0.6, 1.0, 0.9, MADERA, 2, 2); }
  // planta baja vidriada de marco de madera, sobre un zócalo de piedra
  foto('piedra', PIEDRA, t0, t1, -1.2, 0.75, -0.06, 0.02);
  for (let x = t0 + 0.4; x + 1.5 < t1; x += 2.1) { c(g, MADERA, x, x + 1.7, 0.75, 2.95, -0.05, 0.03); c(g, 0x24323a, x + 0.1, x + 1.6, 0.85, 2.85, 0.03, 0.05); c(f, MADERA, x + 0.82, x + 0.89, 0.85, 2.85, 0.05, 0.08); c(f, MADERA, x + 0.1, x + 1.6, 2.3, 2.37, 0.05, 0.08); }
  // el porche: faldón de tejuela en pilares de madera y el hastial de la entrada a la izquierda
  faldon(t0 + 4.2, t1, -0.05, 4.45, 1.5, 3.0, 'tejuela', '#46423e');
  for (const x of [t0 + 0.35, t0 + 4.0, t0 + 6.6, t0 + 9.4, t1 - 0.25]) { c(g, MIEL, x - 0.11, x + 0.11, 0, 3.0, x < t0 + 5 ? 1.66 : 1.28, x < t0 + 5 ? 1.88 : 1.5); barra(f, MIEL, [x, y + 2.4, 1.4], [x + 0.5, y + 2.95, 1.4], 0.1); }
  const gx = t0 + 2.2, ga = 2.35, gz = 2.05, pie: T.Vector3Tuple = [gx - ga, y + 3.0, gz], pie2: T.Vector3Tuple = [gx + ga, y + 3.0, gz], punta: T.Vector3Tuple = [gx, y + 4.6, gz], atras: T.Vector3Tuple = [gx, y + 4.6, -0.05], i0: T.Vector3Tuple = [gx - ga, y + 3.0, -0.05], d0: T.Vector3Tuple = [gx + ga, y + 3.0, -0.05];
  tri('tejuela', '#46423e', [pie, punta, atras, pie, atras, i0, punta, pie2, d0, punta, d0, atras]); tri('tablas', '#8a5a36', [pie, pie2, punta]);
  for (const [p, q] of [[pie, punta], [punta, pie2], [pie, pie2]]) barra(g, MADERA, [p[0], p[1], gz + 0.03], [q[0], q[1], gz + 0.03], 0.16);

  // ================= el edificio blanco con entramado =================
  const [v0, v1] = VERDE_X, TOPE = 12.3;
  foto('revoque', BLANCO, v0, v1, -1.2, TOPE, FONDO, -0.2);
  for (const x of [v0 + 0.1, v0 + 2.6, v0 + 5.0, v0 + 6.9, v0 + 9.4, v1 - 0.15]) c(g, ENTRAMADO, x - 0.1, x + 0.1, 4.2, TOPE, -0.2, -0.14);
  for (const h of [4.3, 6.9, 9.6, TOPE - 0.2]) c(g, ENTRAMADO, v0, v1, h, h + 0.18, -0.2, -0.13);
  for (const h of [4.9, 7.6, 10.3]) for (const u of [v0 + 1.35, v0 + 3.8, v0 + 8.15, v0 + 10.6]) ventana(-0.2, u, h, 1.25, 1.25, MIEL, 2, 1);
  for (const [a1, b1] of [[v0 + 5.1, v0 + 5.95], [v0 + 5.95, v0 + 6.8]]) barra(f, ENTRAMADO, [a1, y + 4.5, -0.15], [b1, y + 9.6, -0.15], 0.12);
  dosAguas([v0, v1, FONDO, -0.2], 'z', y + TOPE, 0.55, 0.5, 'revoque', BLANCO); ventana(-0.2, (v0 + v1) / 2, TOPE + 0.5, 1.6, 1.0, MIEL, 2, 1);
  // galería: chapa sobre cerchas a la vista, zócalo de piedra, vidrieras y la puerta con sus escalones
  faldon(v0 + 0.1, v1, -0.2, 4.2, 1.75, 3.4, 'chapa', '#4c535a', MADERA);
  for (let x = v0 + 0.3; x < v1; x += 2.82) {
    c(g, MADERA, x - 0.12, x + 0.12, 0, 3.3, 1.48, 1.72); barra(g, MADERA, [x, y + 3.15, -0.2], [x, y + 3.15, 1.6], 0.16);
    if (x + 2.82 < v1 + 0.2) { for (const [p, q] of [[0, 1.41], [1.41, 2.82]]) barra(g, MADERA, [x + p, y + (p ? 3.3 : 2.55), 1.6], [x + q, y + (p ? 2.55 : 3.3), 1.6], 0.13); barra(g, MADERA, [x, y + 3.27, 1.6], [x + 2.82, y + 3.27, 1.6], 0.17); }
  }
  foto('piedra', PIEDRA, v0, v0 + 7.2, -1.2, 0.85, -0.22, -0.08); foto('piedra', PIEDRA, v0 + 9.4, v1, -1.2, 0.85, -0.22, -0.08);
  for (const x of [v0, v0 + 7.0, v0 + 9.3, v1 - 0.4]) foto('piedra', PIEDRA, x, x + 0.4, -1.2, 3.3, -0.22, -0.05);
  for (const [u, w] of [[v0 + 2.1, 2.6], [v0 + 5.3, 2.4], [v0 + 10.7, 1.5]] as const) ventana(-0.2, u, 1.0, w, 1.75, MADERA, 3, 1);
  vano('s', -0.2, v0 + 8.25, y + 0.3, 1.2, 2.3, 2); for (let i = 0; i < 2; i++) c(g, 0x9a9388, v0 + 7.5 - i * 0.2, v0 + 9.0 + i * 0.2, -0.4, 0.3 - i * 0.12, -0.2, 0.25 + i * 0.3);

  // ================= la vereda y lo que hay en ella (lo que se apoya, sobre el suelo de ahí) =================
  const piso = (x: number, z: number) => suelo(x, z) + SUBE;
  // figura de cartel delante del kiosco
  { const x = 4.7, z = 0.55, h = piso(x, z); g.caja('pintado', 0.5, 0.06, 0.34, x, h, z, 0x3a2a20); g.caja('pintado', 0.34, 0.95, 0.07, x, h + 0.06, z, 0x7a4a26); g.suma('pintado', new T.CylinderGeometry(0.27, 0.27, 0.07, 14).rotateX(Math.PI / 2).translate(x, h + 1.22, z), 0xf1e6c8); f.suma('pintado', new T.CylinderGeometry(0.18, 0.18, 0.09, 12).rotateX(Math.PI / 2).translate(x, h + 1.22, z), AMARILLO); }
  // el cartel naranja de estacionamiento
  { const x = -2.35, z = 2.15, h = piso(x, z); g.suma('pintado', new T.CylinderGeometry(0.05, 0.05, 2.7, 8).translate(x, h + 1.35, z), 0x2f4f3a); g.caja('pintado', 0.46, 0.66, 0.05, x, h + 2.0, z + 0.05, 0xd9731f); f.suma('pintado', new T.TorusGeometry(0.14, 0.03, 6, 18).translate(x, h + 2.42, z + 0.09), 0x1d1f21); }
  // el poste de hormigón con las cajas y los cables que cruzan el frente
  const PX = 11.6, PZ = 2.1; g.incluir(ADORNOS['poste-caja'].modelo({ alto: 9.2 }), new T.Matrix4().makeTranslation(PX, piso(PX, PZ), PZ));
  for (const [h, z] of [[8.9, -0.14], [8.6, 0.12], [8.0, -0.05], [6.6, 0.1], [6.2, -0.1], [5.75, 0.02]] as const) for (const x of [-18, 27]) {
    const medioX = (PX + x) / 2, comba: T.Vector3Tuple = [medioX, y + h - 0.45, PZ + z]; barra(f, 0x17181a, [PX, y + h, PZ + z], comba, 0.022); barra(f, 0x17181a, comba, [x, y + h - 0.15, PZ + z], 0.022);
  }
  g.incluir(ADORNOS.contenedor.modelo({ color: '#3f7a4a' }), new T.Matrix4().makeTranslation(13.4, suelo(13.4, 3.15), 3.15));

  const p = new Piezas(); vereda(f, p, suelo);
  return { gruesa: g, fina: f, piso: p, fotos: m, y };
}

/** Los cuadrados con piedritas blancas de la vereda. */
export const ALCORQUES: P[] = [[-1.9, 1.85], [1.0, 1.85], [15.6, 1.85]];
function vereda(f: Piezas, p: Piezas, suelo: Suelo) {
  const pano = (x0: number, x1: number, z0: number, z1: number): Pano => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], BASE = [0x74726e, 0x6c6a67];
  const x0 = TORRE_X[0], x1 = VERDE_X[1], nx = Math.round((x1 - x0) / 0.62), nz = Math.round(VEREDA / 0.62), w = (x1 - x0) / nx, l = VEREDA / nz;
  tendido(p, 0x45433f, suelo, pano(x0, x1, 0, VEREDA), SUBE - 0.006, 1.6);
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) tendido(p, new T.Color(BASE[(i + k) % 2]).multiplyScalar(0.92 + 0.16 * azarDe(i * 5 + 1, k * 3 + 2)).getHex(), suelo, pano(x0 + i * w + 0.01, x0 + (i + 1) * w - 0.01, k * l + 0.01, (k + 1) * l - 0.01), SUBE, 2);
  for (const [x, z] of ALCORQUES) {
    tendido(p, 0x8f8a80, suelo, pano(x - 0.62, x + 0.62, z - 0.42, z + 0.42), SUBE + 0.012, 2); tendido(p, 0xc9c6bd, suelo, pano(x - 0.54, x + 0.54, z - 0.34, z + 0.34), SUBE + 0.024, 2);
    for (let i = 0; i < 34; i++) { const a = x - 0.5 + azarDe(i, 3), b = z - 0.3 + 0.6 * azarDe(i, 8); f.suma('pintado', new T.IcosahedronGeometry(0.04, 0).translate(a, suelo(a, b) + SUBE + 0.04, b), i % 3 ? 0xeceae2 : 0xbdb9ae); }
  }
}

/** Las vidrieras llenas, el cartel del kiosco, el óvalo con el nombre y el «vende» de al lado. Letras comunes: ni logos ni marcas. */
export function cartelesViabon(y: number): T.Group {
  const g = new T.Group(), hoja = laminas(g, y);
  const letras = (c: CanvasRenderingContext2D, t: string, x: number, h: number, alto: number, ancho: number, tipo = '700 # Arial, sans-serif') => { c.font = tipo.replace('#', `${alto}px`); c.fillText(t, x, h, ancho); };
  const TAPAS = ['#f1ece0', '#c9271f', '#2f5fae', '#f0b81c', '#2e8b57', '#d9408f', '#e8e3d2', '#30343a'];
  // revistas y golosinas en los tres paños y en la puerta
  ([[2.57, 3.73, 0.5], [3.85, 5.01, 0.5], [5.13, 6.3, 0.5], [6.42, 7.38, 0.42]] as const).forEach(([a, b, desde], n) => hoja(FRENTE, (a + b) / 2, desde, b - a, 2.42 - desde, -0.25, 0.8, 384, (c, w, h) => {
    const luz = c.createLinearGradient(0, 0, 0, h); luz.addColorStop(0, '#f6e3ac'); luz.addColorStop(1, '#8a6a40'); c.fillStyle = luz; c.fillRect(0, 0, w, h);
    const filas = 6, alto = h / filas;
    for (let j = 0; j < filas; j++) {
      for (let x = 6, i = 0; x < w - 30; i++) { const an = w * (0.13 + 0.12 * azarDe(i + n * 17, j)), al = alto * (j < 2 ? 0.45 + 0.35 * azarDe(i, j + 9) : 0.86), yy = alto * (j + 1) - al - 4; c.fillStyle = TAPAS[Math.floor(azarDe(i + n * 7, j + 3) * TAPAS.length)]; c.fillRect(x, yy, an, al); c.fillStyle = TAPAS[Math.floor(azarDe(j + n, i + 21) * TAPAS.length)]; c.fillRect(x + 3, yy + al * 0.12, an - 6, al * 0.16); c.fillStyle = 'rgba(30,20,10,.45)'; c.fillRect(x + an * 0.2, yy + al * 0.45, an * 0.6, al * 0.35); x += an + 4; }
      c.fillStyle = '#7a5a2a'; c.fillRect(0, alto * (j + 1) - 4, w, 4);
    }
    // lo colgado: revistas torcidas y afiches que tapan los estantes
    for (let i = 0; i < 6; i++) { const an = w * (0.2 + 0.2 * azarDe(i, n + 31)), al = an * (0.9 + 0.6 * azarDe(n, i + 33)); c.save(); c.translate(w * (0.1 + 0.8 * azarDe(i + n * 3, 35)), h * (0.06 + 0.8 * azarDe(i, n * 5 + 37))); c.rotate((azarDe(i, n + 39) - 0.5) * 0.3); c.fillStyle = TAPAS[Math.floor(azarDe(i + n, 41) * TAPAS.length)]; c.fillRect(-an / 2, -al / 2, an, al); c.fillStyle = TAPAS[Math.floor(azarDe(i, n + 43) * TAPAS.length)]; c.beginPath(); c.arc(0, al * 0.08, an * 0.28, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(-an * 0.38, -al * 0.4, an * 0.76, al * 0.14); c.restore(); }
    if (n === 3) { c.fillStyle = '#f4f2ea'; c.fillRect(w * 0.12, h * 0.12, w * 0.3, h * 0.11); c.fillRect(w * 0.55, h * 0.1, w * 0.33, h * 0.14); c.fillStyle = '#1f2a44'; letras(c, 'SUBE', w * 0.27, h * 0.175, h * 0.04, w * 0.28); letras(c, 'COPIAS', w * 0.72, h * 0.17, h * 0.04, w * 0.3); }
    const brillo = c.createLinearGradient(0, h, w, 0); brillo.addColorStop(0.35, 'rgba(210,230,240,0)'); brillo.addColorStop(0.5, 'rgba(210,230,240,.18)'); brillo.addColorStop(0.65, 'rgba(210,230,240,0)'); c.fillStyle = brillo; c.fillRect(0, 0, w, h);
  }));
  // el cartel corrido: rojo arriba, amarillo abajo y los caramelos
  hoja(FRENTE, (KIOSCO[0] + KIOSCO[1]) / 2, 2.55, KIOSCO[1] - KIOSCO[0] + 0.1, 0.53, 0.09, 0.45, 1536, (c, w, h) => {
    c.fillStyle = '#c9271f'; c.fillRect(0, 0, w, h); c.fillStyle = '#f4c11d'; c.beginPath(); c.moveTo(0, h); c.lineTo(0, h * 0.72); c.bezierCurveTo(w * 0.3, h * 0.5, w * 0.62, h * 0.98, w, h * 0.6); c.lineTo(w, h); c.fill();
    for (const [x, q, r] of [[0.2, 0.46, 0.2], [0.31, 0.34, 0.16], [0.43, 0.6, 0.22], [0.61, 0.36, 0.27], [0.74, 0.62, 0.19], [0.86, 0.4, 0.2], [0.94, 0.56, 0.16]] as const) {
      const cx = w * x, cy = h * q, rr = h * r; c.fillStyle = '#e8b64a'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(cx + s * rr * 0.8, cy); c.lineTo(cx + s * rr * 2.1, cy - rr * 0.8); c.lineTo(cx + s * rr * 2.1, cy + rr * 0.8); c.fill(); }
      c.beginPath(); c.arc(cx, cy, rr, 0, 7); c.fill(); c.fillStyle = x > 0.8 || x < 0.3 ? '#2f5fae' : '#8a2a1c'; c.beginPath(); c.arc(cx, cy, rr * 0.62, 0, 7); c.fill();
    }
    c.fillStyle = '#fff'; letras(c, 'golosinas y bebidas', w * 0.56, h * 0.82, h * 0.27, w * 0.36, 'italic 700 # Georgia, serif');
  });
  // el óvalo del nombre, pegado al vidrio
  hoja(FRENTE, 4.43, 1.45, 1.02, 0.78, -0.2, 0.7, 512, (c, w, h) => {
    const ovalo = (rx: number, ry: number, color: string) => { c.fillStyle = color; c.beginPath(); c.ellipse(w / 2, h * 0.55, rx, ry, -0.06, 0, 7); c.fill(); };
    ovalo(w * 0.49, h * 0.43, '#f2cf22'); ovalo(w * 0.41, h * 0.32, '#fbfaf4'); c.fillStyle = '#c9271f'; letras(c, 'vía bon', w / 2, h * 0.57, h * 0.3, w * 0.72, '800 # Arial, sans-serif');
    c.fillRect(w * 0.04, h * 0.04, w * 0.46, h * 0.19); c.fillStyle = '#fff'; letras(c, 'drugstore', w * 0.27, h * 0.14, h * 0.14, w * 0.4);
  });
  // el vidrio del local de al lado: oscuro, con lo de adentro apenas y el reflejo de la plaza
  hoja(FRENTE, (CASA_X[0] + 0.18 + 1.2) / 2, 0, 1.2 - CASA_X[0] - 0.18, 2.75, -0.19, 0.35, 512, (c, w, h) => {
    const fondo = c.createLinearGradient(0, 0, 0, h); fondo.addColorStop(0, '#34434a'); fondo.addColorStop(0.55, '#232a2c'); fondo.addColorStop(1, '#3a332c'); c.fillStyle = fondo; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(214,190,150,.28)'; for (let i = 0; i < 5; i++) c.fillRect(w * (0.06 + i * 0.19), h * (0.56 + 0.1 * azarDe(i, 4)), w * 0.13, h * 0.3); c.fillStyle = 'rgba(255,236,190,.55)'; for (let i = 0; i < 4; i++) c.fillRect(w * (0.12 + i * 0.23), h * 0.1, w * 0.07, h * 0.025);
    c.fillStyle = 'rgba(120,160,110,.14)'; for (let i = 0; i < 16; i++) { c.beginPath(); c.arc(w * azarDe(i, 51), h * 0.42 * azarDe(i, 53), w * 0.09, 0, 7); c.fill(); }
    const brillo = c.createLinearGradient(0, h, w, 0); brillo.addColorStop(0.3, 'rgba(200,225,240,0)'); brillo.addColorStop(0.46, 'rgba(200,225,240,.22)'); brillo.addColorStop(0.55, 'rgba(200,225,240,0)'); brillo.addColorStop(0.68, 'rgba(200,225,240,.12)'); brillo.addColorStop(0.8, 'rgba(200,225,240,0)'); c.fillStyle = brillo; c.fillRect(0, 0, w, h);
    c.fillStyle = '#2a2624'; for (const x of [0.02, 0.27, 0.565, 0.975]) c.fillRect(w * x - 7, 0, 14, h); c.fillRect(0, h * 0.19, w, 12); c.fillStyle = '#c9cdce'; c.fillRect(w * 0.6, h * 0.48, 9, h * 0.2);
  });
  // el cartel de venta del edificio de al lado
  hoja(FRENTE, VERDE_X[0] + 4.9, 1.55, 1.1, 0.8, -0.08, 0, 384, (c, w, h) => { c.fillStyle = '#f4f2ea'; c.fillRect(0, 0, w, h); c.fillStyle = '#c9271f'; c.fillRect(0, h * 0.6, w, h * 0.4); letras(c, 'VENDE', w / 2, h * 0.8, h * 0.3, w * 0.86, '900 # Arial, sans-serif'); c.fillStyle = '#26303c'; letras(c, 'inmobiliaria', w / 2, h * 0.3, h * 0.17, w * 0.8); });
  return g;
}
