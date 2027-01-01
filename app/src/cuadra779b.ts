import * as T from 'three';
import { CUADRA } from './cuadra779';
import { maqueta } from './maqueta';
import type { Fotos } from './maqueta';
import { Piezas } from './piezas';
import type { Obra, Punto, Suelo } from './singulares';
import { azarDe } from './suelos';

// La mitad de Pérez de la cuadra de cuadra779.ts (mismas coordenadas): PST (la regalería baja de chapa oscura y zócalo de piedra), Kplay (el galpón gris a dos
// aguas de los juegos) y Tierra Sureña (la casita roja con pórtico). De capturas de calle solo miradas; medidas a ojo.
export { CUADRA };
const F = -3;
export const PLANTAS: Record<string, Punto[]> = { '815953959': [[53.2, F], [74.4, F], [74.7, -19], [53.5, -19.6]] };

const BLANCO = 0xf1eee6, ROJO = 0xa8392c, FIERRO = 0x2a2d30, VIDRIO = 0x2e3c46, VERDE = 0x4c6b48;
const OSCURA = '#34383e';

export function cuadra779b(suelo: Suelo): Obra & { fotos: Fotos; piso: Piezas; y: number } {
  const { g, f, m, piso, pega, barra, vano, dosAguas, muro, tri } = maqueta(suelo, { alero: 0x4a3426, canto: 0x24272b, marco: BLANCO, vidrio: VIDRIO, techo: OSCURA });
  const y = piso([53.2, 74.4, -19, F]) - 0.03, b = y;
  /** Falda de chapa sobre las vidrieras. */
  const falda = (x0: number, x1: number, h: number, cae: number, sale: number) => {
    tri('chapa', '#3a3e44', [[x0, b + h, F], [x0, b + h - cae, F + sale], [x1, b + h - cae, F + sale], [x0, b + h, F], [x1, b + h - cae, F + sale], [x1, b + h, F]]);
    barra(g, 0x24272b, [x0, b + h - cae, F + sale], [x1, b + h - cae, F + sale], 0.07); for (const x of [x0, x1]) barra(g, 0x24272b, [x, b + h, F], [x, b + h - cae, F + sale], 0.05);
  };
  /** Hastialito sobre una puerta: dos aguas chicas con el canto de color. */
  const portico = (u: number, ancho: number, h: number, canto: number, fondo: string) => {
    dosAguas([u - ancho / 2, u + ancho / 2, F - 0.2, F + 0.85], 'z', b + h, 0.6, 0.18, 'madera', fondo, OSCURA);
    for (const s of [-1, 1]) barra(g, canto, [u + s * (ancho / 2 + 0.18), b + h - 0.02, F + 1.06], [u, b + h + ancho * 0.3 + 0.12, F + 1.06], 0.11);
  };
  /** Mercadería detrás del vidrio. */
  const surtido = (u: number, ancho: number, h: number, filas: number, tonos: number[], at = F) => {
    const n = Math.round(ancho / 0.22);
    for (let k = 0; k < filas; k++) { pega(f, 0x6a4a30, 's', at, u, b + h + k * 0.42, ancho, 0.04, 0.02, 0.07); for (let i = 0; i < n; i++) pega(f, tonos[(i + k * 3) % tonos.length], 's', at, u - ancho / 2 + ((i + 0.5) * ancho) / n, b + h + 0.04 + k * 0.42, 0.13, 0.14 + azarDe(i, k + u) * 0.18, 0.02, 0.07); }
  };
  const ZOCALO = '#b8b0a0';

  // ================= PST: casa baja, chapa oscura empinada, vidrieras de marco rojizo sobre zócalo de piedra
  muro('madera', '#8f4a30', [53.4, 61, -11, F], b - 1, b + 2.75); muro('tablas', '#5f5248', [53.4, 61, -19.4, -11], b - 1, b + 2.75);
  dosAguas([53.4, 61, -11, F], 'x', b + 2.75, 0.68, 0.35, 'tablas', '#4a4038'); m.bloque('chapa', OSCURA, [53.3, 61.05, -19.5, -11], b + 2.75, b + 2.9);
  for (const [u, ancho] of [[55.2, 2.9], [59.75, 1.9]]) {
    muro('piedra', ZOCALO, [u - ancho / 2 - 0.15, u + ancho / 2 + 0.15, F, F + 0.16], b - 0.5, b + 0.78);
    pega(g, ROJO, 's', F, u, b + 0.8, ancho + 0.2, 1.5, 0.06); vano('s', F + 0.02, u, b + 0.9, ancho - 0.1, 1.3, 2); surtido(u, ancho - 0.3, 0.98, 3, [0xd9a441, 0xe8e0cc, 0x6a8a9a, 0x8a4a2c, 0xc9473a], F + 0.02);
  }
  pega(g, ROJO, 's', F, 57.7, b - 0.02, 1.35, 2.35, 0.06); vano('s', F + 0.02, 57.7, b, 1.05, 2.2, 2); muro('piedra', '#8f877d', [57, 58.4, F, F + 0.45], b - 0.5, b + 0.08);
  falda(53.4, 56.9, 2.72, 0.35, 0.75); falda(58.6, 61, 2.72, 0.35, 0.75); portico(57.7, 1.7, 2.45, 0x5a3a28, '#6a3a26');
  pega(g, 0x8a4a26, 's', F + 1.02, 57.7, b + 2.5, 1.6, 0.72, 0.07);

  // ================= Kplay: galpón gris de tablas acostadas con el hastial a la avenida
  {
    const [x0, x1] = [61, 68.8], cx = (x0 + x1) / 2, alero = 4.7;
    muro('revoque', '#8b8a84', [x0, x1, -19.2, F], b - 1, b + alero);
    dosAguas([x0, x1, -12, F], 'z', b + alero, 0.82, 0.42, 'revoque', '#8b8a84', '#a9adb0'); m.bloque('chapa', '#6d7276', [x0, x1, -19.3, -12], b + alero, b + alero + 0.14);
    const pico = b + alero + ((x1 - x0) / 2) * 0.82;
    for (const s of [-1, 1]) barra(g, BLANCO, [cx + s * ((x1 - x0) / 2 + 0.42), pico - ((x1 - x0) / 2 + 0.42) * 0.82 + 0.06, F + 0.44], [cx, pico + 0.1, F + 0.44], 0.14);
    for (let h = 2.7; h < alero + 2.9; h += 0.2) { const medio = h < alero ? (x1 - x0) / 2 : (x1 - x0) / 2 - (h - alero) / 0.82; if (medio > 0.2) pega(f, 0x76756f, 's', F, cx, b + h, medio * 2, 0.022, 0.008); }
    // los paños claros de arriba
    for (const [u, ancho] of [[62.35, 2.1], [64.85, 2.5], [67.45, 2]]) { pega(g, 0x6c6b66, 's', F, u, b + 3.15, ancho + 0.14, 1.55, 0.04); pega(g, 0xc9c9c2, 's', F, u, b + 3.22, ancho - 0.06, 1.42, 0.02, 0.04); }
    // planta baja: vidrieras a los lados y la entrada abierta con las máquinas
    pega(g, 0x23211f, 's', F, cx, b, x1 - x0 - 0.35, 2.55, 0.03);
    for (const x of [x0 + 0.15, 63.4, 66.5, x1 - 0.15]) pega(g, 0x76756f, 's', F, x, b - 0.02, 0.16, 2.65, 0.14);
    pega(g, 0x76756f, 's', F, cx, b + 2.53, x1 - x0, 0.14, 0.14);
    for (const [u, ancho] of [[62.25, 2.1], [67.6, 2]]) { pega(g, VIDRIO, 's', F, u, b + 0.05, ancho, 2.45, 0.02, 0.03); pega(f, 0x9aa0a4, 's', F, u, b + 0.9, ancho, 0.06, 0.05, 0.04); }
    for (let i = 0; i < 9; i++) {
      const x = 61.5 + i * 0.86, alto = 0.7 + azarDe(i, 4) * 1.05;
      pega(g, [0xd6336c, 0x2f7fd0, 0x3fae5a, 0xe8c33c, 0xc9342c, 0x8a4fd0][i % 6], 's', F, x, b + 0.05, 0.48, alto, 0.06, 0.06); pega(f, 0x9fe8f0, 's', F, x, b + alto * 0.62, 0.34, alto * 0.25, 0.01, 0.12);
    }
    for (const u of [63.9, 64.5]) f.suma('pintado', new T.SphereGeometry(0.2, 10, 8).translate(u, b + 2.15, F + 0.22), u < 64.2 ? 0x57c84a : 0xe8e8e8);
    pega(g, 0x8f8d86, 's', F, cx, b - 0.4, x1 - x0, 0.45, 0.3);
    barra(f, FIERRO, [cx, pico - 0.9, F + 0.1], [cx, pico - 0.9, F + 0.5], 0.05); f.caja('pintado', 0.3, 0.18, 0.25, cx, pico - 1, F + 0.55, 0x2a2d30);
  }

  // ================= Tierra Sureña: casita roja, chapa oscura, pórtico a dos aguas
  {
    const [x0, x1] = [68.8, 74.4];
    muro('tablas', '#9c3a2e', [x0, x1, -10, F], b - 1, b + 2.6); muro('tablas', '#5f5248', [x0, x1, -19, -10], b - 1, b + 2.6);
    dosAguas([x0 + 0.1, x1 - 0.1, -10, F], 'x', b + 2.6, 0.7, 0.3, 'tablas', '#7a342a'); m.bloque('chapa', OSCURA, [x0, x1, -19.1, -10], b + 2.6, b + 2.76);
    muro('piedra', ZOCALO, [x0 + 0.1, 70.65, F, F + 0.18], b - 0.5, b + 0.72); muro('piedra', ZOCALO, [72.15, x1 - 0.15, F, F + 0.18], b - 0.5, b + 0.72);
    // a la izquierda la ventana blanca de paños; en el medio la puerta; a la derecha la vidriera verde
    vano('s', F, 69.8, b + 0.95, 1.45, 1.25, 3); pega(f, BLANCO, 's', F, 69.8, b + 1.55, 1.45, 0.05, 0.04, 0.05);
    pega(g, VERDE, 's', F, 71.4, b - 0.02, 1.2, 2.28, 0.06); vano('s', F + 0.02, 71.4, b, 0.9, 2.15, 2);
    pega(g, VERDE, 's', F, 73.15, b + 0.72, 1.85, 1.5, 0.06); vano('s', F + 0.02, 73.15, b + 0.82, 1.65, 1.3, 2); surtido(73.15, 1.45, 0.9, 3, [0xc99a5a, 0x8a4a2c, 0xe8e0cc, 0xb9563a], F + 0.02);
    for (const x of [x0 + 0.08, 70.75, 72.1, x1 - 0.08]) pega(g, ROJO, 's', F, x, b, 0.14, 2.55, 0.09);
    falda(x0, 70.6, 2.55, 0.3, 0.6); falda(72.4, x1, 2.55, 0.3, 0.6); portico(71.5, 2.1, 2.4, 0xd8584a, '#8a3228');
  }

  // ================= la vereda de estas tres: carteles de madera, cantero de PST, poste y los bancos contra el cordón
  {
    // el poste de madera con el rollo de cables
    let x = 56.4; let s = suelo(x, 2.15) + 0.1; g.suma('pintado', new T.CylinderGeometry(0.11, 0.17, 8.4, 8).translate(x, s + 4.2, 2.15), 0x6e4028);
    for (const h of [7.9, 7.4]) barra(g, 0x4a3426, [x - 0.65, s + h, 2.15], [x + 0.65, s + h, 2.15], 0.09);
    g.suma('pintado', new T.TorusGeometry(0.36, 0.045, 6, 16).translate(x + 0.2, s + 6.5, 2.27), 0x1d1f22); g.suma('pintado', new T.CylinderGeometry(0.13, 0.13, 0.55, 8).translate(x, s + 6.45, 2.3), 0x3a3e44);
    // el cartel de PST en su marco de madera, sobre el cajón con flores
    x = 59.9; s = suelo(x, 2) + 0.17;
    for (const d of [-0.5, 0.5]) barra(g, 0x6a3c22, [x + d, s, 2], [x + d, s + 2, 2], 0.11);
    g.caja('pintado', 1.1, 1.05, 0.07, x, s + 0.9, 2, 0xe8c24a); g.caja('pintado', 1.15, 0.32, 0.1, x, s + 1.78, 2, 0x6a3c22);
    g.caja('pintado', 1.4, 0.34, 0.5, x, s, 2.05, 0xb45a2a);
    for (let i = 0; i < 9; i++) { g.suma('pintado', new T.IcosahedronGeometry(0.15, 1).translate(x - 0.55 + i * 0.14, s + 0.42, 2.05 + (azarDe(i, 2) - 0.5) * 0.15), 0x4d6b31); if (i % 2) f.suma('pintado', new T.IcosahedronGeometry(0.06, 0).translate(x - 0.55 + i * 0.14, s + 0.55, 2.15), i % 4 === 1 ? 0xd8546a : 0xf0c23a); }
    // el cartel de madera de Tierra Sureña, en su poste
    x = 73.9; s = suelo(x, 1.9) + 0.17; barra(g, 0x7a4526, [x, s, 1.9], [x, s + 2.35, 1.9], 0.19);
    for (const [h, w, dx] of [[1.35, 1.25, 0.02], [1.68, 1.4, -0.04], [2.01, 1.15, 0.05]]) g.caja('pintado', w, 0.33, 0.1, x + dx, s + h, 2.02, 0xa8622c);
    // bancos de madera contra el cordón, mirando a los locales
    for (const [u, color] of [[62.2, 0x3a3634], [64.6, 0x8a3a2a], [67, 0x2f3438]] as const) {
      const q = suelo(u, 1.9) + 0.17; for (const d of [-0.82, 0.82]) { g.caja('pintado', 0.08, 0.46, 0.55, u + d, q, 1.9, FIERRO); barra(g, FIERRO, [u + d, q + 0.4, 2.14], [u + d, q + 0.95, 2.24], 0.07); }
      for (let i = 0; i < 3; i++) g.caja('pintado', 1.85, 0.05, 0.13, u, q + 0.46, 1.72 + i * 0.17, color);
      for (const h of [0.64, 0.83]) g.caja('pintado', 1.85, 0.13, 0.05, u, q + h, 2.2 + (h - 0.64) * 0.18, color);
    }
    // un canasto de alambre y matas en el borde
    x = 70.5; s = suelo(x, 2) + 0.17; g.suma('pintado', new T.CylinderGeometry(0.05, 0.05, 0.6, 6).translate(x, s + 0.3, 2), FIERRO);
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; barra(f, FIERRO, [x + Math.cos(a) * 0.26, s + 0.6, 2 + Math.sin(a) * 0.26], [x + Math.cos(a) * 0.3, s + 1.2, 2 + Math.sin(a) * 0.3], 0.022); }
    for (const h of [0.6, 0.9, 1.2]) g.suma('pintado', new T.TorusGeometry(0.28, 0.018, 5, 16).rotateX(Math.PI / 2).translate(x, s + h, 2), FIERRO);
  }
  return { gruesa: g, fina: f, piso: new Piezas(), fotos: m, y };
}

/** Los nombres, en letras comunes (ningún logo). */
export function cartelesCuadra779b(y: number, suelo: Suelo): T.Group {
  const g = new T.Group();
  const hoja = (ancho: number, alto: number, x: number, h: number, z: number, pinta: (c: CanvasRenderingContext2D, w: number, a: number) => void, fondo = true) => {
    const l = document.createElement('canvas'); l.width = 512; l.height = Math.round((512 * alto) / ancho); const c = l.getContext('2d')!; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; pinta(c, 512, l.height);
    const map = new T.CanvasTexture(l); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    const q = new T.Mesh(new T.PlaneGeometry(ancho, alto), new T.MeshLambertMaterial({ map, transparent: !fondo, alphaTest: fondo ? 0 : 0.4 })); q.position.set(x, h, z); g.add(q);
  };
  const dos = (arriba: string, abajo: string, fondo: string, letra: string, grande = 0.5) => (c: CanvasRenderingContext2D, w: number, a: number) => {
    c.fillStyle = fondo; c.fillRect(0, 0, w, a); c.fillStyle = letra; c.font = `700 ${Math.round(a * grande)}px Georgia, serif`; c.fillText(arriba, w / 2, a * 0.36, w - 30); c.font = `700 ${Math.round(a * 0.2)}px Arial, sans-serif`; c.fillText(abajo, w / 2, a * 0.76, w - 30);
  };
  hoja(1.5, 0.66, 57.7, y + 2.86, -1.9, dos('PST', 'ARTESANÍAS · REGALERÍA', '#8a4a26', '#ffe6a8'));
  hoja(1.95, 0.55, 73.2, y + 2.5, -2.3, dos('TIERRA SUREÑA', 'ARTESANÍAS', '#efe0bc', '#6a2a1a', 0.42));
  // Kplay: letras gordas rosadas y blancas
  hoja(3.6, 1.05, 64.9, y + 2.98, -2.82, (c, w, a) => {
    c.font = `900 ${Math.round(a * 0.74)}px "Arial Rounded MT Bold", Arial, sans-serif`; const letras = [...'kPLAY'], anchos = letras.map((q) => c.measureText(q).width + 10); let x = (w - anchos.reduce((t, n) => t + n, 0)) / 2;
    letras.forEach((q, i) => { const cx = x + anchos[i] / 2, cy = a * (i % 2 ? 0.48 : 0.56); c.strokeStyle = '#4a4a48'; c.lineWidth = 30; c.strokeText(q, cx, cy); c.strokeStyle = '#ffffff'; c.lineWidth = 16; c.strokeText(q, cx, cy); c.fillStyle = i ? '#fbfbfb' : '#ee8fb8'; c.fillText(q, cx, cy); x += anchos[i]; });
  }, false);
  // los carteles de la vereda
  const p = suelo(59.9, 2) + 0.17;
  hoja(0.95, 0.9, 59.9, p + 1.42, 2.045, (c, w, a) => {
    c.fillStyle = '#e8c24a'; c.fillRect(0, 0, w, a); c.fillStyle = '#f7f5ee'; c.beginPath(); c.moveTo(w * 0.22, a * 0.16); c.lineTo(w * 0.78, a * 0.16); c.quadraticCurveTo(w * 0.82, a * 0.68, w * 0.5, a * 0.9); c.quadraticCurveTo(w * 0.18, a * 0.68, w * 0.22, a * 0.16); c.fill();
    c.strokeStyle = '#1d1d1d'; c.lineWidth = 12; c.stroke(); c.fillStyle = '#1d1d1d'; c.font = `700 ${Math.round(a * 0.14)}px Arial, sans-serif`; c.fillText('RUTA NAC.', w / 2, a * 0.3); c.font = `900 ${Math.round(a * 0.36)}px Arial, sans-serif`; c.fillText('40', w / 2, a * 0.57);
  });
  hoja(1.05, 0.3, 59.9, p + 1.94, 2.06, dos('PST', '', '#6a3c22', '#ffe6a8', 0.75));
  const q = suelo(73.9, 1.9) + 0.17;
  hoja(1.2, 0.85, 73.9, q + 1.86, 2.08, (c, w, a) => { c.fillStyle = '#4a2410'; c.font = `700 ${Math.round(a * 0.27)}px Georgia, serif`; c.fillText('TIERRA', w / 2, a * 0.24, w - 20); c.fillText('SUREÑA', w / 2, a * 0.53, w - 20); c.font = `700 ${Math.round(a * 0.14)}px Georgia, serif`; c.fillStyle = '#f3dfb0'; c.fillText('ARTESANÍAS', w / 2, a * 0.8); }, false);
  return g;
}
