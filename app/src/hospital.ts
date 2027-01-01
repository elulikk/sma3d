import * as T from 'three';
import { Piezas } from './piezas';
import type { Lugar, Obra, Suelo } from './singulares';
import { caja } from './ypf';

// Hospital Dr. Ramón Carrillo, en el Pasaje del Pueblo. La planta es la de OpenStreetMap (relación 18570574); alturas, colores y frente salen de capturas
// de la calle y de una satelital, solo miradas: son estimados. Todo en metros del centro de la nave de adelante: x corre hacia el este a lo largo
// de las naves y +z va hacia la calle. El terreno baja unos 5 m hacia el fondo, así que cada nave tiene su piso.
export const HOSPITAL: Lugar = { en: [2108.1, 1025.25], frente: 145.1 };

interface Nave { x0: number; x1: number; z0: number; z1: number; /** Muro, del piso al alero. */ alto: number; /** Altos de la piedra y de la faja blanca. */ piedra: number; faja: number }
const LARGO = 55, PENDIENTE = 0.38;
/** Bajas a los costados y dos pisos en el medio, donde están la entrada y la guardia. */
export const NAVES: Record<string, Nave> = {
  oeste: { x0: -LARGO, x1: -23.5, z0: -9.5, z1: 9.3, alto: 3.7, piedra: 1.25, faja: 2.6 },
  centro: { x0: -23.5, x1: 20.5, z0: -9.8, z1: 9.8, alto: 6.9, piedra: 1.55, faja: 2.5 },
  este: { x0: 20.5, x1: LARGO, z0: -9.5, z1: 9.3, alto: 3.7, piedra: 1.25, faja: 2.6 },
  medio: { x0: -LARGO, x1: 14.5, z0: -34.7, z1: -20, alto: 3.7, piedra: 1.1, faja: 2.5 },
  norte: { x0: -LARGO, x1: LARGO, z0: -64.1, z1: -45.1, alto: 6.4, piedra: 1.3, faja: 2.6 },
  galpon: { x0: -3, x1: 31, z0: -94, z1: -83.2, alto: 4, piedra: 0.6, faja: 1.2 },
};
/** Pasillos de techo blanco que cruzan las naves, y el cuerpo que los termina atrás. */
const PASILLOS = [{ x0: -25.9, x1: -22.9 }, { x0: 14.1, x1: 17.1 }], CUERPOS = [{ x0: -27.6, x1: -21.4 }, { x0: 12.4, x1: 18.6 }];

const PIEDRA = 0x5f6264, FAJA = 0xeeede8, TABLA = 0x7b5240, JUNTA = 0x634030, TECHO = 0x262f3d, FILO = 0x1b222d, VIDRIO = 0x33454f, MARCO = 0xd8dadb, HORMIGON = 0xb9b2a4, BALDOSA = 0x8b8a87, CESPED = 0x5f7038;

/** Pano de cuatro puntas apoyado en el terreno: [x, z] en ronda. */
export type Pano = [[number, number], [number, number], [number, number], [number, number]];
export function tendido(p: Piezas, color: number, suelo: Suelo, q: Pano, sube: number, paso = 3) {
  const l = (a: number, b: number) => Math.hypot(q[a][0] - q[b][0], q[a][1] - q[b][1]), nu = Math.max(1, Math.ceil(Math.max(l(0, 1), l(3, 2)) / paso)), nv = Math.max(1, Math.ceil(Math.max(l(0, 3), l(1, 2)) / paso));
  const g = new T.PlaneGeometry(1, 1, nu, nv).rotateX(-Math.PI / 2), r = g.getAttribute('position');
  for (let i = 0; i < r.count; i++) {
    const u = r.getX(i) + 0.5, v = r.getZ(i) + 0.5, en = (k: 0 | 1) => (q[0][k] * (1 - u) + q[1][k] * u) * (1 - v) + (q[3][k] * (1 - u) + q[2][k] * u) * v, x = en(0), z = en(1);
    r.setXYZ(i, x, suelo(x, z) + sube, z);
  }
  g.computeVertexNormals(); p.suma('pintado', g, color);
}

/** Lo pavimentado: explanada, camino de la guardia, vereda y las dos playas. También es donde no crece pasto. */
export const PISOS: Record<string, Pano> = {
  explanada: [[-4, 9.8], [13, 9.8], [15, 46], [-13, 35]],
  guardia: [[-23, 9.8], [-17.5, 9.8], [-20, 32], [-27, 29.5]],
  vereda: [[-62, 13.6], [82, 70.6], [82, 74.4], [-62, 17.4]],
  playa: [[21, 24], [68, 42.5], [62, 62.5], [15.5, 44.2]],
  fondo: [[-44, -82], [48, -82], [48, -65], [-44, -65]],
};

function nave(g: Piezas, f: Piezas, n: Nave, y: number, hondo: number) {
  const { x0, x1, z0, z1, alto, piedra, faja } = n, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, ancho = x1 - x0, fondo = z1 - z0;
  caja(g, PIEDRA, ancho + 0.12, piedra + hondo, fondo + 0.12, cx, y - hondo, cz); caja(g, FAJA, ancho, faja - piedra, fondo, cx, y + piedra, cz); caja(g, TABLA, ancho + 0.06, alto - faja, fondo + 0.06, cx, y + faja, cz);
  // hastiales de tabla y las dos faldas, con su alero
  const sube = (fondo / 2) * PENDIENTE, figura = new T.Shape([new T.Vector2(-fondo / 2, 0), new T.Vector2(fondo / 2, 0), new T.Vector2(0, sube)]);
  g.suma('pintado', new T.ExtrudeGeometry(figura, { depth: ancho, bevelEnabled: false }).rotateY(Math.PI / 2).translate(x0, y + alto, cz), TABLA);
  const vuela = 0.9, media = fondo / 2 + vuela, falda = Math.hypot(media, media * PENDIENTE), giro = Math.atan(PENDIENTE);
  for (const s of [-1, 1]) {
    const faldon = (p: Piezas, color: number, w: number, grueso: number, x: number, sobre: number) => p.suma('pintado', new T.BoxGeometry(w, grueso, falda).translate(0, sobre, 0).rotateX(s * giro).translate(x, y + alto + sube + 0.12 - (media * PENDIENTE) / 2, cz + (s * media) / 2), color);
    faldon(g, TECHO, ancho + 1.6, 0.2, cx, 0);
    for (let x = x0 - 0.4; x < x1 + 0.6; x += 1.1) faldon(f, FILO, 0.05, 0.05, x, 0.12);
    caja(g, FILO, ancho + 1.6, 0.24, 0.14, cx, y + alto + sube - media * PENDIENTE - 0.08, cz + s * media); // canaleta
  }
  caja(f, FILO, ancho + 1.6, 0.12, 0.4, cx, y + alto + sube + 0.17, cz);
  for (let h = faja + 0.3; h < alto - 0.1; h += 0.3) for (const z of [z0 - 0.035, z1 + 0.035]) caja(f, JUNTA, ancho, 0.03, 0.02, cx, y + h, z);
}

/** Ventana en una cara que da al frente (s = 1) o al fondo (s = -1). */
function ventana(g: Piezas, f: Piezas, x: number, y: number, z: number, s: number, ancho: number, alto: number, hojas = 2) {
  caja(g, VIDRIO, ancho, alto, 0.06, x, y, z + s * 0.05);
  for (let i = 0; i <= hojas; i++) caja(f, MARCO, 0.06, alto, 0.05, x - ancho / 2 + (i * ancho) / hojas, y, z + s * 0.09);
  for (const h of [0, alto - 0.05]) caja(f, MARCO, ancho + 0.06, 0.05, 0.05, x, y + h, z + s * 0.09);
}

export function hospital(suelo: Suelo): Obra {
  const g = new Piezas(), f = new Piezas();
  /** El piso de una nave: un poco por encima de lo más alto del terreno en su frente. */
  const pisoDe = (n: Nave) => Math.max(...[0, 0.25, 0.5, 0.75, 1].map((k) => suelo(n.x0 + (n.x1 - n.x0) * k, (n.z0 + n.z1) / 2)));
  const { oeste, centro, este, medio, norte, galpon } = NAVES, frente = Math.max(suelo(-20, 9.8), suelo(4, 9.8), suelo(18, 9.8)) + 0.12;
  for (const n of [oeste, centro, este]) nave(g, f, n, frente, 3.2);
  const ym = pisoDe(medio) + 0.1, yn = pisoDe(norte) + 0.1, yg = pisoDe(galpon) + 0.1; nave(g, f, medio, ym, 2.5); nave(g, f, norte, yn, 3); nave(g, f, galpon, yg, 2);

  // alas bajas: ventanas de la faja blanca, adelante y atrás
  for (const n of [oeste, este]) for (let x = n.x0 + 2.4; x < n.x1 - 1.5; x += 3.4) { ventana(g, f, x, frente + 1.3, n.z1, 1, 1.5, 1.15); ventana(g, f, x, frente + 1.3, n.z0, -1, 1.5, 1.15); }
  for (let x = medio.x0 + 3; x < medio.x1 - 2; x += 3.6) for (const s of [-1, 1]) ventana(g, f, x, ym + 1.2, s > 0 ? medio.z1 : medio.z0, s, 1.6, 1.15);
  for (const s of [-1, 1]) { // la del fondo, de dos pisos: otra faja blanca arriba
    const z = s > 0 ? norte.z1 : norte.z0; caja(g, FAJA, norte.x1 - norte.x0, 1.35, 0.06, 0, yn + 4.2, z + s * 0.04);
    for (let x = norte.x0 + 2.4; x < norte.x1 - 1.5; x += 3.4) for (const h of [1.38, 4.35]) ventana(g, f, x, yn + h, z + (h > 4 ? s * 0.06 : 0), s, 1.7, 1.05);
  }
  for (const x of [2, 8.5, 15, 21.5]) { caja(g, 0x9aa1a6, 3.4, 3, 0.08, x, yg, galpon.z1 + 0.07); }

  // el cuerpo de dos pisos: ventanitas en la faja, la hilera corrida contra el alero y los panos blancos del costado
  const z = centro.z1, panos = 8.6; // de acá para el este no hay tabla: revoque blanco con ventanas en los dos pisos
  for (let x = -14.6; x < 1; x += 1.9) caja(g, VIDRIO, 0.6, 0.5, 0.06, x, frente + 1.8, z + 0.04);
  caja(g, FAJA, panos + 17, 0.95, 0.06, (panos - 17) / 2, frente + 5.85, z + 0.05); for (let x = -15.4; x < panos - 1; x += 2.75) ventana(g, f, x, frente + 5.98, z + 0.05, 1, 2.2, 0.65, 3);
  caja(g, FAJA, centro.x1 - panos, centro.alto - centro.piedra, 0.08, (panos + centro.x1) / 2, frente + centro.piedra, z + 0.05);
  for (const [i, x] of [10.4, 13.4, 16.4, 19].entries()) { ventana(g, f, x, frente + 4.3, z + 0.07, 1, i === 3 ? 1.6 : 2.1, 1.9); ventana(g, f, x, frente + 0.5, z + 0.07, 1, i === 3 ? 1.6 : 2.1, 2.1); }
  caja(f, TABLA, centro.x1 - panos, 0.5, 0.05, (panos + centro.x1) / 2, frente + 3.2, z + 0.12);
  caja(f, 0x23272b, 0.14, centro.alto, 0.14, -11.8, frente, z + 0.12); // la bajada
  const entrada = (x: number, ancho: number, alto: number, hojas: number) => { caja(g, FAJA, ancho + 0.6, alto + 0.3, 0.12, x, frente - 0.1, z + 0.08); ventana(g, f, x, frente - 0.05, z + 0.12, 1, ancho, alto, hojas); caja(f, MARCO, ancho, 0.07, 0.05, x, frente + 2.15, z + 0.21); };
  entrada(4.8, 6, 2.7, 6); entrada(-20.2, 3, 2.5, 4); ventana(g, f, -20.2, frente + 4, z + 0.03, 1, 3.6, 2.3, 3); ventana(g, f, -26.4, frente + 0.4, oeste.z1, 1, 3.8, 2.3, 3); // guardia, su ventanal y el de al lado

  // pasillos y cuerpos del fondo, de techo blanco
  for (const [i, { x0, x1 }] of PASILLOS.entries()) {
    const x = (x0 + x1) / 2;
    for (const [za, zb, piso, techo] of [[-20.2, -9.4, ym, 3.9], [-45.3, -34.5, yn, 5]] as const) {
      const c = (za + zb) / 2, y = Math.min(piso, suelo(x, c)); caja(g, FAJA, x1 - x0, frente - y + techo - 0.2, zb - za, x, y - 1, c);
      for (const s of [-1, 1]) caja(g, VIDRIO, 0.06, 1.1, zb - za - 1.6, x + s * (x1 - x0 + 0.04) / 2, y + 1.6, c);
    }
    const q = CUERPOS[i], c = (q.x0 + q.x1) / 2, w = q.x1 - q.x0, y = yn - 3; caja(g, TABLA, w, 12, 12.4, c, y, -69.4); caja(g, PIEDRA, w + 0.1, 4.4, 12.5, c, y, -69.4); caja(g, FAJA, w + 0.8, 0.35, 13.2, c, y + 12, -69.4);
    ventana(g, f, c, yn + 3.6, -75.6, -1, 3.6, 3.6, 3);
    // la cinta blanca que se ve de arriba, montada sobre los techos
    const cumbre = (n: Nave, piso: number) => piso + n.alto + ((n.z1 - n.z0) / 2) * PENDIENTE + 0.3, alto = Math.max(cumbre(medio, ym), cumbre(norte, yn));
    caja(g, FAJA, x1 - x0, 0.3, 54, x, alto, -37); for (const zz of [-20, -34.6, -45.2]) caja(g, FAJA, x1 - x0 - 0.5, 4, 0.5, x, alto - 4, zz);
  }

  // césped alrededor y en los patios, y la senda que va a la calle del este
  tendido(g, CESPED, suelo, [[-60, -63], [62, -63], [79, 11], [-60, 11]], 0.03, 4); tendido(g, CESPED, suelo, [[-60, 10.9], [79, 10.9], [79, 69], [-60, 14.4]], 0.03, 4);
  tendido(g, CESPED, suelo, [[-80, -55], [-60, -55], [-60, -17], [-98, -17]], 0.03, 4); tendido(g, CESPED, suelo, [[-98, -11], [-60, -11], [-60, 13.6], [-98, -0.5]], 0.03, 4);
  tendido(g, HORMIGON, suelo, [[12, 10], [23, 10], [23, 12], [12, 12]], 0.06); tendido(g, HORMIGON, suelo, [[23, 10], [67, 27], [66, 29], [22.4, 12]], 0.06);

  // pisos: baldosa con sus juntas, hormigón de la vereda y las playas
  tendido(g, HORMIGON, suelo, PISOS.vereda, 0.12); tendido(g, 0xa9a498, suelo, PISOS.playa, 0.07); tendido(g, 0xa9a498, suelo, PISOS.fondo, 0.05); tendido(g, BALDOSA, suelo, PISOS.explanada, 0.14, 2); tendido(g, BALDOSA, suelo, PISOS.guardia, 0.14, 2);
  const en = (q: Pano, u: number, v: number): [number, number] => [0, 1].map((k) => (q[0][k] * (1 - u) + q[1][k] * u) * (1 - v) + (q[3][k] * (1 - u) + q[2][k] * u) * v) as [number, number];
  const raya = (p: Piezas, color: number, a: [number, number], b: [number, number], ancho: number, sube: number) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (-(b[1] - a[1]) / l) * ancho / 2, nz = ((b[0] - a[0]) / l) * ancho / 2; tendido(p, color, suelo, [[a[0] - nx, a[1] - nz], [b[0] - nx, b[1] - nz], [b[0] + nx, b[1] + nz], [a[0] + nx, a[1] + nz]], sube); };
  for (let i = 1; i < 12; i++) raya(f, 0x6f6e6b, en(PISOS.explanada, i / 12, 0), en(PISOS.explanada, i / 12, 1), 0.07, 0.155); for (let i = 1; i < 16; i++) raya(f, 0x6f6e6b, en(PISOS.explanada, 0, i / 16), en(PISOS.explanada, 1, i / 16), 0.07, 0.155);
  for (let i = 0; i <= 16; i++) for (const [a, b] of [[0.02, 0.29], [0.71, 0.98]]) raya(f, 0xe9e8e2, en(PISOS.playa, 0.04 + i * 0.0575, a), en(PISOS.playa, 0.04 + i * 0.0575, b), 0.1, 0.085);
  for (let i = 0; i <= 30; i++) if (i % 4) raya(f, 0x9d968a, en(PISOS.vereda, i / 30, 0), en(PISOS.vereda, i / 30, 1), 0.08, 0.135);
  raya(g, 0xd2a92a, en(PISOS.vereda, 0.26, 1), en(PISOS.vereda, 0.6, 1), 0.2, 0.15);

  // bancos de hormigón, faroles de copa, garita, parada de taxi y tótem de emergencias
  const banco = (x: number, zz: number, giro = 0) => { const y = suelo(x, zz) + 0.14, p = (w: number, h: number, d: number, dx: number, dy: number) => g.suma('pintado', new T.BoxGeometry(w, h, d).translate(dx, dy, 0).rotateY(giro).translate(x, y, zz), 0xaaa69c); p(2, 0.12, 0.5, 0, 0.42); for (const s of [-1, 1]) p(0.14, 0.4, 0.5, s * 0.9, 0.2); };
  for (const [x, zz, r] of [[-5.2, 14, 1.4], [-6.6, 18, 1.4], [-8, 22, 1.4], [9.5, 16, 0], [9.8, 21, 0], [6.5, 25, 0], [10.5, 26, 0], [11, 32, 0.3], [12.2, 37.5, 0.3], [-18.6, 15, 1.4], [-19.4, 20, 1.4]]) banco(x, zz, r);
  for (const [x, zz] of [[-6.8, 12.5], [-10, 27], [2.5, 14], [12.5, 13], [13.6, 28], [-15.8, 12.5], [-28.5, 27], [-15, 31], [30, 22], [48, 29]]) {
    const y = suelo(x, zz); g.suma('pintado', new T.CylinderGeometry(0.06, 0.09, 4, 8).translate(x, y + 2, zz), 0xb9bcbd); g.suma('pintado', new T.CylinderGeometry(0.48, 0.14, 0.4, 12).translate(x, y + 4.15, zz), 0xd9dbda); g.suma('pintado', new T.CylinderGeometry(0.52, 0.52, 0.06, 12).translate(x, y + 4.38, zz), 0x8f9599); g.luz(x, y + 3.95, zz, 9);
  }
  const inclinado = Math.atan2(57, 144); // el rumbo de la vereda
  const suelto = (cx: number, cz: number) => { const y = suelo(cx, cz) + 0.14; return (color: number, w: number, h: number, d: number, dx: number, dy: number, dz: number, p = g) => p.suma('pintado', new T.BoxGeometry(w, h, d).translate(dx, dy + h / 2, dz).rotateY(-inclinado).translate(cx, y, cz), color); };
  { const c = suelto(-15.8, 33.2); for (const s of [-1, 1]) for (const d of [-0.6, 0.6]) c(0xe6e4dc, 0.1, 2.45, 0.1, s * 1.5, 0, d); c(0xe6e4dc, 3.9, 0.12, 2.1, 0, 2.45, 0.25); c(0xb9cdd2, 3, 1.5, 0.04, 0, 0.75, -0.6); for (const s of [-1, 1]) c(0xb9cdd2, 0.04, 1.5, 1.1, s * 1.5, 0.75, 0); c(0xe6e4dc, 3.1, 0.08, 0.12, 0, 1.45, -0.6); c(0xaaa69c, 2.7, 0.08, 0.4, 0, 0.45, -0.3); }
  { const c = suelto(17.5, 46); c(0xe6e4dc, 0.09, 2.7, 0.09, 0, 0, 0); c(0xe89a1f, 0.34, 1.3, 0.1, -0.2, 1.3, 0); c(0xf1f0ea, 0.42, 1.3, 0.1, 0.2, 1.2, 0.02); }
  { const c = suelto(-13.6, 28.5); c(0xd23a30, 1.3, 1.9, 0.22, 0, 0.55, 0); c(0xe9e8e4, 1.3, 0.55, 0.22, 0, 0, 0); c(0xffffff, 0.34, 0.1, 0.02, 0, 2.05, 0.12, f); c(0xffffff, 0.1, 0.34, 0.02, 0, 1.93, 0.12, f); c(0xffffff, 0.5, 0.1, 0.02, 0.05, 1.05, 0.12, f); c(0xffffff, 0.2, 0.2, 0.02, -0.25, 1, 0.12, f); }

  // costado oeste: el tanque de oxígeno en su reja y la casilla
  { const x = -61, zz = 2, y = suelo(x, zz); g.suma('pintado', new T.CylinderGeometry(1.15, 1.15, 5, 18).translate(x, y + 3.4, zz), 0xf0f0ec); g.suma('pintado', new T.SphereGeometry(1.15, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.4, 1).translate(x, y + 5.9, zz), 0xf0f0ec);
    for (const [a, b] of [[-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]]) caja(g, 0xd9d9d4, 0.16, 1.1, 0.16, x + a, y, zz + b); for (let i = 0; i < 4; i++) caja(g, 0xc4c9cc, 0.3, 3.6, 0.9, x - 2.2 - i * 0.45, y + 0.2, zz);
    for (const s of [-1, 1]) { for (let dx = -5; dx <= 4; dx += 0.45) caja(f, 0xf0f0ec, 0.05, 1.6, 0.05, x + dx, suelo(x + dx, zz + s * 3), zz + s * 3); for (let d = -3; d <= 3; d += 0.45) { const q = s > 0 ? x + 4 : x - 5; caja(f, 0xf0f0ec, 0.05, 1.6, 0.05, q, suelo(q, zz + d), zz + d); } }
    caja(g, 0xb3a58f, 4.6, 3.6, 4, -50.5, suelo(-50.5, 14.5) - 0.5, 14.5); caja(g, 0x9b907d, 4.8, 0.15, 4.2, -50.5, suelo(-50.5, 14.5) + 3.1, 14.5); }
  return { gruesa: g, fina: f };
}

/** El nombre sobre la entrada y el de la guardia, en letras sueltas. */
export function cartelesHospital(suelo: Suelo): T.Group {
  const z = NAVES.centro.z1 + 0.14, y = Math.max(suelo(-20, 9.8), suelo(4, 9.8), suelo(18, 9.8)) + 0.12;
  const letras = (renglones: [string, number, number][], ancho: number, alto: number, x: number, h: number) => {
    const l = document.createElement('canvas'); l.width = 1024; l.height = Math.round((1024 * alto) / ancho); const c = l.getContext('2d')!; c.fillStyle = '#e4e6e6'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const [t, tam, en] of renglones) { c.font = `600 ${Math.round(l.height * tam)}px sans-serif`; c.fillText(t, 512, l.height * en, 1000); }
    const map = new T.CanvasTexture(l); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    const m = new T.Mesh(new T.PlaneGeometry(ancho, alto), new T.MeshLambertMaterial({ map, transparent: true, alphaTest: 0.35 })); m.position.set(x, y + h, z); return m;
  };
  return new T.Group().add(letras([['H O S P I T A L', 0.56, 0.32], ['DR. RAMÓN CARRILLO', 0.34, 0.8]], 7.4, 1.7, 4.6, 4.6), letras([['GUARDIA', 0.85, 0.54]], 2.6, 0.5, -20.1, 3.15));
}
