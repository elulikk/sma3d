import * as T from 'three';
import { ADORNOS } from './adornos';
import { tendido, type Pano } from './hospital';
import { maqueta } from './maqueta';
import type { Fotos } from './maqueta';
import { Piezas } from './piezas';
import type { Lugar, Obra, Punto, Suelo } from './singulares';
import { azarDe } from './suelos';

// La cuadra de Av. San Martín entre Rosas y Capitán Drury, vereda de los números 779: en la esquina Tío Paco (que no se arma acá: sale de su ficha),
// la galería de Annaviva y Open Sports (balcón calado y alero de madera), el edificio de tres pisos con miradores de la Farmacia Lácar. Plantas de OpenStreetMap con el frente corrido 3 m hacia adentro (la vereda real ronda los 6 m); alturas, anchos y colores salen de capturas de calle,
// solo miradas, y son estimados. Origen en la esquina de Drury, mirando a la avenida: x corre hacia Rosas, z es negativa hacia adentro. El cordón está en z ≈ 2,6.
export const CUADRA: Lugar = { en: [211.1, 51.6], frente: 337 };
/** La línea de edificación. */
const F = -3;
export const PLANTAS: Record<string, Punto[]> = {
  '815953957': [[14.1, F], [35.5, F], [35.5, -19.7], [14.1, -19.9]],
  '815953958': [[35.5, F], [53.2, F], [53.5, -19.6], [49.3, -19.6], [49.3, -22.4], [35.5, -23.1]],
};
const BLANCO = 0xf1eee6, VIDRIO = 0x2e3c46, CORTINA = 0xc4c6c0, MARCO_MADERA = 0x8a5a34, FIERRO = 0x2a2d30;

export function cuadra779(suelo: Suelo): Obra & { fotos: Fotos; piso: Piezas; y: Record<'os' | 'lacar', number> } {
  const { g, f, m, piso, pega, barra, vano, cornisa, dosAguas, muro } = maqueta(suelo, { alero: 0x6e452a, canto: 0x2c2f33, marco: BLANCO, vidrio: VIDRIO, techo: '#93392f' });
  const p = new Piezas();
  const y = { os: piso([14.1, 35.5, -19.8, F]) - 0.03, lacar: piso([35.5, 53.2, -22, F]) - 0.03 };
  /** Un prisma de planta cualquiera (para las ochavas). */
  const prisma = (que: string, color: string, planta: Punto[], y0: number, y1: number) => m.suma(que, new T.ExtrudeGeometry(new T.Shape(planta.map(([x, z]) => new T.Vector2(x, -z))), { depth: y1 - y0, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y0, 0), color);
  const mata = (x: number, h: number, z: number, r: number, color = 0x4d6b31, flor = 0) => {
    g.suma('pintado', new T.IcosahedronGeometry(r, 1).scale(1, 0.8, 1).translate(x, h, z), color);
    if (flor) for (let i = 0; i < 7; i++) f.suma('pintado', new T.IcosahedronGeometry(r * 0.17, 0).translate(x + (azarDe(i, x * 10) - 0.5) * r * 1.7, h + azarDe(i, z * 10) * r * 0.75, z + (azarDe(i + 7, x * 10) - 0.3) * r * 1.4), flor);
  };

  // ================= Annaviva y Open Sports (un mismo frente de madera clara)
  {
    const b = y.os, PB = 3.55, ALTO = 6.25, [x0, x1] = [14.1, 35.5];
    muro('revoque', '#dcc29a', [x0, x1, -19.8, F], b - 1, b + PB);
    for (let h = 0.55; h < PB - 0.2; h += 0.24) pega(f, 0xb09470, 's', F, (x0 + x1) / 2, b + h, x1 - x0, 0.018, 0.008); // las juntas de las tablas acostadas
    muro('revoque', '#b59b7c', [x0, x1, -19.8, F], b + PB, b + ALTO);
    // la puerta del mercadito y la de al lado
    pega(g, MARCO_MADERA, 's', F, 15.65, b - 0.02, 1.95, 2.7, 0.06); pega(g, 0x2a241f, 's', F, 15.65, b, 1.75, 2.55, 0.08);
    for (let i = 0; i < 12; i++) pega(f, [0xd9b15a, 0xb9563a, 0x8aa05a, 0xe8e0cc][i % 4], 's', F, 14.98 + (i % 4) * 0.45, b + 0.75 + Math.floor(i / 4) * 0.48, 0.28, 0.3, 0.02, 0.08);
    pega(g, BLANCO, 's', F, 18.2, b - 0.02, 1.25, 2.65, 0.06); pega(g, VIDRIO, 's', F, 18.2, b + 0.1, 1.05, 2.4, 0.08); for (const h of [0.75, 1.55]) pega(f, BLANCO, 's', F, 18.2, b + h, 1.05, 0.04, 0.1);
    // las dos vidrieras grandes, con maniquíes
    for (const u of [22.1, 27.1]) {
      pega(g, MARCO_MADERA, 's', F, u, b + 0.42, 3.75, 2.45, 0.08); pega(g, 0x39434a, 's', F, u, b + 0.52, 3.5, 2.25, 0.02, 0.08); pega(f, MARCO_MADERA, 's', F, u, b + 2.4, 3.5, 0.07, 0.05, 0.08);
      pega(f, 0xe8e8e4, 's', F, u - 0.4, b + 0.9, 1.4, 1.25, 0.02, 0.1); pega(f, 0x35558a, 's', F, u + 1.1, b + 0.9, 0.7, 1.1, 0.02, 0.1);
      for (const [d, ropa] of [[-0.55, 0xf1eee6], [0.45, 0x2c3440]] as const) { pega(f, ropa, 's', F, u + d, b + 1.25, 0.42, 0.62, 0.02, 0.12); pega(f, ropa, 's', F, u + d - 0.1, b + 0.55, 0.13, 0.7, 0.02, 0.12); pega(f, ropa, 's', F, u + d + 0.1, b + 0.55, 0.13, 0.7, 0.02, 0.12); f.suma('pintado', new T.SphereGeometry(0.13, 8, 6).translate(u + d, b + 2.02, F + 0.14), 0x8f8a84); }
      pega(g, BLANCO, 's', F, u, b - 0.5, 3.9, 0.9, 0.1);
    }
    for (const u of [20.15, 24.05, 25.15, 29.05, 30.2, 33.25]) { pega(f, FIERRO, 's', F, u, b + 2.55, 0.16, 0.34, 0.14); pega(f, 0xffe2a8, 's', F, u, b + 2.62, 0.1, 0.18, 0.02, 0.14); }
    // la entrada de Open Sports: vano hondo, puerta de vidrio y la escalera con baranda
    pega(g, 0x2b2825, 's', F, 31.7, b - 0.02, 2.75, 2.75, 0.04); pega(g, VIDRIO, 's', F, 30.9, b, 0.95, 2.35, 0.08); pega(f, 0xcfd3d6, 's', F, 30.9, b, 0.05, 2.35, 0.1);
    for (let i = 0; i < 6; i++) pega(f, [0xb23a2c, 0x27415f, 0xe6e2da, 0x3a3a3a][i % 4], 's', F, 31.75 + i * 0.22, b + 1.1, 0.16, 0.75, 0.02, 0.06);
    for (const h of [0.55, 0.95]) barra(f, 0xc4c8cc, [31.6, b + h - 0.35, F + 0.25], [32.9, b + h + 0.2, F + 0.25], 0.04);
    for (let i = 0; i < 3; i++) barra(f, 0xc4c8cc, [31.65 + i * 0.6, b, F + 0.25], [31.65 + i * 0.6, b + 0.65 + i * 0.25, F + 0.25], 0.035);
    pega(g, BLANCO, 's', F, 34.35, b - 0.5, 1.9, 0.95, 0.1); pega(g, 0x8a8d8f, 's', F, 34.35, b + 0.55, 0.9, 0.55, 0.06);
    // ménsulas de madera oscura que sostienen el balcón
    const vuela = 1.25, losa = b + PB;
    for (let x = x0 + 0.25; x < x1; x += 1.74) {
      barra(g, 0x3f2c20, [x, losa - 0.08, F], [x, losa - 0.08, F + vuela], 0.17); barra(g, 0x3f2c20, [x, losa - 0.85, F + 0.06], [x, losa - 0.1, F + vuela - 0.2], 0.12); barra(g, 0x3f2c20, [x, losa - 1.0, F + 0.06], [x, losa - 0.08, F + 0.06], 0.12);
    }
    // balcón corrido: losa, parapeto (el calado va en los carteles), parantes y el alero de chapa con cielorraso de madera
    g.caja('pintado', x1 - x0, 0.2, vuela + 0.1, (x0 + x1) / 2, losa, F + (vuela + 0.1) / 2, 0x4a3426);
    g.caja('pintado', x1 - x0, 1.06, 0.1, (x0 + x1) / 2, losa + 0.2, F + vuela + 0.02, 0xd9c7a8);
    g.caja('pintado', x1 - x0, 0.09, 0.18, (x0 + x1) / 2, losa + 1.26, F + vuela + 0.02, 0x5a4030);
    for (const x of [x0 + 0.05, x1 - 0.05]) g.caja('pintado', 0.1, 1.06, vuela, x, losa + 0.2, F + vuela / 2, 0xd9c7a8);
    for (let x = x0 + 0.15; x < x1; x += 4.22) barra(g, 0x2c2825, [x, losa + 0.2, F + vuela], [x, b + ALTO, F + vuela], 0.09);
    for (const u of [16.4, 20.6, 24.8, 29, 33.2]) vano('s', F, u, losa + 0.45, 2.1, 1.45, 3);
    cornisa([x0, x1, F - 0.2, F + vuela + 0.55], b + ALTO); m.bloque('chapa', '#3a3e44', [x0 - 0.05, x1 + 0.05, -19.85, F + vuela + 0.6], b + ALTO + 0.08, b + ALTO + 0.24);
    for (let x = x0 + 1.6; x < x1; x += 2.6) f.caja('pintado', 0.22, 0.04, 0.22, x, losa - 0.02, F + 0.65, 0xf3ecd6);
  }

  // ================= el edificio de los miradores (Farmacia Lácar)
  {
    const b = y.lacar, PB = 3.5, PISO = 2.9, TOPE = PB + 2 * PISO, [x0, x1] = [35.5, 53.2], CREMA = '#ebe7dc', DURAZNO = '#d9b496';
    prisma('revoque', CREMA, PLANTAS['815953958'], b - 1, b + TOPE);
    pega(g, 0x9a6238, 's', F, (x0 + x1) / 2, b + PB - 0.24, x1 - x0, 0.28, 0.12);
    pega(g, 0x55585a, 's', F, (x0 + x1) / 2, b - 0.5, x1 - x0, 0.62, 0.05);
    cornisa([x0 - 0.1, x1 + 0.1, F - 0.3, F + 0.5], b + TOPE); m.bloque('chapa', '#3f444b', [x0 - 0.15, x1 + 0.15, -23.2, F + 0.55], b + TOPE + 0.1, b + TOPE + 0.28);
    const ventana = (u: number, h: number, ancho: number, alto: number, at = F) => { vano('s', at, u, h, ancho, alto, 2); pega(f, CORTINA, 's', at, u - ancho * 0.24, h + 0.05, ancho * 0.4, alto - 0.1, 0.01, 0.07); };
    // los paños hundidos: ventana y entablado claro abajo
    for (const [u, ancho] of [[36.65, 1.9], [42.3, 1.45], [47.2, 0.9], [52.2, 1.4]]) for (let k = 0; k < 2; k++) {
      const h = b + PB + k * PISO; pega(g, 0xd8bd98, 's', F, u, h + 0.05, ancho + 0.3, 1.05, 0.05); for (let i = 1; i < 5; i++) pega(f, 0xb99c78, 's', F, u - ancho / 2 + (i * ancho) / 5, h + 0.05, 0.025, 1.05, 0.02, 0.05);
      ventana(u, h + 1.2, ancho, 1.35);
    }
    // los tres miradores: dos con hastial y el del medio plano
    const SALE = 0.9;
    for (const [c, hastial] of [[39.55, true], [45, false], [50, true]] as const) {
      const w = c === 45 ? 3.3 : 3.5, z = F + SALE, cima = TOPE + (hastial ? 0.35 : -0.15);
      muro('revoque', DURAZNO, [c - w / 2, c + w / 2, F, z], b + PB + 0.05, b + cima);
      for (let k = 0; k < 2; k++) {
        const h = b + PB + k * PISO;
        pega(g, 0xefede6, 's', z, c, h + 0.5, w - 0.55, 2.05, 0.07); vano('s', z + 0.07, c, h + 0.82, w - 0.95, 1.55, 2); pega(f, CORTINA, 's', z + 0.07, c + (k ? -0.5 : 0.4), h + 0.88, 0.8, 1.42, 0.01, 0.07);
        for (const [l, at] of [['o', c - w / 2], ['e', c + w / 2]] as const) vano(l, at, F + SALE / 2, h + 0.95, 0.55, 1.4);
        pega(g, 0xefede6, 's', z, c, h + (k ? -0.02 : 0.05), w + 0.04, 0.36, 0.08);
      }
      pega(g, 0xb98a5c, 's', F, c, b + PB - 0.1, w - 0.4, 0.2, 0.2, SALE - 0.25);
      if (hastial) {
        muro('revoque', CREMA, [c - w / 2 + 0.06, c + w / 2 - 0.06, F, z + 0.03], b + TOPE + 0.35, b + TOPE + 0.45);
        dosAguas([c - w / 2, c + w / 2, F - 2.2, z], 'z', b + cima + 0.08, 0.82, 0.42, 'tablas', '#e2ddd0', '#3d434c');
        for (const s of [-1, 1]) for (const d of [0.6, 1.2]) barra(f, 0x8a5630, [c + s * d, b + cima + 0.08 + (w / 2 - d) * 0.82 - 0.12, z], [c + s * d, b + cima + 0.08 + (w / 2 - d) * 0.82 - 0.12, z + 0.42], 0.1);
      } else g.caja('pintado', w + 0.2, 0.18, SALE + 0.2, c, b + cima, F + SALE / 2, 0x4a4e55);
    }
    // planta baja: vidrieras de marco claro, la puerta de la farmacia, la de Namun y el portón
    const vidriera = (u: number, ancho: number, fondo: number) => {
      pega(g, 0xe4e4df, 's', F, u, b + 0.15, ancho + 0.18, 2.95, 0.07); pega(g, fondo, 's', F, u, b + 0.28, ancho, 2.65, 0.02, 0.07);
      pega(f, 0xe4e4df, 's', F, u, b + 2.25, ancho, 0.07, 0.04, 0.07); for (let i = 1; i < 3; i++) pega(f, 0xe4e4df, 's', F, u - ancho / 2 + (i * ancho) / 3, b + 0.28, 0.06, 2.65, 0.04, 0.07);
    };
    vidriera(37.5, 3.4, 0x6f95a8); for (let i = 0; i < 9; i++) pega(f, [0x74acdf, 0xf4f4f0, 0xe8c33c, 0x3a78b0][i % 4], 's', F, 36.1 + (i % 5) * 0.6, b + 0.45 + Math.floor(i / 5) * 0.75, 0.42, 0.5, 0.02, 0.1);
    for (let i = 0; i < 10; i++) pega(f, i % 2 ? 0x74acdf : 0xf4f4f0, 's', F, 36 + i * 0.33, b + 1.95 - Math.sin((i / 9) * Math.PI) * 0.16, 0.26, 0.17, 0.02, 0.11);
    vano('s', F, 40.5, b, 1.75, 2.35, 2); pega(g, 0x1f3d34, 's', F, 40.5, b + 2.45, 1.95, 0.65, 0.09);
    pega(g, 0xf4f2ee, 's', F, 41.75, b + 0.28, 0.62, 2.65, 0.09); pega(f, 0x9a5fa8, 's', F, 41.75, b + 1.4, 0.48, 0.85, 0.02, 0.09);
    vidriera(43.9, 3.2, 0x7fa7a0); for (let i = 0; i < 24; i++) pega(f, [0xeef2f0, 0x58a898, 0xd96f8f, 0x6f8fd0][i % 4], 's', F, 42.6 + (i % 8) * 0.37, b + 0.55 + Math.floor(i / 8) * 0.45, 0.2, 0.28, 0.02, 0.1);
    vano('s', F, 46.15, b, 0.85, 2.3); pega(g, 0xdedbcf, 's', F, 46.15, b + 2.45, 1.1, 0.55, 0.07);
    pega(g, 0xf4f3f0, 's', F, 48.3, b + 0.15, 2.9, 2.95, 0.09);
    vano('s', F, 50.35, b, 0.95, 2.35); pega(g, 0x23262a, 's', F, 52.05, b - 0.02, 1.85, 2.75, 0.05); pega(g, 0x565a55, 's', F, 52.05, b, 1.55, 2.4, 0.07);
    // la cruz verde y los reflectores
    g.incluir(ADORNOS['cruz-pared'].modelo({ base: 3.55, ancho: 0.6 }), new T.Matrix4().makeTranslation(43.9, b, F + 0.85));
    for (const u of [36.8, 47.6, 52.4]) { barra(f, FIERRO, [u, b + 3.75, F], [u, b + 3.95, F + 0.55], 0.04); f.caja('pintado', 0.26, 0.14, 0.2, u, b + 3.8, F + 0.62, 0x6a4a30); }
    for (const [u0, u1] of [[41.4, 46.4], [46.6, 49.4]]) { barra(f, FIERRO, [u0, b + 3.45, F + 0.75], [u1, b + 3.45, F + 0.75], 0.07); for (let x = u0; x <= u1 + 0.01; x += (u1 - u0) / 4) barra(f, FIERRO, [x, b + 3.9, F], [x, b + 3.45, F + 0.75], 0.05); }
  }

  // ================= la vereda: baldosa, canteros de rosales, canastos, farol, tótem y parada
  const L = (x0: number, x1: number, z0: number, z1: number): Pano => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const BALDOSA = 0xa89c8e;
  for (const q of [L(14.1, 101, F, 2.45), [[3.8, 0.03], [14.1, 0.06], [14.1, 2.45], [5.1, 2.45]] as Pano, [[0.75, 0], [3.8, 0.03], [5.1, 2.45], [3, 1.27]] as Pano]) tendido(p, BALDOSA, suelo, q, 0.17, 1.5);
  for (let x = 5.4; x <= 101; x += 0.6) tendido(p, 0x8c8175, suelo, L(x, x + 0.025, F, 2.45), 0.173, 1.5);
  for (let z = F + 0.6; z < 2.4; z += 0.6) tendido(p, 0x8c8175, suelo, L(5.4, 101, z, z + 0.025), 0.173, 2.5);
  // canteros contra el cordón, con pasto y rosales
  for (const [x0, x1] of [[15.5, 19.5], [21.5, 26], [28, 30], [41.5, 44.5]]) {
    tendido(p, 0x5f6f38, suelo, L(x0, x1, 1.15, 2.35), 0.185, 1);
    for (let x = x0 + 0.45, i = 0; x < x1 - 0.2; x += 0.85, i++) mata(x, suelo(x, 1.75) + 0.4, 1.75 + (azarDe(i, x0) - 0.5) * 0.3, 0.3 + azarDe(i, x1) * 0.12, 0x47622c, i % 3 ? 0xf2efe6 : 0xd8546a);
  }
  // los canastos de basura de alambre sobre su pata
  for (const x of [32.6, 34.2]) {
    const s = suelo(x, 2) + 0.17; barra(g, FIERRO, [x, s, 2], [x, s + 0.75, 2], 0.07);
    for (const h of [0.75, 1.3]) for (const [w, d, dx, dz] of [[1, 0.04, 0, -0.27], [1, 0.04, 0, 0.27], [0.04, 0.55, -0.5, 0], [0.04, 0.55, 0.5, 0]]) g.caja('pintado', w, 0.04, d, x + dx, s + h, 2 + dz, FIERRO);
    for (let i = 0; i <= 10; i++) for (const dz of [-0.27, 0.27]) barra(f, FIERRO, [x - 0.5 + i * 0.1, s + 0.75, 2 + dz], [x - 0.5 + i * 0.1, s + 1.32, 2 + dz], 0.018);
    for (let i = 1; i < 5; i++) for (const dx of [-0.5, 0.5]) barra(f, FIERRO, [x + dx, s + 0.75, 1.73 + i * 0.11], [x + dx, s + 1.32, 1.73 + i * 0.11], 0.018);
  }
  { // el farol de brazo curvo frente a la farmacia
    const x = 45.6, z = 2.05, s = suelo(x, z) + 0.1; const pts: T.Vector3Tuple[] = [[x, s, z], [x, s + 5.6, z], [x + 0.2, s + 6.3, z + 0.1], [x + 0.75, s + 6.75, z + 0.35], [x + 1.35, s + 6.9, z + 0.6]];
    for (let i = 0; i < 4; i++) barra(g, 0x8f9496, pts[i], pts[i + 1], i ? 0.09 : 0.15); g.caja('pintado', 0.55, 0.14, 0.28, x + 1.55, s + 6.82, z + 0.68, 0x6a7074);
  }
  { // el tótem de madera con su placa, la parada de colectivo y el tacho negro
    let x = 48.6; let s = suelo(x, 2.05) + 0.17;
    barra(g, 0x7a4526, [x, s, 2.05], [x, s + 2.3, 2.05], 0.18); g.caja('pintado', 0.85, 0.95, 0.1, x, s + 1.35, 2.15, 0x8a5230); f.caja('pintado', 0.65, 0.5, 0.03, x, s + 1.55, 2.21, 0x5a7fa8);
    g.suma('pintado', new T.CylinderGeometry(0.42, 0.42, 0.1, 14).rotateX(Math.PI / 2).translate(x, s + 2.3, 2.15), 0x8a5230);
    x = 51.6; s = suelo(x, 2.2) + 0.17; barra(g, 0x1f4fa0, [x, s, 2.2], [x, s + 2.5, 2.2], 0.07); g.caja('pintado', 0.45, 0.65, 0.05, x, s + 1.95, 2.2, 0x6a4a34); f.caja('pintado', 0.36, 0.3, 0.06, x, s + 2.2, 2.2, 0xe8e6de);
    x = 49.9; s = suelo(x, 2.1) + 0.17; g.suma('pintado', new T.CylinderGeometry(0.26, 0.22, 0.7, 10).translate(x, s + 0.45, 2.1), 0x1b1d1f);
  }
  return { gruesa: g, fina: f, piso: p, fotos: m, y };
}

/** El calado del balcón de Open Sports: cordillera y pinos recortados sobre madera clara. */
function calado(): T.CanvasTexture {
  const l = document.createElement('canvas'); l.width = 1024; l.height = 192; const c = l.getContext('2d')!; c.fillStyle = '#dccbaa'; c.fillRect(0, 0, 1024, 192);
  c.fillStyle = '#a98a63'; c.beginPath(); c.moveTo(0, 170);
  for (let x = 0, i = 0; x <= 1024; x += 64, i++) { c.lineTo(x + 24, 40 + azarDe(i, 3) * 70); c.lineTo(x + 64, 105 + azarDe(i, 5) * 50); } c.lineTo(1024, 170); c.fill();
  c.fillStyle = '#7d5f40'; for (let x = 10, i = 0; x < 1024; x += 30, i++) { const h = 40 + azarDe(i, 8) * 75; for (let k = 0; k < 3; k++) { const y0 = 172 - h + (k * h) / 4; c.beginPath(); c.moveTo(x, y0); c.lineTo(x - 8 - k * 4, y0 + h / 3); c.lineTo(x + 8 + k * 4, y0 + h / 3); c.fill(); } }
  c.strokeStyle = '#8a6c4a'; c.lineWidth = 6; c.strokeRect(4, 4, 1016, 184);
  const t = new T.CanvasTexture(l); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** Letreros en letras comunes (ningún logo) y el calado del balcón. */
export function cartelesCuadra779(y: Record<'os' | 'lacar', number>): T.Group {
  const g = new T.Group();
  const hoja = (texto: string, ancho: number, alto: number, fondo: string | null, letra: string, fuente: string, x: number, h: number, z: number, giro = 0) => {
    const l = document.createElement('canvas'); l.width = 512; l.height = Math.round((512 * alto) / ancho); const c = l.getContext('2d')!;
    if (fondo) { c.fillStyle = fondo; c.fillRect(0, 0, 512, l.height); }
    c.fillStyle = letra; c.font = fuente.replace('#', `${Math.round(l.height * 0.68)}px`); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(texto, 256, l.height * 0.53, 494);
    const map = new T.CanvasTexture(l); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    const q = new T.Mesh(new T.PlaneGeometry(ancho, alto), new T.MeshLambertMaterial({ map, transparent: !fondo, alphaTest: fondo ? 0 : 0.4 })); q.position.set(x, h, z); q.rotation.y = giro; g.add(q);
  };
  const SANS = '700 # Arial, sans-serif', SERIF = '700 # Georgia, serif';
  // Annaviva y Open Sports
  hoja('ANNAVIVA', 1.55, 0.4, '#8a5a34', '#f3e2c0', SERIF, 15.22, y.os + 2.86, -2.84);
  hoja('opensports', 3.4, 0.62, null, '#ffffff', 'italic 800 # Arial, sans-serif', 31.6, y.os + 3.12, -1.52);
  hoja('opensports', 3.1, 0.42, null, '#3a2a1e', 'italic 800 # Arial, sans-serif', 31.6, y.os + 2.86, -2.9);
  hoja('OS', 0.62, 0.5, '#c0271f', '#ffffff', 'italic 800 # Arial, sans-serif', 34.5, y.os + 2.35, -2.72);
  const mapa = calado(); mapa.wrapS = T.RepeatWrapping;
  for (let x = 14.25; x < 35.3; x += 4.22) { const q = new T.Mesh(new T.PlaneGeometry(4.12, 0.98), new T.MeshLambertMaterial({ map: mapa })); q.position.set(x + 2.08, y.os + 4.27, -1.66); g.add(q); }
  // el edificio de la farmacia
  hoja('✚ LÁCAR DEL CENTRO', 1.8, 0.5, '#1f3d34', '#f4f6f0', SANS, 40.45, y.lacar + 2.78, -2.89);
  hoja('FARMACIA', 3.1, 0.48, '#1f3d34', '#f4f6f0', SANS, 43.9, y.lacar + 3.02, -2.86);
  hoja('PERFUMERÍA', 2.2, 0.28, '#1f3d34', '#f4f6f0', SANS, 44.3, y.lacar + 2.66, -2.84);
  hoja('Namun', 0.95, 0.34, '#dedbcf', '#222222', SANS, 46.15, y.lacar + 2.72, -2.88);
  hoja('KicKers  Hush Puppies', 2.7, 0.36, '#f4f3f0', '#2a2a2a', SANS, 48.3, y.lacar + 2.72, -2.89);
  hoja('30% DE DESCUENTO', 1.7, 0.5, '#d9558a', '#ffffff', SANS, 48.1, y.lacar + 1.65, -2.89);
  hoja('3 CUOTAS', 1, 0.34, '#2f55a8', '#ffffff', SANS, 49, y.lacar + 0.95, -2.88);
  return g;
}
