import * as T from 'three';
import { tendido, type Pano } from './hospital';
import { HORA_U } from './hora';
import { maqueta } from './maqueta';
import type { Fotos } from './maqueta';
import { Piezas } from './piezas';
import type { Lugar, Obra, Suelo } from './singulares';
import { azarDe } from './suelos';

// Jumbo Express, la librería y juguetería de Roca y Elordi: ladrillo visto con piedra en dinteles y zócalo, la puerta en la ochava bajo un hastial con
// remate, techo de chapa y dos mansardas sobre Elordi. La planta es la de OpenStreetMap (836638796) con la ochava corregida: en el mapa medía 6,4 m y en las
// fotos ronda los 3,9. Alturas y vanos salen de tres fotos que pasó el usuario (±10 %); el contrafrente y la medianera son supuestos.
// Desde la punta del lote: la casa va hacia -x por Roca (mira a +z) y hacia -z por Elordi (mira a +x).
export const JUMBO: Lugar = { en: [381.18, 276.27], frente: 157 };
type P = [x: number, z: number];
export const CORTE = 2.76, ANCHO = 9.5, FONDO = 23.6;
export const OCHAVA: [P, P] = [[-CORTE, 0], [0, -CORTE]];
export const PLANTA: P[] = [[0, -FONDO], OCHAVA[1], OCHAVA[0], [-ANCHO, 0], [-ANCHO, -FONDO]];

/** Una pared: de `a` a `b`, de izquierda a derecha para el que la mira desde la calle. */
export class Pared {
  largo: number; en: T.Matrix4;
  constructor(a: P, b: P) {
    this.largo = Math.hypot(b[0] - a[0], b[1] - a[1]); const dx = (b[0] - a[0]) / this.largo, dz = (b[1] - a[1]) / this.largo;
    this.en = new T.Matrix4().makeBasis(new T.Vector3(dx, 0, dz), new T.Vector3(0, 1, 0), new T.Vector3(-dz, 0, dx)).setPosition(a[0], 0, a[1]);
  }
  /** Punto a `u` metros del comienzo, `h` de alto y `d` hacia la calle. */
  punto(u: number, h: number, d: number): T.Vector3Tuple { return new T.Vector3(u, h, d).applyMatrix4(this.en).toArray(); }
}
const ROCA = new Pared([-ANCHO, 0], OCHAVA[0]), CHAFLAN = new Pared(...OCHAVA), CALLE = new Pared(OCHAVA[1], [0, -FONDO]), MEDIO = CHAFLAN.largo / 2;

/** Vanos: centro, ancho, desde y hasta qué altura, y qué se ve adentro. */
type Que = 'vidriera' | 'entrada' | 'puerta' | 'altillo';
interface Vano { p: Pared; u: number; w: number; h0: number; h1: number; que: Que; texto: string; panos: number }
const LEDGE = 0.87, DINTEL = 3.4, PARED = 5.4, HONDO = 0.3;
const bajo = (p: Pared, u: number, w: number, texto: string, panos: number, que: Que = 'vidriera'): Vano => ({ p, u, w, h0: que === 'vidriera' ? LEDGE : 0.04, h1: DINTEL, que, texto, panos });
const alto = (p: Pared, u: number): Vano => ({ p, u, w: 1.2, h0: 5.2, h1: 6.75, que: 'altillo', texto: '', panos: 4 });
/** Dónde cae cada mansarda, en metros desde la ochava: su centro. */
const MANSARDAS = [7.67, 14.65], MEDIA = 1;
export const VANOS: Vano[] = [
  bajo(ROCA, 3.1, 2, 'Librería', 4), bajo(CHAFLAN, MEDIO + 0.03, 1.6, 'Librerías y Jugueterías', 3, 'entrada'), alto(CHAFLAN, MEDIO),
  bajo(CALLE, 3.4, 2.4, 'Juguetería', 5), bajo(CALLE, 7.67, 1.3, 'Arte', 3), bajo(CALLE, 11.17, 1.5, 'Escolar', 4, 'puerta'), bajo(CALLE, 14.65, 1.35, 'Juegos', 3), bajo(CALLE, 18, 1.3, 'Regalos', 3),
  ...MANSARDAS.map((u) => alto(CALLE, u)),
];
/** Apliques que bañan la pared de luz hacia arriba y abajo. */
const APLIQUES: [Pared, number][] = [[ROCA, 5.55], [CALLE, 0.85], [CALLE, 5.6], [CALLE, 9.45], [CALLE, 13.05], [CALLE, 16.35], [CALLE, 19.75]];

const LADRILLO = '#97725f', PIEDRA = 0xb7a283, ZOCALO = '#978d7c', VERDE = 0x1f3b38, CHAPA = '#7a8583', FILO = 0x2b3b3d, PEND = 0.72;
const TONOS = ['#f2c42c', '#37b4d6', '#e277b4', '#ee8434', '#46b985', '#d9383c', '#8fd0e6'], ROJO = '#cf2533';

export function jumbo(suelo: Suelo): Obra & { fotos: Fotos; piso: Piezas; y: number } {
  const { g, f, m, piso: nivel, barra, tri, dosAguas, muro } = maqueta(suelo, { alero: FILO, canto: FILO, marco: VERDE, techo: CHAPA }), y = nivel([-ANCHO, 0, -FONDO, 0]) - 0.12;
  /** Caja pegada a una pared: centro, base, ancho, alto, cuánto asoma y desde dónde (negativo: metida en el vano). */
  const caja = (p: Pared, u: number, h: number, w: number, alto_: number, sale: number, desde = 0) => new T.BoxGeometry(w, alto_, sale).translate(u, y + h + alto_ / 2, desde + sale / 2).applyMatrix4(p.en);
  const pon = (q: Piezas, color: T.ColorRepresentation, ...c: Parameters<typeof caja>) => q.suma('pintado', caja(...c), color);
  const palo = (p: Pared, color: number, a: T.Vector3Tuple, b: T.Vector3Tuple, grosor: number) => barra(f, color, p.punto(a[0], y + a[1], a[2]), p.punto(b[0], y + b[1], b[2]), grosor);

  // ---------- paredes con sus vanos calados
  const pared = (p: Pared, borde: P[], grueso = 0.45) => {
    const s = new T.Shape(borde.map(([u, h]) => new T.Vector2(u, h)));
    for (const v of VANOS) if (v.p === p) s.holes.push(new T.Path([[-1, v.h0], [-1, v.h1], [1, v.h1], [1, v.h0]].map(([k, h]) => new T.Vector2(v.u + (k * v.w) / 2, h))));
    m.suma('ladrillo', new T.ExtrudeGeometry(s, { depth: grueso, bevelEnabled: false }).translate(0, y, -grueso).applyMatrix4(p.en), LADRILLO);
  };
  const W = CHAFLAN.largo, TOPE = 8.05, SESGO = 0.98, HOMBRO = 7.05;
  pared(ROCA, [[0, -1.3], [ROCA.largo, -1.3], [ROCA.largo, PARED], [0, PARED]]);
  pared(CHAFLAN, [[0, -1.3], [W, -1.3], [W, HOMBRO], [W - SESGO, TOPE], [SESGO, TOPE], [0, HOMBRO]]);
  const punta = 7.8, hombro = 6.65;
  pared(CALLE, [[0, -1.3], [CALLE.largo, -1.3], [CALLE.largo, PARED], ...[...MANSARDAS].reverse().flatMap((u): P[] => [[u + MEDIA, PARED], [u + MEDIA, hombro], [u, punta], [u - MEDIA, hombro], [u - MEDIA, PARED]]), [0, PARED]]);
  muro('ladrillo', LADRILLO, [-ANCHO, -ANCHO + 0.4, -FONDO, -0.05], y - 1.3, y + PARED); muro('ladrillo', LADRILLO, [-ANCHO + 0.05, -0.05, -FONDO, -FONDO + 0.4], y - 1.3, y + PARED);

  // ---------- piedra: zócalo, repisa y dinteles dentados
  for (const p of [ROCA, CHAFLAN, CALLE]) {
    let u = 0; const cortes: P[] = []; for (const v of VANOS) if (v.p === p && v.h0 < 0.5) { cortes.push([u, v.u - v.w / 2]); u = v.u + v.w / 2; } cortes.push([u, p.largo]);
    for (const [a, b] of cortes) {
      const ea = a === 0 ? 0.04 : 0, eb = b === p.largo ? 0.04 : 0, c = (a - ea + b + eb) / 2, w = b - a + ea + eb; m.suma('piedra', caja(p, c, -1.3, w, 2.02, 0.1), ZOCALO);
      const n = Math.max(1, Math.round(w / 1.15)); for (let i = 0; i < n; i++) pon(g, new T.Color(PIEDRA).multiplyScalar(0.92 + 0.14 * azarDe(i, Math.round(a * 7))), p, a - ea + ((i + 0.5) * w) / n, 0.72, w / n - 0.012, 0.15, 0.17);
    }
  }
  for (const v of VANOS) {
    const { p, u, w, h0, h1 } = v, tono = (k: number) => new T.Color(PIEDRA).multiplyScalar(0.9 + 0.2 * azarDe(k, Math.round(u * 13))), chico = v.que === 'altillo', alto_ = chico ? 0.3 : 0.42, sale = 0.035;
    if (chico && p === CALLE) { pon(g, tono(1), p, u, h1, w + 0.3, 0.2, sale); }
    else {
      const n = 5, ancho = w + (chico ? 0.5 : 0.76); // el arco chato: cinco piedras, la del medio un poco más alta
      for (let i = 0; i < n; i++) pon(g, tono(i), p, u - ancho / 2 + ((i + 0.5) * ancho) / n, h1, ancho / n - 0.012, alto_ + (i === 2 ? 0.07 : i === 1 || i === 3 ? 0.035 : 0), sale);
      for (const s of [-1, 1]) { // los dientes: arriba de piedra, más abajo de ladrillo
        const filas = chico ? 1 : Math.floor((h1 - Math.max(h0, 0.9)) / 0.28);
        for (let i = 0; i < filas; i++) { const d = i % 2 ? 0.36 : 0.22, h = h1 - (i + 1) * 0.28, c = [p, u + s * (w / 2 + d / 2), h, d, 0.268, sale] as const; if (i < 2) pon(g, tono(i + 9), ...c); else m.suma('ladrillo', caja(...c), '#8b6553'); }
      }
    }
    // el marco verde, hundido en la pared; lo de adentro lo dibuja cartelesJumbo
    const fondo = -HONDO, M = 0.09, largo = h1 - h0; for (const s of [-1, 1]) pon(g, VERDE, p, u + s * (w / 2 - M / 2), h0, M, largo, 0.1, fondo); for (const h of [h0, h1 - M]) pon(g, VERDE, p, u, h, w, M, 0.1, fondo);
    if (chico) { pon(g, VERDE, p, u, h0, 0.11, largo, 0.09, fondo); for (let i = 1; i < 4; i++) pon(f, VERDE, p, u, h0 + (i * largo) / 4 - 0.02, w, 0.035, 0.06, fondo); for (const s of [-1, 1]) pon(f, VERDE, p, u + (s * w) / 4, h0, 0.035, largo, 0.06, fondo); pon(g, PIEDRA, p, u, h0 - 0.12, w + 0.24, 0.12, 0.13); }
    else { pon(g, VERDE, p, u, 2.7, w, 0.1, 0.11, fondo); for (let i = 1; i < v.panos; i++) pon(f, VERDE, p, u - w / 2 + (i * w) / v.panos, 2.78, 0.04, 0.55, 0.06, fondo); }
    if (v.que === 'entrada') { pon(g, 0x8f8778, p, u, -0.6, w + 0.1, 0.63, 0.32, -0.3); pon(f, VERDE, p, u + 0.36, 0.08, 0.07, 2.1, 0.07, fondo); pon(f, 0xc8cbc8, p, u + 0.26, 0.85, 0.035, 0.7, 0.05, fondo + 0.06); }
    if (v.que === 'puerta') { pon(g, 0x8f8778, p, u, -0.6, w + 0.1, 0.63, 0.42, -0.3); for (const s of [-1, 1]) { pon(g, VERDE, p, u + (s * w) / 4, 0.06, w / 2 - 0.05, 0.92, 0.07, fondo); pon(f, 0x2b4c48, p, u + (s * w) / 4, 0.2, w / 2 - 0.28, 0.6, 0.02, fondo + 0.07); } pon(g, VERDE, p, u, 0.06, 0.1, 2.64, 0.09, fondo); pon(f, 0xb8b29a, p, u + 0.09, 1.1, 0.04, 0.16, 0.06, fondo + 0.08); }
  }

  // ---------- el hastial de la ochava: ménsulas, canto y remate en punta
  for (const s of [-1, 1]) {
    const u = MEDIO + s * (W / 2 - 0.13); pon(g, PIEDRA, CHAFLAN, u, 6.45, 0.42, 0.24, 0.62, -0.5); pon(g, new T.Color(PIEDRA).multiplyScalar(0.88), CHAFLAN, u, 6.27, 0.3, 0.18, 0.54, -0.46);
    const dx = SESGO, dy = TOPE - HOMBRO, l = Math.hypot(dx, dy); g.suma('pintado', new T.BoxGeometry(l + 0.1, 0.12, 0.6).rotateZ(-s * Math.atan2(dy, dx)).translate(MEDIO + s * (W / 2 - SESGO / 2), y + (TOPE + HOMBRO) / 2 + 0.04, -0.2).applyMatrix4(CHAFLAN.en), 0x7d7461);
  }
  pon(g, 0x857b67, CHAFLAN, MEDIO, TOPE, W - 2 * SESGO + 0.3, 0.14, 0.68, -0.54);
  m.suma('piedra', new T.ExtrudeGeometry(new T.Shape([[-1.02, 0], [1.02, 0], [0, 0.52]].map(([a, b]) => new T.Vector2(a, b))), { depth: 0.52, bevelEnabled: false }).translate(MEDIO, y + TOPE + 0.14, -0.47).applyMatrix4(CHAFLAN.en), '#a1937a');
  // detrás, su techito a dos aguas que se mete en el grande
  const k = MEDIO - 0.12, base = HOMBRO - 0.25, cima = TOPE - 0.2, atras = -3.3, q = (u: number, h: number, d: number) => CHAFLAN.punto(MEDIO + u, y + h, d);
  m.suma('ladrillo', caja(CHAFLAN, MEDIO, PARED - 0.6, 2 * k, base - PARED + 0.6, 2.6, -2.95), LADRILLO);
  tri('chapa', CHAPA, [q(k, base, -0.4), q(k, base, atras), q(0, cima, atras), q(k, base, -0.4), q(0, cima, atras), q(0, cima, -0.4), q(-k, base, atras), q(-k, base, -0.4), q(0, cima, -0.4), q(-k, base, atras), q(0, cima, -0.4), q(0, cima, atras)]);

  // ---------- el techo grande: faldones sobre Roca, Elordi y la medianera, y hastial al fondo
  const H = y + PARED + 0.06, c = ANCHO / 2, cumbre = H + c * PEND, zn = -FONDO - 0.3, A: T.Vector3Tuple = [-c, cumbre, -c], B: T.Vector3Tuple = [-c, cumbre, zn], e = 1.38, he = H + e * PEND, C = CORTE;
  const punto = (x: number, z: number, h = H): T.Vector3Tuple => [x, h, z];
  tri('chapa', CHAPA, [punto(0, -C), punto(0, zn), B, punto(0, -C), B, A, punto(0, -C), A, punto(-e, -e, he)]);
  tri('chapa', CHAPA, [punto(-ANCHO, 0), punto(-C, 0), punto(-e, -e, he), punto(-ANCHO, 0), punto(-e, -e, he), A]);
  tri('chapa', CHAPA, [punto(-ANCHO, zn), punto(-ANCHO, 0), A, punto(-ANCHO, zn), A, B]);
  m.suma('ladrillo', new T.ExtrudeGeometry(new T.Shape([[-c, 0], [c, 0], [0, c * PEND - 0.05]].map(([a, b]) => new T.Vector2(a, b))), { depth: 0.35, bevelEnabled: false }).translate(-c, H - 0.02, -FONDO), LADRILLO);
  g.caja('pintado', 0.36, 0.1, FONDO - c + 0.3, -c, cumbre - 0.03, (zn - c) / 2, 0x55646a);
  barra(g, 0x55646a, [-ANCHO, H + 0.03, 0], [-c, cumbre + 0.03, -c], 0.14);
  /** Un tramo de alero, más tendido que el techo: chapa arriba, tablas oscuras abajo y la canaleta en el canto. */
  const VUELO = 0.68, CAE = 0.27;
  const alero = (p: Pared, u0: number, u1: number) => {
    const l = u1 - u0, u = (u0 + u1) / 2, falda = Math.hypot(VUELO, CAE), giro = Math.atan2(CAE, VUELO), losa = (g_: T.BufferGeometry, baja: number) => g_.rotateX(giro).translate(u, PARED + y + 0.04 - CAE / 2 - baja, VUELO / 2).applyMatrix4(p.en);
    m.suma('chapa', losa(new T.BoxGeometry(l, 0.04, falda + 0.06), 0), CHAPA); g.suma('pintado', losa(new T.BoxGeometry(l - 0.02, 0.07, falda), 0.06), FILO);
    pon(g, FILO, p, u, PARED - CAE - 0.12, l + 0.02, 0.15, 0.1, VUELO); for (let i = 0, n = Math.round(l / 1.2); i <= n; i++) palo(p, 0x46585a, [u0 + 0.05 + (i * (l - 0.1)) / n, PARED - 0.13, 0.02], [u0 + 0.05 + (i * (l - 0.1)) / n, PARED - 0.13 - CAE, VUELO], 0.05);
  };
  alero(ROCA, -0.35, ROCA.largo - 0.02); const cortes = [0.02, ...MANSARDAS.flatMap((u) => [u - MEDIA, u + MEDIA]), CALLE.largo + 0.3]; for (let i = 0; i < cortes.length; i += 2) alero(CALLE, cortes[i], cortes[i + 1]);
  // las mansardas: el frente es la misma pared; acá van los costados y el techo
  const pend = (punta - hombro) / MEDIA; for (const u of MANSARDAS) { const z = -CORTE - u; muro('ladrillo', LADRILLO, [-2.3, -0.4, z - MEDIA, z + MEDIA], y + PARED - 0.3, y + hombro); dosAguas([-3.1, -0.05, z - MEDIA, z + MEDIA], 'x', y + hombro, pend, 0.42, 'ladrillo', LADRILLO); }

  // ---------- lo colgado: bajadas, apliques, chapa de la calle, buzón y ménsulas de hierro
  for (const [p, u] of [[ROCA, 0.2], [CALLE, 5.95], [CALLE, 13.35], [CALLE, 20.7]] as [Pared, number][]) { pon(g, VERDE, p, u, -0.5, 0.1, PARED + 0.25, 0.1, 0.17); palo(p, VERDE, [u, PARED - 0.28, 0.22], [u, PARED - 0.36, VUELO], 0.09); pon(f, VERDE, p, u, 2.85, 0.2, 0.09, 0.2, 0.05); }
  for (const [p, u] of APLIQUES) pon(g, 0x1c1f21, p, u, 2.85, 0.15, 0.26, 0.17);
  pon(f, 0x5a3a2c, CALLE, 1.2, 1.45, 0.36, 0.42, 0.14); pon(f, 0x2a1d18, CALLE, 1.2, 1.7, 0.24, 0.05, 0.02, 0.14); pon(f, 0xe9e8e2, CHAFLAN, W - 0.32, 2.05, 0.24, 0.2, 0.02);
  const hierro = (p: Pared, u: number, h: number, largo: number) => { for (const d of [-0.14, 0.14]) { palo(p, 0x2d3030, [u + d, h, 0], [u + d, h + 0.1, largo], 0.05); palo(p, 0x2d3030, [u + d, h - 0.6, 0.02], [u + d, h + 0.05, largo * 0.6], 0.04); } palo(p, 0x2d3030, [u - 0.14, h + 0.1, largo], [u + 0.14, h + 0.1, largo], 0.05); };
  hierro(CHAFLAN, 0.3, 7, 1.25); hierro(CALLE, 6.95, 4.95, 1.1);
  pon(g, 0x2b2321, CHAFLAN, MEDIO, 3.95, 2.5, 1.1, 0.09); for (const h of [3.95, 5.01]) pon(f, 0x171312, CHAFLAN, MEDIO, h, 2.5, 0.05, 0.11); for (let i = 1; i < 7; i++) pon(f, 0x231c1a, CHAFLAN, MEDIO, 3.95 + i * 0.157, 2.42, 0.012, 0.094);

  // ---------- lo de la vereda: el metegol, el arenero naranja y el poste de caño con su tocón
  const metegol = (p: Pared, u: number, d: number) => {
    const h = suelo(p.punto(u, 0, d)[0], p.punto(u, 0, d)[2]) + 0.17 - y; for (const a of [-0.55, 0.55]) for (const b of [-0.28, 0.28]) pon(g, 0xe4e5e2, p, u + a, h, 0.07, 0.8, 0.07, d + b - 0.035);
    pon(g, 0xf0f0ec, p, u, h + 0.72, 1.3, 0.2, 0.74, d - 0.37); pon(g, 0x3f8f55, p, u, h + 0.9, 1.16, 0.03, 0.6, d - 0.3);
    for (let i = 0; i < 6; i++) { const a = u - 0.5 + i * 0.2; pon(f, 0xb9bcbd, p, a, h + 0.97, 0.025, 0.025, 1.1, d - 0.55); for (const b of [-0.18, 0, 0.18]) pon(f, i % 2 ? 0xc8323a : 0x2f62b0, p, a, h + 0.92, 0.05, 0.12, 0.04, d + b); pon(f, 0x26282a, p, a, h + 0.955, 0.04, 0.05, 0.1, d + (i % 2 ? 0.5 : -0.6)); }
  };
  metegol(CHAFLAN, 3.55, 0.75);
  { const h = suelo(0.7, -5) + 0.17 - y, u = 2.5, d = 0.75; for (const s of [-1, 1]) { pon(g, 0xe9641f, CALLE, u, h, 1.7, 0.34, 0.06, d + s * 0.42 - 0.03); pon(g, 0xe9641f, CALLE, u + s * 0.85, h, 0.06, 0.34, 0.9, d - 0.45); } pon(g, 0xd9582a, CALLE, u, h, 1.7, 0.07, 0.84, d - 0.42); TONOS.forEach((t, i) => pon(f, t, CALLE, u - 0.62 + i * 0.2, h + 0.07, 0.17, 0.16 + 0.12 * (i % 3), 0.17, d - 0.25 + 0.3 * azarDe(i, 5))); }
  { const x = -5.1, z = 1.72, h = suelo(x, z) + 0.15; g.suma('pintado', new T.CylinderGeometry(0.06, 0.085, 6.6, 8).translate(x, h + 3.3, z), 0x8b9468); g.suma('pintado', new T.CylinderGeometry(0.085, 0.085, 2.6, 8).translate(x, h + 1.3, z), 0x828a62); f.caja('pintado', 0.5, 0.05, 0.05, x, h + 6.35, z, 0x555a50); f.caja('pintado', 0.2, 0.3, 0.19, x, h + 1.3, z, 0xe9e8e2); g.suma('pintado', new T.CylinderGeometry(0.11, 0.13, 0.75, 7).translate(x + 0.45, h + 0.37, z), 0x6d5a44); }

  const p = new Piezas(); vereda(f, p, suelo);
  return { gruesa: g, fina: f, piso: p, fotos: m, y };
}

/** Los dos árboles de Elordi, desde la punta del lote. El primero lo puso el usuario con el editor (ediciones.json); el otro está en plantados.ts. */
export const TRONCOS: P[] = [[3.68, -6.42], [3.75, -17.8]];
/** El cordón de la esquina: un cuarto de círculo. */
const CENTRO: P = [-0.35, -2.7], RADIO = 4.75, SUBE = 0.17;
function vereda(f: Piezas, p: Piezas, suelo: Suelo) {
  const pano = (x0: number, x1: number, z0: number, z1: number): Pano => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], BASE = [0x827e77, 0x787570], tono = (a: number, b: number) => new T.Color(BASE[(a + b) % 2]).multiplyScalar(0.92 + 0.16 * azarDe(a * 5 + 1, b * 3 + 2)).getHex();
  /** Baldosones grises con su junta. */
  const bloque = (a: number, b: number, c: number, d: number) => { const nx = Math.max(1, Math.round((b - a) / 0.78)), nz = Math.max(1, Math.round((d - c) / 0.78)), w = (b - a) / nx, l = (d - c) / nz; tendido(p, 0x4d4b49, suelo, pano(a, b, c, d), SUBE - 0.006, 1.6); for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) tendido(p, tono(i, k), suelo, pano(a + i * w + 0.012, a + (i + 1) * w - 0.012, c + k * l + 0.012, c + (k + 1) * l - 0.012), SUBE, 2); };
  const [cx, cz] = CENTRO, borde = cx + RADIO; bloque(0, borde, -FONDO, cz); bloque(-ANCHO, cx, 0, cz + RADIO);
  const baja: Suelo = (x, z) => { const r = x > cx - 0.01 && z > cz - 0.01 ? Math.hypot(x - cx, z - cz) : 0; return suelo(x, z) - 0.15 + Math.min(0.15, Math.max(0.03, 0.03 + (RADIO - r) * 0.1)); };
  const polar = (r: number, a: number): P => [cx + r * Math.cos(a), cz + r * Math.sin(a)];
  for (let r = 0; r < 6; r++) { const q0 = Math.max(0.01, (r * RADIO) / 6), q1 = ((r + 1) * RADIO) / 6, n = 2 + r; for (let i = 0; i < n; i++) { const a = (i * Math.PI) / 2 / n, b = ((i + 1) * Math.PI) / 2 / n; tendido(p, tono(i, r), baja, [polar(q0, a), polar(q1, a), polar(q1, b), polar(q0, b)], SUBE, 0.8); } }
  for (const [x, z] of TRONCOS) { // el cuadrado de tierra de cada árbol
    tendido(p, 0x9b968c, suelo, pano(x - 0.62, x + 0.58, z - 0.6, z + 0.6), SUBE + 0.012, 2); tendido(p, 0x5a4a38, suelo, pano(x - 0.52, x + 0.48, z - 0.5, z + 0.5), SUBE + 0.024, 2);
    for (let i = 0; i < 9; i++) f.suma('pintado', new T.ConeGeometry(0.05, 0.16, 4).translate(x - 0.45 + 0.9 * azarDe(i, 3), suelo(x, z) + SUBE + 0.09, z - 0.45 + 0.9 * azarDe(i, 8)), i % 2 ? 0x6d8440 : 0x5b7438);
  }
}

/** Láminas pegadas a una pared. `luz`: cuánto brillan de noche, con las luces del pueblo. */
export function laminas(g: T.Group, y: number) {
  return (p: Pared, u: number, h: number, w: number, alto_: number, d: number, luz: number, px: number, dibuja: (c: CanvasRenderingContext2D, w: number, h: number) => void) => {
    const l = document.createElement('canvas'); l.width = px; l.height = Math.round((px * alto_) / w); const c = l.getContext('2d')!; c.textAlign = 'center'; c.textBaseline = 'middle'; dibuja(c, l.width, l.height);
    const map = new T.CanvasTexture(l); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    const mat = new T.MeshLambertMaterial({ map, transparent: true, alphaTest: 0.3, ...(luz ? { emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0 } : {}) }), q = new T.Mesh(new T.PlaneGeometry(w, alto_).translate(u, y + h + alto_ / 2, d).applyMatrix4(p.en), mat);
    if (luz) q.onBeforeRender = () => { mat.emissiveIntensity = luz * HORA_U.horaCielo.value.z; }; g.add(q);
  };
}
/** De noche, los apliques bañan la pared: centro de cada mancha, su alto y su medida. */
export function banar(g: T.Group, y: number, donde: [Pared, number][], h = 2.98, ancho = 0.85, alto = 3.6) {
  const l = document.createElement('canvas'); l.width = 32; l.height = 128; const c = l.getContext('2d')!, im = c.createImageData(32, 128);
  for (let j = 0; j < 128; j++) for (let i = 0; i < 32; i++) { const v = Math.abs(j - 63.5) / 63.5, a = Math.abs(i - 15.5) / 15.5 / (0.3 + 0.7 * v), q = Math.max(0, 1 - a * a) * (1 - v) ** 1.3; im.data.set([255 * q, 176 * q, 92 * q, 255], (j * 32 + i) * 4); }
  c.putImageData(im, 0, 0); const map = new T.CanvasTexture(l); map.colorSpace = T.SRGBColorSpace; const luz = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0 });
  for (const [p, u] of donde) { const q = new T.Mesh(new T.PlaneGeometry(ancho, alto).translate(u, y + h, 0.045).applyMatrix4(p.en), luz); q.onBeforeRender = () => { luz.opacity = 0.75 * HORA_U.horaCielo.value.z; }; g.add(q); }
}

/** Vidrieras, carteles y las luces de noche. Todo en letras comunes: ni el logo ni las marcas de lo que venden. */
export function cartelesJumbo(y: number): T.Group {
  const g = new T.Group();
  const hoja = laminas(g, y);
  const letras = (c: CanvasRenderingContext2D, t: string, x: number, h: number, alto_: number, ancho: number, tipo = '700 # Arial, sans-serif') => { c.font = tipo.replace('#', `${alto_}px`); c.fillText(t, x, h, ancho); };
  VANOS.forEach((v, n) => hoja(v.p, v.u, v.h0, v.w, v.h1 - v.h0, -HONDO + 0.03, 0.75, v.que === 'altillo' ? 128 : 512, (c, w, h) => {
    const k = w / v.w, en = (alto_: number) => h - (alto_ - v.h0) * k, az = (i: number, j: number) => azarDe(i + n * 31, j), color = (i: number) => TONOS[((i % 7) + 7) % 7];
    c.fillStyle = '#241c1a'; c.fillRect(0, 0, w, h);
    const damero = (cols: number, filas: number, y0: number, y1: number) => { for (let i = 0; i < cols; i++) for (let j = 0; j < filas; j++) { c.fillStyle = color(Math.floor(az(i, j + 3) * 7)); c.fillRect((i * w) / cols, y0 + ((y1 - y0) * j) / filas, w / cols, (y1 - y0) / filas); } };
    if (v.que === 'altillo') return damero(4, 4, 0, h);
    if (v.que === 'entrada') { [[0, 0.44, 1], [0.44, 0.57, 2], [0.57, 1, 0]].forEach(([a, b, i]) => { c.fillStyle = TONOS[i]; c.fillRect(a * w, 0, (b - a) * w, en(2.7)); }); } else for (let i = 0; i < v.panos; i++) { c.fillStyle = color(i + n * 2); c.fillRect((i * w) / v.panos, 0, w / v.panos + 1, en(2.7)); }
    if (v.que === 'puerta') { damero(4, 4, en(2.7), en(0.95)); c.fillStyle = ROJO; c.fillRect(0, 0, w, en(2.7)); c.fillStyle = '#fff'; letras(c, v.texto, w / 2, en(3.03), 0.2 * k, w * 0.8); return; }
    // la mercadería: estantes con cajas, y lo más grande abajo
    const piso = Math.max(v.h0, 0.05), luz = c.createLinearGradient(0, en(2.2), 0, en(piso)); luz.addColorStop(0, '#6b5138'); luz.addColorStop(1, '#2d2220'); c.fillStyle = luz; c.fillRect(0, en(2.2), w, h);
    for (let e = 0, a = piso + 0.06; a < 2.02; e++) { const paso = e ? 0.3 : 0.46; for (let x = 0.09, i = 0; x < v.w - 0.12; i++) { const an = 0.08 + 0.16 * az(i, e * 5 + 1) * (e ? 1 : 1.5), al = paso * (0.45 + 0.45 * az(i, e * 5 + 2)); c.fillStyle = ['#f1ece0', '#2f5fae', ...TONOS][Math.floor(az(i, e * 5 + 3) * 9)]; if (az(i, e + 40) < 0.2) { c.beginPath(); c.arc((x + an / 2) * k, en(a + an / 2), (an / 2) * k, 0, 7); c.fill(); } else { c.fillRect(x * k, en(a + al), an * k, al * k); c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect((x + an * 0.2) * k, en(a + al * 0.72), an * 0.6 * k, al * 0.16 * k); } x += an + 0.02; } c.fillStyle = '#8a7358'; c.fillRect(0, en(a), w, 0.025 * k); a += paso + 0.03; }
    if (v.que === 'entrada') { c.save(); c.translate(w * 0.4, en(1.05)); c.rotate(-Math.PI / 2); c.strokeStyle = '#efeee9'; c.lineWidth = 5; c.font = `800 ${0.42 * k}px Georgia, serif`; c.strokeText('JUMBO', 0, 0, 1.6 * k); c.restore(); for (let i = 0; i < 6; i++) { c.fillStyle = i % 3 ? '#eef0ec' : '#8fd0e6'; c.fillRect(w * 0.79, en(2 - i * 0.29), 0.17 * k, 0.21 * k); } }
    c.fillStyle = ROJO; c.fillRect(0, en(2.7), w, 0.48 * k); c.fillStyle = '#fff'; letras(c, v.texto, w / 2, en(2.46), (v.que === 'entrada' ? 0.15 : 0.25) * k, w * 0.8, v.que === 'entrada' ? undefined : 'italic 600 # Georgia, serif');
    const brillo = c.createLinearGradient(0, h, w, 0); brillo.addColorStop(0.35, 'rgba(210,230,240,0)'); brillo.addColorStop(0.5, 'rgba(210,230,240,.16)'); brillo.addColorStop(0.62, 'rgba(210,230,240,0)'); c.fillStyle = brillo; c.fillRect(0, 0, w, h);
  }));
  // el cartel de la ochava, el de tóner y la chapa de la calle
  hoja(CHAFLAN, MEDIO, 4, 2.4, 1, 0.115, 0.9, 1024, (c, w, h) => { c.fillStyle = '#f3f2ee'; letras(c, 'JUMBO', w * 0.5, h * 0.42, h * 0.5, w * 0.82, '900 # Georgia, serif'); letras(c, 'Express', w * 0.66, h * 0.79, h * 0.3, w * 0.5, 'italic 700 # Georgia, serif'); c.fillStyle = '#e23a3f'; c.beginPath(); c.arc(w * 0.155, h * 0.17, h * 0.11, 0, 7); c.fill(); });
  hoja(CHAFLAN, 0.58, 0.98, 0.98, 2.3, 0.06, 0, 384, (c, w, h) => {
    c.fillStyle = '#e9edf1'; c.fillRect(0, 0, w, h); [['#2b9fd0', 0.12], ['#d9408f', 0.42], ['#f0cf2e', 0.76]].forEach(([t, x], i) => { c.fillStyle = t as string; for (let j = 0; j < 7; j++) { c.beginPath(); c.arc(w * ((x as number) + 0.3 * (azarDe(i, j) - 0.4)), h * (0.03 + 0.2 * azarDe(j, i + 5)), w * 0.13, 0, 7); c.fill(); } });
    for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? '#2f62b0' : '#26303c'; c.fillRect(w * (0.1 + i * 0.21), h * (0.29 + j * 0.085), w * 0.16, h * 0.055); }
    c.fillStyle = '#c92f3a'; ['TÓNERS', 'CARTUCHOS', 'Y TINTAS'].forEach((t, i) => letras(c, t, w / 2, h * (0.59 + i * 0.05), h * 0.045, w * 0.86, '800 # Arial, sans-serif')); c.fillStyle = '#24477e'; letras(c, 'JUMBO EXPRESS', w / 2, h * 0.9, h * 0.035, w * 0.7, '800 # Georgia, serif');
  });
  hoja(ROCA, 5.05, 3.65, 0.62, 0.36, 0.03, 0, 256, (c, w, h) => { c.fillStyle = '#27458c'; c.fillRect(0, 0, w, h); c.strokeStyle = c.fillStyle = '#eef0f4'; c.lineWidth = 4; c.strokeRect(7, 7, w - 14, h - 14); letras(c, 'GRAL. ROCA', w / 2, h * 0.52, h * 0.3, w * 0.82); });
  banar(g, y, APLIQUES);
  return g;
}
