import * as T from 'three';
import { tendido } from './hospital';
import type { Pano } from './hospital';
import { maqueta } from './maqueta';
import type { Caja, Fotos } from './maqueta';
import { Piezas } from './piezas';
import type { Lugar, Obra, Suelo } from './singulares';
import { azarDe } from './suelos';

// La casa de tablas celestes de Elordi y San Martín, con Cardón (Elordi 820): buhardillas blancas en el techo colorado, los escudos de las provincias en fila,
// toldos bordó, zócalo de laja negra, guirnaldas y canteros. La planta es la del mapa (815761710); lo demás sale de tres fotos, solo miradas, y las medidas son
// estimadas. La parte de la esquina, el costado de San Martín y el fondo casi no se ven. Desde la esquina: x va por Elordi hacia el sur y z es negativa hacia adentro.
export const CARDON: Lugar = { en: [452.9, 153.46], frente: 246.4 };
/** La planta, como la del mapa (en metros del lugar). */
export const PLANTA: [number, number][] = [[-0.3, -45.3], [0, 0], [41, 0], [41, -11.8], [16.5, -11.8], [16.4, -24.5], [27, -24.6], [26.9, -36.5], [20.4, -36.4], [20.3, -45.5]];
const FRENTE: Caja = [0, 41, -11.8, 0], ALA: Caja = [0, 16.5, -45.3, -11.8], FONDO: Caja = [16.5, 26.9, -36.5, -24.5], PICO: Caja = [16.5, 20.3, -45.4, -36.5];
/** La puerta de Cardón y sus vidrieras, a lo largo de Elordi. */
export const PUERTA = 25;
const VIDRIERAS = [17.1, 21.9, 28.1, 33, 37.9], ANCHO = 2.9;
/** Centros de los dos letreros. */
const LETREROS = [21.8, 36.4], ALTO = 5.1;

const TABLA = '#8398a8', LAJA = '#34363a', TECHO = '#6e3c48', BORDO = 0x8c1c2c, BLANCO = 0xeeece4, HIERRO = 0x1f2124, CALIDO = 0xf0c98a, MADERA = 0x5a3d2a;

export function cardon(suelo: Suelo): Obra & { fotos: Fotos; piso: Piezas; y: number } {
  const { g, f, m, piso, pega, barra, vano, dosAguas, muro, tri } = maqueta(suelo, { alero: 0x6f8496, canto: 0x55646f, marco: BLANCO, vidrio: 0x2c3a44, cubierta: 'chapa', techo: TECHO });
  const y = piso(FRENTE) - 0.1, h = y + ALTO;

  // ---------- el cuerpo sobre Elordi, el ala de San Martín y lo de atrás
  muro('tablas', TABLA, FRENTE, y - 1.6, h); dosAguas(FRENTE, 'x', h, 0.5, 0.5, 'tablas', TABLA);
  muro('tablas', TABLA, ALA, y - 1.6, h); dosAguas(ALA, 'z', h, 0.42, 0.45, 'tablas', TABLA);
  for (const c of [FONDO, PICO]) { muro('tablas', TABLA, c, y - 1.6, y + 3.6); muro('chapa', TECHO, [c[0], c[1] + 0.3, c[2] - 0.3, c[3] + 0.3], y + 3.6, y + 3.75); }
  muro('piedra', LAJA, [-0.06, 41, -0.2, 0.07], y - 1.6, y + 1.02); muro('piedra', LAJA, [-0.07, 0.2, -45.3, 0], y - 1.6, y + 1.02); // zócalo de laja negra
  pega(g, 0x6f8496, 's', 0, 20.5, y + 3.92, 41, 0.13, 0.12); pega(g, 0x93a6b3, 's', 0, 20.5, h - 0.22, 41.1, 0.22, 0.16); // molduras, abajo de los escudos y en el alero
  for (const x of [0.07, 13.4, 40.93]) pega(g, 0x93a6b3, 's', 0, x, y + 1, 0.16, ALTO - 1.1, 0.08);

  for (let x = 0.35; x < 41; x += 0.3) pega(f, 0x6b8092, 's', 0, x, y + 1.02, 0.025, 2.9, 0.012); // las juntas de las tablas
  for (let z = -0.35; z > -45; z -= 0.3) pega(f, 0x6b8092, 'o', 0, z, y + 1.02, 0.025, 2.9, 0.012);

  // ---------- las buhardillas, con su marco blanco en punta
  for (const x of [3.8, 9.6, 15.8, 21.1, 26.4, 31.7, 37.6]) {
    const caja: Caja = [x - 1.1, x + 1.1, -3.6, -0.55];
    muro('tablas', TABLA, caja, h + 0.1, h + 1.75); dosAguas(caja, 'z', h + 1.75, 0.72, 0.28, 'tablas', TABLA);
    const z = -0.55, base = h + 0.42;
    pega(g, BLANCO, 's', z, x, base, 1.6, 1.33, 0.05);
    g.suma('pintado', new T.ExtrudeGeometry(new T.Shape([[-0.8, 0], [0.8, 0], [0, 0.58]].map(([u, v]) => new T.Vector2(u, v))), { depth: 0.05, bevelEnabled: false }).translate(x, base + 1.33, z), BLANCO);
    pega(g, 0x2c3a44, 's', z, x, base + 0.16, 1.26, 1.02, 0.03, 0.05);
    g.suma('pintado', new T.ExtrudeGeometry(new T.Shape([[-0.5, 0], [0.5, 0], [0.34, 0.22], [0, 0.36], [-0.34, 0.22]].map(([u, v]) => new T.Vector2(u, v))), { depth: 0.04, bevelEnabled: false }).translate(x, base + 1.3, z + 0.05), 0x2c3a44);
    for (const u of [-0.32, 0, 0.32]) pega(f, BLANCO, 's', z, x + u, base + 0.16, u ? 0.035 : 0.09, 1.02, 0.03, 0.08);
    for (const v of [0.5, 0.84]) pega(f, BLANCO, 's', z, x, base + v, 1.26, 0.035, 0.03, 0.08);
    pega(f, BLANCO, 's', z, x, base + 1.3, 0.05, 0.34, 0.03, 0.09); pega(g, BLANCO, 's', z, x, base - 0.05, 1.72, 0.08, 0.16);
  }

  // ---------- las vidrieras de Cardón: el fondo iluminado, los estantes, los maniquíes y el marco
  const maniqui = (x: number, ropa: number, abajo: number, piernas: boolean) => {
    const pon = (q: T.BufferGeometry, color: number, alto: number, dx = 0) => g.suma('pintado', q.scale(1, 1, 0.3).translate(x + dx, y + alto, 0.17), color);
    if (piernas) for (const k of [-1, 1]) pon(new T.CylinderGeometry(0.075, 0.055, 0.8, 6), abajo, 1.52, k * 0.09);
    else pon(new T.CylinderGeometry(0.17, 0.31, 0.95, 8), abajo, 1.6);
    pon(new T.CylinderGeometry(0.23, 0.16, 0.62, 8), ropa, 2.22); pon(new T.CylinderGeometry(0.05, 0.05, 0.12, 6), 0xd9c4a8, 2.58); pon(new T.SphereGeometry(0.1, 8, 6), 0xd9c4a8, 2.72);
    for (const k of [-1, 1]) pon(new T.CylinderGeometry(0.045, 0.035, 0.62, 5), ropa, 2.18, k * 0.26);
  };
  VIDRIERAS.forEach((x, i) => {
    pega(g, CALIDO, 's', 0, x, y + 1.07, ANCHO, 1.98, 0.09); pega(g, 0x8f2c2a, 's', 0, x + (i % 2 ? 0.75 : -0.75), y + 1.07, 0.9, 1.85, 0.01, 0.09);
    for (const v of [1.55, 1.95, 2.35]) { pega(f, MADERA, 's', 0, x, y + v, ANCHO - 0.3, 0.05, 0.03, 0.1); for (let k = 0; k < 7; k++) if (azarDe(i * 9 + k, Math.round(v * 10)) < 0.6) pega(f, [0xf1ede2, 0x3b4a66, 0xc9a26a, 0x7a2a2a][k % 4], 's', 0, x - 1 + k * 0.33, y + v + 0.05, 0.24, 0.08 + 0.1 * azarDe(k, i), 0.02, 0.11); }
    maniqui(x - 0.55, [0xf4f1e8, 0xd8b98a, 0xf4f1e8, 0x8a6a48, 0xf1ead8][i], [0xc9a875, 0xf4f1e8, 0x3b4a66, 0xc9a875, 0xf4f1e8][i], i % 2 === 0);
    if (i !== 1) maniqui(x + 0.5, [0x8a6a48, 0, 0xf4f1e8, 0xe4d3b0, 0xf4f1e8][i], [0x3b4a66, 0, 0xf4f1e8, 0xf4f1e8, 0xc9a875][i], i % 2 === 1);
    else { pega(g, 0xc9a26a, 's', 0, x + 0.55, y + 1.1, 0.85, 0.6, 0.12, 0.09); pega(g, 0x8a5a30, 's', 0, x + 0.55, y + 1.7, 0.45, 0.34, 0.1, 0.09); }
    for (const u of [-ANCHO / 2, ANCHO / 2]) pega(g, MADERA, 's', 0, x + u, y + 1.02, 0.13, 2.1, 0.22);
    pega(g, MADERA, 's', 0, x, y + 3.05, ANCHO + 0.13, 0.12, 0.22); pega(g, 0x4a4c4f, 's', 0, x, y + 0.98, ANCHO + 0.3, 0.1, 0.3);
    // toldo bordó con su faldita y los dos brazos de hierro
    const a = x - ANCHO / 2 - 0.22, b = x + ANCHO / 2 + 0.22, arriba = y + 3.75, abajo = y + 3.08, sale = 1.05;
    g.suma('pintado', new T.BoxGeometry(b - a, 0.05, Math.hypot(sale, arriba - abajo)).rotateX(Math.atan2(arriba - abajo, sale)).translate(x, (arriba + abajo) / 2, sale / 2), BORDO);
    g.caja('pintado', b - a, 0.28, 0.04, x, abajo - 0.27, sale, BORDO);
    for (const u of [a + 0.06, b - 0.06]) barra(f, HIERRO, [u, y + 2.3, 0.06], [u, abajo - 0.06, sale - 0.06], 0.045);
  });

  // ---------- la puerta con su reja, el techito de hierro, los faroles y las macetas
  const d = PUERTA;
  pega(g, 0x2b3236, 's', 0, d, y + 0.12, 1.45, 3.05, 0.1); pega(g, 0x6a2a22, 's', 0, d, y + 0.75, 0.96, 2.2, 0.02, 0.1); pega(g, CALIDO, 's', 0, d, y + 2.45, 0.9, 0.22, 0.02, 0.11);
  for (let i = 0; i <= 5; i++) pega(f, HIERRO, 's', 0, d - 0.48 + i * 0.192, y + 0.75, 0.035, 2.2, 0.04, 0.13);
  for (let i = 0; i <= 8; i++) pega(f, HIERRO, 's', 0, d, y + 0.75 + i * 0.272, 0.98, 0.035, 0.04, 0.13);
  pega(g, 0x4a4c4f, 's', 0, d, y - 0.1, 1.7, 0.26, 0.45);
  g.suma('pintado', new T.BoxGeometry(2.1, 0.07, 0.7).rotateX(0.14).translate(d, y + 3.42, 0.34), 0x3d4a50);
  for (const k of [-1, 1]) {
    barra(f, HIERRO, [d + k * 0.95, y + 2.75, 0.04], [d + k * 0.95, y + 3.36, 0.62], 0.05); barra(f, HIERRO, [d + k * 0.95, y + 2.75, 0.04], [d + k * 0.95, y + 3.4, 0.04], 0.07);
    pega(g, HIERRO, 's', 0, d + k * 1.22, y + 2.98, 0.34, 0.12, 0.24); pega(g, 0xfff0c4, 's', 0, d + k * 1.22, y + 2.93, 0.26, 0.05, 0.18, 0.03); g.luz(d + k * 1.22, y + 2.9, 0.2, 4.5);
  }
  for (const x of [15, 19.5, 30.5, 35.5, 40]) { pega(g, HIERRO, 's', 0, x, y + 3.45, 0.34, 0.14, 0.26); pega(g, 0xfff0c4, 's', 0, x, y + 3.39, 0.26, 0.06, 0.2, 0.03); g.luz(x, y + 3.36, 0.2, 4.5); }
  const mata = (x: number, z: number, alto: number, r: number, color: number, flor = 0) => {
    for (let i = 0; i < 4; i++) { const a = azarDe(i, Math.round(x * 31)) * 6.28; g.suma('pintado', new T.IcosahedronGeometry(1, 1).scale(r * 0.62, r * 0.6, r * 0.62).translate(x + Math.cos(a) * r * 0.4, alto + 0.12 * (i % 2), z + Math.sin(a) * r * 0.3), new T.Color(color).multiplyScalar(0.8 + 0.4 * azarDe(i * 3, Math.round(x * 17)))); }
    if (flor) for (let i = 0; i < 9; i++) { const a = azarDe(i, Math.round(x * 13)) * 6.28; f.suma('pintado', new T.IcosahedronGeometry(0.06, 0).translate(x + Math.cos(a) * r * 0.8, alto + r * (0.2 + 0.5 * azarDe(i + 5, Math.round(x * 5))), z + Math.sin(a) * r * 0.7), flor); }
  };
  for (const k of [-1, 1]) { const x = d + k * 1.45, s = suelo(x, 0.5) + 0.17; g.suma('pintado', new T.CylinderGeometry(0.27, 0.2, 0.55, 10).translate(x, s + 0.27, 0.5), 0xb9b8b1); barra(f, 0x5a4636, [x, s + 0.5, 0.5], [x, s + 1.15, 0.5], 0.04); mata(x, 0.5, s + 1.15, 0.3, 0x5a7a38); }

  // ---------- el costado de San Martín y la parte de la esquina (se ven poco: supuestos)
  for (const x of [2.6, 6.6, 10.6]) { vano('s', 0, x, y + 1.15, 2.3, 1.8, 3); pega(g, 0x8c3b36, 's', 0, x, y + 3.15, 2.8, 0.1, 0.75); }
  for (const z of [-8, -12.5, -17, -22, -27, -32, -37]) vano('o', 0, z, y + 1.15, 2, 1.75, 2);
  g.suma('pintado', new T.BoxGeometry(0.9, 0.09, 36).rotateZ(0.3).translate(-0.4, y + 3.25, -23), 0x8c3b36);
  for (const z of [-9, -19, -29, -39]) { muro('tablas', TABLA, [0.6, 3, z - 1.1, z + 1.1], h + 0.1, h + 1.6); dosAguas([0.6, 3, z - 1.1, z + 1.1], 'x', h + 1.6, 0.72, 0.28, 'tablas', TABLA); vano('o', 0.6, z, h + 0.55, 1.2, 0.95, 2); }
  { // el pórtico de madera rojiza de la esquina
    const z = -3.2, color = 0xa85c40; vano('o', 0, z, y + 0.1, 1.6, 2.3, 2);
    for (const k of [-1, 1]) g.caja('pintado', 0.2, 2.9, 0.2, -1.6, y - 0.2, z + k * 1.6, color);
    g.caja('pintado', 1.9, 0.2, 3.5, -0.85, y + 2.7, z, color);
    const p: T.Vector3Tuple[] = [[-1.8, y + 2.9, z - 1.8], [-1.8, y + 4.2, z], [-1.8, y + 2.9, z + 1.8]];
    tri('tablas', '#a85c40', [p[0], p[2], p[1]]);
    for (const [a, b] of [[p[0], p[1]], [p[1], p[2]]]) tri('chapa', TECHO, [a, b, [0, b[1], b[2]], a, [0, b[1], b[2]], [0, a[1], a[2]]]);
  }
  for (let x = 3; x < 40; x += 4.5) vano('n', FRENTE[2], x, y + 1.3, 1.2, 1.3);

  // ---------- guirnaldas de colores entre la fachada y los árboles
  const LUCES = [0xffc74a, 0xff5a3c, 0x46e07a, 0x4f8cff, 0xfff0c0, 0xff9a2e];
  let k = 0;
  const guirnalda = (a: T.Vector3Tuple, b: T.Vector3Tuple) => {
    const n = 9, en = (t: number): T.Vector3Tuple => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 0.45 * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
    for (let i = 0; i < n; i++) { barra(f, HIERRO, en(i / n), en((i + 1) / n), 0.015); if (i) { const p = en(i / n); f.suma('pintado', new T.IcosahedronGeometry(0.058, 1).scale(1, 1.25, 1).translate(p[0], p[1] - 0.08, p[2]), LUCES[k++ % LUCES.length]); } }
  };
  for (let x = 13; x < 39; x += 6.5) { guirnalda([x, y + 4.15, 0.1], [x + 3.25, y + 3.9, 3.5]); guirnalda([x + 3.25, y + 3.9, 3.5], [x + 6.5, y + 4.15, 0.1]); }

  const p = new Piezas(); vereda(g, f, p, suelo, mata);
  return { gruesa: g, fina: f, piso: p, fotos: m, y };
}

/** Vereda de Elordi: hormigón lavado, un filo de adoquines y el cantero con pastos y flores blancas contra el cordón. */
function vereda(g: Piezas, f: Piezas, p: Piezas, suelo: Suelo, mata: (x: number, z: number, alto: number, r: number, color: number, flor?: number) => void) {
  const SUBE = 0.17, DESDE = 2.6, HASTA = 41;
  const pano = (x0: number, x1: number, z0: number, z1: number): Pano => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const tono = (base: number, a: number, b: number) => new T.Color(base).multiplyScalar(0.92 + 0.16 * azarDe(a, b)).getHex();
  for (let i = 0, x = DESDE; x < HASTA - 0.01; i++, x += 1.6) { const x1 = Math.min(x + 1.6, HASTA); tendido(p, tono(0x9d9184, i, 1), suelo, pano(x, x1, 0, 3), SUBE, 1.6); tendido(p, 0x766e64, suelo, pano(x, x + 0.025, 0, 3), SUBE + 0.008, 1.6); }
  for (let i = 0, x = DESDE; x < HASTA - 0.1; i++, x += 0.45) tendido(p, tono(0xa58f7c, i, 7), suelo, pano(x + 0.012, Math.min(x + 0.438, HASTA), 3, 3.35), SUBE + 0.02, 1);
  // los canteros, cortados frente a la puerta
  for (const [a, b] of [[DESDE, 10.5], [12, PUERTA - 1], [PUERTA + 1, 33.5], [35, HASTA]]) {
    tendido(p, 0x4d4030, suelo, pano(a, b, 3.35, 4.4), SUBE + 0.03, 1); tendido(p, 0x8f8a80, suelo, pano(a, b, 4.4, 4.52), SUBE + 0.07, 1);
    for (let i = 0, x = a + 0.3; x < b - 0.3; i++, x += 0.55) tendido(p, tono(0x55702f, i, 3), suelo, pano(x - 0.3, x + 0.3, 3.45, 4.3), SUBE + 0.05, 1);
    for (let i = 0, x = a + 0.8; x < b - 0.4; i++, x += 1.6 + azarDe(i, Math.round(a))) {
      const s = suelo(x, 3.85) + 0.2;
      if (azarDe(i, Math.round(b)) < 0.55) for (let j = 0; j < 22; j++) { const q = azarDe(j, i + 40) * 6.28, r = 0.12 + 0.35 * azarDe(j + 9, i), alto = 0.45 + 0.35 * azarDe(j + 3, i); // penacho de pasto
        const va = new T.Vector3(x, s, 3.85), vb = new T.Vector3(x + Math.cos(q) * r, s + alto, 3.85 + Math.sin(q) * r * 0.7), dir = vb.clone().sub(va), l = dir.length();
        (j % 3 ? f : g).suma('pintado', new T.BoxGeometry(0.025, l, 0.012).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize())).translate((va.x + vb.x) / 2, (va.y + vb.y) / 2, (va.z + vb.z) / 2), tono(0x8a9a58, j, i));
      } else mata(x, 3.85, s + 0.25, 0.42, 0x44602c, 0xf2f0e6);
    }
  }
  for (const [a, b] of [[10.5, 12], [PUERTA - 1, PUERTA + 1], [33.5, 35]]) tendido(p, 0x9d9184, suelo, pano(a, b, 3.35, 4.52), SUBE + 0.02, 1);
}

/** Los escudos de las provincias, los letreros, los toldos con el nombre y el número de la puerta. Dibujos propios y letras comunes. */
export function cartelesCardon(y: number): T.Group {
  const grupo = new T.Group();
  const hoja = (ancho: number, alto: number, x: number, alt: number, z: number, dibuja: (c: CanvasRenderingContext2D, w: number, h: number) => void, recorte = false, px = 512) => {
    const l = document.createElement('canvas'); l.width = px; l.height = Math.round((px * alto) / ancho); dibuja(l.getContext('2d')!, l.width, l.height); const map = new T.CanvasTexture(l); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    const q = new T.Mesh(new T.PlaneGeometry(ancho, alto), new T.MeshLambertMaterial({ map, alphaTest: recorte ? 0.5 : 0 })); q.position.set(x, alt, z); grupo.add(q); return q;
  };
  const escrito = (c: CanvasRenderingContext2D, texto: string, x: number, alt: number, tam: number, ancho: number, color: string) => { c.font = `700 ${Math.round(tam)}px Georgia, serif`; c.fillStyle = color; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(texto, x, alt, ancho); };
  // 24 escudos: el óvalo blanco inclinado hacia la calle, un emblema sencillo entre laureles y el nombre abajo
  const PROVINCIAS = ['Tierra del Fuego', 'Santa Cruz', 'Chubut', 'Neuquén', 'Río Negro', 'La Pampa', 'Mendoza', 'San Luis', 'Córdoba', 'Entre Ríos', 'Formosa', 'Chaco', 'Sgo. del Estero', 'Corrientes', 'Cdad. Buenos Aires', 'Santa Fe', 'La Rioja', 'Catamarca', 'San Juan', 'Jujuy', 'Salta', 'Tucumán', 'Misiones', 'Buenos Aires'];
  const lugares = [...[13.9, 14.75, 15.6], ...[16.45, 17.3, 18.15, 19, 19.85], ...Array.from({ length: 13 }, (_, i) => 23.75 + i * 0.89), ...[38.2, 39.15, 40.1]];
  lugares.forEach((x, i) => hoja(0.76, 0.98, x, y + 4.5, 0.29, (c, w, h) => {
    c.fillStyle = '#6d6a60'; c.beginPath(); c.ellipse(w / 2, h / 2, w / 2 - 1, h / 2 - 1, 0, 0, 7); c.fill(); c.fillStyle = '#eee9da'; c.beginPath(); c.ellipse(w / 2, h / 2, w / 2 - 7, h / 2 - 7, 0, 0, 7); c.fill();
    const cy = h * 0.42; c.strokeStyle = '#4f6440'; c.lineWidth = 6; for (const s of [-1, 1]) { c.beginPath(); c.arc(w / 2, cy, w * 0.29, Math.PI / 2 + s * 0.25, Math.PI / 2 + s * 2.6, s < 0); c.stroke(); }
    c.fillStyle = ['#7aa6c8', '#8a6a3a', '#5c7a50', '#9a4a3c'][i % 4]; c.beginPath(); c.ellipse(w / 2, cy, w * 0.19, h * 0.19, 0, 0, 7); c.fill();
    c.fillStyle = '#e8c45a'; c.beginPath(); c.arc(w / 2, cy - h * 0.07, w * 0.065, 0, 7); c.fill(); c.fillStyle = '#eee9da'; c.beginPath(); c.moveTo(w * 0.34, cy + h * 0.1); c.lineTo(w * 0.46, cy - h * 0.01); c.lineTo(w * 0.54, cy + h * 0.05); c.lineTo(w * 0.6, cy); c.lineTo(w * 0.66, cy + h * 0.1); c.fill();
    escrito(c, PROVINCIAS[i].toUpperCase(), w / 2, h * 0.79, h * 0.085, w * 0.72, '#33302a');
  }, true, 200).rotateX(0.24)); // caídos hacia la vereda, como en la foto
  for (const x of LETREROS) hoja(2.7, 0.78, x, y + 4.5, 0.2, (c, w, h) => { c.fillStyle = '#24272a'; c.fillRect(0, 0, w, h); c.fillStyle = '#efebdd'; c.fillRect(14, 14, w - 28, h - 28); escrito(c, 'CARDON', w / 2, h * 0.54, h * 0.52, w - 60, '#23262b'); });
  for (const x of VIDRIERAS) hoja(1.9, 0.22, x, y + 2.95, 1.076, (c, w, h) => { c.fillStyle = '#8c1c2c'; c.fillRect(0, 0, w, h); escrito(c, 'CARDON', w / 2, h * 0.54, h * 0.82, w - 40, '#eadfce'); });
  hoja(0.46, 0.27, PUERTA + 1.25, y + 2.05, 0.085, (c, w, h) => { c.fillStyle = '#3b3f42'; c.beginPath(); c.ellipse(w / 2, h / 2, w / 2 - 2, h / 2 - 2, 0, 0, 7); c.fill(); escrito(c, '820', w / 2, h * 0.54, h * 0.55, w * 0.8, '#e8e4d8'); }, true, 256);
  return grupo;
}
