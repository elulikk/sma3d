import * as T from 'three';
import { ADORNOS } from './adornos';
import { tendido, type Pano } from './hospital';
import { Pared, banar, laminas } from './jumbo';
import { maqueta } from './maqueta';
import type { Fotos } from './maqueta';
import { Piezas } from './piezas';
import type { Lugar, Obra, Suelo } from './singulares';
import { azarDe } from './suelos';

// El Regional (ahumados y dulces regionales), Av. San Martín 906 esquina Manuel Belgrano, enfrente de Mamuschka: una sola planta con la puerta en la ochava
// entre troncos barnizados, laja gris, alero claro con luces, faldón de chapa azul y el cartel grande con remates de hierro. Sale de dos fotos del usuario y
// una captura solo mirada; la planta es la de OpenStreetMap (836631020), las medidas son estimadas y los fondos, supuestos.
// Desde la esquina: x corre por la avenida (+x) y z es negativa hacia adentro, por Belgrano.
export const REGIONAL: Lugar = { en: [334.29, 121.34], frente: 157 };
type P = [x: number, z: number];
export const LARGO = 12.35, FONDO = 12.05;
/** La ochava, de Belgrano a la avenida. */
export const OCHAVA: [P, P] = [[0, -4.25], [3.75, 0]];
export const PLANTA: P[] = [[0, -FONDO], OCHAVA[0], OCHAVA[1], [LARGO, 0], [LARGO, -FONDO]];
const LADO = new Pared([0, -FONDO], OCHAVA[0]), CHAFLAN = new Pared(...OCHAVA), FRENTE = new Pared(OCHAVA[1], [LARGO, 0]), MEDIO = CHAFLAN.largo / 2;

const ALTO = 3.2, ESCALON = 0.17, PUERTA = { w: 2.3, h0: 2 * ESCALON, h1: 2.72 }, PORTAL = 1.75, HONDO = 0.3;
type Que = 'dulces' | 'puerta' | 'ventana' | 'frascos' | 'grande';
interface Vano { p: Pared; a: number; b: number; h0: number; h1: number; que: Que }
export const VANOS: Vano[] = [
  { p: LADO, a: 0.5, b: 1.9, h0: 0.7, h1: 2.6, que: 'ventana' }, { p: LADO, a: 2.55, b: 3.85, h0: 0.12, h1: 2.6, que: 'puerta' }, { p: LADO, a: 4.55, b: 7.35, h0: 0.55, h1: 2.68, que: 'dulces' },
  { p: FRENTE, a: 0.45, b: 2.35, h0: 0.6, h1: 2.62, que: 'frascos' }, { p: FRENTE, a: 4.3, b: 8.2, h0: 0.75, h1: 2.62, que: 'grande' },
];
const APLIQUES: [Pared, number][] = [[CHAFLAN, 0.55], [CHAFLAN, CHAFLAN.largo - 0.55], [LADO, 4.15], [LADO, 2.2], [FRENTE, 3.2]];
const LAJA = '#96958f', MADERA = 0xa8743e, OSCURA = 0x6b4426, MARCO = 0x8a5c32, CLARO = 0xddd5c3, CHAPA = '#35465c', NERVIO = 0x2b3a4d, HIERRO = 0x6e3f2c, NEGRO = 0x1c1e20;

/** El alero: cuánto vuela, a qué altura tiene el cielorraso y el canto, y hasta dónde sube el faldón de chapa (metido respecto de la pared). */
const VUELO = 1.1, CIELO = 3.2, CANTO = 3.5, METE = 1, ARRIBA = 4.4;
const AFUERA: P[] = [[-VUELO, -FONDO], [-VUELO, -3.83], [3.25, VUELO], [LARGO, VUELO]], ADENTRO: P[] = [[METE, -FONDO], [METE, -4.63], [4.2, -METE], [LARGO, -METE]];

export function regional(suelo: Suelo): Obra & { fotos: Fotos; piso: Piezas; y: number } {
  const { g, f, m, piso: nivel, barra, tri, muro } = maqueta(suelo, { alero: NEGRO, canto: NEGRO, marco: MARCO, techo: CHAPA }), y = nivel([0, LARGO, -4.25, 0]) - 0.03;
  const caja = (p: Pared, u: number, h: number, w: number, alto: number, sale: number, desde = 0) => new T.BoxGeometry(w, alto, sale).translate(u, y + h + alto / 2, desde + sale / 2).applyMatrix4(p.en);
  const pon = (q: Piezas, color: T.ColorRepresentation, ...c: Parameters<typeof caja>) => q.suma('pintado', caja(...c), color);
  /** Cara con la vista hacia arriba (o hacia abajo), sin importar en qué orden vengan las puntas. */
  const cara = (que: string, color: string, a: T.Vector3Tuple, b: T.Vector3Tuple, c: T.Vector3Tuple) => {
    const n = new T.Vector3(...b).sub(new T.Vector3(...a)).cross(new T.Vector3(...c).sub(new T.Vector3(...a))); tri(que, color, n.y >= 0 ? [a, b, c] : [a, c, b]);
  };

  // ---------- paredes de laja con sus vanos
  const calada = (p: Pared, huecos: { a: number; b: number; h0: number; h1: number }[]) => {
    const s = new T.Shape([[0, -1.2], [p.largo, -1.2], [p.largo, ALTO], [0, ALTO]].map(([u, h]) => new T.Vector2(u, h))); for (const v of huecos) s.holes.push(new T.Path([[v.a, v.h0], [v.a, v.h1], [v.b, v.h1], [v.b, v.h0]].map(([u, h]) => new T.Vector2(u, h))));
    m.suma('piedra', new T.ExtrudeGeometry(s, { depth: HONDO, bevelEnabled: false }).translate(0, y, -HONDO).applyMatrix4(p.en), LAJA);
  };
  calada(LADO, VANOS.filter((v) => v.p === LADO)); calada(FRENTE, VANOS.filter((v) => v.p === FRENTE));
  calada(CHAFLAN, [{ a: MEDIO - PORTAL, b: MEDIO + PORTAL, h0: -0.6, h1: 3.08 }]);
  muro('revoque', '#b9b3a8', [0, LARGO, -FONDO, -FONDO + 0.3], y - 1.2, y + ARRIBA); muro('madera', '#8a5f3c', [LARGO - 0.3, LARGO - 0.02, -FONDO + 0.3, -0.31], y - 1.2, y + ARRIBA);

  /** Lajas que sobresalen: la piedra apilada se lee de cerca. Saltean los vanos y el portal. */
  const lajas = (p: Pared, semilla: number) => {
    const libre = (u0: number, u1: number, h0: number, h1: number) => !VANOS.some((v) => v.p === p && u1 > v.a - 0.09 && u0 < v.b + 0.09 && h1 > v.h0 - 0.09 && h0 < v.h1 + 0.09) && !(p === CHAFLAN && u1 > MEDIO - PORTAL && u0 < MEDIO + PORTAL);
    for (let j = 0; j < 30; j++) {
      const h = -0.05 + j * 0.108;
      for (let u = 0.02 + 0.15 * azarDe(j, semilla), i = 0; u < p.largo - 0.1; i++) {
        const w = Math.min(0.2 + 0.34 * azarDe(i * 7 + j, semilla + 1), p.largo - 0.02 - u);
        if (h < ALTO - 0.1 && libre(u, u + w, h, h + 0.09)) pon(f, new T.Color([0x9b9a94, 0x84847f, 0xaaa69d, 0x767773, 0x928d84][Math.floor(azarDe(i, j + semilla) * 5)]).getHex(), p, u + w / 2, h, w - 0.014, 0.094, 0.015 + 0.04 * azarDe(j * 13 + i, semilla));
        u += w;
      }
    }
  };
  lajas(LADO, 3); lajas(CHAFLAN, 5); lajas(FRENTE, 8);

  // ---------- marcos de madera de las vidrieras
  for (const v of VANOS) {
    const u = (v.a + v.b) / 2, w = v.b - v.a, puerta = v.que === 'puerta', color = v.p === LADO && puerta ? NEGRO : MARCO;
    for (const s of [-1, 1]) pon(g, color, v.p, u + s * (w / 2 - 0.04), v.h0, 0.08, v.h1 - v.h0, 0.14, -0.14);
    for (const h of [v.h0, v.h1 - 0.08]) pon(g, color, v.p, u, h, w, 0.08, 0.14, -0.14);
    if (!puerta) pon(g, 0x8b8b84, v.p, u, v.h0 - 0.09, w + 0.16, 0.09, 0.3, -0.2);
    else pon(f, color, v.p, u, v.h0, 0.06, v.h1 - v.h0, 0.05, -0.12);
  }
  // el cuerpo de troncos acostados alrededor de la vidriera grande de la avenida
  for (let i = 0; i < 6; i++) { const h = -0.3 + i * 0.19; if (h + 0.18 <= 0.66) pon(g, i % 2 ? 0x8f6236 : 0x7d5530, FRENTE, 6.25, h, 4.5, 0.18, 0.1 + 0.02 * (i % 3)); }
  for (let i = 0; i < 3; i++) pon(g, i % 2 ? 0x8f6236 : 0x7d5530, FRENTE, 6.25, 2.66 + i * 0.18, 4.5, 0.17, 0.1);
  for (const u of [4.12, 8.42]) g.suma('pintado', new T.CylinderGeometry(0.12, 0.14, ALTO + 0.3, 10).translate(u, y + ALTO / 2 - 0.15, 0.08).applyMatrix4(FRENTE.en), OSCURA);

  // ---------- el portal de troncos de la ochava
  const tronco = (u: number, r: number, color: number, h0: number, h1: number, d: number, semilla: number) => {
    const q = new T.CylinderGeometry(r * (0.82 + 0.2 * azarDe(semilla, 1)), r, h1 - h0, 9, 6), a = q.getAttribute('position');
    for (let i = 0; i < a.count; i++) { const h = a.getY(i); a.setX(i, a.getX(i) * (1 + 0.18 * Math.sin(h * 3.1 + semilla)) + 0.025 * Math.sin(h * 2.3 + semilla * 2)); }
    q.computeVertexNormals(); g.suma('pintado', q.scale(1, 1, 0.62).translate(u, y + (h0 + h1) / 2, d).applyMatrix4(CHAFLAN.en), color);
  };
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const u = MEDIO + s * (PUERTA.w / 2 + 0.11 + i * 0.23), d = i === 1 ? 0.13 : 0.06;
    tronco(u, 0.12, [0xc08a48, 0xa06a34, 0xb67c3e][(i + (s > 0 ? 1 : 0)) % 3], -0.05, 3.08, d, i * 5 + s + 3);
    for (let k = 0; k < 3; k++) { const h = 0.35 + 2.3 * azarDe(i * 3 + k, s + 5); g.suma('pintado', new T.IcosahedronGeometry(0.042, 0).scale(1, 1.7, 0.6).translate(u + 0.06 * (azarDe(k, i) - 0.5), y + h, d + 0.075).applyMatrix4(CHAFLAN.en), 0x6a421f); } // los nudos
  }
  for (const s of [-1, 1]) pon(g, 0x4a2f1a, CHAFLAN, MEDIO + s * (PUERTA.w / 2 + 0.34), -0.05, 0.72, 3.13, 0.03); // el fondo oscuro, que separa un tronco del otro
  for (const [h, r, d, color] of [[PUERTA.h1 + 0.1, 0.11, 0.02, 0xa06c38], [PUERTA.h1 + 0.29, 0.09, 0, 0x8d5c2e]] as const) g.suma('pintado', new T.CylinderGeometry(r, r, PUERTA.w + 0.5, 10).rotateZ(Math.PI / 2).translate(MEDIO, y + h, d).applyMatrix4(CHAFLAN.en), color);
  // el nicho, las hojas de vidrio con su marco de metal y los dos escalones de piedra oscura
  for (const s of [-1, 1]) pon(g, OSCURA, CHAFLAN, MEDIO + s * (PUERTA.w / 2 + 0.04), 0, 0.08, PUERTA.h1, 0.4, -0.4);
  pon(g, OSCURA, CHAFLAN, MEDIO, PUERTA.h1, PUERTA.w + 0.16, 0.12, 0.4, -0.4);
  for (const u of [-PUERTA.w / 2 + 0.03, -0.45, 0.62, PUERTA.w / 2 - 0.03]) pon(g, 0xb9bdbb, CHAFLAN, MEDIO + u, PUERTA.h0, 0.055, PUERTA.h1 - PUERTA.h0, 0.05, -0.3);
  for (const h of [PUERTA.h0, 2.33, PUERTA.h1 - 0.05]) pon(f, 0xb9bdbb, CHAFLAN, MEDIO, h, PUERTA.w, 0.05, 0.05, -0.3);
  for (const u of [-0.55, 0.72]) pon(f, 0xd5d8d6, CHAFLAN, MEDIO + u, 1.05, 0.03, 0.55, 0.05, -0.23);
  pon(g, 0x34302d, CHAFLAN, MEDIO, -0.7, PUERTA.w + 0.55, 0.7 + ESCALON, 0.95, -0.3); pon(g, 0x2f2b29, CHAFLAN, MEDIO, ESCALON, PUERTA.w + 0.2, ESCALON, 0.6, -0.3);
  for (const [h, d] of [[ESCALON - 0.02, 0.63], [2 * ESCALON - 0.02, 0.28]]) pon(f, 0x55504b, CHAFLAN, MEDIO, h, PUERTA.w + (h < 0.2 ? 0.58 : 0.23), 0.024, 0.04, d);
  // parlante y disco negro a la derecha del portal; el aire acondicionado sobre Belgrano
  pon(g, NEGRO, CHAFLAN, MEDIO + 1.28, 2.48, 0.3, 0.72, 0.22, 0.2);
  g.suma('pintado', new T.CylinderGeometry(0.21, 0.21, 0.05, 18).rotateZ(Math.PI / 2).translate(MEDIO + 1.78, y + 2.55, 0.42).applyMatrix4(CHAFLAN.en), NEGRO); pon(f, NEGRO, CHAFLAN, MEDIO + 1.78, 2.73, 0.04, 0.04, 0.42);
  pon(g, 0xd9d8d2, LADO, 2.2, 2.55, 0.85, 0.55, 0.3, 0.02); for (let i = 0; i < 6; i++) pon(f, 0x8b8d8a, LADO, 2.05, 2.62 + i * 0.075, 0.45, 0.025, 0.012, 0.32);

  // ---------- el alero: cielorraso claro de tablas, canto y luces embutidas
  for (let i = 0; i + 1 < AFUERA.length; i++) {
    const a = AFUERA[i], b = AFUERA[i + 1], c = ADENTRO[i + 1], d = ADENTRO[i], en = (p: P, h: number): T.Vector3Tuple => [p[0], y + h, p[1]];
    // cielorraso, mirando hacia abajo
    for (const [p, q, r] of [[a, b, c], [a, c, d]] as [P, P, P][]) {
      const v = [en(p, CIELO), en(q, CIELO), en(r, CIELO)]; const n = new T.Vector3(...v[1]).sub(new T.Vector3(...v[0])).cross(new T.Vector3(...v[2]).sub(new T.Vector3(...v[0])));
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute((n.y <= 0 ? v : [v[0], v[2], v[1]]).flat(), 3)); geo.computeVertexNormals(); g.suma('pintado', geo, 0xc9c3b4);
      cara('chapa', CHAPA, en(p, CANTO), en(q, CANTO), en(r, p === a && q === b ? ARRIBA : ARRIBA));
    }
    for (let k = 1; k < 9; k++) barra(f, 0xa49e90, [a[0] + ((d[0] - a[0]) * k) / 9, y + CIELO - 0.008, a[1] + ((d[1] - a[1]) * k) / 9], [b[0] + ((c[0] - b[0]) * k) / 9, y + CIELO - 0.008, b[1] + ((c[1] - b[1]) * k) / 9], 0.012);
    barra(g, CLARO, [a[0], y + CIELO + 0.08, a[1]], [b[0], y + CIELO + 0.08, b[1]], 0.16); barra(g, CLARO, [a[0], y + CANTO - 0.07, a[1]], [b[0], y + CANTO - 0.07, b[1]], 0.14);
    // las nervaduras de la chapa, cayendo hacia la calle
    const largo = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(largo / 0.3);
    for (let k = 0; k <= n; k++) barra(f, NERVIO, [a[0] + ((b[0] - a[0]) * k) / n, y + CANTO + 0.02, a[1] + ((b[1] - a[1]) * k) / n], [d[0] + ((c[0] - d[0]) * k) / n, y + ARRIBA + 0.02, d[1] + ((c[1] - d[1]) * k) / n], 0.03);
    barra(g, NERVIO, [a[0], y + CANTO, a[1]], [d[0], y + ARRIBA, d[1]], 0.07);
    const luces = Math.max(1, Math.round(largo / 1.9));
    for (let k = 0; k < luces; k++) { const t = (k + 0.5) / luces, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, x2 = d[0] + (c[0] - d[0]) * t, z2 = d[1] + (c[1] - d[1]) * t, px = x + (x2 - x) * 0.3, pz = z + (z2 - z) * 0.3; g.suma('pintado', new T.CylinderGeometry(0.14, 0.16, 0.05, 14).translate(px, y + CIELO - 0.02, pz), 0xf2f0ea); g.suma('pintado', new T.CylinderGeometry(0.095, 0.095, 0.02, 14).translate(px, y + CIELO - 0.05, pz), 0xfff0c2); }
  }
  // la punta del alero sobre la avenida y sobre Belgrano, cerrada
  for (const [a, d] of [[AFUERA[3], ADENTRO[3]], [AFUERA[0], ADENTRO[0]]] as [P, P][]) { const q = new T.BufferGeometry(), v = [[a[0], y + CIELO, a[1]], [a[0], y + CANTO, a[1]], [d[0], y + ARRIBA, d[1]], [d[0], y + CIELO, d[1]]]; q.setAttribute('position', new T.Float32BufferAttribute([0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2].flatMap((i) => v[i]), 3)); q.computeVertexNormals(); g.suma('pintado', q, OSCURA); }

  // ---------- el techo de arriba: tabla roja y faldones que suben a la cumbrera
  for (let i = 0; i + 1 < ADENTRO.length; i++) barra(g, 0x84403a, [ADENTRO[i][0], y + ARRIBA + 0.04, ADENTRO[i][1]], [ADENTRO[i + 1][0], y + ARRIBA + 0.04, ADENTRO[i + 1][1]], 0.17);
  const borde = ADENTRO.map(([x, z]): T.Vector3Tuple => [x, y + ARRIBA + 0.1, z]), A: T.Vector3Tuple = [5.2, y + 6.3, -5.7], B: T.Vector3Tuple = [LARGO, y + 6.3, -5.7], atras: T.Vector3Tuple = [LARGO, y + ARRIBA + 0.1, -FONDO];
  for (const [a, b, c] of [[borde[0], borde[1], A], [borde[1], borde[2], A], [borde[2], borde[3], B], [borde[2], B, A], [atras, borde[0], A], [atras, A, B]]) cara('chapa', CHAPA, a, b, c);
  for (const [a, b] of [[borde[0], A], [borde[1], A], [borde[2], A], [A, B]]) barra(g, 0x22303f, a, b, 0.11);
  { const q = new T.BufferGeometry(), v = [borde[3], B, atras]; q.setAttribute('position', new T.Float32BufferAttribute([0, 1, 2, 0, 2, 1].flatMap((i) => v[i]), 3)); q.computeVertexNormals(); g.suma('pintado', q, 0x8a5f3c); }

  // ---------- el cartel grande: sus patas, el marco, los remates de hierro y los focos
  for (const s of [-1, 1]) pon(g, NEGRO, CHAFLAN, MEDIO + s * 1.8, 3.6, 0.09, 0.7, 0.09, 0.3);
  pon(g, 0x4a2a20, CHAFLAN, MEDIO, 4.08, 5.1, 1.55, 0.1, 0.34);
  const q = (u: number, h: number): T.Vector3Tuple => CHAFLAN.punto(MEDIO + u, y + h, 0.4);
  barra(g, HIERRO, q(-1.9, 5.7), q(1.9, 5.7), 0.035);
  for (const u of [-1.2, 0, 1.2]) {
    const alto = u ? 0.36 : 0.5; barra(g, HIERRO, q(u, 5.63), q(u, 5.65 + alto), 0.04);
    g.suma('pintado', new T.OctahedronGeometry(0.1).scale(0.7, 1.7, 0.5).translate(...q(u, 5.75 + alto)), 0x9a4a30);
    for (const s of [-1, 1]) for (const [r, du] of [[0.17, 0.19], [0.1, 0.48]] as const) f.suma('pintado', new T.TorusGeometry(r, 0.016, 5, 14, Math.PI * 1.5).rotateZ(s > 0 ? -0.5 : 1.6).translate(MEDIO + u + s * du, y + 5.7 + r, 0.4).applyMatrix4(CHAFLAN.en), HIERRO);
  }
  for (const u of [-1.75, 0.35, 2.3]) { pon(g, NEGRO, CHAFLAN, MEDIO + u, 3.82, 0.26, 0.2, 0.2, 0.5); pon(f, 0xfff0c2, CHAFLAN, MEDIO + u, 4.02, 0.18, 0.015, 0.12, 0.54); }

  // ---------- las dos macetas de la entrada
  for (const s of [-1, 1]) { const [x, , z] = CHAFLAN.punto(MEDIO + s * 1.72, 0, 0.46); g.incluir(ADORNOS['maceta-arbusto'].modelo(), new T.Matrix4().makeTranslation(x, y, z)); }

  const p = new Piezas(); vereda(p, suelo);
  return { gruesa: g, fina: f, piso: p, fotos: m, y };
}

/** La vereda de losas grises hasta el cordón, que en la esquina dobla en curva, y el guiado amarillo del cruce. */
export const CORDON: P[] = [[LARGO, 3.5], [3, 3.55], [-2.3, 3.55], [-3.6, 3.35], [-4.8, 2.85], [-5.8, 2.05], [-6.6, 1.05], [-7.1, -0.1], [-7.3, -1.4], [-7.3, -FONDO]];
function vereda(p: Piezas, suelo: Suelo) {
  const SUBE = 0.17, forma: P[] = [...CORDON, PLANTA[0], PLANTA[1], PLANTA[2], [LARGO, 0]];
  const dentro = (x: number, z: number) => forma.reduce((si, [ax, az], i) => { const [bx, bz] = forma[(i + 1) % forma.length]; return (az > z) !== (bz > z) && x < ax + ((bx - ax) * (z - az)) / (bz - az) ? !si : si; }, false);
  const L = 0.62, pano = (a: number, b: number, c: number, d: number): Pano => [[a, c], [b, c], [b, d], [a, d]];
  // el fondo, en abanico para seguir la curva: es la junta de las losas
  const adentro: P[] = [[LARGO, 0], PLANTA[2], PLANTA[2], [2.9, -0.95], [2.1, -1.85], [1.3, -2.75], [0.6, -3.55], PLANTA[1], PLANTA[1], PLANTA[0]];
  for (let i = 0; i + 1 < CORDON.length; i++) tendido(p, 0x8b867d, suelo, [adentro[i], CORDON[i], CORDON[i + 1], adentro[i + 1]].map((v) => v) as unknown as Pano, SUBE - 0.012, 1.2);
  for (let i = -12; i < 21; i++) for (let k = -20; k < 6; k++) {
    const a = i * L + 0.01, b = a + L - 0.02, c = k * L + 0.01, d = c + L - 0.02;
    if ([[a, c], [b, c], [b, d], [a, d]].every(([x, z]) => dentro(x, z))) tendido(p, new T.Color([0x9b9489, 0x948e84, 0xa29a8d, 0x8e897f][Math.floor(azarDe(i + 40, k + 40) * 4)]).getHex(), suelo, pano(a, b, c, d), SUBE, 1.4);
  }
  for (let i = 0; i < 7; i++) tendido(p, 0xc9a33a, suelo, pano(-2.9 + i * 0.3, -2.63 + i * 0.3, 2.95, 3.3), SUBE + 0.008, 1);
}

/** El cartel, las vidrieras, los dos carteles tallados y la luz de noche. Letras comunes: el ciervo es un dibujo propio, no el logo. */
export function cartelesRegional(y: number): T.Group {
  const g = new T.Group(), hoja = laminas(g, y);
  type C = CanvasRenderingContext2D;
  const texto = (c: C, t: string, x: number, h: number, px: number, ancho: number, fuente = '700 # Arial, sans-serif') => { c.font = fuente.replace('#', `${Math.round(px)}px`); c.fillText(t, x, h, ancho); };
  const ciervo = (c: C, x: number, h: number, r: number, color: string) => {
    c.strokeStyle = color; c.fillStyle = color; c.lineCap = 'round'; c.lineWidth = r * 0.09;
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(x + s * r * 0.12, h); c.quadraticCurveTo(x + s * r * 0.75, h - r * 0.2, x + s * r * 0.65, h - r); c.stroke(); for (const [a, b, d, e] of [[0.45, -0.2, 0.95, -0.35], [0.66, -0.45, 1.05, -0.7], [0.68, -0.7, 0.35, -0.98]]) { c.beginPath(); c.moveTo(x + s * r * a, h + r * b); c.lineTo(x + s * r * d, h + r * e); c.stroke(); } }
    c.beginPath(); c.moveTo(x - r * 0.24, h - r * 0.05); c.lineTo(x + r * 0.24, h - r * 0.05); c.lineTo(x + r * 0.08, h + r * 0.55); c.lineTo(x - r * 0.08, h + r * 0.55); c.closePath(); c.fill();
  };

  // el cartel: ramas y hojas de otoño fuera de foco, el ciervo y los rubros
  hoja(CHAFLAN, MEDIO, 4.14, 4.98, 1.43, 0.45, 0.45, 1024, (c, w, h) => {
    const f = c.createLinearGradient(0, 0, w, h); f.addColorStop(0, '#453431'); f.addColorStop(0.45, '#8d6a5c'); f.addColorStop(1, '#4c3430'); c.fillStyle = f; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { c.fillStyle = ['rgba(226,200,196,.28)', 'rgba(184,108,62,.4)', 'rgba(240,226,222,.2)', 'rgba(60,36,30,.35)', 'rgba(196,128,116,.3)'][i % 5]; c.beginPath(); c.ellipse(azarDe(i, 1) * w, azarDe(i, 2) * h, 8 + azarDe(i, 3) * 40, 6 + azarDe(i, 4) * 24, azarDe(i, 5) * 3, 0, 7); c.fill(); }
    c.strokeStyle = '#3a2420'; c.lineCap = 'round';
    for (let i = 0; i < 26; i++) { const x = azarDe(i, 11) * w, v = azarDe(i, 12) * h * 0.85; c.lineWidth = 2 + azarDe(i, 13) * 5; c.beginPath(); c.moveTo(x, v); c.quadraticCurveTo(x + 40 - azarDe(i, 14) * 80, v + 40, x + 120 - azarDe(i, 15) * 240, v + 70 - azarDe(i, 16) * 140); c.stroke(); c.fillStyle = 'rgba(250,236,232,.75)'; c.beginPath(); c.arc(x, v, 3 + azarDe(i, 17) * 4, 0, 7); c.fill(); }
    ciervo(c, w * 0.5, h * 0.33, h * 0.24, '#f4efe4'); c.fillStyle = '#f4efe4'; texto(c, 'SAN MARTÍN DE LOS ANDES', w * 0.5, h * 0.06, h * 0.07, w * 0.4);
    c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 8; c.fillStyle = '#fbf8f0'; texto(c, 'EL REGIONAL', w * 0.5, h * 0.66, h * 0.29, w * 0.62, '900 # Impact, Arial Narrow, sans-serif'); c.shadowBlur = 0;
    c.fillStyle = '#1d1614'; c.fillRect(0, h * 0.84, w, h * 0.16); c.fillStyle = '#f4efe4'; texto(c, 'AHUMADOS DEL BOSQUE · CIERVO · TRUCHA · JABALÍ · PATÉS · ESCABECHES · SALAMES', w * 0.5, h * 0.925, h * 0.085, w * 0.95);
  });

  // ---------- adentro: estanterías con frascos, cajas y botellas
  const estantes = (c: C, w: number, h: number, semilla: number, k: number) => {
    const luz = c.createLinearGradient(0, 0, 0, h); luz.addColorStop(0, '#8a6b45'); luz.addColorStop(0.25, '#4d3b2a'); luz.addColorStop(1, '#2b221b'); c.fillStyle = luz; c.fillRect(0, 0, w, h);
    for (let j = 0, v = h - 0.12 * k; v > 0.35 * k; j++, v -= 0.38 * k) {
      for (let x = 4, i = 0; x < w - 8; i++) { const an = (0.07 + 0.08 * azarDe(i, j + semilla)) * k, al = (0.14 + 0.14 * azarDe(i + 3, j + semilla)) * k, t = azarDe(i, j * 3 + semilla); c.fillStyle = ['#e9dfc8', '#8c2f2a', '#3d6b8a', '#c98a2c', '#5a6e3a', '#d8c9a0', '#2f4a52', '#b5533a'][Math.floor(t * 8)]; if (t > 0.72) { c.fillRect(x + an * 0.3, v - al * 1.25, an * 0.4, al * 0.4); c.fillRect(x, v - al * 0.9, an, al * 0.9); } else c.fillRect(x, v - al, an, al); c.fillStyle = 'rgba(255,245,220,.5)'; c.fillRect(x + an * 0.15, v - al * 0.55, an * 0.7, al * 0.2); x += an + 3; }
      c.fillStyle = '#b08858'; c.fillRect(0, v, w, 0.035 * k);
    }
  };
  const reflejo = (c: C, w: number, h: number) => { const b = c.createLinearGradient(0, h, w, 0); b.addColorStop(0.3, 'rgba(210,230,240,0)'); b.addColorStop(0.47, 'rgba(210,230,240,.18)'); b.addColorStop(0.62, 'rgba(210,230,240,0)'); c.fillStyle = b; c.fillRect(0, 0, w, h); };
  VANOS.forEach((v, n) => hoja(v.p, (v.a + v.b) / 2, v.h0, v.b - v.a, v.h1 - v.h0, -HONDO + 0.12, 0.85, 512, (c, w, h) => {
    const k = w / (v.b - v.a); estantes(c, w, h, n * 17 + 2, k);
    if (v.que === 'dulces') {
      c.fillStyle = '#ecd9bd'; c.fillRect(w * 0.04, h * 0.02, w * 0.92, h * 0.11); c.fillStyle = '#6b2b26'; texto(c, 'Dulces  ♦  Regionales', w / 2, h * 0.078, h * 0.075, w * 0.86, 'italic 700 # Georgia, serif');
      c.shadowColor = 'rgba(0,0,0,.8)'; c.shadowBlur = 6; c.fillStyle = '#fdf6e6'; texto(c, 'Alfajores', w * 0.5, h * 0.22, h * 0.13, w * 0.6, 'italic 600 # "Segoe Script", cursive'); texto(c, 'ARTESANALES', w * 0.5, h * 0.35, h * 0.11, w * 0.62, '700 # Georgia, serif'); c.shadowBlur = 0;
      for (const x of [0.12, 0.88]) { c.fillStyle = '#20191a'; c.beginPath(); c.arc(w * x, h * 0.4, w * 0.075, 0, 7); c.fill(); c.fillStyle = '#fff'; texto(c, '4x3', w * x, h * 0.4, w * 0.075, w * 0.13); }
    }
    if (v.que === 'frascos') { c.fillStyle = '#fdf6e6'; c.shadowColor = '#000'; c.shadowBlur = 6; texto(c, 'AHUMADOS', w / 2, h * 0.14, h * 0.09, w * 0.8, '700 # Georgia, serif'); c.shadowBlur = 0; }
    if (v.que === 'grande') { c.fillStyle = '#fdf6e6'; c.shadowColor = '#000'; c.shadowBlur = 6; texto(c, 'PATÉS  ·  ESCABECHES  ·  CHOCOLATES', w / 2, h * 0.1, h * 0.075, w * 0.9, '700 # Georgia, serif'); c.shadowBlur = 0; }
    reflejo(c, w, h);
  }));
  // la entrada: las dos hojas de vidrio dejan ver adentro
  hoja(CHAFLAN, MEDIO, PUERTA.h0, PUERTA.w, PUERTA.h1 - PUERTA.h0, -0.33, 0.95, 512, (c, w, h) => {
    const k = w / PUERTA.w; estantes(c, w, h, 41, k);
    c.fillStyle = 'rgba(20,16,14,.55)'; c.fillRect(w * 0.3, h * 0.3, w * 0.45, h * 0.7); c.fillStyle = '#3a2f27'; c.fillRect(0, h * 0.9, w, h * 0.1);
    ciervo(c, w * 0.57, h * 0.34, w * 0.13, 'rgba(240,244,244,.85)');
    for (let i = 0; i < 9; i++) { c.fillStyle = '#e6dcc4'; c.fillRect(w * 0.05, h * (0.3 + i * 0.066), w * 0.2, h * 0.042); c.fillStyle = '#7a4a2c'; c.fillRect(w * 0.07, h * (0.31 + i * 0.066), w * 0.07, h * 0.022); }
    c.fillStyle = '#c4262e'; c.beginPath(); c.arc(w * 0.86, h * 0.14, w * 0.045, 0, 7); c.fill(); c.fillStyle = '#eef0ec'; c.fillRect(w * 0.79, h * 0.68, w * 0.18, h * 0.09);
    reflejo(c, w, h);
  });

  // los dos carteles tallados sobre el alero
  for (const [p, u] of [[FRENTE, 1.75], [LADO, 5.9]] as [Pared, number][]) hoja(p, u, 3.45, 2.3, 1.05, VUELO + 0.09, 0.2, 512, (c, w, h) => {
    c.beginPath(); c.moveTo(w * 0.02, h * 0.98); c.lineTo(w * 0.02, h * 0.55); c.quadraticCurveTo(w * 0.18, h * 0.62, w * 0.27, h * 0.36); c.quadraticCurveTo(w * 0.5, -h * 0.22, w * 0.73, h * 0.36); c.quadraticCurveTo(w * 0.82, h * 0.62, w * 0.98, h * 0.55); c.lineTo(w * 0.98, h * 0.98); c.closePath();
    c.fillStyle = '#b86d2c'; c.fill(); c.strokeStyle = '#6e3c17'; c.lineWidth = 9; c.stroke();
    ciervo(c, w / 2, h * 0.37, h * 0.2, '#5a2f12'); c.fillStyle = '#4a250d'; texto(c, 'Ahumados artesanales', w / 2, h * 0.79, h * 0.19, w * 0.88, 'italic 700 # Georgia, serif');
  });
  banar(g, y, APLIQUES, 2.35, 0.95, 1.7);
  return g;
}
