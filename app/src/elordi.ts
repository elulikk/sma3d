import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { MaterialesEdificios } from './edificios';
import { tendido } from './hospital';
import type { Pano } from './hospital';
import { Piezas, materialDe } from './piezas';
import type { Lugar, Obra, Suelo } from './singulares';
import { azarDe } from './suelos';

// El complejo de la esquina de Elordi y General Villegas (Elordi 893): la casa de piedra de la ochava, dos torres de madera, el puente cerrado sobre la entrada
// de autos, el ala larga de Villegas y los locales de Elordi. Dos capturas de calle, solo miradas: formas y colores de ahí, medidas estimadas; el fondo del patio
// y lo que sigue por Elordi casi no se ven. En metros desde el cruce de los dos cordones: x va por Villegas hacia el este y z es negativa hacia adentro.
export const ELORDI: Lugar = { en: [490.74, 51.86], frente: 157.3 };
type Caja = [x0: number, x1: number, z0: number, z1: number];
export const CASA: Caja = [5.3, 14.5, -16.5, -9.5], LOCAL: Caja = [8.5, 17, -10, -6.3], TORRE: Caja = [10.5, 17, -17.5, -10], PUENTE: Caja = [17, 26.5, -16.4, -9.4], PIEDRA: Caja = [26.5, 32.6, -20, -6.3], ALTA: Caja = [26.5, 31.8, -18.6, -11.4], ALA: Caja = [32.6, 53, -19.5, -7.4], FONDO: Caja = [17, 40, -45, -35], LOCALES: Caja = [5.3, 15.5, -37, -19], NORTE: Caja = [5.3, 15, -52.5, -38.6];
/** Contornos de lo que frena, en el lugar: los mismos que lleva cada ficha del catálogo. Por abajo del puente se pasa. */
const ronda = ([x0, x1, z0, z1]: Caja): [number, number][] => [[x0, z1], [x1, z1], [x1, z0], [x0, z0]];
export const PLANTAS: Record<string, [number, number][]> = {
  'elordi-893-casa': [[5.3, -9.5], [8.5, -9.5], [8.5, -6.3], [17, -6.3], [17, -17.5], [10.5, -17.5], [10.5, -16.5], [5.3, -16.5]],
  'elordi-893-villegas': [[26.5, -6.3], [32.6, -6.3], [32.6, -7.4], [53, -7.4], [53, -19.5], [32.6, -19.5], [32.6, -20], [26.5, -20]],
  'elordi-893-fondo': ronda(FONDO), 'elordi-893-locales': ronda(LOCALES), 'elordi-893-norte': ronda(NORTE),
};
/** Piso de abajo libre bajo el puente. */
export const PASO = 4.1;

const TABLA = '#a87c4e', CLARA = '#c2b498', LAJA = '#75777a', CHAPA = '#30353c', REVOQUE = '#b8b1a2';
const ALERO = 0x8c5a33, ACERO = 0x4b5156, MARCO = 0x25282b, VIDRIO = 0x31434d, CEMENTO = 0xa39d92, BANDA = 0x66645f, TIERRA = 0x4d4030, CESPED = 0x5c7136;
/** El color medio de cada foto (edificios.json): el tinte es lo que falta para llegar al que se quiere. */
const MEDIO: Record<string, string> = { tablas: '#a68260', piedra: '#797975', chapa: '#cccccc', revoque: '#dcdcdc' };

/** Caras con foto, juntas por material. */
class Fotos {
  private lotes = new Map<string, T.BufferGeometry[]>();
  suma(que: string, g: T.BufferGeometry, color: string) {
    const p = g.index ? g.toNonIndexed() : g, n = p.getAttribute('position').count, c = new T.Color(color), m = new T.Color(MEDIO[que]), q = [c.r / m.r, c.g / m.g, c.b / m.b]; p.computeVertexNormals();
    const a = p.getAttribute('position'), h = p.getAttribute('normal'), uv = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { uv[2 * i] = (Math.abs(h.getX(i)) > 0.5 ? a.getZ(i) : a.getX(i)) / 3; uv[2 * i + 1] = (Math.abs(h.getY(i)) > 0.9 ? a.getZ(i) : a.getY(i)) / 3; }
    p.setAttribute('uv', new T.BufferAttribute(uv, 2)); p.setAttribute('color', new T.Float32BufferAttribute(Array.from({ length: n }, () => q).flat(), 3));
    this.lotes.set(que, [...(this.lotes.get(que) ?? []), p]);
  }
  bloque(que: string, color: string, [x0, x1, z0, z1]: Caja, y0: number, y1: number) { this.suma(que, new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), color); }
  juntas(): [string, T.BufferGeometry][] { return [...this.lotes].map(([k, l]) => [k, mergeGeometries(l)]); }
}

/** Hacia dónde mira una pared: s, Villegas; o, Elordi. */
type Lado = 's' | 'n' | 'o' | 'e';
export function elordi(suelo: Suelo): Obra & { fotos: Fotos; piso: Piezas; y: number } {
  const g = new Piezas(), f = new Piezas(), m = new Fotos();
  const piso = (c: Caja) => Math.max(suelo(c[0], c[2]), suelo(c[1], c[2]), suelo(c[0], c[3]), suelo(c[1], c[3])) + 0.2;
  /** Pieza pegada a una pared: `at` es el plano de la pared, `u` su centro a lo largo y `sale` cuánto asoma. */
  const pega = (p: Piezas, color: T.ColorRepresentation, l: Lado, at: number, u: number, y: number, ancho: number, alto: number, sale: number, desde = 0) => {
    const c = at + (l === 's' || l === 'e' ? 1 : -1) * (desde + sale / 2);
    if (l === 's' || l === 'n') p.caja('pintado', ancho, alto, sale, u, y, c, color); else p.caja('pintado', sale, alto, ancho, c, y, u, color);
  };
  const barra = (p: Piezas, color: T.ColorRepresentation, a: T.Vector3Tuple, b: T.Vector3Tuple, grosor: number) => {
    const va = new T.Vector3(...a), d = new T.Vector3(...b).sub(va), l = d.length();
    p.suma('pintado', new T.BoxGeometry(grosor, l, grosor).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())).translate(...va.addScaledVector(d, l / 2).toArray()), color);
  };
  const vano = (l: Lado, at: number, u: number, y: number, ancho: number, alto: number, hojas = 1) => {
    pega(g, MARCO, l, at, u, y - 0.07, ancho + 0.16, alto + 0.14, 0.05); pega(g, VIDRIO, l, at, u, y, ancho, alto, 0.02, 0.05);
    for (let i = 1; i < hojas; i++) pega(f, MARCO, l, at, u - ancho / 2 + (i * ancho) / hojas, y, 0.07, alto, 0.05, 0.05);
    pega(f, 0x8b8b86, l, at, u, y - 0.14, ancho + 0.3, 0.07, 0.14);
  };
  /** Balcón de acero: losa fina, cruces y pasamanos de madera. */
  const balcon = (l: Lado, at: number, u: number, y: number, ancho: number, sale = 1.3, puerta = true) => {
    if (puerta) vano(l, at, u, y + 0.08, Math.min(1.7, ancho - 0.6), 2.15, 2);
    pega(g, ACERO, l, at, u, y - 0.16, ancho, 0.2, sale); const s = l === 's' || l === 'e' ? 1 : -1, en = (a: number, h: number, d: number): T.Vector3Tuple => (l === 's' || l === 'n' ? [a, h, at + s * d] : [at + s * d, h, a]);
    const a = u - ancho / 2 + 0.05, b = u + ancho / 2 - 0.05, d = sale - 0.05, n = Math.max(1, Math.round(ancho / 1.5));
    for (const [p, q] of [[en(a, 0, d), en(b, 0, d)], [en(a, 0, 0), en(a, 0, d)], [en(b, 0, 0), en(b, 0, d)]]) {
      const alza = (v: T.Vector3Tuple, h: number): T.Vector3Tuple => [v[0], y + h, v[2]]; barra(g, 0x9a6a3a, alza(p, 1.05), alza(q, 1.05), 0.07); barra(f, ACERO, alza(p, 0.14), alza(q, 0.14), 0.04);
      const tramos = p[0] === en(a, 0, d)[0] && p[2] === en(a, 0, d)[2] ? n : 1;
      for (let i = 0; i < tramos; i++) { const c = (k: number, h: number): T.Vector3Tuple => [p[0] + ((q[0] - p[0]) * k) / tramos, y + h, p[2] + ((q[2] - p[2]) * k) / tramos]; barra(f, ACERO, c(i, 0.14), c(i + 1, 1.02), 0.035); barra(f, ACERO, c(i, 1.02), c(i + 1, 0.14), 0.035); barra(g, ACERO, c(i, 0), c(i, 1.05), 0.05); barra(g, ACERO, c(i + 1, 0), c(i + 1, 1.05), 0.05); }
    }
  };
  const tri = (que: string, color: string, puntos: T.Vector3Tuple[]) => { const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(puntos.flat(), 3)); m.suma(que, q, color); };
  /** Alero: cielorraso de madera y el canto oscuro de la chapa. */
  const cornisa = ([x0, x1, z0, z1]: Caja, y: number) => { g.caja('pintado', x1 - x0, 0.1, z1 - z0, (x0 + x1) / 2, y - 0.1, (z0 + z1) / 2, ALERO); g.caja('pintado', x1 - x0 + 0.06, 0.16, z1 - z0 + 0.06, (x0 + x1) / 2, y, (z0 + z1) / 2, 0x6e4527); };
  const cuatroAguas = ([a, b, c, d]: Caja, y: number, pend: number, vuelo: number) => {
    const q: Caja = [a - vuelo, b + vuelo, c - vuelo, d + vuelo], [x0, x1, z0, z1] = q; cornisa(q, y); const h = y + 0.16, medio = Math.min(x1 - x0, z1 - z0) / 2, t = h + medio * pend, enX = x1 - x0 > z1 - z0, zm = (z0 + z1) / 2, xm = (x0 + x1) / 2;
    const p: T.Vector3Tuple = enX ? [x0 + medio, t, zm] : [xm, t, z0 + medio], r: T.Vector3Tuple = enX ? [x1 - medio, t, zm] : [xm, t, z1 - medio], A: T.Vector3Tuple = [x0, h, z0], B: T.Vector3Tuple = [x1, h, z0], C: T.Vector3Tuple = [x1, h, z1], D: T.Vector3Tuple = [x0, h, z1];
    tri('chapa', CHAPA, enX ? [D, C, r, D, r, p, B, A, p, B, p, r, A, D, p, C, B, r] : [A, D, r, A, r, p, C, B, p, C, p, r, D, C, r, B, A, p]);
  };
  /** A dos aguas con sus hastiales. `eje`: hacia dónde corre la cumbrera. `que`: con qué se cierra el triángulo. */
  const dosAguas = ([x0, x1, z0, z1]: Caja, eje: 'x' | 'z', y: number, pend: number, vuelo: number, que = 'piedra', color = LAJA) => {
    const W = eje === 'x' ? z1 - z0 : x1 - x0, L = eje === 'x' ? x1 - x0 : z1 - z0, sube = (W / 2) * pend, media = W / 2 + vuelo, falda = Math.hypot(media, media * pend), giro = Math.atan(pend), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const lugar = (q: T.BufferGeometry) => (eje === 'x' ? q.rotateY(Math.PI / 2) : q).translate(cx, y, cz);
    m.suma(que, lugar(new T.ExtrudeGeometry(new T.Shape([[-W / 2, 0], [W / 2, 0], [0, sube]].map(([u, v]) => new T.Vector2(u, v))), { depth: L, bevelEnabled: false }).translate(0, 0, -L / 2)), color);
    for (const s of [-1, 1]) {
      const faldon = (grueso: number, sobre: number, ancho = falda, largo = L + 2 * vuelo) => lugar(new T.BoxGeometry(ancho, grueso, largo).translate(0, sobre, 0).rotateZ(-s * giro).translate((s * media) / 2, sube - (media * pend) / 2 + 0.1, 0));
      m.suma('chapa', faldon(0.07, 0.11), CHAPA); g.suma('pintado', faldon(0.14, 0), ALERO);
    }
    g.suma('pintado', lugar(new T.BoxGeometry(0.35, 0.1, L + 2 * vuelo + 0.04).translate(0, sube + 0.26, 0)), 0x20242a);
  };
  const muro = (que: string, color: string, c: Caja, y0: number, y1: number) => m.bloque(que, color, c, y0, y1);

  // ---------- la casa de piedra de la esquina: un hastial hacia Elordi y otro, con la puerta al costado, hacia Villegas
  const yc = piso(CASA); muro('piedra', LAJA, CASA, yc - 1, yc + 4.3); dosAguas(CASA, 'x', yc + 4.3, 0.62, 0.7);
  muro('piedra', LAJA, LOCAL, yc - 1, yc + 3.3); dosAguas([LOCAL[0], LOCAL[1], -12.6, LOCAL[3]], 'z', yc + 3.3, 0.56, 0.6);
  vano('o', CASA[0], -13, yc + 0.5, 3.6, 2.5, 2); vano('o', CASA[0], -13, yc + 3.75, 3.5, 1.1); vano('s', CASA[3], 6.9, yc + 0.5, 1, 2.6); vano('s', CASA[3], 6.9, yc + 3.4, 0.8, 0.8);
  vano('o', LOCAL[0], -7.9, yc - 0.02, 2.5, 2.5, 2); vano('s', LOCAL[3], 12.9, yc + 0.45, 5, 2.2, 3); pega(f, 0xcfd2d2, 'o', LOCAL[0], -7.9, yc + 2.75, 0.4, 0.2, 0.1);
  const VIVOS = [0xe0533a, 0xf2b632, 0x3d8fc6, 0x57a65a, 0xe8833a]; // guardas de colores sobre las vidrieras
  for (const [l, at, c, w, y] of [['o', CASA[0], -13, 3.6, 2.7], ['o', LOCAL[0], -7.9, 2.5, 2.2], ['s', LOCAL[3], 12.9, 5, 2.36]] as const) for (let i = 0, n = Math.round(w / 0.36); i < n; i++) pega(f, VIVOS[i % 5], l, at, c - w / 2 + ((i + 0.5) * w) / n, yc + y, w / n - 0.03, 0.27, 0.03, 0.07);

  // ---------- torre de la esquina, de tabla vertical, con sus dos balcones
  const yt = yc, techo = 12.6; muro('tablas', TABLA, TORRE, yt + 2, yt + techo); cuatroAguas(TORRE, yt + techo, 0.32, 1.05);
  balcon('o', TORRE[0], -12.1, yt + 9.7, 4.1, 1.45); balcon('s', TORRE[3], 11.6, yt + 6.75, 4.2, 1.35, false); balcon('o', TORRE[0], -11.4, yt + 6.75, 2.7, 1.45, false);
  vano('o', TORRE[0], -16, yt + 10.2, 0.95, 1.4); vano('o', TORRE[0], -12.4, yt + 7.1, 1.2, 1.7); vano('o', TORRE[0], -15.8, yt + 7.4, 1, 1.3); vano('s', TORRE[3], 12.2, yt + 6.85, 1.3, 2);
  for (const u of [12.3, 15.4]) vano('s', TORRE[3], u, yt + 10.2, 1, 1.4); vano('s', TORRE[3], 15.4, yt + 7.2, 1, 1.4); for (const y of [4.4, 7.3, 10.2]) { vano('n', TORRE[2], 13.7, yt + y, 1.1, 1.3); if (y > 9) vano('e', TORRE[1], -13.7, yt + y, 1, 1.3); }

  // ---------- el puente cerrado sobre la entrada de autos
  const yp = yc + PASO, [px0, px1, pz0, pz1] = PUENTE; muro('tablas', TABLA, PUENTE, yp, yp + 3); g.caja('pintado', px1 - px0, 0.08, pz1 - pz0, (px0 + px1) / 2, yp - 0.08, (pz0 + pz1) / 2, 0xd9d5ca);
  for (const [u, w] of [[18.9, 2.6], [21.8, 1.5], [24.3, 1.4]]) { vano('s', pz1, u, yp + 1.1, w, 1.45); vano('n', pz0, u, yp + 1.1, 1.3, 1.3); }
  for (let i = 0; i < 6; i++) for (const z of [pz1 - 1.2, pz1 - 3.5]) f.caja('pintado', 0.18, 0.05, 0.18, px0 + 1 + i * 1.5, yp - 0.13, z, 0x2a2a28);
  dosAguas([px0, px1, pz0, pz1], 'x', yp + 3, 0.32, 0.45, 'tablas', TABLA);

  // ---------- el cuerpo de piedra del otro lado de la entrada y su torre
  const yv = Math.max(yc, piso(PIEDRA)); muro('piedra', LAJA, PIEDRA, yv - 1.2, yv + 8.6); cuatroAguas(PIEDRA, yv + 8.6, 0.3, 0.85); muro('tablas', TABLA, ALTA, yv + 8.4, yv + 12.4); cuatroAguas(ALTA, yv + 12.4, 0.32, 1);
  vano('s', PIEDRA[3], 29.6, yv + 0.45, 3.6, 2.2, 2); vano('s', PIEDRA[3], 28.4, yv + 6.2, 1.7, 1.6); vano('s', PIEDRA[3], 31.3, yv + 3.7, 1, 1.4); vano('o', PIEDRA[0], -8, yv + 0.6, 1.6, 2); vano('o', PIEDRA[0], -7.8, yv + 6.2, 1.3, 1.5); vano('o', PIEDRA[0], -17.8, yv + 1, 1.2, 1.4);
  vano('s', ALTA[3], 30.2, yv + 10.4, 0.9, 1.3); vano('o', ALTA[0], -12.8, yv + 10.3, 0.8, 1.2); vano('o', ALTA[0], -16, yv + 10, 0.8, 1.5); vano('e', ALTA[1], -15, yv + 10.4, 1, 1.2);

  // ---------- el ala larga sobre Villegas: locales abajo, balcones arriba, la cochera y el hastial de piedra
  const [ax0, ax1, az0, az1] = ALA, ya = Math.max(yv, piso(ALA) - 0.25); muro('piedra', LAJA, [ax0, ax1, az0, az1], ya - 1.4, ya + 3.2); muro('tablas', TABLA, [ax0, ax1, az0, az1], ya + 3.2, ya + 8.9); dosAguas([ax0, ax1, az0, az1], 'x', ya + 8.9, 0.36, 0.95, 'tablas', TABLA);
  muro('piedra', LAJA, [43.4, 47.6, az1 - 3, az1 + 0.5], ya - 1.4, ya + 9.6); dosAguas([43.4, 47.6, az1 - 5.5, az1 + 0.5], 'z', ya + 9.6, 0.62, 0.7); vano('s', az1 + 0.5, 45.5, ya + 6.6, 1.8, 1.9, 2); vano('s', az1 + 0.5, 45.5, ya + 3.7, 1.8, 1.9, 2);
  for (const u of [35.2, 40.6, 50.4]) for (const y of [3.35, 6.25]) balcon('s', az1, u, ya + y, 4.1, 1.35);
  for (const u of [33.6, 38, 42.6, 48.4, 52.4]) for (const y of [3.9, 6.8]) if (u !== 38 || y > 5) vano('s', az1, u - (u === 33.6 ? 0.1 : 0), ya + y, 0.65, 1.3);
  for (const [u, w] of [[35.6, 4.6], [39.7, 2], [50.4, 3.9]]) vano('s', az1, u, ya + 0.35, w, 2.3, w > 3 ? 3 : 1); vano('s', az1, 33.1, ya, 0.8, 2.2); vano('s', az1, 48, ya, 0.55, 2.2);
  pega(g, 0x17191b, 's', az1 + 0.5, 45.5, ya - 0.2, 3.3, 2.7, 0.06); for (let i = 1; i < 6; i++) pega(f, 0x2b2e31, 's', az1 + 0.5, 45.5, ya - 0.2 + i * 0.45, 3.3, 0.04, 0.04, 0.06); // el portón de la cochera
  for (const [a, b] of [[32.7, 42.6], [48, 53]]) { // marquesina negra inclinada, con sus tensores
    g.suma('pintado', new T.BoxGeometry(b - a, 0.09, 1.75).rotateX(0.24).translate((a + b) / 2, ya + 3, az1 + 0.85), 0x24282d); g.caja('pintado', b - a, 0.16, 0.06, (a + b) / 2, ya + 2.7, az1 + 1.68, 0x8a5a30);
    for (let x = a + 0.4; x < b; x += 2.4) barra(f, ALERO, [x, ya + 2.2, az1], [x, ya + 2.78, az1 + 1.4], 0.09);
  }
  for (let i = 0; i < 22; i++) pega(f, VIVOS[i % 5], 's', az1, 33.6 + i * 0.2, ya + 2.42, 0.17, 0.2, 0.03, 0.08);
  for (const y of [1, 4, 7]) for (const z of [-10.5, -14, -17]) vano('e', ax1, z, ya + y, 1.1, 1.3); for (let x = 34; x < 52; x += 3.6) for (const y of [0.9, 4, 6.9]) vano('n', az0, x, ya + y, 1.3, 1.4);

  // ---------- el cuerpo del fondo, que se ve por debajo del puente
  const yf = piso(FONDO), [fx0, , fz0, fz1] = FONDO; muro('piedra', LAJA, FONDO, yf - 1, yf + 3.1); muro('tablas', TABLA, FONDO, yf + 3.1, yf + 8.7); dosAguas(FONDO, 'x', yf + 8.7, 0.38, 0.8, 'tablas', TABLA);
  for (let i = 0; i < 6; i++) { const u = fx0 + 2.1 + i * 3.75; for (const y of [3.25, 6.1]) balcon('s', fz1, u, yf + y, 2.9, 1.2); vano('s', fz1, u, yf + 0.3, 2.6, 2.2, 2); for (const y of [1, 4, 6.8]) vano('n', fz0, u, yf + y, 1.2, 1.3); }

  // ---------- los locales de Elordi: tres hastiales de tabla clara y galería de chapa
  const yl = piso(LOCALES), [lx0, lx1, lz0, lz1] = LOCALES, paso = (lz1 - lz0) / 3; muro('piedra', LAJA, LOCALES, yl - 1, yl + 3.1); muro('tablas', TABLA, [lx0 + 0.12, lx1, lz0, lz1], yl + 3.1, yl + 5.7); muro('tablas', CLARA, [lx0, lx0 + 0.12, lz0, lz1], yl + 3.1, yl + 5.7);
  for (let i = 0; i < 3; i++) { const a = lz0 + i * paso, c = a + paso / 2; dosAguas([lx0, lx1, a, a + paso], 'x', yl + 5.7, 0.72, 0.38, 'tablas', CLARA); vano('o', lx0, c, yl + 3.95, 2.9, 2.3, 2); vano('o', lx0, c, yl + 0.35, 4.3, 2.2, 3); for (const y of [0.9, 3.8]) vano('e', lx1, c, yl + y, 1.3, 1.3); }
  g.suma('pintado', new T.BoxGeometry(2.3, 0.09, lz1 - lz0 + 0.8).rotateZ(0.2).translate(lx0 - 1.05, yl + 3.05, (lz0 + lz1) / 2), 0x3a3f45); g.caja('pintado', 0.1, 0.2, lz1 - lz0 + 0.8, lx0 - 2.1, yl + 2.68, (lz0 + lz1) / 2, ALERO);
  for (let z = lz0 + 0.2; z <= lz1 + 0.01; z += (lz1 - lz0 - 0.4) / 5) g.caja('pintado', 0.14, 2.9, 0.14, lx0 - 2.05, yl - 0.2, z, 0x3b3e41);
  muro('piedra', LAJA, [7.2, 15, -19.1, -16.4], yc - 1, yc + 3); g.suma('pintado', new T.BoxGeometry(8.4, 0.12, 3).rotateX(0.12).translate(11, yc + 3.15, -17.8), 0x262a30); vano('o', 7.2, -17.75, yc, 1.6, 2.3, 2);

  // ---------- el que sigue por Elordi, de revoque gris con balcones
  const yn = piso(NORTE), [nx0, , nz0, nz1] = NORTE; muro('piedra', LAJA, NORTE, yn - 1, yn + 3.1); muro('revoque', REVOQUE, NORTE, yn + 3.1, yn + 8.6); dosAguas(NORTE, 'x', yn + 8.6, 0.5, 0.8, 'tablas', TABLA);
  for (const z of [-49, -42.2]) { for (const y of [3.25, 6.1]) balcon('o', nx0, z, yn + y, 3.6, 1.2); vano('o', nx0, z, yn + 0.35, 4, 2.2, 3); } for (const y of [3.9, 6.8]) vano('o', nx0, -45.6, yn + y, 0.8, 1.3); vano('o', nx0, -45.6, yn, 1.1, 2.3); vano('o', nx0, -45.55, yn + 9.6, 1.6, 1.3, 2);
  for (const y of [1, 4, 6.8]) for (const x of [8, 12]) { vano('s', nz1, x, yn + y, 1, 1.3); vano('n', nz0, x, yn + y, 1, 1.3); }

  const p = new Piezas(); vereda(g, f, p, suelo);
  return { gruesa: g, fina: f, piso: p, fotos: m, y: yc };
}

/** Canteros contra el cordón de Villegas: de x a x. Entre medio queda la bajada de autos. */
export const CANTEROS: [number, number][] = [[7.3, 20.9], [28.3, 30.9], [36.2, 41.6], [47.8, 52.4]];
const SUBE = 0.17; // apenas sobre la vereda del mapa, que va a 15 cm
function vereda(g: Piezas, f: Piezas, p: Piezas, suelo: Suelo) {
  const pano = (x0: number, x1: number, z0: number, z1: number): Pano => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], gris = (x: number, z: number, base = CEMENTO) => new T.Color(base).multiplyScalar(0.9 + 0.2 * azarDe(Math.round(x * 7), Math.round(z * 7))).getHex();
  /** Paños de hormigón de metro y medio, con una faja oscura cada tres. */
  const embaldosar = (x0: number, x1: number, z0: number, z1: number, aLoLargo: 'x' | 'z') => {
    const nx = Math.max(1, Math.round((x1 - x0) / 1.5)), nz = Math.max(1, Math.round((z1 - z0) / 1.5)), dx = (x1 - x0) / nx, dz = (z1 - z0) / nz;
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) tendido(p, gris(x0 + i * dx, z0 + k * dz), suelo, pano(x0 + i * dx, x0 + (i + 1) * dx, z0 + k * dz, z0 + (k + 1) * dz), SUBE, 1.6);
    const n = aLoLargo === 'x' ? nx : nz;
    for (let i = 0; i <= n; i += 3) tendido(p, BANDA, suelo, aLoLargo === 'x' ? pano(x0 + i * dx - 0.16, x0 + i * dx + 0.16, z0, z1) : pano(x0, x1, z0 + i * dz - 0.16, z0 + i * dz + 0.16), SUBE + 0.012, 1.6);
    for (let i = 1; i < nx; i++) tendido(p, 0x7f7a70, suelo, pano(x0 + i * dx - 0.012, x0 + i * dx + 0.012, z0, z1), SUBE + 0.008, 1.6); for (let k = 1; k < nz; k++) tendido(p, 0x7f7a70, suelo, pano(x0, x1, z0 + k * dz - 0.012, z0 + k * dz + 0.012), SUBE + 0.008, 1.6);
  };
  embaldosar(7, 53, -6.3, -1.7, 'x'); embaldosar(1.8, 5.3, -52.5, -6.4, 'z'); embaldosar(17, 26.5, -34.9, -6.3, 'z'); embaldosar(32.7, 53, -7.4, -6.3, 'x');
  for (const [a, b] of [[20.9, 28.3], [30.9, 36.2], [41.6, 47.8]]) embaldosar(a, b, -1.7, -0.3, 'x');
  tendido(p, BANDA, suelo, pano(7, 53, -1.86, -1.7), SUBE + 0.014); tendido(p, BANDA, suelo, pano(1.8, 1.96, -52.5, -6.4), SUBE + 0.014);
  for (const [x, z] of [[19.4, -4.6], [23.6, -4.6], [19.4, -9], [23.6, -9], [21.6, -13.5]]) tendido(p, 0x57554f, suelo, pano(x - 0.8, x + 0.8, z - 0.55, z + 0.55), SUBE + 0.016); // rejillas de la entrada
  // la ochava: hormigón que llega hasta la bajada, y la guía para ciegos
  tendido(p, gris(3, 3), suelo, [[2.2, -6.4], [5.3, -9.5], [8.5, -9.5], [7, -1.8]], SUBE, 1); tendido(p, gris(4, 5), suelo, [[2.2, -6.4], [7, -1.8], [5.2, -1.6], [1.6, -5.2]], SUBE, 1);
  tendido(p, 0xb3a171, suelo, [[2.75, -2.75], [3.25, -3.25], [6.9, -7], [6.5, -7.4]].map(([x, z], i) => (i === 1 ? [3.3, -2.3] : i === 2 ? [7.1, -6.9] : i === 3 ? [6.6, -7.3] : [x, z])) as Pano, SUBE + 0.02, 1);

  // canteros: cordoncito, tierra, pasto y plantas
  const mata = (x: number, z: number, r: number, alto: number, color: number, flor = 0) => {
    const y = suelo(x, z) + 0.2; for (let i = 0; i < 4; i++) { const a = azarDe(i, Math.round(x * 31)) * 6.28, d = r * 0.45; g.suma('pintado', new T.IcosahedronGeometry(1, 1).scale(r * 0.62, alto * 0.42, r * 0.62).translate(x + Math.cos(a) * d, y + alto * (0.36 + 0.14 * (i % 2)), z + Math.sin(a) * d * 0.7), new T.Color(color).multiplyScalar(0.8 + 0.4 * azarDe(i * 3, Math.round(x * 17)))); }
    if (flor) for (let i = 0; i < 9; i++) { const a = azarDe(i, Math.round(x * 13)) * 6.28; f.suma('pintado', new T.IcosahedronGeometry(0.06, 0).translate(x + Math.cos(a) * r * 0.85, y + alto * (0.45 + 0.5 * azarDe(i + 5, Math.round(x * 5))), z + Math.sin(a) * r * 0.7), flor); }
  };
  for (const [a, b] of CANTEROS) {
    tendido(p, TIERRA, suelo, pano(a, b, -1.7, -0.32), SUBE + 0.03, 1); const largo = b - a;
    for (let i = 0, n = Math.round(largo / 0.8); i < n; i++) if (azarDe(i, Math.round(a)) < 0.72) { const x = a + ((i + 0.5) * largo) / n; tendido(p, new T.Color(CESPED).multiplyScalar(0.8 + 0.45 * azarDe(i, 3)).getHex(), suelo, pano(x - 0.42, x + 0.42, -1.6 + 0.3 * azarDe(i, 9), -0.42), SUBE + 0.05, 1); }
    for (const [x0, x1, z0, z1] of [[a, b, -1.78, -1.68], [a - 0.1, a, -1.78, -0.3], [b, b + 0.1, -1.78, -0.3]]) tendido(p, 0x8f8a80, suelo, pano(x0, x1, z0, z1), SUBE + 0.08, 1);
    if (largo > 4) for (let i = 0, x = a + 0.9; x < b - 0.6; i++, x += 1.5 + 0.9 * azarDe(i, 11)) { if ([19.7, 29.6].some((t) => Math.abs(t - x) < 0.8)) continue; const q = azarDe(i, Math.round(b)); mata(x, -1, q < 0.3 ? 0.42 : 0.55, q < 0.3 ? 0.55 : 0.95, q < 0.3 ? 0x9a9f92 : 0x4e6a34, q < 0.3 ? 0 : [0xd9487a, 0xf0e6d2, 0xc23a48][i % 3]); }
  }
  // sueltos: poste blanco de la ochava, banderolas de Elordi y el contenedor de la calle
  { const y = suelo(8.2, -4.2) + SUBE; g.caja('pintado', 0.2, 1, 0.2, 8.2, y, -4.2, 0xe4e2da); g.caja('pintado', 0.22, 0.12, 0.22, 8.2, y + 1, -4.2, 0x8d9092); }
  for (const z of [-21.5, -23.4]) { const x = 2.4, y = suelo(x, z) + SUBE; g.caja('pintado', 0.5, 0.06, 0.5, x, y, z, 0x3c3f42); g.caja('pintado', 0.05, 3.1, 0.05, x, y, z, 0x8d9092); g.suma('pintado', new T.ExtrudeGeometry(new T.Shape([[0, 0.7], [0.72, 0.85], [0.78, 2.3], [0.5, 2.95], [0, 3.1]].map(([u, v]) => new T.Vector2(u, v))), { depth: 0.02, bevelEnabled: false }).rotateY(Math.PI / 2).translate(x, y, z), 0xe9e7e2); }
  { const x = -1.3, z = -12.5, y = suelo(x, z); g.caja('pintado', 1.1, 1.05, 1.9, x, y + 0.18, z, 0x3a4440); g.suma('pintado', new T.BoxGeometry(1.2, 0.09, 2).rotateZ(-0.08).translate(x, y + 1.3, z), 0x2a302e); for (const a of [-0.4, 0.4]) for (const b of [-0.75, 0.75]) g.caja('pintado', 0.09, 0.18, 0.18, x + a, y, z + b, 0x1a1a1a); g.caja('pintado', 0.03, 0.55, 1.2, x - 0.56, y + 0.45, z, 0xcfcdc6); }
  g.caja('pintado', 0.6, 0.5, 0.35, 41.9, suelo(41.9, -2.4) + SUBE, -2.4, 0xd8d8d2); g.caja('pintado', 0.6, 1.05, 0.4, 42.7, suelo(42.7, -2.4) + SUBE, -2.4, 0xdfdfda);
}

/** Los dos carteles de la esquina: texto común, sin copiar los logos. */
export function cartelesElordi(y: number): T.Group {
  const hoja = (ancho: number, alto: number, dibuja: (c: CanvasRenderingContext2D, w: number, h: number) => void) => {
    const l = document.createElement('canvas'); l.width = 512; l.height = Math.round((512 * alto) / ancho); dibuja(l.getContext('2d')!, l.width, l.height); const map = new T.CanvasTexture(l); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    return new T.Mesh(new T.PlaneGeometry(ancho, alto), new T.MeshLambertMaterial({ map }));
  };
  const colores = ['#d8452f', '#eda11f', '#3b83bd', '#4c9a50', '#c2468a'];
  const a = hoja(3.4, 1, (c, w, h) => { c.fillStyle = '#eceae2'; c.fillRect(0, 0, w, h); c.font = `900 ${h * 0.62}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; [...'DRUGSTORE'].forEach((q, i) => { c.fillStyle = colores[i % 5]; c.fillText(q, w * (0.07 + i * 0.1075), h * 0.54); }); });
  const nombre = (ancho: number, alto: number) => hoja(ancho, alto, (c, w, h) => { c.fillStyle = '#f1efe8'; c.fillRect(0, 0, w, h); c.fillStyle = '#2d3b50'; c.font = `italic 700 ${Math.min(h * 0.4, w * 0.2)}px serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Oh Lalá!', w / 2, h * 0.52); });
  a.rotation.y = -Math.PI / 2; a.position.set(CASA[0] - 0.12, y + 3.8, -13);
  const b = nombre(2.6, 1.9); b.rotation.y = -Math.PI / 2; b.position.set(CASA[0] - 0.14, y + 1.65, -13); const d = nombre(2.4, 1.3); d.position.set(12.9, y + 1.5, LOCAL[3] + 0.14);
  return new T.Group().add(a, b, d);
}

/** Las caras con foto usan los mismos materiales que los demás edificios. La vereda va aparte: tapa a la del mapa, que ya se dibuja con prioridad (ENCIMA, en centro.ts). */
export function conFotos({ fotos: m, piso }: ReturnType<typeof elordi>, materiales: MaterialesEdificios, granito: T.Texture): T.Group {
  const g = new T.Group(), encima = materialDe('pintado', granito).clone(); Object.assign(encima, { polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 });
  for (const [, geo] of piso.juntas()) { const q = new T.Mesh(geo, encima); q.receiveShadow = true; g.add(q); } for (const [que, geo] of m.juntas()) { const q = new T.Mesh(geo, materiales.de(que)); q.castShadow = q.receiveShadow = true; g.add(q); } return g;
}
