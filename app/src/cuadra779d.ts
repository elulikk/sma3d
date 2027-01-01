import * as T from 'three';
import { ADORNOS } from './adornos';
import { CUADRA } from './cuadra779';
import { maqueta } from './maqueta';
import type { Fotos } from './maqueta';
import { Piezas } from './piezas';
import type { Obra, Punto, Suelo } from './singulares';
import { azarDe } from './suelos';

// La esquina del kiosco, San Martín y Coronel Pérez, en las coordenadas de cuadra779.ts: pilares de piedra, gran frontón con vidriera en triángulo, ventanales
// del primer piso con cielorraso de madera, marquesina de chapa translúcida y la puerta en la OCHAVA bajo un balcón de madera. El ala de Pérez mira a +x.
// De capturas de calle solo miradas; medidas a ojo. Lo de atrás (el resto de la planta) es un volumen simple: no se vio.
export { CUADRA };
const F = -3, E = 103.4;
export const PLANTAS: Record<string, Punto[]> = { '815953961': [[90.4, F], [100.2, F], [E, -6.2], [103.8, -55.5], [90.7, -55.7]] };
/** La puerta de la ochava: sus dos puntas. */
export const OCHAVA: [Punto, Punto] = [[100.2, F], [E, -6.2]];

const MADERA = 0x9a5a2c, MARCO = 0x6a4326, VIDRIO = 0x3a4c5a, FIERRO = 0x2a2d30, TEJA = '#8b8f8c';
const PIEDRA = '#c9bda8', REVOQUE = '#e6e1d4';

export function cuadra779d(suelo: Suelo): Obra & { fotos: Fotos; piso: Piezas; y: number } {
  const { g, f, m, piso, pega, barra, vano, muro, tri, tramo, dosAguas } = maqueta(suelo, { alero: 0x8a4a28, canto: 0x6a3a22, marco: MARCO, vidrio: VIDRIO, techo: TEJA });
  const p = new Piezas(), y = piso([90.4, E, -20, F]) - 0.03, b = y, ALERO = 6.2;
  const prisma = (que: string, color: string, planta: Punto[], y0: number, y1: number) => m.suma(que, new T.ExtrudeGeometry(new T.Shape(planta.map(([x, z]) => new T.Vector2(x, -z))), { depth: y1 - y0, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y0, 0), color);
  const cuerpo: Punto[] = [[90.4, F - 0.2], [100.1, F - 0.2], [E - 0.2, -6.3], [E - 0.2, -18], [90.5, -18]];
  prisma('piedra', PIEDRA, cuerpo, b - 1, b + ALERO);
  // lo de atrás: dos plantas simples
  muro('revoque', REVOQUE, [90.6, 103.2, -55.4, -18], b - 1.5, b + 5.6); m.bloque('chapa', '#3f444b', [90.5, 103.5, -55.6, -17.8], b + 5.6, b + 5.8);
  for (let z = -22; z > -54; z -= 4.2) for (const h of [1, 3.6]) vano('e', 103.2, z, b + h, 2.2, 1.4, 3);

  // ---------- los techos: el frontón grande a la avenida y el de Pérez
  dosAguas([90.4, E - 0.1, -17.8, F], 'z', b + ALERO, 0.62, 0.55, 'revoque', REVOQUE);
  dosAguas([97, E - 0.2, -15.6, -6.4], 'x', b + ALERO, 0.85, 0.5, 'revoque', REVOQUE);
  const cx = (90.4 + E - 0.1) / 2, medio = (E - 0.1 - 90.4) / 2, pico = b + ALERO + medio * 0.62;
  // la vidriera en triángulo del frontón, con sus parantes y las cabriadas de madera
  tri('revoque', '#5a7890', [[cx - 4.4, b + 6.75, F + 0.02], [cx + 4.4, b + 6.75, F + 0.02], [cx, b + 9.85, F + 0.02]]);
  for (const dx of [-3.3, -2.2, -1.1, 1.1, 2.2, 3.3]) barra(g, MARCO, [cx + dx, b + 6.75, F + 0.05], [cx + dx, b + 9.85 - Math.abs(dx) * 0.705, F + 0.05], 0.09);
  muro('piedra', PIEDRA, [cx - 0.36, cx + 0.36, F - 0.1, F + 0.14], b + 6.4, b + 9.9);
  barra(g, MARCO, [cx - 3, b + 7.75, F + 0.07], [cx + 3, b + 7.75, F + 0.07], 0.09);
  for (const s of [-1, 1]) { barra(g, MARCO, [cx + s * 4.4, b + 6.75, F + 0.06], [cx, b + 9.85, F + 0.06], 0.14); barra(g, MADERA, [cx + s * (medio + 0.5), pico - (medio + 0.5) * 0.62 - 0.12, F + 0.5], [cx, pico - 0.06, F + 0.5], 0.26); }
  // la falda de chapa al pie del frontón, con su viga rojiza
  const falda = (x0: number, x1: number, h: number, cae: number, sale: number, color: string) => {
    tri('chapa', color, [[x0, b + h, F], [x0, b + h - cae, F + sale], [x1, b + h - cae, F + sale], [x0, b + h, F], [x1, b + h - cae, F + sale], [x1, b + h, F]]);
    barra(g, 0x8a3a26, [x0, b + h - cae - 0.08, F + sale], [x1, b + h - cae - 0.08, F + sale], 0.16);
  };
  falda(90.4, 101.2, 6.55, 0.4, 0.85, TEJA);

  // ---------- los pilares de piedra que salen del paño, con su base
  for (const u of [90.75, 93.9, 97.4, 100.1]) { muro('piedra', PIEDRA, [u - 0.38, u + 0.38, F - 0.2, F + 0.18], b - 0.5, b + ALERO); muro('piedra', '#b4a892', [u - 0.44, u + 0.44, F - 0.2, F + 0.26], b - 0.5, b + 0.6); }
  // primer piso: ventanales con cielorraso de madera arriba
  for (const [u, ancho] of [[92.32, 2.25], [95.65, 2.65], [98.75, 1.85]]) {
    pega(g, MADERA, 's', F - 0.2, u, b + 5.1, ancho + 0.1, 1.05, 0.25); for (let x = u - ancho / 2 + 0.15; x < u + ancho / 2; x += 0.2) pega(f, 0x7c451e, 's', F, x, b + 5.1, 0.02, 1.05, 0.01, 0.06);
    vano('s', F - 0.18, u, b + 3.75, ancho - 0.06, 1.35, 3);
  }
  for (const u of [93.9, 97.4]) { barra(f, FIERRO, [u, b + 5.5, F + 0.2], [u, b + 5.75, F + 0.6], 0.04); f.caja('pintado', 0.24, 0.16, 0.24, u, b + 5.66, F + 0.66, 0x3a3e44); }
  // planta baja: la puerta con su escalón y las dos vidrieras del kiosco
  const mercaderia = (u: number, ancho: number) => {
    const n = Math.round(ancho / 0.2);
    for (let k = 0; k < 4; k++) { pega(f, 0x8a6a4a, 's', F - 0.18, u, b + 0.9 + k * 0.38, ancho, 0.03, 0.01, 0.07); for (let i = 0; i < n; i++) pega(f, [0xc9342c, 0x2f7fd0, 0xe8c33c, 0x3fae5a, 0xf1eee6, 0xe08a2a, 0x8a4fd0][(i * 3 + k) % 7], 's', F - 0.18, u - ancho / 2 + ((i + 0.5) * ancho) / n, b + 0.93 + k * 0.38, 0.14, 0.16 + azarDe(i, k + u) * 0.16, 0.01, 0.07); }
  };
  for (const [u, ancho] of [[91.9, 1.5], [95.65, 2.6], [98.75, 1.7]]) { pega(g, MARCO, 's', F - 0.2, u, b + 0.7, ancho + 0.16, 1.85, 0.05); vano('s', F - 0.18, u, b + 0.8, ancho - 0.08, 1.65, 2); mercaderia(u, ancho - 0.2); }
  vano('s', F - 0.18, 93.1, b + 0.18, 0.85, 2.3); pega(g, MADERA, 's', F - 0.2, 93.1, b + 0.15, 1.05, 2.45, 0.04);
  muro('piedra', '#9a948a', [92.4, 93.8, F - 0.2, F + 0.65], b - 0.5, b + 0.08); muro('piedra', '#a8a298', [92.5, 93.7, F - 0.2, F + 0.35], b - 0.5, b + 0.18);
  // la marquesina de chapa translúcida, con sus tirantes
  falda(90.4, 100.9, 3.35, 0.55, 1.5, '#d9d2bc');
  for (let x = 90.5; x < 100.9; x += 0.65) barra(g, MARCO, [x, b + 3.37, F + 0.02], [x, b + 2.83, F + 1.5], 0.06);
  for (const u of [90.75, 93.9, 97.4, 100.1]) barra(g, MADERA, [u, b + 2.2, F + 0.2], [u, b + 2.95, F + 1.15], 0.12);

  // ---------- la ochava: la puerta doble, el balcón de madera encima y los ventanales
  const [a, c] = OCHAVA, dx = c[0] - a[0], dz = c[1] - a[1], en = (u: number, h: number, d: number): T.Vector3Tuple => { const l = Math.hypot(dx, dz); return [a[0] + dx * u - (dz / l) * d, b + h, a[1] + dz * u + (dx / l) * d]; };
  tramo(g, MADERA, a, c, b, 2.75, 0.06, 0, 0.14, 0.86); tramo(g, VIDRIO, a, c, b + 0.08, 2.45, 0.09, 0, 0.2, 0.47); tramo(g, VIDRIO, a, c, b + 0.08, 2.45, 0.09, 0, 0.53, 0.8);
  for (const u of [0.335, 0.665]) tramo(f, MARCO, a, c, b + 1.1, 0.08, 0.11, 0, u - 0.13, u + 0.13);
  tramo(g, 0x7c451e, a, c, b + 2.95, 0.2, 1.25, 0, -0.04, 1.04); for (const h of [3.17, 3.4, 3.63, 3.86]) tramo(g, MADERA, a, c, b + h, 0.19, 0.12, 1.15, -0.04, 1.04);
  tramo(g, 0x6a3a22, a, c, b + 4.08, 0.09, 0.2, 1.1, -0.06, 1.06);
  tramo(g, VIDRIO, a, c, b + 4.15, 1.75, 0.06, 0, 0.1, 0.9); for (const u of [0.1, 0.5, 0.9]) tramo(g, MARCO, a, c, b + 4.1, 1.85, 0.1, 0, u - 0.015, u + 0.015);
  tramo(g, MADERA, a, c, b + 5.9, 0.35, 0.1, 0);
  // el alero sobre la ochava
  tri('chapa', TEJA, [en(-0.08, 6.5, 0), en(-0.08, 6.1, 1.3), en(1.08, 6.1, 1.3), en(-0.08, 6.5, 0), en(1.08, 6.1, 1.3), en(1.08, 6.5, 0)]);
  barra(g, 0x8a3a26, en(-0.08, 6.04, 1.3), en(1.08, 6.04, 1.3), 0.16);
  // el piso de lajas de la entrada
  for (let i = 0; i < 38; i++) {
    const u = 0.12 + azarDe(i, 3) * 0.76, d = 0.2 + azarDe(i, 9) * 1.9, [x, , z] = en(u, 0, d);
    p.suma('pintado', new T.CylinderGeometry(0.2 + azarDe(i, 1) * 0.16, 0.25 + azarDe(i, 1) * 0.16, 0.012, 6).rotateY(azarDe(i, 5) * 3).translate(x, suelo(x, z) + 0.178 + (i % 5) * 0.0006, z), [0x8b9088, 0x9aa09a, 0x7c827c][i % 3]);
  }

  // ---------- el ala de Pérez: pilares, ventanales y su marquesina
  for (const z of [-6.6, -10, -13.4, -17.6]) muro('piedra', PIEDRA, [E - 0.35, E + 0.12, z - 0.36, z + 0.36], b - 0.5, b + ALERO);
  for (const z of [-8.3, -11.7, -15.5]) {
    const ancho = z < -14 ? 3.2 : 2.6; pega(g, MADERA, 'e', E - 0.2, z, b + 5.1, ancho, 1.05, 0.25); vano('e', E - 0.18, z, b + 3.75, ancho - 0.06, 1.35, 3); vano('e', E - 0.18, z, b + 0.75, ancho - 0.4, 1.75, 3);
  }
  tri('chapa', '#c9c2ac', [[E, b + 3.35, -6.4], [E + 1.15, b + 2.85, -6.4], [E + 1.15, b + 2.85, -17.8], [E, b + 3.35, -6.4], [E + 1.15, b + 2.85, -17.8], [E, b + 3.35, -17.8]]);
  barra(g, 0x8a3a26, [E + 1.15, b + 2.8, -6.4], [E + 1.15, b + 2.8, -17.8], 0.12); for (let z = -6.5; z > -17.8; z -= 0.75) barra(f, MARCO, [E, b + 3.37, z], [E + 1.15, b + 2.87, z], 0.05);
  tri('revoque', '#5a7890', [[E + 0.02, b + 6.8, -8.6], [E + 0.02, b + 6.8, -13.4], [E + 0.02, b + 9.3, -11]]);
  for (const z of [-9.8, -11, -12.2]) barra(g, MARCO, [E + 0.05, b + 6.8, z], [E + 0.05, b + 9.3 - Math.abs(z + 11) * 1.04, z], 0.09);

  // ================= la vereda: carteles, señal de calle, pizarra, maceta, rosales, arbusto rojo, árbol de la esquina y cesto
  const alto = (x: number, z: number) => suelo(x, z) + 0.17;
  const mata = (x: number, z: number, r: number, color: number, flor = 0) => {
    const s = alto(x, z); g.suma('pintado', new T.IcosahedronGeometry(r, 1).scale(1, 0.9, 1).translate(x, s + r * 0.8, z), color);
    for (let i = 0; i < (flor ? 10 : 16); i++) f.suma('pintado', new T.IcosahedronGeometry(r * (flor ? 0.15 : 0.22), 0).translate(x + (azarDe(i, x) - 0.5) * r * 1.9, s + r * 0.5 + azarDe(i, z) * r * 1.1, z + (azarDe(i + 4, x) - 0.5) * r * 1.9), flor || color + 0x180800);
  };
  for (const [x0, x1] of [[91, 93.4], [95.6, 98.2], [99.2, 101]]) { const s = alto((x0 + x1) / 2, 1.5); g.caja('pintado', x1 - x0, 0.04, 1.4, (x0 + x1) / 2, s - 0.01, 1.5, 0x5f6f38); }
  mata(91.5, 1.5, 0.55, 0x8a3424); mata(92.6, 1.3, 0.5, 0xa2402a); mata(96.1, 1.6, 0.3, 0x47622c); mata(97.6, 1.4, 0.4, 0x47622c, 0xf2efe6); mata(99.8, 1.5, 0.35, 0x47622c, 0xf2efe6); mata(100.6, 1.4, 0.3, 0x587a35, 0xd8546a);
  for (const x of [94.4, 96.9]) g.suma('pintado', new T.DodecahedronGeometry(0.16).translate(x, alto(x, 2.2) + 0.08, 2.2), 0xb9b4a8);
  { // el cartel de madera del kiosco
    const x = 96.6, z = 1.7, s = alto(x, z); barra(g, 0xa8461f, [x + 0.45, s, z], [x + 0.45, s + 2, z], 0.16); g.caja('pintado', 0.9, 1.05, 0.1, x, s + 0.8, z, 0x9a5a2c); for (const h of [0.95, 1.75]) g.suma('pintado', new T.SphereGeometry(0.12, 8, 6).translate(x + 0.45, s + h, z), 0xa8461f);
  }
  { // el cartel redondo en su poste y el poste de la señal de wifi
    let x = 99, z = 2.15, s = alto(x, z); barra(g, 0x8a9096, [x, s, z], [x, s + 2.8, z], 0.06); g.suma('pintado', new T.CylinderGeometry(0.52, 0.52, 0.16, 20).rotateX(Math.PI / 2).translate(x, s + 3.1, z), 0xe8e6de);
    x = 100.1; z = 2.2; s = alto(x, z); barra(g, 0x9a9ea2, [x, s, z], [x, s + 8, z], 0.2); g.caja('pintado', 0.3, 0.5, 0.25, x, s + 5.4, z + 0.18, 0x6a6e72);
    g.suma('pintado', new T.TorusGeometry(0.32, 0.04, 6, 16).translate(x + 0.15, s + 4.4, z + 0.12), 0x1d1f22);
  }
  { // el poste de madera con las flechas de las calles, en la punta
    const x = 103.6, z = 0.9, s = alto(x, z); barra(g, 0x8a4a24, [x, s, z], [x, s + 3.9, z], 0.2); g.caja('pintado', 1.5, 0.36, 0.08, x - 0.2, s + 3, z + 0.14, 0x8a5a30); g.caja('pintado', 0.08, 0.36, 1.4, x + 0.14, s + 2.55, z - 0.2, 0x8a5a30);
    for (const d of [-0.4, 0.4]) { barra(g, 0x8a5a30, [x + d, s, z], [x + d, s + 1.05, z], 0.07); } barra(g, 0x8a5a30, [x - 0.4, s + 1, z], [x + 0.4, s + 1, z], 0.07);
  }
  { // la pizarra de dos hojas, la maceta blanca y el farolito de cartel junto a la ochava
    let x = 101.7, z = 1.4, s = alto(x, z); for (const k of [-1, 1]) g.suma('pintado', new T.BoxGeometry(0.75, 1, 0.05).rotateX(-k * 0.2).translate(x, s + 0.52, z + k * 0.14), 0x8a5a34); f.suma('pintado', new T.BoxGeometry(0.6, 0.8, 0.02).rotateX(-0.2).translate(x, s + 0.52, z + 0.19), 0x2a2d30);
    x = 104.3; z = -1.3; s = alto(x, z); g.suma('pintado', new T.CylinderGeometry(0.34, 0.24, 0.72, 16).translate(x, s + 0.36, z), 0xeeeae2); mata(x, z, 0.26, 0x587a35);
    barra(g, 0x8a9096, [x, s + 0.7, z], [x, s + 1.4, z], 0.05); g.caja('pintado', 0.5, 0.75, 0.07, x, s + 1.4, z, 0x3a3430);
  }
  g.incluir(ADORNOS.bolardo.modelo({ color: '#6e4526', alto: 0.5 }), new T.Matrix4().makeTranslation(101, alto(101, 2.2), 2.2));
  { // el árbol grande de la esquina, con pocas hojas anaranjadas
    const rama = (a0: T.Vector3Tuple, d: T.Vector3Tuple, gro: number, n: number) => {
      const q: T.Vector3Tuple = [a0[0] + d[0], a0[1] + d[1], a0[2] + d[2]]; barra(n > 1 ? g : f, 0x6a5a4e, a0, q, gro);
      if (n === 0) { for (let i = 0; i < 5; i++) f.suma('pintado', new T.IcosahedronGeometry(0.09, 0).translate(q[0] + (azarDe(i, q[0]) - 0.5) * 0.8, q[1] + (azarDe(i, q[1]) - 0.5) * 0.7, q[2] + (azarDe(i, q[2]) - 0.5) * 0.8), i % 2 ? 0xd98a3a : 0xc26a2a); return; }
      const l = Math.hypot(...d) * 0.72;
      for (let i = 0; i < 3; i++) rama(q, [d[0] * 0.5 + (azarDe(i, q[0] + n) - 0.5) * l * 1.6, l * (0.5 + azarDe(i, q[1]) * 0.5), d[2] * 0.5 + (azarDe(i, q[2] + n) - 0.5) * l * 1.6], gro * 0.55, n - 1);
    };
    const x = 94.6, z = 2.1; rama([x, suelo(x, z), z], [0.2, 3, 0.1], 0.34, 4);
  }
  return { gruesa: g, fina: f, piso: p, fotos: m, y };
}

/** Los nombres, en letras comunes (ningún logo). */
export function cartelesCuadra779d(y: number, suelo: Suelo): T.Group {
  const g = new T.Group();
  const hoja = (ancho: number, alto: number, x: number, h: number, z: number, lineas: [string, number, number, string][], fondo: string, giro = 0, redondo = false) => {
    const l = document.createElement('canvas'); l.width = 384; l.height = Math.round((384 * alto) / ancho); const c = l.getContext('2d')!; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = fondo; if (redondo) { c.beginPath(); c.arc(192, l.height / 2, 188, 0, Math.PI * 2); c.fill(); } else c.fillRect(0, 0, 384, l.height);
    for (const [t, en, tam, color] of lineas) { c.fillStyle = color; c.font = `700 ${Math.round(l.height * tam)}px Georgia, serif`; c.fillText(t, 192, l.height * en, 360); }
    const map = new T.CanvasTexture(l); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    const q = new T.Mesh(new T.PlaneGeometry(ancho, alto), new T.MeshLambertMaterial({ map, transparent: redondo, alphaTest: redondo ? 0.4 : 0 })); q.position.set(x, h, z); q.rotation.y = giro; g.add(q);
  };
  const k = suelo(96.6, 1.7) + 0.17;
  hoja(0.82, 0.95, 96.6, k + 1.32, 1.76, [['KIOSCO', 0.2, 0.18, '#3a1e0e'], ['Menta’s', 0.52, 0.2, '#3a1e0e'], ['REGALOS · REGIONALES', 0.8, 0.09, '#3a1e0e']], '#d9a86a');
  const r = suelo(99, 2.15) + 0.17;
  hoja(0.95, 0.95, 99, r + 3.1, 2.24, [['By The Way', 0.5, 0.17, '#f6f0e4'], ['ALFAJORES', 0.72, 0.09, '#f6f0e4']], '#b83a2e', 0, true);
  // Finca Sur, sobre el balcón de la ochava
  hoja(1.5, 0.36, 102.75, y + 4.35, -3.55, [['FINCA SUR', 0.52, 0.62, '#f4f1e8']], '#7a2620', Math.PI / 4);
  // las flechas de las calles
  const s = suelo(103.6, 0.9) + 0.17;
  hoja(1.45, 0.33, 103.4, s + 3, 1.09, [['Av. San Martín  700 →', 0.55, 0.46, '#f3e2c0']], '#6a4022');
  return g;
}
