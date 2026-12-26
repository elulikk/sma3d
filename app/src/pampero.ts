import * as T from 'three';
import { maqueta } from './maqueta';
import type { Fotos } from './maqueta';
import { Piezas } from './piezas';
import type { Lugar, Obra, Suelo } from './singulares';
import { azarDe } from './suelos';

// La casa de Pampero: revoque crema, zócalo y esquineros de piedra, chapa colorada a cuatro aguas y el cuerpo del medio con su hastial y ojo de buey.
// Está sobre Eduardo Elordi, a mitad de cuadra, mirando al este, entre Spirit Patagonia y la farmacia (OpenStreetMap 836815444). Las medidas salen de una foto de
// frente y son estimadas; el fondo, los costados y la parte de atrás son supuestos.
// x corre a la derecha del que mira de frente (0 en la puerta), z hacia la calle (0 en la pared del frente).
export const PAMPERO: Lugar = { en: [414.02, 196.77], frente: 67 };
export const MEDIO_ANCHO = 9.6, FONDO = -10, VEREDA = 4.8;
/** Lo que frena al caminar: la casa, el portón de la derecha y el cuerpo de atrás. */
export const PLANTA: [number, number][] = [[-9.6, 0], [13.1, 0], [13.1, -0.4], [9.6, -0.4], [9.6, -10], [7, -10], [7, -22], [-9.6, -22]];

const CREMA = '#e9dfc2', PIEDRA = '#77736b', ZOCALO = '#8a857b', CHAPA = '#a9584a', ALERO = 0x6d352c, MADERA = 0x7a3f2e, NEGRO = 0x1f2224, VIDRIO = 0x27343a, TOLDO = 0xd9b03c, BLANCO = 0xeeece4;

export function pampero(suelo: Suelo): Obra & { fotos: Fotos; piso: Piezas; y: number } {
  const { g, f, m, piso: nivel, barra, muro, tri, dosAguas } = maqueta(suelo, { alero: ALERO, canto: ALERO, cubierta: 'chapa', techo: CHAPA });
  const y = nivel([-MEDIO_ANCHO, MEDIO_ANCHO, FONDO, 0]) - 0.03, A = MEDIO_ANCHO, P = 2.25, ALERO_Y = 4.9, FRENTE = 0.3; // FRENTE: lo que sale el cuerpo del medio
  const caja = (p: Piezas, color: T.ColorRepresentation, x: number, h: number, z: number, ancho: number, alto: number, fondo: number) => p.caja('pintado', ancho, alto, fondo, x, y + h, z, color);
  const piedra = (color: string, x0: number, x1: number, z0: number, z1: number, h0: number, h1: number) => muro('piedra', color, [x0, x1, z0, z1], y + h0, y + h1);

  muro('revoque', CREMA, [-A, A, FONDO, 0], y - 1, y + ALERO_Y);
  muro('revoque', CREMA, [-P, P, -1, FRENTE], y - 1, y + 6);
  // zócalo de piedra con su remate, cortado en la puerta
  for (const [x0, x1, z] of [[-A, -P, 0], [-P, -0.98, FRENTE], [0.98, P, FRENTE], [P, A, 0]]) { piedra(ZOCALO, x0, x1, z - 0.1, z + 0.1, -1, 1.05); caja(g, 0x9b968c, (x0 + x1) / 2, 1.05, z + 0.02, x1 - x0, 0.1, 0.22); }
  for (const s of [-1, 1]) { piedra(ZOCALO, s * A - 0.1, s * A + 0.1, FONDO, 0, -1, 1.05); }

  // ---------- esquineros: sillares alternados largos y cortos
  /** `lado`: hacia dónde crecen desde el filo `x` (+1 a la derecha). */
  const esquinero = (x: number, lado: number, z: number, h0: number, h1: number) => {
    for (let h = h0, i = 0; h < h1 - 0.1; h += 0.36, i++) { const w = i % 2 ? 0.52 : 0.82; piedra(i % 3 ? PIEDRA : '#6b675f', Math.min(x, x + lado * w), Math.max(x, x + lado * w), z - 0.3, z + 0.09, h, Math.min(h1, h + 0.32)); }
  };
  esquinero(-A - 0.04, 1, 0, 1.15, ALERO_Y - 0.15); esquinero(A + 0.04, -1, 0, 1.15, ALERO_Y - 0.15);
  esquinero(-P - 0.03, 1, FRENTE, 1.15, 6); esquinero(P + 0.03, -1, FRENTE, 1.15, 6);
  piedra(PIEDRA, -P, P, FRENTE - 0.1, FRENTE + 0.13, 4.82, 5.08); // faja que cruza el cuerpo del medio

  // ---------- ventanas con dintel de piedra, maniquíes y toldo
  const maniqui = (x: number, z: number, ropa: number, pantalon: number, casco: boolean) => {
    for (const k of [-0.085, 0.085]) caja(f, pantalon, x + k, 1.32, z, 0.13, 0.82, 0.12);
    f.suma('pintado', new T.CylinderGeometry(0.2, 0.15, 0.66, 8).scale(1, 1, 0.55).translate(x, y + 2.46, z), ropa);
    for (const k of [-0.24, 0.24]) caja(f, ropa, x + k, 2.12, z, 0.09, 0.64, 0.09);
    f.suma('pintado', new T.IcosahedronGeometry(0.12, 1).scale(0.9, 1.1, 0.9).translate(x, y + 2.95, z), 0xc99b7c);
    f.suma('pintado', new T.CylinderGeometry(casco ? 0.13 : 0.19, casco ? 0.14 : 0.19, casco ? 0.1 : 0.03, 10).translate(x, y + 3.08, z), casco ? BLANCO : 0xc7a86a);
  };
  const VENTANAS = [-7.33, -4.12, 4.12, 7.33], ROPA: [number, number, boolean][] = [[0x8b7a55, 0x3b4a63, false], [0x9db3c4, 0x2f4668, false], [0x9a5b3a, 0xb89a72, false], [0x8f9270, 0x4a4438, false], [0xe8e2d0, 0xd9d0b8, false], [0xbfd0dc, 0x33465f, false], [0x3f4a2f, 0x8a6f45, true], [0xd6e23a, 0x2d3544, true]];
  VENTANAS.forEach((x, i) => {
    caja(g, NEGRO, x, 1.14, 0.03, 1.55, 2.56, 0.06); caja(g, VIDRIO, x, 1.21, 0.07, 1.42, 2.42, 0.02);
    caja(f, 0x3d5560, x, 3.28, 0.085, 1.42, 0.04, 0.02); caja(g, [0x2c5aa0, 0xd9b03c, 0xd9b03c, 0x3a3d40][i], x, 3.38, 0.09, 1.3, 0.2, 0.02);
    caja(f, 0x6a5a48, x, 1.21, 0.2, 1.42, 0.11, 0.24); // tarima
    for (const k of [0, 1]) { const [ropa, pant, casco] = ROPA[i * 2 + k]; maniqui(x + (k ? 0.34 : -0.34), 0.17, ropa, pant, casco); }
    for (const s of [-1, 1]) { piedra(PIEDRA, x + s * 0.86 - 0.11, x + s * 0.86 + 0.11, -0.05, 0.11, 2.9, 3.72); caja(f, NEGRO, x + s * 0.74, 1.14, 0.16, 0.07, 2.56, 0.26); }
    piedra(PIEDRA, x - 0.97, x + 0.97, -0.05, 0.12, 3.7, 3.98); caja(g, 0x9b968c, x, 1.06, 0.14, 1.85, 0.09, 0.3);
    // toldo corto, ocre, con sus dos brazos blancos
    const sale = 0.72, cae = 0.3, falda = Math.hypot(sale, cae), ancho = 2.3;
    g.suma('pintado', new T.BoxGeometry(ancho, 0.05, falda).rotateX(Math.atan2(cae, sale)).translate(x, y + 4.22 - cae / 2, 0.1 + sale / 2), TOLDO);
    caja(g, TOLDO, x, 4.22 - cae - 0.17, 0.1 + sale, ancho, 0.17, 0.03); caja(g, 0xc79a2c, x, 4.2, 0.13, ancho, 0.09, 0.1);
    for (const s of [-1, 1]) barra(f, BLANCO, [x + s * 1.1, y + 3.15, 0.1], [x + s * 1.1, y + 3.9, 0.1 + sale], 0.04);
  });

  // ---------- puerta de dos hojas con banderola y marco de piedra
  const z = FRENTE;
  caja(g, NEGRO, 0, 0.02, z + 0.02, 1.8, 3.66, 0.06); caja(g, VIDRIO, 0, 0.12, z + 0.06, 1.64, 2.3, 0.02); caja(g, VIDRIO, 0, 2.58, z + 0.06, 1.64, 1.02, 0.02);
  for (const x of [-0.84, 0, 0.84]) caja(f, NEGRO, x, 0.02, z + 0.09, 0.08, 2.5, 0.04); caja(g, NEGRO, 0, 2.45, z + 0.09, 1.72, 0.12, 0.05);
  for (const x of [-0.13, 0.13]) caja(f, 0xb9bcbe, x, 0.95, z + 0.13, 0.035, 0.6, 0.04);
  for (const x of [-0.5, -0.18, 0.18, 0.5]) caja(f, 0xf2b84b, x, 3.42, z + 0.08, 0.13, 0.13, 0.02); // luces que se ven adentro
  for (const s of [-1, 1]) { piedra(PIEDRA, s * 1.03 - 0.13, s * 1.03 + 0.13, z - 0.05, z + 0.12, 2.75, 3.68); }
  piedra(PIEDRA, -1.16, 1.16, z - 0.05, z + 0.13, 3.68, 3.98);
  caja(g, 0x8d8a84, 0, -0.14, z + 0.3, 2.1, 0.17, 0.55); // umbral

  // ---------- hastial: ojo de buey con aro de piedra y el enrejado de madera
  const ojo = 6.08, r = 0.8;
  g.suma('pintado', new T.CircleGeometry(r, 28).translate(0, y + ojo, z + 0.05), 0x2b2320);
  g.suma('pintado', new T.TorusGeometry(r, 0.07, 6, 32).translate(0, y + ojo, z + 0.08), MADERA);
  for (let i = 0; i < 16; i++) { // dovelas
    const a0 = (i / 16) * Math.PI * 2; if (Math.abs(a0 - 1.5 * Math.PI) < 0.5) continue;
    g.suma('pintado', new T.BoxGeometry(0.36, 0.24, 0.14).rotateZ(a0 + Math.PI / 2).translate(Math.cos(a0) * (r + 0.18), y + ojo + Math.sin(a0) * (r + 0.18), z + 0.07), i % 2 ? 0x77736b : 0x6b675f);
  }
  for (const x of [-0.27, 0.27]) caja(f, MADERA, x, ojo - 0.74, z + 0.1, 0.07, 1.48, 0.04); caja(f, MADERA, 0, ojo - 0.04, z + 0.1, 1.58, 0.08, 0.04);
  piedra(PIEDRA, -0.55, 0.55, z - 0.05, z + 0.1, ojo + r + 0.12, ojo + r + 0.32);

  const PEND = 0.78, VUELO = 0.45; dosAguas([-P, P, -4.2, FRENTE], 'z', y + 6, PEND, VUELO, 'revoque', CREMA);
  caja(g, ALERO, 0, 6 + P * PEND + 0.2, (FRENTE - 4.2) / 2, 0.38, 0.13, FRENTE + 4.2 + 2 * VUELO + 0.07); // tapa la cumbrera oscura de dosAguas
  const cumbre = 6 + P * PEND, bajo = (x: number) => cumbre - Math.abs(x) * PEND; // cara de abajo del faldón
  caja(g, MADERA, 0, cumbre - 0.62, z + VUELO - 0.08, 1.5, 0.1, 0.1);
  for (let x = -0.66; x <= 0.67; x += 0.165) caja(f, MADERA, x, cumbre - 0.6, z + VUELO - 0.08, 0.06, bajo(x) - cumbre + 0.6, 0.06);
  for (const s of [-1, 1]) barra(g, MADERA, [0, y + cumbre + 0.03, z + VUELO + 0.02], [s * (P + VUELO), y + bajo(P + VUELO) + 0.03, z + VUELO + 0.02], 0.17); // tapacanes

  // ---------- chapa a cuatro aguas; el frente se abre en el medio para dejar salir el hastial
  const X = A + 0.6, Zf = 0.6, Zb = FONDO - 0.6, zm = (Zf + Zb) / 2, h = y + ALERO_Y + 0.16, alto = 2.3, R = X - (Zf - zm), H = P + 0.2, Zc = -1.6;
  const en = (z_: number) => h + (alto * (Zf - z_)) / (Zf - zm);
  const a: T.Vector3Tuple = [-X, h, Zf], e: T.Vector3Tuple = [-H, h, Zf], fi: T.Vector3Tuple = [-H, en(Zc), Zc], gi: T.Vector3Tuple = [H, en(Zc), Zc], hd: T.Vector3Tuple = [H, h, Zf], b: T.Vector3Tuple = [X, h, Zf], p: T.Vector3Tuple = [-R, h + alto, zm], q: T.Vector3Tuple = [R, h + alto, zm], at: T.Vector3Tuple = [-X, h, Zb], bt: T.Vector3Tuple = [X, h, Zb];
  tri('chapa', CHAPA, [a, e, fi, a, fi, p, p, fi, gi, p, gi, q, gi, hd, b, gi, b, q, bt, at, p, bt, p, q, at, a, p, b, bt, q]);
  barra(g, ALERO, p, q, 0.16); for (const [u, v] of [[a, p], [at, p], [b, q], [bt, q]]) barra(g, ALERO, u, v, 0.13);
  /** Alero: el canto y, debajo, las puntas de los cabios. */
  const canto = (x0: number, x1: number, z0: number, z1: number) => { caja(g, ALERO, (x0 + x1) / 2, ALERO_Y - 0.06, (z0 + z1) / 2, x1 - x0, 0.22, z1 - z0); };
  canto(-X, -H, -0.05, Zf); canto(H, X, -0.05, Zf); canto(-X, X, Zb, FONDO + 0.05); canto(-X, -A + 0.05, FONDO, 0); canto(A - 0.05, X, FONDO, 0);
  for (let x = -A + 0.3; x < A; x += 0.95) if (Math.abs(x) > P + 0.3) caja(f, MADERA, x, ALERO_Y - 0.18, 0.28, 0.12, 0.12, 0.56);

  // ventanas de los costados y del fondo (supuestas)
  for (const s of [-1, 1]) for (const zz of [-3, -7]) { caja(g, NEGRO, s * (A + 0.02), 1.5, zz, 0.06, 1.9, 1.3); caja(g, VIDRIO, s * (A + 0.055), 1.57, zz, 0.02, 1.76, 1.16); }

  // ---------- cuerpo de atrás (supuesto) y portón de chapa a la derecha
  muro('revoque', CREMA, [-A, 7, -22, FONDO], y - 1, y + 3.8); dosAguas([-A, 7, -22, FONDO], 'x', y + 3.8, 0.3, 0.4, 'revoque', CREMA);
  caja(g, 0x33302e, 11.35, -0.4, -0.22, 3.5, 3, 0.1); for (let x = 9.75; x < 13.05; x += 0.22) caja(f, 0x46423f, x, -0.3, -0.16, 0.05, 2.85, 0.03); caja(g, 0x55504c, 11.35, 2.6, -0.2, 3.5, 0.1, 0.16);

  // ---------- vereda hasta el cordón, con su cantero
  const piso = new Piezas(), X0 = -10.25, X1 = 13.15;
  /** Losa acostada sobre el terreno. */
  const losa = (color: number, x0: number, x1: number, z0: number, z1: number, sobre = 0) => { const x = (x0 + x1) / 2, zz = (z0 + z1) / 2; piso.caja('pintado', x1 - x0, 0.05, z1 - z0, x, suelo(x, zz) + 0.12 + sobre, zz, color); };
  const C0 = VEREDA - 1.15, C1 = VEREDA - 0.2; // el cantero, junto al cordón
  for (let x = X0; x < X1 - 0.01; x += 0.5) for (let zz = 0; zz < VEREDA - 0.01; zz += 0.48) {
    const x1 = Math.min(X1, x + 0.485), z1 = Math.min(VEREDA, zz + 0.465), tierra = zz + 0.24 > C0 && zz + 0.24 < C1 && Math.abs(x) > 1.6;
    losa(tierra ? 0x6a5d4c : [0x8d8b88, 0x83817f, 0x96938f][Math.floor(azarDe(Math.round(x * 2), Math.round(zz * 2)) * 3)], x, x1, zz, z1);
  }
  for (let x = X0; x < X1 - 0.01; x += 1.5) losa(0x55585a, x, Math.min(X1, x + 1.5), 0, VEREDA, -0.012); // juntas

  /** Mata de hojas finas. */
  const mata = (x: number, zz: number, radio: number, largo: number, color: number, n: number) => {
    const s = suelo(x, zz) + 0.17;
    for (let i = 0; i < n; i++) {
      const giro = azarDe(i, x * 7) * Math.PI * 2, abre = 0.15 + azarDe(i + 3, x) * 0.75, l = largo * (0.6 + azarDe(x, i) * 0.55), d = azarDe(i, zz) * radio * 0.5;
      f.suma('pintado', new T.ConeGeometry(0.022, l, 3).translate(0, l / 2, 0).rotateZ(abre).rotateY(giro).translate(x + Math.cos(giro) * d, s, zz - Math.sin(giro) * d), new T.Color(color).multiplyScalar(0.85 + azarDe(i, 5) * 0.3));
    }
    g.suma('pintado', new T.IcosahedronGeometry(radio * 0.45, 0).scale(1, 0.7, 1).translate(x, s + radio * 0.2, zz), color);
  };
  const zc = (C0 + C1) / 2;
  for (const x of [-8.6, -4.7, -1.9, 3.4, 6.7]) mata(x, zc, 0.45, 0.85, 0x8fa468, 110);
  for (const x of [-9.7, 5, 8.6]) mata(x, zc, 0.35, 0.75, x === -9.7 ? 0x5a3a36 : 0x7a5a3a, 55);
  mata(10.6, zc - 0.1, 0.65, 1.35, 0x9cae6a, 180);
  // el poste verde de la foto ya está en el mapa: acá no se repite

  return { gruesa: g, fina: f, piso, fotos: m, y };
}

/** El nombre sobre la puerta, en letras comunes (no es el logo). */
export function cartelesPampero(y: number): T.Group {
  const l = document.createElement('canvas'); l.width = 1024; l.height = 200; const c = l.getContext('2d')!;
  c.fillStyle = '#17181a'; c.font = '800 180px "Segoe UI", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Pampero', 512, 92, 1000);
  const map = new T.CanvasTexture(l); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
  const q = new T.Mesh(new T.PlaneGeometry(2.6, 0.51), new T.MeshLambertMaterial({ map, transparent: true })); q.position.set(0, y + 4.4, 0.32);
  return new T.Group().add(q);
}
