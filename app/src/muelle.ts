import * as T from 'three';
import type { Pano } from './hospital';
import { Piezas } from './piezas';
import { aMundo, type Lugar, type Obra, type Suelo } from './singulares';
import { caja } from './ypf';

// Muelle del lago Lácar, con la naviera, La Cueva y la explanada. Plantas de OpenStreetMap (664958372 a 664958376 y 944199001); lo demás, de capturas
// de la calle y una satelital, solo miradas: alturas y barcos son estimados. En metros desde donde arranca la pasarela: +z se mete en el lago, x va al sudeste.
export const MUELLE: Lugar = { en: [-446, -457], frente: 220 };
/** Cota del lago y altura del entablonado sobre el agua. */
export const AGUA = 641, TABLA = 1.3;
/** Por dónde se camina sobre tablas: x0, x1, z0, z1. */
export const TABLEROS: [number, number, number, number][] = [[-2.9, 1.2, -14, 0], [-1.6, 1.6, -1, 38], [-22.5, 1.6, 37.5, 54], [-27, -22.5, 51, 54], [-19.5, -2.8, -8, 1], [1.2, 6.5, -3.6, 0.6]];
type Punto = [number, number];
/** Barandas blancas; también frenan. */
export const BARANDAS: Punto[][] = [
  [[-1.6, 1], [-1.6, 37.5], [-22.5, 37.5], [-22.5, 51], [-27, 51], [-27, 54], [1.6, 54], [1.6, 2.3]], [[-1.6, 1], [-19.5, 1], [-19.5, -8], [-17.9, -8]], [[3.6, 0.5], [6.5, 0.5], [6.5, -3.6]],
];
/** Pasarela de tablas del borde de la costanera, con baranda de caño del lado del lago. */
export const COSTANERA: Punto[] = [[-19.4, -11.5], [-19.7, -15.3], [-29.6, -23.7], [-44.7, -24.1], [-61, -21.4]];
const GARITA = { x0: 1.7, x1: 3.5, z0: 0.4, z1: 2.2 };
export const EXPLANADA: Pano[] = [
  [[-19.7, -38], [27, -38], [21, -14], [-19.7, -14]], [[-19.7, -14], [14, -14], [14, -7], [-19.7, -9]], [[-30, -37.6], [-19.7, -38], [-19.7, -14.8], [-30, -23.4]], [[-61, -35.3], [-30, -37.6], [-30, -23.4], [-61, -21]],
];

const aca = (x: number, z: number): Punto => { const [ax, an] = aMundo(MUELLE, 1, 0), dx = ax - MUELLE.en[0], dn = an - MUELLE.en[1], e = x - MUELLE.en[0], n = -z - MUELLE.en[1]; return [e * dx + n * dn, e * dn - n * dx]; };
/** La explanada nunca queda bajo el lago: el terreno del mapa, de a 20 m, ahí se hunde de más. */
const SECO = 0.4;
const enPano = (q: Pano, a: number, b: number) => q.every(([x, z], i) => { const [u, v] = q[(i + 1) % 4]; return (u - x) * (b - z) - (v - z) * (a - x) >= 0; });
/** Altura del entablonado (o la mínima de la explanada) en un punto de la escena; null si ahí no hay. */
export function tablas(x: number, z: number): number | null {
  if (Math.abs(x - MUELLE.en[0]) > 80 || Math.abs(z + MUELLE.en[1]) > 80) return null;
  const [a, b] = aca(x, z); return TABLEROS.some(([x0, x1, z0, z1]) => a >= x0 && a <= x1 && b >= z0 && b <= z1) ? AGUA + TABLA : EXPLANADA.some((q) => enPano(q, a, b)) ? AGUA + SECO + 0.08 : null;
}
const TRAMOS = [...BARANDAS, COSTANERA].flatMap((l) => l.slice(1).map((b, i) => [l[i], b] as const));
/** Si un paso choca contra una baranda o la garita. Solo frena al acercarse o al cruzarla: si se aparece encima, se puede salir. */
export function chocaMuelle(x: number, z: number, deX: number, deZ: number): boolean {
  if (Math.abs(x - MUELLE.en[0]) > 80 || Math.abs(z + MUELLE.en[1]) > 80) return false;
  const p = aca(x, z), q = aca(deX, deZ), corto = Math.hypot(p[0] - q[0], p[1] - q[1]) < 3;
  if (p[0] > GARITA.x0 - 0.3 && p[0] < GARITA.x1 + 0.3 && p[1] > GARITA.z0 - 0.3 && p[1] < GARITA.z1 + 0.3) return true;
  const lado = (a: Punto, b: Punto, c: Punto) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0;
  const lejos = (a: Punto, b: Punto, c: Punto) => { const u = b[0] - a[0], v = b[1] - a[1], f = Math.min(1, Math.max(0, ((c[0] - a[0]) * u + (c[1] - a[1]) * v) / (u * u + v * v))); return Math.hypot(a[0] + u * f - c[0], a[1] + v * f - c[1]); };
  return TRAMOS.some(([a, b]) => { const n = lejos(a, b, p); return (n < 0.3 && n < lejos(a, b, q)) || (corto && lado(a, b, p) !== lado(a, b, q) && lado(q, p, a) !== lado(q, p, b)); });
}

const TRONCO = 0xb06f35, JUNTA = 0x7d4a22, PIEDRA = 0xaaa596, CHAPA = 0x59625f, TEJUELA = 0x4a4038, VIDRIO = 0x2c3b42, TIRANTE = 0xa8622c, BLANCO = 0xe9e8e1, GRIS = 0x9b968b, ACERO = 0xb4babd;

function barra(p: Piezas, color: number, a: T.Vector3Tuple, b: T.Vector3Tuple, grosor: number) {
  const va = new T.Vector3(...a), d = new T.Vector3(...b).sub(va), largo = d.length(); if (largo < 0.01) return;
  p.suma('pintado', new T.BoxGeometry(grosor, largo, grosor).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())).translate(...va.addScaledVector(d, largo / 2).toArray()), color);
}
/** Techo a dos aguas. `eje`: hacia dónde corre la cumbrera. `muro`: color de los hastiales, si los lleva. */
function dosAguas(g: Piezas, f: Piezas, eje: 'x' | 'z', x0: number, x1: number, z0: number, z1: number, y: number, pend: number, color: number, muro?: number) {
  const largo = eje === 'x' ? x1 - x0 : z1 - z0, ancho = eje === 'x' ? z1 - z0 : x1 - x0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, media = ancho / 2 + 0.6, falda = Math.hypot(media, media * pend), alto = (ancho / 2) * pend;
  const poner = (p: Piezas, q: T.BufferGeometry, c: number) => p.suma('pintado', (eje === 'x' ? q : q.rotateY(Math.PI / 2)).translate(cx, y, cz), c);
  for (const s of [-1, 1]) {
    const faldon = (p: Piezas, w: number, h: number, x: number, sobre: number, c: number) => poner(p, new T.BoxGeometry(w, h, falda).translate(0, sobre, 0).rotateX(s * Math.atan(pend)).translate(x, alto + 0.08 - (media * pend) / 2, (s * media) / 2), c);
    faldon(g, largo + 1.2, 0.12, 0, 0, color); for (let x = -largo / 2 - 0.4; x < largo / 2 + 0.6; x += 0.6) faldon(f, 0.06, 0.04, x, 0.07, new T.Color(color).multiplyScalar(0.8).getHex());
    for (const e of [-1, 1]) faldon(g, 0.08, 0.24, e * (largo / 2 + 0.62), -0.02, TIRANTE);
  }
  if (muro !== undefined) poner(g, new T.ExtrudeGeometry(new T.Shape([new T.Vector2(-ancho / 2, 0), new T.Vector2(ancho / 2, 0), new T.Vector2(0, alto)]), { depth: largo, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-largo / 2, 0, 0), muro);
}
/** Techo de cuatro aguas. */
const cuatroAguas = (g: Piezas, ancho: number, fondo: number, alto: number, x: number, y: number, z: number, color: number) => g.suma('pintado', new T.ConeGeometry(Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4).scale(ancho, alto, fondo).translate(x, y + alto / 2, z), color);
/** Paredes de tronco sobre zócalo de piedra. */
function troncos(g: Piezas, f: Piezas, x0: number, x1: number, z0: number, z1: number, y: number, alto: number, piedra = 0.9, hondo = 2.4) {
  const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; caja(g, TRONCO, w, alto - piedra, d, cx, y + piedra, cz); caja(g, PIEDRA, w + 0.16, piedra + hondo, d + 0.16, cx, y - hondo, cz);
  for (let h = piedra + 0.02; h < alto; h += 0.21) { caja(f, JUNTA, w + 0.03, 0.035, d + 0.03, cx, y + h, cz); }
  for (const x of [x0, x1]) for (const z of [z0, z1]) caja(g, TIRANTE, 0.2, alto, 0.2, x, y, z);
}
/** Abertura en una cara: `n` es hacia dónde mira. */
function abertura(g: Piezas, f: Piezas, n: 'x+' | 'x-' | 'z+' | 'z-', x: number, y: number, z: number, ancho: number, alto: number, hojas = 2, color = VIDRIO) {
  const enX = n[0] === 'x', s = n[1] === '+' ? 1 : -1, c = (p: Piezas, q: number, w: number, h: number, t: number, a: number, b: number, sale: number) => (enX ? caja(p, q, t, h, w, x + s * sale, y + b, z + a) : caja(p, q, w, h, t, x + a, y + b, z + s * sale));
  c(g, color, ancho, alto, 0.06, 0, 0, 0.04); for (let i = 0; i <= hojas; i++) c(f, TIRANTE, 0.09, alto, 0.08, -ancho / 2 + (i * ancho) / hojas, 0, 0.07); for (const h of [-0.08, alto]) c(f, TIRANTE, ancho + 0.2, 0.1, 0.1, 0, h, 0.07);
}
function baranda(g: Piezas, l: Punto[], y: (x: number, z: number) => number, color: number, barras: [number, number][], cada: number, parante: number, alto: number) {
  for (let i = 1; i < l.length; i++) {
    const [a, b] = [l[i - 1], l[i]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / cada)), en = (k: number): T.Vector3Tuple => { const x = a[0] + ((b[0] - a[0]) * k) / n, z = a[1] + ((b[1] - a[1]) * k) / n; return [x, y(x, z), z]; };
    for (let k = 0; k <= n; k++) { const [x, h, z] = en(k); caja(g, color, parante, alto, parante, x, h, z); if (k < n) { const o = en(k + 1); for (const [sube, grosor] of barras) barra(g, color, [x, h + sube, z], [o[0], o[1] + sube, o[2]], grosor); } }
  }
}

interface Barco { x: number; z: number; giro: number; largo: number; ancho: number; casco: number; cabina?: [number, number, number]; techo?: number; borda?: number; y?: number }
/** Lancha con la proa hacia +z antes de girar. `cabina`: desde y hasta dónde del largo (0 popa, 1 proa) y su alto. */
function lancha(g: Piezas, { x, z, giro, largo, ancho, casco, cabina, techo = BLANCO, borda = 0.95, y = 0 }: Barco) {
  const n = 10, medio = (t: number) => (ancho / 2) * (t < 0.55 ? 0.94 + 0.11 * t : Math.sqrt(Math.max(0, 1 - ((t - 0.55) / 0.45) ** 2)) || 0.02), alto = (t: number) => borda + 0.45 * t * t, pos: number[] = [], cub: number[] = [];
  const P = (t: number, s: number, arriba: boolean) => [s * medio(t) * (arriba ? 1 : 0.68), arriba ? alto(t) : -0.45 + 0.35 * t ** 4, (t - 0.5) * largo * (arriba ? 1 : 0.95)], cara = (a: number[], b: number[], c: number[], d: number[], q = pos) => q.push(...a, ...c, ...b, ...a, ...d, ...c);
  for (let i = 0; i < n; i++) {
    const a = i / n, b = (i + 1) / n; cara(P(a, 1, false), P(b, 1, false), P(b, 1, true), P(a, 1, true)); cara(P(b, -1, false), P(a, -1, false), P(a, -1, true), P(b, -1, true)); cara(P(a, -1, false), P(b, -1, false), P(b, 1, false), P(a, 1, false));
    const baja = (q: number[]) => [q[0], q[1] - 0.12, q[2]]; cara(baja(P(a, -1, true)), baja(P(a, 1, true)), baja(P(b, 1, true)), baja(P(b, -1, true)), cub);
  }
  cara(P(0, -1, false), P(0, 1, false), P(0, 1, true), P(0, -1, true));
  const sumar = (q: T.BufferGeometry, c: number) => g.suma('pintado', q.rotateY(giro).translate(x, y, z), c), malla = (l: number[]) => { const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(l, 3)); q.computeVertexNormals(); return q; };
  sumar(malla(pos), casco); sumar(malla(cub), 0xd9d6cb);
  const bloque = (c: number, w: number, h: number, l: number, abajo: number, t: number) => sumar(new T.BoxGeometry(w, h, l).translate(0, abajo + h / 2, (t - 0.5) * largo), c);
  if (cabina) { const [de, a, h] = cabina, l = (a - de) * largo, t = (a + de) / 2, w = ancho * 0.76; bloque(BLANCO, w, h, l, borda - 0.1, t); bloque(VIDRIO, w + 0.04, h * 0.36, l * 0.94, borda + h * 0.42, t); bloque(VIDRIO, w * 0.86, h * 0.36, l + 0.05, borda + h * 0.42, t); for (let i = 1; i < l / 1.3; i++) bloque(BLANCO, w + 0.06, h * 0.36, 0.12, borda + h * 0.42, de + (i * 1.3) / largo); bloque(techo, w + 0.3, 0.12, l + 0.5, borda - 0.1 + h, t); bloque(ACERO, 0.05, 1.5, 0.05, borda + h, t); }
  else bloque(0x6d5a48, ancho * 0.7, 0.12, 0.4, borda - 0.35, 0.4);
}

const arbusto = (g: Piezas, x: number, y: number, z: number, r: number, color: number, alto = 0.85) => g.suma('pintado', new T.IcosahedronGeometry(r, 1).scale(1, alto, 1).translate(x, y + r * alto * 0.75, z), color);

/** Los que están amarrados o fondeados frente al muelle. */
const FLOTA: Barco[] = [
  { x: 4.1, z: 23.5, giro: 0, largo: 15.5, ancho: 4, casco: BLANCO, cabina: [0.12, 0.78, 1.9] }, { x: -25.1, z: 42.2, giro: Math.PI, largo: 16.5, ancho: 4.2, casco: BLANCO, cabina: [0.1, 0.72, 2.1], borda: 1.15 },
  { x: -3.3, z: 13, giro: Math.PI, largo: 8.5, ancho: 2.7, casco: 0xe6e5df }, { x: -3.6, z: 28.5, giro: Math.PI, largo: 9, ancho: 3, casco: BLANCO, cabina: [0.35, 0.68, 1.5], techo: 0xd2502c }, { x: -8.4, z: 26, giro: Math.PI - 0.25, largo: 5.6, ancho: 2.1, casco: 0xc5372b, borda: 0.6 },
  { x: 16, z: 45, giro: 0.6, largo: 6.5, ancho: 2.2, casco: BLANCO, cabina: [0.45, 0.7, 0.8], borda: 0.8 }, { x: -42, z: 34, giro: 1.1, largo: 7.5, ancho: 2.4, casco: BLANCO, cabina: [0.4, 0.68, 0.7], borda: 0.8 },
];

/** Dónde espera la lancha en la que se navega (lancha.ts): al lado de la pasarela, con la proa al lago. */
export const amarre = () => { const [x, n] = aMundo(MUELLE, 5, 12), [bx, bn] = aMundo(MUELLE, 5, 13); return { x, z: -n, giro: Math.atan2(x - bx, bn - n) }; };
/** Lo que no deja pasar a una lancha: las tablas del muelle y los barcos. */
export function estorbaEnElAgua(x: number, z: number): boolean {
  if (Math.abs(x - MUELLE.en[0]) > 80 || Math.abs(z + MUELLE.en[1]) > 80) return false;
  const [a, b] = aca(x, z);
  if (TABLEROS.some(([x0, x1, z0, z1]) => a >= x0 && a <= x1 && b >= z0 && b <= z1) || (a > -19.3 && a < -3.1 && b > 1 && b < 4.1)) return true;
  return FLOTA.some((q) => { const u = a - q.x, v = b - q.z, c = Math.cos(q.giro), s = Math.sin(q.giro); return Math.abs(u * c - v * s) < q.ancho / 2 && Math.abs(u * s + v * c) < q.largo / 2; });
}

export function muelle(suelo: Suelo): Obra {
  const g = new Piezas(), f = new Piezas(), Y = TABLA, piso: Suelo = (x, z) => Math.max(suelo(x, z), SECO);
  // entablonados: losa de tirantes, tablas atravesadas y pilotes hasta el fondo
  TABLEROS.forEach(([x0, x1, z0, z1], n) => {
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, sube = Y - n * 0.004; caja(g, GRIS, w, 0.14, d, cx, sube - 0.14, cz); caja(g, 0x77736a, w - 0.1, 0.22, d - 0.1, cx, sube - 0.36, cz);
    if (d > w * 0.9) for (let z = z0 + 0.22; z < z1; z += 0.22) caja(f, z % 0.66 < 0.22 ? 0x6b675f : 0x7a756b, w, 0.012, 0.025, cx, sube, z); else for (let x = x0 + 0.22; x < x1; x += 0.22) caja(f, 0x716c63, 0.025, 0.012, d, x, sube, cz);
    if (z1 > 0.5) for (let z = Math.max(z0, 0) + 0.4; z <= z1; z += 3.4) for (let x = x0 + 0.2; x <= x1; x += Math.max(1.4, (w - 0.4) / Math.max(1, Math.round(w / 4)))) { const b = suelo(x, z) - 0.6; if (b < Y - 0.5) caja(g, 0x6f675b, 0.26, Y - 0.3 - b, 0.26, x, b, z); }
  });
  caja(g, GRIS, 16.2, 0.12, 3, -11.2, Y - 0.75, 2.6); for (let x = -19; x < -3; x += 2.6) for (const z of [1.4, 3.9]) { const b = suelo(x, z) - 0.4; caja(g, 0x6f675b, 0.2, Y - 0.75 - b, 0.2, x, b, z); } // terraza de abajo
  for (const l of BARANDAS) baranda(g, l, () => Y, BLANCO, [[1.02, 0.11], [0.52, 0.09]], 2.1, 0.11, 1.02);
  for (const z of [12.5, 27]) for (const s of [-1, 1]) { barra(f, BLANCO, [s * 1.6, Y + 0.1, z], [s * 1.6, Y + 0.98, z + 1.7], 0.07); barra(f, BLANCO, [s * 1.6, Y + 0.98, z], [s * 1.6, Y + 0.1, z + 1.7], 0.07); }

  // techo de la punta, de tejuela sobre postes con riostras
  for (let i = 0; i <= 5; i++) { const x = -18.2 + i * 3.32; for (const z of [38.9, 49.3]) { const s = z < 44 ? 1 : -1; caja(g, TIRANTE, 0.22, 2.8, 0.22, x, Y, z); barra(g, TIRANTE, [x, Y + 1.9, z], [x, Y + 2.8, z + s * 0.9], 0.13); if (i < 5) barra(g, TIRANTE, [x, Y + 1.9, z], [x + 0.9, Y + 2.8, z], 0.12); if (i) barra(g, TIRANTE, [x, Y + 1.9, z], [x - 0.9, Y + 2.8, z], 0.12); } caja(g, TIRANTE, 0.18, 0.22, 10.6, x, Y + 2.75, 44.1); caja(g, TIRANTE, 0.14, 2.3, 0.14, x, Y + 2.8, 44.1); }
  for (const z of [38.9, 49.3]) caja(g, TIRANTE, 17, 0.24, 0.2, -9.9, Y + 2.78, z); dosAguas(g, f, 'x', -18.4, -1.4, 38.6, 49.6, Y + 2.95, 0.42, TEJUELA);
  for (const x of [-15, -10, -5]) { caja(g, 0x8a6a48, 2.4, 0.08, 0.45, x, Y + 0.42, 44.1); for (const s of [-1, 1]) caja(g, 0x8a6a48, 0.1, 0.42, 0.4, x + s, Y, 44.1); }

  // naviera: cuerpo con torrecita, ala del oeste, administración y el pasaje techado del medio
  troncos(g, f, -12.4, -3, -12.4, -3.6, Y, 2.7); cuatroAguas(g, 11, 10.4, 2.5, -7.7, Y + 2.7, -8, CHAPA); caja(g, TRONCO, 3.9, 2.2, 3.9, -7.7, Y + 3, -8); for (const n of ['x+', 'x-', 'z+', 'z-'] as const) abertura(g, f, n, -7.7 + (n === 'x+' ? 1.95 : n === 'x-' ? -1.95 : 0), Y + 4.45, -8 + (n === 'z+' ? 1.95 : n === 'z-' ? -1.95 : 0), 3.2, 0.5, 4); cuatroAguas(g, 5.4, 5.4, 1.5, -7.7, Y + 5.2, -8, CHAPA);
  troncos(g, f, -17.9, -12.3, -10.9, -7.5, Y, 2.5, 0.95); dosAguas(g, f, 'x', -17.9, -11.4, -10.9, -7.5, Y + 2.5, 0.5, CHAPA, TRONCO);
  troncos(g, f, 1.3, 6, -13, -3.7, Y, 2.6); dosAguas(g, f, 'z', 1.3, 6, -13, -3.7, Y + 2.6, 0.5, CHAPA, TRONCO);
  for (const x of [-10.4, -7.7, -5]) { abertura(g, f, 'z+', x, Y + 1, -3.55, 2.2, 1.25, 2); abertura(g, f, 'z-', x, Y + 1, -12.45, 2, 1.2, 2); } for (const x of [-16.3, -14.2]) for (const s of ['z+', 'z-'] as const) abertura(g, f, s, x, Y + 1.05, s === 'z+' ? -7.45 : -10.95, 1.4, 1.1, 2); abertura(g, f, 'x-', -17.95, Y + 0.05, -9.2, 1, 2.1, 1, 0x6b3f1e);
  for (const z of [-11, -8.4, -5.6]) abertura(g, f, 'x+', 6.05, Y + 1, z, 1.7, 1.15, 2); abertura(g, f, 'z+', 3.6, Y + 1, -3.65, 2.4, 1.2, 3); abertura(g, f, 'x+', -2.95, Y + 1, -5.6, 1.8, 1.2, 2); abertura(g, f, 'x+', -2.95, Y, -9, 1, 2.1, 1, 0x6b3f1e); abertura(g, f, 'x-', 1.25, Y, -8.6, 1, 2.1, 1, 0x6b3f1e);
  dosAguas(g, f, 'z', -2.9, 1.3, -16.8, -0.2, Y + 2.95, 0.55, CHAPA);
  for (const z of [-16.6, -13.4, -0.5]) { for (const x of [-2.75, 1.15]) { const b = Math.min(Y, suelo(x, z)); caja(g, TIRANTE, 0.24, Y + 3 - b, 0.24, x, b, z); barra(g, TIRANTE, [x, Y + 2.1, z], [x + (x < 0 ? 0.8 : -0.8), Y + 2.95, z], 0.14); } caja(g, TIRANTE, 4.3, 0.22, 0.2, -0.8, Y + 2.8, z); caja(g, TIRANTE, 0.16, 1.1, 0.16, -0.8, Y + 2.95, z); for (const s of [-1, 1]) barra(g, TIRANTE, [-0.8, Y + 3, z], [-0.8 + s * 1.1, Y + 3.5, z], 0.13); }
  // garita de la pasarela
  { const { x0, x1, z0, z1 } = GARITA, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; caja(g, GRIS, 2, 0.14, 2, cx, Y - 0.14, cz); for (const [a, b] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) { const h = suelo(a, b) - 0.4; caja(g, 0x6f675b, 0.2, Y - h, 0.2, a, h, b); } caja(g, 0x9c5a28, 1.8, 2.35, 1.8, cx, Y, cz); for (const n of ['x+', 'x-', 'z+', 'z-'] as const) abertura(g, f, n, n === 'x+' ? x1 : n === 'x-' ? x0 : cx, Y + 1.1, n === 'z+' ? z1 : n === 'z-' ? z0 : cz, 1.5, 1.05, 2); cuatroAguas(g, 2.7, 2.7, 1.25, cx, Y + 2.35, cz, 0x35302c); }
  // La Cueva, con su porche hacia la avenida
  { const y = suelo(9.9, -17) + 0.15; troncos(g, f, 7.3, 12.4, -20.6, -11.6, y, 2.6, 0.35); dosAguas(g, f, 'z', 7.3, 12.4, -22.9, -11.6, y + 2.6, 0.55, CHAPA); g.suma('pintado', new T.ExtrudeGeometry(new T.Shape([new T.Vector2(-2.55, 0), new T.Vector2(2.55, 0), new T.Vector2(0, 1.4)]), { depth: 8.9, bevelEnabled: false }).translate(9.85, y + 2.6, -20.6), TRONCO);
    for (const x of [7.4, 12.3]) { caja(g, TIRANTE, 0.26, 2.7, 0.26, x, y, -22.7); barra(g, TIRANTE, [x, y + 1.8, -22.7], [x + (x < 9 ? 0.9 : -0.9), y + 2.6, -22.7], 0.15); } caja(g, TIRANTE, 5.4, 0.24, 0.22, 9.85, y + 2.5, -22.7); caja(g, TIRANTE, 0.18, 1.3, 0.18, 9.85, y + 2.7, -22.7);
    for (const x of [8.6, 11.1]) abertura(g, f, 'z-', x, y + 0.05, -20.65, 2.1, 2.1, 2, 0xa5642f); abertura(g, f, 'x-', 7.25, y + 1, -14, 1.6, 1.1, 2); for (const z of [-15.5, -14.6]) { caja(g, 0x3a3a3a, 0.22, 1.6, 0.22, 9, y + 3.4, z); caja(g, 0x2b2b2b, 0.36, 0.1, 0.36, 9, y + 5, z); } }

  // costanera: tablas, murito de piedra y baranda de caño
  const borde = (x: number, z: number) => Math.max(suelo(x, z), 0.35) + 0.14;
  for (let i = 1; i < COSTANERA.length; i++) {
    const [a, b] = [COSTANERA[i - 1], COSTANERA[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], gira = Math.atan2(-u[1], u[0]);
    for (let s = 0; s < l; s += 1) { const x = a[0] + u[0] * (s + 0.5), z = a[1] + u[1] * (s + 0.5), y = borde(x, z), pieza = (c: number, w: number, h: number, d: number, sale: number, abajo: number, p = g) => p.suma('pintado', new T.BoxGeometry(w, h, d).translate(0, abajo + h / 2, sale).rotateY(gira).translate(x, y, z), c); pieza(GRIS, 1.06, 0.12, 1.7, 0.7, -0.12); pieza(PIEDRA, 1.06, 2.2, 0.35, -0.12, -2.26); pieza(0x716c63, 0.04, 0.012, 1.7, 0.7, 0, f); }
  }
  baranda(g, COSTANERA, borde, ACERO, [[1, 0.06], [0.7, 0.035], [0.4, 0.035]], 2, 0.07, 1);

  // canteros, arbustos, ciprés con su cartel, mástil, glorieta, bancos y faroles
  const verde = (x: number, z: number, rx: number, rz: number) => { const q = new T.CircleGeometry(1, 20).rotateX(-Math.PI / 2).scale(rx, 1, rz).translate(x, 0, z), p = q.getAttribute('position'); for (let i = 0; i < p.count; i++) p.setY(i, piso(p.getX(i), p.getZ(i)) + 0.2); g.suma('pintado', q, 0x66743c); };
  verde(0.5, -23.6, 4.4, 3.4); verde(-10.5, -18.6, 4.2, 3.2); verde(-22.6, -28.4, 3.2, 2.6);
  { const x = 1.4, z = -23, y = piso(x, z) + 0.15; for (let i = 0; i < 5; i++) g.suma('pintado', new T.ConeGeometry(1.35 - i * 0.24, 1.5, 9).rotateY(i).translate(x, y + 0.9 + i * 0.72, z), [0x6d7a2e, 0x64722b][i % 2]); }
  { const x = -0.8, z = -26, y = piso(x, z) + 0.1; for (const s of [-1, 1]) caja(g, 0x8a5a2e, 0.14, 0.6, 0.14, x + s * 0.7, y, z); caja(g, 0xb8783f, 2, 0.8, 0.1, x, y + 0.5, z); }
  { const x = 4.6, z = -16.6, y = piso(x, z) + 0.08; for (const s of [-1, 1]) caja(g, 0x8a4a22, 0.16, 2.3, 0.16, x + s * 1.75, y, z); caja(g, 0x1f4f8f, 3.3, 1.5, 0.08, x, y + 0.55, z); caja(g, 0x8a4a22, 3.8, 0.12, 0.14, x, y + 2.1, z); }
  for (const [i, [x, z, r]] of ([[-13, -18.4, 1], [-11, -20.2, 0.8], [-8.6, -17, 1.1], [-7.4, -19.6, 0.8], [-3.4, -24.6, 0.7], [3.6, -24.8, 0.6], [-24, -29.4, 0.8], [-14, -14.6, 0.9], [-16.4, -13.8, 0.8], ...[-52, -48.6, -45.4, -34, -30.6, -27.4, -17, -13.8, -10.4, 1.6, 5, 8.2, 18.5, 21.6].map((q) => [q, -35.4 - (q < -30 ? (q + 30) * 0.075 : 0), 0.95])] as [number, number, number][]).entries()) arbusto(g, x, piso(x, z) + 0.08, z, r, [0x4f6330, 0x5a6b35, 0x47592c][i % 3]);
  { const x = -23.6, z = -26.4, y = piso(x, z) + 0.1; g.suma('pintado', new T.CylinderGeometry(0.05, 0.09, 9, 8).translate(x, y + 4.5, z), 0xf0f0ec); caja(g, 0xb7b1a3, 1, 0.45, 1, x, y, z); for (const [k, c] of [0x74acdf, 0xffffff, 0x74acdf].entries()) caja(g, c, 1.5, 0.3, 0.03, x + 0.82, y + 8.5 - k * 0.3, z); }
  { const x = -16, z = -21, y = piso(x, z) + 0.08; for (const a of [-1, 1]) for (const b of [-1, 1]) caja(g, TIRANTE, 0.16, 2.3, 0.16, x + a, y, z + b); cuatroAguas(g, 3.3, 3.3, 1.2, x, y + 2.3, z, 0x5f5a52); caja(g, 0x8a6a48, 1.5, 0.9, 0.08, x, y + 0.9, z); }
  for (const [x, z] of [[-4.6, -28.8], [6, -28.8], [-36, -27.4], [-50, -26]]) { const y = piso(x, z) + 0.08; caja(g, 0xb8692e, 1.8, 0.07, 0.45, x, y + 0.42, z); caja(g, 0xb8692e, 1.8, 0.4, 0.06, x, y + 0.6, z + 0.24); for (const s of [-1, 1]) caja(g, 0x4a3524, 0.1, 0.45, 0.42, x + s * 0.75, y, z); }
  for (const [x, z] of [[13.8, -25], [-5.6, -14.4], [-32, -26.2], [-54, -24.8]]) { const y = piso(x, z); g.suma('pintado', new T.CylinderGeometry(0.06, 0.1, 7.5, 8).translate(x, y + 3.75, z), 0x7f8468); caja(g, 0xd5d8d6, 0.75, 0.16, 0.28, x + 0.25, y + 7.5, z); g.luz(x + 0.35, y + 7.42, z, 13); }
  for (let x = -58; x < 24; x += 3.6) { const z = -36.6 - (x < -30 ? (x + 30) * 0.075 : 0), y = piso(x, z); caja(g, 0x54301c, 0.2, 0.75, 0.2, x, y, z); }

  // barcos amarrados y el que está en seco, sobre los rieles del varadero
  for (const b of FLOTA) lancha(g, b);
  for (const b of FLOTA.slice(5)) { barra(g, ACERO, [b.x, 0.7, b.z], [b.x, 10, b.z], 0.08); barra(g, ACERO, [b.x, 1.6, b.z], [b.x - Math.sin(b.giro) * 2.8, 1.6, b.z - Math.cos(b.giro) * 2.8], 0.12); }
  { const x = 19.5, y = Math.max(suelo(x, -9), suelo(x, -2)) + 1.5; lancha(g, { x, z: -5.5, y, giro: Math.PI, largo: 13, ancho: 3.6, casco: 0x2f6b48, cabina: [0.12, 0.74, 1.7] }); for (const z of [-10, -5.5, -1.5]) { const b = suelo(x, z); caja(g, 0x5b4a39, 3, 0.25, 0.3, x, y - 0.72, z); for (const s of [-1, 1]) caja(g, 0x5b4a39, 0.24, y - 0.6 - b, 0.24, x + s * 1.2, b, z); }
    for (const s of [-1, 1]) for (let z = -15; z < 9; z += 2) barra(g, 0x6b4a35, [x + s * 1.2, suelo(x + s * 1.2, z) + 0.12, z], [x + s * 1.2, suelo(x + s * 1.2, z + 2) + 0.12, z + 2], 0.12); }
  return { gruesa: g, fina: f };
}

/** Adoquines dibujados acá, sin imagen: hiladas trabadas de grises rosados. Cubre 2,4 m. */
function adoquin(): T.Texture {
  const L = 512, l = document.createElement('canvas'); l.width = l.height = L; const c = l.getContext('2d')!; c.fillStyle = '#5d564f'; c.fillRect(0, 0, L, L);
  let s = 7; const azar = () => (s = (s * 16807) % 2147483647) / 2147483647, filas = 20, h = L / filas;
  for (let i = 0; i < filas; i++) { const n = 15, w = L / n, corre = (i % 2) * w / 2; for (let k = 0; k < n; k++) { const t = 118 + azar() * 46, rosa = azar() * 16, x = k * w + corre; c.fillStyle = `rgb(${t + rosa},${t},${t - 8})`; for (const o of [0, -L]) { c.beginPath(); c.roundRect(x + o + 1.6, i * h + 1.6, w - 3.2, h - 3.2, 4); c.fill(); } } }
  const t = new T.CanvasTexture(l); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
/** La explanada, con fajas de laja rojiza cada 9 m. */
export function explanada(suelo: Suelo): T.Mesh {
  const pos: number[] = [], uv: number[] = [], col: number[] = [], comun = new T.Color(0xffffff), laja = new T.Color(0xd9b3a4);
  EXPLANADA.forEach((q, n) => {
    const en = (u: number, v: number): Punto => [0, 1].map((k) => (q[0][k] * (1 - u) + q[1][k] * u) * (1 - v) + (q[3][k] * (1 - u) + q[2][k] * u) * v) as Punto;
    const nu = Math.round(Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) / 0.9), nv = Math.round(Math.hypot(q[3][0] - q[0][0], q[3][1] - q[0][1]) / 0.9);
    for (let i = 0; i < nu; i++) for (let k = 0; k < nv; k++) {
      const c = n !== 1 && (i % 10 === 9 || k % 10 === 9) ? laja : comun, e = [en(i / nu, k / nv), en(i / nu, (k + 1) / nv), en((i + 1) / nu, (k + 1) / nv), en((i + 1) / nu, k / nv)];
      for (const o of [0, 1, 2, 0, 2, 3]) { const [x, z] = e[o]; pos.push(x, Math.max(suelo(x, z), SECO) + 0.08, z); uv.push(x / 2.4, z / 2.4); col.push(c.r, c.g, c.b); }
    }
  });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const m = new T.Mesh(g, new T.MeshLambertMaterial({ map: adoquin(), vertexColors: true })); m.receiveShadow = true; return m;
}

/** Los carteles de la naviera: el de madera del cantero y el azul. */
export function cartelesMuelle(suelo: Suelo): T.Group {
  const letras = (renglones: string[], ancho: number, alto: number, color: string, x: number, y: number, z: number) => {
    const l = document.createElement('canvas'); l.width = 512; l.height = Math.round((512 * alto) / ancho); const c = l.getContext('2d')!; c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `600 ${Math.round((l.height / renglones.length) * 0.62)}px sans-serif`;
    renglones.forEach((t, i) => c.fillText(t, 256, (l.height * (i + 0.5)) / renglones.length, 490));
    const map = new T.CanvasTexture(l); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; const m = new T.Mesh(new T.PlaneGeometry(ancho, alto), new T.MeshLambertMaterial({ map, transparent: true, alphaTest: 0.3 })); m.rotation.y = Math.PI; m.position.set(x, y, z); return m;
  };
  return new T.Group().add(letras(['Naviera', 'Lácar & Nonthué'], 1.8, 0.7, '#3a2413', -0.8, suelo(-0.8, -26) + 1, -26.07), letras(['Naviera', 'Lácar & Nonthué'], 3, 1.2, '#ffffff', 4.6, suelo(4.6, -16.6) + 1.38, -16.66));
}
