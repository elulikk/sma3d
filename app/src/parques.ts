import * as T from 'three';
import { tendido } from './hospital';
import type { Pano } from './hospital';
import { maqueta } from './maqueta';
import type { Caja, Fotos } from './maqueta';
import { Piezas } from './piezas';
import type { Lugar, Obra, Suelo } from './singulares';
import { azarDe } from './suelos';

// La Administración de Parques Nacionales de Elordi y Perito Moreno: cuerpo de esquina de tres niveles con la entrada en la ochava, faja de tablas rojizas, pilares de
// piedra, vidrio oscuro, techo a cuatro aguas de alero ancho y dos alas de dos pisos. La planta es la del mapa (385490929); el resto sale de una captura de calle, solo
// mirada, y de las notas de una foto de Mapillary. Las medidas son estimadas; los fondos no se ven. Desde la esquina: x va por Perito Moreno hacia el este y z es
// negativa hacia adentro, por Elordi.
export const PARQUES: Lugar = { en: [353.47, 402.55], frente: 155.1 };
/** La planta, con la ochava cortada (en metros del lugar). */
export const PLANTA: [number, number][] = [[0, -5.5], [5.5, 0], [36.6, 0], [36.6, -12.2], [13, -12.2], [13, -13], [10.5, -13], [10.5, -29.25], [0, -29.25]];
export const OCHAVA: [[number, number], [number, number]] = [[0, -5.5], [5.5, 0]];
const TORRE: Caja = [0, 13, -13, 0], ALA_MORENO: Caja = [13, 36.6, -12.2, 0], ALA_ELORDI: Caja = [0, 10.5, -29.25, -13];

const PIEDRA = '#9b9486', ROJIZA = '#9a5340', VIDRIO = 0x232e36, MARCO = 0x56616a, HORMIGON = 0xa9a59b, OSCURO = 0x2a2d30, CEMENTO = 0xaaa398;

export function parques(suelo: Suelo): Obra & { fotos: Fotos; piso: Piezas; y: number } {
  const { g, f, m, piso, pega, barra, muro, tramo, cuatroAguas, dosAguas } = maqueta(suelo, { alero: 0x8a5430, canto: 0x23262a, marco: MARCO, vidrio: VIDRIO, cubierta: 'chapa', techo: '#2d323a' });
  const y = piso(TORRE) - 0.15;

  // ---------- la planta baja del cuerpo de esquina: piedra, con la ochava retirada bajo el volumen de arriba
  const figura = new T.Shape([[0, -5.5], [5.5, 0], [13, 0], [13, -13], [0, -13]].map(([x, z]) => new T.Vector2(x, -z)));
  m.suma('piedra', new T.ExtrudeGeometry(figura, { depth: 4.3, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y - 1, 0), PIEDRA);
  const [a, b] = OCHAVA;
  for (const [u0, u1] of [[0.04, 0.24], [0.76, 0.96]]) { tramo(g, 0x8b4a2a, a, b, y, 3.3, 0.08, 0, u0, u1); for (let k = 1; k < 5; k++) tramo(f, 0x6a3720, a, b, y, 3.3, 0.02, 0.08, u0 + ((u1 - u0) * k) / 5, u0 + ((u1 - u0) * k) / 5 + 0.003); }
  tramo(g, VIDRIO, a, b, y, 3.05, 0.06, 0, 0.24, 0.76);
  for (const u of [0.24, 0.37, 0.5, 0.63, 0.757]) tramo(g, 0x8d949a, a, b, y, 3.05, 0.06, 0.05, u - 0.003, u + 0.004);
  tramo(g, 0x8d949a, a, b, y + 2.4, 0.08, 0.06, 0.05, 0.24, 0.76); tramo(g, 0x8d949a, a, b, y + 3.0, 0.1, 0.08, 0.05, 0.24, 0.76);
  for (const u of [0.475, 0.525]) tramo(f, 0xd6d8da, a, b, y + 0.95, 0.5, 0.05, 0.13, u - 0.004, u + 0.004);
  tramo(g, 0x8f8a80, a, b, y - 0.6, 0.66, 1.1, 0, 0.18, 0.82);
  for (const [x, z] of [[0.25, -4], [4, -0.25]]) { g.caja('pintado', 0.34, 3.4 + 1, 0.34, x, y - 1, z, HORMIGON); }
  // la madera rojiza del primer piso, que sigue por las alas
  muro('tablas', ROJIZA, TORRE, y + 3.3, y + 4.7);
  for (const h of [3.62, 3.98, 4.34]) { pega(f, 0x7a3f30, 's', 0, 4.5, y + h, 9, 0.025, 0.015); pega(f, 0x7a3f30, 'o', 0, -4.5, y + h, 9, 0.025, 0.015); }

  // ---------- los dos pisos de vidrio oscuro
  const [x0, x1, z0, z1] = TORRE, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  g.caja('pintado', w - 0.1, 5.9, d - 0.1, cx, y + 4.7, cz, VIDRIO);
  for (const [h, alto] of [[4.66, 0.1], [7.2, 0.26], [10.46, 0.16]]) g.caja('pintado', w + 0.06, alto, d + 0.06, cx, y + h, cz, h === 7.2 ? HORMIGON : MARCO);
  for (const [l, at, desde, largo] of [['s', z1, x0, w], ['n', z0, x0, w], ['o', x0, z0, d], ['e', x1, z0, d]] as const) {
    for (let i = 0, n = Math.round(largo / 1.1); i <= n; i++) pega(f, MARCO, l, at, desde + (i * largo) / n, y + 4.76, i % 4 ? 0.05 : 0.11, 5.7, 0.05, -0.03);
    for (const h of [5.5, 8.25, 9.55]) pega(f, MARCO, l, at, desde + largo / 2, y + h, largo, 0.05, 0.05, -0.03);
  }
  for (let h = 4.95; h < 7.15; h += 0.19) pega(f, 0x3d4a53, 'o', 0, -4.5, y + h, 9, 0.035, 0.012); // las persianas sobre Elordi
  for (const [l, u, h] of [['o', -3, 9.9], ['o', -6.5, 9.9], ['s', 3.2, 9.9], ['s', 7.6, 9.9], ['s', 5.4, 8.9]] as const) pega(f, 0xc9cfd0, l, 0, u, y + h, 0.9, 0.09, 0.012); // las luces de adentro
  g.suma('pintado', new T.BoxGeometry(1.1, 1.15, 0.05).rotateX(-0.42).translate(6.6, y + 8.9, 0.3), 0x40505c); // la ventana abierta
  g.caja('pintado', 0.14, 6.1, 0.14, x0, y + 4.6, z1, MARCO);

  // ---------- los pilares anchos de piedra, los parantes y el techo
  muro('piedra', PIEDRA, [-0.35, 0.2, -13, -9], y - 1, y + 7.2); muro('piedra', PIEDRA, [9, 13, -0.2, 0.35], y - 1, y + 7.2);
  for (const [x, z] of [[-0.18, -13.15], [13.15, 0.18]]) g.caja('pintado', 0.22, 11.6, 0.22, x, y - 1, z, OSCURO);
  cuatroAguas(TORRE, y + 10.62, 0.42, 1.5);

  // ---------- las alas
  const ala = (c: Caja, eje: 'x' | 'z') => {
    muro('tablas', '#7c4a38', c, y - 1, y + 6.9); dosAguas(c, eje, y + 6.9, eje === 'x' ? 0.45 : 0.5, 0.9, 'tablas', '#7c4a38');
  };
  ala(ALA_MORENO, 'x'); ala(ALA_ELORDI, 'z');
  /** Frente de un ala: zócalo de piedra, vidriera entre parantes, la faja rojiza y la tira de ventanas. */
  const frente = (l: 's' | 'o' | 'n' | 'e', at: number, desde: number, hasta: number) => {
    const u = (desde + hasta) / 2, largo = hasta - desde, n = Math.max(1, Math.round(largo / 2.6));
    pega(g, VIDRIO, l, at, u, y + 0.85, largo, 2.25, 0.04);
    muro('piedra', PIEDRA, l === 's' ? [desde, hasta, at, at + 0.2] : l === 'n' ? [desde, hasta, at - 0.2, at] : l === 'o' ? [at - 0.2, at, desde, hasta] : [at, at + 0.2, desde, hasta], y - 1, y + 0.85);
    for (let i = 0; i <= n; i++) pega(g, i % 3 ? OSCURO : HORMIGON, l, at, desde + (i * largo) / n, y + 0.85, i % 3 ? 0.14 : 0.38, 2.4, 0.16);
    for (let i = 0; i < n; i++) pega(f, MARCO, l, at, desde + ((i + 0.5) * largo) / n, y + 0.85, 0.05, 2.25, 0.06);
    pega(g, HORMIGON, l, at, u, y + 3.1, largo, 0.18, 0.2);
    muro('tablas', ROJIZA, l === 's' ? [desde, hasta, at, at + 0.14] : l === 'n' ? [desde, hasta, at - 0.14, at] : l === 'o' ? [at - 0.14, at, desde, hasta] : [at, at + 0.14, desde, hasta], y + 3.28, y + 4.55);
    for (const h of [3.62, 3.98]) pega(f, 0x7a3f30, l, at, u, y + h, largo, 0.025, 0.015, 0.14);
    pega(g, VIDRIO, l, at, u, y + 4.85, largo - 0.3, 1.55, 0.05);
    for (let i = 0, k = Math.round(largo / 1.15); i <= k; i++) pega(f, MARCO, l, at, desde + 0.15 + (i * (largo - 0.3)) / k, y + 4.85, 0.06, 1.55, 0.09);
    pega(f, MARCO, l, at, u, y + 5.55, largo - 0.3, 0.05, 0.08); pega(g, MARCO, l, at, u, y + 4.78, largo - 0.2, 0.08, 0.14);
  };
  frente('s', 0, 13.3, 36.4); frente('o', 0, -29.1, -13.3); frente('e', 36.6, -12.1, -0.1); frente('n', -29.25, 0.1, 10.4);

  // ---------- las tres banderas en mástiles inclinados y las dos placas
  const bandera = (p: T.Vector3Tuple, hacia: [number, number], franjas: number[]) => {
    const punta: T.Vector3Tuple = [p[0] + hacia[0] * 1.3, p[1] + 1.25, p[2] + hacia[1] * 1.3]; barra(g, 0x9a9d9f, p, punta, 0.055);
    franjas.forEach((color, i) => { const q = 0.95 - i * 0.12; g.caja('pintado', hacia[0] ? 0.03 : 0.12, 0.95, hacia[0] ? 0.12 : 0.03, p[0] + hacia[0] * 1.3 * q, p[1] + 1.25 * q - 0.97, p[2] + hacia[1] * 1.3 * q, color); });
  };
  const ARGENTINA = [0x74acdf, 0xf4f4f0, 0x74acdf];
  bandera([-0.05, y + 3.8, -6.6], [-1, 0], ARGENTINA); bandera([2.2, y + 3.8, 0.05], [0, 1], ARGENTINA); bandera([11.2, y + 4.1, 0.4], [0, 1], [0x24508f, 0x3a68a8, 0x24508f]);
  pega(g, 0xdfe3e6, 's', 0, 3.4, y + 3.75, 0.75, 0.45, 0.05); pega(f, 0x3b6ea5, 's', 0, 3.4, y + 3.86, 0.55, 0.22, 0.01, 0.05);
  pega(g, 0xc9c8c2, 'o', -0.35, -11, y + 5.6, 1.5, 1.3, 0.07);

  // ---------- el farol curvo del poste calado de la esquina (el poste es un mueble del pueblo)
  const P: [number, number] = [-2.9, 9], h = suelo(...P) + 7.2, brazo: T.Vector3Tuple[] = [[P[0], h, P[1]], [P[0] - 0.55, h + 0.75, P[1] + 0.55], [P[0] - 1.4, h + 1, P[1] + 1.4]];
  barra(g, 0x8d9092, brazo[0], brazo[1], 0.07); barra(g, 0x8d9092, brazo[1], brazo[2], 0.07);
  g.suma('pintado', new T.BoxGeometry(0.32, 0.16, 0.75).rotateY(-Math.PI / 4).translate(P[0] - 1.6, h + 1, P[1] + 1.6), 0xc7cacc); g.luz(P[0] - 1.6, h + 0.88, P[1] + 1.6, 13);

  const p = new Piezas(); vereda(g, f, p, suelo);
  return { gruesa: g, fina: f, piso: p, fotos: m, y };
}

/** Dónde corre el cordón de Perito Moreno y el de Elordi (manzana 48 del mapa), y los alcorques que no hay que tapar. */
const cordonSur = (x: number) => 10.8 + (x + 4) * 0.018, cordonOeste = (z: number) => -8.9 + (5.6 - z) * 0.04;
const ALCORQUES: [number, number][] = [[-5.8, -30.2], [-6.1, -24.8], [11.9, 10], [26.2, 10]];
export const VEREDA: Pano[] = [[[-8, -34], [-4, -34], [-4, 5.6], [-8.9, 5.6]], [[-4, -13], [0.3, -13], [0.3, 5.6], [-4, 5.6]], [[0, -6], [13, -6], [13, 10.9], [-4, 10.8]], [[13, 3.5], [46, 3.5], [46, 11.7], [13, 11.1]]];

/** Explanada de cemento en paños, el césped al pie de las alas y sus matas. */
function vereda(g: Piezas, f: Piezas, p: Piezas, suelo: Suelo) {
  const SUBE = 0.17, pano = (a: number, b: number, c: number, d: number): Pano => [[a, c], [b, c], [b, d], [a, d]];
  const tono = (base: number, i: number, k: number) => new T.Color(base).multiplyScalar(0.93 + 0.13 * azarDe(i, k)).getHex();
  /** Paños de hasta 2 m con su junta; el ancho de cada fila sale de dónde pasa el cordón. */
  const filas = (z0: number, z1: number, x0: (z: number) => number, x1: (z: number) => number) => {
    const n = Math.max(1, Math.round((z1 - z0) / 2)), dz = (z1 - z0) / n;
    for (let k = 0; k < n; k++) {
      const c = z0 + k * dz, e = c + dz, mitad = c + dz / 2, ini = x0(mitad), fin = x1(mitad), col = Math.max(1, Math.round((fin - ini) / 2)), dx = (fin - ini) / col;
      for (let i = 0; i < col; i++) {
        const q = ini + i * dx;
        if (ALCORQUES.some(([u, v]) => u > q - 0.5 && u < q + dx + 0.5 && v > c - 0.5 && v < e + 0.5)) continue;
        tendido(p, tono(CEMENTO, i + Math.round(c), k + Math.round(q)), suelo, pano(q + 0.015, q + dx - 0.015, c + 0.015, e - 0.015), SUBE, 1);
        tendido(p, 0x87827a, suelo, pano(q, q + dx, c, e), SUBE - 0.012, 1);
      }
    }
  };
  filas(-34, -13, cordonOeste, () => -4); filas(-13, 5.6, cordonOeste, () => 0); filas(-5.5, 0, () => 0, (z) => z + 5.5); filas(0, 3.5, () => 0, () => 15); filas(3.5, 5.6, () => 0, () => 46);
  filas(5.6, 10.7, () => -4, () => 46);
  // el filo que falta hasta el cordón de Perito Moreno y la curva de la ochava
  for (let x = -4; x < 45.9; x += 2) tendido(p, tono(CEMENTO, Math.round(x), 9), suelo, [[x, 10.7], [Math.min(x + 2, 46), 10.7], [Math.min(x + 2, 46), cordonSur(x + 2) - 0.05], [x, cordonSur(x) - 0.05]], SUBE, 1);
  const curva: [number, number][] = [[-4, 10.75], [-5.3, 10.55], [-6.5, 9.95], [-7.5, 9.15], [-8.3, 8.05], [-8.75, 6.9], [-8.85, 5.6]];
  for (let i = 0; i + 1 < curva.length; i++) tendido(p, tono(CEMENTO, i, 4), suelo, [[-4, 5.6], curva[i], curva[i + 1], curva[i + 1]], SUBE, 1);
  // césped al pie de las alas, con sus matas
  const cesped: Pano[] = [pano(-3.9, -0.2, -29.25, -13.4), pano(15, 45, 0.2, 3.4)];
  for (const c of cesped) tendido(p, 0x5f7038, suelo, c, SUBE + 0.025, 1.2);
  const mata = (x: number, z: number, r: number, color: number) => {
    const s = suelo(x, z) + SUBE;
    for (let i = 0; i < 5; i++) { const a = azarDe(i, Math.round(x * 31 + z)) * 6.28; g.suma('pintado', new T.IcosahedronGeometry(1, 1).scale(r * 0.65, r * 0.6, r * 0.65).translate(x + Math.cos(a) * r * 0.5, s + r * (0.4 + 0.3 * (i % 2)), z + Math.sin(a) * r * 0.4), new T.Color(color).multiplyScalar(0.8 + 0.4 * azarDe(i * 3, Math.round(x * 17)))); }
  };
  for (let x = 24; x < 36; x += 1.5) mata(x, 1.5 + azarDe(Math.round(x), 2), 0.45 + 0.3 * azarDe(Math.round(x), 5), 0x44602c);
  for (let z = -27; z < -17; z += 4) mata(-1.2, z, 0.35, 0x6a6a34);
  for (let i = 0; i < 40; i++) { const x = 15 + 30 * azarDe(i, 21), z = 0.4 + 2.8 * azarDe(i, 22); f.suma('pintado', new T.IcosahedronGeometry(0.07, 0).translate(x, suelo(x, z) + SUBE + 0.04, z), 0x74863f); }
}
