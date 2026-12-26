import * as T from 'three';
import { tendido, type Pano } from './hospital';
import { maqueta } from './maqueta';
import type { Caja, Fotos, Lado } from './maqueta';
import { Piezas } from './piezas';
import type { Lugar, Obra, Suelo } from './singulares';
import { azarDe } from './suelos';

// Roca y Elordi: Tienda Elordi en la ochava, la veterinaria Paimún en la otra mitad del mismo edificio y, al lado, MAG Tecnología. La planta es la de
// OpenStreetMap (836638795); la de MAG, estimada. Alturas y detalles salen de dos capturas de calle, solo miradas. En la ochava hay una vidriera, no una puerta.
// Desde la punta del lote: x crece por Roca hacia la plaza (este) y z hacia Roca; el frente a Elordi es x = 0 y mira a -x.
export const TIENDA: Lugar = { en: [399, 284.4], frente: 157 };
type P = [x: number, z: number];
export const FONDO = -27.2, ANCHO = 12.7, MAG: Caja = [-0.3, 9.7, -37.35, -27.35];
/** Los tres paños de la ochava, de Elordi a Roca: el del medio es el de la vidriera. */
export const OCHAVA: P[] = [[0, -5.6], [0.5, -4.27], [4.45, -0.48], [5.8, 0]];
export const PLANTA: P[] = [[0, FONDO], ...OCHAVA, [ANCHO, 0], [ANCHO, FONDO]];

const PARDO = '#5d4335', LADRILLO = '#5a322b', BLANCO = '#efede7', MARINO = 0x25324a, VIDRIO = 0x2c3a3f, MARCO = 0xd5d6d2, PALO = 0x6b452e, GRAFITO = 0x4b5052, VIOLETA = '#4a3596';
const [BAJO, FAJA, ALTO, TOPE] = [4.2, 5.1, 7.9, 8.8]; // fondo del voladizo, faja de tablas, dintel de arriba y remate

export function tienda(suelo: Suelo): Obra & { fotos: Fotos; piso: Piezas; y: number; ym: number } {
  const { g, f, m, piso: nivel, pega, barra, muro, tramo } = maqueta(suelo, { marco: PALO, vidrio: VIDRIO }), y = nivel([0, ANCHO, FONDO, 0]) - 0.1, ym = Math.max(suelo(-0.3, -37), suelo(-0.3, -28)) + 0.2;
  const prisma = (l: P[], alto: number) => new T.ExtrudeGeometry(new T.Shape(l.map(([x, z]) => new T.Vector2(x, -z))), { depth: alto, bevelEnabled: false }).rotateX(-Math.PI / 2);
  m.suma('revoque', prisma(PLANTA, TOPE + 1.3).translate(0, y - 1.5, 0), BLANCO); g.suma('pintado', prisma(PLANTA, 0.06).translate(0, y + TOPE - 0.2, 0), 0x55595c);

  // ---------- planta alta que vuela sobre la vereda, con entramado y cruces
  /** Un tramo volado: entre u0 y u1 a lo largo de la pared, con sus dos ventanas. */
  const volado = (l: Lado, u0: number, u1: number, sale: number) => {
    const at = l === 'o' ? -sale : sale, c: Caja = l === 'o' ? [-sale, 0.05, u0, u1] : [u0, u1, -0.05, sale], fuera: Caja = l === 'o' ? [-sale - 0.12, 0.05, u0 - 0.06, u1 + 0.06] : [u0 - 0.06, u1 + 0.06, -0.05, sale + 0.12];
    muro('revoque', BLANCO, c, y + FAJA - 0.1, y + ALTO + 0.1); muro('tablas', PARDO, fuera, y + BAJO, y + FAJA);
    const largo = u1 - u0, x = largo * 0.13, w = (largo - 3 * x) / 2, en = (u: number, h: number, d = 0.05): T.Vector3Tuple => (l === 'o' ? [at - d, h, u] : [u, h, at + d]);
    let u = u0; for (const [ancho, cruz] of [[x, 1], [w, 0], [x, 1], [w, 0], [x, 1]] as const) {
      const a = u + 0.08, b = u + ancho - 0.08, h0 = y + FAJA + 0.35, h1 = y + ALTO - 0.45; pega(g, PALO, l, at, u, y + FAJA, 0.15, ALTO - FAJA, 0.07);
      if (cruz) { barra(g, PALO, en(a, h0), en(b, h1), 0.11); barra(g, PALO, en(a, h1), en(b, h0), 0.11); }
      else { const k = (a + b) / 2, v = Math.min(1.75, ancho * 0.72); pega(g, 0xdcdad3, l, at, k, y + 5.78, v + 0.3, 1.72, 0.05); pega(g, PALO, l, at, k, y + 5.85, v, 1.2, 0.04, 0.05); pega(g, 0x39464f, l, at, k, y + 5.93, v - 0.16, 1.04, 0.02, 0.09); for (const q of [-1, 0, 1]) pega(f, PALO, l, at, k + (q * v) / 4, y + 5.93, 0.06, 1.04, 0.03, 0.1); pega(g, 0xf3f1ea, l, at, k, y + 7.06, v, 0.36, 0.1, 0.03); pega(f, 0xc9c7bf, l, at, k, y + 5.72, v + 0.4, 0.07, 0.16); for (const q of [-0.3, 0.3]) pega(f, 0xe9e4d8, l, at, k + q * v, y + 5.95, v * 0.24, 0.98, 0.01, 0.11); }
      u += ancho;
    }
    pega(g, PALO, l, at, u1, y + FAJA, 0.15, ALTO - FAJA, 0.07); for (const k of [0.3, 0.68]) pega(f, 0x3a3c3e, l, at, u0 + largo * k, y + FAJA + 0.15, 0.24, 0.24, 0.25);
  };
  volado('o', FONDO, -16.7, 1.1); volado('o', -15.3, OCHAVA[0][1] - 0.15, 1.1); volado('s', OCHAVA[3][0] + 0.2, ANCHO, 1.1);
  // la faja de arriba corre entera, también sobre el hueco y la ochava
  muro('tablas', PARDO, [-1.3, 0.1, FONDO, OCHAVA[0][1] - 0.05], y + ALTO, y + TOPE); muro('tablas', PARDO, [OCHAVA[3][0] + 0.1, ANCHO, -0.1, 1.3], y + ALTO, y + TOPE);
  g.caja('pintado', 1.5, 0.07, OCHAVA[0][1] - FONDO, -0.62, y + TOPE, (FONDO + OCHAVA[0][1]) / 2, 0x8c9092); g.caja('pintado', ANCHO - OCHAVA[3][0], 0.07, 1.5, (ANCHO + OCHAVA[3][0]) / 2, y + TOPE, 0.62, 0x8c9092);

  // ---------- la ochava: revestida en rojizo, ventana entre cruces y la vidriera alta
  const cara = (que: string, color: string, a: P, b: P, h0: number, h1: number, sale: number) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); m.suma(que, new T.BoxGeometry(l + 0.04, h1 - h0, sale + 0.1).rotateY(-Math.atan2(dz, dx)).translate((a[0] + b[0]) / 2 - (dz / l) * (sale / 2 - 0.05), y + (h0 + h1) / 2, (a[1] + b[1]) / 2 + (dx / l) * (sale / 2 - 0.05)), color); };
  const lados = [0, 1, 2].map((i) => [OCHAVA[i], OCHAVA[i + 1]] as [P, P]), [a, b] = lados[1];
  for (const [p, q] of lados) { cara('tejuela', LADRILLO, p, q, -1, ALTO, 0.05); cara('tablas', PARDO, p, q, ALTO, TOPE, 0.24); tramo(g, PALO, p, q, y + 4.95, 0.16, 0.06, 0.05); tramo(g, 0xb9b1a0, p, q, y - 0.6, 0.85, 0.05, 0.05); tramo(g, 0x8c9092, p, q, y + TOPE, 0.07, 0.4, -0.1); }
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, en = (u: number, h: number, d = 0.12): T.Vector3Tuple => [a[0] + ux * u * L - uz * d, y + h, a[1] + uz * u * L + ux * d];
  for (const u of [0.03, 0.3, 0.7, 0.97]) tramo(g, PALO, a, b, y + 5.1, ALTO - 5.1, 0.07, 0.05, u - 0.014, u + 0.014);
  for (const [u0, u1] of [[0.045, 0.285], [0.715, 0.955]]) { barra(g, PALO, en(u0, 5.75), en(u1, 7.1), 0.13); barra(g, PALO, en(u0, 7.1), en(u1, 5.75), 0.13); }
  tramo(g, PALO, a, b, y + 5.75, 1.4, 0.06, 0.05, 0.325, 0.675); tramo(g, 0xe6e5df, a, b, y + 5.85, 1.18, 0.02, 0.11, 0.34, 0.66); for (const u of [0.45, 0.55]) tramo(f, PALO, a, b, y + 5.85, 1.18, 0.03, 0.12, u - 0.008, u + 0.008); tramo(g, 0xe2e0d8, a, b, y + 5.66, 0.09, 0.2, 0.05, 0.31, 0.69);
  tramo(g, MARCO, a, b, y + 0.2, 3.95, 0.07, 0.05, 0.22, 0.78); tramo(g, 0x46564f, a, b, y + 2.95, 1.12, 0.02, 0.12, 0.235, 0.765); tramo(g, 0x35413f, a, b, y + 0.48, 1.6, 0.02, 0.12, 0.235, 0.765);
  for (let i = 0; i < 9; i++) { const u = 0.27 + i * 0.057, alto = 0.7 + 0.35 * azarDe(i, 2); tramo(f, [0x2b3550, 0x7a3a35, 0x5c7a86, 0x3a3f43, 0xb9a98a][i % 5], a, b, y + 1.75 - alto, alto, 0.015, 0.14, u, u + 0.04); } // ropa colgada
  // gabinetes blancos y medidores a los lados
  for (const [p, q, u] of [[...lados[0], 0.45], [...lados[2], 0.5]] as [P, P, number][]) { tramo(g, 0xdedcd4, p, q, y - 0.3, 1.35, 0.42, 0.06, u - 0.3, u + 0.3); tramo(f, 0xb7b5ad, p, q, y + 1.03, 0.05, 0.48, 0.04, u - 0.33, u + 0.33); tramo(g, 0xe9e8e2, p, q, y + 1.6, 0.55, 0.06, 0.05, u - 0.3, u + 0.3); for (const k of [-0.17, 0, 0.17]) tramo(f, 0x33373a, p, q, y + 1.68, 0.38, 0.02, 0.11, u + k - 0.05, u + k + 0.05); }

  // ---------- planta baja: columnas azul marino y vidrieras altas de marco blanco
  const local = (l: Lado, u: number, ancho: number, puerta = 0) => { // `puerta`: -1 a la izquierda, 1 a la derecha (hacia u menor o mayor)
    pega(g, MARCO, l, 0, u, y + 0.02, ancho, BAJO - 0.1, 0.06); const w = puerta ? 1.05 : 0, c = u - (puerta * w) / 2, v = ancho - w - 0.14;
    pega(g, 0xcfc8b8, l, 0, c, y - 0.8, v + 0.14, 1.25, 0.12); for (let i = 0; i < 3; i++) pega(f, 0xaaa291, l, 0, c, y - 0.05 + i * 0.16, v + 0.14, 0.02, 0.01, 0.12);
    pega(g, VIDRIO, l, 0, c, y + 0.55, v, 1.75, 0.02, 0.06); for (const [h, alto, color] of [[2.4, 0.42, 0x4a5a56], [2.9, 1.1, 0x40524d]]) pega(g, color, l, 0, u, y + h, ancho - 0.14, alto, 0.02, 0.06); if (v > 2) pega(f, MARCO, l, 0, c, y + 0.5, 0.06, 1.85, 0.03, 0.07);
    for (let i = 0, n = Math.round(v / 0.34); i < n; i++) pega(f, [0x8a4a3c, 0x3f5d73, 0xd8cdb4, 0x55684a, 0x2f3236][(i * 3) % 5], l, 0, c - v / 2 + ((i + 0.5) * v) / n, y + 0.6, 0.22, 0.25 + 0.6 * azarDe(i, Math.round(u * 5)), 0.01, 0.08);
    if (puerta) { const d = u + (puerta * (ancho - w)) / 2; pega(g, VIDRIO, l, 0, d, y + 0.32, w - 0.2, 1.98, 0.02, 0.06); pega(f, 0xb9bbb7, l, 0, d - puerta * 0.36, y + 0.95, 0.04, 0.4, 0.05, 0.08); }
  };
  const columna = (l: Lado, u: number, ancho = 0.45) => pega(g, MARINO, l, 0, u, y - 0.8, ancho, BAJO + 0.8, 0.28);
  for (const u of [-27, -21, -16.6, -14.9, -11.9, -8.9, -5.95]) columna('o', u); local('o', -24, 5.4, 1); local('o', -18.8, 3.9, -1); local('o', -13.4, 2.4); local('o', -10.4, 2.4, 1); local('o', -7.4, 2.4, -1);
  for (const u of [6.1, 9.4, 12.45]) columna('s', u); local('s', 7.75, 2.8, 1); local('s', 10.9, 2.6);
  // el tabique blanco que separa las dos puertas de la veterinaria, y el pórtico rojizo del otro local
  g.caja('pintado', 1.1, 3.1, 0.2, -0.55, y - 0.3, -21, 0xe8e7e1); g.caja('pintado', 0.85, 1.7, 0.02, -0.5, y - 0.1, -21.11, MARINO);
  for (const z of [-16.75, -15.2]) muro('ladrillo', '#a35a48', [-1, -0.62, z - 0.18, z + 0.18], y - 0.8, y + 2.7); muro('ladrillo', '#a35a48', [-1.05, -0.1, -17, -14.95], y + 2.7, y + 3.25); pega(g, 0x6d3f2a, 'o', 0, -15.9, y, 1, 2.2, 0.1); pega(g, 0x3a3f3f, 'o', 0, -15.9, y + 1, 0.7, 1, 0.02, 0.1);
  { const x = -0.85, z = -17.55, h = suelo(x, z) + 0.17; for (let i = 0; i < 9; i++) { const u = azarDe(i, 4) - 0.5, v = azarDe(i, 6) - 0.5; g.suma('pintado', new T.IcosahedronGeometry(0.2, 0).translate(x + u * 0.6, h + 0.5 + i * 0.16, z + v * 0.6), i % 3 ? 0xb9546a : 0x5b6a3c); } g.caja('pintado', 0.5, 0.4, 0.5, x, h, z, 0xb9b2a4); }
  // tablón de madera de la veterinaria, colgado bajo el voladizo
  pega(g, 0x7a4a30, 'o', -0.5, -24.3, y + 2.95, 4.4, 0.85, 0.1); for (const z of [-26, -22.6]) f.caja('pintado', 0.05, 0.5, 0.05, -0.55, y + 3.75, z, 0x3a3c3e);

  // ---------- MAG: chapa acanalada, zócalo de piedra partida negra y seis paños
  const [mx, mx1, mz0, mz1] = MAG, wz = mz1 - mz0, alero = mx - 0.75; muro('ladrillo', '#b3a58e', [mx + 1.3, mx1, mz0, mz1], ym - 1, ym + 4.75); muro('ladrillo', '#4a4c4d', [mx + 0.05, mx + 1.4, mz0, mz1], ym - 1, ym + 3.1);
  g.caja('pintado', mx1 - mx - 0.7, 0.1, wz + 0.1, (mx1 + mx) / 2 + 0.6, ym + 4.75, (mz0 + mz1) / 2, 0x6f5a50); g.caja('pintado', 0.16, 0.3, wz + 0.1, mx + 0.95, ym + 4.6, (mz0 + mz1) / 2, 0x96503c);
  g.caja('pintado', mx + 0.1 - alero, 1.32, wz, (alero + mx + 0.1) / 2, ym + 3.02, (mz0 + mz1) / 2, GRAFITO);
  for (let i = 0; i < 15; i++) { const h = ym + 3.06 + i * 0.087; g.caja('pintado', 0.05, 0.045, wz + 0.02, alero - 0.02, h, (mz0 + mz1) / 2, 0x6c7274); for (const z of [mz0, mz1]) f.caja('pintado', 0.8, 0.045, 0.04, (alero + mx) / 2, h, z, 0x6c7274); }
  g.caja('pintado', 0.85, 0.05, wz + 0.06, alero + 0.36, ym + 4.34, (mz0 + mz1) / 2, 0x84898b);
  const vz = -28.05; g.caja('pintado', 0.8, 4.2, 0.7, mx - 0.38, ym - 1, vz + 0.35, GRAFITO); for (let i = 0; i < 8; i++) f.caja('pintado', 0.03, 3.1, 0.04, mx - 0.79, ym - 0.1, vz + 0.04 + i * 0.09, 0x6c7274); // la chapa baja a la derecha, con la onda parada
  const paño = (vz - mz0 - 0.25) / 6, z = (i: number) => mz0 + 0.25 + (i + 0.5) * paño;
  pega(g, 0x1d2122, 'o', mx, (mz0 + vz) / 2, ym, vz - mz0, 3.02, 0.04); pega(g, 0x24282a, 'o', mx, (mz0 + vz) / 2, ym + 2.45, vz - mz0, 0.5, 0.05, 0.03);
  for (let i = 0; i <= 6; i++) pega(g, 0x4c4a48, 'o', mx, mz0 + 0.25 + i * paño, ym, i === 3 ? 0.34 : i === 0 ? 0.4 : 0.09, 3.02, 0.12, 0.02);
  for (let i = 0; i < 6; i++) {
    if (i === 2 || i === 3) { // las dos puertas, juntas en el medio
      for (const s of [-1, 1]) pega(g, 0x5a5856, 'o', mx, z(i) + s * (paño / 2 - 0.2), ym + 0.05, 0.13, 2.35, 0.08, 0.04); pega(g, 0x5a5856, 'o', mx, z(i), ym + 0.05, paño - 0.4, 0.55, 0.08, 0.04); pega(g, 0x5a5856, 'o', mx, z(i), ym + 2.28, paño - 0.4, 0.13, 0.08, 0.04);
      for (let k = 0; k < 6; k++) pega(f, 0x3f3d3c, 'o', mx, z(i) - 0.36 + k * 0.145, ym + 0.12, 0.03, 0.4, 0.01, 0.12); pega(f, 0xb5b7b5, 'o', mx, z(i) + (i === 2 ? 1 : -1) * (paño / 2 - 0.33), ym + 1, 0.04, 0.45, 0.05, 0.12); pega(f, 0xe8e6df, 'o', mx, z(i) + 0.15, ym + 0.8, 0.2, 0.32, 0.01, 0.05);
    } else {
      for (let h = 0; h < 4; h++) for (let k = 0, n = 4; k < n; k++) { const w = paño / n; pega(g, new T.Color([0x3b3d3e, 0x47494a, 0x55585a][Math.floor(azarDe(i * 9 + k, h) * 3)]), 'o', mx, z(i) - paño / 2 + (k + 0.5) * w, ym - 0.12 + h * 0.155, w - 0.02, 0.14, 0.08 + 0.05 * azarDe(k, h + i), 0.04); } // piedra partida
      for (const h of [1.05, 1.45, 1.85]) { pega(f, 0xcfc7b2, 'o', mx, z(i), ym + h - 0.03, paño - 0.2, 0.025, 0.01, 0.045); for (let k = 0; k < 7; k++) pega(f, [0xd05a6a, 0x3aa07a, 0xe9e6de, 0x3f7fb8, 0xe0b23c, 0x2e3032][Math.floor(azarDe(k + i * 7, h * 10) * 6)], 'o', mx, z(i) - paño / 2 + 0.2 + k * ((paño - 0.4) / 6), ym + h, 0.1 + 0.06 * azarDe(k, i), 0.14 + 0.14 * azarDe(i, k), 0.012, 0.045); }
    }
  }
  { const s = z(4) + 0.3; for (const [w, h, alto, c] of [[0.5, 0.62, 0.16, 0x26292b], [0.46, 0.78, 0.7, 0x26292b], [0.24, 0.78, 0.78, 0xe9e9e6], [0.2, 1.52, 0.16, 0xe9e9e6]]) pega(g, c, 'o', mx, s, ym + h, w, alto, c === 0x26292b ? 0.012 : 0.018, 0.06); } // la butaca de la vidriera
  // el nombre, con volumen y puntas redondas. `u`: de izquierda a derecha para el que mira
  const punto = (u: number, h: number): T.Vector3 => new T.Vector3(alero - 0.14, ym + h, mz0 + u);
  const trazo = (...l: P[]) => l.forEach((p, i) => { const c = punto(...p); g.suma('pintado', new T.CylinderGeometry(0.09, 0.09, 0.14, 10).rotateZ(Math.PI / 2).translate(c.x, c.y, c.z), 0xf4f3ee); if (!i) return; const e = punto(...l[i - 1]), d = c.clone().sub(e), n = d.length(); g.suma('pintado', new T.BoxGeometry(0.14, n, 0.18).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())).translate((c.x + e.x) / 2, (c.y + e.y) / 2, (c.z + e.z) / 2), 0xf4f3ee); });
  trazo([0.95, 3.38], [0.95, 4], [1.6, 3.45], [2.25, 4], [2.25, 3.38]); trazo([2.6, 3.38], [3.25, 4], [3.9, 3.38]); trazo([5.45, 4], [4.45, 4], [4.25, 3.85], [4.25, 3.52], [4.45, 3.38], [5.45, 3.38], [5.45, 3.7], [4.85, 3.7]);

  const p = new Piezas(); vereda(g, f, p, suelo);
  return { gruesa: g, fina: f, piso: p, fotos: m, y, ym };
}

/** El cordón de la esquina: un cuarto de círculo. */
const CENTRO: P = [0, -2.7], FILO = 4.9, SUBE = 0.17;
function vereda(g: Piezas, f: Piezas, p: Piezas, suelo: Suelo) {
  const pano = (x0: number, x1: number, z0: number, z1: number): Pano => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], tono = (c: number, a: number, b: number, k = 0.16) => new T.Color(c).multiplyScalar(1 - k / 2 + k * azarDe(Math.round(a * 9), Math.round(b * 9))).getHex();
  // Elordi: paños largos de canto rodado lavado, con la junta hacia la calle
  const x0 = -4.85, x1 = 0, largo = 1.36, n = Math.round((43.3 - 7.6) / largo);
  for (let i = 0; i < n; i++) {
    const a = -43.3 + (i * 35.7) / n, b = a + 35.7 / n; tendido(p, tono(0xa89d8b, a, 1), suelo, pano(x0, x1, a, b), SUBE, 1.7); tendido(p, 0x5f594f, suelo, pano(x0, x1, b - 0.02, b + 0.02), SUBE + 0.01, 1.7);
    for (let k = 0; k < 46; k++) { const x = x0 + 0.1 + azarDe(k, i) * 4.6, q = a + 0.08 + azarDe(i + 40, k) * 1.18; f.suma('pintado', new T.CircleGeometry(0.035 + 0.03 * azarDe(k, i + 9), 5).rotateX(-Math.PI / 2).translate(x, suelo(x, q) + SUBE + 0.022, q), [0xc9c0ae, 0x857a69, 0xb8a78c, 0x746c60][k % 4]); }
  }
  // la esquina y Roca: adoquincito gris trabado
  const T1 = 0x7f8284, bloque = (a: number, b: number, c: number, d: number) => { const nx = Math.max(1, Math.round((b - a) / 0.62)), nz = Math.max(1, Math.round((d - c) / 0.62)); for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) tendido(p, tono((i + k) % 2 ? T1 : 0x74777a, a + i, c + k, 0.14), suelo, pano(a + ((b - a) * i) / nx, a + ((b - a) * (i + 1)) / nx, c + ((d - c) * k) / nz, c + ((d - c) * (k + 1)) / nz), SUBE, 2); };
  bloque(x0, 0, -7.6, -2.7); bloque(0, 25, 0, 2.05); tendido(p, T1, suelo, [[0, -5.6], [5.8, -0.05], [5.8, 0], [0, 0]], SUBE - 0.004, 1);
  const baja: Suelo = (x, z) => { const r = x < CENTRO[0] + 0.01 && z > CENTRO[1] - 0.01 ? Math.hypot(x - CENTRO[0], z - CENTRO[1]) : 0; return suelo(x, z) - 0.15 + Math.min(0.15, Math.max(0.03, 0.03 + (FILO - r) * 0.1)); };
  const polar = (r: number, a: number): P => [CENTRO[0] - r * Math.cos(a), CENTRO[1] + r * Math.sin(a)];
  for (let r = 0; r < 8; r++) { const q0 = Math.max(0.01, (r * FILO) / 8), q1 = ((r + 1) * FILO) / 8, k = 3 + r; for (let i = 0; i < k; i++) { const a = (i * Math.PI) / 2 / k, b = ((i + 1) * Math.PI) / 2 / k; tendido(p, tono((i + r) % 2 ? T1 : 0x74777a, i, r, 0.14), baja, [polar(q1, a), polar(q0, a), polar(q0, b), polar(q1, b)], SUBE, 0.8); } }
  // yuyos: la mata frente a MAG, los del cordón y los dos arbustos de Roca
  const mata = (x: number, z: number, r: number, alto: number, color: number, k: number) => { const h = suelo(x, z) + SUBE; for (let i = 0; i < k; i++) { const a = azarDe(i, Math.round(x * 31)) * 6.28, d = r * 0.6 * azarDe(i, 3); g.suma('pintado', new T.IcosahedronGeometry(1, 1).scale(r * 0.5, alto * 0.45, r * 0.5).translate(x + Math.cos(a) * d, h + alto * 0.4, z + Math.sin(a) * d), new T.Color(color).multiplyScalar(0.8 + 0.4 * azarDe(i * 3, 7))); } };
  mata(-3.6, -34.9, 0.45, 0.3, 0x5f8a34, 7); for (const z of [-36.6, -31.2, -29.6]) mata(-4.7, z, 0.18, 0.1, 0x6d8440, 3); mata(8.2, 1.35, 0.95, 1.05, 0x445538, 9); mata(11, 1.35, 0.85, 0.95, 0x4c5b3c, 9);
}

/** Lo escrito, en letras comunes: sin copiar logos ni marcas de lo que venden. */
export function cartelesTienda(y: number, ym: number): T.Group {
  const g = new T.Group(), hoja = (ancho: number, alto: number, dibuja: (c: CanvasRenderingContext2D, w: number, h: number) => void) => {
    const l = document.createElement('canvas'); l.width = 1024; l.height = Math.round((1024 * alto) / ancho); const c = l.getContext('2d')!; c.textAlign = 'center'; c.textBaseline = 'middle'; dibuja(c, l.width, l.height);
    const map = new T.CanvasTexture(l); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; return new T.Mesh(new T.PlaneGeometry(ancho, alto), new T.MeshLambertMaterial({ map, transparent: true, alphaTest: 0.3 }));
  };
  const elordi = (q: T.Mesh, x: number, h: number, z: number) => { q.rotation.y = -Math.PI / 2; q.position.set(x, h, z); g.add(q); };
  const [, a, b] = OCHAVA, dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), t = hoja(2.95, 0.8, (c, w, h) => { c.fillStyle = '#1c7550'; c.fillRect(0, 0, w, h * 0.68); c.fillStyle = '#eceae3'; c.fillRect(0, h * 0.68, w, h * 0.32); c.fillStyle = '#f4f3ee'; c.font = `700 ${h * 0.42}px Arial, sans-serif`; c.fillText('TIENDA ELORDI', w / 2, h * 0.36, w * 0.88); });
  t.rotation.y = -Math.atan2(dz, dx); t.position.set((a[0] + b[0]) / 2 - (dz / l) * 0.16, y + 2.52, (a[1] + b[1]) / 2 + (dx / l) * 0.16); g.add(t);
  elordi(hoja(4.3, 0.78, (c, w, h) => { c.fillStyle = '#7a4a30'; c.fillRect(0, 0, w, h); c.strokeStyle = '#d9b98c'; c.lineWidth = 6; c.strokeRect(14, 14, w - 28, h - 28); c.fillStyle = '#23456e'; c.strokeStyle = '#e9dcc0'; c.lineWidth = 8; c.font = `900 ${h * 0.36}px Arial, sans-serif`; for (const [s, k] of [['VETERINARIA', 0.32], ['PAIMÚN', 0.7]] as const) { c.strokeText(s, w / 2, h * k); c.fillText(s, w / 2, h * k); } }), -0.62, y + 3.37, -24.3);
  const paimun = () => hoja(2.3, 0.7, (c, w, h) => { c.fillStyle = VIOLETA; c.strokeStyle = '#f1eff8'; c.lineWidth = 10; const k = h * 0.42; for (const f of [() => c.strokeRect(w * 0.1 - k * 0.16, h * 0.4 - k / 2, k * 0.32, k), () => c.strokeRect(w * 0.1 - k / 2, h * 0.4 - k * 0.16, k, k * 0.32), () => c.fillRect(w * 0.1 - k * 0.16, h * 0.4 - k / 2, k * 0.32, k), () => c.fillRect(w * 0.1 - k / 2, h * 0.4 - k * 0.16, k, k * 0.32)]) f(); c.font = `800 ${h * 0.5}px Arial, sans-serif`; c.strokeText('PAIMÚN', w * 0.58, h * 0.36); c.fillText('PAIMÚN', w * 0.58, h * 0.36); c.fillStyle = '#f1eff8'; c.font = `700 ${h * 0.22}px Arial, sans-serif`; c.fillText('Clínica Veterinaria', w * 0.58, h * 0.8); });
  elordi(paimun(), -0.11, y + 1.85, -24.6); elordi(paimun(), -0.11, y + 1.85, -18.3);
  elordi(hoja(1.7, 0.42, (c, w, h) => { c.fillStyle = '#eeece6'; c.fillRect(0, 0, w, h); c.fillStyle = VIOLETA; c.font = `italic 800 ${h * 0.6}px Arial, sans-serif`; c.fillText('PAIMÚN', w / 2, h * 0.54); }), -1.07, y + 2.97, -15.97);
  const cx = MAG[0], z0 = MAG[2] + 0.25, paño = (-28.05 - z0) / 6;
  elordi(hoja(paño * 6, 0.46, (c, w, h) => { c.fillStyle = '#d9d8d2'; [['INSUMOS', 'ACCESORIOS'], ['SERVICIO TÉCNICO', 'PC - NOTEBOOK'], ['ELORDI', '670'], ['TEL.', '411-466'], ['IMPRESORAS', 'AUDIO - VIDEO'], ['VIDEOVIGILANCIA', 'ALARMAS']].forEach((q, i) => q.forEach((s, k) => { c.font = `600 ${h * (i === 2 && k ? 0.42 : 0.32)}px Arial, sans-serif`; c.fillText(s, (w * (i + 0.5)) / 6, h * (k ? 0.72 : 0.28), w / 6 - 24); })); }), cx - 0.1, ym + 2.7, z0 + paño * 3);
  elordi(hoja(3, 0.4, (c, w, h) => { c.fillStyle = '#f3f2ec'; c.font = `700 ${h * 0.6}px Arial, sans-serif`; [...'TECNOLOGIA'].forEach((q, i) => c.fillText(q, (w * (i + 0.5)) / 10, h * 0.4)); c.fillRect(w * 0.01, h * 0.84, w * 0.98, h * 0.08); }), MAG[0] - 0.82, ym + 3.55, MAG[2] + 8.05);
  return g;
}
