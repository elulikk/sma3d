import * as T from 'three';
import { ADORNOS } from './adornos';
import { maqueta } from './maqueta';
import type { Caja, Fotos } from './maqueta';
import { Piezas } from './piezas';
import type { Obra, Suelo } from './singulares';
import { azarDe } from './suelos';

// La vereda de Capitán Drury al costado de la Parroquia San José, medida a ojo sobre dos capturas de calle solo miradas (±15 %): el costado de piedra laja con
// sus paños blancos, cuerpos curvos y contrafuertes; el jardín con la ermita; el portón y la playa; la casa crema de las cocheras y la casa rosada. Usa el
// lugar de parroquia.ts: x crece hacia Drury y z hacia Roca, así que caminando hacia el sur z baja.
type P = [x: number, z: number];
const X = -0.3, PIEDRA = '#ad9f84', VERDOSA = '#8d9a8b', PANO = '#e9e7df', MENSULA = 0x8d9691, ALERO = 0xd9d8d0, CHAPA = '#7b858e', VIDRIO = 0x27323a, OSCURO = 0x202326, PINTURA = 0xefede6, HIERRO = 0x232528;

/** El arco que asoma desde la nave, de `z0` a `z1` (hacia el sur), con el medio bastante plano. */
const arco = (z0: number, z1: number, sale: number, n = 10): P[] => Array.from({ length: n + 1 }, (_, i) => [X + sale * Math.sin((Math.PI * i) / n) ** 0.55, z0 + ((z1 - z0) * i) / n]);
const prisma = (l: P[], alto: number) => new T.ExtrudeGeometry(new T.Shape(l.map(([x, z]) => new T.Vector2(x, -z))), { depth: alto, bevelEnabled: false }).rotateX(-Math.PI / 2);

/** El costado de la iglesia, sobre lo que ya arma parroquia.ts. `y`: la altura del atrio. */
export function costado({ g, f, m, suelo, y }: { g: Piezas; f: Piezas; m: Fotos; suelo: Suelo; y: number }) {
  const { tramo, pega, barra } = maqueta(suelo);
  const muro = (que: string, color: string, c: Caja, y0: number, y1: number) => m.bloque(que, color, c, y0, y1);
  /** Un faldón: el triángulo se da vuelta si hace falta para que mire hacia arriba. */
  const tri = (que: string, color: string, puntos: T.Vector3Tuple[]) => {
    const [p, q, r] = puntos.map((v) => new T.Vector3(...v)), arriba = q.sub(p).cross(r.sub(p)).y > 0, t = new T.BufferGeometry();
    t.setAttribute('position', new T.Float32BufferAttribute((arriba ? puntos : [puntos[0], puntos[2], puntos[1]]).flat(), 3)); m.suma(que, t, color);
  };
  /** Alero con ménsulas a lo largo de una línea (ordenada hacia el sur). */
  const alero = (l: P[], h: number, vuela = 0.55) => l.slice(1).forEach((b, i) => {
    const a = l[i], largo = Math.hypot(b[0] - a[0], b[1] - a[1]); tramo(g, ALERO, a, b, h, 0.16, vuela, 0, -0.02, 1.02); tramo(g, 0x555d64, a, b, h + 0.16, 0.09, vuela + 0.08, 0, -0.03, 1.03);
    for (let k = 0.3; k < largo; k += 1.05) tramo(f, MENSULA, a, b, h - 0.5, 0.5, vuela * 0.75, 0, (k - 0.06) / largo, (k + 0.06) / largo);
  });
  const contrafuerte = (z: number, ancho: number, alto: number) => muro('piedra', VERDOSA, [X - 0.1, X + 0.42, z - ancho / 2, z + ancho / 2], y - 1.4, y + alto);
  const ventana = (z: number, h: number, ancho: number, alto: number, at = X) => {
    pega(g, PINTURA, 'e', at, z, h - 0.1, ancho + 0.2, alto + 0.2, 0.07); pega(g, VIDRIO, 'e', at, z, h, ancho, alto, 0.02, 0.07);
    pega(f, OSCURO, 'e', at, z, h, 0.05, alto, 0.02, 0.09); for (let q = 1; q < 4; q++) pega(f, OSCURO, 'e', at, z, h + (alto * q) / 4, ancho, 0.05, 0.02, 0.09);
  };
  const redonda = (x: number, z: number, h: number, r: number) => {
    g.suma('pintado', new T.CylinderGeometry(r, r, 0.12, 24).rotateZ(Math.PI / 2).translate(x, h, z), VIDRIO);
    g.suma('pintado', new T.TorusGeometry(r, 0.14, 8, 28).rotateY(Math.PI / 2).translate(x + 0.08, h, z), PINTURA);
    for (const [a, b] of [[0.05, 2 * r], [2 * r, 0.05]]) f.caja('pintado', 0.03, a, b, x + 0.08, h - a / 2, z, OSCURO);
  };

  // ---------- del frente hacia el sur: paño de piedra con fajas blancas
  muro('piedra', PIEDRA, [X - 0.1, X + 0.09, -12.2, -4.6], y - 1.4, y + 7.3);
  for (const z of [-6.4, -9.6]) { muro('revoque', PANO, [X - 0.1, X + 0.13, z - 0.75, z + 0.75], y + 1, y + 7.3); ventana(z, y + 2.2, 0.55, 4.1, X + 0.13); }
  alero([[X + 0.1, -4.5], [X + 0.1, -12.2]], y + 7.25);
  // ---------- los dos cuerpos curvos, cada uno con su ojo de buey, y entre ellos un paño blanco con una ventana alta
  for (const [z0, z1, sale] of [[-12.2, -19.4, 1.15], [-22.6, -30.8, 1.2]]) {
    const l = arco(z0, z1, sale); m.suma('piedra', prisma(l, 8.1).translate(0, y - 1.4, 0), PIEDRA); alero(l, y + 6.7, 0.4);
    l.slice(1).forEach((b, i) => tri('chapa', CHAPA, [[l[i][0] + 0.35, y + 6.92, l[i][1]], [b[0] + 0.35, y + 6.92, b[1]], [X - 0.4, y + 7.75, (z0 + z1) / 2]]));
    redonda(X + sale + 0.02, (z0 + z1) / 2, y + 4.2, 0.82);
  }
  muro('revoque', PANO, [X - 0.1, X + 0.11, -22.6, -19.4], y - 0.2, y + 7.3); muro('piedra', PIEDRA, [X - 0.1, X + 0.15, -22.6, -19.4], y - 1.4, y - 0.2);
  ventana(-21, y + 1.5, 0.8, 4.4, X + 0.11); alero([[X + 0.1, -19.4], [X + 0.1, -22.6]], y + 7.25);
  contrafuerte(-31.6, 1.1, 7.3); muro('piedra', PIEDRA, [X - 0.1, X + 0.09, -34, -32.1], y - 1.4, y + 7.3); alero([[X + 0.1, -30.8], [X + 0.1, -34]], y + 7.25);

  // ---------- la cabecera, más alta: paño blanco, contrafuerte verdoso, el cuerpo curvo de piedra y arriba las ventanas en hilera
  const H = 5.15, curva = arco(-39.7, -47.3, 0.75);
  muro('piedra', PIEDRA, [X - 0.1, X + 0.14, -38.5, -34], y - 1.4, y + 0.9); muro('revoque', PANO, [X - 0.1, X + 0.12, -38.5, -34], y + 0.9, y + H);
  m.suma('piedra', prisma(curva, H + 1.4).translate(0, y - 1.4, 0), PIEDRA);
  muro('revoque', PANO, [X - 2.5, X - 0.02, -47.9, -34], y + H, y + 7.2);
  muro('revoque', PANO, [X - 2.5, X + 0.04, -47.9, -34], y + 7.2, y + 8.5);
  curva.slice(1).forEach((b, i) => {
    const a = curva[i]; tramo(g, PINTURA, a, b, y + H, 0.14, 0.14); tramo(g, VIDRIO, a, b, y + H + 0.14, 1.9, 0.05); for (const q of [0.65, 1.15, 1.65]) tramo(f, OSCURO, a, b, y + H + q, 0.05, 0.02, 0.05);
    if (i % 3 === 1) tramo(g, PINTURA, a, b, y + H, 2.1, 0.2, 0, 0.3, 0.7); else tramo(f, OSCURO, a, b, y + H + 0.14, 1.9, 0.02, 0.05, 0.47, 0.53);
  });
  for (const z of [-35.2, -37.3]) ventana(z, y + H + 0.14, 1.5, 1.9, X + 0.02);
  pega(g, PINTURA, 'e', X, -36.25, y + H, 0.3, 2.1, 0.2); pega(g, PINTURA, 'e', X, -36.25, y + H - 0.14, 4.5, 0.16, 0.24);
  contrafuerte(-34.1, 0.7, 8.5); contrafuerte(-39.1, 1.25, 8.5); contrafuerte(-47.6, 0.75, 8.5);
  alero([[X + 0.15, -34], [X + 0.3, -38.5], ...arco(-39.7, -47.3, 0.9, 6).slice(1, -1), [X + 0.3, -47.9]], y + 7.25, 0.35); alero([[X + 0.1, -33.8], [X + 0.1, -48.1]], y + 8.55, 0.65);
  // su techo propio, a cuatro faldones
  const punta: T.Vector3Tuple = [-5, y + 10, -41], esquinas: T.Vector3Tuple[] = [[X + 0.85, y + 8.8, -33.8], [X + 0.85, y + 8.8, -48.1], [-9, y + 8.4, -48.1], [-9, y + 8.4, -33.8]];
  esquinas.forEach((a, i) => tri('chapa', CHAPA, [a, esquinas[(i + 1) % 4], punta]));

  // ---------- el jardín: matas con flores, la araucaria, los cipreses, los árboles pelados, la ermita y el farol
  for (let z = -5; z > -47.5; z -= 0.85) {
    if (z < -42 && z > -46.5) continue;
    const x = 0.55 + azarDe(z, 1) * 1.1 + (z < -12.2 && z > -31 ? 0.6 : 0), r = 0.25 + 0.3 * azarDe(z, 2);
    g.suma('pintado', new T.IcosahedronGeometry(r, 0).scale(1, 0.9, 1).translate(x, suelo(x, z) + 0.17 + r * 0.6, z), [0x3f5a2c, 0x52662f, 0x35482a][Math.floor(azarDe(z, 3) * 3)]);
    if (z < -36 && azarDe(z, 4) < 0.7) for (let i = 0; i < 5; i++) f.caja('pintado', 0.09, 0.07, 0.09, x + (azarDe(i, z) - 0.5) * r, suelo(x, z) + 0.17 + r * (1 + 0.4 * azarDe(z, i)), z + (azarDe(z, i + 9) - 0.5) * r * 1.6, 0xeceae0);
  }
  const planta = (clave: 'araucaria' | 'cipres', x: number, z: number, alto: number) => g.incluir(ADORNOS[clave].modelo({ alto }), new T.Matrix4().setPosition(x, suelo(x, z) + 0.1, z));
  planta('araucaria', 2.2, -10.6, 9.5); planta('cipres', 1.9, -5.8, 6); planta('cipres', 1.6, -20.6, 6.5); planta('cipres', 2.1, -48.6, 12.5);
  arbolPelado(g, f, barra, suelo, 3.1, -23.5, 10.5); for (const [z, alto] of [[-15, 2.2], [-33, 2.8], [-38, 2.4]]) arbolPelado(g, f, barra, suelo, 4.7, z, alto);
  g.incluir(ADORNOS['ermita-a'].modelo(), new T.Matrix4().makeRotationY(-Math.PI / 2).setPosition(1.8, suelo(1.8, -43.8) + 0.17, -43.8));
  const yf = suelo(2.3, -46.2); g.suma('pintado', new T.CylinderGeometry(0.06, 0.09, 5.6, 8).translate(2.3, yf + 2.8, -46.2), 0x7b8083); g.suma('pintado', new T.CylinderGeometry(0.42, 0.16, 0.34, 10).translate(2.3, yf + 5.75, -46.2), 0x55595d); g.luz(2.3, yf + 5.55, -46.2, 10);
}

/** Caducifolio en invierno: tronco y ramas que se abren y se vuelven a partir. */
function arbolPelado(g: Piezas, f: Piezas, barra: ReturnType<typeof maqueta>['barra'], suelo: Suelo, x: number, z: number, alto: number) {
  const y = suelo(x, z), C = 0x6d5f52, nace: T.Vector3Tuple = [x, y + alto * 0.35, z];
  barra(g, C, [x, y, z], nace, alto * 0.028);
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4, r = alto * (0.14 + 0.14 * azarDe(i, x)), punta: T.Vector3Tuple = [x + Math.cos(a) * r, y + alto * (0.68 + 0.3 * azarDe(i, z)), z + Math.sin(a) * r];
    barra(g, C, nace, punta, alto * 0.011);
    for (let j = 0; j < 4; j++) {
      const t = 0.3 + 0.18 * j, b: T.Vector3Tuple = [nace[0] + (punta[0] - nace[0]) * t, nace[1] + (punta[1] - nace[1]) * t, nace[2] + (punta[2] - nace[2]) * t], q = a + (j % 2 ? 1.2 : -1.2), l = alto * 0.11;
      barra(f, C, b, [b[0] + Math.cos(q) * l, b[1] + l * (0.6 + azarDe(j, i)), b[2] + Math.sin(q) * l], alto * 0.0045);
    }
  }
}

/** Las casas que siguen hacia el sur y su vereda. */
export function vecinosDrury(suelo: Suelo): Obra & { fotos: Fotos; piso: Piezas } {
  const { g, f, m, pega, barra, vano, tri, dosAguas, muro } = maqueta(suelo, { alero: 0xd9d5c9, canto: 0x4a5057, marco: 0x6a4a32, vidrio: VIDRIO, techo: CHAPA }), suela = new Piezas();

  // ---------- la vereda: pasto contra el cordón, losas grises y el verde del jardín; la playa con su entrada
  const losa = (x0: number, x1: number, z0: number, z1: number, color: number, alto = 0.17) => {
    for (let z = z1; z > z0 + 0.01; z -= 1.5) for (let x = x0; x < x1 - 0.01; x += 1.5) {
      const w = Math.min(1.5, x1 - x), d = Math.min(1.5, z - z0), cx = x + w / 2, cz = z - d / 2;
      suela.caja('pintado', w - 0.02, 0.3, d - 0.02, cx, suelo(cx, cz) + alto - 0.3, cz, new T.Color(color).multiplyScalar(0.93 + 0.12 * azarDe(cx, cz)));
    }
  };
  losa(4.25, 5.75, -84, -60.5, 0x5d6b38); losa(4.25, 5.75, -52.5, -4.6, 0x586a36); losa(2.35, 4.25, -84, -4.6, 0x9a9a96); losa(0.2, 2.35, -49.6, -4.6, 0x4c6032, 0.16);
  losa(-9.2, 2.35, -62, -49.6, 0x66686a, 0.19); losa(4.25, 5.75, -60.5, -52.5, 0x86878a); losa(-0.2, 2.35, -73, -62, 0x566a34, 0.18);
  // las dársenas pintadas
  for (let z = -48; z > -92; z -= 5.4) suela.caja('pintado', 2.3, 0.02, 0.11, 7.2, suelo(7.2, z) + 0.015, z, 0xe8e8e2);

  // ---------- portón de dos hojas, puerta chica, pilares de piedra y la reja sobre el murito
  const X0 = 2.35, reja = (z0: number, z1: number, base: number, alto: number) => {
    const n = Math.max(1, Math.round((z1 - z0) / 0.17)); for (let i = 0; i <= n; i++) { const z = z0 + ((z1 - z0) * i) / n; f.caja('pintado', 0.025, alto, 0.025, X0, suelo(X0, z) + base, z, HIERRO); }
    for (const h of [0.06, alto - 0.08]) barra(g, HIERRO, [X0, suelo(X0, z0) + base + h, z0], [X0, suelo(X0, z1) + base + h, z1], 0.06);
    for (const z of [z0, z1]) g.caja('pintado', 0.09, alto + 0.1, 0.09, X0, suelo(X0, z) + base, z, HIERRO);
  };
  reja(-51.5, -50.2, 0.2, 1.9); for (const [a, b] of [[-56.5, -52.6], [-60.5, -56.5]]) { reja(a, b, 0.25, 1.9); barra(g, HIERRO, [X0, suelo(X0, a) + 0.3, a], [X0, suelo(X0, b) + 2.05, b], 0.05); }
  for (const z of [-52.1, -61.1]) muro('piedra', '#b4ab98', [X0 - 0.3, X0 + 0.3, z - 0.3, z + 0.3], suelo(X0, z) - 0.3, suelo(X0, z) + 2.4);
  muro('revoque', '#b7b5ae', [X0 - 0.15, X0 + 0.15, -73, -61.4], suelo(X0, -67) - 0.6, suelo(X0, -67) + 0.75); reja(-73, -61.5, 0.75, 1.15);
  for (let i = 0; i < 34; i++) { const x = 0.3 + azarDe(i, 21) * 1.5, z = -62.8 - azarDe(i, 22) * 9.5, r = 0.3 + 0.5 * azarDe(i, 23); g.suma('pintado', new T.IcosahedronGeometry(r, 0).translate(x, suelo(x, z) + r * 0.7, z), [0x46602e, 0x5c6b30, 0x8a7a34][i % 3]); }

  // ---------- la casa crema: cocheras abajo, seis ventanas arriba y techo de chapa
  const CREMA = '#e2ca9c', y = Math.max(suelo(-9, -52), suelo(-9, -67)) + 0.2, ALTO = 5.7, FRENTE: Caja = [-16.5, -9, -67.6, -51.3];
  muro('revoque', CREMA, [-16.5, -13, -67.6, -51.3], y - 1, y + 2.8); muro('revoque', CREMA, FRENTE, y + 2.8, y + ALTO); dosAguas(FRENTE, 'z', y + ALTO, 0.5, 0.45, 'revoque', CREMA);
  for (const [c, alto, eje] of [[[-42.3, -16.5, -71, -62], 5.4, 'x'], [[-25.5, -16.5, -62, -51.6], 3, 'z']] as [Caja, number, 'x' | 'z'][]) { muro('revoque', CREMA, c, y - 1, y + alto); dosAguas(c, eje, y + alto, 0.45, 0.4, 'revoque', CREMA); }
  for (const z of [-51.45, -56.5, -62.2, -67.45]) g.caja('pintado', 0.22, 2.8, 0.22, -9.12, y, z, 0x7c8387);
  for (const [a, b] of [[-67.6, -67.3], [-51.6, -51.3]]) muro('revoque', CREMA, [-13, -9, a, b], y - 1, y + 2.8);
  for (const z of [-52.8, -56.6, -58.7, -61.6, -64.2, -66.2]) vano('e', -9, z, y + 3.7, z === -64.2 ? 1.5 : 1.15, 1.05, 2);
  // la puerta con su techito, dos autos guardados y la claraboya
  pega(g, 0x6e4022, 'e', -13, -65.4, y, 1.1, 2.15, 0.07); for (const s of [-1, 1]) g.suma('pintado', new T.BoxGeometry(1.5, 0.1, 1.35).rotateX(s * 0.55).translate(-8.55, y + 2.95, -65.4 + s * 0.56), 0x4a5057);
  tri('tablas', '#7a5030', [[-7.85, y + 2.62, -64.35], [-7.85, y + 3.45, -65.4], [-7.85, y + 2.62, -66.45]]);
  for (const [z, color] of [[-54, 0xd8d9d6], [-59.3, 0x8d9296]]) {
    g.caja('pintado', 3.9, 0.7, 1.75, -10.9, y + 0.25, z, color); g.caja('pintado', 2.1, 0.55, 1.65, -11.3, y + 0.95, z, color); g.caja('pintado', 1.9, 0.38, 1.67, -11.3, y + 1.02, z, VIDRIO);
    for (const x of [-12.2, -9.6]) for (const s of [-0.82, 0.82]) g.suma('pintado', new T.CylinderGeometry(0.32, 0.32, 0.2, 12).rotateX(Math.PI / 2).translate(x, y + 0.2, z + s), OSCURO);
  }
  g.suma('pintado', new T.BoxGeometry(0.8, 0.06, 0.9).rotateZ(-0.46).translate(-10.7, y + ALTO + 1.2, -57), 0x9fb6c2);

  // ---------- la casa rosada: zócalo de piedra, dos plantas y techo de chapa con un hastial a la calle
  const ROSA = '#e3c3b6', yr = Math.max(suelo(2.4, -74), suelo(2.4, -83.5)) + 0.18, CASA: Caja = [-5.5, 2.4, -83.6, -73.6], h = 5.4;
  muro('revoque', ROSA, CASA, yr - 1, yr + h); dosAguas(CASA, 'z', yr + h, 0.62, 0.4, 'revoque', ROSA);
  dosAguas([-1.5, 2.45, -83.55, -78.6], 'x', yr + h, 0.62, 0.35, 'revoque', ROSA);
  muro('piedra', '#a69e90', [2.35, 2.52, -83.65, -73.55], yr - 1, yr + 0.85);
  for (const z of [-75, -77.6, -80, -82.2]) vano('e', 2.4, z, yr + 3.35, 0.85, 1.15, 2);
  vano('e', 2.52, -81.8, yr + 0.95, 0.8, 1.3, 2); vano('e', 2.52, -79.6, yr + 0.95, 0.8, 1.3, 2); pega(g, 0x6e4022, 'e', 2.4, -75.4, yr, 1.1, 2.3, 0.14);
  vano('s', -73.6, -1.6, yr + 3.35, 1.1, 1.1, 2); vano('s', -73.6, -1.6, yr + 1, 1.1, 1.2, 2);
  for (let i = 0; i < 9; i++) g.caja('pintado', 0.1, 1.15 + 0.15 * azarDe(i, 31), 0.14, 2.8, suelo(2.8, -74), -73.2 - i * 0.19, 0x6b4a30);
  // los árboles pelados y los rosales de la vereda
  for (const [z, alto] of [[-66.5, 5.5], [-73, 6], [-78.5, 5.5], [-85, 7]]) arbolPelado(g, f, barra, suelo, 4.8, z, alto);
  for (const z of [-68.5, -71]) for (let i = 0; i < 9; i++) { const x = 4.6 + azarDe(i, z) * 0.6, q = z + azarDe(z, i) * 0.9, a = suelo(x, q) + 0.3 + azarDe(i, 41) * 0.35; g.suma('pintado', new T.IcosahedronGeometry(0.17, 0).translate(x, a, q), i < 6 ? 0x3f5a2c : 0xa83a34); }
  return { gruesa: g, fina: f, piso: suela, fotos: m };
}
