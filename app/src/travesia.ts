import * as T from 'three';
import { tendido, type Pano } from './hospital';
import { Pared, banar, laminas } from './jumbo';
import { maqueta } from './maqueta';
import type { Fotos } from './maqueta';
import { Piezas } from './piezas';
import type { Lugar, Obra, Suelo } from './singulares';
import { azarDe } from './suelos';

// Travesía (Av. San Martín 999, esquina Elordi) y el local de al lado, el del cartel de Nuts. Travesía: la puerta en la ochava bajo un alto frente falso de
// tablas a la vista, aleros de chapa oscura y zócalo de piedra clara. Al lado: revoque celeste sobre piedra blanca, alero de chapa gris con un hastial calado
// sobre la entrada y dos buhardillas. Sale de dos capturas de calle, solo miradas: formas y colores de ahí, medidas estimadas; fondos y costados, supuestos.
// x corre por la avenida (a la derecha del que mira de frente, 0 en la medianera de los dos), z es negativa hacia adentro.
export const TRAVESIA: Lugar = { en: [420.57, 139.77], frente: 337 };
type P = [x: number, z: number];
/** La ochava, de Elordi a la avenida. */
export const OCHAVA: [P, P] = [[-16, -4.3], [-11.7, -0.1]];
export const FONDO = 14.8, ANCHO_AL_LADO = 10.7;
export const PLANTA: P[] = [[-15.9, -FONDO], OCHAVA[0], OCHAVA[1], [0, 0], [0, -FONDO]];
export const PLANTA_AL_LADO: P[] = [[0, -FONDO], [0, 0], [ANCHO_AL_LADO, 0], [ANCHO_AL_LADO, -FONDO]];

const LADO = new Pared([-15.9, -FONDO], OCHAVA[0]), CHAFLAN = new Pared(...OCHAVA), FRENTE = new Pared(OCHAVA[1], [0, 0]), OTRO = new Pared([0, 0], [ANCHO_AL_LADO, 0]);
const MEDIO = CHAFLAN.largo / 2;

interface Vano { p: Pared; a: number; b: number; h0: number; h1: number; que: 'persiana' | 'afiche' | 'puerta' | 'vidriera' | 'puerta-blanca' | 'puerta-madera' | 'cortina' }
export const VANOS: Vano[] = [
  { p: LADO, a: 2.2, b: 3.9, h0: 0.95, h1: 2.35, que: 'persiana' }, { p: LADO, a: 7.4, b: 8.9, h0: 0.95, h1: 2.35, que: 'afiche' },
  { p: CHAFLAN, a: MEDIO - 2.15, b: MEDIO - 1.1, h0: 0.95, h1: 2.35, que: 'persiana' }, { p: CHAFLAN, a: MEDIO - 0.72, b: MEDIO + 0.72, h0: 0.12, h1: 2.4, que: 'puerta' },
  { p: CHAFLAN, a: MEDIO + 1.2, b: MEDIO + 2.35, h0: 0.95, h1: 2.38, que: 'persiana' },
  { p: FRENTE, a: 1.6, b: 4.7, h0: 0.95, h1: 2.4, que: 'persiana' }, { p: FRENTE, a: 6.6, b: 9.5, h0: 0.95, h1: 2.4, que: 'persiana' },
  { p: OTRO, a: 0.95, b: 1.65, h0: 0.75, h1: 2.4, que: 'vidriera' }, { p: OTRO, a: 1.65, b: 2.5, h0: 0.12, h1: 2.4, que: 'puerta' }, { p: OTRO, a: 2.5, b: 3.2, h0: 0.75, h1: 2.4, que: 'vidriera' },
  { p: OTRO, a: 4.4, b: 5.15, h0: 0.12, h1: 2.4, que: 'puerta-blanca' }, { p: OTRO, a: 5.6, b: 6.35, h0: 0.12, h1: 2.4, que: 'puerta-madera' },
  { p: OTRO, a: 7.5, b: 9.7, h0: 0.95, h1: 2.4, que: 'cortina' },
];

const HONDO = 0.28, ZOCALO = 0.82, ALERO = 3.35, FALSO = 5.5, PILAR = 5.95;
const TABLAS = [0xc58a55, 0xb9774a, 0xcf9b69, 0xa9653f, 0xc2966c], ROJIZAS = [0xb4603c, 0xa85535, 0xbd6d44, 0x9c4d31];
const MARCO = 0xb07a45, CHAPA = '#3d4046', NERVIO = 0x2c2f34, NEGRO = 0x1c1e20, BLANCO = 0xe9e4d8, CELESTE = '#c3d4d3', NARANJA = 0xb5713a, GRIS = '#6c7178';

export function travesia(suelo: Suelo): Obra & { fotos: Fotos; piso: Piezas; y: number } {
  const { g, f, m, piso: nivel, barra, tri, muro, dosAguas } = maqueta(suelo, { alero: 0x6a3f26, canto: 0x4a2c1c, cubierta: 'chapa', techo: CHAPA });
  const y = nivel([-15.9, ANCHO_AL_LADO, -4.3, 0]) - 0.03;
  const pon = (q: Piezas, color: T.ColorRepresentation, p: Pared, u: number, h: number, w: number, alto: number, sale: number, desde = 0) =>
    q.suma('pintado', new T.BoxGeometry(w, alto, sale).translate(u, y + h + alto / 2, desde + sale / 2).applyMatrix4(p.en), color);
  /** Cara suelta, visible de los dos lados. */
  const cara = (que: string, color: string, a: T.Vector3Tuple, b: T.Vector3Tuple, c: T.Vector3Tuple) => { tri(que, color, [a, b, c]); tri(que, color, [a, c, b]); };
  /** La pared con los huecos de sus vanos, de `h0` a `h1`. */
  const calada = (que: string, color: string, p: Pared, h0: number, h1: number, de = 0, a = p.largo) => {
    const s = new T.Shape([[de, h0], [a, h0], [a, h1], [de, h1]].map(([u, h]) => new T.Vector2(u, h)));
    for (const v of VANOS) if (v.p === p && v.a >= de && v.b <= a && v.h0 < h1) { const b = Math.max(v.h0, h0 + 0.01), t = Math.min(v.h1, h1 - 0.01); s.holes.push(new T.Path([[v.a, b], [v.a, t], [v.b, t], [v.b, b]].map(([u, h]) => new T.Vector2(u, h)))); }
    m.suma(que, new T.ExtrudeGeometry(s, { depth: HONDO, bevelEnabled: false }).translate(0, y, -HONDO).applyMatrix4(p.en), color);
  };
  /** Los tramos de [de, a] que no pisan ningún vano a la altura [h0, h1]. */
  const libres = (p: Pared, de: number, a: number, h0: number, h1: number): [number, number][] => {
    let l: [number, number][] = [[de, a]];
    for (const v of VANOS) if (v.p === p && h1 > v.h0 - 0.06 && h0 < v.h1 + 0.06) l = l.flatMap(([x, z]) => ([[x, Math.min(z, v.a - 0.06)], [Math.max(x, v.b + 0.06), z]] as [number, number][]).filter(([i, j]) => j - i > 0.04));
    return l;
  };
  /** Tablas acostadas, cada una con su tono: la madera gastada se lee a lo lejos. */
  const tablas = (p: Pared, de: number, a: number, h0: number, h1: number, tonos: number[], semilla: number) => {
    const n = Math.round((h1 - h0) / 0.15), paso = (h1 - h0) / n;
    for (let j = 0; j < n; j++) {
      const h = h0 + j * paso;
      for (const [u0, u1] of libres(p, de, a, h, h + paso)) for (let u = u0, i = 0; u < u1 - 0.01; i++) {
        let w = Math.min(0.9 + 1.9 * azarDe(i + j * 11, semilla), u1 - u); if (u1 - u - w < 0.3) w = u1 - u;
        pon(g, tonos[Math.floor(azarDe(i * 5 + j, semilla + 3) * tonos.length)], p, u + w / 2, h + 0.006, w - 0.008, paso - 0.012, 0.022 + 0.008 * azarDe(j, i + semilla));
        u += w;
      }
    }
  };
  /** Piedra clara: las juntas del fondo y los bloques desparejos encima. */
  const piedra = (p: Pared, de: number, a: number, alto: number, semilla: number) => {
    for (const [u0, u1] of libres(p, de, a, -0.4, alto)) {
      pon(g, 0xa79f90, p, (u0 + u1) / 2, -0.5, u1 - u0, alto + 0.5, 0.03);
      for (let j = 0, h = -0.05; h < alto - 0.08; j++) {
        const hh = Math.min(0.2 + 0.1 * azarDe(j, semilla), alto - h);
        for (let u = u0, i = 0; u < u1 - 0.02; i++) {
          const w = Math.min(0.24 + 0.3 * azarDe(i * 7 + j, semilla + 1), u1 - u);
          pon(f, [0xe3dccb, 0xd5cdbb, 0xece6d8, 0xc9c0ad][Math.floor(azarDe(i, j + semilla) * 4)], p, u + w / 2, h + 0.012, Math.max(0.02, w - 0.025), hh - 0.022, 0.035 + 0.02 * azarDe(j * 3 + i, semilla), 0.012);
          u += w;
        }
        h += hh;
      }
    }
    pon(g, 0x8a6a48, p, (de + a) / 2, alto, a - de, 0.06, 0.09);
  };

  // ==================== Travesía ====================
  // paredes: la ochava sube en un frente falso; las dos alas quedan bajo el alero
  calada('madera', '#a9744a', LADO, -1.2, ALERO); calada('madera', '#a9744a', FRENTE, -1.2, ALERO); calada('madera', '#b08058', CHAFLAN, -1.2, FALSO);
  muro('madera', '#9a6c46', [-15.9, 0, -FONDO, -FONDO + 0.3], y - 1.2, y + ALERO);
  muro('madera', '#9a6c46', [-0.28, -0.02, -FONDO + 0.3, -0.3], y - 1.2, y + ALERO);
  piedra(LADO, 0, LADO.largo, ZOCALO, 3); piedra(CHAFLAN, 0, CHAFLAN.largo, ZOCALO, 5); piedra(FRENTE, 0, FRENTE.largo, ZOCALO, 8);
  tablas(LADO, 0, LADO.largo, ZOCALO + 0.06, ALERO, ROJIZAS.concat(TABLAS[0]), 12);
  tablas(FRENTE, 0, FRENTE.largo, ZOCALO + 0.06, ALERO, ROJIZAS, 21);
  tablas(CHAFLAN, 0.34, CHAFLAN.largo - 0.62, ZOCALO + 0.06, FALSO, TABLAS, 30);
  for (const [u, w] of [[0.17, 0.34], [CHAFLAN.largo - 0.31, 0.62]] as const) { // los dos pilares del frente falso, con su remate claro
    pon(g, 0xb98a60, CHAFLAN, u, ZOCALO + 0.06, w, PILAR - ZOCALO - 0.06, 0.46, -0.32);
    for (let h = ZOCALO + 0.2; h < PILAR - 0.1; h += 0.15) pon(f, 0x8c5c3a, CHAFLAN, u, h, w + 0.01, 0.014, 0.47, -0.32);
    pon(g, 0xd8d0c0, CHAFLAN, u, PILAR - 0.28, w + 0.06, 0.3, 0.52, -0.34);
  }
  pon(g, 0x9b6d48, CHAFLAN, MEDIO, FALSO, CHAFLAN.largo - 0.5, 0.1, 0.4, -0.3);
  pon(g, 0x93603c, CHAFLAN, MEDIO, 2.72, CHAFLAN.largo, 0.13, 0.07); // la faja sobre la puerta
  for (const p of [LADO, FRENTE]) pon(g, 0x7f4a2e, p, p.largo / 2, 2.72, p.largo, 0.11, 0.05);
  for (const u of [5.6, FRENTE.largo - 0.08]) pon(g, 0x8a4a2e, FRENTE, u, ZOCALO, 0.16, ALERO - ZOCALO, 0.07);

  // el hastial de madera sobre la puerta, con sus dos tensores
  const q = (u: number, h: number, d: number): T.Vector3Tuple => CHAFLAN.punto(MEDIO + u, y + h, d), ALA = 1.25;
  pon(g, 0x8a6440, CHAFLAN, MEDIO, 2.38, 2 * ALA, 0.22, 0.75);
  cara('madera', '#a67a52', q(-ALA + 0.2, 2.6, 0.66), q(ALA - 0.2, 2.6, 0.66), q(0, 3.22, 0.66));
  for (const s of [-1, 1]) {
    for (const [a, b] of [[q(s * ALA, 2.62, 0), q(0, 3.34, 0)], [q(s * ALA, 2.62, 0.8), q(0, 3.34, 0.8)]] as const) barra(g, 0x7a5636, a, b, 0.09);
    cara('chapa', '#6f5138', q(s * ALA, 2.66, 0), q(s * ALA, 2.66, 0.82), q(0, 3.38, 0.82)); cara('chapa', '#6f5138', q(s * ALA, 2.66, 0), q(0, 3.38, 0.82), q(0, 3.38, 0));
    barra(f, NEGRO, q(s * 1.55, 3.85, 0.04), q(s * 1.05, 2.85, 0.75), 0.025); pon(f, NEGRO, CHAFLAN, MEDIO + s * 1.55, 3.8, 0.1, 0.14, 0.07);
  }
  pon(g, NEGRO, CHAFLAN, MEDIO, 2.86, 0.3, 0.12, 0.2, 0.66);

  // los aleros de chapa negra de las dos alas y el techo detrás
  const SUBE = 4.85, V = 0.55;
  const plano = (a: T.Vector3Tuple, b: T.Vector3Tuple, c: T.Vector3Tuple, d: T.Vector3Tuple) => { cara('chapa', CHAPA, a, b, c); cara('chapa', CHAPA, a, c, d); };
  const en = (x: number, h: number, z: number): T.Vector3Tuple => [x, y + h, z];
  plano(en(-11.75, ALERO, V), en(0, ALERO, V), en(0, SUBE, -7.4), en(-8.6, SUBE, -7.4));
  plano(en(-16 - V, ALERO, -FONDO), en(-16 - V, ALERO, -4.25), en(-8.6, SUBE, -7.4), en(-8.6, SUBE, -FONDO));
  cara('chapa', CHAPA, en(-16 - V, ALERO, -4.25), en(-11.75, ALERO, V), en(-8.6, SUBE, -7.4));
  plano(en(-8.6, SUBE, -7.4), en(0, SUBE, -7.4), en(0, ALERO, -FONDO - 0.2), en(-8.6, SUBE, -FONDO));
  cara('madera', '#9a6c46', en(-0.03, ALERO, -0.1), en(-0.03, ALERO, -FONDO), en(-0.03, SUBE - 0.05, -7.4));
  for (const [a, b] of [[en(-11.75, ALERO, V), en(0, ALERO, V)], [en(-16 - V, ALERO, -FONDO), en(-16 - V, ALERO, -4.25)]]) { barra(g, 0xb06a3a, a, b, 0.14); barra(g, NEGRO, [a[0], a[1] + 0.1, a[2]], [b[0], b[1] + 0.1, b[2]], 0.08); }
  for (let x = -11.5; x < -0.1; x += 0.28) barra(f, NERVIO, en(x, ALERO + 0.03, V), en(Math.max(x, -8.6), SUBE + 0.03 - (x < -8.6 ? (SUBE - ALERO) * ((-8.6 - x) / 3.15) : 0), -7.4 + (x < -8.6 ? 7.95 * ((-8.6 - x) / 3.15) : 0)), 0.03);
  for (let z = -FONDO + 0.2; z < -4.4; z += 0.28) barra(f, NERVIO, en(-16 - V, ALERO + 0.03, z), en(-8.6, SUBE + 0.03, Math.min(z, -7.4)), 0.03);
  for (const x of [-11.6, -0.15]) pon(g, 0x6a3f26, FRENTE, x + 11.7, ALERO - 0.16, 0.14, 0.16, V);

  // ==================== el de al lado ====================
  const BAJO = 3.05, ARRIBA = 4.9, A = ANCHO_AL_LADO;
  calada('revoque', CELESTE, OTRO, -1.2, BAJO);
  muro('tablas', CELESTE, [0, A, -0.28, 0], y + BAJO, y + ARRIBA);
  for (let h = BAJO + 0.2; h < ARRIBA - 0.1; h += 0.2) pon(f, 0x9fb2b3, OTRO, A / 2, h, A, 0.014, 0.012);
  muro('revoque', CELESTE, [0.02, A, -FONDO, -FONDO + 0.3], y - 1.2, y + ARRIBA);
  muro('revoque', CELESTE, [A - 0.28, A - 0.01, -FONDO + 0.3, -0.28], y - 1.2, y + ARRIBA);
  muro('revoque', CELESTE, [0.01, 0.2, -FONDO + 0.3, -0.28], y + ALERO, y + ARRIBA);
  piedra(OTRO, 0, 4.25, 0.75, 41); piedra(OTRO, 6.45, A, 0.9, 47);
  for (const u of [0.06, A - 0.06]) pon(g, NARANJA, OTRO, u, ZOCALO, 0.12, ARRIBA - ZOCALO, 0.06);
  pon(g, 0x8a5436, OTRO, A / 2, BAJO + 0.28, A, 0.09, 0.05); pon(g, 0x8a5436, OTRO, A / 2, ARRIBA - 0.12, A, 0.14, 0.12);
  dosAguas([0, A, -FONDO + 0.15, -0.15], 'x', y + ARRIBA, 0.23, 0.35, 'tablas', CELESTE);
  for (let u = 0.15; u < A; u += 0.3) barra(f, 0x5d6268, en(u, ARRIBA + 0.17, 0.2), en(u, ARRIBA + 1.9, -7.4), 0.028);
  // las dos buhardillas con su techito plano, y el tronco que asoma bajo la de la derecha
  for (const [u, vidrio] of [[3.05, true], [7.9, false]] as const) {
    muro('tablas', '#d9d3c4', [u - 0.8, u + 0.8, -2.4, -0.5], y + 4.9, y + 6.15);
    muro('chapa', GRIS, [u - 1.1, u + 1.1, -2.6, -0.15], y + 6.15, y + 6.24); pon(g, 0x7a4a30, OTRO, u, 6.04, 2.14, 0.11, 0.07, 0.1);
    pon(g, NARANJA, OTRO, u, 5.12, 1.2, 0.94, 0.06, -0.5); pon(g, vidrio ? 0x4a5558 : 0xe6e4dc, OTRO, u, 5.18, 1.06, 0.82, 0.02, -0.44);
    for (const k of [-0.27, 0, 0.27]) pon(f, NARANJA, OTRO, u + k, 5.18, 0.035, 0.82, 0.025, -0.42);
  }
  g.suma('pintado', new T.CylinderGeometry(0.17, 0.19, 1.45, 10).rotateZ(Math.PI / 2).translate(7.9, y + 4.6, 0.2), 0x7d5232);
  for (const u of [7.4, 8.4]) pon(g, 0x5c3a24, OTRO, u, 4.25, 0.14, 0.3, 0.28);

  // el alero de chapa gris sobre toda la planta baja, cortado por el hastial calado de la entrada
  const CEJA = 2.62, TOPE = 3.38, SALE = 1.25, EJE = 5.4;
  for (const [a, b] of [[-0.65, EJE - 1.05], [EJE + 1.05, A + 0.15]]) {
    const w = b - a, c = (a + b) / 2;
    plano(en(a, CEJA, SALE), en(b, CEJA, SALE), en(b, TOPE, 0.02), en(a, TOPE, 0.02));
    for (let u = a + 0.1; u < b; u += 0.22) barra(f, 0x52575e, en(u, CEJA + 0.025, SALE), en(u, TOPE + 0.025, 0.02), 0.028);
    g.caja('pintado', w, 0.09, 0.08, c, y + CEJA - 0.08, SALE - 0.04, 0x8f949a); g.caja('pintado', w, 0.07, SALE - 0.1, c, y + CEJA - 0.07, (SALE - 0.1) / 2, 0x7a4c30);
  }
  const Z = SALE + 0.1, PICO = 3.72;
  for (const s of [-1, 1]) {
    const pie = en(EJE + s * 1.15, CEJA - 0.06, Z), pico = en(EJE, PICO, Z);
    barra(g, BLANCO, pie, pico, 0.11);
    plano(en(EJE + s * 1.15, CEJA, Z), en(EJE, PICO + 0.04, Z), en(EJE, PICO + 0.04, 0.02), en(EJE + s * 1.15, CEJA, 0.02));
    for (let i = 1; i < 10; i++) f.suma('pintado', new T.ConeGeometry(0.05, 0.14, 4).rotateX(Math.PI).translate(EJE + s * 1.15 * (1 - i / 10), y + CEJA - 0.16 + (PICO - CEJA + 0.06) * (i / 10), Z + 0.02), BLANCO);
    barra(g, 0xa87444, en(EJE, CEJA + 0.06, Z - 0.08), en(EJE + s * 0.5, CEJA + 0.52, Z - 0.08), 0.07);
  }
  g.caja('pintado', 2.2, 0.13, 0.1, EJE, y + CEJA - 0.04, Z - 0.08, 0xa87444); g.caja('pintado', 0.1, PICO - CEJA, 0.1, EJE, y + CEJA, Z - 0.08, 0xa87444);

  // ---------- los vanos: marcos y, en la entrada hundida, las dos puertas ----------
  for (const v of VANOS) {
    const u = (v.a + v.b) / 2, w = v.b - v.a, puerta = v.h0 < 0.5, color = v.p === OTRO ? NARANJA : v.que === 'puerta' ? 0x8a5c36 : MARCO;
    for (const s of [-1, 1]) pon(g, color, v.p, u + s * (w / 2 - 0.035), v.h0, 0.07, v.h1 - v.h0, 0.2, -0.14);
    for (const h of [v.h0, v.h1 - 0.07]) pon(g, color, v.p, u, h, w, 0.07, 0.2, -0.14);
    if (!puerta) pon(g, color, v.p, u, v.h0 - 0.07, w + 0.14, 0.07, 0.16, -0.06);
  }
  for (const h of [0.12, 2.32]) pon(f, 0x2a2c2e, CHAFLAN, MEDIO, h, 1.36, 0.06, 0.05, -0.2);
  pon(f, 0x2a2c2e, CHAFLAN, MEDIO, 0.12, 0.06, 2.26, 0.05, -0.2); for (const s of [-1, 1]) pon(f, 0xd5d8d6, CHAFLAN, MEDIO + s * 0.1, 1.05, 0.03, 0.4, 0.05, -0.15);
  pon(g, 0x8f8a80, CHAFLAN, MEDIO, -0.5, 1.6, 0.62, 0.5, -0.28);
  pon(g, 0x2f3132, OTRO, EJE - 0.03, -0.5, 2.3, 0.62, 0.35, -0.3);
  pon(g, 0xe9e4d8, OTRO, EJE - 0.03, 0.12, 0.3, 2.3, 0.08, -0.16); pon(g, NEGRO, OTRO, EJE - 0.03, 1.95, 0.16, 0.2, 0.03, -0.08);
  for (const u of [4.35, 6.4]) pon(g, 0xb98456, OTRO, u, 0, 0.09, 2.55, 0.09);
  // la puerta blanca con la X abajo, y la de madera
  pon(g, 0xe6e2d8, OTRO, 4.775, 0.14, 0.64, 2.2, 0.04, -0.14); pon(g, 0x3a4448, OTRO, 4.775, 1.05, 0.44, 1.0, 0.02, -0.1);
  for (const s of [-1, 1]) barra(f, 0x4a3426, [4.5, y + (s > 0 ? 0.22 : 0.9), -0.08], [5.05, y + (s > 0 ? 0.9 : 0.22), -0.08], 0.04);
  pon(g, 0xa56a38, OTRO, 5.975, 0.14, 0.64, 2.2, 0.04, -0.14); pon(g, 0x3a4448, OTRO, 5.975, 1.0, 0.42, 1.05, 0.02, -0.1);
  for (const x of [5.05, 5.68]) pon(f, 0x8b8b86, OTRO, x, 1.1, 0.04, 0.16, 0.05, -0.1);
  pon(g, 0xb9d0ce, OTRO, 10.15, 1.0, 0.75, 1.4, 0.05);
  // la bajada de agua entre los dos, y el parante del alero
  barra(g, 0x6b6f74, en(-0.12, 0, 0.1), en(-0.12, CEJA, 0.1), 0.07);

  const p = new Piezas(); vereda(p, g, suelo);
  return { gruesa: g, fina: f, piso: p, fotos: m, y };
}

/** El cordón, de derecha a izquierda, con la curva de la esquina de Elordi. */
export const CORDON: P[] = [[ANCHO_AL_LADO, 3.1], [-11.7, 3.1], [-15.8, 3.1], [-17.1, 3], [-18.3, 2.5], [-19.3, 1.7], [-20.1, 0.6], [-20.6, -0.6], [-20.8, -1.9], [-20.8, -FONDO]];
function vereda(p: Piezas, g: Piezas, suelo: Suelo) {
  const SUBE = 0.17, forma: P[] = [...CORDON, PLANTA[0], OCHAVA[0], OCHAVA[1], [0, 0], [ANCHO_AL_LADO, 0]];
  const dentro = (x: number, z: number) => forma.reduce((si, [ax, az], i) => { const [bx, bz] = forma[(i + 1) % forma.length]; return (az > z) !== (bz > z) && x < ax + ((bx - ax) * (z - az)) / (bz - az) ? !si : si; }, false);
  const pano = (a: number, b: number, c: number, d: number): Pano => [[a, c], [b, c], [b, d], [a, d]];
  // el fondo es la junta: en abanico para seguir la curva
  const adentro: P[] = [[ANCHO_AL_LADO, 0], OCHAVA[1], [-12.7, -1.1], [-13.4, -1.8], [-14.1, -2.5], [-14.8, -3.1], [-15.4, -3.7], OCHAVA[0], OCHAVA[0], PLANTA[0]];
  for (let i = 0; i + 1 < CORDON.length; i++) tendido(p, 0x8b867d, suelo, [adentro[i], CORDON[i], CORDON[i + 1], adentro[i + 1]] as unknown as Pano, SUBE - 0.012, 1.2);
  const L = 0.5;
  for (let i = -42; i < 22; i++) for (let k = -30; k < 7; k++) {
    const a = i * L + 0.01, b = a + L - 0.02, c = k * L + 0.01, d = c + L - 0.02;
    if ([[a, c], [b, c], [b, d], [a, d]].every(([x, z]) => dentro(x, z))) tendido(p, 0x9b9489, suelo, pano(a, b, c, d), SUBE, 1.4);
  }
  // la rejilla redonda frente a la entrada del de al lado
  const y0 = suelo(5.4, 1.4) + SUBE;
  g.suma('pintado', new T.CylinderGeometry(0.42, 0.42, 0.02, 22).translate(5.4, y0 + 0.004, 1.4), 0xcfc8b8);
  g.suma('pintado', new T.CylinderGeometry(0.28, 0.28, 0.022, 18).translate(5.4, y0 + 0.007, 1.4), 0x8f897c);
  for (const giro of [0, 1, 2]) g.suma('pintado', new T.BoxGeometry(0.72, 0.026, 0.05).rotateY((giro * Math.PI) / 3).translate(5.4, y0 + 0.009, 1.4), 0xcfc8b8);
  // los canteros: pasto, rosales y pastos secos junto al cartel de la parada
  const cantero = (x0: number, x1: number, z0: number, z1: number, flores: boolean, semilla: number) => {
    tendido(p, 0x66783a, suelo, pano(x0, x1, z0, z1), SUBE + 0.012, 0.8);
    for (let i = 0, n = Math.round((x1 - x0) * 2.2); i < n; i++) {
      const x = x0 + 0.25 + (x1 - x0 - 0.5) * azarDe(i, semilla), z = z0 + 0.2 + (z1 - z0 - 0.4) * azarDe(i, semilla + 1), alto = (flores ? 0.25 : 0.16) + 0.2 * azarDe(i, semilla + 2), base = suelo(x, z) + SUBE;
      g.suma('pintado', new T.IcosahedronGeometry(alto * 0.75, 0).scale(1, 0.8, 1).translate(x, base + alto * 0.55, z), flores ? (i % 2 ? 0x6d6a3a : 0x87704a) : 0xbba66c);
      if (flores) for (let k = 0; k < 3; k++) g.suma('pintado', new T.IcosahedronGeometry(0.04, 0).translate(x + 0.3 * (azarDe(k, i) - 0.5), base + alto * (0.9 + 0.4 * azarDe(i, k)), z + 0.25 * (azarDe(i + k, 7) - 0.5)), k % 3 ? 0xd8668a : 0xc8424a);
    }
  };
  cantero(-1.3, 3.7, 1.65, 2.9, true, 3); cantero(7.4, ANCHO_AL_LADO, 1.65, 2.9, true, 9); cantero(-8.6, -6.4, 1.9, 2.9, false, 15);
}

/** Los carteles, lo que se ve tras los vidrios y la luz de noche. Letras comunes; el dibujo de la montaña es propio. */
export function cartelesTravesia(y: number): T.Group {
  const g = new T.Group(), hoja = laminas(g, y);
  type C = CanvasRenderingContext2D;
  const texto = (c: C, t: string, x: number, h: number, px: number, ancho: number, fuente = '700 # Arial, sans-serif') => { c.font = fuente.replace('#', `${Math.round(px)}px`); c.fillText(t, x, h, ancho); };
  const CURSIVA = 'italic 700 # "Segoe Script", "Brush Script MT", cursive';

  // el cartel de Travesía: el cuadrito azul con la montaña y el nombre en cursiva con su trazo
  hoja(CHAFLAN, MEDIO - 1.22, 3.7, 0.82, 0.74, 0.06, 0.35, 256, (c, w, h) => {
    c.fillStyle = '#f2efe6'; c.fillRect(0, 0, w, h); c.fillStyle = '#1d6fa5'; c.fillRect(w * 0.05, h * 0.05, w * 0.9, h * 0.9);
    c.fillStyle = '#f4f6f4'; c.beginPath(); c.arc(w * 0.24, h * 0.24, w * 0.07, 0, 7); c.fill();
    c.fillStyle = '#17324a'; c.beginPath(); c.moveTo(w * 0.05, h * 0.74); c.lineTo(w * 0.56, h * 0.26); c.lineTo(w * 0.95, h * 0.68); c.lineTo(w * 0.95, h * 0.95); c.lineTo(w * 0.05, h * 0.95); c.fill();
    c.fillStyle = '#f4f6f4'; c.beginPath(); c.moveTo(w * 0.56, h * 0.26); c.lineTo(w * 0.72, h * 0.44); c.lineTo(w * 0.62, h * 0.41); c.lineTo(w * 0.55, h * 0.49); c.lineTo(w * 0.47, h * 0.4); c.lineTo(w * 0.38, h * 0.44); c.fill();
    c.strokeStyle = '#f4f6f4'; c.lineWidth = w * 0.045; c.beginPath(); c.moveTo(w * 0.28, h * 0.95); c.bezierCurveTo(w * 0.75, h * 0.83, w * 0.25, h * 0.74, w * 0.55, h * 0.64); c.stroke();
  });
  hoja(CHAFLAN, MEDIO + 0.35, 3.62, 2.15, 0.92, 0.07, 0.35, 768, (c, w, h) => {
    c.lineJoin = 'round'; c.strokeStyle = '#3a241a'; c.lineWidth = h * 0.06; c.fillStyle = '#fbf9f2';
    c.font = CURSIVA.replace('#', `${Math.round(h * 0.52)}px`); c.strokeText('Travesía', w / 2, h * 0.6, w * 0.96); c.fillText('Travesía', w / 2, h * 0.6, w * 0.96);
    c.beginPath(); c.moveTo(w * 0.05, h * 0.25); c.quadraticCurveTo(w * 0.35, h * 0.02, w * 0.78, h * 0.12); c.quadraticCurveTo(w * 0.4, h * 0.1, w * 0.05, h * 0.25); c.fill();
  });

  // tras los vidrios
  const reflejo = (c: C, w: number, h: number) => { const b = c.createLinearGradient(0, h, w, 0); b.addColorStop(0.3, 'rgba(210,230,240,0)'); b.addColorStop(0.48, 'rgba(210,230,240,.17)'); b.addColorStop(0.64, 'rgba(210,230,240,0)'); c.fillStyle = b; c.fillRect(0, 0, w, h); };
  VANOS.forEach((v, n) => {
    if (v.que === 'puerta-blanca' || v.que === 'puerta-madera') return;
    hoja(v.p, (v.a + v.b) / 2, v.h0, v.b - v.a, v.h1 - v.h0, -0.16, v.que === 'cortina' ? 0.15 : 0.7, 256, (c, w, h) => {
      if (v.que === 'cortina') { c.fillStyle = '#e4e3dc'; c.fillRect(0, 0, w, h); c.strokeStyle = '#b9bab4'; c.lineWidth = 3; for (const x of [0.5]) { c.beginPath(); c.moveTo(w * x, 0); c.lineTo(w * x, h); c.stroke(); } reflejo(c, w, h); return; }
      c.fillStyle = v.que === 'puerta' && v.p === OTRO ? '#5b5a48' : '#1d2224'; c.fillRect(0, 0, w, h);
      if (v.que === 'persiana') { c.fillStyle = 'rgba(170,180,176,.28)'; for (let k = 6; k < h; k += 9) c.fillRect(0, k, w, 3); }
      if (v.que === 'afiche') { c.fillStyle = '#e8ecec'; c.beginPath(); c.moveTo(w * 0.25, h * 0.75); c.lineTo(w * 0.5, h * 0.18); c.lineTo(w * 0.72, h * 0.75); c.fill(); texto(c, 'MONTAÑA', w / 2, h * 0.86, h * 0.09, w * 0.7); }
      if (v.que === 'vidriera') for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { c.fillStyle = ['#d9d3c2', '#b5533a', '#3d6b8a', '#c98a2c', '#eceae2'][Math.floor(azarDe(i + n * 9, j) * 5)]; c.fillRect(w * (0.06 + i * 0.235), h * (0.16 + j * 0.2), w * 0.17, h * (0.07 + 0.08 * azarDe(j, i + n))); }
      if (v.que === 'puerta') {
        c.fillStyle = '#10191c'; c.fillRect(w * 0.08, h * 0.05, w * 0.84, h * (v.p === OTRO ? 0.62 : 0.9));
        c.fillStyle = '#eef0ec'; c.fillRect(w * 0.16, h * 0.3, w * 0.28, h * 0.09); c.fillRect(w * 0.18, h * 0.41, w * 0.22, h * 0.04);
        if (v.p === CHAFLAN) { c.fillStyle = '#c94a32'; c.fillRect(w * 0.2, h * 0.5, w * 0.26, h * 0.16); for (const x of [0.25, 0.72]) { c.fillStyle = '#3aa6c4'; c.beginPath(); c.moveTo(w * (x - 0.1), h * 0.07); c.lineTo(w * (x + 0.1), h * 0.07); c.lineTo(w * x, h * 0.13); c.fill(); } }
      }
      reflejo(c, w, h);
    });
  });

  // el cartel de cuero de Nuts
  hoja(OTRO, 6.93, 1.05, 0.8, 1.35, 0.09, 0.3, 256, (c, w, h) => {
    c.beginPath(); c.moveTo(w * 0.06, h * 0.04); c.quadraticCurveTo(w * 0.5, h * 0.16, w * 0.94, h * 0.04); c.quadraticCurveTo(w * 0.8, h * 0.4, w * 0.96, h * 0.93); c.quadraticCurveTo(w * 0.5, h * 0.82, w * 0.04, h * 0.95); c.quadraticCurveTo(w * 0.18, h * 0.45, w * 0.06, h * 0.04);
    c.fillStyle = '#e7d9b8'; c.fill(); c.strokeStyle = '#8a5a32'; c.lineWidth = 8; c.stroke();
    c.fillStyle = '#2a1a10'; texto(c, 'Nuts', w / 2, h * 0.44, h * 0.22, w * 0.74, CURSIVA);
    c.fillStyle = '#b0582a'; c.beginPath(); c.ellipse(w * 0.5, h * 0.67, w * 0.2, h * 0.07, -0.3, 0, 7); c.fill();
  });

  // el cartel azul de la parada, sobre su caño, a la derecha de la puerta de Travesía
  const PARADA = new Pared([-9.35, 2.55], [-8.65, 2.55]);
  const cano = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 2.4, 8).translate(-9, y + 1.2, 2.53), new T.MeshLambertMaterial({ color: 0x2559a8 })); cano.castShadow = true; g.add(cano);
  hoja(PARADA, 0.35, 2.05, 0.62, 0.86, 0.03, 0, 256, (c, w, h) => {
    c.fillStyle = '#7a4a2c'; c.fillRect(0, 0, w, h); c.fillStyle = '#eef0ee'; c.fillRect(w * 0.07, h * 0.05, w * 0.86, h * 0.9);
    c.fillStyle = '#1f4c94'; c.beginPath(); c.arc(w / 2, h * 0.22, w * 0.18, 0, 7); c.fill(); c.fillRect(w * 0.07, h * 0.4, w * 0.86, h * 0.13);
    c.fillStyle = '#fff'; texto(c, 'E', w / 2, h * 0.225, w * 0.26, w * 0.3); texto(c, 'PARADA', w / 2, h * 0.47, h * 0.085, w * 0.76);
    c.fillStyle = '#44516a'; for (let k = 0; k < 4; k++) c.fillRect(w * 0.18, h * (0.6 + k * 0.075), w * (0.64 - 0.1 * (k % 2)), h * 0.025);
  });
  banar(g, y, [[CHAFLAN, MEDIO - 0.95], [CHAFLAN, MEDIO + 0.95], [FRENTE, 5.6], [OTRO, 3.9], [OTRO, 7.1]], 1.75, 0.9, 1.6);
  return g;
}
