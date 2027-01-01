import * as T from 'three';
import { ADORNOS } from './adornos';
import { CUADRA } from './cuadra779';
import { maqueta } from './maqueta';
import type { Fotos } from './maqueta';
import { Piezas } from './piezas';
import type { Obra, Punto, Suelo } from './singulares';
import { azarDe } from './suelos';

// El edificio del mural verde (el de Pantera), en las coordenadas de cuadra779.ts: pilares de piedra, locales en planta baja, el alero grande de madera con
// pérgolas en las puntas, la terraza vidriada del primer piso y el mural en la medianera que mira a Drury. De capturas de calle solo miradas; medidas a ojo.
// El mural es un dibujo propio en el mismo tono (cerro verde, un personaje), no una copia del real.
export { CUADRA };
const F = -3;
export const PLANTAS: Record<string, Punto[]> = { '815953960': [[74.4, F], [90.4, F], [90.7, -28.5], [74.7, -28.8]] };

const MADERA = 0xb0672f, MARCO = 0x35383c, VIDRIO = 0x263440, FIERRO = 0x2a2d30, CLARO = 0xeeece6, TEJA = '#34383e';
const PIEDRA = '#c3b49c', REVOQUE = '#e8e5dd';

export function cuadra779c(suelo: Suelo): Obra & { fotos: Fotos; piso: Piezas; y: number } {
  const { g, f, m, piso, pega, barra, vano, muro, tri } = maqueta(suelo, { marco: MARCO, vidrio: VIDRIO });
  const y = piso([74.4, 90.4, -28.6, F]) - 0.03, b = y, [x0, x1] = [74.4, 90.4];

  // el cuerpo: planta baja retirada, los altos y el fondo; el muro blanco de la punta que sube más
  muro('revoque', REVOQUE, [x0, x1, -28.6, F - 0.15], b - 1, b + 4.6);
  muro('revoque', '#3b3f44', [x0 + 0.9, x1 - 0.5, -12, F - 1.1], b + 4.6, b + 7.5);
  muro('revoque', REVOQUE, [x0 + 0.9, x1, -28.6, -12], b + 4.6, b + 6.4);
  muro('revoque', REVOQUE, [x0, x0 + 0.9, -12, F], b + 4.6, b + 8.3);
  m.bloque('chapa', TEJA, [x0 + 0.85, x1 - 0.2, -12.2, F - 0.5], b + 7.5, b + 7.68);
  m.bloque('chapa', TEJA, [x0 + 0.8, x1 + 0.1, -28.7, -12], b + 6.4, b + 6.56);

  // pilares de piedra y los locales entre ellos
  const pilar = (u: number, ancho: number, alto = 4.25) => muro('piedra', PIEDRA, [u - ancho / 2, u + ancho / 2, F - 0.2, F + 0.2], b - 0.5, b + alto);
  muro('revoque', REVOQUE, [x0, x0 + 0.7, F - 0.2, F + 0.18], b - 0.5, b + 4.6);
  pilar(77.85, 0.85); pilar(81.4, 0.95); pilar(84.85, 0.95); pilar(87.75, 0.6); pilar(90.15, 0.5);
  const local = (u: number, ancho: number, tono: number, cartel: number, alto = 3.9) => {
    pega(g, MARCO, 's', F - 0.15, u, b + 0.02, ancho, alto, 0.05); pega(g, tono, 's', F - 0.15, u, b + 0.1, ancho - 0.12, alto - 0.16, 0.02, 0.05);
    pega(g, cartel, 's', F - 0.15, u, b + 2.35, ancho - 0.3, 0.9, 0.02, 0.07); pega(f, MARCO, 's', F - 0.15, u, b + 2.3, ancho, 0.07, 0.05, 0.06);
    for (const d of [-0.28, 0.2]) pega(f, MARCO, 's', F - 0.15, u + d * ancho, b + 0.05, 0.06, 2.3, 0.05, 0.06);
  };
  // wü (la puerta angosta y el paño blanco), örök, la entrada de Pantera, el local blanco y Àdore
  vano('s', F - 0.15, 75.8, b, 1, 2.4); pega(g, CLARO, 's', F - 0.15, 75.8, b + 2.55, 1.2, 1.5, 0.08); pega(g, CLARO, 's', F - 0.15, 76.9, b + 0.6, 1.05, 3.45, 0.08);
  local(79.65, 2.6, 0x3a4348, 0xc9d2c8); for (let i = 0; i < 27; i++) pega(f, [0xc9342c, 0x2f7fd0, 0xe8c33c, 0x3fae5a, 0xe8e0cc, 0x222222][i % 6], 's', F - 0.15, 78.75 + (i % 9) * 0.22, b + 0.45 + Math.floor(i / 9) * 0.6, 0.13, 0.25 + azarDe(i, 7) * 0.2, 0.02, 0.07);
  // la entrada: hueco con la reja blanca dibujada
  pega(g, 0x201c19, 's', F - 0.15, 83.12, b, 2.4, 3.9, 0.04); pega(g, 0x8a5a34, 's', F - 0.15, 83.12, b + 2.55, 2.4, 1.3, 0.06);
  for (const s of [-1, 1]) {
    const c = 83.12 + s * 0.55, z = F - 0.05;
    for (const dx of [-0.5, 0.5]) barra(g, CLARO, [c + dx, b + 0.05, z], [c + dx, b + 2.35, z], 0.05);
    for (const h of [0.05, 2.35]) barra(g, CLARO, [c - 0.5, b + h, z], [c + 0.5, b + h, z], 0.05);
    for (const [p, q] of [[[-0.5, 0.4], [0.1, 1.5]], [[0.1, 1.5], [0.5, 0.9]], [[-0.5, 1.7], [0.5, 2.3]], [[-0.3, 0.05], [0.5, 1.9]], [[-0.5, 1.1], [0.2, 0.3]], [[0.2, 0.3], [0.5, 0.5]]] as const) barra(f, CLARO, [c + s * p[0], b + p[1], z], [c + s * q[0], b + q[1], z], 0.035);
  }
  local(86.35, 2.1, 0x35404a, 0xf0ede6); for (const [dx, h] of [[-0.55, 3.35], [0.1, 3.45], [0.65, 3.2]]) f.suma('pintado', new T.TorusGeometry(0.2, 0.035, 5, 14).translate(86.35 + dx, b + h, F - 0.04), 0xd9a441);
  local(89.0, 1.9, 0x303a42, 0x2b333a);
  for (let i = 0; i < 20; i++) pega(f, [0xe8a6c0, 0xbfe0e8, 0xf0e4a0, 0xc8e6b0][i % 4], 's', F - 0.15, 88.45 + (i % 5) * 0.27, b + 0.5 + Math.floor(i / 5) * 0.42, 0.18, 0.24, 0.02, 0.07);
  // la placa del 713 y las cartas del restaurante
  pega(g, 0x2a2d30, 's', F, 81.4, b + 0.25, 0.75, 0.55, 0.23); pega(f, 0x2a2d30, 's', F, 81.05, b + 1.6, 0.4, 0.6, 0.23); pega(f, 0xc9342c, 's', F, 84.85, b + 1.55, 0.42, 0.55, 0.23);
  for (const u of [77.85, 81.4, 84.85, 87.75]) pega(f, FIERRO, 's', F, u, b + 2.75, 0.2, 0.3, 0.12, 0.2);

  // ---------- el alero grande de madera sobre el medio, con su frente blanco
  const [a0, a1] = [78.4, 87.6], sale = 1.35;
  g.caja('pintado', a1 - a0, 0.12, sale + 0.2, (a0 + a1) / 2, b + 4.32, F + (sale - 0.2) / 2, MADERA);
  for (let x = a0 + 0.2; x < a1; x += 0.28) f.caja('pintado', 0.025, 0.02, sale, x, b + 4.3, F + sale / 2, 0x7c451e);
  g.caja('pintado', a1 - a0, 0.5, 0.18, (a0 + a1) / 2, b + 4.44, F + sale, CLARO);
  g.caja('pintado', a1 - a0, 0.14, sale, (a0 + a1) / 2, b + 4.44, F + sale / 2, 0x8b8e90);
  for (let x = a0 + 1; x < a1; x += 1.8) f.caja('pintado', 0.24, 0.03, 0.24, x, b + 4.29, F + 0.7, 0x2a2d30);
  // las pérgolas de las puntas, con sus tornapuntas
  for (const [p0, p1] of [[74.5, 78.3], [87.7, 90.3]]) {
    for (let x = p0 + 0.15; x < p1; x += 0.55) { barra(g, MADERA, [x, b + 4.62, F], [x, b + 4.75, F + 1.35], 0.13); }
    barra(g, CLARO, [p0, b + 4.48, F + 1.15], [p1, b + 4.48, F + 1.15], 0.2); barra(g, MADERA, [p0, b + 4.45, F + 0.1], [p1, b + 4.45, F + 0.1], 0.16);
    for (const x of [p0 + 0.25, p1 - 0.25]) barra(g, MADERA, [x, b + 2.9, F + 0.25], [x, b + 4.45, F + 1.1], 0.14);
  }
  // ---------- la terraza vidriada: baranda, paños oscuros y parantes claros
  const zt = F - 0.55;
  pega(g, VIDRIO, 's', F - 1.1, (x0 + 0.9 + x1 - 0.5) / 2, b + 4.7, x1 - x0 - 1.5, 2.65, 0.05);
  for (let x = x0 + 1; x <= x1 - 0.5; x += 1.6) pega(g, 0x8f918e, 's', F - 1.1, x, b + 4.65, 0.09, 2.85, 0.14);
  for (const h of [5.75, 6.3, 7.35]) pega(f, 0x8f918e, 's', F - 1.1, (x0 + x1) / 2 + 0.2, b + h, x1 - x0 - 1.5, 0.07, 0.12);
  barra(g, FIERRO, [x0 + 0.9, b + 5.55, F + 0.15], [x1 - 0.1, b + 5.55, F + 0.15], 0.07);
  for (let x = x0 + 1; x < x1; x += 0.22) barra(f, FIERRO, [x, b + 4.6, F + 0.15], [x, b + 5.55, F + 0.15], 0.025);
  for (const x of [x0 + 0.95, 78.4, 81.5, 84.6, 87.6, x1 - 0.15]) barra(g, 0x8f918e, [x, b + 4.6, zt], [x, b + 7.55, zt], 0.09);
  barra(g, FIERRO, [x0 + 0.9, b + 7.55, F - 0.35], [x1 - 0.2, b + 7.55, F - 0.35], 0.16);
  // faroles de la terraza y las mesas que se adivinan
  for (let x = 76.5; x < 90; x += 2.3) { f.caja('pintado', 0.5, 0.05, 0.5, x, b + 5.25, F - 0.75, 0x6a4a30); barra(f, FIERRO, [x, b + 4.6, F - 0.75], [x, b + 5.25, F - 0.75], 0.05); }

  // ---------- los palos de la bandera en el primer pilar
  barra(g, 0xb8bcc0, [77.85, b + 2.6, F + 0.25], [77.3, b + 4.1, F + 1.25], 0.045);
  for (let i = 0; i < 3; i++) g.suma('pintado', new T.BoxGeometry(0.34, 0.95, 0.02).rotateZ(0.12).translate(77.08 - i * 0.015, b + 3.55 - i * 0.02, F + 1.22 + i * 0.012), i === 1 ? 0xf4f4f0 : 0x74acdf);

  // ---------- la vereda: árboles jóvenes pelados en sus canteros, rosales, canasto, cartel bandera y carteles bajos
  for (const [x, z] of [[78.9, 1.5], [82.6, 1.4], [85.6, 1.5], [88.6, 1.4]]) {
    const s = suelo(x, z) + 0.17; g.caja('pintado', 1.5, 0.05, 1.1, x, s - 0.01, z, 0x6a6a42);
    const rama = (p: T.Vector3Tuple, largo: number, dx: number, dz: number, gro: number, n: number) => {
      const q: T.Vector3Tuple = [p[0] + dx * largo, p[1] + largo, p[2] + dz * largo]; barra(n > 1 ? g : f, 0x6a5246, p, q, gro);
      if (n > 0) for (let i = 0; i < 3; i++) rama([p[0] + dx * largo * (0.55 + i * 0.22), p[1] + largo * (0.55 + i * 0.22), p[2] + dz * largo * (0.55 + i * 0.22)], largo * 0.55, dx + (azarDe(i, x + n) - 0.5) * 1.3, dz + (azarDe(i + 5, x + n) - 0.5) * 0.9, gro * 0.55, n - 1);
    };
    rama([x, s, z], 2.1, 0, 0, 0.09, 2);
    for (let i = 0; i < 22; i++) f.suma('pintado', new T.IcosahedronGeometry(0.035, 0).translate(x + (azarDe(i, x) - 0.5) * 1.5, s + 1.6 + azarDe(i, x + 3) * 1.8, z + (azarDe(i, x + 7) - 0.5)), 0x9a3a2a);
    for (let i = 0; i < 2; i++) { const u = x - 0.4 + i * 0.75; g.suma('pintado', new T.IcosahedronGeometry(0.27, 1).scale(1, 0.75, 1).translate(u, s + 0.2, z + 0.1), 0x47622c); for (let k = 0; k < 5; k++) f.suma('pintado', new T.IcosahedronGeometry(0.06, 0).translate(u + (azarDe(k, u) - 0.5) * 0.4, s + 0.38, z + 0.2 + (azarDe(k, u + 1) - 0.5) * 0.3), 0xf2efe6); }
  }
  { // el canasto de alambre y el cartel bandera
    let x = 80.4; let s = suelo(x, 1.9) + 0.17;
    for (const d of [-0.32, 0.32]) barra(g, FIERRO, [x + d, s, 1.9], [x + d, s + 1.35, 1.9], 0.05);
    for (const h of [0.6, 1.3]) { for (const dz of [-0.22, 0.22]) g.caja('pintado', 0.72, 0.04, 0.04, x, s + h, 1.9 + dz, FIERRO); for (const dx of [-0.34, 0.34]) g.caja('pintado', 0.04, 0.04, 0.46, x + dx, s + h, 1.9, FIERRO); }
    for (let i = 0; i <= 9; i++) for (const dz of [-0.22, 0.22]) barra(f, FIERRO, [x - 0.33 + i * 0.073, s + 0.62, 1.9 + dz], [x - 0.33 + i * 0.073, s + 1.32, 1.9 + dz], 0.015);
    x = 81.7; s = suelo(x, 1.6) + 0.17; barra(g, 0xc8ccd0, [x, s, 1.6], [x, s + 3.1, 1.6], 0.035);
    g.suma('pintado', new T.ExtrudeGeometry(new T.Shape([[0, 0.7], [0.5, 0.9], [0.62, 2.2], [0.35, 2.9], [0, 3.1]].map(([u, v]) => new T.Vector2(u, v))), { depth: 0.015, bevelEnabled: false }).translate(x, s, 1.6), 0xe6e2da);
  }
  g.incluir(ADORNOS['maceta-pastos'].modelo({ alto: 1.1 }), new T.Matrix4().makeTranslation(74.9, suelo(74.9, -2.4) + 0.17, -2.4));

  // ---------- el mural de la medianera (mira hacia Drury, por encima de Tierra Sureña): el tímpano que sube en punta
  tri('revoque', REVOQUE, [[x0 + 0.01, b + 4.6, -12], [x0 + 0.01, b + 8.3, -12], [x0 + 0.01, b + 4.6, -18]]);
  return { gruesa: g, fina: f, piso: new Piezas(), fotos: m, y };
}

/** El mural, dibujado acá, y los nombres en letras comunes. */
export function cartelesCuadra779c(y: number, suelo: Suelo): T.Group {
  const g = new T.Group();
  const hoja = (ancho: number, alto: number, x: number, h: number, z: number, pinta: (c: CanvasRenderingContext2D, w: number, a: number) => void, { giro = 0, fondo = true, px = 512 } = {}) => {
    const l = document.createElement('canvas'); l.width = px; l.height = Math.round((px * alto) / ancho); const c = l.getContext('2d')!; c.textAlign = 'center'; c.textBaseline = 'middle'; pinta(c, px, l.height);
    const map = new T.CanvasTexture(l); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    const q = new T.Mesh(new T.PlaneGeometry(ancho, alto), new T.MeshLambertMaterial({ map, transparent: !fondo, alphaTest: fondo ? 0 : 0.4 })); q.position.set(x, h, z); q.rotation.y = giro; g.add(q);
  };
  const texto = (t: string, color: string, fuente: string, fondo?: string) => (c: CanvasRenderingContext2D, w: number, a: number) => { if (fondo) { c.fillStyle = fondo; c.fillRect(0, 0, w, a); } c.fillStyle = color; c.font = fuente.replace('#', `${Math.round(a * 0.7)}px`); c.fillText(t, w / 2, a * 0.54, w - 12); };
  const SANS = '700 # Arial, sans-serif';
  hoja(5.6, 0.75, 83.2, y + 5.35, -2.72, (c, w, a) => { c.fillStyle = '#f6f5f0'; c.font = `500 ${Math.round(a * 0.95)}px "Arial Narrow", Arial, sans-serif`; [...'PANTERA'].forEach((q, i) => c.fillText(q, ((i + 0.5) * w) / 7, a * 0.54)); }, { fondo: false, px: 1024 });
  hoja(1.6, 0.28, 79.5, y + 5.75, -2.7, texto('STELLA ARTOIS', '#f4efdc', SANS, '#33302a'));
  for (const x of [79.6, 82.3, 85, 87.7]) hoja(0.75, 0.6, x, y + 6.75, -4.02, (c, w, a) => { // una cara de felino en líneas, de dibujo propio
    c.strokeStyle = '#d8dee2'; c.lineWidth = w * 0.035; c.beginPath(); c.moveTo(w * 0.2, a * 0.1); c.lineTo(w * 0.38, a * 0.3); c.lineTo(w * 0.62, a * 0.3); c.lineTo(w * 0.8, a * 0.1); c.lineTo(w * 0.82, a * 0.55); c.lineTo(w * 0.5, a * 0.92); c.lineTo(w * 0.18, a * 0.55); c.closePath(); c.stroke();
    for (const u of [0.36, 0.64]) { c.beginPath(); c.moveTo(w * (u - 0.08), a * 0.47); c.lineTo(w * (u + 0.08), a * 0.52); c.stroke(); } c.beginPath(); c.moveTo(w * 0.42, a * 0.7); c.lineTo(w * 0.5, a * 0.76); c.lineTo(w * 0.58, a * 0.7); c.stroke();
  }, { fondo: false });
  hoja(1, 0.62, 75.8, y + 3.3, -3.05, texto('wü', '#3a3a38', SANS));
  hoja(2.1, 0.55, 79.65, y + 2.95, -3.05, texto('örök', '#ffffff', 'italic 800 # Arial, sans-serif'), { fondo: false });
  hoja(1.6, 0.24, 79.65, y + 2.55, -3.05, texto('OUTDOOR', '#3d4a44', SANS), { fondo: false });
  hoja(1.5, 0.5, 83.12, y + 3.2, -3.06, texto('PANTERA', '#f0e6cf', '600 # Georgia, serif'), { fondo: false });
  hoja(1.5, 0.5, 86.35, y + 2.8, -3.05, texto('indigo', '#6a6f8a', 'italic 500 # Georgia, serif'), { fondo: false });
  hoja(1.35, 0.5, 89, y + 2.8, -3.05, texto('ÀDORE', '#f6f5f0', SANS), { fondo: false });
  hoja(0.5, 0.25, 81.4, y + 0.53, -2.75, texto('713', '#f4f2ea', SANS));
  const t = suelo(85.3, 2.3) + 0.17;
  hoja(1.1, 0.55, 85.3, t + 0.75, 2.3, texto('tikal', '#f0e6d4', 'italic 600 # Georgia, serif', '#5a2a24'));
  // el mural: cielo violáceo, cerros verdes, pinos y un bicho de ojos grandes, todo propio
  hoja(9, 3.9, 74.37, y + 6.4, -7.4, (c, w, a) => {
    c.fillStyle = '#8a86a8'; c.fillRect(0, 0, w, a); c.fillStyle = '#6d6a90'; c.beginPath(); c.moveTo(0, a * 0.35); c.lineTo(w * 0.3, a * 0.08); c.lineTo(w * 0.55, a * 0.3); c.lineTo(w * 0.8, a * 0.05); c.lineTo(w, a * 0.25); c.lineTo(w, a); c.lineTo(0, a); c.fill();
    c.fillStyle = '#4f9a52'; c.beginPath(); c.moveTo(0, a * 0.5); c.quadraticCurveTo(w * 0.25, a * 0.22, w * 0.5, a * 0.45); c.quadraticCurveTo(w * 0.75, a * 0.66, w, a * 0.38); c.lineTo(w, a); c.lineTo(0, a); c.fill();
    for (let i = 0; i < 90; i++) { const x = azarDe(i, 1) * w, yy = a * (0.52 + azarDe(i, 2) * 0.45); c.fillStyle = i % 3 ? '#2f6b3a' : '#78b85a'; c.beginPath(); c.moveTo(x, yy - 24); c.lineTo(x - 11, yy + 6); c.lineTo(x + 11, yy + 6); c.fill(); }
    c.fillStyle = '#d8c58a'; c.beginPath(); c.moveTo(w * 0.52, a * 0.52); c.quadraticCurveTo(w * 0.7, a * 0.75, w * 0.62, a); c.lineTo(w * 0.86, a); c.quadraticCurveTo(w * 0.78, a * 0.7, w * 0.56, a * 0.52); c.fill();
    c.fillStyle = '#5fc3c9'; c.beginPath(); c.ellipse(w * 0.44, a * 0.5, w * 0.11, a * 0.24, 0, 0, Math.PI * 2); c.fill();
    for (const d of [-0.04, 0.04]) { c.fillStyle = '#fff'; c.beginPath(); c.arc(w * (0.44 + d), a * 0.43, w * 0.033, 0, Math.PI * 2); c.fill(); c.fillStyle = '#1d2a30'; c.beginPath(); c.arc(w * (0.44 + d), a * 0.44, w * 0.015, 0, Math.PI * 2); c.fill(); }
    c.strokeStyle = '#1d4a50'; c.lineWidth = 6; c.beginPath(); c.arc(w * 0.44, a * 0.56, w * 0.035, 0.2, Math.PI - 0.2); c.stroke();
  }, { giro: -Math.PI / 2, px: 1024 });
  return g;
}
