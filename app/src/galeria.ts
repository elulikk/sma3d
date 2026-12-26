import * as T from 'three';
import { ADORNOS } from './adornos';
import { tendido, type Pano } from './hospital';
import { maqueta } from './maqueta';
import type { Fotos } from './maqueta';
import { Piezas } from './piezas';
import type { Lugar, Obra, Suelo } from './singulares';
import { SUELTOS } from './sueltos';
import { azarDe } from './suelos';

// Paseo de Compras, San Martín 970: la galería abierta que se mete en la manzana. Un patio con camino de baldosas y pasto a los lados, y alrededor la
// cabaña de Ohana, el fondo blanco (Movistar, DirecTV, Adelina Sur), el cuerpo de piedra de Scandinavian, el ala de techo verde de Vitale y Óptica Cervi.
// La planta del mapa (836634347) tenía el frente sobre la línea de la vereda: acá se la mete para adentro. Sale de una sola captura de calle, solo mirada:
// anchos, alturas y todo lo que no se ve de frente son estimados. x corre a la derecha del que mira desde la calle, z negativa es hacia adentro.
export const GALERIA: Lugar = { en: [385, 144], frente: 157 };
type P = [x: number, z: number];
/** El contorno en U: se camina por el patio. El cordón queda en z = 4,6 y los vecinos empiezan en x = -15 y x = 30,7. */
export const PLANTA: P[] = [[-15, -2.6], [-6.4, -2.6], [-6.4, -13], [-9, -13], [-9, -18], [8, -18], [8, -15.5], [17, -15.5], [17, -3.2], [24, -3.2], [24, -1.6], [30.7, -1.6], [30.7, -27], [-4.8, -27], [-4.8, -50], [-15, -50]];

const MADERA = '#8a5a35', TRONCO = 0x8d5a30, MARCO = 0x8a4a2c, VIDRIO = 0x2f3b40, CHAPA = '#474c52', VERDE_CHAPA = '#4d6b5c', CREMA = '#e6dfce', PIEDRA = '#9a958c', ROJIZO = 0xb0582c;

export function galeria(suelo: Suelo): Obra & { fotos: Fotos; piso: Piezas; y: number } {
  const { g, f, m, piso, pega, barra, vano, tri, dosAguas, muro } = maqueta(suelo, { alero: 0x6e4527, canto: 0x5a3820, marco: MARCO, vidrio: VIDRIO, techo: CHAPA });
  const y = Math.min(piso([-15, -6.4, -13, -2.6]), piso([-9, 17, -27, -15.5]), piso([17, 30.7, -15, -1.6]));
  const caja = (p: Piezas, color: T.ColorRepresentation, w: number, h: number, d: number, x: number, base: number, z: number) => p.caja('pintado', w, h, d, x, base, z, color);
  /** Paño de techo de cuatro puntos (en sentido antihorario visto desde arriba). */
  const pano = (color: string, a: T.Vector3Tuple, b: T.Vector3Tuple, c: T.Vector3Tuple, d: T.Vector3Tuple) => tri('chapa', color, [a, b, c, a, c, d]);
  /** Vidriera con marco de madera, parantes y travesaño, y cosas de colores adentro. */
  const vidriera = (l: 's' | 'e' | 'o', at: number, u: number, ancho: number, desde = 0.45, alto = 2, hojas = 3) => {
    vano(l, at, u, y + desde, ancho, alto, hojas); pega(f, MARCO, l, at, u, y + desde + alto * 0.74, ancho, 0.07, 0.05, 0.05);
    for (let i = 0, n = Math.round(ancho / 0.45); i < n; i++) pega(f, [0xd9a441, 0xc9473a, 0x4f8a9f, 0xe9e2d0, 0x6d8c4a][(i * 3 + Math.round(u)) % 5 < 0 ? 0 : Math.abs(i * 3 + Math.round(u)) % 5], l, at, u - ancho / 2 + ((i + 0.5) * ancho) / n, y + desde + 0.05 + 0.3 * azarDe(i, Math.round(u * 7)), 0.22, 0.25 + 0.3 * azarDe(i, 4), 0.015, 0.07);
  };

  // ---------- Ohana: la cabaña de troncos de la izquierda
  muro('tablas', MADERA, [-15, -6.4, -13, -2.6], y - 1, y + 3.1); dosAguas([-15, -6.4, -13, -2.6], 'z', y + 3.1, 0.42, 0.55, 'tablas', '#7a4c2c');
  vidriera('s', -2.6, -12.4, 3.6); vidriera('s', -2.6, -8, 1.8); vano('s', -2.6, -9.9, y, 1.1, 2.3, 2);
  for (const z of [-5, -8.5, -11.5]) vidriera('e', -6.4, z, 2, 0.7, 1.6, 2);
  // el porche: alero de tablas sobre troncos, con banderines y guirnalda de luces
  caja(g, 0x6e4527, 9.3, 0.14, 1.7, -10.55, y + 2.75, -1.8); pano(CHAPA, [-15.2, y + 3.25, -2.6], [-15.2, y + 2.9, -0.9], [-5.9, y + 2.9, -0.9], [-5.9, y + 3.25, -2.6]);
  for (const x of [-14.8, -12, -9, -6.2]) { g.suma('pintado', new T.CylinderGeometry(0.11, 0.13, 3.1, 8).translate(x, y + 1.25, -1.2), TRONCO); barra(g, TRONCO, [x, y + 2.2, -1.2], [x + (x > -7 ? -0.55 : 0.55), y + 2.75, -1.2], 0.09); }
  caja(g, TRONCO, 9, 0.16, 0.16, -10.5, y + 2.6, -1.2);
  for (let i = 0; i < 30; i++) { const x = -14.7 + i * 0.29, cae = 0.12 * Math.sin((i / 29) * Math.PI * 3) ** 2; f.suma('pintado', new T.SphereGeometry(0.045, 5, 4).translate(x, y + 2.52 - cae, -0.95), 0xffe9a8); if (i % 2) f.suma('pintado', new T.ConeGeometry(0.1, 0.22, 3).rotateX(Math.PI).translate(x, y + 2.36 - cae, -1.12), [0xc9473a, 0x2f62b0, 0xd9a441, 0x4a8f55][(i >> 1) % 4]); }
  g.incluir(SUELTOS.pizarra.modelo(), new T.Matrix4().makeRotationY(Math.PI).setPosition(-7.4, y, -0.7));

  // ---------- el anexo blanco del rincón izquierdo
  muro('revoque', CREMA, [-15, -9, -18.5, -13], y - 1, y + 3.3); dosAguas([-15, -9, -18.5, -13], 'z', y + 3.3, 0.38, 0.4, 'revoque', CREMA);
  vano('e', -9, -16.6, y, 0.95, 2.2); vano('e', -9, -14.5, y + 1, 1.2, 1.1, 2);

  // ---------- el fondo blanco de dos pisos: Movistar, DirecTV y Adelina Sur
  muro('revoque', CREMA, [-15, 8, -27, -18], y - 1, y + 5.9); dosAguas([-15, 8, -27, -18], 'x', y + 5.9, 0.34, 0.6, 'revoque', CREMA);
  vidriera('s', -18, -7, 1.6, 0.6, 1.7, 2); vano('s', -18, -5.2, y, 0.9, 2.25); vidriera('s', -18, 3.1, 8.6, 0.35, 2.2, 6);
  for (const x of [-7.2, 2.2]) vano('s', -18, x, y + 4, 2, 1.15, 3);
  pano(CHAPA, [-9, y + 3.35, -18], [-9, y + 2.95, -17], [8, y + 2.95, -17], [8, y + 3.35, -18]); caja(g, 0x33373c, 17, 0.14, 0.08, -0.5, y + 2.85, -16.98);
  caja(g, 0x4a3426, 0.22, 5.9, 0.12, -14.85, y, -17.96);

  // ---------- el cuerpo de piedra con hastial: Scandinavian
  muro('piedra', PIEDRA, [8, 17, -27, -15.5], y - 1, y + 4.6); dosAguas([8, 17, -27, -15.5], 'z', y + 4.6, 0.55, 0.5, 'piedra', PIEDRA);
  vidriera('s', -15.5, 10.6, 3.4, 0.4, 2.1); vidriera('s', -15.5, 14.9, 2.6, 0.4, 2.1); vano('s', -15.5, 12.9, y, 0.8, 2.3);
  vano('s', -15.5, 12.5, y + 4, 1.3, 0.95, 2);
  caja(g, 0x6e4527, 9, 0.14, 1.1, 12.5, y + 2.85, -15);

  // ---------- Vitale: el ala de techo verde que viene desde el fondo hasta cerca de la vereda, con postes rojizos
  muro('revoque', '#c9b08a', [17, 24, -15.5, -3.2], y - 1, y + 3); muro('piedra', PIEDRA, [17, 24, -27, -15.5], y - 1, y + 5.2); dosAguas([17, 30.7, -27, -15.5], 'x', y + 5.2, 0.36, 0.4, 'piedra', PIEDRA);
  for (const z of [-5.4, -9.1, -12.8]) vidriera('o', 17, z, 3, 0.45, 2, 3);
  vidriera('s', -3.2, 19, 3, 0.45, 2); vano('s', -3.2, 21.3, y, 1, 2.3); vidriera('s', -3.2, 23, 1.6, 0.45, 2, 2);
  // el techo: faldones verdes que vuelan sobre el patio y el frente, a cuatro aguas
  { const a: T.Vector3Tuple = [15.5, y + 3, -1.7], b: T.Vector3Tuple = [24.3, y + 3, -1.7], c: T.Vector3Tuple = [24.3, y + 3, -15.5], d: T.Vector3Tuple = [15.5, y + 3, -15.5], r: T.Vector3Tuple = [20.3, y + 4.9, -5.6], s: T.Vector3Tuple = [20.3, y + 4.9, -15.5];
    pano(VERDE_CHAPA, d, a, r, s); tri('chapa', VERDE_CHAPA, [a, b, r]); pano(VERDE_CHAPA, b, c, s, r);
    caja(g, 0x2f4238, 8.8, 0.16, 0.08, 19.9, y + 2.9, -1.7); caja(g, 0x2f4238, 0.08, 0.16, 13.8, 15.5, y + 2.9, -8.6); caja(g, 0x6e4527, 8.6, 0.08, 1.5, 19.9, y + 2.86, -2.45); caja(g, 0x6e4527, 1.5, 0.08, 12.3, 16.25, y + 2.86, -9.35);
    barra(g, 0x2f4238, a, r, 0.12); barra(g, 0x2f4238, b, r, 0.12); barra(g, 0x2f4238, r, s, 0.14); }
  for (const [x, z] of [[15.8, -2], [15.8, -5.4], [15.8, -9.1], [15.8, -12.8], [18.6, -2], [21.6, -2], [23.9, -2]]) { caja(g, ROJIZO, 0.2, 3, 0.2, x, y - 0.1, z); caja(g, 0x6e4527, 0.28, 0.3, 0.28, x, y - 0.05, z); }
  // la baranda de piedra baja al pie de la galería
  muro('piedra', PIEDRA, [21.9, 24, -1.95, -1.6], y - 0.5, y + 0.55);

  // ---------- Óptica Cervi: la punta derecha, revoque claro entre pilastras de piedra
  muro('revoque', '#d8ccb4', [24, 30.7, -15.5, -1.6], y - 1, y + 3.5); dosAguas([24, 30.7, -15.5, -1.6], 'z', y + 3.5, 0.4, 0.35, 'revoque', '#d8ccb4');
  for (const x of [24.3, 27.6, 30.4]) muro('piedra', '#b5a890', [x - 0.3, x + 0.3, -1.75, -1.45], y - 0.5, y + 3.5);
  vidriera('s', -1.6, 25.95, 2.5, 0.5, 1.9); vano('s', -1.6, 28.55, y, 1, 2.3); vidriera('s', -1.6, 29.6, 0.8, 0.5, 1.9, 1);
  // los fondos largos de la izquierda
  muro('revoque', '#cfc8b8', [-15, -4.8, -50, -27], y - 1, y + 3.4); dosAguas([-15, -4.8, -50, -27], 'z', y + 3.4, 0.35, 0.3, 'revoque', '#cfc8b8');

  const p = new Piezas(); patio(g, f, p, suelo);
  return { gruesa: g, fina: f, piso: p, fotos: m, y };
}

/** La vereda, el camino que entra a la galería y el pasto con sus canteros, bancos, faroles, cartelera y contenedor. */
function patio(g: Piezas, f: Piezas, p: Piezas, suelo: Suelo) {
  const rect = (x0: number, x1: number, z0: number, z1: number): Pano => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], SUBE = 0.17;
  /** Baldosas con su junta. */
  const baldosas = (q: Pano, color: number, lado: number, sube = SUBE) => {
    tendido(p, 0x6c6a66, suelo, q, sube - 0.008, 2);
    const en = (u: number, v: number): P => [0, 1].map((k) => (q[0][k] * (1 - u) + q[1][k] * u) * (1 - v) + (q[3][k] * (1 - u) + q[2][k] * u) * v) as P;
    const nu = Math.max(1, Math.round(Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) / lado)), nv = Math.max(1, Math.round(Math.hypot(q[3][0] - q[0][0], q[3][1] - q[0][1]) / lado)), a = 0.012 / (nu * lado), b = 0.012 / (nv * lado);
    for (let i = 0; i < nu; i++) for (let k = 0; k < nv; k++) tendido(p, new T.Color(color).multiplyScalar(0.92 + 0.14 * azarDe(i * 7 + Math.round(q[0][0]), k * 3 + Math.round(q[0][1]))).getHex(), suelo, [en(i / nu + a, k / nv + b), en((i + 1) / nu - a, k / nv + b), en((i + 1) / nu - a, (k + 1) / nv - b), en(i / nu + a, (k + 1) / nv - b)], sube, 2);
  };
  const matas = (x0: number, x1: number, z0: number, z1: number) => { for (let i = 0, n = Math.round((x1 - x0) * (z1 - z0) * 8); i < n; i++) { const x = x0 + (x1 - x0) * azarDe(i, Math.round(x0 * 9)), z = z0 + (z1 - z0) * azarDe(i + 7, Math.round(z0 * 11)), h = suelo(x, z) + SUBE, tono = [0x6f9438, 0x7ca241, 0x658a33, 0x87a347][i % 4]; for (let k = 0; k < 3; k++) f.suma('pintado', new T.ConeGeometry(0.012, 0.07 + 0.06 * azarDe(i, k + 9), 3).translate(0, 0.045, 0).rotateZ((k - 1) * 0.55).rotateY(azarDe(i, 2) * 6.3).translate(x, h, z), tono); } };
  const pasto = (x0: number, x1: number, z0: number, z1: number) => { tendido(p, 0x648a36, suelo, rect(x0, x1, z0, z1), SUBE + 0.006, 1.5); matas(x0 + 0.05, x1 - 0.05, z0 + 0.05, z1 - 0.05); };

  // la vereda: franja con pasto contra el cordón (cortada donde se entra) y el paso de baldosas grises
  baldosas(rect(-15, 30.7, -0.6, 2.5), 0x9b948a, 0.6); baldosas(rect(-15, 30.7, 2.5, 4.5), 0x8a847c, 0.6);
  for (const [a, b] of [[-6.5, -0.6], [5.2, 12.5], [13.5, 19]]) pasto(a, b, 2.6, 4.35);
  // el fondo de baldosas: bajo los aleros y delante de los locales
  baldosas(rect(-15, -6.4, -2.6, -0.6), 0x8f8578, 0.6); baldosas(rect(-9, 17, -18, -13), 0x938d84, 0.8); baldosas(rect(8, 15.6, -15.5, -13), 0x938d84, 0.8, SUBE + 0.004); baldosas(rect(15.4, 30.7, -3.2, -0.6), 0x8f8578, 0.6);
  // el camino del medio, que se abre hacia el fondo, y la vereda de los costados
  baldosas([[-0.6, -13], [5.6, -13], [4.4, -0.6], [0.6, -0.6]], 0x8c8880, 0.8);
  baldosas(rect(-6.4, -4.9, -13, -0.6), 0x8f8578, 0.6); baldosas(rect(14.4, 17, -13, -3.2), 0x8f8578, 0.65);
  // el pasto del patio, a los dos lados del camino
  for (const q of [[[-4.9, -13], [-0.7, -13], [0.5, -0.6], [-4.9, -0.6]], [[5.7, -13], [14.4, -13], [14.4, -0.6], [4.5, -0.6]]] as Pano[]) tendido(p, 0x648a36, suelo, q, SUBE, 1.5);
  matas(-4.8, -0.8, -12.9, -0.7); matas(5.8, 14.3, -12.9, -0.7); tendido(p, 0x648a36, suelo, rect(14.4, 15.4, -3.2, -0.6), SUBE, 1.5);

  const en = (x: number, z: number, giro = 0) => new T.Matrix4().makeRotationY(giro).setPosition(x, suelo(x, z) + SUBE, z);
  /** Arbusto redondeado; `rojo`: el de hojas de otoño. */
  const arbusto = (x: number, z: number, r: number, rojo = false) => {
    const h = suelo(x, z) + SUBE;
    for (let i = 0; i < 7; i++) { const a = i * 0.9, k = i ? 0.55 : 0; g.suma('pintado', new T.IcosahedronGeometry(r * (i ? 0.62 : 0.9), 1).translate(x + Math.cos(a) * r * k, h + r * (0.75 + 0.35 * azarDe(i, Math.round(x * 5))), z + Math.sin(a) * r * k), rojo ? (i % 2 ? 0x8f4a30 : 0x6f6a32) : (i % 2 ? 0x4f6b30 : 0x5d7a36)); }
    if (rojo) for (let i = 0; i < 24; i++) f.suma('pintado', new T.IcosahedronGeometry(0.06, 0).translate(x + (azarDe(i, 1) - 0.5) * r * 2.1, h + r * (0.5 + 1.3 * azarDe(i, 2)), z + (azarDe(i, 3) - 0.5) * r * 2.1), 0xc4483a);
  };
  arbusto(9.2, 2.9, 0.85); arbusto(12, 3.4, 0.55, true); arbusto(-2.2, 3.2, 0.55, true); arbusto(-3.6, -1.6, 0.65, true); arbusto(-1.4, -3.4, 0.6, true);
  arbusto(7.4, -10.5, 0.7, true); arbusto(9.6, -8.6, 0.45, true); arbusto(13.4, -11.6, 0.6);
  g.incluir(SUELTOS['cantero-calle'].modelo({ con: 'arbustos', largo: 3 }), en(-2.8, -10.5));
  g.incluir(SUELTOS.maceton.modelo(), en(-0.9, -13.7)); g.incluir(SUELTOS.maceton.modelo(), en(8.4, -13.7));
  /** Banco de listones con patas de hierro, mirando a +z. */
  const banco = (x: number, z: number) => {
    const h = suelo(x, z) + SUBE;
    for (const s of [-1, 1]) { g.caja('pintado', 0.07, 0.45, 0.5, x + s * 0.85, h, z, 0x23272a); g.caja('pintado', 0.07, 0.5, 0.07, x + s * 0.85, h + 0.4, z - 0.24, 0x23272a); }
    for (let i = 0; i < 4; i++) g.caja('pintado', 1.9, 0.04, 0.09, x, h + 0.45, z - 0.18 + i * 0.12, 0x6e4c30);
    for (let i = 0; i < 2; i++) g.caja('pintado', 1.9, 0.1, 0.035, x, h + 0.65 + i * 0.16, z - 0.27, 0x6e4c30);
  };
  banco(-2.6, 0); banco(-2.6, -6.5);
  /** Farol de hierro de dos brazos, al borde del alero de Vitale. */
  for (const [x, z] of [[14.7, -3.6], [14.7, -11]]) {
    const h = suelo(x, z) + SUBE; g.suma('pintado', new T.CylinderGeometry(0.045, 0.07, 3, 8).translate(x, h + 1.5, z), 0x23272a); g.caja('pintado', 0.8, 0.05, 0.05, x, h + 2.85, z, 0x23272a);
    for (const s of [-1, 1]) { g.caja('pintado', 0.2, 0.26, 0.2, x + s * 0.4, h + 2.9, z, 0xf2e6c0); g.suma('pintado', new T.ConeGeometry(0.19, 0.14, 4).translate(x + s * 0.4, h + 3.23, z), 0x23272a); }
  }
  // la cartelera con techito junto al cordón (el plano turístico)
  { const x = 19.8, z = 3.4, h = suelo(x, z) + SUBE; for (const s of [-1, 1]) g.caja('pintado', 0.1, 2.5, 0.1, x + s * 0.6, h, z, 0x7a5334); g.caja('pintado', 1.15, 1.7, 0.08, x, h + 0.6, z, 0x24527a); f.caja('pintado', 0.95, 0.75, 0.1, x, h + 1.35, z, 0xbcd4d0); f.caja('pintado', 0.95, 0.35, 0.1, x, h + 0.8, z, 0xe9e8e2); g.caja('pintado', 1.55, 0.1, 0.5, x, h + 2.45, z, 0xd9d4c4); }
  // el contenedor verde de residuos, en el cordón
  { const x = 6.4, z = 5.15, h = suelo(x, z) + 0.12; g.caja('pintado', 1.3, 0.95, 0.95, x, h + 0.16, z, 0x2f9a48); g.caja('pintado', 1.42, 0.12, 1.05, x, h + 1.11, z, 0x3db05a); f.caja('pintado', 0.6, 0.55, 0.02, x, h + 0.38, z + 0.485, 0xd9e2c8); for (const s of [-1, 1]) for (const t of [-1, 1]) g.suma('pintado', new T.CylinderGeometry(0.1, 0.1, 0.08, 10).rotateZ(Math.PI / 2).translate(x + s * 0.55, h + 0.1, z + t * 0.36), 0x1c1e20); }
  g.incluir(ADORNOS.bolardo.modelo({ color: '#2b2d2f' }), en(4.6, 4.2));
}

/** Los carteles de los locales, en letras comunes (no son los logos). */
export function cartelesGaleria(y: number): T.Group {
  const g = new T.Group();
  const hoja = (lineas: string[], ancho: number, alto: number, fondo: string | null, letra: string, x: number, h: number, z: number, giro = 0, tipo = '700 # Arial, sans-serif') => {
    const l = document.createElement('canvas'); l.width = 512; l.height = Math.round((512 * alto) / ancho); const c = l.getContext('2d')!;
    if (fondo) { c.fillStyle = fondo; c.fillRect(0, 0, 512, l.height); }
    const paso = l.height / lineas.length; c.fillStyle = letra; c.textAlign = 'center'; c.textBaseline = 'middle';
    lineas.forEach((t, i) => { c.font = tipo.replace('#', `${Math.round(paso * (i ? 0.46 : 0.7))}px`); c.fillText(t, 256, paso * (i + 0.52), 490); });
    const map = new T.CanvasTexture(l); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    const q = new T.Mesh(new T.PlaneGeometry(ancho, alto), new T.MeshLambertMaterial({ map, transparent: !fondo, alphaTest: fondo ? 0 : 0.4 })); q.position.set(x, y + h, z); q.rotation.y = giro; g.add(q);
  };
  hoja(['OHANA'], 4.2, 1.15, null, '#f4f2ea', -10.7, 4.35, -1.95, 0, '900 # Arial Black, sans-serif');
  hoja(['movistar'], 4, 0.7, '#2b7fb8', '#ffffff', -2.2, 5.05, -17.93);
  hoja(['DIRECTV'], 4, 0.7, '#2b5f9e', '#ffffff', -2.2, 4.25, -17.93, 0, '900 # Arial, sans-serif');
  hoja(['Adelina Sur', 'Regalos y diseño'], 4.4, 0.95, '#efe9dc', '#8c2f3a', 1.2, 2.55, -16.9, 0, 'italic 700 # Georgia, serif');
  hoja(['HH', 'scandinavian'], 2.6, 1.25, '#1f2a30', '#f1efe8', 11, 3.55, -15.44);
  hoja(['Vitale', 'todos'], 2.8, 0.95, '#161a14', '#cfe04a', 19.5, 2.45, -1.62, 0, 'italic 700 # Georgia, serif');
  hoja(['Vitale'], 2.6, 0.7, '#161a14', '#cfe04a', 15.42, 2.45, -7.2, -Math.PI / 2, 'italic 700 # Georgia, serif');
  hoja(['Óptica', 'Cervi'], 3, 1.2, '#4a241c', '#f2e8d4', 27.3, 2.95, -1.35, 0, 'italic 700 # Georgia, serif');
  return g;
}
