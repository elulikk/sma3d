import * as T from 'three';
import { ADORNOS } from './adornos';
import { arbol } from './caso';
import { tendido, type Pano } from './hospital';
import { Pared, laminas } from './jumbo';
import { maqueta } from './maqueta';
import type { Fotos } from './maqueta';
import { Piezas } from './piezas';
import type { Lugar, Obra, Suelo } from './singulares';
import { azarDe } from './suelos';

// Bunker Resto Bar, la esquina de Av. San Martín y Sarmiento: dos plantas verde oscuro, ventanas en arco arriba, una faja de tablas de largos desparejos que
// rodea el balcón y la ochava, y zócalo de madera y blanco. La puerta NO va en la ochava (ahí hay una ventana): da a San Martín. Con los dos vecinos que se
// ven: el local bajo del cartel «GAS» por San Martín y la casa gris por Sarmiento. Sale de tres capturas de calle, solo miradas: medidas estimadas (±15 %)
// y contrafrentes supuestos. Desde el vértice de San Martín con la ochava: x corre por la avenida (+x hacia Sarmiento) y z es negativa hacia adentro.
export const BUNKER: Lugar = { en: [565.68, 201.23], frente: 337.3 };
type P = [x: number, z: number];
export const PLANTAS: Record<string, P[]> = {
  '815761706': [[-14.32, 0], [0, 0], [3.49, -3.2], [3.25, -16.04], [-14.62, -15.89]],
  '815761704': [[-22.51, 0], [-14.32, 0], [-14.62, -15.89], [-22.71, -15.82]],
  '836847008': [[3.25, -16.04], [3.12, -23.67], [-22.8, -23.43], [-22.71, -15.82]],
};
const PLANTA = PLANTAS['815761706'];
export const SM = new Pared(PLANTA[0], PLANTA[1]), OCHAVA = new Pared(PLANTA[1], PLANTA[2]), SARMIENTO = new Pared(PLANTA[2], PLANTA[3]);
/** La puerta principal, sobre San Martín (u: metros desde el vecino). */
export const PUERTA = { u0: 7.8, u1: 9.4 };

const ALTO = 7.3, SUBE = 0.17, VUELO = 0.55;
const VERDE = '#1a6e35', MARCO = 0x154a2a, VIDRIO = 0x1f2a2e, MIEL = 0xb27a42, CLARA = 0xd9c49c, BLANCO = 0xe9e6dc, CHAPA = '#35322f', HIERRO = 0x1d1f21;

export function bunker(suelo: Suelo): Obra & { fotos: Fotos; piso: Piezas; y: number } {
  const { g, f, m, piso: nivel, barra, tri, dosAguas, muro } = maqueta(suelo, { alero: 0x6b4a30, canto: 0x2a2623, marco: MARCO, vidrio: VIDRIO, cubierta: 'chapa', techo: CHAPA });
  const y = nivel([PLANTA[0][0], PLANTA[2][0], PLANTA[3][1], 0]) - 0.02;
  /** Caja pegada a una pared: centro `u`, desde la altura `h`, asomando `d` metros más allá de `desde`. */
  const pon = (q: Piezas, color: T.ColorRepresentation, p: Pared, u: number, h: number, w: number, alto: number, d: number, desde = 0) =>
    q.suma('pintado', new T.BoxGeometry(w, alto, d).translate(u, y + h + alto / 2, desde + d / 2).applyMatrix4(p.en), color);
  /** Prisma de una planta, entre dos alturas sobre el piso. */
  const prisma = (que: string, color: string, planta: P[], h0: number, h1: number) =>
    m.suma(que, new T.ExtrudeGeometry(new T.Shape(planta.map(([x, z]) => new T.Vector2(x, -z))), { depth: h1 - h0, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y + h0, 0), color);
  /** Triángulo con la cara hacia arriba (o hacia abajo), sin importar el orden de las puntas. */
  const cara = (que: string, color: string, a: T.Vector3Tuple, b: T.Vector3Tuple, c: T.Vector3Tuple, arriba = true) => {
    const n = new T.Vector3(...b).sub(new T.Vector3(...a)).cross(new T.Vector3(...c).sub(new T.Vector3(...a))); tri(que, color, n.y >= 0 === arriba ? [a, b, c] : [a, c, b]);
  };

  // ================= el cuerpo verde =================
  prisma('revoque', VERDE, PLANTA, -1.2, ALTO);

  /** Ventana en arco del piso de arriba: el vidrio lo pinta cartelesBunker; acá el antepecho y el arco que sobresale. */
  for (const [p, u, w] of ARCOS) {
    pon(g, MARCO, p, u, 4.28, w + 0.24, 0.1, 0.16);
    for (const s of [-1, 1]) pon(g, MARCO, p, u + s * (w / 2 + 0.05), 4.38, 0.1, 1.37, 0.07);
    g.suma('pintado', new T.TorusGeometry(w / 2 + 0.05, 0.055, 5, 18, Math.PI).translate(u, y + 5.75, 0.04).applyMatrix4(p.en), MARCO);
  }
  // la baranda blanca de la primera ventana, asomando sobre las tablas
  for (let u = 2.2; u <= 3.71; u += 0.15) pon(f, BLANCO, SM, u, 3.6, 0.04, 1.55, 0.04, 0.4);
  pon(g, BLANCO, SM, 2.95, 5.12, 1.62, 0.07, 0.07, 0.39);

  // ---------- la planta baja de San Martín: puertas, vidrieras y los dos paneles blancos de la carta
  const marco = (p: Pared, u0: number, u1: number, h0: number, h1: number, color: number) => {
    for (const u of [u0 + 0.05, u1 - 0.05]) pon(g, color, p, u, h0, 0.1, h1 - h0, 0.1);
    for (const h of [h0, h1 - 0.1]) pon(g, color, p, (u0 + u1) / 2, h, u1 - u0, 0.1, 0.1);
  };
  // la puerta de la izquierda, verde, con una hoja abierta y oscura
  marco(SM, 0.55, 2.65, 0, 2.75, MARCO); pon(g, 0x2a7546, SM, 1.1, 0.05, 1.0, 2.6, 0.05); pon(g, 0x0f1413, SM, 2.07, 0.05, 0.96, 2.6, 0.03); pon(f, 0xc9ccc8, SM, 1.45, 1.1, 0.05, 0.18, 0.04, 0.05);
  // la puerta principal: dos hojas vidriadas de marco claro, banderola y escalón
  const { u0, u1 } = PUERTA, um = (u0 + u1) / 2;
  marco(SM, u0, u1, 0.1, 2.85, BLANCO); pon(g, VIDRIO, SM, um, 0.2, u1 - u0 - 0.2, 2.55, 0.04);
  pon(g, BLANCO, SM, um, 0.2, 0.09, 2.15, 0.08); pon(g, BLANCO, SM, um, 2.35, u1 - u0 - 0.16, 0.08, 0.08);
  for (const s of [-1, 1]) { pon(f, BLANCO, SM, um + s * 0.38, 0.9, 0.62, 0.06, 0.07); pon(f, 0x8c6a3a, SM, um + s * 0.11, 1.0, 0.035, 0.45, 0.04, 0.07); }
  pon(f, BLANCO, SM, um - 0.38, 1.35, 0.34, 0.46, 0.02, 0.05); // el cartelito de la puerta
  pon(g, 0x6f6a62, SM, um, -0.4, u1 - u0 + 0.2, 0.52, 0.3);
  for (const [a, b] of [[6.75, 7.7], [9.55, 10.45]]) { pon(g, BLANCO, SM, (a + b) / 2, 1.35, b - a, 1.55, 0.07); pon(f, MARCO, SM, (a + b) / 2, 2.9, b - a + 0.1, 0.08, 0.12); }
  // vidrieras (el nombre lo pinta cartelesBunker)
  for (const [p, a, b, h0] of VIDRIERAS) {
    marco(p, a, b, h0, 2.95, p === SARMIENTO ? 0x4a3222 : MARCO); pon(g, 0x2e4636, p, (a + b) / 2, h0 - 0.1, b - a + 0.2, 0.1, 0.2);
    pon(f, p === SARMIENTO ? 0x4a3222 : MARCO, p, a + (b - a) * 0.66, h0, 0.07, 2.95 - h0, 0.09);
  }

  // ---------- la faja de tablas: sobre la losa del balcón, con los largos desparejos y las puntas cortadas en bisel
  const fajas: [Pared, number, number, (u: number) => number][] = [
    [SM, 0, SM.largo + 0.36, (u) => (u > 7.6 ? CLARA : MIEL)], [OCHAVA, -0.05, OCHAVA.largo + 0.05, () => 0xc9a36c], [SARMIENTO, -0.36, 10.8, () => MIEL],
  ];
  fajas.forEach(([p, a, b, tono], n) => {
    pon(g, MARCO, p, (a + b) / 2, 3.3, b - a - 0.1, 0.14, VUELO - 0.02);
    const paso = 0.215, cuantas = Math.floor((b - a) / paso);
    for (let i = 0; i < cuantas; i++) {
      const u = a + (i + 0.5) * paso, az = (k: number) => azarDe(i + n * 67, k), onda = 0.17 * Math.sin(u * 1.05 + n), pie = 3.02 + onda + 0.28 * az(1), tope = 4.5 + onda + 0.42 * az(2), bisel = (az(3) - 0.5) * 0.24, w = paso - 0.035;
      const forma = new T.Shape([[-w / 2, pie - Math.min(0, bisel)], [w / 2, pie + Math.max(0, bisel)], [w / 2, tope + bisel / 2], [-w / 2, tope - bisel / 2]].map(([x, h]) => new T.Vector2(x, h)));
      const color = new T.Color(tono(u)).multiplyScalar(0.82 + 0.34 * az(4));
      g.suma('pintado', new T.ExtrudeGeometry(forma, { depth: 0.05, bevelEnabled: false }).translate(u, y, VUELO + 0.015 * (i % 2)).applyMatrix4(p.en), color.getHex());
    }
  });
  // costados de la faja sobre Sarmiento, para que no se vea hueca
  pon(g, 0x8f5f32, SARMIENTO, 10.8, 3.3, 0.08, 1.2, VUELO);

  // ---------- el zócalo: tablas blancas y salmón en la esquina, madera miel en el resto
  const zocalo = (p: Pared, a: number, b: number, h: number, sale: number, pintado: boolean, semilla: number) => {
    const paso = pintado ? 0.3 : 0.14, cuantas = Math.max(1, Math.round((b - a) / paso)), w = (b - a) / cuantas;
    for (let i = 0; i < cuantas; i++) {
      const az = azarDe(i + semilla, 9), color = pintado ? [0xe8e4da, 0xddd8cc, 0xe8e4da, 0xc98a6a, 0xd9d4c6][Math.floor(az * 5)] : new T.Color(0xa8663a).multiplyScalar(0.85 + 0.3 * az).getHex();
      pon(g, color, p, a + (i + 0.5) * w, -0.4, w - 0.012, h + 0.4, sale + 0.012 * (i % 2));
    }
    pon(g, pintado ? 0xb9b4a6 : 0x6d4326, p, (a + b) / 2, h, b - a, 0.05, sale + 0.05);
  };
  zocalo(SM, 0, 0.55, 1.15, 0.12, false, 1); zocalo(SM, 2.65, 7.75, 1.15, 0.12, false, 7); zocalo(SM, 9.45, 10.4, 1.15, 0.12, true, 31);
  zocalo(SM, 10.4, SM.largo + 0.1, 1.15, 0.14, true, 41); zocalo(OCHAVA, -0.05, OCHAVA.largo + 0.05, 1.12, 0.4, true, 53); zocalo(SARMIENTO, 0, 10.8, 1.15, 0.14, false, 61);
  // las matas del cantero de la ochava
  for (let i = 0; i < 26; i++) f.suma('pintado', new T.IcosahedronGeometry(0.11 + 0.08 * azarDe(i, 71), 0).scale(1, 0.85, 1).translate(1.2 + 2.3 * azarDe(i, 72), y + 1.24, 0.14 + 0.18 * azarDe(i, 73)).applyMatrix4(OCHAVA.en), [0x3f6a30, 0x567a34, 0x6d7a3a][i % 3]);

  // ---------- Sarmiento: postigo cerrado, la puerta chica con su techito, el postigo de arriba, el aire y los faroles
  pon(g, MARCO, SARMIENTO, 9.6, 1.2, 1.08, 1.85, 0.06); pon(g, 0x2a6a44, SARMIENTO, 9.6, 1.28, 0.92, 1.7, 0.09);
  for (let h = 1.38; h < 2.9; h += 0.14) pon(f, 0x1d4a30, SARMIENTO, 9.6, h, 0.8, 0.035, 0.11);
  marco(SARMIENTO, 11.0, 12.15, 0, 2.55, 0x5a2f22); pon(g, 0x1c1210, SARMIENTO, 11.575, 0.05, 0.95, 2.4, 0.04); pon(g, 0x7a3a26, SARMIENTO, 12.1, 0, 0.12, 2.6, 0.14);
  g.suma('pintado', new T.BoxGeometry(1.7, 0.07, 0.85).rotateX(0.42).translate(11.55, y + 2.82, 0.4).applyMatrix4(SARMIENTO.en), 0x5a4a38);
  for (const u of [10.85, 12.25]) barra(g, 0x4a3222, SARMIENTO.punto(u, y + 2.35, 0.05), SARMIENTO.punto(u, y + 2.75, 0.65), 0.07);
  pon(g, MARCO, SARMIENTO, 10.35, 5.0, 0.8, 1.05, 0.07); pon(g, 0x2a6a44, SARMIENTO, 10.35, 5.08, 0.64, 0.9, 0.1);
  pon(g, 0xd9d8d2, SARMIENTO, 0.75, 4.95, 0.55, 0.75, 0.3); for (let i = 0; i < 7; i++) pon(f, 0x8b8d8a, SARMIENTO, 0.75, 5.02 + i * 0.09, 0.42, 0.025, 0.012, 0.3);
  for (const [p, u] of [[SM, 7.25], [SARMIENTO, 8.75]] as const) { pon(g, HIERRO, p, u, 2.55, 0.14, 0.24, 0.18); pon(f, 0xf2d79a, p, u, 2.6, 0.09, 0.14, 0.2); }
  // bajada de agua
  pon(g, 0x14361f, SARMIENTO, 12.6, 0, 0.11, ALTO, 0.12);

  // ================= el techo: alero ancho de madera oscura y chapa tendida a varias aguas =================
  const BORDE: P[] = [[-14.45, 0.8], [0.32, 0.8], [4.27, -2.82], [4.05, -16.5], [-15.1, -16.4]];
  const en = ([x, z]: P, h: number): T.Vector3Tuple => [x, y + h, z], R1: T.Vector3Tuple = [-10, y + ALTO + 1.75, -8], R2: T.Vector3Tuple = [-3, y + ALTO + 1.75, -8];
  for (let i = 0; i < BORDE.length; i++) {
    const a = BORDE[i], b = BORDE[(i + 1) % BORDE.length];
    cara('tablas', '#6b4a30', en(a, ALTO - 0.02), en(b, ALTO - 0.02), [-5, y + ALTO - 0.02, -8], false);
    barra(g, 0x26221f, en(a, ALTO + 0.07), en(b, ALTO + 0.07), 0.17);
  }
  const [A, B, C, D, E] = BORDE.map((p) => en(p, ALTO + 0.14));
  for (const [a, b, c] of [[A, B, R2], [A, R2, R1], [B, C, R2], [C, D, R2], [D, E, R1], [D, R1, R2], [E, A, R1]]) cara('chapa', CHAPA, a, b, c);
  for (const [a, b] of [[A, R1], [B, R2], [C, R2], [D, R2], [E, R1], [R1, R2]]) barra(g, 0x211f1d, a, b, 0.1);
  // ménsulas bajo el alero y la chimenea de ladrillo con su gorro
  for (const p of [SM, OCHAVA, SARMIENTO]) for (let u = 0.5; u < p.largo; u += 1.6) barra(f, 0x4a3222, p.punto(u, y + ALTO - 0.45, 0.02), p.punto(u, y + ALTO - 0.05, 0.6), 0.09);
  muro('ladrillo', '#94503c', [1.3, 2.05, -12.9, -12.15], y + ALTO, y + 9.5); g.caja('pintado', 0.9, 0.12, 0.9, 1.675, y + 9.5, -12.525, 0x8b8b84);
  g.suma('pintado', new T.CylinderGeometry(0.2, 0.2, 0.35, 10).translate(1.675, y + 9.8, -12.525), 0x9ea2a4); g.suma('pintado', new T.ConeGeometry(0.34, 0.2, 10).translate(1.675, y + 10.08, -12.525), 0x7d8184);

  // ================= el vecino de San Martín: local bajo de techo oscuro con el cartel «GAS» =================
  const gas = PLANTAS['815761704'], GAS = new Pared(gas[0], gas[1]);
  prisma('revoque', '#a9735c', gas, -1.2, 3.1);
  marco(GAS, 0.6, 3.5, 0.95, 2.75, 0x2c241f); pon(g, VIDRIO, GAS, 2.05, 1.05, 2.7, 1.6, 0.04); marco(GAS, 4.3, 7.0, 0.95, 2.75, 0x2c241f); pon(g, VIDRIO, GAS, 5.65, 1.05, 2.5, 1.6, 0.04);
  for (const u of [1.55, 2.55, 5.65]) pon(f, 0x2c241f, GAS, u, 1.0, 0.07, 1.7, 0.09);
  // el zócalo de piedras claras desparejas
  for (let i = 0; i < 42; i++) { const u = 0.1 + i * 0.175, h = 0.35 + 0.45 * azarDe(i, 81); g.suma('pintado', new T.IcosahedronGeometry(0.11 + 0.05 * azarDe(i, 82), 0).scale(1, 0.8 + h, 0.55).rotateZ(azarDe(i, 83)).translate(u, y + 0.12 + 0.12 * (i % 3), 0.06).applyMatrix4(GAS.en), [0xb8b2a4, 0x969184, 0xc6c0b2][i % 3]); }
  // la galería: chapa oscura que vuela sobre pilares, con el hastial bajo hacia la calle
  const gx = gas[0][0], fin = gas[1][0] - 0.1;
  { const a: T.Vector3Tuple = [gx, y + 3.0, 1.35], b: T.Vector3Tuple = [fin, y + 3.0, 1.35], c: T.Vector3Tuple = [fin, y + 3.7, 0], d: T.Vector3Tuple = [gx, y + 3.7, 0];
    cara('chapa', '#3a3c42', a, b, c); cara('chapa', '#3a3c42', a, c, d); cara('tablas', '#4a2c24', a, b, c, false); cara('tablas', '#4a2c24', a, c, d, false); barra(g, 0x6e332c, a, b, 0.2); barra(g, 0x6e332c, b, c, 0.14);
    for (let x = gx + 0.3; x < fin; x += 0.32) barra(f, 0x2a2c31, [x, y + 3.03, 1.34], [x, y + 3.73, 0], 0.035); }
  for (const x of [gx + 0.15, gx + 3.9]) g.caja('pintado', 0.14, 3.0, 0.14, x, y, 1.15, 0x3a2a22);
  dosAguas([gas[3][0], gas[1][0] - 0.05, -15.8, -0.05], 'z', y + 3.1, 0.3, 0.25, 'revoque', '#a9735c');
  // el poste azul del cartel «GAS»
  g.caja('pintado', 0.62, 2.25, 0.16, gx + 7.75, y - 0.05, 0.25, 0x1d2c4a);

  // ================= el vecino de Sarmiento: la casa gris =================
  const gris = PLANTAS['836847008'], CASA = new Pared(gris[0], gris[1]);
  prisma('revoque', '#9a9a96', gris, -1.2, 3.0); prisma('tejuela', '#77767a', gris, 3.0, 5.0);
  dosAguas([gris[2][0], gris[0][0] - 0.02, gris[1][1] + 0.05, gris[0][1] - 0.05], 'x', y + 5.0, 0.6, 0.45, 'tejuela', '#77767a');
  for (const s of [-1, 1]) barra(g, BLANCO, [gris[0][0] + 0.46, y + 4.92, (gris[0][1] + gris[1][1]) / 2 + s * 4.2], [gris[0][0] + 0.46, y + 7.4, (gris[0][1] + gris[1][1]) / 2], 0.14); // el borde blanco del hastial
  pon(g, 0x6b4426, CASA, 3.6, 0.95, 2.0, 1.55, 0.09); pon(g, VIDRIO, CASA, 3.6, 1.05, 1.75, 1.35, 0.12); for (const u of [3.0, 3.6, 4.2]) pon(f, 0x6b4426, CASA, u, 1.05, 0.07, 1.35, 0.14); pon(f, 0x6b4426, CASA, 3.6, 1.95, 1.8, 0.07, 0.14);
  pon(g, BLANCO, CASA, 2.6, 3.55, 1.5, 1.05, 0.07); pon(g, VIDRIO, CASA, 2.6, 3.65, 1.3, 0.85, 0.1); pon(f, BLANCO, CASA, 2.6, 3.65, 0.07, 0.85, 0.12);
  pon(g, 0x6c6c68, CASA, 3.8, 2.75, 7.4, 0.16, 0.35);

  // ================= la vereda y lo que hay en ella =================
  const piso = (x: number, z: number) => suelo(x, z) + SUBE;
  const prop = (clave: string, datos: Record<string, unknown>, x: number, z: number, giro = 0, donde = g) => donde.incluir(ADORNOS[clave].modelo(datos), new T.Matrix4().makeRotationY(giro).setPosition(x, piso(x, z), z));
  // macetones cuadrados con pasto seco
  for (const [x, z] of MACETAS) prop('maceta-pastos', {}, x, z);
  // las rejitas de los canteros y lo que crece adentro
  for (const [x0, z0, x1, z1] of CANTEROS) {
    const lx = x1 - x0, lz = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    for (const z of [z0, z1]) prop('vallita-hierro', { largo: lx, alto: 0.55 }, cx, z, 0, f);
    for (const x of [x0, x1]) prop('vallita-hierro', { largo: lz, alto: 0.55 }, x, cz, Math.PI / 2, f);
    for (let i = 0; i < lx * lz * 5; i++) {
      const x = x0 + 0.15 + (lx - 0.3) * azarDe(i, Math.round(x0 * 10)), z = z0 + 0.12 + (lz - 0.24) * azarDe(i, 92), h = piso(x, z);
      if (i % 9 === 0) for (let k = 0; k < 9; k++) { const t = 0.7 * k; barra(f, 0x5a3a34, [x, h, z], [x + 0.28 * Math.cos(t), h + 0.35 + 0.25 * azarDe(k, i), z + 0.28 * Math.sin(t)], 0.025); } // hojas en punta
      else f.suma('pintado', new T.IcosahedronGeometry(0.07 + 0.1 * azarDe(i, 93), 0).scale(1, 0.75, 1).translate(x, h + 0.08, z), [0x4c6a30, 0x657a38, 0x7a6a42, 0x8a4a3a][i % 7 === 0 ? 3 : i % 3]);
    }
  }
  // los tres árboles: el de hojas anaranjadas de San Martín, el grande pelado de Sarmiento y el pino chico de la puerta
  const [t1, t2, t3] = ARBOLES;
  arbol(g, f, t1[0], piso(...t1), t1[1], 0.82, 211);
  for (let i = 0; i < 520; i++) {
    const r = Math.cbrt(azarDe(i, 95)), a = 6.283 * azarDe(i, 96), h = 2 * azarDe(i, 97) - 1, c = Math.sqrt(1 - h * h);
    f.suma('pintado', new T.IcosahedronGeometry(0.075, 0).scale(1, 0.5, 1).translate(t1[0] - 0.1 + 1.9 * r * c * Math.cos(a), piso(...t1) + 4.5 + 1.6 * r * h, t1[1] + 1.4 * r * c * Math.sin(a)), [0xc2621f, 0xa8471c, 0xd98a2b, 0x9a5a2a][i % 4]);
  }
  arbol(g, f, t2[0], piso(...t2), t2[1], 1.3, 307);
  { const [x, z] = t3, h = piso(x, z); g.suma('pintado', new T.CylinderGeometry(0.07, 0.1, 0.5, 7).translate(x, h + 0.25, z), 0x4a3a2e); for (let i = 0; i < 6; i++) g.suma('pintado', new T.ConeGeometry(0.8 - i * 0.11, 0.62, 11).rotateY(i * 1.3).translate(x, h + 0.62 + i * 0.32, z), i % 2 ? 0x5a7a68 : 0x4c6b5c); }
  // el poste con la caja y los cables que cruzan la esquina
  const [px, pz] = POSTE; prop('poste-caja', { alto: 8.6 }, px, pz);
  const h0 = piso(px, pz);
  for (const [h, d] of [[8.3, -0.1], [8.0, 0.14], [7.5, -0.04], [6.4, 0.1], [6.0, -0.12]] as const) for (const [ex, ez] of [[-30, pz], [26, pz], [px + 1.5, -26]] as const) {
    if (ez === -26 && h > 7.6) continue;
    const medio: T.Vector3Tuple = [(px + ex) / 2, h0 + h - 0.4, (pz + ez) / 2 + d]; barra(f, 0x17181a, [px, h0 + h, pz + d], medio, 0.022); barra(f, 0x17181a, medio, [ex, h0 + h - 0.1, ez + d], 0.022);
  }
  // los postes azules: la parada de San Martín (con su tablita) y el cartel de la esquina sobre Sarmiento
  for (const [x, z, giro, cartel] of [[-1.9, 2.85, 0, 0xc9651f], [5.3, -2.5, Math.PI / 2, 0x1d4f9c]] as const) {
    const h = piso(x, z); g.suma('pintado', new T.CylinderGeometry(0.045, 0.045, 2.9, 8).translate(x, h + 1.45, z), 0x1d4f9c);
    g.suma('pintado', new T.BoxGeometry(0.46, 0.62, 0.05).rotateY(giro).translate(x, h + 2.6, z), cartel); f.suma('pintado', new T.BoxGeometry(0.34, 0.14, 0.062).rotateY(giro).translate(x, h + 2.66, z), BLANCO);
  }

  const p = new Piezas(); vereda(f, p, suelo);
  return { gruesa: g, fina: f, piso: p, fotos: m, y };
}

/** Las ventanas en arco de arriba: pared, centro y ancho. */
const ARCOS: [Pared, number, number][] = [[SM, 2.95, 1.45], [SM, 5.75, 1.45], [SM, 9.3, 1.3], [SM, 12.1, 1.35], [OCHAVA, 2.35, 1.35], [SARMIENTO, 3.2, 1.2], [SARMIENTO, 6.2, 1.2], [SARMIENTO, 7.75, 1.2]];
/** Las vidrieras: pared, de dónde a dónde y desde qué altura. */
const VIDRIERAS: [Pared, number, number, number][] = [[SM, 3.4, 6.65, 1.25], [SM, 10.55, 13.85, 1.25], [OCHAVA, 1.45, 3.35, 1.2], [SARMIENTO, 0.6, 4.3, 1.2], [SARMIENTO, 5.45, 8.4, 1.2]];
export const MACETAS: P[] = [[-0.25, 2.25], [5.0, -4.3]];
export const CANTEROS: [number, number, number, number][] = [[-12.6, 1.9, -7.4, 3.0], [4.35, -15.0, 5.55, -7.4]];
export const ARBOLES: P[] = [[-4.3, 2.4], [4.95, -9.1], [4.25, -15.7]];
export const POSTE: P = [-2.7, 2.85];
/** El cordón: recto por San Martín, la curva de la esquina y recto por Sarmiento. */
export const CORDON: P[] = [[-22.5, 3.2], [-10, 3.2], [0.7, 3.2], [2.0, 3.1], [3.2, 2.6], [4.2, 1.8], [5.0, 0.8], [5.5, -0.4], [5.7, -1.7], [5.7, -12], [5.7, -23.6]];

/** Baldosas grises hasta el cordón, el borde amarillo y las franjas de guía de la esquina. */
function vereda(f: Piezas, p: Piezas, suelo: Suelo) {
  const forma: P[] = [...CORDON, [3.12, -23.6], PLANTA[3], PLANTA[2], PLANTA[1], PLANTA[0], [-22.5, 0]];
  const dentro = (x: number, z: number) => forma.reduce((si, [ax, az], i) => { const [bx, bz] = forma[(i + 1) % forma.length]; return (az > z) !== (bz > z) && x < ax + ((bx - ax) * (z - az)) / (bz - az) ? !si : si; }, false);
  // el fondo, en tiras entre la pared y el cordón: es la junta de las baldosas
  const adentro: P[] = [[-22.5, 0], [-10, 0], [0, 0], [0.6, -0.55], [1.35, -1.25], [2.1, -1.9], [2.7, -2.45], [3.2, -2.95], [3.45, -3.2], [3.3, -12], [3.12, -23.6]];
  for (let i = 0; i + 1 < CORDON.length; i++) tendido(p, 0x77706a, suelo, [adentro[i], CORDON[i], CORDON[i + 1], adentro[i + 1]] as unknown as Pano, SUBE - 0.012, 1.2);
  const L = 0.6;
  for (let i = -38; i < 10; i++) for (let k = -40; k < 6; k++) {
    const a = i * L + 0.01, b = a + L - 0.02, c = k * L + 0.01, d = c + L - 0.02;
    if (([[a, c], [b, c], [b, d], [a, d]] as P[]).every(([x, z]) => dentro(x, z))) tendido(p, new T.Color([0x9a8c84, 0x93867f, 0xa0928a, 0x8f847e][Math.floor(azarDe(i + 60, k + 60) * 4)]).getHex(), suelo, [[a, c], [b, c], [b, d], [a, d]], SUBE, 1.4);
  }
  for (let i = 0; i + 1 < CORDON.length; i++) { // el cordón pintado de amarillo, gastado
    const [ax, az] = CORDON[i], [bx, bz] = CORDON[i + 1], l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l, nz = (bx - ax) / l;
    tendido(p, 0xc9a640, suelo, [[ax, az], [bx, bz], [bx - nx * 0.18, bz - nz * 0.18], [ax - nx * 0.18, az - nz * 0.18]], SUBE + 0.012, 1.2);
  }
  // la guía para ciegos de la bajada
  for (let i = 0; i < 6; i++) tendido(p, 0xc7bfa8, suelo, [[1.0 + i * 0.13, 1.1], [1.07 + i * 0.13, 1.1], [1.07 + i * 0.13, 2.9], [1.0 + i * 0.13, 2.9]], SUBE + 0.008, 1);
  for (let i = 0; i < 170; i++) { const x = -22 + 27 * azarDe(i, 101), z = 2.2 + 0.8 * azarDe(i, 102); f.caja('pintado', 0.09, 0.008, 0.07, x, suelo(x, z) + SUBE + 0.004, z, [0x8a5a2a, 0xa8702c, 0x6d4a28][i % 3]); } // hojas caídas
}

/** Los vidrios de los arcos, las vidrieras con el nombre, los carteles de la faja y el «GAS». Letras comunes: ni logos ni marcas dibujadas. */
export function cartelesBunker(y: number): T.Group {
  const g = new T.Group(), hoja = laminas(g, y);
  type C = CanvasRenderingContext2D;
  const letras = (c: C, t: string, x: number, h: number, alto: number, ancho: number, tipo = '700 # Arial, sans-serif') => { c.font = tipo.replace('#', `${Math.round(alto)}px`); c.fillText(t, x, h, ancho); };
  const reflejo = (c: C, w: number, h: number) => { const b = c.createLinearGradient(0, h, w, 0); b.addColorStop(0.3, 'rgba(200,225,240,0)'); b.addColorStop(0.47, 'rgba(200,225,240,.16)'); b.addColorStop(0.62, 'rgba(200,225,240,0)'); c.fillStyle = b; c.fillRect(0, 0, w, h); };
  // ventanas en arco: paños chicos de marco oscuro, con la forma recortada
  ARCOS.forEach(([p, u, a], n) => hoja(p, u, 4.38, a, 1.37 + a / 2, 0.03, 0.55, 256, (c, w, h) => {
    const r = w / 2; c.beginPath(); c.moveTo(0, h); c.lineTo(0, r); c.arc(r, r, r, Math.PI, 0); c.lineTo(w, h); c.closePath(); c.save(); c.clip();
    const luz = c.createLinearGradient(0, 0, 0, h); luz.addColorStop(0, '#3a4650'); luz.addColorStop(1, '#1c2124'); c.fillStyle = luz; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(225,215,190,.22)'; c.fillRect(w * (0.06 + 0.5 * azarDe(n, 4)), h * 0.1, w * 0.3, h); reflejo(c, w, h);
    c.fillStyle = '#c9c6ba'; for (let i = 1; i < 4; i++) c.fillRect((i * w) / 4 - 2, 0, i === 2 ? 7 : 4, h); for (let j = 1; j < 5; j++) c.fillRect(0, (j * h) / 5, w, 4);
    c.restore();
  }));
  // vidrieras: oscuras, con las mesas apenas; en dos de San Martín, el nombre en blanco
  VIDRIERAS.forEach(([p, a, b, h0], n) => hoja(p, (a + b) / 2, h0 + 0.1, b - a - 0.2, 2.75 - h0, 0.035, 0.6, 768, (c, w, h) => {
    const fondo = c.createLinearGradient(0, 0, 0, h); fondo.addColorStop(0, '#20282b'); fondo.addColorStop(1, '#342a22'); c.fillStyle = fondo; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,214,150,.6)'; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(w * (0.13 + i * 0.25), h * (0.12 + 0.07 * azarDe(i, n)), h * 0.025, 0, 7); c.fill(); }
    c.fillStyle = 'rgba(180,140,100,.3)'; for (let i = 0; i < 4; i++) { c.fillRect(w * (0.06 + i * 0.25), h * 0.72, w * 0.16, h * 0.05); c.fillRect(w * (0.13 + i * 0.25), h * 0.77, w * 0.015, h * 0.23); }
    reflejo(c, w, h);
    const nombre = p === SM;
    if (nombre) { c.fillStyle = '#f4f2ea'; letras(c, 'Bunker', w / 2, h * 0.43, h * 0.34, w * 0.8, 'italic 400 # "Brush Script MT", "Segoe Script", cursive'); letras(c, 'R E S T O   B A R', w / 2, h * 0.68, h * 0.1, w * 0.7, '600 # Arial, sans-serif'); }
  }));
  // sobre las tablas: «Corona» en la ochava, «Absolut.» y el escudo redondo en San Martín, y la chapita roja
  const F = VUELO + 0.09;
  hoja(OCHAVA, OCHAVA.largo / 2 + 0.2, 3.5, 2.2, 0.85, F, 0.8, 768, (c, w, h) => {
    c.fillStyle = '#fbfaf5'; c.shadowColor = 'rgba(40,18,6,.95)'; c.shadowBlur = h * 0.1; c.strokeStyle = '#5a3418'; c.lineWidth = h * 0.09; c.lineJoin = 'round'; c.font = `italic 700 ${Math.round(h * 0.66)}px "Old English Text MT", Georgia, serif`; c.strokeText('Corona', w / 2, h * 0.55, w * 0.95); letras(c, 'Corona', w / 2, h * 0.55, h * 0.66, w * 0.95, 'italic 700 # "Old English Text MT", Georgia, serif');
  });
  hoja(SM, 3.55, 3.6, 1.45, 0.46, F, 0.5, 512, (c, w, h) => { c.fillStyle = '#1d2c5a'; c.fillRect(0, 0, w, h); c.fillStyle = '#f4f4f4'; letras(c, 'ABSOLUT.', w / 2, h * 0.54, h * 0.68, w * 0.92, '900 # Arial Narrow, Arial, sans-serif'); });
  hoja(SM, 8.6, 3.22, 1.25, 1.25, F + 0.01, 0.4, 256, (c, w, h) => {
    const disco = (r: number, color: string, x = w / 2, yy = h / 2) => { c.fillStyle = color; c.beginPath(); c.arc(x, yy, r, 0, 7); c.fill(); };
    disco(w * 0.49, '#222427'); disco(w * 0.43, '#d9d6cc'); disco(w * 0.39, '#2b2d31'); // escudo de tres círculos entrelazados
    for (const [dx, dy] of [[-0.13, 0.07], [0.13, 0.07], [0, -0.14]]) { c.strokeStyle = '#d9d6cc'; c.lineWidth = w * 0.045; c.beginPath(); c.arc(w * (0.5 + dx), h * (0.5 + dy), w * 0.15, 0, 7); c.stroke(); }
  });
  hoja(SM, 12.0, 3.75, 0.75, 0.3, F, 0.4, 256, (c, w, h) => { c.fillStyle = '#b3271f'; c.fillRect(0, 0, w, h); c.strokeStyle = '#f4e6c0'; c.lineWidth = 8; c.strokeRect(8, 8, w - 16, h - 16); c.fillStyle = '#f4e6c0'; c.fillRect(w * 0.2, h * 0.42, w * 0.6, h * 0.16); });
  // las hojas de la carta, el cartelito de la puerta y el «GAS» del vecino
  for (const u of [7.225, 10.0]) hoja(SM, u, 1.45, 0.8, 1.35, 0.075, 0.3, 256, (c, w, h) => { c.fillStyle = '#f6f4ec'; c.fillRect(0, 0, w, h); c.fillStyle = '#3a3a3a'; for (let i = 0; i < 16; i++) { const t = i % 5 === 0; c.fillRect(w * (t ? 0.2 : 0.1), h * (0.07 + i * 0.056), w * (t ? 0.6 : 0.45 + 0.35 * azarDe(i, u)), h * (t ? 0.024 : 0.011)); } });
  const gas = PLANTAS['815761704'];
  hoja(new Pared(gas[0], gas[1]), 7.75, 1.05, 0.55, 0.3, 0.34, 0.6, 256, (c, w, h) => { c.fillStyle = '#1d2c4a'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffffff'; letras(c, 'GAS', w / 2, h * 0.54, h * 0.82, w * 0.9, '900 # Arial, sans-serif'); });
  return g;
}
