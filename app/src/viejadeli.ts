import * as T from 'three';
import { ADORNOS } from './adornos';
import { HORA_U } from './hora';
import { maqueta } from './maqueta';
import type { Fotos } from './maqueta';
import { Piezas } from './piezas';
import type { Lugar, Obra, Suelo } from './singulares';
import { azarDe } from './suelos';

// Vieja Deli, resto bar cultural de Gral. Villegas y la costanera. Casa de madera oscura con la entrada a Villegas, galería vidriada sobre zócalo de piedra al
// oeste (hacia el lago) con dos hastiales cruzados, faldones de vidrio, paneles solares y pizarra, pérgolas con enredaderas, y el terreno: piso rojizo, césped con
// vallita, cantero, tótem tallado y vereda de lajas. La planta es la del mapa (664749589) con un anexo al este; lo demás sale de fotos del usuario y capturas
// solo miradas, con medidas estimadas. Desde el centro: +z va a Villegas (norte) y +x al lago (oeste).
export const VIEJA_DELI: Lugar = { en: [-444.2, -375.8], frente: 4.4 };
type P = [x: number, z: number];
export const PLANTA: P[] = [[-4.8, 9.3], [1.6, 9.3], [1.6, 3.7], [5.5, 3.7], [5.5, -9.25], [-2.4, -9.25], [-2.4, -3.9], [-4.8, -3.9], [-4.8, 0], [-8.2, 0], [-8.2, 5.2], [-4.8, 5.2]];
/** La puerta de la entrada, sobre Villegas: centro en x y plano de la pared. */
export const PUERTA: P = [-1.8, 9.3];
/** Los cordones de Villegas y de la costanera, en metros del lugar. */
const zv = (x: number) => 19.25 - 0.496 * x, zc = (x: number) => 0.657 * x - 24.2;
// La esquina sudoeste arranca donde termina la calzada de la costanera (costanera.ts): 4,7 m de su eje.
const ESQUINA: P = [27.6, -4.15], BORDE: P = [27.05, -4.6];
export const ROJIZO: P[] = [[-6, zv(-6) - 4.4], [24, zv(24) - 4.4], [24, zc(24) + 5.2], [-6, zc(-6) + 5.2]];
export const CESPED: P[] = [[11, zv(11) - 5.6], [22.4, zv(22.4) - 5.2], [22.4, zc(22.4) + 6.2], [11, zc(11) + 6.2]];
export const LAJAS: P[][] = [
  [[-12, zv(-12) - 1.1], [28, zv(28) - 1.1], [24, zv(24) - 4.4], [-12, zv(-12) - 4.4]],
  [[28, zv(28) - 1.1], ESQUINA, [24, zc(24) + 5.2], [24, zv(24) - 4.4]],
  [[24, zc(24) + 5.2], ESQUINA, [-6, zc(-6) + 1.2], [-6, zc(-6) + 5.2]],
];
const CANTEROS: P[][] = [
  [[-12, zv(-12) - 0.1], [28, zv(28) - 0.1], [28, zv(28) - 1.1], [-12, zv(-12) - 1.1]],
  [ESQUINA, BORDE, [-6, zc(-6) + 0.1], [-6, zc(-6) + 1.2]],
];
/** Todo lo pavimentado o cuidado: ahí no crece pasto del mapa. */
export const SUELO_PROPIO: P[][] = [ROJIZO, ...LAJAS, ...CANTEROS];

const NEGRO = 0x2a2624, MADERA = 0x7a4a2a, MIEL = 0x96602f, ACERO = 0x2b2d2f, VIDRIO = 0x46555f, PANEL = 0x1b2333, JUNTA = 0x8d949c, PIEDRA = '#8b857a', TABLA = '#342a24';
const SUBE = 0.17;

/** Un polígono apoyado en el terreno, partido en triángulos chicos para que lo siga. */
function alfombra(suelo: Suelo, poli: P[], sube: number): T.BufferGeometry {
  const pos: number[] = [], partir = (a: P, b: P, c: P) => {
    const l = [Math.hypot(a[0] - b[0], a[1] - b[1]), Math.hypot(b[0] - c[0], b[1] - c[1]), Math.hypot(c[0] - a[0], c[1] - a[1])], m = Math.max(...l);
    if (m < 1.6) { // de cara al cielo
      const arriba = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) > 0;
      for (const [x, z] of arriba ? [a, b, c] : [a, c, b]) pos.push(x, suelo(x, z) + sube, z); return;
    }
    const k = l.indexOf(m), [p, q, r] = k === 0 ? [a, b, c] : k === 1 ? [b, c, a] : [c, a, b], h: P = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; partir(p, h, r); partir(h, q, r);
  };
  for (const [a, b, c] of T.ShapeUtils.triangulateShape(poli.map(([x, z]) => new T.Vector2(x, z)), [])) partir(poli[a], poli[b], poli[c]);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}

export function viejaDeli(suelo: Suelo): Obra & { fotos: Fotos; piso: Piezas; y: number } {
  const { g, f, m, piso: nivel, pega, barra, muro, tri } = maqueta(suelo, {}), p = new Piezas();
  const y = nivel([-4.8, 5.5, -9.25, 9.3]) - 0.03, F = y + 0.45;
  const caja = (c: T.ColorRepresentation, w: number, h: number, d: number, x: number, yy: number, z: number, en = g) => en.caja('pintado', w, h, d, x, yy, z, c);
  const bola = (c: number, r: number, x: number, yy: number, z: number, en = g, alto = 0.85) => en.suma('pintado', new T.IcosahedronGeometry(r, r < 0.3 ? 0 : 1).scale(1, alto, 1).translate(x, yy, z), c);
  const malla = (puntos: T.Vector3Tuple[], c: T.ColorRepresentation, en = g) => { const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(puntos.flat(), 3)); q.computeVertexNormals(); en.suma('pintado', q, c); };
  /** Faldón de cuatro puntas (a, b abajo; c, d arriba, en ronda): arriba de un color y el cielorraso de otro. */
  const falda = ([a, b, c, d]: T.Vector3Tuple[], color: T.ColorRepresentation, abajo: T.ColorRepresentation = MADERA) => {
    const n = new T.Vector3(...b).sub(new T.Vector3(...a)).cross(new T.Vector3(...d).sub(new T.Vector3(...a)));
    const q = n.y > 0 ? [a, b, c, a, c, d] : [a, c, b, a, d, c]; malla(q, color); malla([...q].reverse().map(([x, h, z]) => [x, h - 0.12, z]), abajo);
    for (const [u, v] of [[a, b], [b, c], [d, a]]) barra(g, NEGRO, [u[0], u[1] - 0.05, u[2]], [v[0], v[1] - 0.05, v[2]], 0.14);
  };
  /** Listones sobre un faldón: `nu` que suben (de ab a dc) y `nv` atravesados. */
  const reja = ([a, b, c, d]: T.Vector3Tuple[], nu: number, nv: number, color: number, grueso = 0.05, en = g) => {
    const en_ = (u: number, v: number): T.Vector3Tuple => [0, 1, 2].map((k) => (a[k] * (1 - u) + b[k] * u) * (1 - v) + (d[k] * (1 - u) + c[k] * u) * v + (k === 1 ? 0.035 : 0)) as T.Vector3Tuple;
    for (let i = 0; i <= nu; i++) barra(en, color, en_(i / nu, 0), en_(i / nu, 1), grueso);
    for (let k = 1; k < nv; k++) barra(f, color, en_(0, k / nv), en_(1, k / nv), grueso * 0.7);
  };

  // ---------- la casa: madera oscura, con el techo a dos aguas de norte a sur
  muro('tablas', TABLA, [-4.8, 1.6, -3.9, 9.3], y - 1, F + 2.9);
  muro('tablas', TABLA, [-2.4, 1.6, -9.25, -3.9], y - 1, F + 2.9);
  for (const c of [[-4.86, 1.66, -3.96, 9.36], [-2.46, 1.66, -9.31, -3.9]] as const) muro('piedra', PIEDRA, [...c], y - 1, F + 0.18);
  const xc = -1.6, ya = F + 2.9, yc = ya + 3.2 * 0.92, baja = ya - 0.6 * 0.92, Z0 = -9.7, Z1 = 10.55;
  const oeste: T.Vector3Tuple[] = [[2.2, baja, Z1], [2.2, baja, Z0], [xc, yc + 0.06, Z0], [xc, yc + 0.06, Z1]], este: T.Vector3Tuple[] = [[-5.4, baja, Z0], [-5.4, baja, Z1], [xc, yc + 0.06, Z1], [xc, yc + 0.06, Z0]];
  falda(oeste, PANEL); falda(este, 0x4c5157);
  // paneles solares al oeste (los de más al sur ya son pizarra), chapas de pizarra al este
  const enOeste = (z0: number, z1: number, u0: number, u1: number): T.Vector3Tuple[] => [[z1, u0], [z0, u0], [z0, u1], [z1, u1]].map(([z, u]) => [2.2 + (xc - 2.2) * u, baja + (yc + 0.06 - baja) * u, z]);
  reja(enOeste(-6.2, 10.2, 0.04, 0.96), 17, 3, JUNTA, 0.045);
  for (let u = 0.1; u < 1; u += 0.11) { const [a, b] = enOeste(-9.6, -6.3, u, u); barra(f, 0x3b4046, [a[0], a[1] + 0.03, a[2]], [b[0], b[1] + 0.03, b[2]], 0.04); }
  reja(este, 3, 14, 0x3d4147, 0.04, f);
  barra(g, NEGRO, [xc, yc + 0.12, Z0], [xc, yc + 0.12, Z1], 0.24);
  // hastiales: tabla oscura, con la cabriada de la entrada
  for (const z of [9.3, -9.25]) { tri('tablas', TABLA, z > 0 ? [[-4.8, ya, z], [1.6, ya, z], [xc, yc, z]] : [[1.6, ya, z], [-4.8, ya, z], [xc, yc, z]]); }
  for (const z of [10.35, -9.5]) {
    barra(g, NEGRO, [-4.95, ya - 0.05, z], [xc, yc - 0.12, z], 0.22); barra(g, NEGRO, [1.75, ya - 0.05, z], [xc, yc - 0.12, z], 0.22);
    barra(g, NEGRO, [-3.45, ya + 1.45, z], [0.25, ya + 1.45, z], 0.18); barra(g, NEGRO, [xc, ya + 1.45, z], [xc, yc - 0.1, z], 0.18);
  }
  barra(g, NEGRO, [-5, ya, 9.34], [1.8, ya, 9.34], 0.2);
  for (const [x, z] of [[-4.75, 10.3], [1.6, 10.3], [-4.6, -9.45]]) caja(NEGRO, 0.2, ya - y + 0.6, 0.2, x, y - 0.5, z);
  // chimenea de caño negro
  g.suma('pintado', new T.CylinderGeometry(0.24, 0.24, 2.2, 12).translate(-0.9, yc + 0.1, -1.6), 0x1c1d1f); g.suma('pintado', new T.CylinderGeometry(0.36, 0.36, 0.3, 12).translate(-0.9, yc + 1.3, -1.6), 0x26282b);

  // ---------- el anexo del este, bajo
  muro('tablas', TABLA, [-8.2, -4.8, 0, 5.2], y - 1, F + 2.1);
  { const a = F + 2.1, c = a + 1.5, b = a - 0.3; falda([[-4.4, b, 5.6], [-4.4, b, -0.4], [-6.5, c, -0.4], [-6.5, c, 5.6]], PANEL); falda([[-8.6, b, -0.4], [-8.6, b, 5.6], [-6.5, c, 5.6], [-6.5, c, -0.4]], 0x4c5157);
    reja([[-4.4, b, 5.5], [-4.4, b, -0.3], [-6.5, c, -0.3], [-6.5, c, 5.5]], 6, 2, JUNTA, 0.04);
    for (const z of [5.2, 0]) tri('tablas', TABLA, z ? [[-8.2, a, z], [-4.8, a, z], [-6.5, c - 0.1, z]] : [[-4.8, a, z], [-8.2, a, z], [-6.5, c - 0.1, z]]); }

  // ---------- la galería vidriada del oeste: zócalo de piedra, parantes de madera y faldón de vidrio
  muro('piedra', PIEDRA, [1.6, 5.5, -9.25, 3.7], y - 1, F + 0.85);
  caja(0x2a2220, 3.6, 1.95, 12.6, 3.45, F + 0.85, -2.77); // el fondo de adentro
  caja(MIEL, 0.3, 0.08, 13.1, 5.55, F + 0.85, -2.77);
  const alero = F + 2.75;
  const montantes = (desde: number, hasta: number, pon: (u: number) => void) => { const n = Math.round((hasta - desde) / 1.45); for (let i = 0; i <= n; i++) pon(desde + (i * (hasta - desde)) / n); };
  montantes(-9.18, 3.63, (z) => caja(MADERA, 0.16, 1.95, 0.16, 5.52, F + 0.85, z));
  montantes(1.68, 5.42, (x) => { for (const z of [3.72, -9.27]) caja(MADERA, 0.16, 1.95, 0.16, x, F + 0.85, z); });
  for (const h of [2.2, 2.74]) { caja(MADERA, 0.14, 0.14, 13.1, 5.52, F + h, -2.77); for (const z of [3.72, -9.27]) caja(MADERA, 4, 0.14, 0.14, 3.55, F + h, z); }
  const arriba = F + 3.9, vidrio: T.Vector3Tuple[] = [[6.0, alero - 0.08, 3.95], [6.0, alero - 0.08, -9.55], [0.8, arriba, -9.55], [0.8, arriba, 3.95]];
  falda(vidrio, VIDRIO); reja(vidrio, 12, 2, 0xb9bfc4, 0.06);
  for (const z of [3.7, -9.25]) tri('tablas', '#3d2f26', z > 0 ? [[1.6, alero, z], [5.5, alero, z], [1.6, arriba - 0.3, z]] : [[5.5, alero, z], [1.6, alero, z], [1.6, arriba - 0.3, z]]);

  // ---------- los dos hastiales cruzados, que miran al lago
  const cruzado = (zm: number, medio: number, frente: number, apice: number, conCabriada: boolean) => {
    const b = alero - 0.05, v = medio + 0.25, bb = b - 0.18;
    const sur: T.Vector3Tuple[] = [[frente, bb, zm - v], [0.2, bb, zm - v], [0.2, apice, zm], [frente, apice, zm]], norte: T.Vector3Tuple[] = [[0.2, bb, zm + v], [frente, bb, zm + v], [frente, apice, zm], [0.2, apice, zm]];
    for (const q of [sur, norte]) { falda(q, VIDRIO); reja(q, 5, 1, 0xb9bfc4, 0.055); }
    barra(g, NEGRO, [0.2, apice + 0.05, zm], [frente, apice + 0.05, zm], 0.16);
    const x = frente - 0.25, a: T.Vector3Tuple = [x, alero, zm - medio], c: T.Vector3Tuple = [x, alero, zm + medio], t: T.Vector3Tuple = [x, apice - 0.2, zm];
    barra(g, MIEL, a, c, 0.2); barra(g, MIEL, a, t, 0.16); barra(g, MIEL, c, t, 0.16); barra(g, MIEL, [x, alero, zm], t, 0.14);
    if (conCabriada) for (const s of [-1, 1]) { barra(g, MIEL, [x, alero + 0.05, zm + s * 0.05], [x, alero + (apice - alero) * 0.5, zm + s * medio * 0.46], 0.11); barra(g, MIEL, [x, alero, zm + s * medio * 0.5], [x, alero + (apice - alero) * 0.45, zm + s * medio * 0.5], 0.1); }
    if (frente > 6) for (const s of [-1, 1]) caja(MADERA, 0.18, alero - y, 0.18, x, y, zm + s * (medio - 0.05));
  };
  cruzado(-3.7, 2.15, 6.85, alero + 2.15, true);
  cruzado(-7.9, 1.35, 6.05, alero + 1.15, false);

  // ---------- el toldo de hierro del sudoeste, con su cenefa reticulada
  { const h = F + 2.55, x0 = 5.55, x1 = 7.5, z0 = -9.6, z1 = -5.5;
    falda([[x1, h, z1], [x1, h, z0], [x0, h + 0.14, z0], [x0, h + 0.14, z1]], 0x5d666c, 0x8a8478);
    for (const [a, b] of [[[x1, z0], [x1, z1]], [[x0, z0], [x1, z0]], [[x0, z1], [x1, z1]]] as [P, P][]) {
      const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.3), en = (i: number, hh: number): T.Vector3Tuple => [a[0] + ((b[0] - a[0]) * i) / n, hh, a[1] + ((b[1] - a[1]) * i) / n];
      barra(g, ACERO, en(0, h - 0.32), en(n, h - 0.32), 0.05); for (let i = 0; i < n; i++) barra(f, ACERO, en(i, h - (i % 2 ? 0.04 : 0.32)), en(i + 1, h - (i % 2 ? 0.32 : 0.04)), 0.03);
    }
    for (const z of [z0 + 0.1, z1 - 0.1]) caja(ACERO, 0.09, h - y, 0.09, x1 - 0.08, y, z); }

  // ---------- la baranda de hierro con pasamanos ondulado y la barra de afuera
  for (let z = -9.3; z < 1.9; z += 0.3) barra(g, ACERO, [6.55, F + 0.62 + 0.09 * Math.sin(z * 5), z], [6.55, F + 0.62 + 0.09 * Math.sin((z + 0.3) * 5), z + 0.3], 0.07);
  for (let z = -9.3; z <= 2; z += 1.4) { caja(ACERO, 0.06, F + 0.62 - y, 0.06, 6.55, y, z); for (const h of [0.2, 0.42]) if (z < 0.6) barra(f, ACERO, [6.55, y + h, z], [6.55, y + h, z + 1.4], 0.025); }
  for (const z of [-6.4, -1.2]) { caja(MIEL, 0.45, 0.07, 2.2, 6.3, F + 0.55, z); caja(MADERA, 0.1, F + 0.55 - y, 0.1, 6.3, y, z); }

  // ---------- la entrada de Villegas: zócalo de piedra, dos ventanas, la puerta abierta, escalones y rampa
  for (const [u, w] of [[-3.75, 2.1], [0.2, 2.8]]) { pega(g, NEGRO, 's', 9.36, u, F, w, 0.9, 0.04); muro('piedra', PIEDRA, [u - w / 2, u + w / 2, 9.3, 9.44], y - 0.3, F + 0.85); pega(g, MIEL, 's', 9.3, u, F + 0.85, w + 0.06, 0.07, 0.22); }
  for (const [u, w] of [[-3.85, 1.3], [-0.35, 1.45]]) { pega(g, MIEL, 's', 9.3, u, F + 0.93, w + 0.14, 1.17, 0.06); pega(g, 0x2a3740, 's', 9.3, u, F + 1, w, 1.03, 0.02, 0.06); pega(f, MIEL, 's', 9.3, u, F + 1, 0.07, 1.03, 0.04, 0.07); }
  const px = PUERTA[0];
  pega(g, MIEL, 's', 9.3, px, F, 1.7, 2.18, 0.05); pega(g, 0x17120f, 's', 9.3, px, F, 1.54, 2.1, 0.02, 0.05);
  pega(g, MIEL, 's', 9.3, px - 0.38, F, 0.76, 2.1, 0.03, 0.07); pega(g, 0x50626c, 's', 9.3, px - 0.38, F + 0.3, 0.58, 1.68, 0.02, 0.1); pega(f, 0xc9a04a, 's', 9.3, px - 0.08, F + 1.05, 0.04, 0.18, 0.04, 0.12);
  pega(g, 0xb5843c, 's', 9.3, px, F + 2.24, 0.7, 0.16, 0.06);
  for (let i = 0; i < 3; i++) caja(0x8b857d, 6 + i * 0.1, F - y - i * 0.15, 0.36, -0.75, y - 0.02, 9.78 + i * 0.36); // escalones
  caja(0x57504b, 6.4, F - y, 0.3, -1.55, y - 0.03, 9.45);
  { const a = 9.6, b = 13.6; falda([[-4.0, y + 0.02, b], [-5.3, y + 0.02, b], [-5.3, F, a], [-4.0, F, a]], 0x8f5e55, 0x6b4640);
    for (const x of [-5.25, -4.05]) for (let k = 0; k <= 2; k++) { const z = a + ((b - a) * k) / 2, h = F - ((F - y) * k) / 2; if (x < -5 || k) caja(ACERO, 0.07, 0.95, 0.07, x, h, z); }
    for (const dh of [0.95, 0.55]) barra(g, ACERO, [-5.25, F + dh, a], [-5.25, y + dh, b], 0.06); }
  // los dos postes con enredadera, macetas y la fila de bojes
  for (let i = 0; i < 46; i++) { const h = azarDe(i, 41); bola(i % 3 ? 0x5d7a38 : 0x74913f, 0.09 + 0.1 * azarDe(i, 42), 1.6 + (azarDe(i, 43) - 0.5) * 0.5, y + 0.8 + h * 2.3, 10.4 + (azarDe(i, 44) - 0.5) * 0.4, f); }
  const maceta = (x: number, z: number, h: number, r: number) => { g.suma('pintado', new T.CylinderGeometry(r, r * 0.75, 0.45, 8).translate(x, h + 0.22, z), 0x6b4a3a); bola(0x77923a, r * 1.15, x, h + 0.62, z); };
  maceta(1.45, 10.55, F - 0.3, 0.3);
  for (let i = 0; i < 6; i++) { caja(0x5c3f33, 0.62, 0.24, 0.62, -3.3, suelo(-3.3, 12.2 + i * 0.62) + SUBE, 12.2 + i * 0.62); bola(i % 2 ? 0x8aa63a : 0x7d9a34, 0.38, -3.3, suelo(-3.3, 12.2 + i * 0.62) + SUBE + 0.52, 12.2 + i * 0.62); }
  // las macetas del cerco de la rampa
  for (let i = 0; i < 4; i++) maceta(-5.75, 10.2 + i * 1.05, suelo(-5.75, 10.2 + i * 1.05) + SUBE, 0.24);

  // ---------- enredaderas: el arbusto grande del este, la pérgola del noroeste y el arco del sudoeste de la entrada
  const mata = (x: number, z: number, h: number, r: number, color: number, n = 14, semilla = 1) => {
    for (let i = 0; i < n * 5; i++) { const a = azarDe(i, semilla + 1) * 6.283, v = 2 * azarDe(i, semilla + 2) - 1, k = Math.sqrt(1 - v * v) * r * (0.55 + 0.4 * azarDe(i, semilla + 4)); bola(new T.Color(color).multiplyScalar(0.8 + 0.4 * azarDe(i, semilla + 3)).getHex(), r * (0.17 + 0.13 * azarDe(i, semilla)), x + Math.cos(a) * k, h + v * r * 0.75, z + Math.sin(a) * k, i % 3 ? f : g); }
    bola(new T.Color(color).multiplyScalar(0.7).getHex(), r * 0.68, x, h - r * 0.08, z);
  };
  mata(-6.7, 7.6, y + 1.1, 1.3, 0x587a34, 16, 5); mata(-6.6, 7.2, y + 2.4, 1.2, 0x668a3a, 16, 9); mata(-6.9, 9.0, y + 0.8, 1, 0x4f7030, 10, 13);
  { const h = F + 2.35, xs = [2.1, 4.4, 6.6], zs = [4.0, 6.3, 8.6];
    for (const x of xs) for (const z of zs) if (!(x > 6 && z > 8)) caja(MADERA, 0.16, h - y, 0.16, x, y, z);
    for (const z of zs) barra(g, MADERA, [1.6, h, z], [z > 8 ? 4.7 : 6.9, h, z], 0.15);
    for (const x of xs) barra(g, MADERA, [x, h + 0.1, 3.8], [x, h + 0.1, x > 6 ? 6.6 : 8.9], 0.11);
    for (let i = 0; i < 110; i++) { const x = 2 + azarDe(i, 51) * 5, z = 3.9 + azarDe(i, 52) * (x > 5 ? 2.9 : 4.9), cuelga = azarDe(i, 53); bola([0x5f7a36, 0x6f8a3c, 0x7a5a3c, 0x55702f][i % 4], 0.14 + 0.18 * azarDe(i, 54), x, h + 0.2 - (cuelga > 0.8 ? cuelga * 0.7 : 0), z, g, 0.6); }
    for (let i = 0; i < 90; i++) bola(i % 2 ? 0x5f7a36 : 0x6f8a3c, 0.07 + 0.09 * azarDe(i, 57), 6.6 + (azarDe(i, 55) - 0.5) * 0.45, y + 0.2 + azarDe(i, 56) * 2.7, 6.3 + (azarDe(i, 58) - 0.5) * 0.45, i % 2 ? f : g);
    for (const [x, z] of [[3.3, 7.6], [3.4, 5.1], [5.6, 5.0]]) { g.suma('pintado', new T.CylinderGeometry(0.38, 0.38, 0.05, 12).translate(x, y + 0.98, z), MIEL); caja(ACERO, 0.07, 0.8, 0.07, x, y + 0.17, z); for (const s of [-1, 1]) g.incluir(ADORNOS['silla-bar'].modelo({ color: '#5a3b26' }), new T.Matrix4().makeRotationY((s * Math.PI) / 2).setPosition(x + s * 0.62, y + SUBE, z)); }
  }

  // ---------- el cantero de piedra, con sus arbustos, delante de la galería
  const borde: P[] = [[6.9, -10.2], [8.3, -10], [9.2, -8], [9.2, -0.5], [8.4, 1.6], [6.9, 2.2]];
  for (let i = 0; i < borde.length; i++) { const a = borde[i], b = borde[(i + 1) % borde.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / 0.5);
    for (let k = 0; k < n; k++) { const x = a[0] + ((b[0] - a[0]) * (k + 0.5)) / n, z = a[1] + ((b[1] - a[1]) * (k + 0.5)) / n; g.suma('pintado', new T.BoxGeometry(l / n - 0.04, 0.32 + 0.08 * azarDe(k, i), 0.24).rotateY(-Math.atan2(b[1] - a[1], b[0] - a[0])).translate(x, suelo(x, z) + 0.34, z), [0x8f897d, 0x7d786f, 0x9c968a][(k + i) % 3]); } }
  g.suma('pintado', alfombra(suelo, borde, 0.3), 0x4a3b2c);
  ([[-9, 0.46, 0x52702f], [-7.6, 0.56, 0x607c34], [-6, 0.45, 0x4a6a30], [-4.4, 0.4, 0x769040], [-2.8, 0.55, 0x44632b], [-1, 0.48, 0x57732f], [0.6, 0.62, 0x6b8a3a]] as const).forEach(([z, r, c], i) => mata(7.9, z, suelo(7.9, z) + 0.45 + r * 0.55, r, c, 12, 20 + i * 5));
  mata(7.6, 1.3, y + 0.95, 0.65, 0x7a5248, 14, 70); mata(7.4, -9.3, y + 0.85, 0.6, 0x668a3a, 14, 80); mata(7.3, -9.35, y + 1.65, 0.42, 0x769040, 10, 85);
  for (let i = 0; i < 24; i++) bola(0xc9707f, 0.05, 7.6 + azarDe(i, 91) * 1.1, y + 0.6 + azarDe(i, 92) * 0.6, -4.9 + azarDe(i, 93) * 1.6, f);

  // ---------- el suelo: piso rojizo, césped con su vallita baja y los canteros de pasto junto al cordón
  p.suma('pintado', alfombra(suelo, ROJIZO, SUBE), 0x93635a);
  for (const c of CANTEROS) p.suma('pintado', alfombra(suelo, c, SUBE + 0.006), 0x5c7034);
  p.suma('pintado', alfombra(suelo, CESPED, SUBE + 0.035), 0x5d7a32);
  for (let i = 0; i < 260; i++) { const x = 11.2 + azarDe(i, 61) * 11, z = zc(x) + 6.4 + azarDe(i, 62) * (zv(x) - 5.8 - zc(x) - 6.4); f.suma('pintado', new T.ConeGeometry(0.04, 0.11, 3).translate(x, suelo(x, z) + SUBE + 0.08, z), i % 2 ? 0x6f8c3a : 0x54702c); }
  p.suma('pintado', alfombra(suelo, [[0.6, 12], [2.9, 12], [2.9, 14], [0.6, 14]], SUBE + 0.012), 0xa9a398);
  CESPED.forEach((a, i) => { const b = CESPED[(i + 1) % CESPED.length], x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2; g.incluir(ADORNOS['vallita-hierro'].modelo({ largo: Math.hypot(b[0] - a[0], b[1] - a[1]) }), new T.Matrix4().makeRotationY(-Math.atan2(b[1] - a[1], b[0] - a[0])).setPosition(x, suelo(x, z) + SUBE + 0.03, z)); });
  // los postes de madera con reflectores
  for (const [x, z, giro] of [[-3, zv(-3) - 0.6, 0], [12, zv(12) - 0.6, 0], [17, zc(17) + 0.7, Math.PI]]) g.incluir(ADORNOS['poste-reflector'].modelo(), new T.Matrix4().makeRotationY(giro).setPosition(x, suelo(x, z) + SUBE, z));
  // el poste del tótem (las tablas van en los carteles)
  { const [x, z] = TOTEM, h = suelo(x, z) + SUBE; g.suma('pintado', new T.CylinderGeometry(0.2, 0.27, 2.2, 9).translate(x, h + 1.1, z), 0x8a5a2c); }

  return { gruesa: g, fina: f, piso: p, fotos: m, y };
}

/** El tótem del sudoeste, mirando a la costanera. */
export const TOTEM: P = [13.5, -12.6];

/** Las lajas irregulares de la vereda, dibujadas acá: 3 m por imagen. */
function lajas(): T.Texture {
  const L = 512, l = document.createElement('canvas'); l.width = l.height = L; const c = l.getContext('2d')!, im = c.createImageData(L, L), N = 7, w = L / N;
  const punto = (i: number, k: number): P => { const a = ((i % N) + N) % N, b = ((k % N) + N) % N; return [(i + 0.15 + 0.7 * azarDe(a, b * 3 + 1)) * w, (k + 0.15 + 0.7 * azarDe(a * 5 + 2, b)) * w]; };
  const TONOS = [[176, 137, 122], [160, 128, 116], [188, 156, 134], [150, 130, 122], [170, 140, 118]];
  for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
    const i = Math.floor(x / w), k = Math.floor(y / w); let d1 = 1e9, d2 = 1e9, quien = 0;
    for (let a = i - 1; a <= i + 1; a++) for (let b = k - 1; b <= k + 1; b++) { const [u, v] = punto(a, b), d = Math.hypot(x - u, y - v); if (d < d1) { d2 = d1; d1 = d; quien = (((a % N) + N) % N) * 11 + (((b % N) + N) % N); } else if (d < d2) d2 = d; }
    const t = d2 - d1 < 5 ? [104, 96, 88] : TONOS[Math.floor(azarDe(quien, 7) * TONOS.length)], ruido = ((x * 7 + y * 13) % 11) - 5, o = (y * L + x) * 4;
    im.data[o] = t[0] + ruido; im.data[o + 1] = t[1] + ruido; im.data[o + 2] = t[2] + ruido; im.data[o + 3] = 255;
  }
  c.putImageData(im, 0, 0); const t = new T.CanvasTexture(l); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** La vereda de lajas, los carteles (letras comunes, sin logos ajenos), las vidrieras con su interior y las luces de noche. */
export function cartelesViejaDeli(suelo: Suelo, y: number): T.Group {
  const g = new T.Group(), F = y + 0.45;
  { const mat = new T.MeshLambertMaterial({ map: lajas(), polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -7 });
    for (const q of LAJAS) { const geo = alfombra(suelo, q, SUBE + 0.012), a = geo.getAttribute('position'), uv = new Float32Array(a.count * 2); for (let i = 0; i < a.count; i++) { uv[2 * i] = a.getX(i) / 3; uv[2 * i + 1] = a.getZ(i) / 3; } geo.setAttribute('uv', new T.BufferAttribute(uv, 2)); const m = new T.Mesh(geo, mat); m.receiveShadow = true; g.add(m); } }

  type C = CanvasRenderingContext2D;
  /** Una lámina de `w` x `h` metros con el centro en (x, yy, z), mirando hacia `giro`. `luz`: cuánto brilla de noche. */
  const hoja = (w: number, h: number, x: number, yy: number, z: number, giro: number, luz: number, dibuja: (c: C, w: number, h: number) => void, px = 512) => {
    const l = document.createElement('canvas'); l.width = px; l.height = Math.round((px * h) / w); const c = l.getContext('2d')!; c.textAlign = 'center'; c.textBaseline = 'middle'; dibuja(c, l.width, l.height);
    const map = new T.CanvasTexture(l); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    const mat = new T.MeshLambertMaterial({ map, color: luz >= 0.5 ? 0x9fb2bc : 0xffffff, transparent: true, alphaTest: 0.3, ...(luz ? { emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0 } : {}) }), q = new T.Mesh(new T.PlaneGeometry(w, h), mat); q.position.set(x, yy, z); q.rotation.y = giro;
    if (luz) q.onBeforeRender = () => { mat.emissiveIntensity = luz * HORA_U.horaCielo.value.z; }; g.add(q);
  };
  /** Lo que se ve adentro: pared cálida, cuadros, lámparas, gente sentada y el reflejo del cielo. */
  const salon = (semilla: number) => (c: C, w: number, h: number) => {
    const f = c.createLinearGradient(0, 0, 0, h); f.addColorStop(0, '#6d5335'); f.addColorStop(0.5, '#4f3b2a'); f.addColorStop(1, '#241b16'); c.fillStyle = f; c.fillRect(0, 0, w, h);
    const m = h / 1.35, n = Math.round(w / (0.75 * m)), k = semilla * 3;
    for (let i = 0; i < n; i++) { const x = ((i + 0.5) * w) / n, a = azarDe(i, semilla), cuadro = azarDe(i + k, 9) > 0.6;
      if (cuadro) { c.fillStyle = '#d8c49a'; c.fillRect(x - 0.16 * m, h * (0.14 + 0.1 * a), 0.3 * m, 0.22 * m); c.fillStyle = ['#7a3a2a', '#35585a', '#6b6a34'][i % 3]; c.fillRect(x - 0.12 * m, h * (0.14 + 0.1 * a) + 0.04 * m, 0.22 * m, 0.14 * m); }
      c.fillStyle = '#ffd9a0'; c.shadowColor = '#ffc070'; c.shadowBlur = 14; c.beginPath(); c.arc(x + 0.3 * m, h * 0.1, 0.045 * m, 0, 7); c.fill(); c.shadowBlur = 0;
      if (a > 0.35) { c.fillStyle = ['#1f2730', '#4a2620', '#2f3a2a', '#20191a'][Math.floor(azarDe(i, semilla + 5) * 4)]; c.beginPath(); c.arc(x, h * 0.58, 0.11 * m, 0, 7); c.fill(); c.beginPath(); c.roundRect(x - 0.2 * m, h * 0.66, 0.4 * m, h * 0.34, 0.14 * m); c.fill(); }
      c.fillStyle = '#8a5a32'; c.fillRect(x - 0.34 * m, h * 0.82, 0.68 * m, 0.05 * m); c.fillStyle = '#e8e0c8'; c.fillRect(x + 0.14 * m, h * 0.76, 0.05 * m, 0.08 * m);
    }
    const r = c.createLinearGradient(0, h, w, 0); r.addColorStop(0.3, 'rgba(200,225,240,0)'); r.addColorStop(0.46, 'rgba(200,225,240,.22)'); r.addColorStop(0.62, 'rgba(200,225,240,0)'); c.fillStyle = r; c.fillRect(0, 0, w, h);
  };
  // la galería, paño por paño
  for (let i = 0; i < 9; i++) hoja(1.42, 1.34, 5.53, F + 1.53, -9.18 + 1.423 * (i + 0.5), Math.PI / 2, 0.8, salon(i * 7 + 1), 256);
  for (const [z, giro] of [[3.73, 0], [-9.28, Math.PI]]) for (let i = 0; i < 3; i++) hoja(1.22, 1.34, 1.68 + 1.247 * (i + 0.5), F + 1.53, z, giro, 0.8, salon(i * 5 + 40 + giro), 256);
  for (const [z, giro] of [[3.73, 0], [-9.28, Math.PI]]) hoja(3.8, 0.5, 3.55, F + 2.49, z, giro, 0.8, salon(3), 512);
  hoja(12.8, 0.5, 5.53, F + 2.49, -2.77, Math.PI / 2, 0.8, salon(11), 1024);
  // los triángulos vidriados de los hastiales
  const triangulo = (w: number, h: number, x: number, zm: number) => hoja(w, h, x, F + 2.75 + h / 2, zm, Math.PI / 2, 0.9, (c, W, H) => { c.beginPath(); c.moveTo(0, H); c.lineTo(W / 2, 0); c.lineTo(W, H); c.closePath(); c.clip(); const f = c.createLinearGradient(0, 0, 0, H); f.addColorStop(0, '#5b7280'); f.addColorStop(1, '#8a6238'); c.fillStyle = f; c.fillRect(0, 0, W, H); c.fillStyle = '#ffd9a0'; for (const u of [0.38, 0.62]) { c.beginPath(); c.arc(W * u, H * 0.72, H * 0.035, 0, 7); c.fill(); } }, 256);
  triangulo(4.2, 1.98, 6.52, -3.7); triangulo(2.6, 1.05, 5.72, -7.9);
  // las ventanas y la puerta de la entrada
  hoja(1.3, 1.03, -3.85, F + 1.515, 9.39, 0, 0.55, salon(21), 256); hoja(1.45, 1.03, -0.35, F + 1.515, 9.39, 0, 0.55, salon(27), 256);
  hoja(0.72, 2.0, PUERTA[0] + 0.39, F + 1.02, 9.38, 0, 0.7, salon(33), 128);
  // el óvalo "Vieja Deli" colgado bajo el hastial
  hoja(3.0, 1.2, -1.7, F + 2.98, 9.62, 0, 0.25, (c, w, h) => {
    c.beginPath(); c.ellipse(w / 2, h / 2, w / 2 - 3, h / 2 - 3, 0, 0, 7); c.fillStyle = '#c99a80'; c.fill(); c.lineWidth = 7; c.strokeStyle = '#6a4333'; c.stroke();
    c.fillStyle = '#3f271c'; c.font = `italic ${Math.round(h * 0.42)}px "Segoe Script", "Brush Script MT", cursive`; c.fillText('Vieja Deli', w * 0.48, h * 0.43, w * 0.8); c.font = `700 ${Math.round(h * 0.13)}px Georgia, serif`; c.fillText('San Martín de los Andes', w * 0.55, h * 0.73, w * 0.66);
  }, 768);
  for (const x of [-2.5, -0.9]) { const q = new T.Mesh(new T.BoxGeometry(0.04, 0.5, 0.04), new T.MeshLambertMaterial({ color: 0x222222 })); q.position.set(x, F + 3.75, 9.6); g.add(q); }
  // el tótem tallado y su tabla de abajo
  { const [x, z] = TOTEM, h = suelo(x, z) + SUBE, giro = Math.PI - 0.75, fx = Math.sin(giro), fz = Math.cos(giro);
    for (const lado of [1, -1]) {
      const k = 0.27 * lado, gr = lado > 0 ? giro : giro + Math.PI;
      hoja(1.5, 1.7, x + fx * k, h + 2.45, z + fz * k, gr, 0.3, (c, w, H) => {
        c.beginPath(); const P_: [number, number][] = [[0.1, 0.05], [0.4, 0.1], [0.62, 0.02], [0.93, 0.07], [0.98, 0.3], [0.9, 0.45], [0.97, 0.66], [0.9, 0.92], [0.62, 0.86], [0.5, 0.98], [0.3, 0.9], [0.05, 0.94], [0.09, 0.7], [0.02, 0.52], [0.1, 0.34], [0.03, 0.2]]; P_.forEach(([u, v], i) => (i ? c.lineTo(u * w, v * H) : c.moveTo(u * w, v * H))); c.closePath(); c.fillStyle = '#c98a44'; c.fill(); c.lineWidth = 10; c.strokeStyle = '#80501f'; c.stroke();
        c.strokeStyle = 'rgba(110,62,24,.35)'; c.lineWidth = 3; for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(w * 0.1, H * (0.14 + i * 0.09)); c.bezierCurveTo(w * 0.35, H * (0.11 + i * 0.09), w * 0.65, H * (0.18 + i * 0.09), w * 0.9, H * (0.13 + i * 0.09)); c.stroke(); }
        c.fillStyle = '#2d1a0c'; c.strokeStyle = '#2d1a0c'; c.lineWidth = 9; c.fillRect(w * 0.42, H * 0.14, w * 0.14, H * 0.09); c.beginPath(); c.arc(w * 0.57, H * 0.175, w * 0.035, -1.6, 1.6); c.stroke(); for (const u of [0.45, 0.5]) { c.beginPath(); c.moveTo(w * u, H * 0.12); c.quadraticCurveTo(w * (u + 0.04), H * 0.095, w * u, H * 0.07); c.lineWidth = 4; c.stroke(); }
        const t = (s: string, v: number, px: number, font = '700 # Arial, sans-serif') => { c.font = font.replace('#', `${Math.round(px)}px`); c.fillText(s, w / 2, H * v, w * 0.84); };
        t('resto bar cultural', 0.3, H * 0.055); t('Vieja Deli', 0.46, H * 0.17, 'italic # "Segoe Script", "Brush Script MT", cursive'); t('San Martín de los Andes', 0.585, H * 0.045); t('Cafetería', 0.69, H * 0.095); t('Restaurante', 0.8, H * 0.095);
      });
      hoja(1.25, 0.42, x + fx * (k + 0.02 * lado), h + 1.27, z + fz * (k + 0.02 * lado), gr, 0.2, (c, w, H) => { c.fillStyle = '#9c2f28'; c.beginPath(); c.roundRect(4, 4, w - 8, H - 8, 18); c.fill(); c.lineWidth = 7; c.strokeStyle = '#5e1c17'; c.stroke(); c.fillStyle = '#f6efe0'; c.font = `italic 700 ${Math.round(H * 0.5)}px Georgia, serif`; c.fillText('Café de especialidad', w / 2, H / 2, w * 0.86); }, 384);
    } }

  // la luz cálida que las guirnaldas tiran sobre el zócalo y el piso
  { const l = document.createElement('canvas'); l.width = 4; l.height = 64; const c = l.getContext('2d')!, d = c.createLinearGradient(0, 0, 0, 64); d.addColorStop(0, '#000'); d.addColorStop(0.45, '#ffb45c'); d.addColorStop(1, '#000'); c.fillStyle = d; c.fillRect(0, 0, 4, 64);
    const map = new T.CanvasTexture(l); map.colorSpace = T.SRGBColorSpace; const luz = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0 });
    const mancha = (geo: T.BufferGeometry) => { const q = new T.Mesh(geo, luz); q.onBeforeRender = () => { luz.opacity = 0.5 * HORA_U.horaCielo.value.z; }; g.add(q); };
    mancha(new T.PlaneGeometry(12.8, 1.7).rotateY(Math.PI / 2).translate(5.54, F + 0.55, -2.77)); mancha(new T.PlaneGeometry(12, 3).rotateX(-Math.PI / 2).rotateY(Math.PI / 2).translate(6.6, y + SUBE + 0.06, -3.8)); mancha(new T.PlaneGeometry(5.6, 3).rotateX(-Math.PI / 2).translate(-1.7, y + SUBE + 0.06, 11.6)); }

  // ---------- de noche: guirnaldas de luces por la baranda, la pérgola y la entrada
  const bombita = new T.MeshLambertMaterial({ color: 0xb9ab8c, emissive: 0xffc46a, emissiveIntensity: 0 }), esfera = new T.IcosahedronGeometry(0.04, 0);
  const lineas: [T.Vector3Tuple, T.Vector3Tuple][] = [[[6.62, F + 1.45, -9.5], [6.62, F + 1.45, 2]], [[7.45, F + 2.15, -9.5], [7.45, F + 2.15, -5.6]], [[2, F + 2.15, 8.9], [6.9, F + 2.15, 6.4]], [[6.9, F + 2.15, 6.4], [6.9, F + 2.15, 4]], [[5.6, F + 2.6, -2], [5.6, F + 2.6, 3.6]]];
  const puestos = lineas.flatMap(([a, b]) => { const n = Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.38); return Array.from({ length: n + 1 }, (_, i) => new T.Vector3(a[0] + ((b[0] - a[0]) * i) / n, a[1] - 0.09 * Math.abs(Math.sin((i * Math.PI) / 4)), a[2] + ((b[2] - a[2]) * i) / n)); });
  const luces = new T.InstancedMesh(esfera, bombita, puestos.length); puestos.forEach((v, i) => luces.setMatrixAt(i, new T.Matrix4().setPosition(v))); luces.onBeforeRender = () => { bombita.emissiveIntensity = 2.6 * HORA_U.horaCielo.value.z; }; g.add(luces);
  return g;
}
