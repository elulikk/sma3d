import * as T from 'three';
import { ADORNOS } from './adornos';
import { tendido, type Pano } from './hospital';
import { maqueta } from './maqueta';
import type { Fotos } from './maqueta';
import { Piezas } from './piezas';
import type { Lugar, Obra, Suelo } from './singulares';
import { azarDe } from './suelos';

// Spirit Patagonia, la esquina de San Martín y Elordi: revoque blanco, zócalo y marcos de piedra, techo de chapa oscura y la entrada en la ochava bajo un hastial de
// madera. La planta es la de OpenStreetMap (836634351) con la ochava un poco más ancha, como se ve en las fotos del usuario; las medidas y el fondo son estimados.
// x corre hacia la derecha del que mira el frente de la izquierda, z es negativa hacia adentro del lote.
type P = [number, number];
export const SPIRIT: Lugar = { en: [438, 158], frente: 157 };
/** La ochava, de la punta izquierda a la derecha. */
export const OCHAVA: [P, P] = [[-10.8, -6.9], [-7.05, -10.6]];
export const PLANTA: P[] = [[-23.5, -34.9], [-23.5, -6.9], OCHAVA[0], OCHAVA[1], [-7.05, -34.8]];

const BLANCO = '#f1eae6', PIEDRA = [0xa9a294, 0x9c9486, 0xb4ad9f, 0x928b7f], JUNTA = 0x77716a, CARPINTERIA = 0xe8e6e0, VIDRIO = 0x2b3238, MADERA = '#6b432f', OSCURO = 0x24262a, CHAPA = '#3d424a', HIERRO = 0x1c1d1f;
const ALERO = 3.65, CUMBRE = 6.1;

export function spirit(suelo: Suelo): Obra & { fotos: Fotos; piso: Piezas; y: number } {
  const { g, f, m, piso, tramo, barra } = maqueta(suelo, { marco: CARPINTERIA, vidrio: VIDRIO });
  const y = Math.min(piso([-23.5, -10.8, -10.6, -6.9]), piso([-10.8, -7.05, -12, -6.9])) - 0.04, y0 = y + ALERO, H = y + CUMBRE;
  const prisma = (puntos: P[], desde: number, alto: number) => new T.ExtrudeGeometry(new T.Shape(puntos.map(([x, z]) => new T.Vector2(x, -z))), { depth: alto, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, desde, 0);
  m.suma('revoque', prisma(PLANTA, y - 1.2, ALERO + 1.13), BLANCO);

  // ---------- las tres caras a la calle, medidas en metros desde su punta izquierda
  const [a, b] = OCHAVA;
  const cara = (p: P, q: P) => {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    /** Pieza pegada: de m0 a m1 metros, a la altura h sobre la vereda. */
    const en = (pz: Piezas, color: T.ColorRepresentation, m0: number, m1: number, h: number, alto: number, sale: number, desde = 0) => tramo(pz, color, p, q, y + h, alto, sale, desde, m0 / l, m1 / l);
    /** Un paño de piedra en hiladas, cada bloque de su tono. */
    const piedra = (m0: number, m1: number, h0: number, h1: number, sale = 0.09) => {
      en(g, JUNTA, m0, m1, h0, h1 - h0, sale - 0.015);
      const filas = Math.max(1, Math.round((h1 - h0) / 0.22)), alto = (h1 - h0) / filas;
      for (let k = 0; k < filas; k++) for (let u = m0, i = 0; u < m1 - 0.01; i++) {
        let w = 0.28 + 0.3 * azarDe(k + i * 7, Math.round(m0 * 13) + 1); if (m1 - u - w < 0.18) w = m1 - u;
        en(g, PIEDRA[Math.floor(azarDe(i, k + Math.round(m0 * 5)) * PIEDRA.length)], u + 0.008, Math.min(m1, u + w) - 0.008, h0 + k * alto + 0.008, alto - 0.016, sale); u += w;
      }
    };
    /** Vidriera: hueco oscuro, marco claro y, si va con piedra, el recuadro alrededor. */
    const vidriera = (m0: number, m1: number, h0: number, h1: number, enPiedra = true, hojas = 2) => {
      if (enPiedra) { piedra(m0 - 0.32, m0, h0 - 0.1, h1); piedra(m1, m1 + 0.32, h0 - 0.1, h1); piedra(m0 - 0.32, m1 + 0.32, h1, h1 + 0.32, 0.11); }
      en(g, CARPINTERIA, m0, m1, h0, h1 - h0, 0.05); en(g, VIDRIO, m0 + 0.07, m1 - 0.07, h0 + 0.07, h1 - h0 - 0.14, 0.02, 0.05);
      for (let i = 1; i < hojas; i++) { const u = m0 + ((m1 - m0) * i) / hojas; en(f, CARPINTERIA, u - 0.025, u + 0.025, h0, h1 - h0, 0.03, 0.06); }
      en(g, 0xbdb8ac, m0 - 0.05, m1 + 0.05, h0 - 0.1, 0.1, 0.16);
    };
    /** Zócalo de piedra, salteando las puertas. */
    const zocalo = (huecos: P[] = []) => { let u = 0; for (const [h0, h1] of [...huecos, [l, l] as P]) { if (h0 - u > 0.05) piedra(u, h0, -0.6, 0.55, 0.08); u = h1; } };
    return { l, en, piedra, vidriera, zocalo };
  };
  const izq = cara(PLANTA[1], a), och = cara(a, b), der = cara(b, PLANTA[4]);

  // ---------- la izquierda: una ventana angosta al lado de la entrada y vidrieras con recuadro de piedra; arriba, el tablero de los deportes
  const L = izq.l;
  izq.zocalo();
  izq.vidriera(L - 1.65, L - 0.85, 0.65, 2.55, false, 1); izq.vidriera(L - 4.6, L - 2.65, 0.65, 2.5); izq.vidriera(L - 8.3, L - 6.0, 0.65, 2.5); izq.vidriera(L - 12, L - 9.6, 0.65, 2.5);
  izq.en(g, 0x1f2f55, L - 4.85, L - 2.4, 2.86, 0.62, 0.1);
  izq.en(f, 0xd9b23a, L - 4.05, L - 3.75, 0.95, 0.75, 0.02, 0.08); izq.en(f, 0x3f5f86, L - 4.02, L - 3.78, 0.72, 0.6, 0.02, 0.09); // el maniquí de la vidriera
  for (let i = 0; i < 4; i++) izq.en(f, [0xc2403a, 0x2d6fa8, 0xd8d5cc, 0x333a44][i], L - 7.9 + i * 0.42, L - 7.62 + i * 0.42, 1.2, 0.65, 0.02, 0.08);

  // ---------- la ochava: la puerta doble de vidrio en su portal de piedra
  const c = och.l / 2;
  och.zocalo([[c - 1.55, c + 1.55]]);
  och.piedra(c - 1.55, c - 1.17, 0, 2.55, 0.12); och.piedra(c + 1.17, c + 1.55, 0, 2.55, 0.12); och.piedra(c - 1.55, c + 1.55, 2.55, 2.93, 0.14);
  och.en(g, CARPINTERIA, c - 1.17, c + 1.17, 0, 2.55, 0.05); och.en(g, VIDRIO, c - 1.09, c + 1.09, 0.1, 2.37, 0.02, 0.05);
  for (const u of [-0.55, 0, 0.55]) och.en(f, 0xc9ccd0, c + u - 0.022, c + u + 0.022, 0.1, 2.37, 0.03, 0.06);
  for (const u of [-0.12, 0.12]) och.en(f, 0xd8dadd, c + u - 0.015, c + u + 0.015, 0.85, 0.7, 0.04, 0.08); // los tiradores
  for (const [u, h, w, q, color] of [[-0.85, 1.45, 0.22, 0.32, 0xe8e6e0], [-0.82, 1.05, 0.18, 0.2, 0x2d6fa8], [-0.4, 1.7, 0.2, 0.14, 0xe8e6e0], [0.22, 1.12, 0.4, 0.15, 0x1f8a5a], [0.3, 1.75, 0.28, 0.22, 0xe8e6e0], [0.78, 1.3, 0.2, 0.26, 0xd9d4c4], [-0.9, 0.55, 0.5, 0.28, 0xc2403a]]) och.en(f, color, c + u, c + u + w, h, q, 0.01, 0.08);
  och.en(g, 0x8f8a80, c - 1.2, c + 1.2, -0.25, 0.3, 0.45); // el escalón
  och.en(g, 0x2b2c2e, c - 2.05, c - 1.83, 1.25, 0.38, 0.1); // el buzón
  for (const u of [c - 2.25, c + 2.02]) { och.en(f, 0xf2f0ea, u, u + 0.28, 1.95, 0.2, 0.02); och.en(f, 0xb02c28, u + 0.03, u + 0.25, 1.98, 0.05, 0.01, 0.02); }

  // ---------- la derecha: el caño de desagüe y las vidrieras grandes; arriba, un tablero de madera oscura
  der.zocalo();
  der.en(g, HIERRO, 0.35, 0.47, 0, ALERO, 0.12);
  for (const u of [1.3, 5.4, 9.5]) der.vidriera(u, u + 2.9, 0.65, 2.6);
  for (const u of [14.2, 18.2]) der.vidriera(u, u + 2.2, 0.65, 2.5, false);
  der.en(g, 0x3d2a1e, 4.4, 8.6, 2.98, 0.5, 0.09);
  for (let i = 0; i < 14; i++) der.en(f, [0xb02c28, 0x2b2c2e, 0x3f6f4a, 0xd9d4c4, 0x2d5f9a][i % 5], 1.45 + i * 0.19, 1.6 + i * 0.19, 1.1 + 0.25 * (i % 3), 0.55, 0.02, 0.08); // camperas colgadas

  // ---------- el techo: una L de chapa que dobla la esquina, con el hastial sobre la ochava
  const n: P = [0.703, 0.711], A: P = [-23.5, -6.4], Pe: P = [-10.67, -6.4], Qe: P = [-6.55, -10.46], B: P = [-6.55, -35.3], Bb: P = [-17.05, -35.3], I: P = [-17.05, -16.9], Ab: P = [-23.5, -16.9];
  const G: P = [(Pe[0] + Qe[0]) / 2, (Pe[1] + Qe[1]) / 2], K: P = [-11.8, -11.65], R0: P = [-18.25, -11.65], R1: P = [-11.8, -30.05];
  const bajo = (p: P): T.Vector3Tuple => [p[0], y0, p[1]], alto = (p: P): T.Vector3Tuple => [p[0], H, p[1]];
  const caras: T.Vector3Tuple[][] = [
    [bajo(A), bajo(Pe), alto(K)], [bajo(Pe), alto(G), alto(K)], [bajo(A), alto(K), alto(R0)], // a la calle, a la izquierda
    [alto(G), bajo(Qe), alto(K)], [bajo(Qe), alto(R1), alto(K)], [bajo(Qe), bajo(B), alto(R1)], // a la calle, a la derecha
    [bajo(Ab), bajo(A), alto(R0)], [bajo(B), bajo(Bb), alto(R1)], // las puntas
    [bajo(I), bajo(Ab), alto(R0)], [bajo(I), alto(R0), alto(K)], [bajo(Bb), bajo(I), alto(K)], [bajo(Bb), alto(K), alto(R1)], // hacia el patio
  ];
  const chapa: number[] = [];
  for (const [p, q, r] of caras) {
    const arriba = (q[2] - p[2]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[2] - p[2]) > 0; // que mire al cielo
    chapa.push(...p, ...(arriba ? q : r), ...(arriba ? r : q));
  }
  const tejado = new T.BufferGeometry(); tejado.setAttribute('position', new T.Float32BufferAttribute(chapa, 3)); m.suma('chapa', tejado, CHAPA);
  g.suma('pintado', prisma([Ab, A, Pe, Qe, B, Bb, I], y0 - 0.12, 0.1), 0x4a3a2e); // cielorraso del alero
  m.suma('chapa', prisma([[-23.5, -34.9], Ab, I, Bb], y0 - 0.04, 0.07), CHAPA);
  for (const [p, q] of [[A, Pe], [Qe, B], [B, Bb], [Ab, A]] as [P, P][]) barra(g, OSCURO, [p[0], y0 - 0.04, p[1]], [q[0], y0 - 0.04, q[1]], 0.16); // la canaleta
  for (const [p, q] of [[G, K], [K, R0], [K, R1]] as [P, P][]) barra(g, OSCURO, [p[0], H + 0.04, p[1]], [q[0], H + 0.04, q[1]], 0.14); // cumbreras
  for (const p of [Pe, Qe]) { barra(g, OSCURO, bajo(p), alto(G), 0.2); barra(f, 0x8a6446, [p[0] - n[0] * 0.08, y0 - 0.13, p[1] - n[1] * 0.08], [G[0] - n[0] * 0.08, H - 0.17, G[1] - n[1] * 0.08], 0.08); }
  // el hastial de tablas, en el plano de la pared
  const ancho = och.l, hombro = 0.22, punta = CUMBRE - ALERO - 0.06, giro = Math.atan2(n[0], n[1]), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
  const hastial = new T.ExtrudeGeometry(new T.Shape([[-ancho / 2, 0], [ancho / 2, 0], [ancho / 2, hombro], [0, punta], [-ancho / 2, hombro]].map(([u, v]) => new T.Vector2(u, v))), { depth: 0.12, bevelEnabled: false }).translate(0, 0, -0.08).rotateY(giro).translate(mx, y0, mz);
  m.suma('tablas', hastial, MADERA);
  for (let u = -2.3; u <= 2.31; u += 0.23) { const h = hombro + (punta - hombro) * (1 - Math.abs(u) / (ancho / 2)) - 0.06, x = mx + Math.cos(giro) * u + n[0] * 0.045, z = mz - Math.sin(giro) * u + n[1] * 0.045; barra(f, 0x3f271b, [x, y0 + 0.02, z], [x, y0 + h, z], 0.018); } // juntas de las tablas
  f.suma('pintado', new T.SphereGeometry(0.09, 8, 6).translate(mx + n[0] * 0.3, H - 0.4, mz + n[1] * 0.3), 0xf4efd8); // el foco de la punta
  // lucarna y ventilaciones de la chapa
  g.caja('pintado', 0.9, 0.16, 1.3, -8.9, y0 + 0.95, -17.5, 0xb9c4cc);
  for (const [x, z] of [[-9.6, -21], [-9.2, -26.5], [-16, -10.6]]) g.suma('pintado', new T.CylinderGeometry(0.1, 0.1, 0.9, 8).translate(x, y0 + 1.6, z), 0x2c2f33);

  // las palmeras de la derecha, en su cantero
  for (const [x, z, h] of [[-5.7, -15.2, 4.2], [-5.8, -17.3, 3.4], [-5.6, -13.9, 2.6]]) g.incluir(ADORNOS.cordilina.modelo({ alto: h }), new T.Matrix4().makeRotationY(z).setPosition(x, suelo(x, z) + 0.17, z));

  const p = new Piezas(); vereda(p, suelo);
  return { gruesa: g, fina: f, piso: p, fotos: m, y };
}

/** Las losas de la vereda, hasta el cordón redondeado de la esquina. */
const SUBE = 0.17, CORDON: P[] = [[-7.3, -3.2], [-6, -3.3], [-4.8, -3.8], [-3.8, -4.6], [-3, -5.7], [-2.4, -6.9], [-2.3, -8.1]];
function vereda(p: Piezas, suelo: Suelo) {
  const gris = (i: number, k: number) => new T.Color(0x8d8981).multiplyScalar(0.91 + 0.18 * azarDe(i * 5 + 1, k * 3 + 2)).getHex();
  const losas = (x0: number, x1: number, z0: number, z1: number) => {
    const nx = Math.max(1, Math.round((x1 - x0) / 0.9)), nz = Math.max(1, Math.round((z1 - z0) / 0.9)), w = (x1 - x0) / nx, l = (z1 - z0) / nz, pano = (a: number, b: number, c: number, d: number): Pano => [[a, c], [b, c], [b, d], [a, d]];
    tendido(p, 0x5c5953, suelo, pano(x0, x1, z0, z1), SUBE - 0.006, 1.6);
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) tendido(p, gris(i, k), suelo, pano(x0 + i * w + 0.01, x0 + (i + 1) * w - 0.01, z0 + k * l + 0.01, z0 + (k + 1) * l - 0.01), SUBE, 2);
  };
  losas(-23.5, -10.8, -6.9, -3.25); losas(-7.05, -2.35, -34.8, -10.6);
  // la esquina: un abanico desde la ochava hasta el cordón
  const borde: P[] = [[-10.8, -3.25], ...CORDON, [-2.35, -10.6]], n = borde.length - 1, [a, b] = OCHAVA;
  const en = (u: number): P => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  for (let i = 0; i < n; i++) tendido(p, gris(i, 4), suelo, [en(i / n), en((i + 1) / n), borde[i + 1], borde[i]], SUBE + 0.004, 0.8);
}

/** El nombre sobre la puerta, el cuadrado rosa del hastial y el tablero de los deportes: letras y dibujos comunes. */
export function cartelesSpirit(y: number): T.Group {
  const g = new T.Group(), [a, b] = OCHAVA, giro = Math.atan2(0.703, 0.711), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
  const hoja = (w: number, h: number, dibuja: (c: CanvasRenderingContext2D, w: number, h: number) => void) => {
    const l = document.createElement('canvas'); l.width = 1024; l.height = Math.round((1024 * h) / w); const c = l.getContext('2d')!; c.textAlign = 'center'; c.textBaseline = 'middle'; dibuja(c, l.width, l.height);
    const map = new T.CanvasTexture(l); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    const q = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshLambertMaterial({ map, transparent: true, alphaTest: 0.4 })); g.add(q); return q;
  };
  const sobre = (q: T.Mesh, alto: number, sale: number) => { q.rotation.y = giro; q.position.set(mx + 0.703 * sale, y + alto, mz + 0.711 * sale); };
  sobre(hoja(4.2, 0.76, (c, w, h) => { c.fillStyle = c.strokeStyle = '#8a1f3d'; c.lineWidth = h * 0.025; c.font = `italic 700 ${h * 0.72}px "Segoe Script", "Brush Script MT", cursive`; c.strokeText('Spirit Patagonia', w / 2, h * 0.5, w * 0.96); c.fillText('Spirit Patagonia', w / 2, h * 0.5, w * 0.96); }), 3.29, 0.07);
  sobre(hoja(0.9, 0.9, (c, w, h) => { c.fillStyle = '#cf3f74'; c.beginPath(); c.roundRect(0, 0, w, h, w * 0.07); c.fill(); c.fillStyle = '#4b1428'; c.font = `italic ${h * 0.58}px "Segoe Script", cursive`; c.fillText('Sp', w / 2, h * 0.5, w * 0.86); }), ALERO + 0.95, 0.09);
  const deportes = hoja(2.3, 0.5, (c, w, h) => {
    const n = 7, paso = w / n;
    for (let i = 0; i < n; i++) {
      const x = i * paso + paso * 0.09, q = paso * 0.82; c.fillStyle = '#eef0f2'; c.fillRect(x, (h - q) / 2, q, q);
      // un muñequito de palotes, cada uno en otra pose
      const cx = x + q / 2, cy = h / 2, r = (k: number) => (azarDe(i, k) - 0.5) * q * 0.5; c.strokeStyle = c.fillStyle = '#1f2f55'; c.lineWidth = q * 0.07; c.lineCap = 'round';
      c.beginPath(); c.arc(cx + r(1) * 0.4, cy - q * 0.27, q * 0.09, 0, 7); c.fill();
      c.beginPath(); c.moveTo(cx + r(1) * 0.4, cy - q * 0.16); c.lineTo(cx, cy + q * 0.07); c.lineTo(cx + r(2), cy + q * 0.34); c.moveTo(cx, cy + q * 0.07); c.lineTo(cx + r(3), cy + q * 0.32); c.moveTo(cx - q * 0.22, cy + r(4) * 0.5); c.lineTo(cx, cy - q * 0.08); c.lineTo(cx + q * 0.22, cy + r(5) * 0.5); c.stroke();
    }
  });
  deportes.position.set(-10.8 - 3.62, y + 3.17, -6.9 + 0.11);
  return g;
}
