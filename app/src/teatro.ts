import * as T from 'three';
import { tendido, type Pano } from './hospital';
import { maqueta } from './maqueta';
import type { Fotos } from './maqueta';
import { Piezas } from './piezas';
import type { Lugar, Obra, Suelo } from './singulares';
import { azarDe } from './suelos';

// Teatro San José, Capitán Drury 754: galpón de tablas barnizadas con las aberturas blancas y un techo desparejo (el agua izquierda baja mucho más
// que la derecha), el jardín con el camino a la puerta, dos faroles y la casita de madera de informes. Sale de una captura de calle, solo mirada: el ancho,
// las alturas, el retiro del frente y los costados son estimados. Origen en el medio del frente de OpenStreetMap (815953971): x corre a la derecha del que
// mira desde Drury, z negativa es hacia adentro. El cordón está cerca de z = 7,8.
export const TEATRO: Lugar = { en: [176.65, 112.63], frente: 68.7 };
const X0 = -6.7, X1 = 6.8, FRENTE = -5, FONDO = -30;
export const PLANTA: [number, number][] = [[X0, FONDO], [X0, FRENTE], [X1, FRENTE], [X1, FONDO]];
/** La puerta: centro y ancho, en el frente. */
export const PUERTA = { x: 2, ancho: 2.3 };
/** Lo pavimentado y el jardín: ahí no crece el pasto del mapa. */
export const PISOS_TEATRO: Pano[] = [[[-7.7, FRENTE], [15, FRENTE], [15, 7.7], [-7.7, 7.7]]];

const TABLA = '#8d5b3b', JUNTA = 0x66402a, BLANCO = 0xecebe4, MADERA = 0x8a5430, MIEL = '#a87c4e', VIDRIO = 0x2f3f49, TEJA = '#6d5f52', CHAPA = '#565a5e';
const CUMBRE = 7.6, ALERO_IZQ = 2.75, ALERO_DER = 4.4, EJE = PUERTA.x;

export function teatro(suelo: Suelo): Obra & { fotos: Fotos; piso: Piezas; y: number } {
  const { g, f, m, piso, pega, barra, vano, tri } = maqueta(suelo, { marco: BLANCO, vidrio: VIDRIO });
  const y = piso([X0, X1, FRENTE - 3, FRENTE]) - 0.05;
  /** Altura del techo sobre la pared, a lo largo del frente. */
  const techoEn = (x: number) => (x < EJE ? ALERO_IZQ + ((x - X0) / (EJE - X0)) * (CUMBRE - ALERO_IZQ) : CUMBRE - ((x - EJE) / (X1 - EJE)) * (CUMBRE - ALERO_DER));

  // ---------- el cuerpo: el perfil del frente, extruido hasta el fondo
  const perfil = new T.Shape([[X0, -1], [X1, -1], [X1, ALERO_DER], [EJE, CUMBRE], [X0, ALERO_IZQ]].map(([a, b]) => new T.Vector2(a, b)));
  m.suma('revoque', new T.ExtrudeGeometry(perfil, { depth: FRENTE - FONDO, bevelEnabled: false }).translate(0, y, FONDO), TABLA);
  // las juntas de las tablas, acostadas: en el frente y en los dos costados
  for (let h = 0.3; h < CUMBRE - 0.15; h += 0.22) {
    const a = h <= ALERO_IZQ ? X0 : X0 + ((h - ALERO_IZQ) / (CUMBRE - ALERO_IZQ)) * (EJE - X0), b = h <= ALERO_DER ? X1 : EJE + ((CUMBRE - h) / (CUMBRE - ALERO_DER)) * (X1 - EJE);
    pega(f, JUNTA, 's', FRENTE, (a + b) / 2, y + h, b - a, 0.022, 0.012);
    if (h < ALERO_IZQ) pega(f, JUNTA, 'o', X0, (FRENTE + FONDO) / 2, y + h, FRENTE - FONDO, 0.022, 0.012);
    if (h < ALERO_DER) pega(f, JUNTA, 'e', X1, (FRENTE + FONDO) / 2, y + h, FRENTE - FONDO, 0.022, 0.012);
  }
  for (const x of [X0 + 0.04, X1 - 0.04]) pega(g, BLANCO, 's', FRENTE, x, y - 0.1, 0.12, techoEn(x), 0.05);

  // ---------- el techo: dos faldas de chapa con la tabla del borde
  const za = FRENTE + 0.55, zb = FONDO - 0.4;
  for (const [x0, h0] of [[X0 - 0.55, ALERO_IZQ - 0.55 * ((CUMBRE - ALERO_IZQ) / (EJE - X0))], [X1 + 0.55, ALERO_DER - 0.55 * ((CUMBRE - ALERO_DER) / (X1 - EJE))]]) {
    const a: T.Vector3Tuple = [x0, y + h0 + 0.14, za], b: T.Vector3Tuple = [EJE, y + CUMBRE + 0.14, za], c: T.Vector3Tuple = [EJE, y + CUMBRE + 0.14, zb], d: T.Vector3Tuple = [x0, y + h0 + 0.14, zb];
    tri('chapa', CHAPA, x0 < EJE ? [a, b, c, a, c, d] : [b, a, d, b, d, c]);
    tri('revoque', TABLA, (x0 < EJE ? [a, c, b, a, d, c] : [b, d, a, b, c, d]).map(([p, q, r]) => [p, q - 0.09, r] as T.Vector3Tuple));
    barra(g, 0xa9713f, [x0, y + h0 + 0.02, za], [EJE, y + CUMBRE + 0.02, za], 0.22);
    barra(g, 0x8a5a33, [x0, y + h0 + 0.04, za], [x0, y + h0 + 0.04, zb], 0.16);
  }
  barra(g, 0x3a3d41, [EJE, y + CUMBRE + 0.2, za], [EJE, y + CUMBRE + 0.2, zb], 0.16);

  // ---------- la puerta: dos hojas de madera (una abierta), banderola de cuatro vidrios y marco blanco
  const d = PUERTA.x, media = PUERTA.ancho / 2;
  pega(g, BLANCO, 's', FRENTE, d, y - 0.02, PUERTA.ancho + 0.28, 3.6, 0.05);
  pega(g, 0x14100d, 's', FRENTE, d, y, PUERTA.ancho, 2.4, 0.02, 0.05);
  for (const s of [-1, 1]) {
    const u = d + s * media * (s < 0 ? 0.5 : 0.72), w = media * (s < 0 ? 1 : 0.56);
    pega(g, MADERA, 's', FRENTE, u, y, w - 0.03, 2.38, 0.05, 0.07);
    for (const [h, a] of [[0.18, 0.8], [1.15, 1.05]]) pega(f, 0x6b3d20, 's', FRENTE, u, y + h, w - 0.3, a, 0.02, 0.12);
    pega(f, 0xd5c48a, 's', FRENTE, u - s * (w / 2 - 0.12), y + 1.12, 0.05, 0.14, 0.03, 0.14);
  }
  pega(g, 0x4a2b18, 's', FRENTE, d, y + 2.55, PUERTA.ancho, 0.82, 0.03, 0.05); pega(g, VIDRIO, 's', FRENTE, d, y + 2.75, PUERTA.ancho - 0.2, 0.46, 0.02, 0.08);
  for (let i = -1; i <= 1; i++) pega(f, BLANCO, 's', FRENTE, d + i * 0.52, y + 2.75, 0.05, 0.46, 0.03, 0.1);

  // la ventana doble del hastial
  vano('s', FRENTE, d, y + 5.05, 1.6, 1.15, 2); pega(g, BLANCO, 's', FRENTE, d, y + 5.05, 0.16, 1.15, 0.05, 0.07);
  // la puerta chica de la izquierda, las dos vitrinas, el tablero amarillo y la lámpara
  pega(g, BLANCO, 's', FRENTE, -3.8, y - 0.02, 1.32, 2.42, 0.04); pega(g, MADERA, 's', FRENTE, -3.8, y, 1.06, 2.28, 0.07); pega(g, VIDRIO, 's', FRENTE, -3.8, y + 1.1, 0.62, 0.92, 0.02, 0.07);
  pega(f, BLANCO, 's', FRENTE, -3.8, y + 1.25, 0.34, 0.48, 0.02, 0.1);
  for (const u of [-2.55, -1.95]) { pega(g, 0x1c1d20, 's', FRENTE, u, y + 1.45, 0.52, 0.68, 0.08); pega(f, 0xf1efe6, 's', FRENTE, u, y + 1.53, 0.4, 0.52, 0.02, 0.08); }
  pega(g, 0x6b4a26, 's', FRENTE, -5.55, y + 1.32, 1.24, 0.86, 0.05); pega(g, 0xc99c3f, 's', FRENTE, -5.55, y + 1.39, 1.1, 0.72, 0.03, 0.05);
  pega(g, BLANCO, 's', FRENTE, 4.55, y + 3, 0.3, 0.22, 0.14);
  // el tablero del nombre (las letras van en cartelesTeatro)
  pega(g, 0x6b4a26, 's', FRENTE, d, y + 3.78, 2.9, 0.74, 0.07);

  // ventanas de los costados
  for (let z = FRENTE - 3.4; z > FONDO + 1.5; z -= 4.6) { vano('o', X0, z, y + 0.95, 1, 1.35, 2); vano('e', X1, z, y + 0.95, 1, 1.5, 2); }

  const lajas = new Piezas();
  jardin(g, f, lajas, suelo);
  casita(g, f, m, 10.6, -0.4, suelo(10.6, -0.4) + 0.17);
  return { gruesa: g, fina: f, piso: lajas, fotos: m, y };
}

/** Vereda de lajas grises, camino a la puerta, césped, arbustos, faroles y la talla. */
function jardin(g: Piezas, f: Piezas, p: Piezas, suelo: Suelo) {
  const rect = (x0: number, x1: number, z0: number, z1: number): Pano => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], SUBE = 0.17;
  const lajas = (x0: number, x1: number, z0: number, z1: number, color: number, lado: number, sube: number) => {
    tendido(p, 0x55585a, suelo, rect(x0, x1, z0, z1), sube - 0.008, 1.5);
    const nu = Math.max(1, Math.round((x1 - x0) / lado)), nv = Math.max(1, Math.round((z1 - z0) / lado)), a = (x1 - x0) / nu, b = (z1 - z0) / nv;
    for (let i = 0; i < nu; i++) for (let k = 0; k < nv; k++) tendido(p, new T.Color(color).multiplyScalar(0.9 + 0.18 * azarDe(i * 7 + Math.round(x0 * 3), k * 3 + Math.round(z0))).getHex(), suelo, rect(x0 + i * a + 0.009, x0 + (i + 1) * a - 0.009, z0 + k * b + 0.009, z0 + (k + 1) * b - 0.009), sube, 1.5);
  };
  // la vereda hasta el cordón, con el cuadrado de tierra del rosal
  lajas(-7.7, 1.9, 3, 7.7, 0x8b8e90, 0.55, SUBE); lajas(3.3, 15, 3, 7.7, 0x8b8e90, 0.55, SUBE); lajas(1.9, 3.3, 3, 5.6, 0x8b8e90, 0.55, SUBE);
  tendido(p, 0x54503a, suelo, rect(1.9, 3.3, 5.6, 7.7), SUBE - 0.02, 1);
  // el camino: se ensancha hacia la calle
  tendido(p, 0x8d8f8e, suelo, [[0.6, FRENTE], [3.4, FRENTE], [5, 3], [1.1, 3]], SUBE + 0.012, 1);
  const pasto = (x0: number, x1: number) => {
    tendido(p, 0x567a32, suelo, rect(x0, x1, FRENTE, 3), SUBE, 1.5);
    for (let i = 0, n = Math.round((x1 - x0) * 8 * 4); i < n; i++) { const x = x0 + (x1 - x0) * azarDe(i, Math.round(x0 * 9) + 1), z = FRENTE + 8 * azarDe(i + 7, 3), h = suelo(x, z) + SUBE; if (x > 0.4 && x < 5.2) continue; for (let k = 0; k < 3; k++) f.suma('pintado', new T.ConeGeometry(0.012, 0.07 + 0.06 * azarDe(i, k + 9), 3).translate(0, 0.045, 0).rotateZ((k - 1) * 0.55).rotateY(azarDe(i, 2) * 6.3).translate(x, h, z), [0x6f9438, 0x7ca241, 0x658a33, 0x9a8a45][i % 4]); }
  };
  pasto(-7.7, 0.7); pasto(4.9, 15);
  // hojas caídas
  for (let i = 0; i < 260; i++) { const x = -7.5 + 22 * azarDe(i, 31), z = -4.8 + 12 * azarDe(i, 57); f.caja('pintado', 0.09, 0.012, 0.07, x, suelo(x, z) + SUBE + 0.015, z, [0xb98a32, 0x8d6a2c, 0xc7a640][i % 3]); }

  const arbusto = (x: number, z: number, r: number, color: number, flores?: number) => {
    const h = suelo(x, z) + SUBE;
    for (let i = 0; i < 6; i++) { const a = i * 1.1, k = i ? 0.55 : 0; g.suma('pintado', new T.IcosahedronGeometry(r * (i ? 0.62 : 0.9), 1).translate(x + Math.cos(a) * r * k, h + r * (0.7 + 0.3 * azarDe(i, Math.round(x * 5))), z + Math.sin(a) * r * k), new T.Color(color).multiplyScalar(i % 2 ? 1 : 0.82).getHex()); }
    if (flores) for (let i = 0; i < 22; i++) f.suma('pintado', new T.IcosahedronGeometry(0.055, 0).translate(x + (azarDe(i, 1) - 0.5) * r * 2, h + r * (0.6 + 1.3 * azarDe(i, 2)), z + (azarDe(i, 3) - 0.5) * r * 2), flores);
  };
  for (const [x, z, r] of [[-0.1, -4.4, 0.55], [-1.1, -4.3, 0.5], [-5.4, -4.4, 0.35], [-0.6, 1.9, 0.5], [0.2, 0.6, 0.4], [5.6, -0.4, 0.45], [6.5, 0.8, 0.5], [5.9, 1.9, 0.35]]) arbusto(x, z, r, 0x41602f);
  arbusto(4.4, -4.3, 0.5, 0x5b7a3a); arbusto(-6.6, 0.4, 0.75, 0x7d8a72); arbusto(-6.9, -1.6, 0.6, 0x46622f, 0xd98a9a); arbusto(2.6, 6.6, 0.4, 0x3f5c2c, 0xc94a55);
  // el banco largo de tronco, a la izquierda
  g.caja('pintado', 3.4, 0.14, 0.34, -3.9, suelo(-3.9, -0.2) + SUBE + 0.34, -0.2, 0x8c6a48); for (const x of [-5.3, -2.5]) g.caja('pintado', 0.2, 0.34, 0.3, x, suelo(x, -0.2) + SUBE, -0.2, 0x5a4030);
  // el poste de hierro junto al banco
  g.caja('pintado', 0.11, 3.4, 0.11, -0.9, suelo(-0.9, 1) + SUBE, 1, 0x33261e);
  // los dos faroles azulados, a los lados del camino
  for (const x of [0.7, 6]) {
    const z = 2.7, h = suelo(x, z) + SUBE, pieza = (geo: T.BufferGeometry, alto: number, color = 0x33465c) => g.suma('pintado', geo.translate(x, h + alto, z), color);
    pieza(new T.CylinderGeometry(0.24, 0.27, 0.14, 10), 0.07, 0x9a9a94); pieza(new T.CylinderGeometry(0.09, 0.17, 0.55, 10), 0.4); pieza(new T.CylinderGeometry(0.055, 0.075, 2.85, 8), 2.05);
    pieza(new T.CylinderGeometry(0.17, 0.1, 0.34, 6), 3.62, 0xd9d2b4); pieza(new T.ConeGeometry(0.26, 0.2, 6), 3.89); pieza(new T.SphereGeometry(0.05, 8, 6), 4.02); g.luz(x, h + 3.62, z, 7);
  }
  // la talla de madera de la izquierda
  { const x = -7.2, z = 1.4, h = suelo(x, z) + SUBE; g.suma('pintado', new T.CylinderGeometry(0.22, 0.3, 1.1, 9).translate(x, h + 0.55, z), 0x7d5536); g.suma('pintado', new T.IcosahedronGeometry(0.34, 1).scale(1, 1.15, 0.9).translate(x, h + 1.4, z), 0x8a603c); g.suma('pintado', new T.IcosahedronGeometry(0.23, 1).translate(x + 0.04, h + 1.95, z + 0.05), 0x946a44); }
}

/** La casita de informes: ocho lados, ventanas de paños blancos, alero de tejuela y una linterna arriba. */
function casita(g: Piezas, f: Piezas, m: Fotos, x: number, z: number, h: number) {
  const K = 1 / Math.cos(Math.PI / 8);
  const prisma = (que: string, color: string, r0: number, r1: number, y0: number, y1: number) => m.suma(que, new T.CylinderGeometry(r1 * K, r0 * K, y1 - y0, 8).rotateY(Math.PI / 8).translate(x, h + (y0 + y1) / 2, z), color);
  const caras = (r: number, y0: number, alto: number, salta = -1) => {
    const cara = 2 * r * Math.tan(Math.PI / 8);
    for (let i = 0; i < 8; i++) {
      if (i === salta) continue;
      const pon = (p: Piezas, color: number, w: number, a: number, u: number, v: number, sale: number) => p.suma('pintado', new T.BoxGeometry(w, a, 0.04).translate(u, v + a / 2, r + sale).rotateY((i * Math.PI) / 4).translate(x, h, z), color);
      pon(g, BLANCO, cara * 0.8, alto, 0, y0, 0.01); pon(g, VIDRIO, cara * 0.7, alto - 0.12, 0, y0 + 0.06, 0.02);
      for (const u of [-0.12, 0.12]) pon(f, BLANCO, 0.04, alto - 0.1, u * cara, y0 + 0.05, 0.04);
      for (const k of [1, 2]) pon(f, BLANCO, cara * 0.72, 0.04, 0, y0 + (alto * k) / 3, 0.04);
    }
  };
  prisma('revoque', MIEL, 1.75, 1.75, -0.2, 2.35); caras(1.75, 0.98, 1.1, 1);
  // tablas en cruz en el zócalo y las esquinas
  for (let i = 0; i < 8; i++) {
    const cara = 2 * 1.75 * Math.tan(Math.PI / 8), gira = (geo: T.BufferGeometry) => geo.rotateY((i * Math.PI) / 4).translate(x, h, z);
    for (const s of [-1, 1]) f.suma('pintado', gira(new T.BoxGeometry(Math.hypot(cara, 0.75), 0.07, 0.04).rotateZ(s * Math.atan2(0.75, cara)).translate(0, 0.46, 1.77)), 0x7a5230);
    g.suma('pintado', gira(new T.BoxGeometry(cara + 0.02, 0.1, 0.07).translate(0, 0.9, 1.76)), 0x7a5230);
    g.suma('pintado', gira(new T.BoxGeometry(0.11, 2.35, 0.11).translate(cara / 2, 1.17, 1.75)), 0x8a6036);
  }
  // la puerta, en la cara de adelante a la derecha
  { const gira = (geo: T.BufferGeometry) => geo.rotateY(Math.PI / 4).translate(x, h, z); g.suma('pintado', gira(new T.BoxGeometry(0.98, 2.1, 0.06).translate(0, 1.05, 1.77)), 0x6a3b22); g.suma('pintado', gira(new T.BoxGeometry(0.7, 0.95, 0.04).translate(0, 1.5, 1.81)), BLANCO); g.suma('pintado', gira(new T.BoxGeometry(0.6, 0.85, 0.04).translate(0, 1.5, 1.83)), VIDRIO); }
  prisma('tejuela', TEJA, 2.45, 1.05, 2.35, 3.15);
  prisma('revoque', MIEL, 1, 1, 3.05, 4.1); caras(1, 3.22, 0.76);
  prisma('tejuela', TEJA, 1.4, 0.05, 4.1, 5.05);
}

/** El nombre, en letras comunes sobre la tabla. */
export function cartelesTeatro(y: number): T.Group {
  const g = new T.Group(), l = document.createElement('canvas'); l.width = 640; l.height = 148;
  const c = l.getContext('2d')!; c.fillStyle = '#c4924f'; c.fillRect(0, 0, 640, 148); c.strokeStyle = '#6b4a26'; c.lineWidth = 6; c.strokeRect(8, 8, 624, 132);
  c.fillStyle = '#2b1a0c'; c.font = '800 76px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Teatro San José', 320, 78, 590);
  const map = new T.CanvasTexture(l); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
  const q = new T.Mesh(new T.PlaneGeometry(2.76, 0.64), new T.MeshLambertMaterial({ map })); q.position.set(PUERTA.x, y + 4.15, FRENTE + 0.082); g.add(q);
  return g;
}
