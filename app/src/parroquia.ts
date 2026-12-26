import * as T from 'three';
import { ADORNOS } from './adornos';
import { costado } from './drury';
import { paredConArco } from './hitos';
import { maqueta } from './maqueta';
import type { Caja, Fotos } from './maqueta';
import { Piezas } from './piezas';
import { aMundo, type Lugar, type Obra, type Suelo } from './singulares';
import { azarDe } from './suelos';

// Parroquia San José, Roca y Drury: frente blanco con zócalo de piedra, portal de madera, alero de chapa con puntales, campanario de ocho lados con aguja y, al
// costado, la casita de madera de la secretaría. Los lados salen de OpenStreetMap (836815437); el frente retirado, el atrio y las alturas, de medir una captura
// de calle, solo mirada (±10 %). El contrafrente es estimado. Desde la esquina: x crece hacia Drury (la iglesia va hacia -x) y z hacia Roca.
export const PARROQUIA: Lugar = { en: [181.01, 168.18], frente: 336.6 };
type P = [x: number, z: number];
export const FRENTE = -4.6, NAVE: Caja = [-16.9, -0.3, -47.9, FRENTE], TORRE: Caja = [-12.45, -7.8, -9.15, FRENTE + 0.02];
/** Los tres cuerpos que asoman a los costados. */
const BRAZOS: Caja[] = [[-18.1, 0.9, -18.9, -12.7], [-18.1, 0.9, -28.1, -22.7], [-18.1, 0.9, -37.7, -32.3]];
const ANEXO: P[] = [[-18, FRENTE], [-18, -1.2], [-17.1, -0.2], [-14.2, -0.2], [-15.2, FRENTE]], ABSIDE: P[] = [[-16.9, -47.9], [-12.6, -51.1], [-5.8, -51.1], [-0.3, -47.9]];
/** Lo que frena al caminar. */
export const PLANTA: P[] = [[-18, -0.2], [-14.2, -0.2], [-15.2, FRENTE], [-0.3, FRENTE], [-0.3, -12.7], [0.9, -12.7], [0.9, -18.9], [-0.3, -18.9], [-0.3, -22.7], [0.9, -22.7], [0.9, -28.1], [-0.3, -28.1], [-0.3, -32.3], [0.9, -32.3], [0.9, -37.7], [-0.3, -37.7],
  [-0.3, -47.9], [-5.8, -51.1], [-12.6, -51.1], [-16.9, -47.9], [-16.9, -37.7], [-18.1, -37.7], [-18.1, -32.3], [-16.9, -32.3], [-16.9, -28.1], [-18.1, -28.1], [-18.1, -22.7], [-16.9, -22.7], [-16.9, -18.9], [-18.1, -18.9], [-18.1, -12.7], [-16.9, -12.7], [-16.9, FRENTE], [-18, FRENTE]];
/** El atrio: el borde de cada escalón, de abajo hacia arriba. */
const ESCALON = 0.16, ATRIO: P[][] = [0, 0.36, 0.72].map((d) => [[-18, FRENTE], [-18, 3.9 - d], [-1.3 - d * 0.5, 3.6 - d], [2.9 - d * 1.2, -2.4], [2.9 - d * 1.2, FRENTE]]);
const dentro = (l: P[], x: number, z: number) => l.reduce((si, [ax, az], i) => { const [bx, bz] = l[(i + 1) % l.length]; return az > z !== bz > z && x < ax + ((z - az) * (bx - ax)) / (bz - az) ? !si : si; }, false);

const BLANCO = '#efede6', CREMA = '#e3dac0', PIEDRA = '#b3a78d', TABLA = '#9c6238', CHAPA = '#7b858e';
const MADERA = 0x8f4e2a, OSCURO = 0x2b2d30, VIDRIO = 0x27323a, TEJA = 0xb0502f, GRIS = 0x8f918f, PINTURA = 0xefede6, AGUJA = 0x30363d;
const nivel = (suelo: Suelo) => Math.max(...ATRIO[0].map(([x, z]) => suelo(x, z))) + 0.17 + 2 * ESCALON - 0.05;

/** Altura del atrio en un punto de la escena, para caminar arriba. Null: afuera. */
export function atrio(x: number, z: number, altura: (x: number, z: number) => number): number | null {
  const [e, n] = PARROQUIA.en; if (Math.hypot(x - e, z + n) > 25) return null;
  const [ex, nx] = aMundo(PARROQUIA, 1, 0), [ez, nz] = aMundo(PARROQUIA, 0, 1), a = x - e, b = -z - n, u = a * (ex - e) + b * (nx - n), v = a * (ez - e) + b * (nz - n);
  const k = ATRIO.filter((l) => dentro(l, u, v)).length; if (!k) return null;
  const base = altura(e, -n), suelo: Suelo = (p, q) => { const [E, N] = aMundo(PARROQUIA, p, q); return altura(E, -N) - base; };
  return base + nivel(suelo) - (3 - k) * ESCALON;
}

export function parroquia(suelo: Suelo): Obra & { fotos: Fotos; piso: Piezas; y: number } {
  const { g, f, m, pega, barra, tri, dosAguas, muro, tramo } = maqueta(suelo, { alero: 0xd9d5c9, canto: 0x4a5057, marco: OSCURO, vidrio: VIDRIO, techo: CHAPA }), y = nivel(suelo);
  const prisma = (l: P[], alto: number) => new T.ExtrudeGeometry(new T.Shape(l.map(([x, z]) => new T.Vector2(x, -z))), { depth: alto, bevelEnabled: false }).rotateX(-Math.PI / 2);

  // ---------- atrio: tres escalones y losas grises
  ATRIO.forEach((l, i) => { const tope = y - (2 - i) * ESCALON; g.suma('pintado', prisma(l, 1.2).translate(0, tope - 1.2, 0), [0x9b9c9a, 0x909291, 0x86888a][i]); });
  const L = 0.95; for (let x = -18; x < 3; x += L) for (let z = FRENTE; z < 4; z += L) {
    if (![[0.03, 0.03], [L - 0.03, 0.03], [0.03, L - 0.03], [L - 0.03, L - 0.03]].every(([a, b]) => dentro(ATRIO[2], x + a, z + b))) continue;
    g.caja('pintado', L - 0.04, 0.02, L - 0.04, x + L / 2, y, z + L / 2, new T.Color(0x9c9d9b).multiplyScalar(0.92 + 0.14 * azarDe(x, z)));
  }

  // ---------- nave, brazos y ábside
  const ALTO = 7.3, PEND = 0.38, cumbre = ALTO + 8.3 * PEND;
  muro('revoque', BLANCO, NAVE, y - 1.5, y + ALTO); dosAguas(NAVE, 'z', y + ALTO, PEND, 0.5, 'revoque', BLANCO);
  // los brazos asoman al oeste; sobre Drury (+x) va el costado de piedra (drury.ts)
  for (const [x0, , z0, z1] of BRAZOS) { const b: Caja = [x0, -1, z0, z1]; muro('revoque', CREMA, b, y - 1.5, y + ALTO - 1.2 * PEND); dosAguas([x0, -0.7, z0, z1], 'z', y + ALTO - 1.2 * PEND, PEND, 0.35, 'revoque', CREMA); pega(g, 0xa89d85, 'o', x0, (z0 + z1) / 2, y - 1.4, z1 - z0 + 0.1, 2.3, 0.08); }
  m.suma('revoque', prisma(ABSIDE, 8.2).translate(0, y - 1.5, 0), BLANCO);
  ABSIDE.slice(1).forEach(([x, z], i) => { const [a, b] = ABSIDE[i], h = y + 6.7; tri('chapa', CHAPA, [[x, h, z], [a, h, b], [-8.6, y + cumbre - 0.6, -47.7]]); });
  for (const z of [-6, -7.6, -9.2, -10.8, -20.8, -30.2, -40, -42.2, -44.4]) { // ventanas finas entre pilares (lado oeste), con el zócalo abajo
    pega(g, VIDRIO, 'o', NAVE[0], z, y + 1.1, 0.5, 4.4, 0.04); for (const s of [-0.62, 0.62]) pega(g, PINTURA, 'o', NAVE[0], z + s, y, 0.3, 6.4, 0.24);
  }
  for (const [a, b] of [[-12.7, FRENTE], [-22.7, -18.9], [-32.3, -28.1], [-47.9, -37.7]]) for (const x of [NAVE[0] - 0.05]) muro('piedra', PIEDRA, [x - 0.1, x + 0.1, a, b], y - 1.4, y + 0.9);

  // ---------- frente a Roca: zócalo, ventanas altas, imagen y cruz calada
  const s = FRENTE; muro('piedra', PIEDRA, [-15.6, -10.4, s - 0.1, s + 0.2], y - 1, y + 0.85); muro('piedra', PIEDRA, [-7.5, -0.15, s - 0.1, s + 0.2], y - 1, y + 0.85);
  for (const x of [-6.1, -5, -3.9, -2.8, -1.7]) { pega(g, VIDRIO, 's', s, x, y + 0.85, 0.46, 4.6, 0.04); for (const d of [-0.55, 0.55]) pega(g, PINTURA, 's', s, x + d, y + 0.85, 0.42, 5.2, 0.17); }
  pega(g, GRIS, 's', s, -14.75, y + 0.85, 0.36, 5, 0.1); pega(g, GRIS, 's', s, -13.15, y + 0.85, 0.24, 2.1, 0.16); pega(g, GRIS, 's', s + 0.1, -11.65, y + 0.85, 0.12, 2.1, 0.1);
  pega(g, OSCURO, 's', s, -14.05, y + 3.55, 0.2, 1.3, 0.05); pega(g, OSCURO, 's', s, -14.05, y + 4.2, 0.8, 0.2, 0.05);

  // ---------- portal: dos hojas de tablero, una abierta, con la faja de madera arriba
  const c = -8.95, at = TORRE[3]; pega(g, MADERA, 's', at, c, y, 2.55, 2.85, 0.03); pega(g, 0x17120f, 's', at, c + 0.72, y + 0.02, 0.6, 2.1, 0.01, 0.03);
  for (const [u, w] of [[-0.62, 1.05], [0.23, 0.34]]) { pega(g, 0xa35c31, 's', at, c + u, y + 0.04, w, 2.3, 0.04, 0.03); for (let i = 0; i < 4; i++) pega(f, 0x7a4122, 's', at, c + u, y + 0.18 + i * 0.53, w - 0.2, 0.4, 0.015, 0.07); }
  pega(f, 0x6b3a1f, 's', at, c, y + 2.38, 2.4, 0.08, 0.08, 0.02); for (const u of [-1.3, 1.3]) pega(g, 0x7a4122, 's', at, c + u, y, 0.16, 2.95, 0.12);
  pega(g, PINTURA, 's', at, c - 0.25, y + 2.95, 3.9, 0.12, 0.7); pega(g, 0x8a3f26, 's', at, c - 0.25, y + 3.07, 3.9, 0.52, 0.6); for (let i = 0; i < 9; i++) pega(f, 0x6d2f1c, 's', at, c - 2.1 + i * 0.46, y + 3.13, 0.05, 0.4, 0.03, 0.6);

  // ---------- alero de chapa con puntales largos
  const [x0, x1, za, zb, ha, hb] = [-14.7, -3.2, s, s + 2.4, y + 6.15, y + 4.5], caida = Math.atan2(ha - hb, zb - za), falda = Math.hypot(ha - hb, zb - za);
  const losa = (grueso: number, sobre: number, ancho: number) => new T.BoxGeometry(ancho, grueso, falda).translate(0, sobre, 0).rotateX(caida).translate((x0 + x1) / 2, (ha + hb) / 2, (za + zb) / 2);
  m.suma('chapa', losa(0.05, 0.1, x1 - x0), CHAPA); g.suma('pintado', losa(0.12, 0, x1 - x0 - 0.04), 0x5f6468);
  for (const x of [-13.8, -11.4, -6.5, -4.1]) { barra(g, 0x2a2624, [x, y + 2.85, s + 0.1], [x, y + 4.5, s + 2.15], 0.13); barra(g, 0x2a2624, [x, ha - 0.12, s + 0.05], [x, hb - 0.1, zb - 0.1], 0.12); }

  // ---------- torre
  const [tx0, tx1, tz0, tz1] = TORRE, lado = tx1 - tx0, h = lado / 2, cx = (tx0 + tx1) / 2, cz = (tz0 + tz1) / 2, cuerpo = y + 16.6, tope = y + 21.2;
  muro('revoque', BLANCO, TORRE, y - 1, cuerpo); g.caja('pintado', lado - 1, tope - cuerpo, lado - 1, cx, cuerpo, cz, 0x23292e);
  for (let i = 0; i < 4; i++) {
    const giro = (q: T.BufferGeometry) => q.rotateY((i * Math.PI) / 2).translate(cx, cuerpo, cz), pon = (w: number, a: number, x: number, h0: number) => g.suma('pintado', giro(new T.BoxGeometry(w, a, 0.22).translate(x, h0 + a / 2, h - 0.2)), PINTURA);
    m.suma('revoque', giro(paredConArco(lado - (i % 2) * 0.01, tope - cuerpo, 2.6, 0.5, 2.6, 0.4).translate(0, 0, h)), BLANCO);
    pon(0.42, 3.6, 0, 0.45); pon(2.6, 0.42, 0, 2.35); // la cruz
    const aro = new T.Shape(); aro.absarc(0, 0, 1.55, 0, Math.PI, false); aro.absarc(0, 0, 1.3, Math.PI, 0, true); g.suma('pintado', giro(new T.ExtrudeGeometry(aro, { depth: 0.1, bevelEnabled: false, curveSegments: 8 }).translate(0, 2.6, h)), 0xdedbd2);
    for (const x of [-0.5, 0.5]) for (const q of [-1.5, -3]) g.suma('pintado', giro(new T.BoxGeometry(0.6, 1, 0.04).translate(x, q, h)), VIDRIO); // calados de abajo
  }
  g.caja('pintado', lado + 0.5, 0.18, lado + 0.5, cx, tope - 0.12, cz, 0xcfccc2); g.caja('pintado', lado + 0.95, 0.24, lado + 0.95, cx, tope + 0.06, cz, 0xb9b7af);
  g.suma('pintado', new T.CylinderGeometry(1.75 * Math.SQRT2, (h + 0.42) * Math.SQRT2, 0.42, 4).rotateY(Math.PI / 4).translate(cx, tope + 0.51, cz), 0xc6c3ba);

  // campanario abierto, de ocho lados: se ve el cielo a través
  const r = 1.62, base = tope + 0.55, muroAlto = 4.35, cara = 2 * r * Math.tan(Math.PI / 8), oct = (q: T.BufferGeometry, h0: number) => q.rotateY(Math.PI / 8).translate(cx, h0, cz), k = 1 / Math.cos(Math.PI / 8);
  g.suma('pintado', oct(new T.CylinderGeometry(r * k, r * k, 0.25, 8), base + 0.12), PINTURA);
  for (let i = 0; i < 8; i++) {
    const giro = (q: T.BufferGeometry) => q.rotateY((i * Math.PI) / 4).translate(cx, base, cz);
    m.suma('revoque', giro(paredConArco(cara, muroAlto, cara * 0.66, 0.35, 3.05, 0.24).translate(0, 0, r)), BLANCO); g.suma('pintado', giro(new T.BoxGeometry(cara * 0.7, 0.2, 0.2).translate(0, 2.45, r - 0.12)), PINTURA);
    for (const q of [0.75, 1.1]) f.suma('pintado', giro(new T.BoxGeometry(cara * 0.68, 0.06, 0.06).translate(0, q, r - 0.12)), PINTURA);
  }
  for (const [x, z, t] of [[0.35, 0.3, 1], [-0.45, -0.3, 0.75]]) { g.suma('pintado', new T.CylinderGeometry(0.2 * t, 0.48 * t, 0.75 * t, 10).translate(cx + x, base + 1.9, cz + z), 0x5b4a2c); g.caja('pintado', 0.08, 0.5, 0.08, cx + x, base + 2.2, cz + z, OSCURO); }
  g.caja('pintado', 2.9, 0.16, 0.16, cx, base + 2.65, cz, 0x6b4a30);
  const alero = base + muroAlto; g.suma('pintado', oct(new T.CylinderGeometry(r * k, 2.3 * k, 0.5, 8), alero - 0.2), 0xd5d2c8); g.suma('pintado', oct(new T.CylinderGeometry(2.36 * k, 2.36 * k, 0.26, 8), alero - 0.42), AGUJA);
  g.suma('pintado', oct(new T.CylinderGeometry(1.2 * k, 2.36 * k, 1.05, 8), alero + 0.22), AGUJA); g.suma('pintado', oct(new T.ConeGeometry(1.2 * k, 3.3, 8), alero + 2.39), AGUJA);
  const punta = alero + 4; g.caja('pintado', 0.08, 2.1, 0.08, cx, punta - 0.1, cz, OSCURO); g.caja('pintado', 0.95, 0.08, 0.08, cx, punta + 1.35, cz, OSCURO);

  // ---------- la secretaría: madera abajo, faja de ventanas y revoque teja arriba, techo facetado
  m.suma('tablas', prisma(ANEXO, 4.6).translate(0, y - 1, 0), TABLA); g.suma('pintado', prisma(ANEXO, 1.7).translate(0, y + 3.6, 0), TEJA);
  const caras = ANEXO.slice(1).map((b, i) => [ANEXO[i], b] as [P, P]);
  for (const [a, b] of caras) { tramo(g, 0x6e4022, a, b, y + 3.5, 0.12, 0.05); const n = Math.hypot(b[0] - a[0], b[1] - a[1]) > 2 ? 2 : 1; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, w = 0.27 / n + 0.04; tramo(g, OSCURO, a, b, y + 3.65, 1.12, 0.05, 0, u - w, u + w); tramo(g, 0x59666c, a, b, y + 3.74, 0.94, 0.02, 0.05, u - w + 0.03, u + w - 0.03); tramo(f, OSCURO, a, b, y + 3.74, 0.94, 0.03, 0.06, u - 0.012, u + 0.012); } }
  const medio: P = [-16.2, -2.6], vuela = ANEXO.map(([x, z]): P => [medio[0] + (x - medio[0]) * 1.27, medio[1] + (z - medio[1]) * 1.27]).map(([x, z]): P => [Math.max(x, -18.3), Math.max(z, FRENTE - 0.1)]);
  g.suma('pintado', prisma(vuela, 0.14).translate(0, y + 5.2, 0), 0x4a5057); vuela.forEach((a, i) => { const b = vuela[(i + 1) % vuela.length]; tri('chapa', CHAPA, [[a[0], y + 5.34, a[1]], [b[0], y + 5.34, b[1]], [medio[0], y + 6.85, medio[1]]]); });
  const za2 = -0.2; pega(g, 0x6b3a1f, 's', za2, -16.1, y, 1.5, 2.15, 0.06); for (const u of [-0.36, 0.36]) { pega(g, 0xa35c31, 's', za2, -16.1 + u, y + 0.03, 0.66, 2.03, 0.04, 0.06); pega(g, VIDRIO, 's', za2, -16.1 + u, y + 1.05, 0.44, 0.8, 0.02, 0.1); }
  g.suma('pintado', new T.BoxGeometry(2.2, 0.08, 1).rotateX(0.5).translate(-16.1, y + 2.55, za2 + 0.45), 0x33383d);
  const [, , , pa, pb] = ANEXO; tramo(g, 0x5d3a22, pb, pa, y + 1.1, 1.15, 0.05, -0.05, 0.3, 0.72); tramo(g, 0x5d3a22, pa, pb, y + 1.1, 1.15, 0.05, 0, 0.28, 0.7);
  for (let i = 0; i < 6; i++) tramo(f, [0xf2efe6, 0xe4ddc4, 0xcfdbe2][i % 3], pa, pb, y + 1.2 + (i % 2) * 0.5, 0.42, 0.01, 0.05, 0.31 + Math.floor(i / 2) * 0.125, 0.41 + Math.floor(i / 2) * 0.125);

  // ---------- cartelera del atrio, farol y arbusto rojizo del costado
  for (const u of [-0.62, 0.62]) barra(g, 0x1f2224, [-1.4 + u * 0.7, y - 0.3, 1.7 - u * 0.7], [-1.4 + u * 0.7, y + 2.75, 1.7 - u * 0.7], 0.07);
  g.suma('pintado', new T.BoxGeometry(1.12, 1.6, 0.09).rotateY(Math.PI / 4).translate(-1.4, y + 1.85, 1.7), 0x1f2224);
  g.incluir(ADORNOS['farol-pared'].modelo({ base: 2.2 }), new T.Matrix4().makeRotationY(Math.PI).setPosition(-11.15, y, at));
  for (let i = 0; i < 7; i++) { const x = 0.7 + azarDe(i, 3) * 1.1, z = -6.3 - i * 0.42; g.suma('pintado', new T.IcosahedronGeometry(0.42 + 0.15 * azarDe(i, 5), 1).scale(1, 0.85, 1).translate(x, suelo(x, z) + 0.4, z), i % 3 ? 0x6a3a30 : 0x55472f); }
  costado({ g, f, m, suelo, y });
  return { gruesa: g, fina: f, piso: new Piezas(), fotos: m, y };
}

/** La cartelera y la imagen junto a la puerta: dibujos propios, sin copiar los de verdad. */
export function cartelesParroquia(y: number): T.Group {
  const hoja = (ancho: number, alto: number, dibuja: (c: CanvasRenderingContext2D, w: number, h: number) => void) => {
    const l = document.createElement('canvas'); l.width = 256; l.height = Math.round((256 * alto) / ancho); dibuja(l.getContext('2d')!, 256, l.height);
    const map = new T.CanvasTexture(l); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; return new T.Mesh(new T.PlaneGeometry(ancho, alto), new T.MeshLambertMaterial({ map }));
  };
  const c1 = hoja(1, 1.48, (c, w, h) => {
    c.fillStyle = '#1d4f86'; c.fillRect(0, 0, w, h); c.fillStyle = '#eef3f7'; c.textAlign = 'center'; c.font = '700 30px sans-serif'; c.fillText('Parroquia', w / 2, 44); c.fillText('San José', w / 2, 80);
    c.fillStyle = '#e8e2c8'; c.fillRect(24, 112, 120, 190); c.fillStyle = '#8fb4d2'; c.fillRect(156, 112, 76, 90); c.fillStyle = '#f3f3ee'; c.fillRect(156, 212, 76, 90); c.fillStyle = '#7f8b92'; for (let i = 0; i < 9; i++) c.fillRect(36, 128 + i * 18, 96 - (i % 3) * 18, 5);
  });
  c1.rotation.y = Math.PI / 4; c1.position.set(-1.4 + 0.036, y + 1.85, 1.7 + 0.036);
  const c2 = hoja(1, 1.95, (c, w, h) => {
    c.fillStyle = '#c99a45'; c.fillRect(0, 0, w, h); c.fillStyle = '#e6c57c'; c.beginPath(); c.ellipse(w / 2, h * 0.42, w * 0.36, h * 0.38, 0, 0, 7); c.fill();
    c.fillStyle = '#efe6d2'; c.beginPath(); c.moveTo(w * 0.42, h * 0.26); c.lineTo(w * 0.58, h * 0.26); c.lineTo(w * 0.7, h * 0.88); c.lineTo(w * 0.3, h * 0.88); c.fill(); c.fillStyle = '#6b4a34'; c.beginPath(); c.moveTo(w * 0.42, h * 0.26); c.lineTo(w * 0.5, h * 0.26); c.lineTo(w * 0.42, h * 0.88); c.lineTo(w * 0.28, h * 0.88); c.fill();
    c.fillStyle = '#c9966b'; c.beginPath(); c.ellipse(w / 2, h * 0.2, w * 0.075, h * 0.05, 0, 0, 7); c.fill(); c.strokeStyle = '#5a3a20'; c.lineWidth = 10; c.strokeRect(5, 5, w - 10, h - 10);
  });
  c2.position.set(-12.4 - 0.12, y + 1.95, FRENTE + 0.14); c2.scale.x = 0.95;
  return new T.Group().add(c1, c2);
}
