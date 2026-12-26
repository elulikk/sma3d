import * as T from 'three';
import { ANONIMA, MANZANA } from './anonima';
import { tendido } from './hospital';
import type { Pano } from './hospital';
import { maqueta } from './maqueta';
import type { Caja, Fotos } from './maqueta';
import { Piezas } from './piezas';
import type { Lugar, Obra, Suelo } from './singulares';

// El Club Lácar, en la misma manzana que La Anónima: dos naves de techo rojo, el edificio chico, la cancha azul, las canchas de tenis con su alambrado y el
// césped del fondo. Sale de la vista satelital, solo mirada (±2 m): plantas medidas ahí; alturas, aberturas y la puerta, supuestas. Mismos ejes que anonima.ts.
export const LACAR: Lugar = ANONIMA;
export const NAVE: Caja = [-41, 13.3, -85.8, -60.9], GIMNASIO: Caja = [-55, -41.2, -92, -58];
export const CHICO: Caja = [0.2, 10, -36.3, -7], GALPON: Caja = [4.2, 13, -57.5, -37];
/** Las canchas, para que no crezcan árboles ni pasto encima: azul, tenis de arriba, tenis de abajo y los dos céspedes. */
export const CANCHAS: Caja[] = [[19.8, 31.6, -64.5, -27.5], [11, 31.6, -27.5, 0], [-2.6, 31.6, 0, 42.4], [-7.5, 29, -106, -86.5], [-28, -13.5, -99, -86.5]];
const [AZUL, TENIS_N, TENIS_S, CESPED_N, CESPED_O] = CANCHAS;
/** Las canchas de tenis: centro (x, z). */
export const TENIS: [number, number][] = [[6, 20], [22.5, 20], [21.5, -13.6]];
const MURO = '#e0d9c9', ROJO = '#a2473a', GRIS = '#8d9296';

export function lacar(terreno: Suelo): Obra & { fotos: Fotos; piso: Piezas; y: number } {
  const suelo: Suelo = (x, z) => terreno(x, z) + MANZANA;
  const { g, f, m, piso: nivel, pega, barra, vano, dosAguas, muro, cornisa } = maqueta(suelo, { alero: 0xd8d2c2, canto: 0x6e2f27, marco: 0x3a4a52, techo: ROJO });
  const p = new Piezas(), y = nivel(NAVE) - 0.18, yg = nivel(GIMNASIO) - 0.18, yc = nivel(CHICO) - 0.18;
  const rect = (a: number, b: number, c: number, d: number): Pano => [[a, c], [b, c], [b, d], [a, d]];

  // ---------- la nave larga y el gimnasio
  muro('revoque', MURO, NAVE, y - 1.5, y + 5.6); dosAguas(NAVE, 'x', y + 5.6, 0.3, 0.7, 'revoque', MURO);
  muro('revoque', MURO, GIMNASIO, yg - 1.5, yg + 5.4); dosAguas(GIMNASIO, 'z', yg + 5.4, 0.32, 0.6, 'revoque', MURO);
  for (let x = -37; x < 11; x += 5.2) { vano('n', NAVE[2], x, y + 3.7, 2.6, 1.2, 3); vano('s', NAVE[3], x, y + 3.7, 2.6, 1.2, 3); muro('ladrillo', '#9a5a48', [x + 2.35, x + 2.85, NAVE[2] - 0.15, NAVE[2]], y - 1.5, y + 5.6); }
  for (let z = -88; z < -62; z += 6) vano('o', GIMNASIO[0], z, yg + 3.4, 2.6, 1.3, 3);
  // la puerta del club, hacia Rivadavia
  vano('e', NAVE[1], -73.3, y, 2.8, 2.6, 2); for (const z of [-81, -66]) vano('e', NAVE[1], z, y + 1.1, 2.8, 1.5, 3);
  pega(g, 0x8c3a30, 'e', NAVE[1], -73.3, y + 2.95, 6.4, 0.18, 1.3);

  // ---------- el edificio chico de techo rojo y los galpones grises
  muro('revoque', '#d9cdb4', CHICO, yc - 1.5, yc + 4.6); dosAguas(CHICO, 'z', yc + 4.6, 0.42, 0.5, 'tablas', '#9a5a3c');
  for (let z = -33; z < -9; z += 4.6) { vano('e', CHICO[1], z, yc + 1, 1.6, 1.3, 2); vano('e', CHICO[1], z, yc + 3, 1.4, 0.9, 2); }
  vano('s', CHICO[3], 3, yc, 1.3, 2.3); vano('s', CHICO[3], 7, yc + 1, 1.8, 1.3, 2);
  muro('revoque', '#d9cdb4', [-0.8, 4.2, -42, CHICO[2]], yc - 1.5, yc + 3.4); dosAguas([-0.8, 4.2, -42, CHICO[2]], 'z', yc + 3.4, 0.45, 0.3, 'tablas', '#9a5a3c');
  muro('revoque', '#c9c6bd', GALPON, yc - 1.5, yc + 3); cornisa(GALPON, yc + 3); muro('chapa', GRIS, [GALPON[0] - 0.2, GALPON[1] + 0.2, GALPON[2] - 0.2, GALPON[3] + 0.2], yc + 3.1, yc + 3.25);

  // ---------- las canchas
  const suelo_ = (c: Caja, color: number, sube = 0.03) => tendido(p, color, suelo, rect(...c), sube, 2.5);
  const linea = (x0: number, x1: number, z0: number, z1: number) => tendido(p, 0xe8e6dc, suelo, rect(x0, x1, z0, z1), 0.055, 2.5);
  const cancha = (x: number, z: number, w: number, l: number) => {
    const a = x - w / 2, b = x + w / 2, c = z - l / 2, d = z + l / 2;
    for (const u of [a, b]) linea(u - 0.05, u + 0.05, c, d); for (const v of [c, d]) linea(a, b, v - 0.05, v + 0.05);
    linea(a, b, z - 0.04, z + 0.04);
  };
  const red = (x: number, z: number, w: number) => {
    const s = suelo(x, z) + 0.03;
    for (const k of [-1, 1]) g.caja('pintado', 0.09, 1.1, 0.09, x + (k * w) / 2, s, z, 0x2b2e31);
    g.caja('pintado', w, 0.07, 0.03, x, s + 0.95, z, 0xeeece4); for (let h = 0.2; h < 0.95; h += 0.15) f.caja('pintado', w, 0.012, 0.012, x, s + h, z, 0x2b2e31); for (let u = -w / 2; u < w / 2; u += 0.25) f.caja('pintado', 0.012, 0.8, 0.012, x + u, s + 0.15, z, 0x2b2e31);
  };
  suelo_(AZUL, 0x59619e); cancha(25.7, -46, 9.6, 30); for (const k of [-1, 1]) linea(21, 30.4, -46 + k * 8.5 - 0.04, -46 + k * 8.5 + 0.04); red(25.7, -46, 10);
  suelo_(TENIS_N, 0x3f4650); suelo_(TENIS_S, 0x3f4650); suelo_([-2.6, 0.2, -26, 0], 0x6d6b66); suelo_([10, 11, -36, -0.0], 0x6d6b66);
  for (const [x, z] of TENIS) {
    suelo_([x - 5.5, x + 5.5, z - 11.9, z + 11.9], 0x4a5a63, 0.042);
    cancha(x, z, 10.97, 23.77); for (const k of [-1, 1]) { linea(x + k * 4.11 - 0.04, x + k * 4.11 + 0.04, z - 11.88, z + 11.88); linea(x - 4.11, x + 4.11, z + k * 6.4 - 0.04, z + k * 6.4 + 0.04); }
    linea(x - 0.04, x + 0.04, z - 6.4, z + 6.4); red(x, z, 12);
  }
  suelo_(CESPED_N, 0x4d7234); suelo_(CESPED_O, 0x547a38);
  for (let x = CESPED_N[0]; x < CESPED_N[1] - 3; x += 6) suelo_([x, x + 3, CESPED_N[2], CESPED_N[3]], 0x55793a, 0.042);
  cancha(10.75, -96.25, 34, 17); linea(10.7, 10.8, -104.7, -87.7);
  for (const x of [-6.2, 27.7]) { const s = suelo(x, -96.25); for (const k of [-1, 1]) g.caja('pintado', 0.1, 2, 0.1, x, s, -96.25 + k * 2.5, 0xf0eee6); g.caja('pintado', 0.1, 0.1, 5.1, x, s + 2, -96.25, 0xf0eee6); }

  // ---------- el alambrado: postes, dos caños y los hilos parados
  const reja = (a: [number, number], b: [number, number], alto = 3.6) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / 3), en = (k: number): [number, number] => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    for (let i = 0; i <= n; i++) { const [x, z] = en(i / n); g.caja('pintado', 0.08, alto + 0.1, 0.08, x, suelo(x, z), z, 0x5c6367); }
    for (let i = 0; i < n; i++) {
      const [x, z] = en(i / n), [u, v] = en((i + 1) / n), s = suelo(x, z), t = suelo(u, v);
      for (const h of [alto, alto / 2]) barra(g, 0x6d7478, [x, s + h, z], [u, t + h, v], 0.04);
      for (const h of [0.15, 0.9, 2.7]) barra(f, 0x7d8488, [x, s + h, z], [u, t + h, v], 0.015);
      for (let k = 1; k < 8; k++) { const [q, r] = en((i + k / 8) / n), h = suelo(q, r); barra(f, 0x7d8488, [q, h + 0.05, r], [q, h + alto, r], 0.012); }
    }
  };
  reja([31.8, -64.5], [31.8, 42.4]); reja([31.8, 42.4], [-2.8, 42.4]); reja([-2.8, 42.4], [-2.8, 0]); reja([-2.8, 0], [-2.8, -26]); reja([19.6, -64.5], [31.8, -64.5]); reja([19.6, -64.5], [19.6, -28]);
  reja([-8, -106.5], [29.5, -106.5], 3); reja([29.5, -106.5], [29.5, -86.2], 3); reja([-8, -106.5], [-8, -86.2], 3);

  // el cartel del club, de madera entre dos postes, sobre Rivadavia
  { const s = suelo(33, -68); for (const k of [-1, 1]) g.caja('pintado', 0.14, 2.3, 0.14, 33, s, -68 + k * 1.7, 0x6b4a30); g.caja('pintado', 0.1, 1, 3.5, 33, s + 1.15, -68, 0x6b4a30); }

  return { gruesa: g, fina: f, piso: p, fotos: m, y };
}

/** El nombre del club en el cartel de la vereda y sobre la puerta, en letras propias. */
export function cartelesLacar(y: number, suelo: Suelo): T.Group {
  const g = new T.Group(), l = document.createElement('canvas'); l.width = 512; l.height = 144; const c = l.getContext('2d')!;
  c.fillStyle = '#1f4f7a'; c.fillRect(0, 0, 512, 144); c.strokeStyle = '#f4f1e6'; c.lineWidth = 6; c.strokeRect(10, 10, 492, 124);
  c.fillStyle = '#f4f1e6'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 76px Arial, sans-serif'; c.fillText('CLUB LÁCAR', 256, 76, 460);
  const map = new T.CanvasTexture(l); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; const mat = new T.MeshLambertMaterial({ map });
  for (const [x, h, z, giro, w] of [[33.06, suelo(33, -68) + 1.65, -68, Math.PI / 2, 3.3], [32.94, suelo(33, -68) + 1.65, -68, -Math.PI / 2, 3.3], [NAVE[1] + 0.06, y + 4.1, -73.3, Math.PI / 2, 5.2]]) {
    const q = new T.Mesh(new T.PlaneGeometry(w, (w * 144) / 512), mat); q.position.set(x, h, z); q.rotation.y = giro; g.add(q);
  }
  return g;
}
