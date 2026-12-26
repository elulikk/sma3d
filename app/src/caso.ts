import * as T from 'three';
import { ADORNOS } from './adornos';
import { tendido, type Pano } from './hospital';
import { Pared, laminas } from './jumbo';
import { maqueta } from './maqueta';
import type { Fotos } from './maqueta';
import { Piezas } from './piezas';
import type { Lugar, Obra, Suelo } from './singulares';
import { azarDe } from './suelos';

// Caso Comercial S.A. (Eduardo Elordi 660), la parte de atrás de la manzana de Jumbo, con sus vecinos: el local de ladrillo con marco rojo y la casa blanca
// arriba, el portón de rejas con su pasaje, el paredón de ladrillo blanco, el galpón a dos aguas y la construcción de madera. Las medidas salen de una sola
// vista de la calle (±15 %); los fondos, los costados y el patio son supuestos. Los grafitis son dibujos propios, sin copiar ninguno.
// Desde donde termina Jumbo sobre Elordi: x corre hacia el norte (la derecha del que mira) y z hacia la calle.
export const CASO: Lugar = { en: [371.96, 297.99], frente: 67 };
type P = [x: number, z: number];
const lote = (x0: number, x1: number, fondo: number): P[] => [[x0, 0], [x1, 0], [x1, -fondo], [x0, -fondo]];
/** Las plantas, iguales a las fichas de edificios.json. */
export const PLANTAS: Record<string, P[]> = { 'local-elordi-664': lote(0.02, 9, 9), 'porton-elordi-662': lote(9, 19.2, 0.4), 'caso-comercial-660': lote(19.2, 29.5, 13), 'madera-elordi-650': lote(29.5, 35.8, 8) };
export const GALPON = { a: 19.2, b: 29.5, alero: 4.6, pend: 0.545 };
/** El árbol grande de las vainas lo puso el usuario con el editor (ediciones.json): acá solo su lugar. El pelado de la izquierda se dibuja en este archivo. */
export const GRANDE: P = [18.4, 4], PELADO: P = [1.1, 3.5];

const BLANCO = '#eeebe3', LADRILLO = '#8a5a4a', ROJO = 0xa93240, VERDE = 0x3d6650, REJA = 0x1b1d20, MADERA = 0x5a3b27, SUBE = 0.17, ANCHA = 4.4;

export function caso(suelo: Suelo): Obra & { fotos: Fotos; piso: Piezas; y: number } {
  const { g, f, m, piso: nivel, pega, barra, vano, dosAguas, muro, tri } = maqueta(suelo, { alero: MADERA, canto: 0x3c2a1e, marco: 0x3a2b20, techo: '#4b4f54' });
  const y = nivel([GALPON.a, GALPON.b, -6, 0]) - 0.14, yl = nivel([0, 9, -6, 0]) - 0.14, ym = nivel([29.7, 35.8, -5, 0]) - 0.14;
  const frente = (p: Piezas, color: T.ColorRepresentation, u: number, base: number, w: number, h: number, sale: number, z = 0) => pega(p, color, 's', z, u, base, w, h, sale);

  // ---------- el galpón blanco: paredes, dos aguas con alero de madera, ventana y los dos portones tapados
  const { a, b, alero, pend } = GALPON, c = (a + b) / 2;
  muro('revoque', BLANCO, [a, b, -13, 0], y - 1.2, y + alero);
  dosAguas([a, b, -13, 0], 'z', y + alero, pend, 0.7, 'revoque', BLANCO);
  for (let i = 1; i < 8; i++) for (const s of [-1, 1]) { const x = c + s * (i * 0.75), h = y + alero + (b - a) / 2 * pend - i * 0.75 * pend - 0.04; g.caja('pintado', 0.13, 0.13, 0.62, x, h - 0.1, 0.33, MADERA); } // las puntas de las correas
  vano('s', 0, 24.33, y + 3.5, 1.75, 0.98, 3); frente(g, 0x6d8593, 24.33, y + 3.54, 1.66, 0.9, 0.01, 0.07);
  for (let i = 1; i < 7; i++) frente(f, 0x2a2620, 24.33 - 0.875 + (i * 1.75) / 7, y + 3.5, 0.02, 0.98, 0.02, 0.09);
  for (const [u, color, tablilla] of [[22.0, 0x2f5a40, 0x244634], [26.93, 0x4a4a46, 0x383835]]) {
    frente(g, 0x6f6c64, u, y + 0.24, 2.5, 1.82, 0.04); frente(g, color, u, y + 0.3, 2.34, 1.68, 0.03, 0.04); for (let i = 0; i < 11; i++) frente(f, tablilla, u, y + 0.34 + i * 0.15, 2.3, 0.05, 0.02, 0.07);
    frente(g, 0xb9b5aa, u, y + 0.16, 2.62, 0.09, 0.16);
  }
  frente(g, 0xcfccc3, c, y - 0.6, b - a, 0.72, 0.03); // zócalo
  frente(g, 0xe9e7df, 24.4, y + 2.28, 7.36, 1.2, 0.07);

  // ---------- el paredón de ladrillo pintado de blanco, con su remate que sube
  const P0 = 14.3, P1 = 19.2, H0 = 2.62, H1 = 3.3;
  m.suma('ladrillo', new T.ExtrudeGeometry(new T.Shape([[P0, -1.2], [P1, -1.2], [P1, H1], [P0, H0]].map(([u, h]) => new T.Vector2(u, h))), { depth: 0.32, bevelEnabled: false }).translate(0, y, -0.32), '#dedbd2');
  for (let j = 0; j < 30; j++) { const h = 0.14 + j * 0.105; for (let u = P0 + 0.05 + (j % 2) * 0.13; u < P1 - 0.24; u += 0.27) if (h < H0 + ((u - P0) / (P1 - P0)) * (H1 - H0) - 0.1) frente(f, new T.Color(0xd9d6cd).multiplyScalar(0.9 + 0.14 * azarDe(j, Math.round(u * 9))), u + 0.12, y + h, 0.25, 0.085, 0.012); }
  barra(g, 0x35302c, [P0, y + H0 + 0.05, -0.1], [P1, y + H1 + 0.05, -0.1], 0.13); barra(g, 0x6b6660, [P0, y + H0 + 0.13, -0.3], [P1, y + H1 + 0.13, -0.3], 0.1);

  // ---------- el portón de rejas, el cartelito amarillo y el pasaje
  const R0 = 9.06, R1 = 14.24, hoja = (R0 + R1) / 2, sr = (x: number) => suelo(x, -0.1) + SUBE;
  for (const x of [R0, hoja, R1]) g.caja('pintado', x === hoja ? 0.09 : 0.14, 2.4, 0.12, x, sr(x), -0.1, REJA);
  for (const h of [0.14, 1.72, 2.02]) barra(g, REJA, [R0, sr(R0) + h, -0.1], [R1, sr(R1) + h, -0.1], 0.06);
  for (let x = R0 + 0.17; x < R1 - 0.08; x += 0.145) { if (Math.abs(x - hoja) < 0.08) continue; g.caja('pintado', 0.032, 2.2, 0.032, x, sr(x) + 0.05, -0.1, REJA); f.suma('pintado', new T.ConeGeometry(0.035, 0.11, 4).translate(x, sr(x) + 2.3, -0.1), REJA); }
  frente(g, 0xe8b62a, 12.05, sr(12) + 1.45, 0.62, 0.42, 0.03, -0.07); for (const h of [1.56, 1.68]) frente(f, 0x2a2418, 12.05, sr(12) + h, 0.46, 0.045, 0.006, -0.04);
  // el galponcito del pasaje: chapa que cae hacia el paredón, con canaleta verde
  const tx0 = 6.9, tx1 = 13.3, th0 = 4.15, th1 = 2.85;
  const q = (x: number, z: number, baja = 0): T.Vector3Tuple => [x, yl + th0 + ((x - tx0) / (tx1 - tx0)) * (th1 - th0) - baja, z];
  tri('chapa', '#b9bec2', [q(tx0, 0.1), q(tx1, 0.1), q(tx1, -5), q(tx0, 0.1), q(tx1, -5), q(tx0, -5)]);
  tri('chapa', '#8d9296', [q(tx0, 0.1, 0.07), q(tx1, -5, 0.07), q(tx1, 0.1, 0.07), q(tx0, 0.1, 0.07), q(tx0, -5, 0.07), q(tx1, -5, 0.07)]);
  barra(g, VERDE, q(tx0, 0.14, 0.05), q(tx1, 0.14, 0.05), 0.14); barra(g, VERDE, q(tx1, 0.14, 0.05), q(tx1, -5, 0.05), 0.12);
  for (const x of [9.2, 13.15]) barra(g, VERDE, [x, suelo(x, -0.35), -0.35], q(x, -0.35, 0.1), 0.09);
  // al fondo: un cuerpo de ladrillo y otro blanco con alero de madera y ojo de buey
  muro('ladrillo', '#a9846a', [9, 12.6, -13, -9.5], y - 1.2, y + 4.2); g.caja('pintado', 3.7, 0.12, 3.6, 10.8, y + 4.2, -11.25, 0x3a3432);
  muro('revoque', '#e4e0d6', [12.6, 17.2, -13, -8], y - 1.2, y + 3.6); dosAguas([12.6, 17.2, -13, -8], 'z', y + 3.6, 0.75, 0.45, 'revoque', '#e4e0d6');
  g.suma('pintado', new T.CylinderGeometry(0.34, 0.34, 0.05, 20).rotateX(Math.PI / 2).translate(14.9, y + 4.2, -7.97), 0x5a3b27); g.suma('pintado', new T.CylinderGeometry(0.25, 0.25, 0.05, 20).rotateX(Math.PI / 2).translate(14.9, y + 4.2, -7.95), 0x2b3d47);
  for (const x of [10.2, 13.6, 16]) { frente(g, 0x2f4f3c, x, y + 0.1, 0.95, 2.2, 0.05, x < 12 ? -9.5 : -8); frente(f, 0x9fb4bd, x, y + 1.45, 0.6, 0.6, 0.02, (x < 12 ? -9.5 : -8) + 0.05); }

  // ---------- el local de ladrillo con el marco rojo
  muro('ladrillo', LADRILLO, [0.02, 9, -9, 0], yl - 1.2, yl + 3.6);
  g.caja('pintado', 9.1, 0.14, 9.1, 4.51, yl + 3.6, -4.5, 0x39302c);
  frente(g, ROJO, 5.0, yl + 2.48, 5.0, 0.34, 0.2); for (const u of [2.78, 7.42]) frente(g, ROJO, u, yl - 0.2, u < 5 ? 0.55 : 0.18, 2.7, 0.14);
  frente(g, 0x1f2427, 3.55, yl + 0.14, 0.95, 2.28, 0.03); frente(f, 0xbfc3c4, 3.9, yl + 1.1, 0.04, 0.4, 0.04, 0.03); // la puerta
  frente(g, 0x222a2e, 5.75, yl + 0.55, 3.1, 1.9, 0.03); frente(g, ROJO, 5.75, yl + 0.45, 3.2, 0.14, 0.16); for (const u of [4.24, 5.55, 7.26]) frente(f, 0x2b2d2f, u, yl + 0.55, 0.06, 1.9, 0.04, 0.05);
  frente(g, 0x141618, 1.3, yl + 0.1, 1.25, 2.1, 0.05); // la puerta oscura de la izquierda
  frente(f, 0xd8d5cc, 1.5, yl + 2.45, 0.34, 0.24, 0.03);
  m.suma('piedra', new T.BoxGeometry(5.7, 1.55, 0.12).translate(6.2, yl - 0.4 - 0.33, 0.06), '#a9a294'); m.suma('piedra', new T.BoxGeometry(1.55, 1.15, 0.1).translate(8.25, yl + 0.5, 0.05), '#a9a294');
  g.caja('pintado', 0.1, 3.6, 0.1, 8.78, yl, 0.09, VERDE); barra(g, VERDE, [7, yl + 3.75, 0.2], [9.1, yl + 3.55, 0.2], 0.14);
  // la casa blanca de arriba, retirada, con su hastial empinado y la chimenea
  muro('revoque', BLANCO, [2, 9.2, -9, -2], yl + 3.6, yl + 5.2);
  dosAguas([2, 9.2, -9, -2], 'z', yl + 5.2, 0.88, 0.45, 'revoque', BLANCO);
  for (const u of [5.0, 7.3]) vano('s', -2, u, yl + 4.35, 1.05, 1.1, 2);
  muro('ladrillo', '#6d5348', [8.55, 9.15, -5.2, -4.6], yl + 4.6, yl + 8); g.caja('pintado', 0.75, 0.12, 0.75, 8.85, yl + 8, -4.9, 0x2d2a28);

  // ---------- la construcción de madera de la derecha, con su cerco gastado
  const M0 = 29.62, M1 = 35.8;
  m.suma('tablas', new T.ExtrudeGeometry(new T.Shape([[M0, -1.2], [M1, -1.2], [M1, 3.55], [31.6, 3.55], [M0, 2.85]].map(([u, h]) => new T.Vector2(u, h))), { depth: 8, bevelEnabled: false }).translate(0, ym, -8), '#64493a');
  for (let h = 0.25; h < 3.4; h += 0.21) { const x0 = h > 2.8 ? M0 + ((h - 2.85) / 0.7) * 1.98 + 0.05 : M0 + 0.03; frente(f, 0x35251c, (x0 + M1) / 2, ym + h, M1 - x0, 0.028, 0.012); }
  barra(g, 0x2f241d, [M0 - 0.1, ym + 2.9, 0.15], [31.6, ym + 3.63, 0.15], 0.16); barra(g, 0x2f241d, [31.6, ym + 3.63, 0.15], [M1 + 0.25, ym + 3.63, 0.15], 0.16); g.caja('pintado', M1 - 31.5 + 0.3, 0.1, 8.3, (31.5 + M1 + 0.3) / 2, ym + 3.58, -3.95, 0x3b312b);
  frente(g, 0x2a2220, 33.9, ym + 0.1, 2.4, 2.45, 0.02); for (let h = 0.2; h < 2.5; h += 0.17) frente(f, 0x4a3a30, 33.9, ym + h, 2.36, 0.05, 0.02, 0.02);
  for (let x = 29.75; x < 31.9; x += 0.17) g.caja('pintado', 0.13, 1.9 + 0.3 * azarDe(Math.round(x * 30), 4), 0.04, x, suelo(x, 0.2) + 0.12, 0.2, new T.Color(0x6e574a).multiplyScalar(0.8 + 0.4 * azarDe(Math.round(x * 30), 9)));

  // ---------- la vereda: el árbol pelado, las vainas sobre la base del grande, la bicicleta y la mata seca
  arbol(g, f, PELADO[0], suelo(...PELADO) + SUBE, PELADO[1], 0.72, 107);
  for (let i = 0; i < 40; i++) f.suma('pintado', new T.BoxGeometry(0.2, 0.008, 0.035).rotateY(6.283 * azarDe(i, 42)).translate(GRANDE[0] + 3 * (azarDe(i, 41) - 0.5), suelo(...GRANDE) + SUBE + 0.006, GRANDE[1] + 0.9 * (azarDe(i, 43) - 0.6)), 0x4a2f22);
  f.incluir(ADORNOS.bicicleta.modelo(), new T.Matrix4().setPosition(19.15, suelo(19.15, 4.3) + SUBE, 4.3));
  for (let i = 0; i < 70; i++) { const t = 6.283 * azarDe(i, 51), r = 0.35 * azarDe(i, 52), l = 0.5 + 0.55 * azarDe(i, 53), x = 25.2 + r * Math.cos(t), z = 3.3 + r * Math.sin(t) * 0.6; barra(f, i % 2 ? 0x9c8660 : 0xb29c74, [25.2 + 0.3 * r * Math.cos(t), suelo(x, z) + SUBE, 3.3 + 0.3 * r * Math.sin(t)], [x + 0.55 * Math.cos(t) * azarDe(i, 54), suelo(x, z) + SUBE + l, z], 0.012); }

  const p = new Piezas(); vereda(f, p, suelo);
  return { gruesa: g, fina: f, piso: p, fotos: m, y };
}

/** El árbol pelado de la foto: tronco y ramas que se abren. */
export function arbol(g: Piezas, f: Piezas, x: number, y: number, z: number, escala: number, semilla: number) {
  const v = (i: number, k: number) => azarDe(semilla + i, k);
  const palo = (p: Piezas, a: T.Vector3, b: T.Vector3, r0: number, r1: number) => {
    const d = b.clone().sub(a), l = d.length(); p.suma('pintado', new T.CylinderGeometry(r1, r0, l, r0 > 0.08 ? 9 : 4, 1, true).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())).translate(...a.clone().addScaledVector(d, l / 2).toArray()), r0 > 0.08 ? 0x5c4a3a : 0x4a3a2e);
  };
  const rama = (a: T.Vector3, dir: T.Vector3, largo: number, r: number, nivel: number, n: number) => {
    const b = a.clone().addScaledVector(dir.normalize(), largo); palo(nivel > 2 ? g : f, a, b, r, r * 0.6); if (!nivel) return;
    for (let i = 0; i < 3; i++) { const t = 6.283 * v(n * 3 + i, 1), abre = 0.45 + 0.55 * v(n * 3 + i, 2); rama(a.clone().lerp(b, i ? 0.55 + 0.4 * v(n + i, 3) : 1), dir.clone().add(new T.Vector3(Math.cos(t) * abre, 0.25 * v(n + i, 4), Math.sin(t) * abre * 0.7)), largo * (0.62 + 0.18 * v(n + i, 5)), r * 0.5, nivel - 1, n * 3 + i + 1); }
  };
  const base = new T.Vector3(x, y - 0.2, z), cruz = new T.Vector3(x - 0.12 * escala, y + 3.1 * escala, z);
  palo(g, base, cruz, 0.24 * escala, 0.18 * escala);
  for (let i = 0; i < 4; i++) { const t = 1.57 * i + v(i, 8); rama(cruz, new T.Vector3(Math.cos(t) * (i ? 0.75 : 0.1), 1, Math.sin(t) * (i ? 0.5 : 0.1)), 2.3 * escala, 0.13 * escala, 3, i * 40 + 1); }
}

/** Losas de hormigón gris, la entrada de autos, el césped junto al cordón y las dos marcas blancas de la calzada. */
function vereda(f: Piezas, p: Piezas, suelo: Suelo) {
  const pano = (a: number, b: number, c: number, d: number): Pano => [[a, c], [b, c], [b, d], [a, d]];
  const losas = (x0: number, x1: number, z0: number, z1: number, color: number, largo: number) => {
    const nx = Math.max(1, Math.round((x1 - x0) / largo)), nz = Math.max(1, Math.round((z1 - z0) / 1.5)), w = (x1 - x0) / nx, l = (z1 - z0) / nz; tendido(p, 0x55534f, suelo, pano(x0, x1, z0, z1), SUBE - 0.006, 1.6);
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) tendido(p, new T.Color(color).multiplyScalar(0.93 + 0.14 * azarDe(i * 5 + Math.round(x0), k * 3 + 2)).getHex(), suelo, pano(x0 + i * w + 0.012, x0 + (i + 1) * w - 0.012, z0 + k * l + 0.012, z0 + (k + 1) * l - 0.012), SUBE, 2);
  };
  losas(0, 9, 0, ANCHA, 0x787470, 1.8); losas(9, 14.4, -9.5, ANCHA, 0x8b8881, 2.6); losas(14.4, 36, 0, 2.6, 0x77736e, 2.2);
  tendido(p, 0x5d7433, suelo, pano(14.4, 36, 2.6, ANCHA), SUBE - 0.004, 1.6);
  for (let i = 0; i < 260; i++) { const x = 14.5 + 21.4 * azarDe(i, 61), z = 2.7 + 1.6 * azarDe(i, 62), r = 0.04 + 0.06 * azarDe(i, 63); f.suma('pintado', new T.ConeGeometry(0.04, r * 2, 4).translate(x, suelo(x, z) + SUBE + r, z), [0x6b8c36, 0x7d9a42, 0x8b8a3e][i % 3]); }
  for (let i = 0; i < 130; i++) { const x = 36 * azarDe(i, 71), z = 0.1 + 0.6 * azarDe(i, 72) + (i % 3 ? 0 : 3.4 * azarDe(i, 73)); f.caja('pintado', 0.1, 0.008, 0.07, x, suelo(x, z) + SUBE + 0.004, z, [0x8a5a2a, 0x9c6b2e, 0x6d4a28][i % 3]); } // hojas caídas
  for (const [x, z] of [GRANDE, PELADO]) tendido(p, 0x55432f, suelo, pano(x - 0.55, x + 0.55, z - 0.6, Math.min(ANCHA, z + 0.6)), SUBE + 0.012, 1.6);
  for (let x = 0; x < 36; x += 1.5) if (x + 1 < 9 || x > 14.4) tendido(p, 0x9d9a93, suelo, pano(x + 0.01, Math.min(36, x + 1.49), ANCHA, ANCHA + 0.16), SUBE + 0.02, 1.5);
  for (const x of [13.2, 27.8]) { tendido(p, 0xdcdad2, suelo, pano(x, x + 0.13, 5.0, 6.7), 0.06, 1); tendido(p, 0xdcdad2, suelo, pano(x - 0.55, x + 0.65, 6.6, 6.73), 0.062, 1); }
}

/** El cartel, las cosas de la vidriera y los grafitis. */
export function cartelesCaso(y: number, yl: number): T.Group {
  const g = new T.Group(), todo = new Pared([0, 0], [36, 0]), hoja = laminas(g, y), local = laminas(g, yl);
  hoja(todo, 24.4, 2.3, 7.3, 1.16, 0.085, 0.25, 1024, (c, w, h) => {
    const k = h / 1.16; c.fillStyle = '#efede6'; c.fillRect(0, 0, w, h); c.strokeStyle = '#23302a'; c.lineWidth = 8; c.strokeRect(6, 6, w - 12, h - 12);
    c.fillStyle = '#5f7233'; c.fillRect(0.1 * k, 0.12 * k, 0.92 * k, 0.92 * k); c.strokeStyle = '#f3f1e8'; c.lineWidth = 0.09 * k; for (const r of [0.34, 0.17]) { c.beginPath(); c.arc(0.56 * k, 0.58 * k, r * k, 0.75, 5.55); c.stroke(); }
    c.fillStyle = '#1d2a24'; c.textAlign = 'center'; c.textBaseline = 'middle'; const x = (1.1 * k + w) / 2, an = w - 1.3 * k;
    c.font = `700 ${0.55 * k}px Georgia, serif`; c.fillText('CASO COMERCIAL S.A.', x, 0.43 * k, an); c.font = `700 ${0.27 * k}px Arial, sans-serif`; c.fillText('MATERIALES DE CONSTRUCCION', x, 0.9 * k, an * 0.94);
  });
  local(todo, 5.75, 0.6, 3.0, 1.8, 0.038, 0.6, 512, (c, w, h) => {
    c.fillStyle = '#2c2a2b'; c.fillRect(0, 0, w, h); for (let j = 0; j < 4; j++) { c.fillStyle = '#8c8378'; c.fillRect(0, h * (0.24 + j * 0.23), w, 5); for (let i = 0; i < 16; i++) { c.fillStyle = ['#d8d4c8', '#c2483c', '#3f7fa8', '#d9a93a', '#6f9a4a', '#8a5aa0'][Math.floor(azarDe(i, j + 7) * 6)]; const al = h * (0.07 + 0.12 * azarDe(j, i)); c.fillRect((i + 0.15) * (w / 16), h * (0.24 + j * 0.23) - al, (w / 16) * 0.65, al); } }
    c.fillStyle = 'rgba(210,230,240,.14)'; c.beginPath(); c.moveTo(w * 0.3, h); c.lineTo(w * 0.62, 0); c.lineTo(w * 0.8, 0); c.lineTo(w * 0.48, h); c.fill();
  });
  /** Una pieza de aerosol: formas en punta inventadas, encimadas, con borde y brillos. */
  const firma = (u: number, h: number, w: number, alto: number, relleno: string, borde: string, semilla: number, d = 0.095) => hoja(todo, u, h, w, alto, d, 0, 256, (c, an, al) => {
    c.lineCap = c.lineJoin = 'round'; const n = 3 + (semilla % 3), v = (i: number, k: number) => azarDe(semilla * 31 + i, k);
    for (let i = 0; i < n; i++) {
      const x = an * (0.17 + (0.66 * i) / (n - 1)), m = al * (0.5 + 0.12 * (v(i, 1) - 0.5)), lados = 5 + Math.floor(3 * v(i, 2)), giro = 6.283 * v(i, 3);
      const punto = (k: number): [number, number] => { const t = giro + (6.283 * k) / lados, r = 0.45 + 0.55 * v(i * 11 + k, 4); return [x + Math.cos(t) * r * (an / n) * 0.72, m + Math.sin(t) * r * al * 0.43]; };
      c.beginPath(); c.moveTo(...punto(0)); for (let k = 1; k <= lados; k++) { const [px, py] = punto(k % lados); if (v(i, k + 5) > 0.5) c.lineTo(px, py); else c.quadraticCurveTo(x + (v(i, k + 9) - 0.5) * an * 0.25, m + (v(i, k + 13) - 0.5) * al * 0.6, px, py); }
      c.closePath(); c.fillStyle = relleno; c.fill(); c.strokeStyle = borde; c.lineWidth = al * 0.055; c.stroke();
      c.lineWidth = al * 0.04; for (let k = 0; k < 2; k++) { c.beginPath(); c.moveTo(x + (v(i, k + 20) - 0.5) * an * 0.14, m + (v(i, k + 22) - 0.5) * al * 0.45); c.lineTo(x + (v(i, k + 24) - 0.5) * an * 0.14, m + (v(i, k + 26) - 0.5) * al * 0.45); c.stroke(); }
    }
  });
  /** Garabatos finos de marcador. */
  const tags = (u: number, h: number, w: number, alto: number, color: string, semilla: number, cuantos: number, d = 0.04) => hoja(todo, u, h, w, alto, d, 0, 512, (c, an, al) => {
    c.strokeStyle = color; c.lineCap = 'round'; c.lineWidth = 5;
    for (let i = 0; i < cuantos; i++) { let x = an * 0.82 * azarDe(semilla, i), v = al * (0.12 + 0.76 * azarDe(i, semilla)); c.beginPath(); c.moveTo(x, v); for (let k = 0; k < 7; k++) { const nx = x + an * (0.012 + 0.022 * azarDe(i * 9, k + semilla)), nv = v + al * 0.13 * (azarDe(k, i + semilla) - 0.5) * (k % 2 ? 2 : -1); c.quadraticCurveTo(x + an * 0.02, nv - al * 0.08, nx, nv); x = nx; v = nv; } c.stroke(); }
  });
  firma(20.15, 0.75, 1.6, 1.2, '#55b7ab', '#1d2a2c', 3, 0.05);
  firma(22.0, 0.55, 2.2, 1.35, '#24402f', '#e6e8e2', 11);
  firma(24.55, 0.45, 1.9, 1.6, '#c8402e', '#f1ece2', 23, 0.05);
  firma(26.93, 0.5, 2.1, 1.35, '#47474a', '#dcdcd6', 37);
  firma(28.85, 0.9, 1.0, 1.1, '#b23a34', '#43302c', 41, 0.05);
  firma(16.6, 0.55, 2.7, 1.3, '#dedbd2', '#232426', 57);
  tags(16.75, 0.15, 4.7, 2.3, '#2a2b2e', 5, 12);
  tags(22.0, 0.05, 5.4, 0.4, '#4a5a60', 9, 8);
  tags(27.0, 0.05, 4.4, 2.1, '#3a3638', 13, 7, 0.02);
  tags(33.0, 0.2, 4.0, 1.2, '#c9c4ba', 17, 5, 0.06);
  return g;
}
