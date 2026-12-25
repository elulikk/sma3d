import * as T from 'three';
import { ADORNOS } from './adornos';
import { maqueta } from './maqueta';
import type { Caja, Fotos } from './maqueta';
import { Piezas } from './piezas';
import type { Lugar, Obra, Suelo } from './singulares';

// Mamuschka, la chocolatería de San Martín y Belgrano: sillares pardos con junta clara, todo lo de madera pintado de rojo y la entrada en la ochava, un local bajo
// y vidriado que mira en diagonal al cruce, con las tres muñecas arriba. La planta es la de OpenStreetMap (836631019); lo demás sale de capturas de calle, solo
// miradas, y es estimado. Desde el vértice que da al cruce: x corre por la avenida (la casa va hacia -x) y z es negativa hacia adentro, por Belgrano.
export const MAMUSCHKA: Lugar = { en: [316.2, 113.8], frente: 157.01 };
export const ALTA: Caja = [-10.8, -4.4, -8.4, 0], BAJA: Caja = [-10.8, 0, -14.6, -4.4], ATRAS: Caja = [-10.8, 0, -21.4, -14.6];
/** La ochava vidriada, de la avenida a Belgrano: el tramo del medio es el de la puerta. */
export const OCHAVA: [number, number][] = [[-4.4, 0], [-3.5, 0], [0, -3.5], [0, -4.4]];
export const PLANTA: [number, number][] = [[-10.8, 0], [-3.5, 0], [0, -3.5], [0, -21.4], [-10.8, -21.4]];

const ROJO = 0xb3342a, OSCURO = 0x7c2a24, BLANCO = 0xf1ede2, CORTINA = 0xb9bec0, VIDRIO = 0x3a3431, ADENTRO = 0x1d1512, SILLAR = '#ffffff';

export function mamuschka(suelo: Suelo): Obra & { fotos: Fotos; piso: Piezas; y: number } {
  const { g, f, m, piso, pega, tramo, dosAguas, muro, tri, barra } = maqueta(suelo, { alero: ROJO, canto: ROJO, marco: ROJO, vidrio: VIDRIO, cubierta: 'tejuela', techo: '#43403f' });
  const y = Math.min(piso(ALTA), piso(BAJA)) - 0.02;
  muro('sillar', SILLAR, ALTA, y - 1, y + 5.7); dosAguas(ALTA, 'x', y + 5.7, 0.92, 0.5, 'sillar', SILLAR);
  for (const c of [BAJA, ATRAS]) { muro('sillar', SILLAR, c, y - 1, y + 4.3); dosAguas(c, 'x', y + 4.3, 0.86, 0.5, 'sillar', SILLAR); }

  /** Ventana de marco rojo grueso con la cortina clara. */
  const ventana = (l: 's' | 'e' | 'n' | 'o', at: number, u: number, h: number, ancho: number, alto: number) => {
    pega(g, ROJO, l, at, u, h - 0.12, ancho + 0.26, alto + 0.24, 0.07); pega(g, CORTINA, l, at, u, h, ancho, alto, 0.02, 0.07); pega(f, ROJO, l, at, u, h, 0.06, alto, 0.05, 0.07); pega(g, ROJO, l, at, u, h - 0.18, ancho + 0.45, 0.09, 0.17);
  };
  const toldo = (l: 's' | 'e', at: number, u: number, h: number, ancho: number) => { // a rayas, con su faldita
    const n = Math.round(ancho / 0.24), sale = 0.95, cae = 0.55, giro = Math.atan2(cae, sale), falda = Math.hypot(sale, cae);
    for (let i = 0; i < n; i++) {
      const w = ancho / n, c = u - ancho / 2 + (i + 0.5) * w, color = i % 2 ? BLANCO : ROJO, q = new T.BoxGeometry(w, 0.04, falda).rotateX(giro).translate(0, h - cae / 2, sale / 2), t = new T.BoxGeometry(w, 0.2, 0.03).translate(0, h - cae - 0.1, sale);
      for (const p of [q, t]) g.suma('pintado', l === 's' ? p.translate(c, 0, at) : p.rotateY(Math.PI / 2).translate(at, 0, c), color);
    }
  };
  const vidriera = (l: 's' | 'e', at: number, u: number, ancho: number) => {
    pega(g, ROJO, l, at, u, y + 0.62, ancho + 0.28, 1.75, 0.08); pega(g, VIDRIO, l, at, u, y + 0.75, ancho, 1.5, 0.02, 0.08); pega(g, ROJO, l, at, u, y + 0.52, ancho + 0.5, 0.12, 0.24);
    for (let i = 1; i < 3; i++) pega(f, ROJO, l, at, u - ancho / 2 + (i * ancho) / 3, y + 0.75, 0.06, 1.5, 0.05, 0.08);
    for (let i = 0, n = Math.round(ancho / 0.3); i < n; i++) pega(f, [0xd9a441, 0xf1ede2, 0x7a4a2c, 0xc9473a][i % 4], l, at, u - ancho / 2 + ((i + 0.5) * ancho) / n, y + 0.8, 0.2, 0.18 + 0.16 * ((i * 7) % 3), 0.02, 0.1); // cajas de bombones
    toldo(l, at, u, y + 2.85, ancho + 0.5);
  };
  // la avenida: dos vidrieras con toldo, sus letreros y dos ventanas arriba
  for (const u of [-8.9, -6.05]) { vidriera('s', 0, u, 2.05); pega(g, ROJO, 's', 0, u, y + 2.95, 2.3, 0.44, 0.09); ventana('s', 0, u, y + 3.75, 1.25, 1.5); }
  // el costado de la parte alta, sobre la entrada
  ventana('e', ALTA[1], -1.55, y + 3.85, 0.95, 1.5); for (const z of [-3.7, -4.7]) ventana('e', ALTA[1], z, y + 6.25, 0.55, 0.95);
  // Belgrano: vidrieras con toldo y ventanas en los hastiales
  for (const z of [-7, -11.7, -18]) vidriera('e', 0, z, 2.5); for (const z of [-8.4, -10.6, -17, -19]) ventana('e', 0, z, y + 4.35, 0.95, 1.3); pega(g, ROJO, 'e', 0, -9.4, y + 0.02, 1.1, 2.4, 0.08); pega(g, VIDRIO, 'e', 0, -9.4, y + 1, 0.75, 1.2, 0.02, 0.08);
  for (const x of [-8.5, -5.4, -2.3]) ventana('n', ATRAS[2], x, y + 1.2, 1, 1.3);

  // ---------- la entrada en la ochava
  const [a, b, c, d] = OCHAVA, alto = 2.62, lados: [[number, number], [number, number]][] = [[a, b], [b, c], [c, d]];
  const figura = new T.Shape([a, b, c, d, [-4.4, -4.4] as [number, number]].map(([x, z]) => new T.Vector2(x, -z)));
  g.suma('pintado', new T.ExtrudeGeometry(figura, { depth: 0.1, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y - 0.08, 0), 0x6b5a50);
  for (const [p, q] of lados) { // zócalo, vidrio y faja roja
    const puerta = p === b; for (const [u0, u1] of puerta ? [[0, 0.31], [0.69, 1]] : [[0, 1]]) { tramo(g, 0x6f625c, p, q, y - 0.9, 1.2, 0.14, -0.14, u0, u1); tramo(g, VIDRIO, p, q, y + 0.3, alto - 0.3, 0.04, -0.1, u0, u1); tramo(g, ROJO, p, q, y + 0.3, 0.12, 0.16, -0.15, u0, u1); tramo(f, ROJO, p, q, y + 1.5, 0.07, 0.1, -0.12, u0, u1); }
    tramo(g, ROJO, p, q, y + alto - 0.02, 0.62, 0.2, -0.14); tramo(f, OSCURO, p, q, y + alto + 0.52, 0.1, 0.12, 0.04);
    for (const u of puerta ? [0.012, 0.31, 0.69, 0.988] : [0.06, 0.94]) tramo(g, ROJO, p, q, y, alto, 0.18, -0.15, u - 0.014 * (puerta ? 1 : 3), u + 0.014 * (puerta ? 1 : 3));
  }
  tramo(g, ADENTRO, b, c, y + 0.02, alto - 0.3, 0.04, -0.5, 0.31, 0.69); tramo(g, ROJO, b, c, y + 2.28, 0.1, 0.12, -0.13, 0.31, 0.69); // la puerta, abierta y oscura
  for (const [u0, u1] of [[0.32, 0.345], [0.655, 0.68]]) tramo(g, ROJO, b, c, y + 0.02, 2.26, 0.6, -0.62, u0, u1);
  tramo(g, 0x8d8379, b, c, y - 0.12, 0.12, 0.5, 0, 0.27, 0.73); tramo(f, 0xf1ede2, b, c, y + 1.05, 0.5, 0.01, -0.05, 0.75, 0.86);
  // techito de tres aguas que vuela sobre el frente, y el cajón rojo de atrás
  const vuela: [number, number][] = [[-4.4, 0.55], [-3.27, 0.55], [0.55, -3.27], [0.55, -4.4]], yt = y + alto + 0.62;
  g.suma('pintado', new T.ExtrudeGeometry(new T.Shape([...vuela, [-4.4, -4.4]].map(([x, z]) => new T.Vector2(x, -z))), { depth: 0.13, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, yt, 0), ROJO);
  const h = yt + 0.13, cima: T.Vector3Tuple[] = [[-4.4, h + 0.62, -2.5], [-3.6, h + 0.62, -2.6], [-2.6, h + 0.62, -3.6], [-2.5, h + 0.62, -4.4]];
  const tapa: T.Vector3Tuple[] = []; for (let i = 0; i < 3; i++) { const p: T.Vector3Tuple = [vuela[i][0], h, vuela[i][1]], q: T.Vector3Tuple = [vuela[i + 1][0], h, vuela[i + 1][1]]; tapa.push(p, q, cima[i + 1], p, cima[i + 1], cima[i]); } tri('tejuela', '#7a4038', tapa);
  g.caja('pintado', 2, 2.1, 1.75, -3.4, h, -3.52, ROJO); g.caja('pintado', 2.12, 0.1, 1.87, -3.4, h + 2.1, -3.52, OSCURO);

  // las tres muñecas, mirando al cruce
  const muneca = (x: number, z: number, alto_: number, color: string, fondo: string, sobre: number) => g.incluir(ADORNOS['muneca-rusa'].modelo({ color, fondo, alto: alto_ }), new T.Matrix4().makeRotationY((-3 * Math.PI) / 4).setPosition(x, h + sobre, z));
  muneca(-1.85, -1.85, 1.75, '#c4302a', '#f2c14e', 0.12); muneca(-2.75, -1.05, 1.05, '#2f5f9f', '#f1ede2', 0.16); muneca(-1.05, -2.75, 1.3, '#e0a92f', '#c4302a', 0.16);

  // cartel colgante de Belgrano, canteros con rejita roja
  barra(f, 0x2b2b2b, [0, y + 3.5, -15], [1.15, y + 3.5, -15], 0.05); g.caja('pintado', 0.9, 0.75, 0.07, 0.65, y + 2.68, -15, ROJO); f.caja('pintado', 0.74, 0.55, 0.09, 0.65, y + 2.78, -15, 0xe6c069);
  for (const [x, z, l, girado] of [[-4.75, 0.42, 1.1, false], [0.42, -4.95, 1.1, true]] as const) {
    const s = suelo(x, z) + 0.15, w = girado ? 0.45 : l, q = girado ? l : 0.45; g.caja('pintado', w, 0.2, q, x, s, z, 0x5a4636);
    for (let i = 0; i < 4; i++) { const u = (i - 1.5) * 0.27; g.suma('pintado', new T.IcosahedronGeometry(0.2, 1).scale(1, 1.15, 1).translate(x + (girado ? 0 : u), s + 0.36, z + (girado ? u : 0)), i % 2 ? 0x4c6a34 : 0x5b7a3c); f.suma('pintado', new T.IcosahedronGeometry(0.06, 0).translate(x + (girado ? 0.12 : u), s + 0.55, z + (girado ? u : 0.12)), i % 2 ? 0xd9487a : 0xf0c23a); }
    for (let i = 0; i <= 6; i++) for (const k of [-1, 1]) f.caja('pintado', 0.03, 0.4, 0.03, x + (girado ? (k * w) / 2 : (i / 6 - 0.5) * w), s, z + (girado ? (i / 6 - 0.5) * q : (k * q) / 2), ROJO);
    for (const k of [-1, 1]) g.caja('pintado', girado ? 0.04 : w, 0.04, girado ? q : 0.04, x + (girado ? (k * w) / 2 : 0), s + 0.38, z + (girado ? 0 : (k * q) / 2), ROJO);
  }
  return { gruesa: g, fina: f, piso: new Piezas(), fotos: m, y };
}

/** Los letreros: el nombre sobre la puerta de la ochava y lo que vende, en letras comunes (no es el logo). */
export function cartelesMamuschka(y: number): T.Group {
  const hoja = (texto: string, ancho: number, alto: number, tipo: string) => {
    const l = document.createElement('canvas'); l.width = 512; l.height = Math.round((512 * alto) / ancho); const c = l.getContext('2d')!; c.fillStyle = '#a92f26'; c.fillRect(0, 0, 512, l.height); c.strokeStyle = '#e9dcc4'; c.lineWidth = 3; c.strokeRect(6, 6, 500, l.height - 12);
    c.fillStyle = '#f6efe0'; c.font = `${tipo.replace('#', `${Math.round(l.height * 0.62)}px`)}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(texto, 256, l.height * 0.53, 480);
    const map = new T.CanvasTexture(l); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; return new T.Mesh(new T.PlaneGeometry(ancho, alto), new T.MeshLambertMaterial({ map }));
  };
  const n = hoja('mamuschka', 2.5, 0.46, 'italic 600 # Georgia, serif'), k = 0.07; n.rotation.y = Math.PI / 4; n.position.set(-1.75 + k, y + 2.92, -1.75 + k);
  const g = new T.Group().add(n); for (const [t, x] of [['CHOCOLATES', -8.9], ['BOMBONES', -6.05]] as const) { const q = hoja(t, 2.2, 0.36, '700 # Georgia, serif'); q.position.set(x, y + 3.17, 0.1); g.add(q); }
  return g;
}
