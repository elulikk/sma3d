import * as T from 'three';
import { tendido } from './hospital';
import { Pared, banar, laminas } from './jumbo';
import { maqueta } from './maqueta';
import type { Fotos } from './maqueta';
import { Piezas } from './piezas';
import type { Lugar, Obra, Suelo } from './singulares';
import { azarDe } from './suelos';

// Deco Store, colchones, sommiers y muebles: Elordi 595, esquina de Perito Moreno. Tablas azul oscuro con marcos rojizos; un cuerpo alto con la esquina
// cortada (tres caras, con su "DECO" a cada lado del canto) y gigantografías, un hastial bajo sobre Moreno y un ala de chapa verde grisácea sobre Elordi con
// la puerta roja doble. La puerta principal NO va en la ochava: mira a Moreno, pegada a ella. Planta y alturas salen de capturas de calle, solo miradas
// (±1 m); los fondos, que no se ven, son supuestos. Desde el vértice de la esquina (sin cortar): la casa va hacia -x por Moreno (mira a +z) y hacia -z
// por Elordi (mira a +x).
export const DECO: Lugar = { en: [330.2, 395], frente: 156.5 };
type P = [x: number, z: number];
export const OCHAVA: [P, P] = [[-2.6, 0], [0, -2.6]];
export const PLANTA: P[] = [[-12, 0.8], [-5.8, 0.8], [-5.8, 0], OCHAVA[0], OCHAVA[1], [0, -16], [-9.4, -16], [-9.4, -9], [-12, -9]];
/** La puerta de vidrio, sobre Moreno: desde y hasta qué x. */
export const PUERTA: [number, number] = [-5.2, -3];

const FRENTE = new Pared([-9.6, 0], OCHAVA[0]), CHAFLAN = new Pared(...OCHAVA), CALLE = new Pared(OCHAVA[1], [0, -16]), BAJO = new Pared([-12, 0.8], [-5.8, 0.8]);
const AZUL = 0x27314a, JUNTA = 0x1a2134, MARCO = 0x7d3a2e, ROJO = 0x9c3128, TECHO = '#2b303b', CHAPA = '#697a70', CANTO = 0x5d3a2a;
const CREMA = '#e9c93e';
/** Alto de cada cara del cuerpo alto: (u a lo largo de la pared, altura). */
const ALTOS: [Pared, P[]][] = [[FRENTE, [[0, 5.4], [7, 9.2]]], [CHAFLAN, [[0, 9.2], [CHAFLAN.largo, 7.6]]], [CALLE, [[0, 7.6], [3.4, 7.8], [6.4, 5], [6.4, 3.4], [13.4, 3.4]]]];

export function deco(suelo: Suelo): Obra & { fotos: Fotos; piso: Piezas; y: number } {
  const { g, f, m, piso: nivel, barra, tri, dosAguas, cuatroAguas, muro } = maqueta(suelo, { alero: CANTO, canto: MARCO, marco: MARCO, techo: CHAPA }), y = nivel([-12, 0, -16, 0.8]) - 0.12;
  /** Caja pegada a una pared: centro, base, ancho, alto, cuánto asoma y desde dónde. */
  const pon = (q: Piezas, color: T.ColorRepresentation, p: Pared, u: number, h: number, w: number, alto: number, sale: number, desde = 0) =>
    q.suma('pintado', new T.BoxGeometry(w, alto, sale).translate(u, y + h + alto / 2, desde + sale / 2).applyMatrix4(p.en), color);
  const palo = (q: Piezas, color: number, p: Pared, a: T.Vector3Tuple, b: T.Vector3Tuple, grosor: number) => barra(q, color, p.punto(a[0], y + a[1], a[2]), p.punto(b[0], y + b[1], b[2]), grosor);

  /** Una pared de tablas acostadas: el paño y la junta de sombra de cada tabla. `borde`: su perfil de arriba. */
  const tablas = (p: Pared, borde: P[], grueso = 0.3) => {
    const s = new T.Shape([[borde[0][0], -1.3], ...borde, [borde[borde.length - 1][0], -1.3]].map(([u, h]) => new T.Vector2(u, h)));
    g.suma('pintado', new T.ExtrudeGeometry(s, { depth: grueso, bevelEnabled: false }).translate(0, y, -grueso).applyMatrix4(p.en), AZUL);
    for (let h = 0.3; h < 9; h += 0.22) { // donde la pared llega a esa altura
      for (let i = 0; i < borde.length - 1; i++) {
        const [a, ha] = borde[i], [b, hb] = borde[i + 1]; if (b - a < 0.01 || (ha < h && hb < h)) continue;
        const corte = ha === hb ? a : a + ((h - ha) / (hb - ha)) * (b - a), u0 = ha < h ? corte : a, u1 = hb < h ? corte : b;
        if (u1 - u0 > 0.05) pon(f, JUNTA, p, (u0 + u1) / 2, h, u1 - u0, 0.022, 0.008);
      }
    }
  };
  for (const [p, borde] of ALTOS) tablas(p, borde);
  // contrafrente y costado oeste del cuerpo alto
  tablas(new Pared([-9.6, -9], [-9.6, 0]), [[0, 4.2], [9, 5.4]]); tablas(new Pared([0, -9], [-9.6, -9]), [[0, 5], [2.6, 6], [9.6, 4.2]]);

  // ---------- el techo del cuerpo alto: la punta está en el canto de la ochava
  const q = (x: number, h: number, z: number): T.Vector3Tuple => [x, y + h + 0.12, z];
  const A = q(-9.6, 5.4, 0), B = q(-2.6, 9.2, 0), C = q(0, 7.6, -2.6), D = q(0, 7.8, -6), E = q(-9.6, 5.4, -6), R = q(-2.6, 9, -6), F = q(0, 5, -9), G = q(-2.6, 6, -9), H = q(-9.6, 4.2, -9);
  tri('chapa', TECHO, [A, B, R, A, R, E, B, C, D, B, D, R, R, D, F, R, F, G, E, R, G, E, G, H]);
  // los bordes rojizos de las caras y los esquineros
  for (const [a, b] of [[A, B], [B, C], [C, D], [D, F], [A, E], [E, H], [H, G], [G, F], [B, R]]) barra(g, MARCO, a, b, 0.17);
  for (const [p, u, h] of [[FRENTE, 3.85, 6.9], [FRENTE, 7, 9.2], [CHAFLAN, CHAFLAN.largo, 7.6], [CALLE, 3.45, 7.8]] as [Pared, number, number][]) pon(g, MARCO, p, u, -0.3, 0.14, h + 0.35, 0.07);

  // ---------- el hastial bajo sobre Moreno, que sale un poco
  muro('revoque', '#27314a', [-12, -5.8, -9, 0.8], y - 1.3, y + 3.3);
  dosAguas([-12, -5.8, -9, 0.8], 'z', y + 3.3, 0.74, 0.35, 'revoque', '#27314a');
  for (let h = 0.3; h < 3.3; h += 0.22) pon(f, JUNTA, BAJO, 3.1, h, 6.2, 0.022, 0.008);
  for (const u of [0.07, 6.13]) pon(g, MARCO, BAJO, u, -0.3, 0.14, 3.6, 0.07);
  pon(g, MARCO, BAJO, 3.1, 3.25, 6.2, 0.12, 0.09);

  // ---------- el ala de Elordi: chapa a cuatro aguas con el panel solar arriba
  muro('revoque', '#27314a', [-9.4, -0.3, -16, -6], y - 1.3, y + 3.4);
  cuatroAguas([-9.4, 0, -16, -5], y + 3.4, 0.42, 0.45);
  { const panel = new T.BoxGeometry(1.5, 0.06, 4.6).rotateZ(-Math.atan(0.42)).translate(-3.6, y + 3.56 + 4.05 * 0.42 + 0.14, -10.6); g.suma('pintado', panel, 0x3c4a63);
    for (let i = 0; i < 6; i++) f.suma('pintado', new T.BoxGeometry(1.5, 0.02, 0.05).translate(0, 0.04, -2.3 + i * 0.92).rotateZ(-Math.atan(0.42)).translate(-3.6, y + 3.56 + 4.05 * 0.42 + 0.14, -10.6), 0xaab4c4); }

  // ---------- vanos: marco rojizo alrededor (lo de adentro lo dibuja cartelesDeco)
  const marco = (p: Pared, u0: number, u1: number, h0: number, h1: number) => {
    const c = (u0 + u1) / 2, w = u1 - u0; for (const u of [u0 - 0.05, u1 + 0.05]) pon(g, MARCO, p, u, h0, 0.1, h1 - h0, 0.09);
    for (const h of [h0 - 0.1, h1]) pon(g, MARCO, p, c, h, w + 0.2, 0.1, 0.1);
  };
  for (const [p, u0, u1, h0, h1] of VIDRIERAS) marco(p, u0, u1, h0, h1);
  // banderolas sobre las vidrieras del ala
  for (const [u0, u1] of [[4.35, 6.8], [7.6, 9.8], [10.5, 12.6]]) { pon(g, MARCO, CALLE, (u0 + u1) / 2, 2.92, u1 - u0 + 0.1, 0.36, 0.05); for (let i = 0; i < 3; i++) pon(f, 0x2e2622, CALLE, u0 + ((i + 0.5) * (u1 - u0)) / 3, 2.96, (u1 - u0) / 3 - 0.09, 0.27, 0.01, 0.05); }

  // ---------- la puerta roja doble del ala
  marco(CALLE, 7.9, 9.5, 0, 2.3);
  for (const s of [-1, 1]) { const u = 8.7 + s * 0.4; pon(g, ROJO, CALLE, u, 0.02, 0.77, 2.24, 0.05); pon(f, 0x35282a, CALLE, u, 1.1, 0.48, 0.82, 0.01, 0.05); pon(f, 0x35282a, CALLE, u, 1.9, 0.3, 0.14, 0.01, 0.05); pon(f, 0x7a241d, CALLE, u, 0.22, 0.52, 0.62, 0.015, 0.05); pon(f, 0xc9b377, CALLE, 8.7 + s * 0.09, 0.95, 0.05, 0.17, 0.05, 0.05); }

  // ---------- la entrada vidriada de Moreno, con su techito a dos aguas
  const u0 = PUERTA[0] + 9.6, u1 = PUERTA[1] + 9.6, um = (u0 + u1) / 2;
  marco(FRENTE, u0, u1, 0, 2.55); pon(g, 0x1b1a1a, FRENTE, um, 0.02, u1 - u0, 2.5, 0.02);
  for (const u of [u0 + 0.45, um, u1 - 0.45]) pon(f, 0x9aa3a8, FRENTE, u, 0.02, 0.05, 2.5, 0.03, 0.03);
  for (const [a, b] of [[u0, u0 + 0.45], [u1 - 0.45, u1]]) pon(g, 0x56676f, FRENTE, (a + b) / 2, 0.1, b - a - 0.08, 2.35, 0.02, 0.02);
  pon(f, 0xd8d4c8, FRENTE, um - 0.28, 0.55, 0.42, 1.55, 0.02, 0.02); pon(f, 0xcfc9bb, FRENTE, um + 0.3, 0.55, 0.4, 1.5, 0.02, 0.02); // las cortinas que se ven adentro
  { const a = u0 - 0.15, b = u1 + 0.15, c = (a + b) / 2, base = 3.02, cima = 3.95, sale = 0.95, l = Math.hypot((b - a) / 2, cima - base), giro = Math.atan2(cima - base, (b - a) / 2);
    for (const s of [-1, 1]) {
      g.suma('pintado', new T.BoxGeometry(l + 0.1, 0.09, sale).rotateZ(-s * giro).translate(c + (s * (b - a)) / 4, y + (base + cima) / 2, sale / 2).applyMatrix4(FRENTE.en), 0x2b303b);
      palo(g, MARCO, FRENTE, [c + (s * (b - a)) / 2, base - 0.04, sale], [c, cima - 0.04, sale], 0.12);
      palo(g, MARCO, FRENTE, [c + (s * (b - a - 0.2)) / 2, base - 0.55, 0.05], [c + (s * (b - a - 0.2)) / 2, base, sale - 0.08], 0.1);
      palo(g, MARCO, FRENTE, [c + (s * (b - a - 0.2)) / 2, base - 0.03, 0.02], [c + (s * (b - a - 0.2)) / 2, base - 0.03, sale], 0.11);
    }
    palo(f, MARCO, FRENTE, [c, base, sale], [c, cima, sale], 0.09);
    pon(g, 0x8f887c, FRENTE, um, -0.4, u1 - u0 + 0.5, 0.42, 0.55); // el escalón
  }
  // apliques
  for (const [p, u] of APLIQUES) pon(g, 0xd9d6cc, p, u, 2.45, 0.14, 0.22, 0.14);

  // ---------- el cartel en poste, sobre su cantero, y los conos de Moreno
  { const [x, z] = CARTEL, h = suelo(x, z) + 0.17;
    g.caja('pintado', 1.7, 0.2, 1.7, x, h - 0.03, z, 0x8f8b82); g.caja('pintado', 1.45, 0.02, 1.45, x, h + 0.16, z, 0x4d4033);
    for (let i = 0; i < 16; i++) f.suma('pintado', new T.ConeGeometry(0.07, 0.2, 4).translate(x - 0.6 + 1.2 * azarDe(i, 3), h + 0.26, z - 0.6 + 1.2 * azarDe(i, 9)), i % 2 ? 0x6d8440 : 0x8a7d4c);
    g.suma('pintado', new T.CylinderGeometry(0.05, 0.07, 2.1, 8).translate(x, h + 1.2, z), 0x24221f); g.suma('pintado', new T.CylinderGeometry(0.09, 0.12, 0.25, 8).translate(x, h + 0.3, z), 0x24221f);
    g.caja('pintado', 1.06, 0.72, 0.1, x, h + 2.15, z, 0x3a2a22); f.caja('pintado', 1.14, 0.07, 0.13, x, h + 2.87, z, 0x24221f);
  }
  for (const [x, z] of [[-5.6, 4.6], [-4.5, 4.9], [-3.4, 5.1]] as P[]) {
    const h = suelo(x, z) + 0.17; g.caja('pintado', 0.34, 0.04, 0.34, x, h, z, 0x26282a); g.suma('pintado', new T.ConeGeometry(0.13, 0.66, 10).translate(x, h + 0.37, z), 0xe8611c);
    f.suma('pintado', new T.CylinderGeometry(0.066, 0.087, 0.11, 10).translate(x, h + 0.36, z), 0xf1efe8);
  }

  const p = new Piezas(); vereda(p, suelo);
  return { gruesa: g, fina: f, piso: p, fotos: m, y };
}

/** Dónde está el poste con el cartel, en el cantero del cordón de Elordi. */
export const CARTEL: P = [3.7, 1.3];
const APLIQUES: [Pared, number][] = [[BAJO, 5.75], [FRENTE, 4.0], [CALLE, 4], [CALLE, 7.2], [CALLE, 10.15], [CALLE, 13]];
/** Vidrieras: pared, desde, hasta, alto de abajo y de arriba, y qué dicen en letras blancas y de color. */
const VIDRIERAS: [Pared, number, number, number, number, string, string][] = [
  [BAJO, 0.55, 5.45, 0.5, 3.0, 'OUTLET', 'SILLONES'],
  [CHAFLAN, 0.3, 3.25, 0.5, 3.35, 'LIQUIDACIÓN', 'BLANQUERÍA'],
  [CALLE, 1.55, 3.4, 0.55, 2.85, 'LIQUIDACIÓN', 'SILLONES'],
  [CALLE, 4.35, 6.8, 0.55, 2.75, 'LIQUIDACIÓN', 'BLANQUERÍA'],
  [CALLE, 10.5, 12.6, 0.55, 2.75, 'LIQUIDACIÓN', 'SILLONES'],
];
/** El borde de la vereda, del lado de la calle: Elordi, la curva del cordón y Moreno. */
const BORDE: P[] = [[5.55, -16], [5.55, 5.9], [5, 8.4], [3.1, 10.2], [0.7, 10.75], [-12, 10.4]];
function vereda(p: Piezas, suelo: Suelo) {
  /** Hasta dónde llega la vereda hacia +x, a la altura z. */
  const hasta = (z: number) => { if (z <= 5.9) return 5.55; for (let i = 1; i < BORDE.length - 2; i++) { const [a, b] = [BORDE[i], BORDE[i + 1]]; if (z <= b[1]) return a[0] + ((z - a[1]) / (b[1] - a[1])) * (b[0] - a[0]); } return 0.7; };
  const paso = 0.6, SUBE = 0.17, TONOS = [0x8a8681, 0x827e79, 0x928d86];
  for (let k = 0; ; k++) {
    const z0 = -16 + k * paso, z1 = Math.min(10.6, z0 + paso); if (z0 >= 10.6) break;
    const fin = hasta((z0 + z1) / 2), desde = z0 >= 0.8 ? -12 : z0 >= 0 ? -5.8 : z0 >= -2.6 ? -2.6 - z0 - paso : 0;
    for (let x = desde, i = 0; x < fin - 0.02; x += paso, i++) {
      const x1 = Math.min(fin, x + paso), rojizo = x > 1.5 && z0 > -0.5 && z0 < 4; // el paño de adoquín junto al cartel
      tendido(p, 0x55514d, suelo, [[x, z0], [x1, z0], [x1, z1], [x, z1]], SUBE - 0.006, 2);
      tendido(p, rojizo ? (i % 2 ? 0x8d6a5c : 0x9a7565) : TONOS[Math.floor(azarDe(i * 7 + 1, k * 3 + 2) * 3)], suelo, [[x + 0.012, z0 + 0.012], [x1 - 0.012, z0 + 0.012], [x1 - 0.012, z1 - 0.012], [x + 0.012, z1 - 0.012]], SUBE, 2);
    }
  }
}

/** Vidrieras, gigantografías y carteles. En letras comunes: sin logos. */
export function cartelesDeco(y: number): T.Group {
  const g = new T.Group(), hoja = laminas(g, y);
  const letras = (c: CanvasRenderingContext2D, t: string, x: number, h: number, alto: number, ancho: number, tipo = '800 # Arial, sans-serif') => { c.font = tipo.replace('#', `${Math.round(alto)}px`); c.fillText(t, x, h, ancho); };
  const amarillo = (c: CanvasRenderingContext2D, w: number, h: number) => {
    c.fillStyle = CREMA; c.fillRect(0, 0, w, h); c.fillStyle = '#23262b'; letras(c, 'COLCHONES Y SOMMIERS', w * 0.4, h * 0.53, h * 0.6, w * 0.72);
    c.fillRect(w * 0.79, h * 0.12, w * 0.19, h * 0.76); c.fillStyle = CREMA; letras(c, 'KING KOIL', w * 0.885, h * 0.52, h * 0.4, w * 0.17);
  };
  VIDRIERAS.forEach(([p, u0, u1, h0, h1, blanco, color], n) => hoja(p, (u0 + u1) / 2, h0, u1 - u0, h1 - h0, 0.03, 0.5, 512, (c, w, h) => {
    const fondo = c.createLinearGradient(0, 0, w, h); fondo.addColorStop(0, '#5d6f7c'); fondo.addColorStop(0.45, '#2c2f34'); fondo.addColorStop(1, '#3f3a36'); c.fillStyle = fondo; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) { c.fillStyle = ['#8c7a6a', '#b9b2a4', '#6e5b52', '#9aa0a6'][(i + n) % 4]; const x = w * (0.04 + i * 0.25); c.fillRect(x, h * (0.72 - 0.08 * azarDe(i, n)), w * 0.2, h * 0.22); c.fillRect(x, h * (0.6 - 0.08 * azarDe(i, n)), w * 0.05, h * 0.2); } // sillones y bases adentro
    c.fillStyle = '#4a2c24'; c.fillRect(w / 2 - 3, 0, 6, h);
    const banda = Math.min(h * 0.2, w * 0.11); c.save(); amarillo(c, w, banda); c.restore();
    const t = Math.min(h * 0.22, (w * 1.45) / blanco.length); c.fillStyle = '#f6f4ee'; letras(c, blanco, w / 2, h * 0.5, t, w * 0.94, '900 # "Arial Narrow", Impact, sans-serif');
    c.fillStyle = '#e884c4'; letras(c, color, w * 0.45, h * 0.73, t * 0.82, w * 0.75, '900 # "Arial Narrow", Impact, sans-serif'); c.fillStyle = '#f6f4ee'; letras(c, 'DECO', w * 0.87, h * 0.9, h * 0.08, w * 0.2);
  }));
  // los amarillos de arriba de las puertas
  hoja(FRENTE, PUERTA[0] + 9.6 + 1.1, 2.62, 2.2, 0.3, 0.12, 0.4, 512, amarillo);
  hoja(CALLE, 8.7, 2.45, 1.9, 0.34, 0.12, 0.4, 512, amarillo);

  // ---------- gigantografías: un colchón a la izquierda, alguien que duerme a la derecha del canto
  const colchon = (c: CanvasRenderingContext2D, w: number, h: number) => {
    c.fillStyle = '#d9d4c8'; c.fillRect(0, 0, w, h); c.fillStyle = '#6f6a63'; c.beginPath(); c.moveTo(w * 0.05, h * 0.42); c.lineTo(w * 0.8, h * 0.12); c.lineTo(w, h * 0.26); c.lineTo(w * 0.24, h * 0.62); c.fill();
    c.fillStyle = '#efece4'; c.beginPath(); c.moveTo(w * 0.05, h * 0.42); c.lineTo(w * 0.24, h * 0.62); c.lineTo(w * 0.24, h * 0.75); c.lineTo(w * 0.05, h * 0.54); c.fill();
    c.fillStyle = '#4c4944'; c.beginPath(); c.moveTo(w * 0.24, h * 0.62); c.lineTo(w, h * 0.26); c.lineTo(w, h * 0.38); c.lineTo(w * 0.24, h * 0.75); c.fill();
    c.fillStyle = CREMA; c.fillRect(0, h * 0.72, w, h * 0.28); c.fillStyle = '#1f2a44'; c.fillRect(w * 0.2, h * 0.76, w * 0.6, h * 0.2); c.fillStyle = '#f3e7b0'; letras(c, 'KING KOIL', w / 2, h * 0.835, h * 0.085, w * 0.54); letras(c, 'colchones y sommiers', w / 2, h * 0.92, h * 0.045, w * 0.5);
  };
  const duerme = (c: CanvasRenderingContext2D, w: number, h: number) => {
    c.fillStyle = '#cdb99c'; c.fillRect(0, 0, w, h); c.fillStyle = '#f2ede2'; c.beginPath(); c.ellipse(w * 0.5, h * 0.52, w * 0.52, h * 0.2, -0.25, 0, 7); c.fill(); // la almohada
    c.fillStyle = '#5a3d2b'; c.beginPath(); c.ellipse(w * 0.6, h * 0.34, w * 0.27, h * 0.2, 0.5, 0, 7); c.fill(); c.fillStyle = '#d9a27c'; c.beginPath(); c.ellipse(w * 0.53, h * 0.39, w * 0.17, h * 0.15, 0.7, 0, 7); c.fill();
    c.strokeStyle = '#6a4332'; c.lineWidth = w * 0.014; for (const [a, b] of [[0.47, 0.37], [0.56, 0.42]]) { c.beginPath(); c.arc(w * a, h * b, w * 0.028, 0.2, 2.6); c.stroke(); }
    c.fillStyle = '#d9a27c'; c.beginPath(); c.ellipse(w * 0.36, h * 0.55, w * 0.2, h * 0.045, -0.5, 0, 7); c.fill();
    c.fillStyle = CREMA; c.beginPath(); c.moveTo(0, h * 0.76); c.quadraticCurveTo(w * 0.5, h * 0.62, w, h * 0.7); c.lineTo(w, h); c.lineTo(0, h); c.fill();
  };
  /** Un ventanal con su foto, recortado por la pendiente del techo: `izq` y `der` son los altos de arriba en sus dos bordes. */
  const ventanal = (p: Pared, u0: number, u1: number, h0: number, izq: number, der: number, dibuja: typeof colchon | null, claro = false) => {
    const alto = Math.max(izq, der) - h0;
    hoja(p, (u0 + u1) / 2, h0, u1 - u0, alto, 0.035, 0.35, 512, (c, w, h) => {
      const k = h / alto, a = h - (izq - h0) * k, b = h - (der - h0) * k; c.beginPath(); c.moveTo(0, a); c.lineTo(w, b); c.lineTo(w, h); c.lineTo(0, h); c.closePath(); c.clip();
      if (dibuja) dibuja(c, w, h); else { const v = c.createLinearGradient(0, 0, w, h); v.addColorStop(0, claro ? '#f2efe6' : '#cfd8de'); v.addColorStop(0.5, claro ? '#dcd8cc' : '#8fa0ad'); v.addColorStop(1, claro ? '#c3bfb2' : '#5b6872'); c.fillStyle = v; c.fillRect(0, 0, w, h); if (claro) { c.fillStyle = '#8d877a'; c.fillRect(w * 0.48, 0, w * 0.025, h); c.fillRect(0, h * 0.62, w, h * 0.02); } }
      c.strokeStyle = '#7d3a2e'; c.lineWidth = w * 0.06; c.beginPath(); c.moveTo(0, a); c.lineTo(w, b); c.lineTo(w, h); c.lineTo(0, h); c.closePath(); c.stroke();
    });
  };
  ventanal(FRENTE, 4.15, 6.85, 4.1, 7.2, 8.7, colchon);
  ventanal(FRENTE, 1.9, 3.75, 4.9, 5.9, 6.9, null); // el triangulito de vidrio
  ventanal(CHAFLAN, 0.18, 2.6, 4.1, 8.7, 7.65, duerme);
  ventanal(CALLE, 1.2, 3.15, 5, 7.2, 7.3, null, true); ventanal(CALLE, 3.65, 5.5, 4.6, 6.8, 5.1, null, true);
  ventanal(BAJO, 1.6, 4.6, 3.5, 3.6, 3.6, null); ventanal(BAJO, 1.6, 3.1, 3.55, 3.65, 4.8, null); ventanal(BAJO, 3.1, 4.6, 3.55, 4.8, 3.65, null);

  // ---------- los "DECO" verticales, uno de cada lado del canto, y el del poste
  const vertical = (c: CanvasRenderingContext2D, w: number, h: number) => {
    c.fillStyle = '#1c1e22'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8f9296'; c.lineWidth = w * 0.03; c.strokeRect(w * 0.04, w * 0.04, w * 0.92, h - w * 0.08);
    c.fillStyle = '#f4f4f1'; [...'DECO'].forEach((l, i) => letras(c, l, w / 2, h * (0.13 + i * 0.2), h * 0.17, w * 0.82, '700 # Arial, sans-serif')); letras(c, '▪▪▪store', w / 2, h * 0.93, h * 0.045, w * 0.84);
  };
  hoja(CHAFLAN, 3.12, 3.7, 0.82, 3.7, 0.09, 0.6, 128, vertical); hoja(CALLE, 0.55, 3.95, 0.82, 3.6, 0.09, 0.6, 128, vertical);
  for (const s of [-1, 1]) {
    const l = document.createElement('canvas'); l.width = 256; l.height = 168; const c = l.getContext('2d')!; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#4a2f24'; c.fillRect(0, 0, 256, 168); c.strokeStyle = '#d8cbb4'; c.lineWidth = 5; c.strokeRect(9, 9, 238, 150);
    c.fillStyle = '#f4efe3'; letras(c, 'DECO', 128, 72, 76, 210); letras(c, 'colchones · muebles', 128, 134, 22, 210);
    const map = new T.CanvasTexture(l); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    const q = new T.Mesh(new T.PlaneGeometry(0.98, 0.64), new T.MeshLambertMaterial({ map })), alto = y + 2.66; if (s < 0) q.rotation.y = Math.PI; q.position.set(CARTEL[0], alto, CARTEL[1] + s * 0.056); g.add(q);
  }
  banar(g, y, APLIQUES, 2.56, 0.7, 2.8);
  return g;
}
