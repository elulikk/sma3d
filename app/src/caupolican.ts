import * as T from 'three';
import { ADORNOS } from './adornos';
import { maqueta } from './maqueta';
import type { Caja, Fotos } from './maqueta';
import { Piezas } from './piezas';
import type { Lugar, Obra, Suelo } from './singulares';
import { azarDe } from './suelos';

// El Hotel Caupolicán (Avenida San Martín 969): revoque blanco y madera oscura, dos pisos de ventanales con jardineras, tres buhardillas con ventana en arco,
// el porche de tejuela de la entrada y, en la otra mitad de la planta baja, Caso Comercial Hogar. La planta es la de OpenStreetMap (815953934); las medidas
// salen de una foto de frente y son estimadas; el contrafrente y los costados son supuestos.
// x corre a la derecha del que mira de frente (0 en el medio), z hacia la avenida (0 en la pared del frente).
export const CAUPOLICAN: Lugar = { en: [393.14, 128.16], frente: 337 };
export const PLANTA: [number, number][] = [[-7, 0], [7, 0], [6.9, -50.8], [-7.1, -50.8]];
export const VEREDA = 3.1;

const BLANCO = '#efebe0', OSCURA = 0x46291f, MADERA = 0x6a3d28, VIGA = 0x33211a, TEJA = '#4a403c', CORTINA = 0xd5d8d8, VIDRIO = 0x2e3638, HIERRO = 0x1d1f20;

export function caupolican(suelo: Suelo): Obra & { fotos: Fotos; piso: Piezas; y: number } {
  const { g, f, m, piso: nivel, pega, barra, muro, tri, dosAguas, cuatroAguas } = maqueta(suelo, { alero: VIGA, canto: VIGA, cubierta: 'tejuela', techo: TEJA });
  const y = nivel([-7, 7, -10, 0]) - 0.04, ALTO = 11.9;
  const caja = (p: Piezas, color: T.ColorRepresentation, x: number, h: number, z: number, ancho: number, alto: number, fondo: number) => p.caja('pintado', ancho, alto, fondo, x, y + h, z, color);
  const en = (p: Piezas, color: T.ColorRepresentation, u: number, h: number, ancho: number, alto: number, sale: number, desde = 0, at = 0) => pega(p, color, 's', at, u, y + h, ancho, alto, sale, desde);

  // ---------- el volumen: frente con el balcón metido en el segundo piso, y atrás un cuerpo más bajo
  muro('revoque', BLANCO, [-7, 7, -14, -1.5], y - 1, y + ALTO);
  muro('revoque', BLANCO, [-7, 7, -1.5, 0], y - 1, y + 9);
  muro('revoque', BLANCO, [-7, 1.25, -1.5, 0], y + 9, y + ALTO);
  muro('revoque', BLANCO, [6.7, 7, -1.5, 0], y + 9, y + ALTO);
  cuatroAguas([-7, 7, -14, 0], y + ALTO, 0.3, 0.75);
  muro('revoque', BLANCO, [-7.05, 6.95, -50.8, -14], y - 1, y + 8.6); dosAguas([-7.05, 6.95, -50.8, -14], 'z', y + 8.6, 0.32, 0.35, 'revoque', BLANCO);

  /** Ventana de madera oscura con la cortina clara, sus travesaños finos y la banderola de arriba. */
  const ventana = (u: number, h: number, ancho: number, alto: number, banderola = 0.55) => {
    en(g, OSCURA, u, h - 0.09, ancho + 0.14, alto + 0.18, 0.08); en(g, CORTINA, u, h, ancho - 0.12, alto, 0.02, 0.08);
    en(f, OSCURA, u, h + alto - banderola, ancho, 0.09, 0.04, 0.09);
    for (const k of [-1, 0, 1]) en(f, MADERA, u + (k * (ancho - 0.12)) / 4, h, k ? 0.025 : 0.06, alto, 0.025, 0.1);
    for (let i = 1; i < 4; i++) en(f, MADERA, u, h + (i * (alto - banderola)) / 4, ancho - 0.12, 0.025, 0.02, 0.1);
    for (const k of [-0.3, 0.3]) en(f, 0xaeb4b6, u + k * ancho, h, 0.07, alto - banderola, 0.01, 0.092); // pliegues de la cortina
  };
  /** Las matas coloradas que asoman de las jardineras. */
  const malvones = (u: number, h: number, z: number, largo: number) => {
    for (let i = 0, n = Math.round(largo / 0.17); i < n; i++) f.suma('pintado', new T.IcosahedronGeometry(0.065 + 0.035 * azarDe(i, u * 9), 0).translate(u - largo / 2 + ((i + 0.5) * largo) / n, y + h + 0.1 * azarDe(i, 4), z + 0.06 * azarDe(i, 8)), i % 4 === 3 ? 0xe8788a : 0xc92f36);
  };
  /** La jardinera de madera con malvones, colgada de sus dos ménsulas. */
  const jardinera = (u: number, h: number, largo: number) => {
    f.incluir(ADORNOS['jardinera-pared'].modelo({ color: '#5a3426', fondo: '#d8484a', largo, base: y + h }), new T.Matrix4().makeRotationY(Math.PI).setPosition(u, 0, 0.03));
    for (const k of [-0.38, 0.38]) barra(f, VIGA, [u + k * largo, y + h - 0.28, 0.02], [u + k * largo, y + h + 0.02, 0.24], 0.05);
    en(g, OSCURA, u, h - 0.02, largo, 0.18, 0.04, 0.2);
    malvones(u, h + 0.34, 0.18, largo);
  };

  // ---------- primer piso: doce ventanas corridas
  en(g, OSCURA, 0, 5.02, 13.9, 0.16, 0.09); en(g, OSCURA, 0, 8.28, 13.9, 0.2, 0.12);
  for (let i = 0; i < 12; i++) ventana(-6.34 + i * 1.152, 5.28, 1.02, 2.95, 0.65);
  for (const u of [-6.93, -3.46, 0, 3.46, 6.93]) en(g, OSCURA, u, 5.1, 0.14, 3.3, 0.14);
  for (const [u, l] of [[-5.75, 2.2], [-2.55, 2.4], [0.95, 2.7], [4.85, 3]] as const) jardinera(u, 4.98, l);
  // la faja blanca con su guarda de puntas
  for (let x = -6.8; x < 6.8; x += 0.26) f.suma('pintado', new T.ConeGeometry(0.09, 0.28, 3).rotateX(Math.PI).scale(1, 1, 0.25).translate(x, y + 8.62, 0.04), 0x8d8880);
  en(f, 0x8d8880, 0, 8.76, 13.8, 0.035, 0.03);

  // ---------- segundo piso: ocho ventanas a la izquierda y el balcón a la derecha
  en(g, OSCURA, -2.9, 9.28, 8.2, 0.14, 0.1); en(g, OSCURA, 0, ALTO - 0.45, 13.9, 0.2, 0.1);
  for (let i = 0; i < 8; i++) ventana(-6.45 + i * 1.02, 9.5, 0.9, 1.92, 0.45);
  for (const u of [-6.93, -2.87, 1.2]) en(g, OSCURA, u, 9.3, 0.14, 2.2, 0.14);
  for (const [u, l] of [[-5.5, 2], [-2.6, 2.3], [0.05, 1.7]] as const) jardinera(u, 9.2, l);
  caja(g, VIGA, 3.97, 8.98, -0.7, 5.45, 0.14, 1.6); // piso del balcón
  for (const x of [2.4, 4.9]) { caja(g, VIGA, x, 9.1, -1.47, 1.7, 2.15, 0.06); caja(g, VIDRIO, x, 9.15, -1.43, 1.5, 2.05, 0.02); caja(f, OSCURA, x, 9.15, -1.4, 0.07, 2.05, 0.02); }
  for (const [h, gr] of [[10.12, 0.12], [9.3, 0.08]] as const) caja(g, OSCURA, 3.97, h, 0.05, 5.5, gr, 0.1);
  for (let x = 1.3; x <= 6.75; x += 0.34) caja(f, MADERA, x, 9.1, 0.05, 0.07, 1.05, 0.05);
  for (const x of [1.3, 3.1, 4.9, 6.7]) caja(g, OSCURA, x, 9.05, 0.07, 0.15, 1.35, 0.14);
  for (const x of [1.3, 6.7]) caja(g, OSCURA, x, 10.3, -0.06, 0.16, 1.55, 0.16);
  caja(g, 0xf4e3b0, 3.97, ALTO - 0.6, -0.5, 0.16, 0.06, 0.16); g.luz(3.97, ALTO - 0.64, -0.5, 4.5); // el farol del cielorraso

  // ---------- las tres buhardillas
  const HB = 13.75, PEND = 0.58;
  for (const u of [-4.35, -0.05, 4.3]) {
    const c: Caja = [u - 1.65, u + 1.65, -3.2, 0.12];
    muro('tablas', '#4e2f22', c, y + ALTO + 0.1, y + HB); dosAguas(c, 'z', y + HB, PEND, 0.38, 'tablas', '#4e2f22');
    const z = c[3];
    en(g, OSCURA, u, 12.42, 2.78, 1.36, 0.08, 0, z); en(g, CORTINA, u, 12.52, 2.58, 1.18, 0.02, 0.08, z);
    // el arco de arriba de la ventana: medio óvalo con los parantes en abanico
    const arco = (radio: number, color: number, sale: number) => g.suma('pintado', new T.CircleGeometry(radio, 20, 0, Math.PI).scale(1, 0.52, 1).translate(u, y + 13.7, z + sale), color);
    arco(1.4, OSCURA, 0.085); arco(1.28, CORTINA, 0.105);
    for (let i = 1; i < 6; i++) { const a = (i * Math.PI) / 6; barra(f, MADERA, [u, y + 13.7, z + 0.12], [u + Math.cos(a) * 1.3, y + 13.7 + Math.sin(a) * 1.3 * 0.52, z + 0.12], 0.035); }
    en(g, OSCURA, u, 13.65, 2.7, 0.1, 0.04, 0.1, z);
    for (const k of [-0.86, -0.43, 0, 0.43, 0.86]) en(f, MADERA, u + k, 12.52, 0.05, 1.18, 0.03, 0.1, z);
    en(f, MADERA, u, 13.1, 2.6, 0.035, 0.03, 0.1, z);
    f.incluir(ADORNOS['jardinera-pared'].modelo({ color: '#5a3426', fondo: '#d8484a', largo: 2.9, base: y + 12.2 }), new T.Matrix4().makeRotationY(Math.PI).setPosition(u, 0, z + 0.03));
    malvones(u, 12.54, z + 0.18, 2.9);
    for (const s of [-1, 1]) barra(g, VIGA, [u, y + HB + 1.65 * PEND + 0.14, 0.52], [u + s * 2.03, y + HB - 0.38 * PEND + 0.14, 0.52], 0.16); // tapacanes
  }
  caja(g, BLANCO, 6.55, ALTO, -1.6, 0.8, 2.7, 1); caja(g, VIGA, 6.55, ALTO + 2.7, -1.6, 0.9, 0.14, 1.1); // chimenea

  // ---------- planta baja, izquierda: Caso Comercial Hogar
  en(g, 0xf0ede4, -6.15, -0.3, 1.7, 3.9, 0.12);
  en(g, VIGA, -3.75, 0.1, 3.1, 3.3, 0.06); en(g, 0x8f9b93, -3.75, 0.24, 2.9, 3.05, 0.02, 0.06); // vidriera con cortina
  for (const x of [-4.73, -3.75, -2.77]) en(f, 0x9aa7a0, x, 0.24, 0.06, 3.05, 0.02, 0.08);
  en(g, VIGA, -1.45, 0.02, 1.5, 3.4, 0.05); en(g, 0xcfa968, -1.82, 0.08, 0.66, 2.4, 0.03, 0.05); en(g, VIDRIO, -1.07, 0.08, 0.66, 2.4, 0.03, 0.05);
  en(g, VIDRIO, 0.0, 0.5, 1.2, 2.7, 0.04);
  en(g, VIGA, -3.2, 3.6, 7.6, 0.78, 0.2); en(g, OSCURA, -3.2, 4.38, 7.7, 0.09, 0.26);

  // ---------- la entrada del hotel: porche de tejuela sobre dos postes
  const X0 = 0.45, X1 = 7.15, SALE = 2.3, EAVE = 3.45, ARRIBA = 4.6;
  en(g, VIGA, 3.75, -0.1, 6.3, 3.55, 0.04); // fondo de la entrada, en sombra
  en(g, OSCURA, 3.7, 0.05, 2.5, 2.75, 0.06, 0.04); for (const x of [3.1, 4.3]) { en(g, VIDRIO, x, 0.3, 0.92, 2.2, 0.02, 0.1); en(f, MADERA, x, 0.3, 0.05, 2.2, 0.02, 0.12); en(f, MADERA, x, 1.3, 0.92, 0.05, 0.02, 0.12); }
  for (const x of [3.6, 3.8]) caja(f, 0xc9a45a, x, 1.05, 0.2, 0.04, 0.5, 0.04);
  for (const [x, h] of [[2.85, 1.55], [3.25, 1.15], [3.3, 1.7], [4.55, 1.5], [6.0, 1.2], [6.35, 1.75], [6.0, 1.8]] as const) caja(f, 0xe4e6e8, x, h, x > 5.5 ? 0.06 : 0.14, 0.22, 0.3, 0.02); // avisos pegados
  const a: T.Vector3Tuple = [X0 - 0.25, y + EAVE, SALE + 0.25], b: T.Vector3Tuple = [X1 + 0.25, y + EAVE, SALE + 0.25], c: T.Vector3Tuple = [X1 - 0.35, y + ARRIBA, 0.05], d: T.Vector3Tuple = [X0 + 0.35, y + ARRIBA, 0.05], e: T.Vector3Tuple = [X0 - 0.25, y + EAVE, 0.05], h: T.Vector3Tuple = [X1 + 0.25, y + EAVE, 0.05];
  tri('tejuela', TEJA, [a, b, c, a, c, d, a, d, e, b, h, c]);
  caja(g, VIGA, (X0 + X1) / 2, EAVE - 0.14, SALE / 2 + 0.12, X1 - X0 + 0.5, 0.14, SALE + 0.25);
  for (const x of [0.95, 6.75]) {
    const s = suelo(x, SALE - 0.15) - y;
    caja(g, OSCURA, x, s, SALE - 0.15, 0.34, EAVE - 0.14 - s, 0.34); caja(g, 0x6e675e, x, s, SALE - 0.15, 0.48, 0.22, 0.48);
    for (const k of [-1, 1]) barra(f, OSCURA, [x, y + 2.6, SALE - 0.15], [x + k * 0.6, y + EAVE - 0.14, SALE - 0.15], 0.12);
    f.incluir(ADORNOS['farol-pared'].modelo({ base: y + 2.15 }), new T.Matrix4().makeRotationY(Math.PI).setPosition(x, 0, SALE + 0.02));
  }
  // el tablón del nombre, parado sobre el porche
  caja(g, OSCURA, 3.45, 4.4, 1.05, 5.9, 1.35, 0.14); for (const h_ of [4.4, 5.68]) caja(g, VIGA, 3.45, h_, 1.08, 6.05, 0.1, 0.18);
  for (const x of [0.9, 6]) barra(f, VIGA, [x, y + 4.9, 1], [x, y + 5, 0], 0.08);

  // cañería del costado derecho
  barra(f, 0x5d6062, [6.95, y + 0.2, 0.08], [6.95, y + ALTO, 0.08], 0.09);
  // ventanas de los costados que asoman sobre los vecinos y del contrafrente (supuestas)
  for (const z of [-4, -8, -11, -18, -25, -33, -41]) for (const h_ of z > -14 ? [5.8, 9.4] : [5.6]) { caja(g, OSCURA, 7.02, h_, z, 0.06, 1.4, 1.1); caja(g, VIDRIO, 7.05, h_ + 0.07, z, 0.02, 1.26, 0.96); }
  for (const x of [-3.5, 0, 3.5]) for (const h_ of [1.3, 5.2]) { caja(g, OSCURA, x, h_, -50.82, 1.2, 1.4, 0.06); caja(g, VIDRIO, x, h_ + 0.07, -50.86, 1.06, 1.26, 0.02); }

  // ---------- vereda hasta el cordón y las macetas
  const piso = new Piezas();
  const losa = (color: number, x0: number, x1: number, z0: number, z1: number, sobre = 0) => { const x = (x0 + x1) / 2, zz = (z0 + z1) / 2; piso.caja('pintado', x1 - x0, 0.05, z1 - z0, x, suelo(x, zz) + 0.12 + sobre, zz, color); };
  for (let x = -7; x < 6.99; x += 0.5) for (let z = 0; z < VEREDA - 0.01; z += 0.5) losa([0x8a847c, 0x827c75, 0x938d85][Math.floor(azarDe(Math.round(x * 2), Math.round(z * 2)) * 3)], x, Math.min(7, x + 0.485), z, Math.min(VEREDA, z + 0.485));
  for (let x = -7; x < 6.99; x += 2) losa(0x55524f, x, Math.min(7, x + 2), 0, VEREDA, -0.012);
  const maceta = (x: number, z: number, ancho: number, alto: number, mata: number, flor = 0) => {
    const s = suelo(x, z) + 0.14;
    g.caja('pintado', ancho, alto, ancho, x, s, z, 0x4a3025);
    for (let i = 0; i < 3; i++) g.suma('pintado', new T.IcosahedronGeometry(mata * (0.75 + 0.25 * azarDe(i, x * 3)), 1).translate(x + (azarDe(i, x) - 0.5) * mata, s + alto + mata * (0.5 + i * 0.45), z + (azarDe(i, z) - 0.5) * mata), [0x41612f, 0x4c6c34, 0x365427][i]);
    if (flor) for (let i = 0; i < 12; i++) f.suma('pintado', new T.IcosahedronGeometry(0.045, 0).translate(x + (azarDe(i, 3) - 0.5) * mata * 2, s + alto + mata * (0.6 + azarDe(i, 7)), z + mata * 0.8), flor);
  };
  maceta(-6.1, 0.45, 0.5, 0.45, 0.26); maceta(0.1, 1.7, 0.6, 0.45, 0.28, 0xd8484a); maceta(2.1, 0.45, 0.55, 0.95, 0.24); maceta(6.3, 0.6, 0.55, 1.1, 0.45); maceta(6.4, 2.65, 0.75, 0.45, 0.28, 0xd9b03c);
  barra(f, HIERRO, [-0.9, suelo(-0.9, 2.75), 2.75], [-0.9, y + 2.9, 2.75], 0.09); // el poste de la señal
  f.suma('pintado', new T.CylinderGeometry(0.24, 0.24, 0.04, 16).rotateX(Math.PI / 2).translate(-0.9, y + 2.85, 2.8), 0x24272a);

  return { gruesa: g, fina: f, piso, fotos: m, y };
}

/** Los nombres, en letras comunes (no son los logos). */
export function cartelesCaupolican(y: number): T.Group {
  const hoja = (ancho: number, alto: number, fondo: string, pinta: (c: CanvasRenderingContext2D, h: number) => void) => {
    const l = document.createElement('canvas'); l.width = 1024; l.height = Math.round((1024 * alto) / ancho); const c = l.getContext('2d')!;
    c.fillStyle = fondo; c.fillRect(0, 0, 1024, l.height); c.textAlign = 'center'; c.textBaseline = 'middle'; pinta(c, l.height);
    const map = new T.CanvasTexture(l); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; return new T.Mesh(new T.PlaneGeometry(ancho, alto), new T.MeshLambertMaterial({ map }));
  };
  const hotel = hoja(5.6, 1.1, '#5a3424', (c, h) => {
    c.strokeStyle = '#d9b77c'; c.lineWidth = 6; c.strokeRect(14, 14, 996, h - 28);
    c.fillStyle = '#f0d9a8'; c.font = `italic 700 ${Math.round(h * 0.68)}px "Segoe Script", "Brush Script MT", Georgia, serif`; c.fillText('Caupolicán', 512, h * 0.52, 940);
  });
  hotel.position.set(3.45, y + 5.07, 1.13);
  const caso = hoja(7.2, 0.66, '#33211a', (c, h) => {
    c.fillStyle = '#f1ede2'; c.font = `600 ${Math.round(h * 0.66)}px Georgia, serif`; c.fillText('CASO COMERCIAL', 400, h * 0.54, 720);
    c.font = `italic 600 ${Math.round(h * 0.74)}px Georgia, serif`; c.fillText('Hogar', 890, h * 0.52, 230);
  });
  caso.position.set(-3.2, y + 3.99, 0.21);
  return new T.Group().add(hotel, caso);
}
